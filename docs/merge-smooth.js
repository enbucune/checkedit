// RC21.129 · Gộp & làm mượt: coi mọi keyframe trong vùng là các bước của MỘT khối chuyển động.
//  1. gộp hai key sát nhau mà tư thế như nhau (bấm nhầm lệch 1–3 frame, gây khựng một nhịp);
//  2. mọi đoạn đổi sang 'flow' nên không dừng ở key.
// Giờ của từng key do người dựng quyết định nên giữ nguyên; tư thế cả người tại từng mốc cũng không đổi.
// Nhanh / chậm từng khâu: stages() + setStage() (bảng merge-ui.js). even:true = tự chia lại giây cho tốc độ đều (như "Rove Across Time"),
// khi đó đoạn cố ý đứng yên, đoạn cắt cảnh, đòn đánh / nảy và dữ liệu thu từng frame (mocap, vật lý) vẫn giữ nguyên độ dài.
import {tempoPoints,keyPin,flowBias,flowSoft,flowEase,jointLimit,sample,sampleCamera,evalLocal,fk,isContactTrack,isAttachTrack} from './core.js';
import {scaleRange} from './library.js';
import {checkBudget} from './work-budget.js';

const EFFECT=new Set(['strike','overshoot','anime:outBounce','anime:springSoft','anime:springFirm']);
// Đoạn bật nhảy / rơi / ngồi xuống: độ cao thân dùng easeIn / easeOut có chủ ý (trọng lực). Giữ nguyên kiểu của CẢ nhân vật trong đoạn đó,
// không thì thân lệch vị trí giữa hai key và chân lún sàn. Đoạn 'flow' kề bên tự nối theo vận tốc của nó.
const OWN=new Set(['easeIn','easeOut']);
const POINTS=['hips','chest','head',...['L','R'].flatMap(s=>['_elbow','_wrist','_knee','_ankle'].map(j=>s+j))];
const STILL=.005/* m · dưới mức này coi như đứng yên */,LEVER=.1/* m · quy đổi góc xoay ra quãng đường */,REST=1.5/* đoạn khởi động / hãm lại đi chậm hơn đoạn giữa */;
const rad=Math.PI/180,CAM=[1,2,3,5,6,7,8];

const same=(a,b,i)=>i===4?CAM.every(c=>Math.abs((a[c]??0)-(b[c]??0))<1e-9):a[1]===b[1];
// Các dãy key được làm mượt: [keys, vị trí ô ease]. Khoá chân và cầm vật là công tắc bật / tắt, không nội suy.
const lists=(p,cam)=>cam?[[p.cameraKeys||[],4]]:p.tracks.filter(t=>!isContactTrack(t)&&!isAttachTrack(t)).map(t=>[t.keys,2,t.actor]);

// Quãng đường nhìn thấy được giữa hai frame liền nhau (mét), cộng mọi nhân vật và vật thể có chuyển động.
function meter(p,cam){
 if(cam)return t=>{let [az,el,d,x,y,z]=[1,2,3,5,6,7].map(i=>sampleCamera(p.cameraKeys,t,i)),a=az*rad,e=el*rad;return [{pos:[[x,y,z],[x+Math.sin(a)*Math.cos(e)*d,y+Math.sin(e)*d,z+Math.cos(a)*Math.cos(e)*d]],q:[]}]};
 const ids=p.characters.map(c=>c.id).filter(id=>p.tracks.some(t=>t.actor===id)),objs=new Map();
 for(let t of p.tracks)if(t.actor.startsWith('@object:')&&/^[pr][xyz]$/.test(t.axis)&&t.joint==='$root'&&!p.tracks.some(x=>x.actor===t.actor&&isAttachTrack(x)))(objs.get(t.actor)||objs.set(t.actor,[]).get(t.actor)).push(t);
 return t=>[...ids.map(id=>{let w=fk(evalLocal(p,id,t));return {pos:POINTS.map(j=>w.pos[j]),q:POINTS.map(j=>w.q[j])}}),...[...objs.values()].map(ts=>{let v=[0,0,0,0,0,0];for(let tr of ts)v[(tr.axis[0]==='r'?3:0)+'xyz'.indexOf(tr.axis[1])]=sample(tr.keys,t)*(tr.axis[0]==='r'?rad*LEVER:1);return {pos:[v.slice(0,3),v.slice(3)],q:[]}})]}
