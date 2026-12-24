// Isolated manual pose edits on the shared sparse schema-v2 timeline.
// Protect every existing motion marker before modifying a numeric channel.
import {sample,presetChannels,isPresetTrack,evalLocal,RIG,flowBias,flowEase,keySlope,keyPin} from './core.js';
import {snapTime,frameIndex} from './editing.js';
import {checkBudget} from './work-budget.js';
const sig=(a,j,x)=>`${a}|${j}|${x}`;
function baseValue(p,a,j,x){if(a.startsWith('@object:')){if(j!=='$root')return 0;const o=p.objects[+a.slice(8)],i='xyz'.indexOf(x[1]);return x[0]==='p'?o.position[i]:x[0]==='s'?o.size[i]:0}if(typeof j==='string'&&j.startsWith('acc:'))return x[0]==='s'?1:0;const c=p.characters.find(c=>c.id===a);return j==='$root'?(x==='yaw'?c.yaw||0:c.position['xyz'.indexOf(x)]):0}
function lower(keys,t){let l=0,r=keys.length;while(l<r){let m=(l+r)>>1;if(keys[m][0]<t)l=m+1;else r=m}return l}
// RC21.136 · Chỉnh giữa hai key thì CHỈ khúc giữa hai key đó đổi.
// Đoạn cũ [a, b] có phải đường bậc ba không, và vận tốc hai đầu của nó. null = không cắt chính xác được (nảy, bezier, nhanh / chậm…).
function cubic(keys,i){const a=keys[i-1],b=keys[i],d=(b[1]-a[1])/(b[0]-a[0]),e=b[2]||'smooth';if(e==='linear')return {line:true,a:d,b:d};if(e==='smooth')return {a:0,b:0};if(e==='easeIn')return {a:0,b:3*d};if(e==='easeOut')return {a:3*d,b:0};if(flowBias(e)===0)return {a:keySlope(keys,i-1),b:keySlope(keys,i)};return null}
const slopeIn=(a,b,c,t)=>{const h=b[0]-a[0],u=(t-a[0])/h;return (b[1]-a[1])/h*6*u*(1-u)+c.a*(1-4*u+3*u*u)+c.b*(3*u*u-2*u)};
// Đặt vận tốc `v` cho key thứ i của danh sách mới; side = phía cần giữ nguyên hình. Vận tốc tự tính đã đúng thì khỏi ghim. Trả về false nếu không ghim được.
function pin(keys,i,v,side){const k=keys[i].slice(0,3);while(k.length<3)k.push('smooth');keys[i]=k;const near=x=>Math.abs(x-v)<=1e-7*Math.max(1,Math.abs(v));if(near(keySlope(keys,i)))return true;
 const p=keys[i-1],n=keys[i+1];if(!p||!n)return false;const d={n:(n[1]-k[1])/(n[0]-k[0]),p:(k[1]-p[1])/(k[0]-p[0])};for(const s of [side,side==='n'?'p':'n']){if(Math.abs(d[s])<1e-9&&Math.abs(v)>1e-9)continue;const r=Math.abs(v)<1e-9?0:v/d[s];if(Math.abs(r)>1e4)continue;k.push(s+(r.toFixed(7).replace(/\.?0+$/,'').replace(/^-0$/,'0')||'0'));if(Math.abs(keySlope(keys,i)-v)<=1e-5*Math.max(1,Math.abs(v)))return true;k.pop()}return false}
