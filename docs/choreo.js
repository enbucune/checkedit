// Choreography solvers for AI agents (and the UI): land a strike exactly on a body part (hit), dodge with a
// guaranteed clearance (evade) and assert contact / no contact over a time range (expect).
// Everything is measured twice: on the frames the viewer actually sees, and on 4× sub-frame samples, because a
// fast limb can sweep through a body between two frames while every frame still shows a gap.
import {applyMotion,reach,faceTarget,allowContact,addNote,PEAK,normSide,ARM_JOINTS,setKey,findTrack} from './library.js';
import {gapBetween,partCenter,PART_LABEL,partLabel,heldProps} from './contact.js';
import {attachAt} from './core.js';
import {fullReport,evalPose,evalLocal,fk} from './core.js';

const clone=o=>JSON.parse(JSON.stringify(o)),r3=v=>Math.round(v*1000)/1000,r4=v=>Math.round(v*1e4)/1e4;
const snapT=(p,t)=>Math.round(t*p.fps)/p.fps,cm=g=>(g*100).toFixed(1)+' cm';let LP=null;const label=x=>partLabel(LP,x);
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
function hitOnce(p,c){LP=p;const {actor,target,limb='R_hand',part}=c;
 if(!actor||!target)throw Error('hit cần actor (người đánh) và target (người bị đánh)');
 if(!part||!(PART_LABEL[part]||/^prop:\d+$/.test(part)))throw Error('part phải là một trong: '+Object.keys(PART_LABEL).join(', ')+' hoặc prop:<số> (đạo cụ người kia đang cầm, vd. kiếm để đỡ)');
 if(!/^[LR]_(hand|foot)$/.test(limb))throw Error('limb phải là L_hand / R_hand / L_foot / R_foot');
 if(c.at==null)throw Error('hit cần at = thời điểm trúng đòn (giây)');
 const side=limb[0],leg=limb.endsWith('foot');
 // a weapon held in the striking hand (equip) becomes the striking surface: default motion sword_slash
 let weapon=null;if(!leg){if(c.weapon!=null)weapon=typeof c.weapon==='number'?c.weapon:(p.objects||[]).findIndex(o=>o.name===c.weapon);else weapon=heldProps(p,actor,c.at??0).find(i=>attachAt(p,i,c.at??0)?.joint===side+'_wrist')??null;if(weapon!=null&&weapon<0)throw Error('Không tìm thấy vũ khí '+c.weapon)}
 const motion=c.motion??(leg?'kick':weapon!=null?'sword_slash':'punch'),peak=PEAK[motion];
 if(typeof peak!=='number')throw Error(`motion "${motion}" không có đỉnh đòn (dùng punch, kick, sword_slash, swing_sword, counter, spin)`);
 const tI=snapT(p,c.at),t0=snapT(p,tI-peak),depth=c.depth??.004,touch=c.touch??.01,step=1/(p.fps*4),stopMax=c.stopMax??(weapon!=null?Math.max(...p.objects[weapon].size)+.3:.6);
 if(t0<0)throw Error(`at quá sớm: ${motion} cần ${peak}s trước lúc trúng`);
 const strike=weapon!=null?['prop:'+weapon,...STRIKE_PARTS.hand(side)]:motion==='knee_strike'?[side+'_thigh',side+'_shin',...STRIKE_PARTS.foot(side)]:(leg?STRIKE_PARTS.foot:STRIKE_PARTS.hand)(side);
 if(weapon!=null&&c.reach!==true)return bladeHit(p,c,{actor,target,part,side,weapon,motion,peak,tI,t0,depth,touch,strike});
 const aim=c.aim||partCenter(p,tI,target,part);   // where the part is at impact, before any reaction of the victim
 const tFace=snapT(p,t0-.35);
 const make=(stop,off,hold)=>{const q=clone(p);if(off!=null)faceTarget(q,actor,target,tFace,{duration:.3,offset:off});
  const m=applyMotion(q,actor,motion,t0,{side,note:false}),r=stop==null?null:reach(q,actor,limb,aim,tI,{stop,hold,ease:'strike',upPole:motion==='front_kick'});return {q,m,r}};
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
 if(c.note!==false)addNote(q,{t:t0,until:m.end,actor,motion,text:c.note||`${actor}: ${motion==='kick'?'đá':motion==='punch'?'đấm':weapon!=null?'chém':motion} trúng ${label(part)} của ${target}`});
 return {project:q,landed,weapon:weapon!=null?'prop:'+weapon:null,motion,at:tI,start:t0,end:m.end,gap:onPart.gap,touched:first.gap<=touch+1e-9?{partA:first.partA,partB:first.partB,gap:first.gap}:null,
  maxDepth:r4(Math.max(0,-deep.gap)),stop:r3(stop),reached:r.reached,face,hold,warnings:warningsFor(q,actor,W0,W1+.2),problem,suggest}}