function moved(a,b){let sum=0;for(let i=0;i<a.length;i++){let s=0,A=a[i],B=b[i];for(let k=0;k<A.pos.length;k++){let x=A.pos[k],y=B.pos[k];s+=(x[0]-y[0])**2+(x[1]-y[1])**2+(x[2]-y[2])**2;if(A.q[k]){let g=A.q[k],h=B.q[k],d=Math.min(1,Math.abs(g[0]*h[0]+g[1]*h[1]+g[2]*h[2]+g[3]*h[3]));s+=(2*Math.acos(d)*LEVER)**2}}sum+=Math.sqrt(s/A.pos.length)}return sum}

// Chia n frame theo trọng số, mỗi đoạn ít nhất min[i] frame, tổng giữ nguyên.
function share(n,w,min){let total=w.reduce((a,b)=>a+b,0),free=n-min.reduce((a,b)=>a+b,0);if(free<0||!(total>0))return null;
 let out=w.map(x=>x/total*n),low=new Set();for(;;){let bad=out.findIndex((x,i)=>!low.has(i)&&x<min[i]);if(bad<0)break;low.add(bad);let rest=n-[...low].reduce((a,i)=>a+min[i],0),sum=w.reduce((a,x,i)=>low.has(i)?a:a+x,0);out=w.map((x,i)=>low.has(i)?min[i]:x/sum*rest)}
 let r=out.map(Math.floor),left=n-r.reduce((a,b)=>a+b,0),order=out.map((x,i)=>[x-r[i],i]).sort((a,b)=>b[0]-a[0]);for(let i=0;i<left;i++)r[order[i%order.length][1]]++;return r}

// Mốc key (frame) trong vùng; đoạn thuộc dãy ≥ 5 key liền từng frame = dữ liệu thu sẵn.
const markers=(p,cam,lo,hi)=>{let s=new Set();for(let [ks] of lists(p,cam))for(let k of ks){let f=Math.round(k[0]*p.fps);if(f>=lo&&f<=hi)s.add(f)}return [...s].sort((a,b)=>a-b)};
const denseOf=(F,fps)=>{let gap=Math.max(1,Math.floor(fps/25)),d=F.slice(1).map((f,i)=>f-F[i]<=gap);return d.map((x,i)=>{if(!x)return false;let a=i,b=i;while(d[a-1])a--;while(d[b+1])b++;return b-a+1>=5})};
// Công tắc khoá chân / cầm vật nằm giữa hai mốc: chừa đủ frame để không bị nén chồng lên nhau.
const switches=(p,cam,a,b)=>cam?0:new Set(p.tracks.filter(t=>isContactTrack(t)||isAttachTrack(t)).flatMap(t=>t.keys.map(k=>Math.round(k[0]*p.fps))).filter(f=>f>a&&f<b)).size;
// Dời giờ xong thì khử sai số làm tròn để key nằm đúng frame.
function tidy(p){let near=t=>Math.abs(t*p.fps-Math.round(t*p.fps))<1e-3?Math.round(t*p.fps)/p.fps:t;for(let ks of [...p.tracks.map(t=>t.keys),p.cameraKeys||[],...(p.cameraRig?.cams||[]).map(c=>c.keys||[]),p.cameraRig?.cuts||[]])for(let k of ks)k[0]=near(k[0]);
 for(let o of [...p.notes||[],...p.intendedContacts||[],...p.livePins||[],...p.studio?.keyBlocks||[],...p.studio?.locks||[]])for(let k of ['t','until','from','to'])if(Number.isFinite(o[k]))o[k]=near(o[k])}

