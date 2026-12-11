// RC21.56: transactional high-level choreography, using the existing measured solvers.
import {migrate,evalLocal,evalPose,fk,V,validate,fullReport,checkMotion,optimize,jointLimit,JOINTS,HAND_PRESETS,DEFAULT_LENS,isPresetTrack,isContactTrack,isAttachTrack,attachAt,charHasAccJoint,objHasBone,lowestPoint,propTransform,propLowest,ankleHeight,hasTerrain,footGround,sample} from './core.js';
import {gapBetween} from './contact.js';
import {addLivePin,pinErrors} from './target-motion.js';
import {blendBridge,bakeAvoidance,scanCollisionRange} from './motion-polish.js';
const clone=structuredClone;
const finite=(v,a,b,n)=>{if(!Number.isFinite(v)||v<a||v>b)throw Error(`${n} phải trong khoảng ${a}–${b}`);return v};
const snap=(p,t)=>Math.round(t*p.fps)/p.fps;
const ceil=(p,t)=>Math.ceil(t*p.fps-1e-9)/p.fps;
const hips=(p,id,t)=>fk(evalPose(p,id,t)).pos.hips;
const gap=(p,a,b,t)=>{let x=hips(p,a,t),y=hips(p,b,t);return Math.hypot(x[0]-y[0],x[2]-y[2])};
const cast=(p,id)=>{if(!p.characters.some(c=>c.id===id))throw Error('Không có nhân vật '+id)};
const requireValid=p=>{let e=validate(p).errors;if(e.length)throw Error(e[0]);return p};
const ensureRange=(p,a,b)=>{finite(a,0,p.duration,'from');finite(b,0,p.duration,'to');if(b<=a)throw Error('to phải lớn hơn from')};
function protect(p,id,a,b){if(p.studio?.manualLocks?.some(x=>x.actor===id&&x.frame/p.fps>=a-1e-8&&x.frame/p.fps<=b+1e-8))throw Error('Vùng có key được bảo vệ của '+id);}
function one(run,p,c){let {project,results}=run(p,[c]);let r=results[0];if(!r.ok)throw Error(r.error);return {p:project,r};}
function runOne(run,state,c){let z=one(run,state.p,c);state.p=z.p;return z.r;}
// Each beat is built on a disposable copy; retries never leak keys or notes into the accepted scene.
export function directCombo(input,c,run){
 const p0=clone(input),start=finite(c.at??0,0,p0.duration,'at'),limit=c.until??p0.duration;
 finite(limit,start,p0.duration,'until');if(!Array.isArray(c.beats)||!c.beats.length||c.beats.length>16)throw Error('beats cần 1–16 hành động');
 let p=p0,cursor=ceil(p,start),log=[],actors=new Set(c.beats.flatMap(b=>[b.actor??c.actor,b.target??c.target]).filter(Boolean));
 for(let id of actors){cast(p,id);if((p.objects||[]).some((_,i)=>attachAt(p,i,start)?.to===id))throw Error('combo hiện chỉ hỗ trợ tay không');protect(p,id,start,limit);if(p.tracks.some(t=>t.actor===id&&t.keys.some(k=>k[0]>start+1e-8)))throw Error('combo chỉ nối sau key cuối của '+id+'; không ghi đè timeline có sẵn');if((p.livePins||[]).some(x=>x.actor===id&&x.to>=start&&x.from<=limit))throw Error('combo không ghi đè vùng có khóa điểm của '+id);}
 for(let i=0;i<c.beats.length;i++){
  const b=c.beats[i],actor=b.actor??c.actor,target=b.target??c.target,type=b.action??'strike';
  cast(p,actor);if(type!=='wait')cast(p,target);if(actor===target&&type!=='wait')throw Error('Hai nhân vật phải khác nhau');
  if(type==='wait'){let d=finite(b.duration??.3,.033,10,'duration');cursor=ceil(p,cursor+d);if(cursor>limit)throw Error('combo vượt until');log.push({beat:i+1,action:type,end:cursor});continue;}
  if(!['strike','block','dodge'].includes(type))throw Error('action phải là strike/block/dodge/wait');
  const limb=b.limb??'R_hand',leg=limb.endsWith('foot');if(!/^[LR]_(hand|foot)$/.test(limb))throw Error('limb không hợp lệ');
  const allowedM=leg?['kick','front_kick','low_kick']:['punch','hook','uppercut','combo_punch'];
  if(b.motion!=null&&!allowedM.includes(b.motion))throw Error(`motion của beat phải là ${allowedM.join('/')}`);
  const part=b.part??(type==='block'?'L_hand':type==='dodge'?'head':'belly');
  const preferred=finite(b.distance??(leg?(b.motion==='low_kick'?.92:b.motion==='front_kick'?.98:1.1):type==='dodge'?.82:type==='block'?.9:b.motion==='hook'||b.motion==='uppercut'?.78:.9),.35,2,'distance');
  const rest=finite(b.recover??.35,.15,2,'recover'),push=finite(b.push??0,0,.5,'push');
  if(type!=='strike'&&push)throw Error('push chỉ dùng cho strike');
  let tries=[preferred];if(b.repair!==false&&c.repair!==false)tries.push(...[-.05,.05,-.1,.1].map(d=>Math.round((preferred+d)*100)/100).filter(d=>d>=.35&&d<=2));
  let best=null,errors=[];
  for(let d of tries){try{
   let s={p:clone(p)},t=cursor;
   // Both performers face each other before the approach. When already too close, take a real backward step.
   let f1=runOne(run,s,{op:'face',actor,target,at:t,duration:.3}),f2=runOne(run,s,{op:'face',actor:target,target:actor,at:t,duration:.3});t=ceil(p,Math.max(f1.end,f2.end));
   let dist=gap(s.p,actor,target,t),move;if(dist<d-.035){move=runOne(run,s,{op:'motion',actor,name:'walk',at:t,distance:-(d-dist)});}else if(dist>d+.035){move=runOne(run,s,{op:'approach',actor,target,at:t,distance:d,run:b.run===true});}
   if(move)t=ceil(p,move.end+.12);
   // Anchor guard pose transition near the beat, not at an arbitrarily distant previous key.
   let guardAt=ceil(p,t+.24);for(let id of [actor,target]){runOne(run,s,{op:'pose',actor:id,name:'guard',at:guardAt});}
   let impact=ceil(p,guardAt+(leg?1.0:b.motion==='combo_punch'?.85:.65));if(impact+.7>limit)throw Error('không đủ thời gian trong until');
   if(type==='block')runOne(run,s,{op:'motion',actor:target,name:'block',at:snap(p,impact-.15)});
   let hit=runOne(run,s,{op:'hit',actor,target,limb,part,at:impact,allow:type!=='dodge',...(b.motion?{motion:b.motion}:{}),...(push?{push}:{}),note:false});
   let end=hit.end??impact+.7,ev=null;
   if(type==='dodge'){ev=runOne(run,s,{op:'evade',actor:target,from:actor,at:impact,until:impact+.5});if(!ev.evaded||!ev.wouldHit)throw Error(ev.problem||'đòn chưa chứng minh sẽ trúng nếu không né');end=Math.max(end,impact+.7,ev.end??0);}
   else if(!hit.landed)throw Error(hit.problem||'không chạm đúng');
   // Push solver and block may write keys beyond the attack clip. Never overlap a later beat with them.
   end=Math.max(end,...s.p.tracks.filter(tr=>tr.actor===actor||tr.actor===target).map(tr=>tr.keys.at(-1)?.[0]||0));
   let done=ceil(p,end+rest);if(done>limit||s.p.duration>p0.duration+1e-8)throw Error('combo vượt until/duration');
   if(type!=='dodge'){let g=gapBetween(s.p,impact,actor,target,{partsA:[limb],partsB:[part]}); // solver also measures forearm/shin; retain its full-surface result
    if(!Number.isFinite(g.gap))throw Error('Không đo được điểm chạm');}
   runOne(run,s,{op:'note',at:cursor,text:b.note??`${actor} → ${target}: ${type} · ${limb} · ${part}`,until:done,actor});
   best={p:s.p,done,entry:{beat:i+1,action:type,actor,target,part,limb,motion:hit.motion,at:impact,end:done,distance:d,attempts:errors.length+1,landed:type==='dodge'?false:hit.landed,gap:type==='dodge'?ev.gap:hit.gap,maxDepth:type==='dodge'?0:hit.maxDepth,evaded:ev?.evaded??false,repairs:errors.slice()}};break;
  }catch(e){errors.push(`${d.toFixed(2)}m: ${e.message}`)}}
  if(!best)throw Error(`Beat ${i+1} ${actor}→${target}: ${errors.join(' | ')}. Toàn combo chưa áp dụng.`);
  p=best.p;cursor=best.done;log.push(best.entry);
 }
 // Later beats must not silently invalidate earlier impacts. Re-measure final scene.
 for(let e of log.filter(x=>x.at!=null)){
   let opt={a:e.actor,b:e.target,from:e.at,to:e.at,contact:'touch',partsA:e.limb.endsWith('foot')?[e.limb,e.limb[0]+'_shin']:[e.limb,e.limb[0]+'_fingers',e.limb[0]+'_forearm'],partsB:[e.part],maxDepth:.005};
   if(e.evaded)opt={a:e.actor,b:e.target,from:e.at-.4,to:e.at+.5,contact:'none',minGap:.019};
   const {r}=one(run,p,{op:'expect',...opt});if(!r.pass)throw Error(`Nhịp ${e.beat} không còn đạt sau ghép: ${r.message}`);e.finalGap=r.frameGap??r.gap;
 }
 requireValid(p);return {project:p,end:cursor,actors:[...actors],beats:log,verified:log.filter(x=>x.landed||x.evaded).length};
}
export function directorPin(p,c){ensureRange(p,c.from,c.to);cast(p,c.actor);protect(p,c.actor,c.from,c.to);let target=c.target??fk(evalPose(p,c.actor,c.from)).pos[c.joint];let q=addLivePin(p,{...c,target});let pin=q.livePins.at(-1),max=0,count=0;let a=pin.from+pin.fade,b=pin.to-pin.fade;if(a>b)throw Error('fade quá dài, không còn đoạn khóa hoàn toàn');for(let t=a;t<=b+1e-9;t+=1/(p.fps*2)){let x=pinErrors(q,t).find(x=>x.actor===c.actor&&x.joint===c.joint);if(x){max=Math.max(max,x.error);count++;}}let tolerance=finite(c.tolerance??.02,.001,.2,'tolerance');if(!count||max>tolerance)throw Error(`Khóa không đạt: sai số ${(max*1000).toFixed(1)} mm (giới hạn ${tolerance*1000} mm)`);return {project:q,maxError:max,samples:count};}
export function directorBlend(p,c){ensureRange(p,c.from,c.to);protect(p,c.actor,c.from,c.to);if((p.livePins||[]).some(x=>x.actor===c.actor&&x.from<=c.to&&x.to>=c.from))throw Error('Không blend qua đoạn đã khóa');if((p.intendedContacts||[]).some(x=>x.from<=c.to&&x.to>=c.from&&(!x.actors||x.actors.includes(c.actor))))throw Error('Không blend qua đoạn va chạm có chủ ý');return {project:requireValid(blendBridge(p,c.actor,c.from,c.to,{mask:c.mask??'all',root:c.root===true}))};}
export function directorRepair(p,c){ensureRange(p,c.from,c.to);protect(p,c.actor,c.from,c.to);const opts={substeps:c.substeps??2},before=scanCollisionRange(p,c.actor,c.from,c.to,opts),r=bakeAvoidance(p,c.actor,c.from,c.to,{maxShift:c.maxShift??.15,fade:c.fade??.15}),after=scanCollisionRange(r.project,c.actor,c.from,c.to,opts);if(after.worst>before.worst+1e-6||after.frames>before.frames)throw Error('Sửa va chạm không cải thiện; đã giữ nguyên');return {project:requireValid(r.project),changed:r.changed,before:{frames:before.frames,worst:before.worst},after:{frames:after.frames,worst:after.worst},remaining:after.events.slice(0,20)};}
export function directorAudit(p,c){ensureRange(p,c.from??0,c.to??p.duration);let ids=c.actors??p.characters.map(x=>x.id);let scans=ids.map(id=>{let s=scanCollisionRange(p,id,c.from??0,c.to??p.duration,{substeps:c.substeps??2});return {actor:id,...s}});let report=fullReport(p);return {scans,summary:report.summary,issues:report.motion.filter(x=>x.severity!=='info').slice(0,30)};}