// hit + push: when the strike lands, the target is shoved exactly `push` metres straight away from the attacker.
// Nothing is simulated — every number is chosen here and measured afterwards:
//  · the body (root) starts moving on the impact frame and covers `push` m in T = 0.1 + 0.8·push s (ease-out),
//    everything the target does later is moved by the same `push` (it continues from where it was shoved to);
//  · the chest/head snap back by `lean`° (8 + 40·push, ≤ 16) and recover by 0.45 s;
//  · the feet stay planted while the body is pushed, then the rear foot and the front foot each take one step back of
//    exactly `push` m (lift, re-plant), so hips AND both feet end `push` m further away (push > 0.25 m: the front
//    foot leaves halfway through the shove so the leg never over-stretches).
// Result `push`: what was measured — hips/L/R displacement along the push direction (cm), sideways drift, lowest
// ankle height, and the motion warnings of the target in that window.
export function hit(p,c){const r=hitOnce(p,c);if(c.push==null)return r;
 const D=+c.push;if(!(D>0&&D<=.5))throw Error('push phải trong (0, 0.5] m (vd. 0.1 = 10 cm)');
 if(!r.landed)return {...r,push:null};return shove(r,c.actor,c.target,r.at,D)}
function shove(r,A,B,tI,D){const q=r.project,base=clone(q),fps=q.fps,fr=t=>Math.round(t*fps),
  a=evalLocal(base,A,tI).pos,b0=evalLocal(base,B,tI).pos,len=Math.hypot(b0[0]-a[0],b0[2]-a[2])||1,dir=[(b0[0]-a[0])/len,(b0[2]-a[2])/len],
  T=snapT(q,.1+.8*D),lean=Math.min(16,8+40*D),ease=u=>1-Math.pow(1-Math.min(1,Math.max(0,u)),3),off=t=>D*ease((t-tI)/T);
 // 1. root: later keys move by the full push, the push itself is written frame by frame
 for(const ax of ['x','z']){const tr=findTrack(q,B,'$root',ax),k=ax==='x'?0:1;if(tr)for(const key of tr.keys)if(key[0]>tI+T+1e-6)key[1]=r4(key[1]+dir[k]*D)}
 for(let f=fr(tI);f<=fr(tI+T);f++){const t=f/fps,l=evalLocal(base,B,t).pos,o=off(t);setKey(q,B,'$root','x',t,r4(l[0]+dir[0]*o),'linear');setKey(q,B,'$root','z',t,r4(l[2]+dir[1]*o),'linear')}
 // 2. recoil of the upper body (added on top of whatever the target is doing)
 const add=(joint,ax,from,to,amt,shape)=>{const i='xyz'.indexOf(ax);for(let f=fr(from);f<=fr(to);f++){const t=f/fps,v=(evalLocal(base,B,t).rot[joint]||[0,0,0])[i];setKey(q,B,joint,ax,t,r3(v+amt*shape((t-from)/(to-from))),'linear')}};
 const snapBack=u=>u<.18?Math.sin(u/.18*Math.PI/2):.5+.5*Math.cos((u-.18)/.82*Math.PI);
 add('chest','x',tI,tI+.45,-lean,snapBack);add('head','x',tI,tI+.45,-lean*.6,u=>snapBack(Math.max(0,u-.06)/.94));
 // 3. feet: rear foot steps first, then the front foot; each lifts (hip flex + knee bend) and re-plants
 const w0=fk(evalPose(base,B,tI)).pos,along=s=>(w0[s+'_ankle'][0]-b0[0])*dir[0]+(w0[s+'_ankle'][2]-b0[2])*dir[1],rear=along('L')>=along('R')?'L':'R',front=rear==='L'?'R':'L';
 const f1=D>.25?tI+.55*T:tI+T+.04,steps=[[rear,snapT(q,tI+.04),snapT(q,tI+T+.04)],[front,snapT(q,f1),snapT(q,f1+.2+.2*D)]];// a long push: the front foot leaves before the leg runs out of reach
 for(const [s] of steps)if(!findTrack(q,B,s+'_foot','contact')||(findTrack(q,B,s+'_foot','contact').keys.filter(k=>k[0]<=tI).at(-1)?.[1]??0)<.5)setKey(q,B,s+'_foot','contact',tI,1);
 const bump=u=>Math.sin(Math.PI*u);
 for(const [s,t1,t2] of steps){setKey(q,B,s+'_foot','contact',t1,0);setKey(q,B,s+'_foot','contact',t2,1);add(s+'_hip','x',t1,t2,-22,bump);add(s+'_knee','x',t1,t2,40,bump)}
 // 4. measure
 const settle=snapT(q,steps[1][2]+.1),P0=fk(evalPose(base,B,tI)).pos,P1=fk(evalPose(q,B,settle)).pos,
  mv=j=>{const d=[P1[j][0]-P0[j][0],P1[j][2]-P0[j][2]];return {along:r4(d[0]*dir[0]+d[1]*dir[1]),side:r4(-d[0]*dir[1]+d[1]*dir[0])}};
 let minAnkle=Infinity;for(let f=fr(tI);f<=fr(settle);f++){const w=fk(evalPose(q,B,f/fps)).pos;minAnkle=Math.min(minAnkle,w.L_ankle[1],w.R_ankle[1])}
 const after=scan(q,A,B,tI+r.hold+.15,settle,1/(fps*4),{});
 const push={distance:D,dir:[r4(dir[0]),r4(dir[1])],start:tI,end:snapT(q,tI+T),settle,hips:mv('hips'),L:mv('L_ankle'),R:mv('R_ankle'),
  firstStep:rear,minAnkleY:r4(minAnkle),gapAfter:r4(after.gap),warnings:warningsFor(q,B,tI,settle)};
 addNote(q,{t:tI,until:settle,actor:B,text:`${B}: bị đẩy lùi ${(D*100).toFixed(0)} cm`});
 return {...r,project:q,push}}