// Các khâu của khối: [{a, b (frame), dist (m), baked}]. Đoạn thu sẵn liền nhau tính là một khâu.
export function stages(p,{layer='motion',from=0,to=p.duration,measure=true}={}){let cam=layer==='camera',fps=p.fps,F=markers(p,cam,Math.round(from*fps),Math.round(to*fps)),d=denseOf(F,fps),out=[];
 for(let i=1;i<F.length;i++){if(d[i-1]&&d[i-2])out.at(-1).b=F[i];else out.push({a:F[i-1],b:F[i],dist:null,baked:!!d[i-1]})}
 if(measure&&out.length){let at=meter(p,cam);for(let s of out){let prev=at(s.a/fps);s.dist=0;for(let f=s.a+1;f<=s.b;f++){let now=at(f/fps);s.dist+=moved(prev,now);prev=now}}}
 return out}
// Đổi độ dài khâu [a, b] thành n frame. next = frame cuối của khâu kế: có thì khâu kế co giãn bù, mọi bước sau nó đứng yên; không có thì các bước sau dời theo.
export function setStage(p,{layer='motion',a,b,n,next=null}){let cam=layer==='camera',fps=p.fps,min=1+switches(p,cam,a,b),dur=p.duration;n=Math.max(min,Math.round(n));if(next!==null)n=Math.max(min,Math.min(n,next-a-1-switches(p,cam,b,next)));if(n===b-a)return n;
 if(next!==null)scaleRange(p,b/fps,next/fps,(next-a-n)/(next-b),{layer});scaleRange(p,a/fps,b/fps,n/(b-a),{layer});tidy(p);if(next!==null)p.duration=dur;return n}

// ---------- Khối (keyframe lớn) ----------
// Lưu ở p.studio.keyBlocks = [{id, name?, layer:'motion'|'camera', cam?, from, to (giây)}]; key nhỏ vẫn là key thật trong track, khối chỉ ghi khoảng.
const readBlocks=p=>Array.isArray(p.studio?.keyBlocks)?p.studio.keyBlocks.filter(b=>b&&Number.isFinite(b.from)&&Number.isFinite(b.to)&&b.from<=b.to):[];
const camOf=p=>p.cameraRig?p.cameraRig.edit??null:null;
const mine=(p,b,layer)=>(b.layer||'motion')===layer&&(layer!=='camera'||!p.cameraRig||(b.cam??p.cameraRig.cams?.[0]?.id)===camOf(p));
const span=(p,b,layer)=>{let F=markers(p,layer==='camera',Math.round(b.from*p.fps),Math.round(b.to*p.fps));return F.length>1?{id:b.id,name:b.name||'',a:F[0],b:F.at(-1),frames:F}:null};
// Các khối của lớp đang xem, theo thứ tự thời gian: [{id, name, a, b, frames}]. Khối còn dưới 2 key thì bỏ qua.
export function blocksOf(p,{layer='motion'}={}){return readBlocks(p).filter(b=>mine(p,b,layer)).map(b=>span(p,b,layer)).filter(Boolean).sort((x,y)=>x.a-y.a)}
// Xoá / dời key ở mép khối thì co mép khối về đúng key còn lại.
export function syncBlocks(p,{layer='motion'}={}){for(let b of readBlocks(p)){if(!mine(p,b,layer))continue;let s=span(p,b,layer);if(s){b.from=s.a/p.fps;b.to=s.b/p.fps}}}
export function removeBlock(p,id){if(p.studio?.keyBlocks)p.studio={...p.studio,keyBlocks:p.studio.keyBlocks.filter(b=>b.id!==id)}}
export function renameBlock(p,id,name){let b=readBlocks(p).find(b=>b.id===id);if(b){name=String(name||'').trim().slice(0,40);if(name)b.name=name;else delete b.name}}
// Gộp key thành khối rồi làm mượt. Có from/to = gộp đúng vùng đó (chạm khối nào thì nhập luôn khối đó), dùng khi muốn hành động đứng riêng một khối.
// Không có = key chưa gộp được nối tiếp vào khối đứng trước (không có thì khối đứng sau), để mọi khâu đều nằm trong một bảng;
// không còn key rời mà có nhiều khối thì nối tất cả thành một.
export function mergeBlock(p,{layer='motion',from,to}={}){
 const cam=layer==='camera',fps=p.fps,F=markers(p,cam,0,Math.round(p.duration*fps)),old=blocksOf(p,{layer}),res={id:null,made:0,keys:0,eased:0,merged:0,from:0,to:0};if(F.length<2)return res;
 let plan=[]/* {ids: khối cũ nhập vào, a, b} */;
 if(from!==undefined){let a=Math.round(from*fps),b=Math.round(to*fps),hit=old.filter(x=>x.a<=b&&x.b>=a);a=Math.min(a,...hit.map(x=>x.a));b=Math.max(b,...hit.map(x=>x.b));plan.push({ids:hit.map(x=>x.id),a,b})}
 else{let free=F.some(f=>!old.some(x=>f>=x.a&&f<=x.b)),run=[];const flush=()=>{if(run.length>1)plan.push({ids:[],a:run[0],b:run.at(-1)});run=[]};
  if(!free&&old.length>1||!old.length)plan.push({ids:old.map(x=>x.id),a:F[0],b:F.at(-1)});
  else if(free){let q=null;for(let f of F){let x=old.find(x=>f>=x.a&&f<=x.b);if(x){if(q?.ids[0]!==x.id){q={ids:[x.id],a:x.a,b:x.b,grown:false};plan.push(q);if(run.length){q.a=run[0];q.grown=true;run=[]}}continue}if(q){q.b=f;q.grown=true}else run.push(f)}flush();plan=plan.filter(x=>x.grown||!x.ids.length)}}
 // làm mượt cả đoạn nối từ key đứng ngay trước / ngay sau, để chỗ chuyển giữa hai khối cũng không khựng
 for(let x of plan.length?plan:old.map(x=>({a:x.a,b:x.b}))){let lo=F.filter(f=>f<x.a).at(-1)??x.a,hi=F.find(f=>f>x.b)??x.b,r=mergeSmooth(p,{layer,from:lo/fps,to:hi/fps});res.eased+=r.eased;res.merged+=r.merged}
 if(!plan.length)return res;
 let all=readBlocks(p),used=new Set(all.map(b=>b.id)),n=1,gone=new Set(plan.flatMap(x=>x.ids)),keep=all.filter(b=>!gone.has(b.id));
 for(let x of plan){let first=all.find(b=>b.id===x.ids[0]),id=first?.id;if(!id){while(used.has('k'+n))n++;id='k'+n;used.add(id)}
  let b={id,...(first?.name?{name:first.name}:{}),layer,...(cam&&camOf(p)?{cam:camOf(p)}:{}),from:x.a/fps,to:x.b/fps};keep.push(b);res.id=id;res.made++;let s=span(p,b,layer);res.keys+=s?.frames.length||0;res.from=b.from;res.to=b.to}
 p.studio={...p.studio,keyBlocks:keep};return res}