// RC21.76 · Tự sửa lỗi logic chuyển động & timeline (cấu trúc key/cameraRig, lật góc ±360°, vượt giới hạn khớp, trượt chân, xuyên sàn, chồng lấp/va chạm).
// Tôn trọng studio.manualLocks và livePins; mỗi bước sửa hình học chỉ được giữ khi báo cáo lỗi/cảnh báo thực sự giảm và không sinh lỗi mới.
export function fixProjectLogic(input,opts={}){
 const p0=migrate(clone(input)),before=fullReport(p0),actions=[];
 let q=clone(p0);
 if(!Number.isFinite(q.fps)||q.fps<=0){q.fps=30;actions.push('Đặt lại FPS = 30')}
 if(!Number.isFinite(q.duration)||q.duration<=0){q.duration=Math.max(1,1/q.fps);actions.push('Đặt lại thời lượng hợp lệ')}
 q.characters=Array.isArray(q.characters)?q.characters:[];q.tracks=Array.isArray(q.tracks)?q.tracks:[];
 const fps=q.fps,fr=t=>Math.round(t*fps),actorMap=new Map(q.characters.filter(c=>typeof c?.id==='string'&&c.id).map(c=>[c.id,c])),jointSet=new Set(JOINTS);
 const locked=new Set((q.studio?.manualLocks||[]).filter(l=>actorMap.has(l?.actor)&&Number.isSafeInteger(l?.frame)&&l.frame>=0).map(l=>l.actor+'|'+l.frame));
 const isLocked=(actor,t)=>locked.has(actor+'|'+fr(t));
 // 1. Chuẩn hoá cấu trúc track, key trùng frame / chưa sắp xếp, cameraRig, studio metadata & thời lượng.
 let droppedTracks=0,fixedKeys=0,dedupTracks=new Map();
 for(const t of q.tracks){
  if(!t||typeof t!=='object'||!Array.isArray(t.keys)){droppedTracks++;continue}
  const obj=/^@object:(\d+)$/.exec(t.actor||'');
  if(obj){const ob=q.objects?.[+obj[1]];if(!ob||(t.joint!=='$root'&&!objHasBone(ob,t.joint))||(t.joint==='$root'&&t.axis!=='attach'&&!/^[prs][xyz]$/.test(t.axis))){droppedTracks++;continue}}
  else{const ch=actorMap.get(t.actor);if(!ch){droppedTracks++;continue}
   if(typeof t.joint==='string'&&t.joint.startsWith('acc:')){if(!charHasAccJoint(ch,t.joint)){droppedTracks++;continue}}
   else if(t.joint!=='$root'&&!isPresetTrack(t)&&!isContactTrack(t)&&!jointSet.has(t.joint)){droppedTracks++;continue}}
  let cleaned=[];
  for(const k of t.keys){
   if(!Array.isArray(k)||k.length<2||!Number.isFinite(k[0])||k[0]<0){fixedKeys++;continue}
   let val=k[1],chg=false;
   if(isContactTrack(t)){if(val!==0&&val!==1&&val!==2){val=val>=.5?1:0;chg=true}}
   else if(isPresetTrack(t)){if(!HAND_PRESETS[val]){val='relaxed';chg=true}}
   else if(isAttachTrack(t)){if(val!==null&&(typeof val!=='object'||!actorMap.has(val.to)||!jointSet.has(val.joint))){val=null;chg=true}}
   else if(!Number.isFinite(val)){fixedKeys++;continue}
   if(chg)fixedKeys++;
   cleaned.push([k[0],val,...k.slice(2)]);
  }
  let sorted=cleaned.slice().sort((a,b)=>a[0]-b[0]);
  if(sorted.some((k,i)=>k[0]!==cleaned[i][0]))fixedKeys++;
  let byFrame=[];
  for(const k of sorted){const f=fr(k[0]);if(byFrame.length&&fr(byFrame.at(-1)[0])===f){byFrame[byFrame.length-1]=k;fixedKeys++}else byFrame.push(k)}
  if(!byFrame.length){droppedTracks++;continue}
  const sig=t.actor+'|'+t.joint+'|'+t.axis;if(dedupTracks.has(sig))droppedTracks++;
  dedupTracks.set(sig,{...t,keys:byFrame});
 }
 q.tracks=[...dedupTracks.values()];
 const cleanCamKeys=ks=>{if(!Array.isArray(ks))return [];let out=[];for(const k of ks){if(!Array.isArray(k)||k.length<4||![0,1,2,3].every(i=>Number.isFinite(k[i]))||k[0]<0){fixedKeys++;continue}let c=k.slice();if(Math.abs(c[2])>=90){c[2]=Math.max(-89,Math.min(89,c[2]));fixedKeys++}if(c[3]<=0){c[3]=.5;fixedKeys++}if(c[8]!==undefined&&(!Number.isFinite(c[8])||c[8]<=0)){c[8]=DEFAULT_LENS;fixedKeys++}out.push(c)}out.sort((a,b)=>a[0]-b[0]);return out.filter((k,i)=>{if(i&&k[0]===out[i-1][0]){fixedKeys++;return false}return true})};
 if(q.cameraKeys)q.cameraKeys=cleanCamKeys(q.cameraKeys);
 if(q.cameraRig!==undefined){
  const r=q.cameraRig;
  if(!r||typeof r!=='object'||!Array.isArray(r.cams)){delete q.cameraRig;actions.push('Xoá cameraRig hỏng')}
  else{let seen=new Set(),cams=[];for(const c of r.cams){if(typeof c?.id!=='string'||!c.id||seen.has(c.id))continue;seen.add(c.id);cams.push({...c,keys:cleanCamKeys(c.keys||[])})}
   if(!cams.length){delete q.cameraRig;actions.push('Xoá cameraRig rỗng')}
   else{r.cams=cams;if(!seen.has(r.edit)){r.edit=cams[0].id;actions.push('Khôi phục cameraRig.edit về '+r.edit)}
    if(Array.isArray(r.cuts)){let cuts=r.cuts.filter(c=>Array.isArray(c)&&Number.isFinite(c[0])&&c[0]>=0&&seen.has(c[1])).sort((a,b)=>a[0]-b[0]);r.cuts=cuts.filter((c,i)=>!i||fr(c[0])!==fr(cuts[i-1][0]))}else r.cuts=[]}}
 }
 if(Array.isArray(q.notes))q.notes=q.notes.filter(n=>Number.isFinite(n?.t)&&typeof n?.text==='string').map(n=>n.until!==undefined&&(!Number.isFinite(n.until)||n.until<n.t)?{...n,until:n.t}:n);
 if(Array.isArray(q.intendedContacts))q.intendedContacts=q.intendedContacts.filter(c=>Number.isFinite(c?.from)&&Number.isFinite(c?.to)).map(c=>c.to<c.from?{...c,from:c.to,to:c.from}:c);
 if(Array.isArray(q.livePins))q.livePins=q.livePins.filter(c=>c&&actorMap.has(c.actor)&&['L_wrist','R_wrist','L_ankle','R_ankle'].includes(c.joint)&&Number.isFinite(c.from)&&Number.isFinite(c.to)&&c.from>=0&&c.to>c.from&&(!c.reference||(c.reference.kind==='actor'&&actorMap.has(c.reference.actor)&&c.reference.actor!==c.actor)||(c.reference.kind==='object'&&!!q.objects?.[c.reference.index])));
 if(q.studio?.manualLocks)q.studio={...q.studio,manualLocks:q.studio.manualLocks.filter(l=>actorMap.has(l?.actor)&&Number.isSafeInteger(l?.frame)&&l.frame>=0)};
 if(q.studio?.ikKeys)q.studio={...q.studio,ikKeys:q.studio.ikKeys.filter(k=>actorMap.has(k?.actor)&&['L_wrist','R_wrist','L_ankle','R_ankle'].includes(k?.joint)&&Number.isFinite(k?.t)&&k.t>=0)};
 let maxT=q.duration;
 for(const t of q.tracks)for(const k of t.keys)if(k[0]>maxT)maxT=k[0];
 for(const k of q.cameraKeys||[])if(k[0]>maxT)maxT=k[0];
 for(const c of q.cameraRig?.cams||[])for(const k of c.keys||[])if(k[0]>maxT)maxT=k[0];
 for(const c of q.cameraRig?.cuts||[])if(c[0]>maxT)maxT=c[0];
 for(const c of q.livePins||[])if(c.to>maxT)maxT=c.to;
 if(maxT>q.duration+1e-6){q.duration=Math.ceil(maxT*fps)/fps;actions.push(`Mở rộng thời lượng lên ${q.duration.toFixed(2)}s cho vừa mọi key`)}
 if(droppedTracks||fixedKeys)actions.push(`Chuẩn hoá timeline (${droppedTracks} track lỗi/trùng, ${fixedKeys} key lệch/trùng frame)`);

 // 2. Chống lật góc Euler ±360° (ROTATION_FLIP / JOINT_SPEED) và kẹp giới hạn khớp giải phẫu (KNEE/ELBOW_HYPEREXTENSION).
 if(opts.angles!==false||opts.limits!==false){
  let unwrapped=0,clamped=0;
  for(const t of q.tracks){
   if(isPresetTrack(t)||isContactTrack(t)||isAttachTrack(t)||t.joint==='$root'||!/^[xyz]$/.test(t.axis))continue;
   const isChar=actorMap.has(t.actor),lim=isChar?jointLimit(t.joint,t.axis):null;
   if(opts.angles!==false){
    for(let i=1;i<t.keys.length;i++){
     const prev=t.keys[i-1][1],cur=t.keys[i][1];
     if(Math.abs(cur-prev)>180&&!isLocked(t.actor,t.keys[i][0])){
      const cand=cur+360*Math.round((prev-cur)/360);
      if(!lim||(cand>=lim[0]-5&&cand<=lim[1]+5)){t.keys[i][1]=+cand.toFixed(4);unwrapped++}
     }
    }
   }
   if(opts.limits!==false&&lim){
    for(const k of t.keys){
     if(isLocked(t.actor,k[0]))continue;
     if(k[1]<lim[0]-1e-6||k[1]>lim[1]+1e-6){k[1]=+Math.max(lim[0],Math.min(lim[1],k[1])).toFixed(4);clamped++}
    }
   }
  }
  if(unwrapped)actions.push(`Sửa lật góc ±360° trên ${unwrapped} key`);
  if(clamped)actions.push(`Kẹp ${clamped} key khớp về biên độ giải phẫu (chống gập ngược gối/khuỷu)`);
 }

 // 3. Tự ghim khoá chân chống trượt sàn (FOOT_SLIDE) có kiểm tra tầm với để không sinh FOOT_LOCK_STRETCH.
 if(opts.contacts!==false){
  const curIssues=checkMotion(q),slidingActors=new Set(curIssues.filter(i=>i.code==='FOOT_SLIDE').map(i=>i.actor));
  const N=Math.max(1,Math.round(q.duration*fps)),terr=hasTerrain(q);let pinned=0;
  for(const id of slidingActors){
   const spec=actorMap.get(id);if(!spec)continue;
   const sc=spec.bodyScale||1,ah=ankleHeight(spec),tol=.028*sc,maxSpd=.65*Math.max(1,sc),minF=Math.max(2,Math.ceil(.15*fps));
   const samples=Array.from({length:N+1},(_,f)=>{const t=Math.min(q.duration,f/fps),w=fk(terr?evalPose(q,id,t):evalLocal(q,id,t));return {t,w}});
   for(const s of ['L','R']){
    if(q.tracks.some(tr=>tr.actor===id&&tr.joint===s+'_foot'&&tr.axis==='contact'))continue;
    const legReach=(V.len(V.sub(samples[0].w.pos[s+'_knee'],samples[0].w.pos[s+'_hip']))+V.len(V.sub(samples[0].w.pos[s+'_ankle'],samples[0].w.pos[s+'_knee'])))*.96;
    let runs=[],begin=-1,anchor=null;
    for(let f=0;f<=N;f++){
     const a=samples[f].w.pos[s+'_ankle'],b=samples[Math.max(0,f-1)].w.pos[s+'_ankle'],g=terr?footGround(q,samples[f].t,samples[f].w,s):0;
     const sp=Math.hypot(a[0]-b[0],a[2]-b[2])*fps,onFloor=Math.abs(a[1]-(g+ah))<=tol&&sp<=maxSpd;
     const inReach=!anchor||V.len(V.sub(samples[f].w.pos[s+'_hip'],[anchor[0],g+ah,anchor[2]]))<=legReach;
     if(onFloor&&!inReach&&begin>=0){if(f-begin>=minF)runs.push([begin,f]);begin=f;anchor=a.slice();continue}
     if(onFloor&&begin<0){begin=f;anchor=a.slice()}
     if((!onFloor||f===N)&&begin>=0){const end=onFloor&&f===N?f+1:f;if(end-begin>=minF)runs.push([begin,end]);begin=-1;anchor=null}
    }
    if(!runs.length)continue;
    let keys=[[0,0]];for(const [a,b] of runs){if(a===0)keys[0]=[0,1];else keys.push([+(a/fps).toFixed(6),1]);if(b<=N)keys.push([+(Math.min(q.duration,b/fps)).toFixed(6),0])}
    const cand={...q,tracks:[...q.tracks,{actor:id,joint:s+'_foot',axis:'contact',keys}]};
    const beforeM=checkMotion(q).filter(x=>x.actor===id),afterM=checkMotion(cand).filter(x=>x.actor===id);
    const badCode=x=>x.code==='FOOT_LOCK_STRETCH'||x.code==='KNEE_HYPEREXTENSION'||x.code==='GROUND_PENETRATION';
    if(afterM.filter(x=>x.code==='FOOT_SLIDE').length<beforeM.filter(x=>x.code==='FOOT_SLIDE').length&&afterM.filter(badCode).length<=beforeM.filter(badCode).length){
     q=cand;pinned+=runs.length;
    }
   }
  }
  if(pinned)actions.push(`Tự khoá chân ${pinned} đoạn chống trượt sàn`);
 }

 // 4. Sửa xuyên sàn cho nhân vật (GROUND_PENETRATION) và đạo cụ (PROP_UNDER_FLOOR).
 if(opts.ground!==false){
  const N=Math.max(1,Math.round(q.duration*fps));let liftedActors=0,liftedProps=0;
  for(const c of q.characters){
   const sc=c.bodyScale||1,lifts=new Float64Array(N+1);let need=false;
   for(let f=0;f<=N;f++){const t=Math.min(q.duration,f/fps);if(isLocked(c.id,t))continue;const low=lowestPoint(fk(evalPose(q,c.id,t)));if(low<-.01*sc){lifts[f]=-low+.003*sc;need=true}}
   if(!need)continue;
   const sm=lifts.map((v,i)=>Math.max(v,(lifts[i-1]||0)*.6,(lifts[i+1]||0)*.6));
   const tr=q.tracks.find(t=>t.actor===c.id&&t.joint==='$root'&&t.axis==='y');
   const keys=[];for(let f=0;f<=N;f++){const t=+(Math.min(q.duration,f/fps)).toFixed(6),baseY=tr?.keys?.length?sample(tr.keys,t):c.position[1];keys.push([t,+(baseY+sm[f]).toFixed(4),'linear'])}
   const cand={...q,tracks:[...q.tracks.filter(t=>!(t.actor===c.id&&t.joint==='$root'&&t.axis==='y')),{actor:c.id,joint:'$root',axis:'y',keys}]};
   if(validate(cand).errors.length===0&&checkMotion(cand).filter(x=>x.actor===c.id&&x.code==='GROUND_PENETRATION').length<checkMotion(q).filter(x=>x.actor===c.id&&x.code==='GROUND_PENETRATION').length){q=cand;liftedActors++}
  }
  (q.objects||[]).forEach((o,i)=>{
   if(o?.terrain)return;
   const act='@object:'+i,moving=q.tracks.some(t=>t.actor===act&&(t.axis==='attach'||t.keys.length>1));
   if(!moving){const tf=propTransform(q,i,0),low=propLowest(tf);if(low<-.01){o.position=[o.position[0],+(o.position[1]-low).toFixed(4),o.position[2]];liftedProps++}return}
   let lifts=new Float64Array(N+1),need=false;
   for(let f=0;f<=N;f++){const t=Math.min(q.duration,f/fps),tf=propTransform(q,i,t);if(tf.held)continue;const low=propLowest(tf);if(low<-.015){lifts[f]=-low+.002;need=true}}
   if(!need)return;
   const tr=q.tracks.find(t=>t.actor===act&&t.joint==='$root'&&t.axis==='py');
   const keys=[];for(let f=0;f<=N;f++){const t=+(Math.min(q.duration,f/fps)).toFixed(6),baseY=tr?.keys?.length?sample(tr.keys,t):o.position[1];keys.push([t,+(baseY+lifts[f]).toFixed(4),'linear'])}
   q.tracks=[...q.tracks.filter(t=>!(t.actor===act&&t.joint==='$root'&&t.axis==='py')),{actor:act,joint:'$root',axis:'py',keys}];liftedProps++;
  });
  if(liftedActors)actions.push(`Nâng ${liftedActors} nhân vật hết xuyên sàn`);
  if(liftedProps)actions.push(`Nâng ${liftedProps} vật thể hết chìm dưới sàn`);
 }

 // 5. Tách chồng lấp & tránh va chạm ngoài ý đồ (ACTOR_OVERLAP / LIMB_COLLISION / xuyên vật thể).
 if(opts.collisions!==false&&q.duration>=1/fps){
  let avoided=0;
  for(const c of q.characters){
   if((q.studio?.manualLocks||[]).some(l=>l.actor===c.id))continue;
   const curM=checkMotion(q),hasHit=curM.some(x=>(x.code==='ACTOR_OVERLAP'||x.code==='LIMB_COLLISION')&&(x.actor===c.id||x.other===c.id));
   let scan0=null;try{scan0=scanCollisionRange(q,c.id,0,q.duration,{substeps:1})}catch{}
   if(!hasHit&&!scan0?.frames)continue;
   try{
    const r=bakeAvoidance(q,c.id,0,q.duration,{maxShift:opts.maxShift??.35,fade:0});
    if(!r.changed||validate(r.project).errors.length)continue;
    const rep0=fullReport(q),rep1=fullReport(r.project),scan1=scanCollisionRange(r.project,c.id,0,q.duration,{substeps:1});
    if(rep1.summary.errors<=rep0.summary.errors&&(rep1.summary.warnings<rep0.summary.warnings||(scan0&&scan1.frames<scan0.frames&&rep1.summary.warnings<=rep0.summary.warnings))){
     q=r.project;avoided+=r.changed;
    }
   }catch{}
  }
  if(avoided)actions.push(`Dịch tránh va chạm trên ${avoided} frame`);
 }

 // 6. Rút gọn lossless các key dư thừa.
 if(opts.optimize!==false&&validate(q).errors.length===0){
  const opt=optimize(q,{preserveKeyTimes:true});
  if(validate(opt.project).errors.length===0){
   if(opt.report.keysAfter<opt.report.keysBefore)actions.push(`Tối ưu lossless ${opt.report.keysBefore} → ${opt.report.keysAfter} key`);
   q=opt.project;
  }
 }
 const after=fullReport(q);
 return {project:q,fixed:actions.length,actions,before:before.summary,after:after.summary};
}
export function directorFix(p,c){return fixProjectLogic(p,c);}
export const DIRECTOR_COMMANDS={combo:{required:['beats'],description:'Chuỗi strike/block/dodge/wait, tự xếp thời gian và thử lại khoảng cách; nguyên tử.',defaults:{repair:true},beat:{action:['strike','block','dodge','wait'],actor:'id',target:'id',limb:['R_hand','L_hand','R_foot','L_foot'],motion:['punch','hook','uppercut','combo_punch','kick','front_kick','low_kick'],part:'body part',distance:'m',recover:'s',push:'m (strike only)',run:'boolean'}},pin:{required:['actor','joint','from','to'],description:'Khóa cổ tay/cổ chân vào đích thế giới hoặc reference actor/object; kiểm tra sai số.'},blend:{required:['actor','from','to'],description:'Nội suy quaternion theo vùng, không sửa qua khóa/va chạm có chủ ý.'},repair:{required:['actor','from','to'],description:'Sửa lệch root có giới hạn, giữ khóa; từ chối nếu kiểm tra xấu hơn.'},audit:{required:[],description:'Báo cáo va chạm ở 1/2/4 mẫu mỗi frame, không sửa project.'},fix:{required:[],description:'Tự động chuẩn hoá timeline, chống lật góc ±360°, kẹp giới hạn khớp, tự khoá chân trượt, nâng xuyên sàn và tách va chạm.'}};