// Đoạn cong đi từ vận tốc v0 tới v1 giữa hai key, viết thành bezier (x chia đều nên đúng là đường bậc ba).
function bend(a,b,v0,v1){const d=(b[1]-a[1])/(b[0]-a[0]);if(Math.abs(d)<1e-6)return null;return `cubic-bezier(0.3333,${(v0/d/3).toFixed(4)},0.6667,${(1-v1/d/3).toFixed(4)})`}
// Các key chặn ở một phía của key đang sửa (side 'p' = trước, 'n' = sau), mang vận tốc của đường cong cũ.
// Đường bậc ba: 1 key ở mốc kề là trùng khít. Kiểu khác (nhanh / chậm, lực đánh, bezier…): mỗi mốc 1 key, chỗ uốn nhiều thì thêm tối đa 4 key
// cho lệch không quá 2 % quãng của đoạn đó. Không bám được thì trả về null (làm theo cách cũ).
function guardSide(p,old,frame,edit,side,marks){
 const near=side==='p'?marks.at(-1):marks[0],i=lower(old,near[0]),a=old[i-1],b=old[i];if(!a||!b)return null;
 const read=t=>sample(old,t),oi=side==='p'?i-1:i,inner=!!(old[oi-1]&&old[oi+1]),hold=b[2]==='hold',c=hold?null:cubic(old,i),end=side==='p'?0:1,e=1e-4;
 const v=c?(end?c.b:c.a):end?(read(b[0])-read(b[0]-e))/e:(read(a[0]+e)-read(a[0]))/e,flows=flowBias(b[2])!==null;
 const straight=hold||c?.line,loose=!straight&&(c?!inner&&Math.abs(v)>1e-9:!flows),exact=!!c&&!loose||hold/* bezier làm tròn số nên vẫn đặt key ở mọi mốc để tư thế tại mốc đúng tuyệt đối */,slope=t=>c?slopeIn(a,b,c,t):(read(t+e)-read(t-e))/(2*e);
 const rest=old.filter(k=>frameIndex(p,k[0])!==frame),far=(end?old[oi+1]:old[oi-1])?.[0]??old[oi][0],range=Math.abs(b[1]-a[1]);
 const build=at=>{const ks=[...rest.map(k=>k.slice()),edit,...at.map(t=>[t,read(t),hold?'hold':c?.line?'linear':'flow'])].sort((x,y)=>x[0]-y[0]),find=t=>ks.findIndex(k=>k[0]===t),o=find(old[oi][0]);
  if(!straight){let ease='flow';if(loose){const m=find(end?at.at(-1):at[0]);ease=end?bend(ks[m],ks[o],slope(ks[m][0]),v):bend(ks[o],ks[m],v,slope(ks[m][0]));if(!ease)return null;if(!end)ks[m][2]=ease}
   if(end)ks[o]=[ks[o][0],ks[o][1],ease];
   if(inner&&!pin(ks,o,loose?keySlope(old,oi):v,side))return null;for(const t of at)if(!pin(ks,find(t),slope(t),side))return null}
  let err=0,worst=0;for(let n=0;n<=60;n++){const x=near[0]+(far-near[0])*n/60,d=Math.abs(sample(ks,x)-read(x));if(d>err){err=d;worst=x}}
  return {keys:at.map(t=>ks[find(t)]),outer:ks[o],err,worst}};
 if(exact){const g=build([near[0]]);return g&&g.err<=1e-3*Math.max(1,range)?g:null}
 let at=marks.map(m=>m[0]),best=build(at);for(let n=0;n<4&&(!best||best.err>.02*range);n++){const lo=Math.min(near[0],old[oi][0]),hi=Math.max(near[0],old[oi][0]),x=snapTime(p,best&&best.worst>lo&&best.worst<hi?best.worst:(lo+hi)/2);
  if(!(x>lo&&x<hi)||at.some(t=>frameIndex(p,t)===frameIndex(p,x)))break;at=[...at,x].sort((q,r)=>q-r);const g=build(at);if(g&&(!best||g.err<best.err))best=g}
 return best&&best.err<=.12*range+1e-9?best:null}
/** keys = danh sách mới, old = danh sách cũ. Key cũ nào vừa có hàng xóm mới thì giữ vận tốc cũ nếu phía không đụng tới của nó là 'flow'.
 *  done = các key guardSide đã lo. */
