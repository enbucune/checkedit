// RC21.56: transactional high-level choreography, using the existing measured solvers.
import {evalPose,fk,validate,fullReport,attachAt} from './core.js';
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
  const part=b.part??(type==='block'?'L_hand':type==='dodge'?'head':'belly');
  const preferred=finite(b.distance??(leg?1.1:type==='dodge'?.82:type==='block'?.9:.9),.35,2,'distance');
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
   let impact=ceil(p,guardAt+(leg?1.0:.65));if(impact+.7>limit)throw Error('không đủ thời gian trong until');
   if(type==='block')runOne(run,s,{op:'motion',actor:target,name:'block',at:snap(p,impact-.15)});
   let hit=runOne(run,s,{op:'hit',actor,target,limb,part,at:impact,allow:type!=='dodge',...(push?{push}:{}),note:false});
   let end=hit.end??impact+.7,ev=null;
   if(type==='dodge'){ev=runOne(run,s,{op:'evade',actor:target,from:actor,at:impact,until:impact+.5});if(!ev.evaded||!ev.wouldHit)throw Error(ev.problem||'đòn chưa chứng minh sẽ trúng nếu không né');end=Math.max(end,impact+.7,ev.end??0);}
   else if(!hit.landed)throw Error(hit.problem||'không chạm đúng');
   // Push solver and block may write keys beyond the attack clip. Never overlap a later beat with them.
   end=Math.max(end,...s.p.tracks.filter(tr=>tr.actor===actor||tr.actor===target).map(tr=>tr.keys.at(-1)?.[0]||0));
   let done=ceil(p,end+rest);if(done>limit||s.p.duration>p0.duration+1e-8)throw Error('combo vượt until/duration');
   if(type!=='dodge'){let g=gapBetween(s.p,impact,actor,target,{partsA:[limb],partsB:[part]}); // solver also measures forearm/shin; retain its full-surface result
    if(!Number.isFinite(g.gap))throw Error('Không đo được điểm chạm');}
   runOne(run,s,{op:'note',at:cursor,text:b.note??`${actor} → ${target}: ${type} · ${limb} · ${part}`,until:done,actor});
   best={p:s.p,done,entry:{beat:i+1,action:type,actor,target,part,limb,at:impact,end:done,distance:d,attempts:errors.length+1,landed:type==='dodge'?false:hit.landed,gap:type==='dodge'?ev.gap:hit.gap,maxDepth:type==='dodge'?0:hit.maxDepth,evaded:ev?.evaded??false,repairs:errors.slice()}};break;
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
export const DIRECTOR_COMMANDS={combo:{required:['beats'],description:'Chuỗi strike/block/dodge/wait, tự xếp thời gian và thử lại khoảng cách; nguyên tử.',defaults:{repair:true},beat:{action:['strike','block','dodge','wait'],actor:'id',target:'id',limb:['R_hand','L_hand','R_foot','L_foot'],part:'body part',distance:'m',recover:'s',push:'m (strike only)',run:'boolean'}},pin:{required:['actor','joint','from','to'],description:'Khóa cổ tay/cổ chân vào đích thế giới hoặc reference actor/object; kiểm tra sai số.'},blend:{required:['actor','from','to'],description:'Nội suy quaternion theo vùng, không sửa qua khóa/va chạm có chủ ý.'},repair:{required:['actor','from','to'],description:'Sửa lệch root có giới hạn, giữ khóa; từ chối nếu kiểm tra xấu hơn.'},audit:{required:[],description:'Báo cáo va chạm ở 1/2/4 mẫu mỗi frame, không sửa project.'}};
