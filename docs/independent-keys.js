// Isolated manual pose edits on the shared sparse schema-v2 timeline.
// Protect every existing motion marker before modifying a numeric channel.
import {sample,presetChannels,isPresetTrack,evalLocal,RIG} from './core.js';
import {snapTime,frameIndex} from './editing.js';
import {checkBudget} from './work-budget.js';
const sig=(a,j,x)=>`${a}|${j}|${x}`;
function baseValue(p,a,j,x){if(a.startsWith('@object:')){if(j!=='$root')return 0;const o=p.objects[+a.slice(8)],i='xyz'.indexOf(x[1]);return x[0]==='p'?o.position[i]:x[0]==='s'?o.size[i]:0}if(typeof j==='string'&&j.startsWith('acc:'))return x[0]==='s'?1:0;const c=p.characters.find(c=>c.id===a);return j==='$root'?(x==='yaw'?c.yaw||0:c.position['xyz'.indexOf(x)]):0}
function lower(keys,t){let l=0,r=keys.length;while(l<r){let m=(l+r)>>1;if(keys[m][0]<t)l=m+1;else r=m}return l}
// RC21.18 · skipUnchanged: kênh chưa có track mà giá trị không đổi thì bỏ qua (auto-key chỉnh 1 trục vật thể không tạo thêm 8 track).
export function independentEdits(p,time,edits,ease='smooth',{skipUnchanged=false}={}){
 const t=snapTime(p,time),frame=frameIndex(p,t),index=new Map(p.tracks.map((tr,i)=>[sig(tr.actor,tr.joint,tr.axis),i])),markerCache=new Map();
 // RC21.18 · Mốc cần bảo vệ = mốc key của CHÍNH nhân vật / vật thể đang chỉnh (cộng giây 0), không phải mọi mốc của cả cảnh.
 // Trước đây chỉnh vật thể ở giây 2 thì key nhân vật khác ở 1,97 s và 2,03 s cũng bị "bảo vệ" → vật thể chỉ nháy lên đúng 1 frame.
 const markersOf=actor=>{if(markerCache.has(actor))return markerCache.get(actor);const times=new Map([[0,0]]);for(const tr of p.tracks)if(tr.actor===actor)for(const k of tr.keys){let f=frameIndex(p,k[0]);if(!times.has(f))times.set(f,k[0])}
  const m=[...times].filter(([f])=>f!==frame).sort((a,b)=>a[0]-b[0]).map(([f,at])=>[at,f]);markerCache.set(actor,m);return m};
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
  const added=[];
  // RC21.18 · Phía nào đường cong cũ là hằng số (kênh mới, trước key đầu / sau key cuối, hai key cùng giá trị) thì chỉ cần chặn ở mốc
  // gần nhất: ngoài mốc đó giá trị vẫn là hằng số cũ. Trước đây kênh mới nhận key chặn ở MỌI mốc của cả cảnh (vật thể mới: 9 × 126 key).
  const same=(a,b)=>Math.abs(a-b)<1e-12,L=keys[at-1],R=keys[at],leftConst=!L||(exact?same(L[1],exact[1]):(!R||same(L[1],R[1]))),rightConst=!R||(exact?same(exact[1],R[1]):(!L||same(L[1],R[1])));
  const markers=markersOf(actor);let cand=[];for(let j=lower(markers,lo);j<markers.length&&markers[j][0]<=hi;j++){const m=markers[j];if(!atFrames.has(m[1]))cand.push(m)}
  const before=cand.filter(m=>m[0]<t),after=cand.filter(m=>m[0]>t);cand=[...(leftConst?before.slice(-1):before),...(rightConst?after.slice(0,1):after)];
  for(const [mt,mf] of cand){const next=lower(old,mt);added.push([mt,read(mt),old[next]?.[2]||'smooth']);atFrames.add(mf);guards++;checkBudget(p,'keys',guards+writes+1)}
  added.push([t,value,e.ease||ease]);writes++;checkBudget(p,'keys',guards+writes);
  const next={...(tr||{actor,joint,axis}),keys:[...keys,...added].sort((a,b)=>a[0]-b[0])};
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
import {evalPose,isContactTrack} from './core.js';
export function detachActorConstraints(p,id,ease='smooth'){
 const c=p.characters.find(x=>x.id===id);if(!c)throw Error('Không tìm thấy nhân vật');
 const range=p.tracks.some(tr=>tr.actor===id&&isContactTrack(tr))||(p.livePins||[]).some(x=>x.actor===id);if(!range)return null;
 const byFrame=new Map([[0,0]]);for(const tr of p.tracks)for(const k of tr.keys)if(!byFrame.has(frameIndex(p,k[0])))byFrame.set(frameIndex(p,k[0]),k[0]);
 for(const x of p.livePins||[])if(x.actor===id)for(const t of [x.from,x.to])if(!byFrame.has(frameIndex(p,t)))byFrame.set(frameIndex(p,t),t);
 if(!byFrame.has(frameIndex(p,p.duration)))byFrame.set(frameIndex(p,p.duration),p.duration);
 const times=[...byFrame.values()].sort((a,b)=>a-b),channels=[...['x','y','z','yaw'].map(x=>['$root',x]),...RIG.flatMap(([j])=>[...'xyz'].map(x=>[j,x]))];
 checkBudget(p,'frames',times.length);checkBudget(p,'keys',times.length*channels.length);
 const poses=times.map(t=>evalPose(p,id,t)),keepAcc=p.tracks.filter(tr=>tr.actor===id&&tr.joint?.startsWith('acc:')),tracks=p.tracks.filter(tr=>tr.actor!==id);
 for(const [joint,axis] of channels){const base=baseValue(p,id,joint,axis),vals=poses.map(l=>joint==='$root'?(axis==='yaw'?l.yaw:l.pos['xyz'.indexOf(axis)]):l.rot[joint]?.['xyz'.indexOf(axis)]||0);if(vals.every(v=>Math.abs(v-base)<1e-10))continue;tracks.push({actor:id,joint,axis,keys:times.map((t,i)=>[t,vals[i],ease])})}
 tracks.push(...keepAcc);
 return {...p,tracks,livePins:(p.livePins||[]).filter(x=>x.actor!==id)};
}
