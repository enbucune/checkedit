// RC21.110 · Chống xuyên cho tay chân (đăng ký vào core.evalPose qua setPoseFilter khi trang nạp file này).
// Bàn / ghế dùng đúng các khối của mô hình (PROP_PARTS: mặt bàn, chân bàn…) nên chân để dưới gầm bàn hay ngồi ghế không bị đẩy nhầm.
import {fk,evalLocal,Q,V,actorTracks,hasTerrain,groundHit,solveHinge,attachAt,propTransform,ankleHeight,setPoseFilter} from './core.js';
import {PROP_PARTS} from './prop-models.js';
function objectBoxes(o,tf){const parts=PROP_PARTS[o?.shape];if(!parts)return [{pos:tf.pos,q:tf.q,size:tf.size}];return parts.map(pt=>({pos:V.add(tf.pos,Q.rot(tf.q,pt.c.map((v,k)=>v*tf.size[k]))),q:tf.q,size:pt.s.map((v,k)=>v*Math.abs(tf.size[k]))}))}
// RC21.110 · Chống xuyên (bật mặc định, tắt ở p.studio.collide = {floor,props,self,plant}: false):
// - floor: cổ chân / mũi chân không lún dưới sàn (và mặt khối địa hình), kể cả nhân vật không có track tiếp đất
// - plant (tắt mặc định): chân đứng cùng một chỗ ở key trước và key sau thì giữa hai key cũng đứng yên (không trượt, không lún)
// - props: tay / chân không đâm vào vật thể (hộp bao của vật thể, trừ vật đang được cầm) và không đâm vào thân người khác
// - self: tay không xuyên qua thân / đầu, cổ chân không xuyên qua chân kia
// Chỉ sửa đầu mút tay chân bằng IK hai đốt; key gốc không đổi. Dùng chung cho khung 3D và xuất file (evalPose).
export function collideOpts(p){let c=p?.studio?.collide;if(c===false)return null;c=c&&typeof c==='object'?c:{};return {floor:c.floor!==false,plant:c.plant===true,/* giữ chân giữa 2 key: bật tay (phụ thuộc vị trí key nên tắt mặc định) */props:c.props!==false,self:c.self!==false}}
function keyTimesOf(p,id){let s=new Set();for(let tr of p.tracks)if(tr.actor===id&&tr.axis!=='contact')for(let k of tr.keys)s.add(+k[0].toFixed(6));return [...s].sort((a,b)=>a-b)}
const _segDist=(pt,a,b)=>{let ab=V.sub(b,a),l2=V.dot(ab,ab),u=l2<1e-12?0:Math.max(0,Math.min(1,V.dot(V.sub(pt,a),ab)/l2)),c=V.add(a,V.mul(ab,u));return {c,d:V.len(V.sub(pt,c))}};
// đẩy điểm ra khỏi các hộp vật thể (bán kính r); ưu tiên đẩy lên trên nếu điểm ở gần mặt trên
function pushProps(p,t,id,pt,r,upBias){let out=pt.slice(),moved=false;for(let i=0;i<(p.objects||[]).length;i++){let o=p.objects[i];if(!o||o.hidden||o.noCollide||o.terrain)continue;/* khối địa hình: footLock đã đặt chân lên mặt */if(attachAt(p,i,t)?.to)continue;let tf;try{tf=propTransform(p,i,t)}catch{continue}if(!tf?.pos||tf.held)continue;for(let bx of objectBoxes(o,tf)){let inv=Q.inv(bx.q),lc=Q.rot(inv,V.sub(out,bx.pos)),h=bx.size.map(v=>Math.abs(v)/2+r);if(Math.abs(lc[0])>=h[0]||Math.abs(lc[1])>=h[1]||Math.abs(lc[2])>=h[2])continue;
 let d=[0,1,2].map(k=>h[k]-Math.abs(lc[k])),k=d[0]<=d[1]&&d[0]<=d[2]?0:d[1]<=d[2]?1:2;if(upBias&&lc[1]>-h[1]*.2&&d[1]<upBias)k=1;let push=[0,0,0];push[k]=(lc[k]>=0?1:-1)*(d[k]+1e-3);if(k===1&&lc[1]<0&&upBias)push[1]=d[1]+2*Math.abs(lc[1])+1e-3;/* chân: luôn lên mặt trên */out=V.add(out,Q.rot(bx.q,push));moved=true}}return moved?out:null}
