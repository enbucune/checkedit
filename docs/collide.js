// RC21.110 · Chống xuyên cho tay chân (đăng ký vào core.evalPose qua setPoseFilter khi trang nạp file này).
// Bàn / ghế dùng đúng các khối của mô hình (PROP_PARTS: mặt bàn, chân bàn…) nên chân để dưới gầm bàn hay ngồi ghế không bị đẩy nhầm.
import {fk,evalLocal,Q,V,actorTracks,hasTerrain,groundHit,solveHinge,attachAt,propTransform,ankleHeight,setPoseFilter,setPropFilter,jointLimit,JOINTS,handOnProp} from './core.js';
import {PROP_PARTS} from './prop-models.js';
function objectBoxes(o,tf){const parts=PROP_PARTS[o?.shape];if(!parts)return [{pos:tf.pos,q:tf.q,size:tf.size}];return parts.map(pt=>({pos:V.add(tf.pos,Q.rot(tf.q,pt.c.map((v,k)=>v*tf.size[k]))),q:tf.q,size:pt.s.map((v,k)=>v*Math.abs(tf.size[k]))}))}
// RC21.110 · Chống xuyên (bật mặc định, tắt ở p.studio.collide = {floor,props,self,plant}: false):
// - floor: cổ chân / mũi chân không lún dưới sàn (và mặt khối địa hình), kể cả nhân vật không có track tiếp đất
// - plant (tắt mặc định): chân đứng cùng một chỗ ở key trước và key sau thì giữa hai key cũng đứng yên (không trượt, không lún)
// - props: tay / chân không đâm vào vật thể (hộp bao của vật thể, trừ vật đang được cầm) và không đâm vào thân người khác
// - self: tay không xuyên qua thân / đầu, cổ chân không xuyên qua chân kia
// Chỉ sửa đầu mút tay chân bằng IK hai đốt; key gốc không đổi. Dùng chung cho khung 3D và xuất file (evalPose).
export function collideOpts(p){let c=p?.studio?.collide;if(c===false)return null;c=c&&typeof c==='object'?c:{};return {objects:c.objects!==false,floor:c.floor!==false,plant:c.plant===true,/* giữ chân giữa 2 key: bật tay (phụ thuộc vị trí key nên tắt mặc định) */props:c.props!==false,self:c.self!==false}}
function keyTimesOf(p,id){let s=new Set();for(let tr of p.tracks)if(tr.actor===id&&tr.axis!=='contact')for(let k of tr.keys)s.add(+k[0].toFixed(6));return [...s].sort((a,b)=>a-b)}
const _segDist=(pt,a,b)=>{let ab=V.sub(b,a),l2=V.dot(ab,ab),u=l2<1e-12?0:Math.max(0,Math.min(1,V.dot(V.sub(pt,a),ab)/l2)),c=V.add(a,V.mul(ab,u));return {c,d:V.len(V.sub(pt,c))}};
// đẩy điểm ra khỏi các hộp vật thể (bán kính r); ưu tiên đẩy lên trên nếu điểm ở gần mặt trên
function pushProps(p,t,id,pt,r,upBias){let out=pt.slice(),moved=false;for(let i=0;i<(p.objects||[]).length;i++){let o=p.objects[i];if(!o||o.hidden||o.noCollide||o.terrain||o.shape==='rope')continue;/* khối địa hình: footLock đã đặt chân lên mặt */if(attachAt(p,i,t)?.to)continue;let tf;try{tf=propTransform(p,i,t)}catch{continue}if(!tf?.pos||tf.held)continue;for(let bx of objectBoxes(o,tf)){let inv=Q.inv(bx.q),lc=Q.rot(inv,V.sub(out,bx.pos)),h=bx.size.map(v=>Math.abs(v)/2+r);if(Math.abs(lc[0])>=h[0]||Math.abs(lc[1])>=h[1]||Math.abs(lc[2])>=h[2])continue;
 let d=[0,1,2].map(k=>h[k]-Math.abs(lc[k])),k=d[0]<=d[1]&&d[0]<=d[2]?0:d[1]<=d[2]?1:2;if(upBias&&lc[1]>-h[1]*.2&&d[1]<upBias)k=1;let push=[0,0,0];push[k]=(lc[k]>=0?1:-1)*(d[k]+1e-3);if(k===1&&lc[1]<0&&upBias)push[1]=d[1]+2*Math.abs(lc[1])+1e-3;/* chân: luôn lên mặt trên */out=V.add(out,Q.rot(bx.q,push));moved=true}}return moved?out:null}