function holdOutside(old,keys,done){const same=(x,y)=>x===undefined?y===undefined:y!==undefined&&x[0]===y[0]&&x[1]===y[1];
 for(let i=0;i<keys.length;i++){const k=keys[i];if(done.has(k))continue;const o=lower(old,k[0]),q=old[o];if(!q||q[0]!==k[0]||q[1]!==k[1])continue;
  const left=same(old[o-1],keys[i-1]),right=same(old[o+1],keys[i+1]);if(left&&right)continue;
  // phía còn nguyên: hàng xóm bên đó không đổi (hoặc đứng yên cùng giá trị)
  const flat=n=>n&&n[1]===k[1],p=keys[i-1],n=keys[i+1],keepL=p&&(left||flat(p))&&flowBias(k[2])!==null,keepR=n&&(right||flat(n))&&flowBias(n[2])!==null;
  if(keepL||keepR)pin(keys,i,keySlope(old,o),keepR?'n':'p');else if(keyPin(k))keys[i]=k.slice(0,3)}}
// RC21.18 · skipUnchanged: kênh chưa có track mà giá trị không đổi thì bỏ qua (auto-key chỉnh 1 trục vật thể không tạo thêm 8 track).
// RC21.143 · marks (Set khung hình, tuỳ chọn): chỉ bảo vệ tư thế tại các mốc này thay vì mọi mốc của nhân vật. Đường chuyển động của tay dùng key của riêng tay:
// không thì key của chân nằm ngay cạnh cũng ghim tay lại, tay giật về trong một khung.
export function independentEdits(p,time,edits,ease='smooth',{skipUnchanged=false,marks=null}={}){
 const t=snapTime(p,time),frame=frameIndex(p,t),index=new Map(p.tracks.map((tr,i)=>[sig(tr.actor,tr.joint,tr.axis),i])),markerCache=new Map();
 // RC21.18 · Mốc cần bảo vệ = mốc key của CHÍNH nhân vật / vật thể đang chỉnh (cộng giây 0), không phải mọi mốc của cả cảnh.
 // Trước đây chỉnh vật thể ở giây 2 thì key nhân vật khác ở 1,97 s và 2,03 s cũng bị "bảo vệ" → vật thể chỉ nháy lên đúng 1 frame.
 const markersOf=actor=>{if(markerCache.has(actor))return markerCache.get(actor);const times=new Map([[0,0]]);for(const tr of p.tracks)if(tr.actor===actor)for(const k of tr.keys){let f=frameIndex(p,k[0]);if(!times.has(f))times.set(f,k[0])}
  if(marks)for(const f of marks)if(!times.has(f))times.set(f,f/p.fps);
  const m=[...times].filter(([f])=>f!==frame&&(!marks||f===0||marks.has(f))).sort((a,b)=>a[0]-b[0]).map(([f,at])=>[at,f]);markerCache.set(actor,m);return m};
 if(edits.some(e=>(p.studio?.manualLocks||[]).some(l=>l.actor===e.actor&&l.frame===frame)))throw Error('Key đang được bảo vệ; mở bảo vệ trước khi chỉnh');
 const tracks=p.tracks.slice(),unique=new Map(edits.map(e=>[sig(e.actor,e.joint,e.axis),e]));let writes=0,guards=0;
 for(const [id,e] of unique){const {actor,joint,axis,value}=e;if(!Number.isFinite(value))throw Error('Giá trị key không hợp lệ');
  const i=index.get(id),tr=i===undefined?null:p.tracks[i];let old=tr?.keys;
  if(!old&&/^[LR]_finger/.test(joint)){const pt=p.tracks.find(x=>x.actor===actor&&x.joint===joint[0]+'_hand'&&isPresetTrack(x));if(pt)old=presetChannels(pt)[joint+'.'+axis]}
  old=old||[];const base=baseValue(p,actor,joint,axis),read=at=>old.length?sample(old,at):base;
  // If this channel already has precisely the requested value, no need to split its curve.
  const exact=old.find(k=>frameIndex(p,k[0])===frame);
  if(exact&&tr&&Math.abs(exact[1]-value)<1e-10&&(exact[2]||'smooth')===(e.ease||ease))continue;
  if(skipUnchanged&&!tr&&Math.abs(read(t)-value)<1e-9)continue;
  const keys=old.filter(k=>frameIndex(p,k[0])!==frame),atFrames=new Set(keys.map(k=>frameIndex(p,k[0])));
  // Only the original interpolation intervals touching this edit can be affected.
  const at=lower(keys,t),lo=at?keys[at-1][0]:-Infinity,hi=at<keys.length?keys[at][0]:Infinity;
  const added=[],done=new Set();
  // RC21.18 · Phía nào đường cong cũ là hằng số (kênh mới, trước key đầu / sau key cuối, hai key cùng giá trị) thì chỉ cần chặn ở mốc
  // gần nhất: ngoài mốc đó giá trị vẫn là hằng số cũ. Trước đây kênh mới nhận key chặn ở MỌI mốc của cả cảnh (vật thể mới: 9 × 126 key).
  const same=(a,b)=>Math.abs(a-b)<1e-12,L=keys[at-1],R=keys[at],still=(()=>{const i=lower(old,t+1e-9);return !old[i]||!old[i-1]||flowBias(old[i][2])===null||Math.abs(keySlope(old,i-1))<1e-9&&Math.abs(keySlope(old,i))<1e-9})()/* RC21.136 · hai key cùng giá trị nhưng kiểu có 'gối' vẫn nhúc nhích ở giữa */,leftConst=!L||(exact?same(L[1],exact[1]):(!R||same(L[1],R[1])&&still)),rightConst=!R||(exact?same(exact[1],R[1]):(!L||same(L[1],R[1])&&still));
  const markers=markersOf(actor);let cand=[];for(let j=lower(markers,lo);j<markers.length&&markers[j][0]<=hi;j++){const m=markers[j];if(!atFrames.has(m[1]))cand.push(m)}
  const before=cand.filter(m=>m[0]<t),after=cand.filter(m=>m[0]>t);cand=[...(leftConst?before.slice(-1):before),...(rightConst?after.slice(0,1):after)];
  // RC21.136 · Khớp này không có key ở mốc kề: chặn ở mốc đó bằng key mang vận tốc của đường cong cũ, phần bên ngoài giữ nguyên hình.
  // Trước đây chặn ở mọi mốc bằng ease cũ nên khớp khựng lại ở từng keyframe. Kiểu cong không cắt được (nảy, bezier…) thì vẫn làm như trước.
  for(const [side,list,flat] of [['p',before,leftConst],['n',after,rightConst]]){if(flat||!list.length)continue;const g=guardSide(p,old,frame,[t,value,e.ease||ease],side,list);if(!g)continue;
   for(const k of g.keys){added.push(k);done.add(k);atFrames.add(frameIndex(p,k[0]));guards++;checkBudget(p,'keys',guards+writes+1)}const i=keys.findIndex(k=>k[0]===g.outer[0]);if(i>=0)keys[i]=g.outer;done.add(g.outer);cand=cand.filter(m=>side==='p'?m[0]>t:m[0]<t)}
  for(const [mt,mf] of cand){const next=lower(old,mt);const oe=old[next]?.[2]||'smooth',fb=flowBias(oe);added.push([mt,read(mt),mt>t&&oe==='hold'&&rightConst?e.ease||ease:fb===null?oe:flowEase(fb)]);atFrames.add(mf);guards++;checkBudget(p,'keys',guards+writes+1)}
  // RC21.139 · Key 'giữ nguyên' app tự đặt cho khớp chưa cử động: đoạn đó vốn đứng yên nên kiểu 'giữ' chưa có tác dụng gì. Nay giá trị ở giữa đã đổi,
  // để nguyên 'giữ' thì khớp đứng im tới key sau rồi nhảy phắt một cái. Đổi sang kiểu của lần chỉnh này. Key 'giữ' có chủ ý (hai đầu khác giá trị) thì không đụng.
  if(R&&rightConst&&(R[2]==='hold')&&!same(value,R[1]))keys[at]=[R[0],R[1],e.ease||ease,...R.slice(3)];
  // RC21.143 · Chèn key vào giữa đoạn kiểu chậm dần hai đầu (smooth, easeInOut…): nửa sau giữ kiểu cũ thì khớp khựng lại đúng ở key mới rồi vọt đi.
  // Đổi nửa sau sang 'flow' để đi qua key mới liền mạch; vận tốc tới key sau vẫn do kiểu của đoạn kế quyết định nên bên ngoài không đổi.
  if(R&&!exact&&flowBias(e.ease||ease)!==null&&['smooth','easeInOut','easeIn','easeOut',undefined].includes(keys[at][2]))keys[at]=[R[0],R[1],'flow',...keys[at].slice(3)];
  added.push([t,value,e.ease||ease]);writes++;checkBudget(p,'keys',guards+writes);
  const sorted=[...keys,...added].sort((a,b)=>a[0]-b[0]);if(old.length)holdOutside(old,sorted,done);
  const next={...(tr||{actor,joint,axis}),keys:sorted};
  if(i===undefined)tracks.push(next);else tracks[i]=next;
 }
 return {tracks,writes,guards,time:t};
}
// Convert a complete desired pose to numeric channels. Explicit finger channels
// preserve interpolated hand presets at every protected marker (no stepwise bleed).
export function poseEdits(p,actor,time,desired,ease='smooth'){
 const current=evalLocal(p,actor,time),out=[];const add=(joint,axis,value,old)=>{if(Math.abs(value-old)>1e-9)out.push({actor,joint,axis,value,ease})};
 for(let k=0;k<3;k++)add('$root','xyz'[k],desired.pos[k],current.pos[k]);add('$root','yaw',desired.yaw,current.yaw);
 for(const [j] of RIG)for(let k=0;k<3;k++)add(j,'xyz'[k],desired.rot[j]?.[k]||0,current.rot[j]?.[k]||0);
 return out;
}

