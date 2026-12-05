// Kiểm tra khung hình camera (Camera Studio): nhân vật bị cắt mép, mất đầu, mép dưới cắt đúng khớp, quá nhỏ,
// camera xuyên vào người, bị người khác che, hai người đứng quá sát. Đo trên camera timeline thật (cameraAt),
// gom theo shot. Thuần dữ liệu, không cần trình duyệt.
import {evalPose,fk,Q,V} from './core.js';
import {cameraAt} from './exporters.js';
import {production} from './production.js';

const SIDE={left:'trái',right:'phải'};
const PART={L_knee:'gối trái',R_knee:'gối phải',L_ankle:'cổ chân trái',R_ankle:'cổ chân phải'};

// Các điểm đại diện trên người (toạ độ thế giới).
export function bodyPoints(w){
 const s=w.bodyScale||1,h=s*(w.bodyProportions?.head??1),at=(j,o)=>V.add(w.pos[j],Q.rot(w.q[j],o.map(v=>v*s)));
 return {
  headTop:V.add(w.pos.head,Q.rot(w.q.head,[0,.2*h,.01*h])),headMid:V.add(w.pos.head,Q.rot(w.q.head,[0,.1*h,.03*h])),
  chest:w.pos.chest,hips:w.pos.hips,L_wrist:w.pos.L_wrist,R_wrist:w.pos.R_wrist,
  L_knee:w.pos.L_knee,R_knee:w.pos.R_knee,L_ankle:w.pos.L_ankle,R_ankle:w.pos.R_ankle,
  L_toe:at('L_ankle',[0,-.08,.13]),R_toe:at('R_ankle',[0,-.08,.13]),L_heel:at('L_ankle',[0,-.08,-.04]),R_heel:at('R_ankle',[0,-.08,-.04])};
}

// Chiếu điểm thế giới lên khung: x, y trong [-1, 1] là nằm trong khung; z = khoảng cách dọc trục nhìn.
export function project(cam,p,aspect){
 const v=V.sub(p,cam.pos),z=-V.dot(v,cam.back),t=Math.tan(cam.fov*Math.PI/360);
 if(z<=cam.near)return {x:0,y:0,z,inside:false,behind:true};
 const x=V.dot(v,cam.right)/(z*t*aspect),y=V.dot(v,cam.up)/(z*t);
 return {x,y,z,inside:Math.abs(x)<=1&&Math.abs(y)<=1,behind:false};
}

const area=b=>b?Math.max(0,b[2]-b[0])*Math.max(0,b[3]-b[1]):0;
const clip=b=>b&&[Math.max(-1,b[0]),Math.max(-1,b[1]),Math.min(1,b[2]),Math.min(1,b[3])];
const overlap=(a,b)=>area([Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]);

// Một thời điểm: danh sách vấn đề {type, actor, other?, detail?}.
export function framingAt(p,t,{aspect=16/9}={}){
 const cam=cameraAt(p,t),out=[],seen=[];
 for(const c of p.characters||[]){
  const l=evalPose(p,c.id,t);if(!l)continue;const w=fk(l),pts=bodyPoints(w),s=w.bodyScale||1,P={};
  for(const k in pts)P[k]=project(cam,pts[k],aspect);
  const all=Object.values(P),inside=all.filter(q=>q.inside);
  const near=Math.min(...Object.values(w.pos).map(q=>V.len(V.sub(q,cam.pos))));
  if(near<.2*s||(all.some(q=>q.behind)&&inside.length)){out.push({type:'inside',actor:c.id});continue}
  if(!inside.length){out.push({type:'offscreen',actor:c.id});continue}
  const torso=P.chest.inside||P.hips.inside;
  if(!P.headMid.inside&&torso)out.push({type:'head',actor:c.id});
  for(const j of ['chest','hips'])if(!P[j].inside&&Math.abs(P[j].x)>1){out.push({type:'side',actor:c.id,detail:P[j].x<0?'left':'right'});break}
  // Mép dưới cắt đúng ngang gối / cổ chân (nhìn như cụt khớp): khớp nằm sát mép dưới, phần trên vẫn trong khung.
  if(torso)for(const j of ['L_knee','R_knee','L_ankle','R_ankle'])if(Math.abs(P[j].y+1)<.05&&Math.abs(P[j].x)<=1){out.push({type:'joint',actor:c.id,detail:j});break}
  const ys=all.map(q=>q.y),xs=all.map(q=>q.x);
  if(inside.length===all.length&&(Math.max(...ys)-Math.min(...ys))/2<.1)out.push({type:'small',actor:c.id});
  seen.push({id:c.id,box:clip([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]),depth:P.hips.z,hips:w.pos.hips,s});
 }
 for(const a of seen)for(const b of seen){
  if(a===b)continue;
  if(a.depth<b.depth-.3&&area(b.box)>1e-6&&overlap(a.box,b.box)/area(b.box)>=.7)out.push({type:'hidden',actor:b.id,other:a.id});
  if(a.id<b.id&&Math.hypot(a.hips[0]-b.hips[0],a.hips[2]-b.hips[2])<.3*(a.s+b.s)/2)out.push({type:'close',actor:a.id,other:b.id});
 }
 return out;
}

