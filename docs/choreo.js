// Choreography solvers for AI agents (and the UI): land a strike exactly on a body part (hit), dodge with a
// guaranteed clearance (evade) and assert contact / no contact over a time range (expect).
// Everything is measured twice: on the frames the viewer actually sees, and on 4× sub-frame samples, because a
// fast limb can sweep through a body between two frames while every frame still shows a gap.
import {applyMotion,reach,faceTarget,allowContact,addNote,PEAK,normSide} from './library.js';
import {gapBetween,partCenter,PART_LABEL} from './contact.js';
import {fullReport,evalPose,fk} from './core.js';

const clone=o=>JSON.parse(JSON.stringify(o)),r3=v=>Math.round(v*1000)/1000,r4=v=>Math.round(v*1e4)/1e4;
const snapT=(p,t)=>Math.round(t*p.fps)/p.fps,cm=g=>(g*100).toFixed(1)+' cm',label=x=>PART_LABEL[x]||x;
export const STRIKE_PARTS={hand:s=>[s+'_hand',s+'_fingers',s+'_forearm'],foot:s=>[s+'_foot',s+'_shin']};

// smallest gap between a and b in [t0,t1] sampled every `step` s (sub-frame) or on whole frames only
function scan(p,a,b,t0,t1,step,opt){let w={t:t0,gap:Infinity};for(let t=t0;t<=t1+1e-9;t+=step){let g=gapBetween(p,t,a,b,opt);if(g.gap<w.gap)w=g}return w}
function scanFrames(p,a,b,t0,t1,opt){let w={t:t0,gap:Infinity};for(let f=Math.ceil(t0*p.fps-1e-6);f<=t1*p.fps+1e-6;f++){let g=gapBetween(p,f/p.fps,a,b,opt);if(g.gap<w.gap)w=g}return w}
const bisect=(lo,hi,f,n=16)=>{for(let i=0;i<n;i++){let m=(lo+hi)/2;if(f(m))hi=m;else lo=m}return hi};
// motion warnings / joint-limit warnings of one actor inside a time window
function warningsFor(p,actor,from,to){let R=fullReport(p),out=[];
 for(const m of R.motion)if(m.severity!=='info'&&(m.to??m.from??0)>=from-1e-9&&(m.from??0)<=to+1e-9&&String(m.message).includes(actor))out.push(`${m.code} ${m.from}–${m.to}s ${m.message}`);
 for(const w of [...R.validation.errors,...R.validation.warnings])if(String(w).startsWith(actor+'/'))out.push(String(w));return out}