// đẩy điểm ra khỏi các khúc thân (capsule). side = hướng ra ngoài của chính tay / chân đó: lún càng sâu càng đẩy về phía này,
// nên khi thân nghiêng qua, tay đi vòng một bên chứ không nhảy từ bên này sang bên kia (RC21.133).
function pushCapsules(pt,caps,side=null){let out=pt.slice(),moved=false;for(let [a,b,rad] of caps){let {c,d}=_segDist(out,a,b);if(d>=rad)continue;let dir=d>1e-6?V.mul(V.sub(out,c),1/d):side||[1,0,0];if(side){let m=V.add(V.mul(dir,d/rad),V.mul(side,1.2*(1-d/rad)));if(V.len(m)>1e-6)dir=V.norm(m)}out=V.add(c,V.mul(dir,rad+1e-3));moved=true}return moved?out:null}
function torsoCaps(w,sc){let P=w.pos;return [[P.hips,P.chest||P.spine,.13*sc],[P.chest||P.spine,P.neck,.12*sc],[P.neck,V.add(P.head,[0,.09*sc,0]),.1*sc]]}
export function bodyCollide(p,id,t,local){let o=collideOpts(p);if(!o||!local)return local?handOnProp(p,id,t,local):{};let changed={},sc=local.bodyScale||1,e=actorTracks(p,id),ankleH=ankleHeight(local),terr=hasTerrain(p);
 const apply=r=>{if(!r)return;for(let j in r)if(r[j].every(Number.isFinite)){local.rot[j]=r[j];changed[j]=r[j]}};
 const leg=(s,target,q)=>{let w=fk(local),H=w.pos[s+'_hip'],u=V.norm(V.sub(w.pos[s+'_ankle'],H)),k=V.sub(w.pos[s+'_knee'],H),bend=V.sub(k,V.mul(u,V.dot(k,u)));/* RC21.148 · gối đang gập về đâu thì giữ về đó, chân gần thẳng mới lấy hướng hông (trước đây nhích vài mm là gối lật khi đang co sâu) */apply(solveHinge(w,local,s+'_hip',s+'_knee',s+'_ankle',target,q||w.q[s+'_ankle'],V.len(bend)>.12*sc?V.norm(bend):Q.rot(w.q.hips,[0,0,1]),1))};
 const arm=(s,target)=>{let w=fk(local),pole=V.sub(w.pos[s+'_elbow'],w.pos[s+'_shoulder']);apply(solveHinge(w,local,s+'_shoulder',s+'_elbow',s+'_wrist',target,w.q[s+'_wrist'],pole,-1))};
 const pinned=j=>(p.livePins||[]).some(c=>c.actor===id&&c.joint===j&&t>=c.from-1e-9&&t<=c.to+1e-9);/* khớp đang ghim: giữ đúng chỗ ghim */
 const floorAt=(x,z)=>terr?groundHit(p,t,x,z).y:0,floorOwn=terr;/* có địa hình: footLock lo sàn + mặt khối */
 // 1) chân đứng yên giữa hai key (chỉ phía không có track tiếp đất)
 if(o.plant&&!(e.contacts.L&&e.contacts.R)){let ts=keyTimesOf(p,id),ta=-Infinity,tb=Infinity;for(let x of ts){if(x<=t+1e-9)ta=x;else{tb=x;break}}
  if(Number.isFinite(ta)&&Number.isFinite(tb)&&t-ta>1e-6){let wa=fk(evalLocal(p,id,ta)),wb=fk(evalLocal(p,id,tb)),u=(t-ta)/(tb-ta);
   for(let s of ['L','R']){if(e.contacts[s])continue;let A=wa.pos[s+'_ankle'],B=wb.pos[s+'_ankle'];if(!A||!B||V.len(V.sub(A,B))>.015*sc)continue;if(A[1]>floorAt(A[0],A[2])+ankleH+.03*sc)continue;let goal=V.lerp(A,B,u),cur=fk(local).pos[s+'_ankle'];if(V.len(V.sub(goal,cur))<.002)continue;leg(s,goal,Q.slerp(wa.q[s+'_ankle'],wb.q[s+'_ankle'],u))}}}
 // 2) bàn chân: sàn + vật thể + chân kia
 for(let s of ['L','R']){let w=fk(local),a=w.pos[s+'_ankle'];if(!a||pinned(s+'_ankle'))continue;let target=a.slice(),tip=w.pos[s+'_toe2_1']||w.pos[s+'_toe2_0'];
  if(o.props){let r=pushProps(p,t,id,target,ankleH*.9,.35*sc);if(r)target=r;if(tip){let rt=pushProps(p,t,id,V.add(tip,V.sub(target,a)),.02*sc,.35*sc);if(rt)target=V.add(target,V.sub(rt,V.add(tip,V.sub(target,a))))}}
  if(o.self){let os=s==='L'?'R':'L',r=pushCapsules(target,[[w.pos[os+'_hip'],w.pos[os+'_knee'],.07*sc],[w.pos[os+'_knee'],w.pos[os+'_ankle'],.06*sc]]);if(r)target=r}
  if(V.len(V.sub(target,a))>1e-4)leg(s,target)}
 // 3) bàn tay: vật thể, thân mình, người khác
 let others=null;if(o.props)others=p.characters.filter(c=>c.id!==id).map(c=>{let l=evalLocal(p,c.id,t);return l?torsoCaps(fk(l),l.bodyScale||1):[]}).flat();
 for(let s of ['L','R']){let w=fk(local),a=w.pos[s+'_wrist'];if(!a||pinned(s+'_wrist'))continue;let target=a.slice(),r;
  if(o.props){r=pushProps(p,t,id,target,.045*sc,0);if(r)target=r;r=others.length?pushCapsules(target,others.map(c=>[c[0],c[1],c[2]+.04*sc])):null;if(r)target=r}
  if(o.self){r=pushCapsules(target,torsoCaps(w,sc).map(c=>[c[0],c[1],c[2]+.04*sc]),Q.rot(w.q.chest||w.q.hips,[s==='L'?1:-1,0,0]));if(r)target=r}
  if(V.len(V.sub(target,a))>1e-4)arm(s,target)}
 if(o.floor&&!floorOwn)floorGuard(local,apply,pinned);
 return Object.assign(changed,handOnProp(p,id,t,local))/* RC21.149 · tay thứ hai theo vật, sau khi tay chính đã yên chỗ */}