const GAP=.25,MIN_INFO=.2;
const INFO={offscreen:'info',joint:'info',small:'info',hidden:'info',close:'info',inside:'warning',head:'warning',side:'warning'};
function text(x,name){
 const a=name(x.actor),o=x.other&&name(x.other);
 return {
  inside:[`Camera xuyên vào ${a}`,'Lùi camera ra hoặc đổi góc: hình sẽ thấy bên trong người.'],
  offscreen:[`${a} ở ngoài khung`,'Bình thường nếu cố ý (nhân vật ra khỏi khung). Nếu không, xoay camera hoặc dùng "Camera bám nhân vật".'],
  head:[`${a} mất đầu khỏi khung`,'Hạ / lùi camera, hoặc dùng ống kính góc rộng hơn (số mm nhỏ hơn).'],
  side:[`${a} bị mép ${SIDE[x.detail]} cắt mất nửa người`,'Xoay camera về phía nhân vật hoặc lùi ra để lấy trọn thân.'],
  joint:[`Mép dưới cắt đúng ngang ${PART[x.detail]} của ${a}`,'Cắt ngang khớp nhìn như cụt chân: hạ khung để lấy trọn bàn chân, hoặc nâng lên giữa đùi / ống chân.'],
  small:[`${a} quá nhỏ trong khung`,'Tiến camera lại gần hoặc dùng ống kính dài hơn (số mm lớn hơn).'],
  hidden:[`${a} bị ${o} che gần hết`,'Đổi góc camera hoặc dời một trong hai nhân vật sang bên.'],
  close:[`${a} và ${o} đứng quá sát nhau`,'Nếu không cố ý (ôm, vật), giãn khoảng cách để tránh xuyên người.']
 }[x.type];
}

/**
 * Quét cả timeline (hoặc [from, to]). Trả về {items:[{type, severity, actor, other, from, to, shot, message, fix}], uncompiled:[tên shot]}.
 * Các mốc liền nhau cùng một vấn đề được gộp thành một khoảng.
 */
export function framingReport(p,{aspect=16/9,from=0,to=p.duration,maxSamples=600}={}){
 const step=Math.max(1/p.fps,(to-from)/Math.max(1,maxSamples-1)),d=production(p);
 const shotAt=t=>d.shots.find(s=>t>=s.start-1e-9&&t<s.end-1e-9)||(t>=p.duration-1e-9?d.shots.find(s=>Math.abs(s.end-t)<1e-9):null);
 const names=Object.fromEntries((p.characters||[]).map(c=>[c.id,c.name?`${c.id} (${c.name})`:c.id]));
 const open=new Map(),items=[];
 const close=(k,x)=>{items.push(x);open.delete(k)};
 for(let i=0;;i++){
  const t=Math.min(to,+(from+i*step).toFixed(6)),sh=shotAt(t),label=sh?sh.name:'';
  const now=new Set();
  for(const x of framingAt(p,t,{aspect})){
   const k=[x.type,x.actor,x.other||'',x.detail||'',label].join('|');now.add(k);
   const cur=open.get(k);if(cur)cur.to=t;else{if(cur)close(k,cur);
    const [message,fix]=text(x,id=>names[id]||id);open.set(k,{type:x.type,severity:INFO[x.type],actor:x.actor,other:x.other||null,detail:x.detail||null,shot:label||null,from:t,to:t,message,fix})}
  }
  // vấn đề tạm biến mất dưới GAP giây (chân lướt qua mép khi bước) vẫn tính là một khoảng
  for(const [k,x] of [...open])if(!now.has(k)&&t-x.to>GAP+1e-9)close(k,x);
  if(t>=to)break;
 }
 for(const [k,x] of [...open])close(k,x);
 // lưu ý thoáng qua (khớp chạm mép, che, đứng sát trong chưa tới MIN_INFO giây) không phải lựa chọn khung hình: bỏ
 const kept=items.filter(x=>x.severity==='warning'||x.type==='offscreen'||x.to-x.from>=MIN_INFO-1e-9);items.length=0;items.push(...kept);
 for(const x of items){x.from=+x.from.toFixed(3);x.to=+x.to.toFixed(3)}
 items.sort((a,b)=>a.from-b.from||(a.severity==='warning'?-1:1));
 // Shot đã tạo nhưng chưa ghép: camera timeline giữa shot khác góc camera của shot.
 const uncompiled=d.shots.filter(s=>{const c=d.cameras.find(c=>c.id===s.camera);if(!c)return false;const m=cameraAt(p,(s.start+s.end)/2),st=[...m.state,m.lens];return st.some((v,i)=>Math.abs(v-c.state[i])>1e-3)}).map(s=>s.name);
 return {items,uncompiled};
}