// Weapon hits: the swing keeps its timing and simply stops where the blade meets the target, is held, then the
// motion's own recovery (blade springs up, foot steps back to guard) follows. No arm IK — IK would push the HAND onto the target and run the blade through it. tau = how far along the
// swing (motion-local seconds, from the wind-up to the follow-through) the pose at impact is; bisected so no part of
// the target is cut deeper than `depth`, then the blade must touch `part` (head, shoulder, or the other sword prop:i).
export const SWING={sword_slash:[.38,.68],swing_sword:[.4,.7],sword_thrust:[.28,.58],sword_combo:[.66,1.0]};
function bladeHit(p,c,{actor,target,part,side,weapon,motion,peak,tI,t0,depth,touch,strike}){
 const [lo,hi]=SWING[motion]||[peak-.15,peak+.12],hold=c.hold??.15,step=1/(p.fps*4),fr=t=>Math.round(t*p.fps),tFace=snapT(p,t0-.35);
 const make=(tau,face)=>{const q=clone(p);if(face!=null)faceTarget(q,actor,target,tFace,{duration:.3,offset:face});
  const m=applyMotion(q,actor,motion,t0,{side,note:false}),pose=evalLocal(q,actor,t0+tau),fI=fr(tI),fE=fr(m.end),fK=fr(t0+hi),tH=Math.min(snapT(p,tI+hold),snapT(p,t0+hi+.1));
  for(const tr of q.tracks){if(tr.actor!==actor||!/^(x|y|z|yaw)$/.test(tr.axis)||!tr.keys.some(k=>fr(k[0])>=fI&&fr(k[0])<=fK))continue;
   const v=tr.joint==='$root'?(tr.axis==='yaw'?pose.yaw:pose.pos['xyz'.indexOf(tr.axis)]):(pose.rot[tr.joint]||[0,0,0])['xyz'.indexOf(tr.axis)];
   tr.keys=tr.keys.filter(k=>fr(k[0])<fI||fr(k[0])>fK);tr.keys.push([tI,+v.toFixed(3),'strike'],[tH,+v.toFixed(3),'linear']);tr.keys.sort((a,b)=>a[0]-b[0])}
  if(face!=null)faceTarget(q,actor,target,snapT(p,tH+.05),{duration:.35});   // turn back square to the target while recovering
  return {q,m,tH}};
 const judge=(tau,face)=>{const {q,m,tH}=make(tau,face),deep=scan(q,actor,target,t0,tH,step,{partsA:strike}),onPart=gapBetween(q,tI,actor,target,{partsA:strike,partsB:[part]}),first=gapBetween(q,tI,actor,target,{partsA:strike});
  return {q,m,tH,tau,face,deep,onPart,first,shallow:deep.gap>-depth-.001,seen:onPart.gap<=touch+1e-9}};
 // go as far as the follow-through if nothing is in the way; else stop at the last tau that still cuts ≤ depth
 const solve=face=>{let res=judge(hi,face);if(!res.shallow){const low=judge(lo,face);res=low;if(low.shallow){const b=bisect(lo,hi,tau=>!judge(tau,face).shallow,14),x=judge(Math.max(lo,b-1e-4),face);if(x.shallow)res=x}}return res};
 // something else in the way (the head above a shoulder): turn the attacker a few degrees so the cut comes down on `part`
 if(typeof c.face==='number'&&tFace<0)throw Error('at quá sớm: cần thêm 0.35s để xoay người');
 const faces=typeof c.face==='number'?[c.face]:c.face===false||tFace<0?[null]:[null,8,-8,15,-15,22,-22,30,-30];let res=null;
 const score=x=>(x.shallow?0:10)+(x.seen?0:1+Math.min(1,Math.max(0,x.onPart.gap)));
 for(const f of faces){const x=solve(f);if(!res||score(x)<score(res))res=x;if(res.shallow&&res.seen)break}
 const {q,m,tH,tau,face,deep,onPart,first,shallow,seen}=res,back=scan(q,actor,target,tH,m.end,step),clean=back.gap>-depth-.001,landed=seen&&shallow&&clean;let problem=null,suggest=null;
 if(!shallow){problem=`đứng quá gần: ${label(deep.partA)} của ${actor} đã xuyên vào ${label(deep.partB)} của ${target} ${cm(-deep.gap)} lúc ${deep.t}s, trước cả khi chém`;suggest=`cho ${actor} đứng xa thêm khoảng ${(-deep.gap+.05).toFixed(2)} m`}
 else if(!seen&&first.gap<=touch+1e-9){problem=`${label(first.partB)} của ${target} chặn đường: lưỡi kiếm chạm ${label(first.partB)} trước ${label(part)}`;suggest=`nếu muốn ${target} đỡ được thì đánh vào part "${first.partB}"; muốn trúng ${label(part)} thì đổi khoảng cách / cho ${target} hạ thứ đang chặn`}
 else if(!seen){const near=scan(q,actor,target,t0,m.end,step,{partsA:strike,partsB:[part]});problem=`không với tới ${label(part)}: lưỡi kiếm gần nhất còn cách ${cm(near.gap)} (lúc ${near.t}s)`;suggest=`cho ${actor} đứng gần thêm khoảng ${(Math.max(0,near.gap)+.05).toFixed(2)} m (approach distance nhỏ hơn) rồi chạy lại`}
 else if(!clean){problem=`chém trúng ${label(part)} nhưng lúc rút kiếm về (${tH}–${m.end}s) ${label(back.partA)} của ${actor} xuyên vào ${label(back.partB)} của ${target} ${cm(-back.gap)} lúc ${back.t}s`;suggest=`cho ${target} giữ thế lâu hơn / lùi ra sau lúc ${tH}s, hoặc đổi thời điểm động tác kế tiếp của ${target}`}
 if(c.strict&&!landed)throw Error('hit: '+problem);
 if(landed&&c.allow!==false)allowContact(q,{from:tI-.1,to:tH+.1,actors:[actor,target]});
 if(c.note!==false)addNote(q,{t:face!=null?tFace:t0,until:m.end,actor,motion,text:c.note||`${actor}: chém trúng ${label(part)} của ${target}`});
 return {project:q,landed,weapon:'prop:'+weapon,motion,at:tI,start:face!=null?tFace:t0,end:m.end,gap:onPart.gap,touched:first.gap<=touch+1e-9?{partA:first.partA,partB:first.partB,gap:first.gap}:null,
  maxDepth:r4(Math.max(0,-deep.gap)),afterGap:r4(back.gap),swing:r3(tau),swingRange:[lo,hi],reached:seen,face,hold:r3(tH-tI),warnings:warningsFor(q,actor,face!=null?tFace:t0,m.end),problem,suggest}}