// RC21.133 · Không gì được xuyên sàn (Y = 0): thân, đầu, gối, bàn chân, bàn tay. Chạy cả LÚC ĐANG KÉO (engine.js guardDraft) lẫn khi xem / xuất,
// nên dáng đang kéo = dáng được lưu, thả tay không bật. Chạm sàn thì trượt trên sàn: bàn chân lăn phẳng dần, bàn tay xoè theo mặt sàn, thân tựa lên sàn.
const CORE={hips:.06,spine:.06,chest:.12,neck:.04,head:.09,L_shoulder:.05,R_shoulder:.05,L_knee:.04,R_knee:.04},ELBOW=.04,WRIST=.045,FINGER=.012;
const LEAF={L:{foot:JOINTS.filter(j=>/^L_toe/.test(j)),hand:JOINTS.filter(j=>/^L_finger/.test(j))},R:{foot:JOINTS.filter(j=>/^R_toe/.test(j)),hand:JOINTS.filter(j=>/^R_finger/.test(j))}};
const axisQ=(k,a)=>{let s=Math.sin(a/2);return [k[0]*s,k[1]*s,k[2]*s,Math.cos(a/2)]};
// Nâng thân có thể làm gối / tay chạm sàn chỗ khác, nên lặp tới khi yên: chạy lại trên dáng đã lưu không xê dịch nữa.
export function floorGuard(local,apply,pinned=()=>false){for(let i=0;i<5;i++)if(!floorPass(local,apply,pinned))return}
function floorPass(local,apply,pinned){let touched=false,sc=local.bodyScale||1,ah=ankleHeight(local),w=fk(local),need=0;
 for(let j in CORE)need=Math.max(need,CORE[j]*sc-w.pos[j][1]);
 let kept={};for(let s of 'LR'){let a=w.pos[s+'_ankle'];if(a[1]<=ah+.03*sc)kept[s]=a.slice()}
 if(need>1e-5){local.pos=[local.pos[0],local.pos[1]+need,local.pos[2]];w=fk(local)}else need=0;touched=need>0;
 // Đầu mút (bàn chân / bàn tay): nâng cổ khớp lên khỏi sàn rồi xoay cho phần lún nằm phẳng trên sàn; khớp cổ hết biên độ thì mới nâng thêm.
 const limb=(s,foot)=>{let end=s+(foot?'_ankle':'_wrist'),up=s+(foot?'_hip':'_shoulder'),mid=s+(foot?'_knee':'_elbow'),leaf=LEAF[s][foot?'foot':'hand'],gap=foot?0:FINGER*sc,base=foot?ah:WRIST*sc;if(pinned(end))return;w=fk(local);
  let a=w.pos[end],q=w.q[end],T=(foot&&need&&kept[s]?kept[s]:a).slice(),off=leaf.map(j=>V.sub(w.pos[j],a)),turn=0;if(T[1]<base)T[1]=base;
  const low=o=>o.reduce((m,v)=>Math.min(m,T[1]+v[1]-gap),Infinity);
  if(low(off)<-1e-4){let mid0=leaf.find(j=>/2_1$/.test(j)),far=mid0?V.sub(w.pos[mid0],a):off[0]/* xoay quanh trục ngang của chính bàn chân / bàn tay, không vẹo sang bên */,k=V.sub([0,0,0],[far[2],0,-far[0]]),n=Math.hypot(k[0],k[2]);k=n>1e-3?[k[0]/n,0,k[2]/n]:Q.rot(w.q.hips,[-1,0,0]);let spin=x=>off.map(v=>Q.rot(axisQ(k,x),v)),lo=0,hi=0;while(hi<2&&low(spin(hi))<0)hi+=.1;for(let i=0;i<16;i++){let m=(lo+hi)/2;if(low(spin(m))<0)lo=m;else hi=m}turn=hi;q=Q.mul(axisQ(k,turn),q)}
  if(!turn&&V.len(V.sub(T,a))<1e-5&&w.pos[mid][1]>=ELBOW*sc-1e-4)return;
  let U=w.pos[up],ax=V.norm(V.sub(T,U)),pole=V.sub(w.pos[mid],U);pole=V.add(V.sub(pole,V.mul(ax,V.dot(pole,ax))),V.mul(Q.rot(w.q[up],[0,0,foot?1:-1]),.02));
  for(let i=0;i<4;i++){let r=null;for(let lift of [0,.5,1,2,5,20]){/* khuỷu / gối cũng không được cắm xuống sàn: xoay nó lên */r=solveHinge(w,local,up,mid,end,T,q,V.add(V.norm(pole),[0,lift,0]),foot?1:-1);if(!r)return;if(fk({...local,rot:{...local.rot,...r}}).pos[mid][1]>=ELBOW*sc-1e-4)break}
   let e=r[end],bad=false;e=e.map((v,x)=>{let L=jointLimit(end,'xyz'[x]);if(!L||v>=L[0]-1e-6&&v<=L[1]+1e-6)return v;let c=Math.max(L[0],Math.min(L[1],v));/* chỉ ép lại khi chính việc ép sàn đẩy khớp ra ngoài biên độ */if(Math.abs((local.rot[end]||[0,0,0])[x]-c)>Math.abs(v-c)+1e-6&&!turn)return v;bad=true;return c});
   if(bad&&turn){let n=fk({...local,rot:{...local.rot,...r,[end]:e}}),d=leaf.reduce((m,j)=>Math.min(m,n.pos[j][1]-gap),0);if(d<-1e-4){T=[T[0],T[1]-d,T[2]];q=n.q[end];turn=0;continue}r={...r,[end]:e}}
   if(Object.keys(r).some(j=>r[j].some((v,x)=>Math.abs(v-(local.rot[j]?.[x]||0))>.05)))touched=true;apply(r);break}};
 limb('L',true);limb('R',true);limb('L',false);limb('R',false);return touched}