// hit: `actor` strikes `target`'s body `part` with `limb` exactly at time `at` (snapped to a frame).
// The attack motion (punch for hands, kick for feet) is placed so its peak lands on `at`; a side kick first turns the
// kicking hip toward the target (face ±90); then IK puts the wrist/ankle on the part, stopping `stop` m short.
// `stop` is solved so the strike never sinks deeper than `depth` (default 4 mm) anywhere — including mid-swing,
// between frames — and the touch must be visible on the impact frame (gap ≤ `touch`, default 1 cm).
// Put the victim's reaction (fall, block…) AFTER this command, then verify with `expect`.
export function hit(p,c){const {actor,target,limb='R_hand',part}=c;
 if(!actor||!target)throw Error('hit cần actor (người đánh) và target (người bị đánh)');
 if(!part||!PART_LABEL[part])throw Error('part phải là một trong: '+Object.keys(PART_LABEL).join(', '));
 if(!/^[LR]_(hand|foot)$/.test(limb))throw Error('limb phải là L_hand / R_hand / L_foot / R_foot');
 if(c.at==null)throw Error('hit cần at = thời điểm trúng đòn (giây)');
 const side=limb[0],leg=limb.endsWith('foot'),motion=c.motion??(leg?'kick':'punch'),peak=PEAK[motion];
 if(typeof peak!=='number')throw Error(`motion "${motion}" không có đỉnh đòn (dùng punch, kick, swing_sword, counter, spin)`);
 const tI=snapT(p,c.at),t0=snapT(p,tI-peak),depth=c.depth??.004,touch=c.touch??.01,step=1/(p.fps*4),stopMax=c.stopMax??.6;
 if(t0<0)throw Error(`at quá sớm: ${motion} cần ${peak}s trước lúc trúng`);
 const strike=(leg?STRIKE_PARTS.foot:STRIKE_PARTS.hand)(side);
 const aim=c.aim||partCenter(p,tI,target,part);   // where the part is at impact, before any reaction of the victim
 const tFace=snapT(p,t0-.35);
 const make=(stop,off,hold)=>{const q=clone(p);if(off!=null)faceTarget(q,actor,target,tFace,{duration:.3,offset:off});
  const m=applyMotion(q,actor,motion,t0,{side,note:false}),r=stop==null?null:reach(q,actor,limb,aim,tI,{stop,hold,ease:'strike'});return {q,m,r}};
 let face=typeof c.face==='number'?c.face:null;
 if(face==null&&motion==='kick'&&c.face!==false){if(tFace<0)throw Error('at quá sớm: đá ngang cần thêm 0.35s để xoay hông');
  let best=Infinity;for(const off of [90,-90]){const w=fk(evalPose(make(null,off).q,actor,tI)).pos[side+'_ankle'],d=Math.hypot(w[0]-aim[0],w[1]-aim[1],w[2]-aim[2]);if(d<best){best=d;face=off}}}
 const W0=face!=null?tFace:t0;
 // For one hold time: smallest stop so the strike never sinks deeper than `depth` into the whole body; if that
 // leaves the target part out of reach, retry against the target part alone and report what blocks the way.
 const solve=hold=>{const W1=tI+hold+.15,worst=(stop,partsB)=>scan(make(stop,face,hold).q,actor,target,W0,W1,step,{partsA:strike,partsB}).gap;
  const stopFor=partsB=>worst(0,partsB)>-depth?0:worst(stopMax,partsB)<=-depth?stopMax:bisect(0,stopMax,s=>worst(s,partsB)>-depth);
  const judge=stop=>{const {q,m,r}=make(stop,face,hold),onPart=gapBetween(q,tI,actor,target,{partsA:strike,partsB:[part]}),first=gapBetween(q,tI,actor,target,{partsA:strike}),deep=scan(q,actor,target,W0,W1,step,{partsA:strike});
   const seen=onPart.gap<=touch+1e-9,shallow=deep.gap>-depth-.001;return {q,m,r,stop,hold,W1,onPart,first,deep,seen,shallow,landed:seen&&shallow}};
  const all=judge(stopFor(null));if(all.landed)return all;const sp=stopFor([part]);return sp<all.stop-1e-4?judge(sp):all};
 const holds=c.hold!=null?[c.hold]:leg?[.12,.2,.3]:[.1,.15,.25];let res=null;
 for(const h of holds){const x=solve(h);if(!res||x.landed&&!res.landed||!res.landed&&x.onPart.gap<res.onPart.gap)res=x;if(res.landed)break}
 const {q,m,r,stop,hold,W1,onPart,first,deep,seen,shallow,landed}=res;let problem=null,suggest=null;
 if(!shallow&&deep.partB!==part){problem=`${label(deep.partB)} của ${target} chặn đường: ${label(deep.partA)} của ${actor} xuyên vào ${cm(-deep.gap)} lúc ${deep.t}s`;suggest=`nếu muốn ${target} đỡ được thì đánh vào part "${deep.partB}"; nếu muốn trúng ${label(part)} thì đổi góc/khoảng cách, hoặc để ${target} né (evade)`}
 else if(!shallow){problem=`${label(deep.partA)} của ${actor} lún vào ${label(deep.partB)} ${cm(-deep.gap)} lúc ${deep.t}s`;suggest='đổi khoảng cách đứng hoặc thời điểm'}
 else if(!seen&&first.gap<=touch+1e-9&&first.partB!==part){problem=`trúng ${label(first.partB)} trước khi tới ${label(part)}`;suggest=`chọn part "${first.partB}", hoặc đổi góc đánh`}
 else if(!seen&&!r.reached){problem=`không với tới ${label(part)}: còn thiếu ${cm(onPart.gap)}`;suggest=`cho ${actor} đứng gần thêm khoảng ${(onPart.gap+.03).toFixed(2)} m (approach distance nhỏ hơn) rồi chạy lại`}
 else if(!seen){problem=`đúng frame trúng vẫn còn hở ${cm(onPart.gap)}`;suggest='đổi thời điểm at hoặc khoảng cách đứng'}
 if(c.strict&&!landed)throw Error('hit: '+problem);
 if(landed&&c.allow!==false)allowContact(q,{from:tI-.1,to:tI+hold+.15,actors:[actor,target]});
 if(c.note!==false)addNote(q,{t:t0,until:m.end,actor,motion,text:c.note||`${actor}: ${motion==='kick'?'đá':motion==='punch'?'đấm':motion} trúng ${label(part)} của ${target}`});
 return {project:q,landed,at:tI,start:t0,end:m.end,gap:onPart.gap,touched:first.gap<=touch+1e-9?{partA:first.partA,partB:first.partB,gap:first.gap}:null,
  maxDepth:r4(Math.max(0,-deep.gap)),stop:r3(stop),reached:r.reached,face,hold,warnings:warningsFor(q,actor,W0,W1+.2),problem,suggest}}