// evade: `actor` dodges the attack of `from` that peaks at `at`. Tries dodge side (L/R), distance (0.1–0.4 m) and
// how early to start (0 / 0.05 / 0.1 s before the peak); keeps the smallest dodge that leaves ≥ minGap (2 cm) between
// ALL parts of both bodies from `at − before` (0.4 s) to `until` (at + 0.5 s). gapIfStill proves the dodge is needed.
export function evade(p,c){LP=p;const {actor}=c,from=c.from||c.attacker;if(!actor||!from)throw Error('evade cần actor (người né) và from (người ra đòn)');
 if(c.at==null)throw Error('evade cần at = lúc đòn tới (đỉnh đòn)');
 const ta=snapT(p,c.at),minG=c.minGap??.02,W=[Math.max(0,ta-(c.before??.4)),c.until??ta+.5],step=1/(p.fps*4);
 const still=scan(p,actor,from,W[0],W[1],step),base={gapIfStill:still.gap,wouldHit:still.gap<=.01};
 if(still.gap>=minG&&!c.force)return {project:p,evaded:true,needed:false,...base,gap:still.gap,problem:null,suggest:'đòn không tới, không cần né'};
 const armed=c.keepArms??heldProps(p,actor,ta).length>0,skip=armed?ARM_JOINTS:undefined,sides=c.side?[normSide(c.side)]:['L','R'],dists=c.distance?[c.distance]:[.1,.15,.2,.25,.3,.35,.4],early=c.early!=null?[c.early]:[0,.05,.1];let best=null;
 for(const d of dists){for(const e of early)for(const s of sides){const t0=snapT(p,ta-PEAK.dodge-e);if(t0<0)continue;const q=clone(p),m=applyMotion(q,actor,'dodge',t0,{side:s,distance:d,note:false,skip}),g=scan(q,actor,from,W[0],W[1],step);
  if(g.gap>=minG){best={q,m,s,d,e,t0,g};break}if(!best||g.gap>best.g.gap)best={q,m,s,d,e,t0,g,fail:true}}if(best&&!best.fail)break}
 if(!best||best.fail){if(c.strict)throw Error('evade: không né được đủ '+cm(minG));return {project:p,evaded:false,needed:true,...base,gap:best?.g.gap??still.gap,closest:best?.g??still,
  problem:`né tối đa vẫn chỉ chừa ${cm(best?.g.gap??still.gap)} (cần ${cm(minG)}): ${label((best?.g??still).partA)} ↔ ${label((best?.g??still).partB)} lúc ${(best?.g??still).t}s`,suggest:'cho người ra đòn đứng xa hơn / đánh muộn hơn, hoặc dùng block thay cho né'}}
 const {q,m,s,d,e,t0,g}=best;if(c.note!==false)addNote(q,{t:t0,until:m.end,actor,motion:'dodge',text:c.note||`${actor}: né ${s==='L'?'trái':'phải'} ${d} m tránh đòn của ${from}`});
 return {project:q,evaded:true,needed:true,keepArms:armed,side:s,distance:d,early:e,start:t0,end:m.end,gap:g.gap,closest:{partA:g.partA,partB:g.partB,t:g.t},...base,problem:null,suggest:null}}

// expect: assert what happens between a and b over [from,to] (or at one time `at`).
//   contact:'none'  → pass if every part stays more than minGap (default 1 cm) apart, sub-frame included.
//   contact:'touch' → pass if some real frame shows a touch (gap ≤ 1 cm) between partsA/partsB and NO part of either
//                     body sinks deeper than maxDepth (5 mm) — a reaction can swing an arm into the held fist.
// partsA / partsB limit which parts must touch (e.g. ['R_foot'] vs ['belly','hips']).
export function expect(p,c){LP=p;const a=c.a||c.actor,b=c.b||c.target;if(!a||!b)throw Error('expect cần a và b (hai nhân vật)');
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