// Explicitly detach runtime constraints from one actor. Bake its visible poses
// at all existing motion markers, then remove only that actor's range locks.
// No changes to camera, other actors, or object tracks. Inter-marker curves are
// re-interpolated; this is intentionally a separate command, not auto-key.
import {evalPose,isContactTrack,withoutHolds} from './core.js';
export function detachActorConstraints(p,id,ease='smooth'){
 const c=p.characters.find(x=>x.id===id);if(!c)throw Error('Không tìm thấy nhân vật');
 const range=p.tracks.some(tr=>tr.actor===id&&isContactTrack(tr))||(p.livePins||[]).some(x=>x.actor===id);if(!range)return null;
 const byFrame=new Map([[0,0]]);for(const tr of p.tracks)for(const k of tr.keys)if(!byFrame.has(frameIndex(p,k[0])))byFrame.set(frameIndex(p,k[0]),k[0]);
 for(const x of p.livePins||[])if(x.actor===id)for(const t of [x.from,x.to])if(!byFrame.has(frameIndex(p,t)))byFrame.set(frameIndex(p,t),t);
 if(!byFrame.has(frameIndex(p,p.duration)))byFrame.set(frameIndex(p,p.duration),p.duration);
 const times=[...byFrame.values()].sort((a,b)=>a-b),channels=[...['x','y','z','yaw'].map(x=>['$root',x]),...RIG.flatMap(([j])=>[...'xyz'].map(x=>[j,x]))];
 checkBudget(p,'frames',times.length);checkBudget(p,'keys',times.length*channels.length);
 const bare=withoutHolds(p),poses=times.map(t=>evalPose(bare,id,t)),keepAcc=p.tracks.filter(tr=>tr.actor===id&&tr.joint?.startsWith('acc:')),tracks=p.tracks.filter(tr=>tr.actor!==id);
 for(const [joint,axis] of channels){const base=baseValue(p,id,joint,axis),vals=poses.map(l=>joint==='$root'?(axis==='yaw'?l.yaw:l.pos['xyz'.indexOf(axis)]):l.rot[joint]?.['xyz'.indexOf(axis)]||0);if(vals.every(v=>Math.abs(v-base)<1e-10))continue;tracks.push({actor:id,joint,axis,keys:times.map((t,i)=>[t,vals[i],ease])})}
 tracks.push(...keepAcc);
 return {...p,tracks,livePins:(p.livePins||[]).filter(x=>x.actor!==id)};
}