// đẩy điểm ra khỏi các khúc thân (capsule)
function pushCapsules(pt,caps){let out=pt.slice(),moved=false;for(let [a,b,rad] of caps){let {c,d}=_segDist(out,a,b);if(d>=rad)continue;let dir=d>1e-6?V.mul(V.sub(out,c),1/d):[1,0,0];out=V.add(c,V.mul(dir,rad+1e-3));moved=true}return moved?out:null}
function torsoCaps(w,sc){let P=w.pos;return [[P.hips,P.chest||P.spine,.13*sc],[P.chest||P.spine,P.neck,.12*sc],[P.neck,V.add(P.head,[0,.09*sc,0]),.1*sc]]}
export function bodyCollide(p,id,t,local){let o=collideOpts(p);if(!o||!local)return {};let changed={},sc=local.bodyScale||1,e=actorTracks(p,id),ankleH=ankleHeight(local),terr=hasTerrain(p);
 const apply=r=>{if(!r)return;for(let j in r)if(r[j].every(Number.isFinite)){local.rot[j]=r[j];changed[j]=r[j]}};
 const leg=(s,target,q)=>{let w=fk(local);apply(solveHinge(w,local,s+'_hip',s+'_knee',s+'_ankle',target,q||w.q[s+'_ankle'],Q.rot(w.q.hips,[0,0,1]),1))};
 const arm=(s,target)=>{let w=fk(local),pole=V.sub(w.pos[s+'_elbow'],w.pos[s+'_shoulder']);apply(solveHinge(w,local,s+'_shoulder',s+'_elbow',s+'_wrist',target,w.q[s+'_wrist'],pole,-1))};
 const pinned=j=>(p.livePins||[]).some(c=>c.actor===id&&c.joint===j&&t>=c.from-1e-9&&t<=c.to+1e-9);/* khớp đang ghim: giữ đúng chỗ ghim */
 const floorAt=(x,z)=>terr?groundHit(p,t,x,z).y:0,floorOwn=terr;/* có địa hình: footLock lo sàn + mặt khối */
 // 1) chân đứng yên giữa hai key (chỉ phía không có track tiếp đất)
 if(o.plant&&!(e.contacts.L&&e.contacts.R)){let ts=keyTimesOf(p,id),ta=-Infinity,tb=Infinity;for(let x of ts){if(x<=t+1e-9)ta=x;else{tb=x;break}}
  if(Number.isFinite(ta)&&Number.isFinite(tb)&&t-ta>1e-6){let wa=fk(evalLocal(p,id,ta)),wb=fk(evalLocal(p,id,tb)),u=(t-ta)/(tb-ta);
   for(let s of ['L','R']){if(e.contacts[s])continue;let A=wa.pos[s+'_ankle'],B=wb.pos[s+'_ankle'];if(!A||!B||V.len(V.sub(A,B))>.015*sc)continue;if(A[1]>floorAt(A[0],A[2])+ankleH+.03*sc)continue;let goal=V.lerp(A,B,u),cur=fk(local).pos[s+'_ankle'];if(V.len(V.sub(goal,cur))<.002)continue;leg(s,goal,Q.slerp(wa.q[s+'_ankle'],wb.q[s+'_ankle'],u))}}}
 // 2) bàn chân: sàn + vật thể + chân kia
 for(let s of ['L','R']){let w=fk(local),a=w.pos[s+'_ankle'];if(!a||pinned(s+'_ankle'))continue;let target=a.slice(),tip=w.pos[s+'_toe2_1']||w.pos[s+'_toe2_0'];
  if(o.floor&&!floorOwn){let g=floorAt(a[0],a[2])+ankleH;if(target[1]<g)target[1]=g;if(tip){let gt=floorAt(tip[0],tip[2])+.01*sc;if(tip[1]<gt)target[1]=Math.max(target[1],a[1]+(gt-tip[1]))}}
  if(o.props){let r=pushProps(p,t,id,target,ankleH*.9,.35*sc);if(r)target=r;if(tip){let rt=pushProps(p,t,id,V.add(tip,V.sub(target,a)),.02*sc,.35*sc);if(rt)target=V.add(target,V.sub(rt,V.add(tip,V.sub(target,a))))}}
  if(o.self){let os=s==='L'?'R':'L',r=pushCapsules(target,[[w.pos[os+'_hip'],w.pos[os+'_knee'],.07*sc],[w.pos[os+'_knee'],w.pos[os+'_ankle'],.06*sc]]);if(r)target=r}
  if(V.len(V.sub(target,a))>1e-4)leg(s,target)}
 // 3) bàn tay: vật thể, thân mình, người khác
 let others=null;if(o.props)others=p.characters.filter(c=>c.id!==id).map(c=>{let l=evalLocal(p,c.id,t);return l?torsoCaps(fk(l),l.bodyScale||1):[]}).flat();
 for(let s of ['L','R']){let w=fk(local),a=w.pos[s+'_wrist'];if(!a||pinned(s+'_wrist'))continue;let target=a.slice(),r;
  if(o.props){r=pushProps(p,t,id,target,.045*sc,0);if(r)target=r;r=others.length?pushCapsules(target,others.map(c=>[c[0],c[1],c[2]+.04*sc])):null;if(r)target=r}
  if(o.self){r=pushCapsules(target,torsoCaps(w,sc).map(c=>[c[0],c[1],c[2]+.04*sc]));if(r)target=r}
  if(V.len(V.sub(target,a))>1e-4)arm(s,target)}
 return changed}

setPoseFilter(bodyCollide);