setPoseFilter(bodyCollide);

// ---------- RC21.112 · vật thể không đâm xuyên vật thể ----------
// Chỉ vật đang chuyển động (có track vị trí / xoay / cỡ) bị đẩy ra; vật đứng yên không bao giờ bị dời.
// Hai vật cùng chuyển động: vật có số thứ tự lớn hơn nhường. Vật đang được cầm, ẩn, noCollide: bỏ qua.
// Đẩy theo hướng lún ít nhất (SAT trên 6 trục mặt của hai hộp), bàn / ghế dùng đúng các khối mặt + chân. Không lún dưới sàn.
let busy=false;
function movingObjects(p){let s=new Set();for(let tr of p.tracks){if(!tr.actor.startsWith('@object:')||tr.joint!=='$root'||tr.keys.length<2)continue;if(!/^[prs][xyz]$/.test(tr.axis))continue;let v0=tr.keys[0][1];if(tr.keys.some(k=>Math.abs(k[1]-v0)>1e-9))s.add(+tr.actor.slice(8))}return s}
function axesOf(q){return [Q.rot(q,[1,0,0]),Q.rot(q,[0,1,0]),Q.rot(q,[0,0,1])]}
function obbPush(a,b){let A=axesOf(a.q),B=axesOf(b.q),ha=a.size.map(v=>Math.abs(v)/2),hb=b.size.map(v=>Math.abs(v)/2),d=V.sub(b.pos,a.pos),best=null;
 for(let L of [...A,...B]){let rA=ha[0]*Math.abs(V.dot(A[0],L))+ha[1]*Math.abs(V.dot(A[1],L))+ha[2]*Math.abs(V.dot(A[2],L)),rB=hb[0]*Math.abs(V.dot(B[0],L))+hb[1]*Math.abs(V.dot(B[1],L))+hb[2]*Math.abs(V.dot(B[2],L)),dist=V.dot(d,L),ov=rA+rB-Math.abs(dist);if(ov<=1e-6)return null;if(!best||ov<best.ov)best={ov,L,s:dist>=0?-1:1}}
 return V.mul(best.L,best.s*best.ov)}