// Nhịp bên trong khâu [a, b]: s từ -1 (chậm trước) tới 1 (nhanh trước). Giờ, tư thế của mọi key và mọi khâu khác giữ nguyên.
export function setPace(p,{layer='motion',a,b,s}){let fr=t=>Math.round(t*p.fps),n=0;
 for(let [ks,i] of lists(p,layer==='camera')){let j=ks.findIndex(k=>fr(k[0])>=b);if(j<1||ks[j][i]==='hold')continue;
  // khớp có key bắc ngang qua khâu này: ghim giá trị đang có ở hai đầu khâu rồi mới đổi nhịp
  if(fr(ks[j-1][0])!==a||fr(ks[j][0])!==b){if(i!==2||flowBias(ks[j][2])===null||ks[j-1][1]===ks[j][1]||!Number.isFinite(ks[j][1])||fr(ks[j-1][0])>a)continue;let e=ks[j][2],pins=[a,b].filter(f=>f!==fr(ks[j-1][0])&&f!==fr(ks[j][0])).map(f=>[f/p.fps,+sample(ks,f/p.fps).toFixed(6),e]);ks.splice(j,0,...pins);j=ks.findIndex(k=>fr(k[0])===b)}
  while(ks[j].length<i)ks[j].push(0);ks[j][i]=flowEase(s,flowSoft(ks[j][i]));n++}
 return n}
export function paceOf(p,{layer='motion',a,b}){let fr=t=>Math.round(t*p.fps),c=new Map();for(let [ks,i] of lists(p,layer==='camera')){let j=ks.findIndex(k=>fr(k[0])===b);if(j<1||same(ks[j-1],ks[j],i))continue;let s=flowBias(ks[j][i])??0;c.set(s,(c.get(s)||0)+1)}return [...c].sort((x,y)=>y[1]-x[1])[0]?.[0]??0}