// evade: `actor` dodges the attack of `from` that peaks at `at`. Tries dodge side (L/R), distance (0.1–0.4 m) and
// how early to start (0 / 0.05 / 0.1 s before the peak); keeps the smallest dodge that leaves ≥ minGap (2 cm) between
// ALL parts of both bodies from `at − before` (0.4 s) to `until` (at + 0.5 s). gapIfStill proves the dodge is needed.
export function evade(p,c){const {actor}=c,from=c.from||c.attacker;if(!actor||!from)throw Error('evade cần actor (người né) và from (người ra đòn)');
 if(c.at==null)throw Error('evade cần at = lúc đòn tới (đỉnh đòn)');
 const ta=snapT(p,c.at),minG=c.minGap??.02,W=[Math.max(0,ta-(c.before??.4)),c.until??ta+.5],step=1/(p.fps*4);
 const still=scan(p,actor,from,W[0],W[1],step),base={gapIfStill:still.gap,wouldHit:still.gap<=.01};
 if(still.gap>=minG&&!c.force)return {project:p,evaded:true,needed:false,...base,gap:still.gap,problem:null,suggest:'đòn không tới, không cần né'};
 const sides=c.side?[normSide(c.side)]:['L','R'],dists=c.distance?[c.distance]:[.1,.15,.2,.25,.3,.35,.4],early=c.early!=null?[c.early]:[0,.05,.1];let best=null;
 for(const d of dists){for(const e of early)for(const s of sides){const t0=snapT(p,ta-PEAK.dodge-e);if(t0<0)continue;const q=clone(p),m=applyMotion(q,actor,'dodge',t0,{side:s,distance:d,note:false}),g=scan(q,actor,from,W[0],W[1],step);
  if(g.gap>=minG){best={q,m,s,d,e,t0,g};break}if(!best||g.gap>best.g.gap)best={q,m,s,d,e,t0,g,fail:true}}if(best&&!best.fail)break}
 if(!best||best.fail){if(c.strict)throw Error('evade: không né được đủ '+cm(minG));return {project:p,evaded:false,needed:true,...base,gap:best?.g.gap??still.gap,closest:best?.g??still,
  problem:`né tối đa vẫn chỉ chừa ${cm(best?.g.gap??still.gap)} (cần ${cm(minG)}): ${label((best?.g??still).partA)} ↔ ${label((best?.g??still).partB)} lúc ${(best?.g??still).t}s`,suggest:'cho người ra đòn đứng xa hơn / đánh muộn hơn, hoặc dùng block thay cho né'}}
 const {q,m,s,d,e,t0,g}=best;if(c.note!==false)addNote(q,{t:t0,until:m.end,actor,motion:'dodge',text:c.note||`${actor}: né ${s==='L'?'trái':'phải'} ${d} m tránh đòn của ${from}`});
 return {project:q,evaded:true,needed:true,side:s,distance:d,early:e,start:t0,end:m.end,gap:g.gap,closest:{partA:g.partA,partB:g.partB,t:g.t},...base,problem:null,suggest:null}}