function lowestY(bx){let A=axesOf(bx.q),h=bx.size.map(v=>Math.abs(v)/2);return bx.pos[1]-(h[0]*Math.abs(A[0][1])+h[1]*Math.abs(A[1][1])+h[2]*Math.abs(A[2][1]))}
// Mô phỏng theo từng frame từ đầu cảnh: mỗi frame đi từ vị trí thật hiện tại thẳng tới vị trí key muốn, gặp vật cản thì đẩy ra
// (bước lớn được chia nhỏ để không lọt qua tường mỏng). Đụng tường thì dừng / trượt dọc tường, đi ngược lại thì rời ra.
// Kết quả mỗi frame = độ lệch so với vị trí theo key; giữa hai frame nội suy. Nhớ tạm trong một lượt vẽ (đổi key là tính lại).
let cache={p:null,sig:'',paths:new Map()},fresh=false;
function sceneSig(p){let parts=[p.duration,p.fps,JSON.stringify(p.studio?.collide??null)];(p.objects||[]).forEach((o,i)=>parts.push(i,o.shape||'',o.hidden?1:0,o.noCollide?1:0,o.position.join(','),o.size.join(',')));for(let tr of p.tracks)if(tr.actor.startsWith('@object:'))parts.push(tr.actor,tr.axis,tr.keys.map(k=>k[0]+':'+(typeof k[1]==='object'?JSON.stringify(k[1]):k[1])+':'+(k[2]||'')).join(';'));return parts.join('|')}
function rawTf(p,i,t){let was=busy;busy=true;try{return propTransform(p,i,t)}finally{busy=was}}
function resolve(o,tf,pos,others,floor){let total=V.sub(pos,tf.pos);for(let it=0;it<6;it++){let moved=false;for(let a of objectBoxes(o,{...tf,pos:V.add(tf.pos,total)}))for(let b of others){let m=obbPush(a,b);if(m&&V.len(m)>1e-7){total=V.add(total,m);moved=true;a={...a,pos:V.add(a.pos,m)}}}
  if(floor){let low=Math.min(...objectBoxes(o,{...tf,pos:V.add(tf.pos,total)}).map(lowestY));if(low<-1e-7){total=V.add(total,[0,-low,0]);moved=true}}if(!moved)break}return V.add(tf.pos,total)}