export function mergeSmooth(p,{layer='motion',from=0,to=p.duration,even=false}={}){
 const cam=layer==='camera',fps=p.fps,fr=t=>Math.round(t*fps),lo=fr(from),hi=fr(to),inside=f=>f>=lo&&f<=hi;
 let F=markers(p,cam,lo,hi),res={steps:0,eased:0,moved:0,merged:0,kept:0,from:0,to:0,times:[]};if(F.length<2)return res;
 const dense=()=>denseOf(F,fps);
 const all=()=>{let s=new Set();for(let [ks] of lists(p,cam))for(let k of ks)s.add(fr(k[0]));return [Math.min(...s),Math.max(...s)]};

 // 1 · gộp key trùng tư thế
 {let at=meter(p,cam),packed=dense(),locks=new Set(cam?[]:(p.studio?.manualLocks||[]).map(l=>l.frame)),L=lists(p,cam);
  const special=f=>L.some(([ks,i])=>ks.some(k=>fr(k[0])===f&&(EFFECT.has(k[i])||k[i]==='hold')));
  for(let i=1;i<F.length-1;i++){let a=F[i-1],b=F[i];if(b-a>Math.round(.1*fps)||packed[i-1]||locks.has(a)||locks.has(b)||special(a)||special(b)||moved(at(a/fps),at(b/fps))>=STILL)continue;
   for(let [ks] of L){let k=ks.findIndex(x=>fr(x[0])===b);if(k<0)continue;if(ks.some(x=>fr(x[0])===a))ks.splice(k,1);else ks[k][0]=a/fps}
   F.splice(i,1);packed.splice(i,1);i--;res.merged++}}

 // RC21.136 · bỏ vận tốc ghim (sinh ra khi chỉnh giữa hai key) ở các key nằm trong vùng, để vùng được nối mượt lại từ đầu
 if(!cam)for(let [ks] of lists(p,cam))for(let j=1;j<ks.length-1;j++)if(keyPin(ks[j])&&inside(fr(ks[j-1][0]))&&inside(fr(ks[j+1][0]))){ks[j].length=3;res.eased++}

 // Khi tự chia lại giây thì phải ghim tư thế ở mọi mốc, nên lúc đó kiểu có chủ ý cũng được tách ra.
 const lift=new Set();if(!cam&&!even)for(let t of p.tracks)if(t.joint==='$root'&&(t.axis==='y'||t.axis==='py'))t.keys.forEach((k,j)=>{if(j&&OWN.has(k[2])&&Math.abs(k[1]-t.keys[j-1][1])>.01)lift.add(t.actor+'|'+fr(k[0]))});
 const own=(e,actor,b)=>OWN.has(e)&&lift.has(actor+'|'+b);
 // Đoạn thẳng nằm gọn trong vùng thu từng frame: để nguyên, khỏi ghim thừa.
 const raw=dense(),baked=(k,a,b)=>k==='linear'&&F.every((f,s)=>!(f>=a&&F[s+1]<=b)||raw[s]);
 // Khớp không có key riêng ở một mốc thì ghim giá trị đang có tại đó, để cả tư thế ở mọi mốc giữ đúng khi đổi đường cong và dời giây.
 if(!cam){let add=[],n=0;for(let [ks,,who] of lists(p,cam)){if(ks.length<2||!ks.every(k=>Number.isFinite(k[1])))continue;let pins=[];
   for(let j=1;j<ks.length;j++){let a=fr(ks[j-1][0]),b=fr(ks[j][0]);if(!inside(a)||!inside(b)||ks[j-1][1]===ks[j][1]||ks[j][2]==='hold'||EFFECT.has(ks[j][2])||own(ks[j][2],who,b)||baked(ks[j][2],a,b)||!even&&flowBias(ks[j][2])!==null/* đã liền sẵn: đường cong không đổi, khỏi ghim (kẻo chân phải đặt thêm bước ở mốc chỉ chỉnh tay) */)continue;for(let f of F)if(f>a&&f<b)pins.push([f/fps,+sample(ks,f/fps).toFixed(6),'flow'])}
   if(pins.length){add.push([ks,pins]);n+=pins.length}}
  checkBudget(p,'keys',n+p.tracks.reduce((x,t)=>x+t.keys.length,0));for(let [ks,pins] of add){ks.push(...pins);ks.sort((x,y)=>x[0]-y[0])}}

 // 2 · mọi đoạn nằm trọn trong vùng: đi xuyên qua key
 const fixed=raw.map(x=>x?'dense':null),segs=F.length-1;
 for(let [ks,i,who] of lists(p,cam))for(let j=1;j<ks.length;j++){let a=fr(ks[j-1][0]),b=fr(ks[j][0]),e=ks[j][i]||'smooth';if(!inside(a)||!inside(b))continue;
  if(e==='hold'||EFFECT.has(e)){if(!same(ks[j-1],ks[j],i))for(let s=0;s<segs;s++)if(F[s]>=a&&F[s+1]<=b)fixed[s]=e==='hold'?'cut':'effect';continue}
  if(flowBias(e)!==null||own(e,who,b)||baked(e,a,b)||tempoPoints(e)/* RC21.146 · đường tốc độ anh tự vẽ thì giữ */)continue;while(ks[j].length<i)ks[j].push(0);ks[j][i]='flow';res.eased++}

 // 2b · gối động tác: tại key mà cả người đang chạy ở CẢ hai phía, khớp cũ lướt qua key trong lúc khớp mới bắt đầu, khỏi dừng hết cả người.
 // Không gối khi: phía sau cố ý đứng yên, chân + độ cao thân (kẻo lún sàn), ngón tay, hoặc lướt qua sẽ vượt giới hạn khớp.
 {let at=meter(p,cam),pose=F.map(f=>at(f/fps)),D=F.slice(1).map((f,s)=>fixed[s]?0:moved(pose[s],pose[s+1])),go=D.map((d,s)=>d>=STILL&&!fixed[s]),pace=D.reduce((a,d)=>a+d,0)/Math.max(1,F.slice(1).reduce((a,f,s)=>a+(go[s]?f-F[s]:0),0));
  for(let s=0;s<segs;s++)if(D[s]/(F[s+1]-F[s])<.12*pace&&F[s+1]-F[s]>=.3*fps)go[s]=false;
  const live=f=>{let i=F.indexOf(f);return i>0&&i<segs&&go[i-1]&&go[i]},tracks=cam?[null]:p.tracks.filter(t=>!isContactTrack(t)&&!isAttachTrack(t)&&t.keys.every(k=>Number.isFinite(k[1])));
  // đường đi của người / vật: chỉ gối khi còn đi tiếp, đi tới nơi rồi dừng thì không trôi lố
  const goes=(actor,ax,a,b)=>p.tracks.some(t=>t.actor===actor&&t.joint==='$root'&&ax.includes(t.axis)&&Math.abs(sample(t.keys,a/fps)-sample(t.keys,b/fps))>.01),PATH=['x','z','px','pz'];
  const soft=(t,v0,v,v1,m)=>{let f=F[m],d=.08*Math.max(Math.abs(v-v0),Math.abs(v1-v)),L=jointLimit(t.joint,t.axis);if(!d)return 0;
   if(/^[LR]_(hip|knee|ankle|toe|finger|hand)/.test(t.joint)||t.axis==='y'&&t.joint==='$root'||t.axis==='py'||/^s[xyz]$/.test(t.axis))return 0;
   if(t.joint==='$root'&&PATH.includes(t.axis))return goes(t.actor,PATH,F[m-1],f)&&goes(t.actor,PATH,f,F[m+1])?1:0;
   return L&&(v-d<L[0]&&v-d<Math.min(v0,v1)||v+d>L[1]&&v+d>Math.max(v0,v1))?0:1};
  for(let t of tracks){let ks=t?t.keys:p.cameraKeys,i=t?2:4,add=[],n=ks.length;
   for(let j=0;j<n;j++){let f=fr(ks[j][0]),e=ks[j][i],s=flowBias(e),prev=ks[j-1],next=ks[j+1];if(!inside(f)||!t&&(!prev||!next)||prev&&s===null||next&&flowBias(next[i])===null)continue;
    let m=F.indexOf(f),on=live(f),k=!on?0:t?soft(t,prev?prev[1]:ks[j][1],ks[j][1],next?next[1]:ks[j][1],m):1;
    // khớp đứng yên trước / sau key này (kể cả khớp mới bắt đầu, khớp vừa xong): chốt ở mốc kế để phần lướt chỉ nằm trong một khâu
    if(k&&t){if(!next||fr(next[0])>F[m+1])add.push([F[m+1]/fps,+sample(ks,F[m+1]/fps).toFixed(6),'flow']);if(!prev||fr(prev[0])<F[m-1])add.push([F[m-1]/fps,+sample(ks,F[m-1]/fps).toFixed(6),'flow'])}
    if(flowSoft(e)!==k){while(ks[j].length<i)ks[j].push(0);ks[j][i]=flowEase(s||0,k);res.eased++}}
   for(let k of add)if(!ks.some(x=>fr(x[0])===fr(k[0])))ks.push(k);if(add.length)ks.sort((x,y)=>x[0]-y[0])}}

 Object.assign(res,{steps:segs,kept:fixed.filter(Boolean).length,times:F.map(f=>f/fps),from:F[0]/fps,to:F.at(-1)/fps});if(!even)return res;

 // 3 · (chỉ khi even) đo quãng đường từng đoạn rồi chia lại giây
 checkBudget(p,'actorFrames',(F.at(-1)-F[0]+1)*Math.max(1,cam?1:p.characters.length));
 let at=meter(p,cam),D=F.slice(1).map((f,s)=>{if(fixed[s])return 0;let sum=0,prev=at(F[s]/fps);for(let g=F[s]+1;g<=f;g++){let now=at(g/fps);sum+=moved(prev,now);prev=now}return sum}),N=F.slice(1).map((f,s)=>f-F[s]);
 let go=D.map((d,s)=>s).filter(s=>!fixed[s]&&D[s]>=STILL),pace=go.reduce((a,s)=>a+D[s],0)/Math.max(1,go.reduce((a,s)=>a+N[s],0));
 for(let s=0;s<segs;s++)if(!fixed[s]&&(D[s]<STILL||D[s]/N[s]<.12*pace&&N[s]>=.3*fps))fixed[s]='still';
 const inner=F.slice(1).map((f,s)=>switches(p,cam,F[s],f)),M=N.slice(),[first,last]=all();
 const rest=(s,edge)=>edge===first||edge===last||fixed[s]==='still'||fixed[s]==='cut';
 for(let a=0;a<segs;a++){if(fixed[a])continue;let b=a;while(b+1<segs&&!fixed[b+1])b++;if(b>a){let ids=Array.from({length:b-a+1},(_,i)=>a+i),w=ids.map(s=>D[s]);if(rest(a-1,F[a]))w[0]*=REST;if(rest(b+1,F[b+1]))w[w.length-1]*=REST;
   share(F[b+1]-F[a],w,ids.map(s=>1+inner[s]))?.forEach((n,i)=>M[a+i]=n)}a=b}
 let G=[F[0]];for(let n of M)G.push(G.at(-1)+n);
 if(cam){let map=new Map(F.map((f,i)=>[f,G[i]]));for(let k of p.cameraKeys){let f=fr(k[0]);if(map.has(f)&&map.get(f)!==f)k[0]=map.get(f)/fps}}
 else if(G.some((g,i)=>g!==F[i])){let dur=p.duration;
  // từ cuối về đầu: đoạn trước đổi độ dài thì mọi thứ phía sau (khoá chân, ghim, ghi chú, khoá key) dời theo; tổng dời = 0
  for(let s=segs-1;s>=0;s--)if(M[s]!==N[s])scaleRange(p,F[s]/fps,F[s+1]/fps,M[s]/N[s],{layer:'motion'});tidy(p);p.duration=dur}
 res.steps=segs;res.moved=G.filter((g,i)=>g!==F[i]).length;res.kept=fixed.filter(Boolean).length;res.times=G.map(g=>g/fps);res.from=res.times[0];res.to=res.times.at(-1);return res}