// expect: assert what happens between a and b over [from,to] (or at one time `at`).
//   contact:'none'  → pass if every part stays more than minGap (default 1 cm) apart, sub-frame included.
//   contact:'touch' → pass if some real frame shows a touch (gap ≤ 1 cm) between partsA/partsB and NO part of either
//                     body sinks deeper than maxDepth (5 mm) — a reaction can swing an arm into the held fist.
// partsA / partsB limit which parts must touch (e.g. ['R_foot'] vs ['belly','hips']).
export function expect(p,c){const a=c.a||c.actor,b=c.b||c.target;if(!a||!b)throw Error('expect cần a và b (hai nhân vật)');
 const from=c.from??c.at,to=c.to??c.at;if(from==null)throw Error('expect cần from/to hoặc at');
 const kind=c.contact||'none',touch=c.touch??.01,opt={partsA:c.partsA,partsB:c.partsB},sub=scan(p,a,b,from,to,1/(p.fps*4),opt),fr=scanFrames(p,a,b,from,to,opt);let pass,message;
 const who=g=>`${a}.${label(g.partA)} ↔ ${b}.${label(g.partB)}`;
 if(kind==='none'){const lim=c.minGap??touch;pass=sub.gap>lim+1e-9;message=pass?`không chạm: khe nhỏ nhất ${cm(sub.gap)} lúc ${sub.t}s (${who(sub)})`:`CÓ CHẠM: ${who(sub)} khe ${cm(sub.gap)} lúc ${sub.t}s (yêu cầu > ${cm(lim)})`}
 else if(kind==='touch'){const maxDepth=c.maxDepth??.005,all=c.partsA||c.partsB?scan(p,a,b,from,to,1/(p.fps*4)):sub,seen=fr.gap<=touch+1e-9,shallow=all.gap>=-maxDepth-1e-9;pass=seen&&shallow;
  message=!seen?`KHÔNG THẤY CHẠM ở frame nào: gần nhất ${cm(fr.gap)} lúc ${fr.t}s (${who(fr)})`+(sub.gap<=touch?` — chỉ chạm giữa hai frame lúc ${sub.t}s`:''):!shallow?`LÚN QUÁ SÂU: ${who(all)} ${cm(-all.gap)} lúc ${all.t}s (tối đa ${cm(maxDepth)})`:`chạm ở frame ${fr.t}s: ${who(fr)} khe ${cm(fr.gap)} · lún sâu nhất ${cm(Math.max(0,-all.gap))} (mọi bộ phận)`;
  return finish({pass,contact:kind,from,to,gap:all.gap,t:all.t,partA:all.partA,partB:all.partB,frameGap:fr.gap,frameT:fr.t,message})}
 else throw Error('contact phải là "none" hoặc "touch"');
 return finish({pass,contact:kind,from,to,gap:sub.gap,t:sub.t,partA:sub.partA,partB:sub.partB,frameGap:fr.gap,frameT:fr.t,message});
 function finish(r){if(c.strict&&!r.pass)throw Error('expect: '+r.message);return r}}