function simPath(p,i,op,mv){let o=p.objects[i],N=Math.max(1,Math.round(p.duration*p.fps)),out=new Array(N+1).fill(null),actual=null,prevRaw=null,stat=[];
 for(let j=0;j<p.objects.length;j++){if(j===i||mv.has(j))continue;let oj=p.objects[j];if(!oj||oj.hidden||oj.noCollide)continue;let tj=rawTf(p,j,0);if(!tj.held)stat.push(...objectBoxes(oj,tj))}
 let minH=Math.max(.01,Math.min(...o.size.map(v=>Math.abs(v)))*.4);
 for(let f=0;f<=N;f++){let t=Math.min(p.duration,f/p.fps),tf=rawTf(p,i,t);if(tf.held||attachAt(p,i,t)?.to){actual=null;prevRaw=null;continue}
  let others=stat.slice();for(let j of mv){if(j>=i)continue;let oj=p.objects[j];if(!oj||oj.hidden||oj.noCollide)continue;let tj=rawTf(p,j,t);if(tj.held)continue;let d=objectOffset(p,j,t,op,mv);others.push(...objectBoxes(oj,d?{...tj,pos:V.add(tj.pos,d)}:tj))}
  let pos;if(!actual){pos=resolve(o,tf,tf.pos,others,op.floor)}else{/* đi từ chỗ đang đứng thẳng tới chỗ key muốn: bị cản thì đứng lại, hết cản thì về đúng đường key */let step=V.sub(tf.pos,actual),n=Math.min(60,Math.max(1,Math.ceil(V.len(step)/minH)));pos=actual;for(let s=1;s<=n;s++)pos=resolve(o,tf,V.add(pos,V.mul(step,1/n)),others,op.floor)}
  out[f]=V.sub(pos,tf.pos);actual=pos;prevRaw=tf.pos}
 return out}
function objectOffset(p,i,t,op,mv){if(cache.p!==p||!fresh){let sig=sceneSig(p);if(cache.p!==p||cache.sig!==sig)cache={p,sig,paths:new Map()};fresh=true;queueMicrotask(()=>{fresh=false})}
 let path=cache.paths.get(i);if(!path){path=simPath(p,i,op,mv);cache.paths.set(i,path)}let x=Math.max(0,Math.min(path.length-1,t*p.fps)),a=Math.floor(x),b=Math.min(path.length-1,a+1),u=x-a,A=path[a],B=path[b];if(!A&&!B)return null;if(!A)return B;if(!B)return A;return V.add(V.mul(A,1-u),V.mul(B,u))}
export function objectPush(p,i,t){if(busy)return null;let op=collideOpts(p);if(!op||!op.objects)return null;let o=p.objects?.[i];if(!o||o.hidden||o.noCollide)return null;let mv=movingObjects(p);if(!mv.has(i))return null;
 let d=objectOffset(p,i,t,op,mv);return d&&V.len(d)>1e-6?d:null}
setPropFilter(objectPush);
