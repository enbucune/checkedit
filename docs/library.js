import {directCombo,directorPin,directorBlend,directorRepair,directorAudit,directorFix,fixProjectLogic,DIRECTOR_COMMANDS} from './choreography-director.js';
export {fixProjectLogic} from './choreography-director.js';
import {validVisual,validEnvironment,caveLayout} from './environment-data.js';
import {planTouch,LANDMARKS} from './semantic-motion.js';
import {TOPVIEW_POSES} from './topview-poses.js';
export {TOPVIEW_POSES,TOPVIEW_CATS,TOPVIEW_CREDIT} from './topview-poses.js';
import {checkBudget,maxOf} from './work-budget.js';
import {remapStudioKeys} from './precision.js';
import {hit,evade,expect} from './choreo.js';
import {addHold,LOOKS as HOLD_LOOKS,MOVES as HOLD_MOVES} from './holds.js';
import {gaitClip,resolveGait,GAIT_CONTROLS,GAIT_STYLES} from './gait.js';
import {buildPath,checkPath,simplifyStroke} from './walk-path.js';
import {solids,onPath,detour,level,faceYaw,obstacleClip,plan,measure,entry,HOW,TOO_HIGH} from './obstacle.js';
import {setBackdrop} from './backdrop.js';
import {rigBodyOffsets} from './body-proportions.js';
import {isValidUnit,defaultObjectUnit,objectUnit,formatDimensions,metersToUnit} from './metric.js';
// AI Motion Studio library: poses, motion clips, timeline ops, notes, prompt, agent API.
// Pure data functions on the project JSON. Used by the UI (engine.js), the CLI and AI agents alike.
import {HOLD_PARTS,keyPin,RIG,hasTerrain,groundAt,flowBias,SEG,segDist,attachAt,propTransform,propLowest,isAttachTrack,objectName,characterName,ANKLE_HEIGHT as ANK,evalPose,solveTwoBone,solveHinge,jointLimit,cameraChannel,cameraLens,flattenCameraRig,checkMotion,limbHit,Q as QT,APP_VERSION,SCHEMA_VERSION,JOINTS,BODY_JOINTS,OFFSET,HAND_PRESETS,presetAngles,fingerJoints,isPresetTrack,isContactTrack,sample,migrate,validate,optimize,fullReport,stringifyProject,evalLocal,fk,lowestPoint,contactAt,DEFAULT_CAMERA,parseAccJoint,charHasAccJoint} from './core.js';

const R=Math.PI/180;
const snap=(p,t)=>Math.round(t*p.fps)/p.fps;
const frameOf=(p,t)=>Math.round(t*p.fps);
const clone=o=>JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------- static poses
// Degrees, rig convention: hip/shoulder forward = −X, knee flex = +X, elbow flex = −X, spine forward = +X,
// chest Y+ = turn left, L shoulder Z+ / R shoulder Z− = raise sideways. Unlisted body joints = 0.
const guardArms={L_shoulder:[-45,0,12],R_shoulder:[-45,0,-12],L_elbow:[-110,0,0],R_elbow:[-110,0,0]};
const guardLegs={L_hip:[-12,0,4],R_hip:[10,0,-4],L_knee:[18,0,0],R_knee:[18,0,0],L_ankle:[-6,0,0],R_ankle:[-28,0,0]};
export const POSES={
 stand:{label:'Đứng thẳng',joints:{L_shoulder:[0,0,6],R_shoulder:[0,0,-6],L_elbow:[-8,0,0],R_elbow:[-8,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 guard:{label:'Thủ thế',joints:{chest:[8,0,0],head:[-6,0,0],...guardArms,...guardLegs},hands:{L:'fist',R:'fist'}},
 punch:{label:'Đấm thẳng (tay phải)',joints:{hips:[0,12,0],chest:[6,22,0],head:[-6,-18,0],R_shoulder:[-88,0,0],R_elbow:[-4,0,0],L_shoulder:[-50,0,14],L_elbow:[-120,0,0],L_hip:[-18,0,4],R_hip:[14,0,-4],L_knee:[28,0,0],R_knee:[10,0,0],L_ankle:[-10,0,0],R_ankle:[-24,0,0]},hands:{L:'fist',R:'fist'}},
 kick:{label:'Đá ngang (chân phải)',joints:{chest:[0,0,-28],spine:[0,0,-10],head:[0,0,22],R_hip:[-12,0,-78],R_knee:[6,0,0],R_ankle:[25,0,0],L_knee:[12,0,0],L_ankle:[-6,0,0],...guardArms},hands:{L:'fist',R:'fist'}},
 block:{label:'Đỡ đòn',joints:{chest:[12,0,0],head:[12,0,0],L_shoulder:[-75,0,-8],R_shoulder:[-75,0,8],L_elbow:[-135,0,0],R_elbow:[-135,0,0],...guardLegs,L_knee:[25,0,0],R_knee:[25,0,0]},hands:{L:'fist',R:'fist'}},
 dodge:{label:'Né sang trái',joints:{spine:[0,0,-12],chest:[10,0,-24],head:[0,0,14],L_hip:[-10,0,14],R_hip:[-4,0,-4],L_knee:[38,0,0],R_knee:[22,0,0],L_ankle:[-26,0,-10],R_ankle:[-16,0,0],...guardArms},hands:{L:'fist',R:'fist'}},
 crouch:{label:'Ngồi xổm',joints:{chest:[32,0,0],spine:[10,0,0],head:[-30,0,0],L_hip:[-100,0,8],R_hip:[-100,0,-8],L_knee:[130,0,0],R_knee:[130,0,0],L_ankle:[-30,0,0],R_ankle:[-30,0,0],L_shoulder:[-45,0,10],R_shoulder:[-45,0,-10],L_elbow:[-50,0,0],R_elbow:[-50,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 sit:{label:'Ngồi ghế',joints:{chest:[6,0,0],L_hip:[-88,0,4],R_hip:[-88,0,-4],L_knee:[88,0,0],R_knee:[88,0,0],L_shoulder:[-25,0,6],R_shoulder:[-25,0,-6],L_elbow:[-55,0,0],R_elbow:[-55,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 fallen:{label:'Nằm ngửa (ngã)',joints:{hips:[-88,0,0],head:[-10,0,0],L_shoulder:[-20,0,40],R_shoulder:[-20,0,-40],L_elbow:[-30,0,0],R_elbow:[-30,0,0],L_hip:[-10,0,8],R_hip:[-25,0,-6],L_knee:[20,0,0],R_knee:[45,0,0],L_ankle:[20,0,0],R_ankle:[10,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 jump:{label:'Bật nhảy (trên không)',joints:{chest:[10,0,0],L_hip:[-45,0,4],R_hip:[-30,0,-4],L_knee:[80,0,0],R_knee:[70,0,0],L_ankle:[20,0,0],R_ankle:[20,0,0],L_shoulder:[-150,0,15],R_shoulder:[-150,0,-15],L_elbow:[-20,0,0],R_elbow:[-20,0,0]},hands:{L:'open',R:'open'}},
 run:{label:'Chạy (sải chân)',joints:{chest:[14,0,0],head:[-8,0,0],L_hip:[-55,0,0],L_knee:[70,0,0],R_hip:[25,0,0],R_knee:[95,0,0],R_ankle:[30,0,0],L_ankle:[-10,0,0],L_shoulder:[40,0,8],R_shoulder:[-55,0,-8],L_elbow:[-85,0,0],R_elbow:[-95,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 walk:{label:'Bước đi',joints:{L_hip:[-20,0,0],L_knee:[4,0,0],L_ankle:[-12,0,0],R_hip:[18,0,0],R_knee:[10,0,0],R_ankle:[12,0,0],L_shoulder:[18,0,5],R_shoulder:[-18,0,-5],L_elbow:[-12,0,0],R_elbow:[-22,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 sword_ready:{label:'Thủ kiếm',joints:{chest:[8,-15,0],head:[-6,15,0],R_shoulder:[-55,0,12],R_elbow:[-70,0,0],R_wrist:[-30,0,0],L_shoulder:[-50,0,-18],L_elbow:[-80,0,0],...guardLegs},hands:{L:'sword',R:'sword'}},
 sword_raise:{label:'Giơ kiếm',joints:{chest:[-6,0,0],R_shoulder:[-165,0,8],R_elbow:[-45,0,0],L_shoulder:[-160,0,-14],L_elbow:[-55,0,0],...guardLegs},hands:{L:'sword',R:'sword'}},
 // New sword set: the forearm twist and wrist angles turn the blade the way the pose means it (fitted numerically;
 // sword_ready / sword_raise / swing_sword above are kept unchanged for older scenes). Blade = wrist local +X.
 sword_guard:{label:'Thủ kiếm (lưỡi dựng chếch 40°, mũi trước trán)',joints:{chest:[8,-15,0],head:[-6,15,0],R_shoulder:[-35,0,10],R_elbow:[-105,0,0],R_forearm:[0,0,0],R_wrist:[20,-40,-65],L_shoulder:[25,0,20],L_elbow:[-90,0,0],...guardLegs},hands:{L:'fist',R:'sword'}},
 sword_high:{label:'Giơ kiếm sau đầu',joints:{chest:[-6,0,0],R_shoulder:[-165,0,8],R_elbow:[-45,0,0],R_forearm:[0,-60,0],R_wrist:[-20,40,-65],L_shoulder:[25,0,20],L_elbow:[-90,0,0],...guardLegs},hands:{L:'fist',R:'sword'}},
 sword_strike:{label:'Chém (lưỡi kiếm chĩa trước)',joints:{chest:[15,0,0],head:[-8,0,0],R_shoulder:[-75,0,6],R_elbow:[-10,0,0],R_forearm:[0,-80,0],R_wrist:[-20,40,-65],L_shoulder:[25,0,20],L_elbow:[-90,0,0],L_hip:[-25,0,4],R_hip:[14,0,-4],L_knee:[35,0,0],R_knee:[14,0,0],L_ankle:[-10,0,0],R_ankle:[-26,0,0]},hands:{L:'fist',R:'sword'}},
 sword_parry:{label:'Đỡ kiếm (lưỡi ngang trước trán)',joints:{chest:[-4,0,0],head:[4,0,0],R_shoulder:[-100,0,-40],R_elbow:[-50,0,0],R_forearm:[0,-10,0],R_wrist:[40,0,26],L_shoulder:[25,0,20],L_elbow:[-90,0,0],...guardLegs},hands:{L:'fist',R:'sword'}},
 sword_thrust:{label:'Đâm kiếm thẳng',joints:{chest:[14,0,0],head:[-8,0,0],R_shoulder:[-102,0,4],R_elbow:[-6,0,0],R_forearm:[0,-80,0],R_wrist:[-20,40,-65],L_shoulder:[28,0,22],L_elbow:[-88,0,0],L_hip:[-30,0,4],R_hip:[18,0,-4],L_knee:[42,0,0],R_knee:[12,0,0],L_ankle:[-12,0,0],R_ankle:[-30,0,0]},hands:{L:'fist',R:'sword'}},
 hook:{label:'Đấm móc ngang (tay phải)',joints:{hips:[0,18,0],chest:[10,32,0],head:[-6,-26,0],R_shoulder:[-78,34,-42],R_elbow:[-78,0,0],R_forearm:[0,-35,0],L_shoulder:[-52,0,14],L_elbow:[-120,0,0],L_hip:[-18,0,4],R_hip:[14,0,-4],L_knee:[28,0,0],R_knee:[12,0,0],L_ankle:[-10,0,0],R_ankle:[-24,0,0]},hands:{L:'fist',R:'fist'}},
 uppercut:{label:'Đấm móc dưới (tay phải)',joints:{hips:[0,16,0],chest:[-6,26,0],head:[4,-20,0],R_shoulder:[-100,14,-10],R_elbow:[-84,0,0],R_forearm:[0,-150,0],L_shoulder:[-52,0,14],L_elbow:[-120,0,0],L_hip:[-20,0,4],R_hip:[10,0,-4],L_knee:[26,0,0],R_knee:[16,0,0],L_ankle:[-8,0,0],R_ankle:[-22,0,0]},hands:{L:'fist',R:'fist'}},
 front_kick:{label:'Đá tống trước (chân phải)',joints:{chest:[-12,0,0],spine:[-6,0,0],head:[14,0,0],R_hip:[-92,0,-4],R_knee:[10,0,0],R_ankle:[-22,0,0],L_hip:[-4,0,2],L_knee:[14,0,0],L_ankle:[-10,0,0],...guardArms},hands:{L:'fist',R:'fist'}},
 knee_strike:{label:'Lên gối (gối phải)',joints:{chest:[12,-8,0],spine:[6,0,0],head:[-8,6,0],R_hip:[-118,0,-5],R_knee:[126,0,0],R_ankle:[28,0,0],L_hip:[4,0,2],L_knee:[12,0,0],L_ankle:[-14,0,0],L_shoulder:[-70,-12,10],R_shoulder:[-65,10,-10],L_elbow:[-95,0,0],R_elbow:[-100,0,0]},hands:{L:'fist',R:'fist'}},
 kneel:{label:'Quỳ một gối',joints:{chest:[12,0,0],head:[-10,0,0],L_hip:[-88,0,4],L_knee:[90,0,0],L_ankle:[-2,0,0],R_hip:[4,0,-4],R_knee:[96,0,0],R_ankle:[42,0,0],L_shoulder:[-28,0,8],R_shoulder:[-14,0,-10],L_elbow:[-55,0,0],R_elbow:[-25,0,0]},hands:{L:'relaxed',R:'relaxed'}},
 point:{label:'Chỉ tay',joints:{R_shoulder:[-85,0,-8],R_elbow:[-4,0,0],L_shoulder:[0,0,6],L_elbow:[-10,0,0]},hands:{L:'relaxed',R:'point'}},
 wave:{label:'Vẫy tay',joints:{R_shoulder:[-20,0,-150],R_elbow:[-35,0,0],L_shoulder:[0,0,6],L_elbow:[-10,0,0],head:[0,-8,0]},hands:{L:'relaxed',R:'open'}},
 victory:{label:'Giơ tay chiến thắng',joints:{chest:[-8,0,0],head:[-15,0,0],L_shoulder:[-170,0,12],R_shoulder:[-170,0,-12],L_elbow:[-10,0,0],R_elbow:[-10,0,0]},hands:{L:'fist',R:'fist'}},
};

// Standing poses: the higher foot is brought down to the lower one's height, flat on the floor (IK, knee forward).
function plantFeet(pose){let l={pos:[0,0,0],yaw:0,rot:{}};for(let [j,v] of Object.entries(pose.joints))l.rot[j]=v.slice();let w=fk(l),hi=w.pos.L_ankle[1]>w.pos.R_ankle[1]?'L':'R',lo=hi==='L'?'R':'L',a=w.pos[hi+'_ankle'],dy=a[1]-w.pos[lo+'_ankle'][1];if(dy<1e-4||dy>.15)return;
 let r=solveHinge(w,l,hi+'_hip',hi+'_knee',hi+'_ankle',[a[0],w.pos[lo+'_ankle'][1],a[2]],QT.euler(0,0,0),QT.rot(w.q.hips,[0,0,1]),1);if(r)for(let j in r)pose.joints[j]=r[j].map(v=>+v.toFixed(2))}
for(let n of ['stand','guard','punch','hook','uppercut','block','dodge','sit','sword_ready','sword_raise','sword_guard','sword_high','sword_strike','sword_parry','sword_thrust','point','wave','victory','crouch'])plantFeet(POSES[n]);

// ---------------------------------------------------------------- keys / tracks primitives
export function findTrack(p,actor,joint,axis){return p.tracks.find(t=>t.actor===actor&&t.joint===joint&&t.axis===axis)}
function restOf(p,actor,joint,axis){if(actor.startsWith('@object:')){if(joint!=='$root')return 0;let o=p.objects?.[+actor.slice(8)],i='xyz'.indexOf(axis[1]);return axis[0]==='p'?(o?.position[i]??0):axis[0]==='s'?(o?.size[i]??1):0}if(typeof joint==='string'&&joint.startsWith('acc:'))return axis[0]==='s'?1:0;let c=p.characters.find(c=>c.id===actor);if(joint==='$root')return axis==='yaw'?(c?.yaw||0):(c?.position['xyz'.indexOf(axis)]??0);if(axis==='preset')return 'open';if(axis==='contact')return 0;return 0}
export function motionKeyTimes(p){return [...new Set(p.tracks.flatMap(t=>t.keys.map(k=>k[0])))].sort((a,b)=>a-b)}
export function sceneKeyTimes(p){return [...new Set([...p.tracks.flatMap(t=>t.keys.map(k=>k[0])),...(p.cameraKeys||[]).map(k=>k[0]),...(p.cameraRig?.cams||[]).flatMap(c=>(c.keys||[]).map(k=>k[0])),...(p.cameraRig?.cuts||[]).map(c=>c[0])])].sort((a,b)=>a-b)}
// Set one key; a new track created after t=0 holds the rest value until the previous scene key (same rule as the K button).
export function setKey(p,actor,joint,axis,t,v,ease='smooth'){t=Math.max(0,snap(p,t));let tr=findTrack(p,actor,joint,axis);
 if(!tr){tr={actor,joint,axis,keys:[]};p.tracks.push(tr);if(frameOf(p,t)>0&&axis!=='attach'){let base=restOf(p,actor,joint,axis),prior=motionKeyTimes(p).filter(k=>frameOf(p,k)<frameOf(p,t)).at(-1)||0;tr.keys.push([0,base,'hold']);if(frameOf(p,prior)>0)tr.keys.push([prior,base,'hold'])}}
 tr.keys=tr.keys.filter(k=>frameOf(p,k[0])!==frameOf(p,t));let key=[t,v];if(ease&&axis!=='contact'&&axis!=='attach')key.push(ease);tr.keys.push(key);tr.keys.sort((a,b)=>a[0]-b[0]);if(t>p.duration)p.duration=Math.ceil(t);return tr}
const stepAt=(keys,t,dflt)=>{if(!keys?.length)return dflt;let v=keys[0][1];for(let k of keys){if(k[0]>t)break;v=k[1]}return v};
export function presetAt(p,actor,side,t){let tr=findTrack(p,actor,side+'_hand','preset');return tr?stepAt(tr.keys,t,'open'):null}
export function contactValueAt(p,actor,side,t){let tr=findTrack(p,actor,side+'_foot','contact');return tr?stepAt(tr.keys,t,0):0}
// Hand preset: preset track, or explicit finger keys when the hand already has finger tracks.
export function applyHand(p,actor,side,name,t,ease='smooth'){if(!HAND_PRESETS[name])throw Error('Preset tay không có: '+name);let joints=fingerJoints(side),explicit=p.tracks.some(tr=>tr.actor===actor&&joints.includes(tr.joint));
 if(explicit){let ang=presetAngles(name,side);for(let j of joints)for(let ax of ['x','y','z'])setKey(p,actor,j,ax,t,ang[j][ax],ease)}else setKey(p,actor,side+'_hand','preset',t,name,ease);return explicit?'fingers':'preset'}
// RC21.18 · Khớp thân + ngón chân (mọi khớp trừ ngón tay; ngón tay đi theo preset / hands).
export const POSE_JOINTS=JOINTS.filter(j=>!/_finger\d/.test(j));
// Write a joint map {joint:[x,y,z]} at time t. Unlisted body + toe joints get 0 when full=true.
export function applyJoints(p,actor,t,joints,{ease='smooth',full=false,ground=true,hands}={}){let cur=evalLocal(p,actor,t);if(!cur)throw Error('Không có nhân vật: '+actor);let target={};
 for(let j of POSE_JOINTS){let v=joints[j]??(full?[0,0,0]:null);if(v)target[j]=Array.isArray(v)?[v[0]||0,v[1]||0,v[2]||0]:[v.x||0,v.y||0,v.z||0]}
 for(let j in joints)if(!target[j]&&JOINTS.includes(j)){let v=joints[j];target[j]=Array.isArray(v)?[v[0]||0,v[1]||0,v[2]||0]:[v.x||0,v.y||0,v.z||0]}
 for(let j in target)for(let k=0;k<3;k++){let ax='xyz'[k],v=+target[j][k].toFixed(3),has=!!findTrack(p,actor,j,ax),now=(cur.rot[j]||[0,0,0])[k];if(has||Math.abs(v-now)>1e-6)setKey(p,actor,j,ax,t,v,ease)}
 if(hands)for(let s in hands)if(hands[s])applyHand(p,actor,s,hands[s],t,ease);
 if(ground){let l=evalLocal(p,actor,t),y=+(l.pos[1]-lowestPoint(fk(l))).toFixed(4);if(Math.abs(y-l.pos[1])>1e-4||findTrack(p,actor,'$root','y'))setKey(p,actor,'$root','y',t,y,ease)}}
export function applyPose(p,actor,name,t,opts={}){let pose=typeof name==='string'?(POSES[name]||TOPVIEW_POSES[name]||p.library?.poses?.[name]):name;if(!pose)throw Error('Tư thế không có: '+name);applyJoints(p,actor,t,pose.joints,{full:true,hands:opts.hands===false?null:pose.hands,...opts})}
// Mirror a joint map left<->right (exact for the symmetric rig: x kept, y/z negated).
export function mirrorJoints(rot){let out={};for(let j in rot){let m=j.startsWith('L_')?'R_'+j.slice(2):j.startsWith('R_')?'L_'+j.slice(2):j,v=rot[j];out[m]=[v[0],-v[1],-v[2]]}return out}
export function mirrorPose(p,actor,t,opts={}){let l=opts.rot?{rot:opts.rot}:evalLocal(p,actor,t),rot={};for(let j of JOINTS)rot[j]=l.rot[j]||[0,0,0];let m=mirrorJoints(rot),hands=null;let pl=presetAt(p,actor,'L',t),pr=presetAt(p,actor,'R',t);if(pl||pr)hands={L:pr||'open',R:pl||'open'};
 let body={},fingers={};for(let j in m)(/_finger/.test(j)?fingers:body)[j]=m[j];applyJoints(p,actor,t,body,{full:true,ground:false,hands,ease:opts.ease});
 for(let s of ['L','R'])if(!hands||p.tracks.some(tr=>tr.actor===actor&&fingerJoints(s).includes(tr.joint)))for(let j of fingerJoints(s))for(let k=0;k<3;k++){let has=findTrack(p,actor,j,'xyz'[k]);if(has||Math.abs(fingers[j][k])>1e-6)setKey(p,actor,j,'xyz'[k],t,fingers[j][k],opts.ease)}}

// ---------------------------------------------------------------- motion clips
// Clip = {duration, channels}. Channel names: "<joint>.x|y|z" (deg, absolute), "$root.fwd|side|up" (m, relative to start,
// in the character's facing frame: fwd = facing, side = character's left), "$root.turn" (deg relative), "L_hand.preset",
// "L_foot.contact" (0/1). Keys: [dt, value, ease?]. Phases make authoring easy: [{t, pose, root, hands, contact, ease}].
export function compileClip(phases,{label}={}){let ch={},push=(k,key)=>(ch[k]||(ch[k]=[])).push(key);
 for(let ph of phases){let t=+ph.t.toFixed(4),e=ph.ease||'smooth';
  for(let j in ph.pose||{}){let v=ph.pose[j];for(let k=0;k<3;k++)push(j+'.'+'xyz'[k],[t,v[k]||0,e])}
  for(let r in ph.root||{})push('$root.'+r,[t,ph.root[r],ph.rootEase||e]);
  for(let s in ph.hands||{})push(s+'_hand.preset',[t,ph.hands[s],e]);
  for(let s in ph.contact||{})push(s+'_foot.contact',[t,ph.contact[s]]);}
 for(let k in ch){ch[k].sort((a,b)=>a[0]-b[0]);ch[k]=ch[k].filter((x,i,a)=>!i||x[0]>a[i-1][0])}
 return {label,duration:Math.max(...phases.map(p=>p.t)),channels:ch}}
const P=n=>POSES[n].joints, merge=(...a)=>Object.assign({},...a);
const STAND=merge(Object.fromEntries(BODY_JOINTS.map(j=>[j,[0,0,0]])),P('stand'));
const full=j=>merge(Object.fromEntries(BODY_JOINTS.map(j=>[j,[0,0,0]])),j);
const legsSwing=(front,back,frontAng,backAng,frontKnee,backKnee)=>({[front+'_hip']:[-frontAng,0,0],[front+'_knee']:[frontKnee,0,0],[front+'_ankle']:[frontAng*.6-frontKnee,0,0],[back+'_hip']:[backAng,0,0],[back+'_knee']:[backKnee,0,0],[back+'_ankle']:[-backAng+backKnee*.2,0,0]});
// Locomotion: steps with foot contacts so planted feet never slide.
// Locomotion: feet placed geometrically (stride, clearance arc), hips height from reach, legs solved with 2-bone IK.
function legAngles(hipFwd,H,footFwd,footY,pitch=0,sc=1){let l1=Math.abs(OFFSET.L_knee[1])*sc,l2=Math.abs(OFFSET.L_ankle[1])*sc,dx=footFwd-hipFwd,dy=H-footY,D=Math.min(Math.hypot(dx,dy),l1+l2-1e-4*sc),a1=Math.atan2(dx,dy),al=Math.acos(Math.min(1,(l1*l1+D*D-l2*l2)/(2*l1*D))),kb=Math.PI-Math.acos(Math.max(-1,Math.min(1,(l1*l1+l2*l2-D*D)/(2*l1*l2))));let hip=-(a1+al)/R,knee=kb/R;return {hip:[+hip.toFixed(2),0,0],knee:[+knee.toFixed(2),0,0],ankle:[+(-(hip+knee)+pitch).toFixed(2),0,0]}}
// RC21.134 · Dáng đi / chạy tự nhiên (gait.js): hông, lưng, tay, gối, ngón chân cùng chuyển động, có bước lấy đà và bước dừng.
// Đi lùi, nhích dưới 45 cm và đường có bậc / dốc vẫn dùng cách cũ ở dưới (locomotion): chân đặt theo từng bậc, đúng từng cm.
const GAIT_REST=Object.fromEntries(Object.entries(P('stand')));
function gaitRig(prop){let o=rigBodyOffsets(prop),at=n=>o[RIG.findIndex(r=>r[0]===n)].map(v=>v*100),hips=at('hips'),hip=at('L_hip'),ball=at('L_toe2_0'),tip=at('L_toe2_1'),a=hips[1]+hip[1]+at('L_knee')[1]+at('L_ankle')[1];return {eye:['hips','spine','chest','neck','head'].reduce((y,j)=>y+at(j)[1],7),l1:-at('L_knee')[1],l2:-at('L_ankle')[1],hipX:hip[0],hipY:hip[1],hipZ:hip[2],hipsY:hips[1],hipsZ:hips[2],foot:{a,ball:ball[2],tip:tip[2],heel:4.6*ball[2]/10.6}}}
// `speed` của lệnh là số NHÂN (ô "Tốc độ ×"), applyMotion đã nhân rồi. Trước RC21.134 nó còn bị hiểu thêm là m/s ở đây, nên bấm Chạy từ giao diện (×1) thành chạy 1 m/s.
function walkRun({speed:_times,...o},ctx={}){let sc=ctx.scale||1,d=ctx.path?ctx.path.length*sc/100:o.distance??2;if(ctx.path&&d<(ctx.open?.12:.45)*sc)throw Error('Lối đi quá ngắn (cần từ 45 cm)');if(ctx.path&&ctx.rough)throw Error('Lối đi vẽ tay chưa đi được qua bậc thang hoặc dốc');if(!(d>=.45*sc)&&!ctx.open||ctx.rough||o.style==='simple'&&!ctx.path)return locomotion(o,ctx);
 // đi bộ: tổng thời gian bằng đúng cách cũ, để các đòn đã hẹn giờ theo bước đi không bị lệch
 let n=Math.max(2,Math.round(d/(.62*sc))),seconds=o.run||ctx.open?undefined:d/n/(1.25*sc)*(n+.8)+.17;
 let {plan,...clip}=gaitClip({distance:d,run:o.run,seconds,gait:o.gait},{...ctx,rig:gaitRig(ctx.proportions),rest:GAIT_REST});return {...clip,gait:resolveGait(o.run?'run':'walk',o.gait)}}
function locomotion({distance=2,run=false,speed},ctx={}){let sc=ctx.scale||1,ank=ANK*sc,l1=Math.abs(OFFSET.L_knee[1])*sc,l2=Math.abs(OFFSET.L_ankle[1])*sc,dirSign=distance<0?-1:1,stepLen=(run?1.0:.62)*sc,v=speed||(run?3.2:1.25)*sc;distance=Math.max(.04*Math.min(1,sc),Math.abs(distance));if(dirSign<0){stepLen=.45*sc;v=speed||.9*sc}
 let n=Math.max(2,Math.round(distance/stepLen)),s=dirSign*distance/n,T=Math.abs(s)/v,clear=(run?.13:.075)*sc,Lr=(l1+l2)*.985,Hmax=ank+l1+l2-.012*sc,ph=[],feet={L:ctx.feet?.L??0,R:ctx.feet?.R??0},lat={L:ctx.lat?.L??0,R:ctx.lat?.R??0},side=(dirSign>0?feet.L<=feet.R:feet.L>=feet.R)?['L','R']:['R','L'];
 let arms=(f,amp)=>({[f+'_shoulder']:[amp,0,f==='L'?6:-6],[(f==='L'?'R':'L')+'_shoulder']:[-amp,0,f==='L'?-6:6],L_elbow:[run?-90:-18,0,0],R_elbow:[run?-90:-18,0,0]});
 let addStep=(t0,dur,f,from,to,rootFrom,rootTo,armAmp,last)=>{let b=f==='L'?'R':'L';ph.push({t:t0+.01,contact:{[f]:0}});
  for(let u of [.25,.5,.75,1]){let e=u*u*(3-2*u),fx=from+(to-from)*e,fy=ank+(u<1?clear*Math.sin(Math.PI*u):0),r=rootFrom+(rootTo-rootFrom)*u,
    reach=(x,lt=0)=>Math.sqrt(Math.max(0,Lr*Lr-lt*lt-(x-r)*(x-r))),H=Math.min(Hmax,ank+reach(feet[b],lat[b]),fy+reach(fx,lat[f]*(1-u))),Lf=legAngles(r,H,fx,fy,u<1?(u<.5?12:-4):0,sc),Lb=legAngles(r,H,feet[b],ank,0,sc);
   ph.push({t:+(t0+dur*u).toFixed(4),pose:merge({chest:[run?12:3,0,0]},{[f+'_hip']:Lf.hip,[f+'_knee']:Lf.knee,[f+'_ankle']:Lf.ankle,[b+'_hip']:Lb.hip,[b+'_knee']:Lb.knee,[b+'_ankle']:Lb.ankle},arms(u<.5?b:f,armAmp*Math.abs(Math.cos(Math.PI*u)))),root:{fwd:+r.toFixed(4),up:+(H-ank-l1-l2).toFixed(4)},rootEase:'linear',ease:'smooth'})}
  ph.push({t:t0+dur,contact:{[f]:1}});feet[f]=to;lat[f]=0};
 ph.push({t:0,contact:{L:1,R:1}});let t=0,root=0;
 for(let i=0;i<n;i++){let f=side[i%2],b=side[1-i%2],to=(i+1)*s,newRoot=(to+feet[b])/2;addStep(t,T,f,feet[f],to,root,newRoot,run?45:20);t+=T;root=newRoot}
 let f=side[n%2];addStep(t,T*.8,f,feet[f],n*s,root,(n*s+feet[side[1-n%2]])/2,0,true);t+=T*.8;
 ph.push({t:t+.15,pose:full(STAND),root:{fwd:dirSign*distance,up:0},ease:'easeOut'});ph.push({t:t+.17,contact:{L:0,R:0},hands:{L:'relaxed',R:'relaxed'}});
 return compileClip(ph)}
export function defaultMotionCtx(scale=1){let base={pos:[0,0,0],yaw:0,bodyScale:scale,rot:{}},groundUp=pose=>-lowestPoint(fk({...base,rot:pose}));return {scale,feet:{L:0,R:0},lat:{L:0,R:0},groundUp,plant:pose=>{let w=fk({...base,rot:pose});return {fwd:+(-(w.pos.L_ankle[2]+w.pos.R_ankle[2])/2).toFixed(4),up:+groundUp(pose).toFixed(4)}}}}
const GUARD=()=>full(P('guard'));
export const MOTIONS={
 walk:{label:'Đi bộ',group:'Di chuyển',params:['distance','direction'],make:(o,ctx)=>walkRun({...o,run:false},ctx)},
 run:{label:'Chạy',group:'Di chuyển',params:['distance','direction'],make:(o,ctx)=>walkRun({...o,run:true},ctx)},
 step_back:{label:'Bước lùi thủ thế',group:'Di chuyển',params:['distance'],make:({distance=.6}={},ctx={})=>locomotion({distance:-Math.max(.08,Math.abs(distance)),run:false},ctx)},
 turn:{label:'Quay người tại chỗ',group:'Di chuyển',params:['direction','side'],make:({direction=90,angle,side}={})=>{let raw=Number.isFinite(angle)?angle:direction,mag=Number.isFinite(raw)&&Math.abs(raw)>1?Math.abs(raw):90,isL=side!=null&&String(side).trim()!==''&&/^(l|left|trái|trai)$/i.test(String(side).trim()),ang=!isL&&Number.isFinite(raw)&&raw<-1?-mag:mag,lift1=merge(STAND,{R_hip:[-22,0,-3],R_knee:[44,0,0],R_ankle:[-18,0,0]}),lift2=merge(STAND,{L_hip:[-20,0,3],L_knee:[40,0,0],L_ankle:[-16,0,0]});
  return compileClip([{t:0,contact:{L:2,R:1},hands:{L:'relaxed',R:'relaxed'}},{t:.06,contact:{R:0}},{t:.2,pose:lift1,root:{turn:+(ang*.55).toFixed(2)},ease:'easeInOut'},{t:.36,pose:full(STAND),root:{turn:+(ang*.65).toFixed(2)},contact:{R:2},ease:'easeOut'},{t:.4,contact:{L:0}},{t:.54,pose:lift2,root:{turn:+(ang*.92).toFixed(2)},ease:'easeInOut'},{t:.7,pose:full(STAND),root:{turn:+ang.toFixed(2)},contact:{L:1,R:1},ease:'easeOut'},{t:.74,contact:{L:0,R:0}}])}},
 jump:{label:'Nhảy',group:'Di chuyển',params:['height','distance'],make:({height=.4,distance=0}={},ctx={})=>{let sc=ctx.scale||1,air=Math.sqrt(2*Math.max(.05,height)/9.8),t1=.35,t2=t1+.12,t3=t2+air,t4=t3+air,t5=t4+.22,t6=t5+.5;
  let crouch=full({chest:[28,0,0],head:[-20,0,0],L_hip:[-65,0,4],R_hip:[-65,0,-4],L_knee:[105,0,0],R_knee:[105,0,0],L_ankle:[-40,0,0],R_ankle:[-40,0,0],L_shoulder:[35,0,8],R_shoulder:[35,0,-8],L_elbow:[-20,0,0],R_elbow:[-20,0,0]});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:t1,pose:crouch,root:{up:+(-.28*sc).toFixed(4)},ease:'easeOut'},{t:t2,pose:full({chest:[-4,0,0],L_ankle:[35,0,0],R_ankle:[35,0,0],L_shoulder:[-100,0,10],R_shoulder:[-100,0,-10]}),root:{up:+(.06*sc).toFixed(4),fwd:0},contact:{L:0,R:0},ease:'linear'},
   {t:t3,pose:full(P('jump')),root:{up:height,fwd:distance/2},rootEase:'easeOut',ease:'easeOut'},{t:t4,pose:full({chest:[10,0,0],L_hip:[-25,0,4],R_hip:[-25,0,-4],L_knee:[30,0,0],R_knee:[30,0,0],L_ankle:[5,0,0],R_ankle:[5,0,0],L_shoulder:[-80,0,25],R_shoulder:[-80,0,-25]}),root:{up:+(-.03*sc).toFixed(4),fwd:distance},rootEase:'easeIn',ease:'easeIn',contact:{L:1,R:1}},
   {t:t5,pose:crouch,root:{up:+(-.25*sc).toFixed(4)},ease:'easeOut'},{t:t6,pose:full(STAND),root:{up:0},ease:'easeInOut'},{t:t6+.02,contact:{L:0,R:0}}])}},
 land:{label:'Tiếp đất',group:'Di chuyển',params:[],make:(o={},ctx={})=>{let sc=ctx.scale||1,crouch=full({chest:[30,0,0],head:[-20,0,0],L_hip:[-70,0,6],R_hip:[-70,0,-6],L_knee:[110,0,0],R_knee:[110,0,0],L_ankle:[-40,0,0],R_ankle:[-40,0,0],L_shoulder:[-60,0,30],R_shoulder:[-60,0,-30]});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.18,pose:crouch,root:{up:+(-.3*sc).toFixed(4)},ease:'easeOut'},{t:.3,pose:crouch,root:{up:+(-.3*sc).toFixed(4)}},{t:.8,pose:full(STAND),root:{up:0},ease:'easeInOut'},{t:.82,contact:{L:0,R:0}}])}},
 spin:{label:'Xoay người 360°',group:'Di chuyển',params:['side'],make:()=>{let out=full({L_shoulder:[-10,0,70],R_shoulder:[-10,0,-70],L_elbow:[-20,0,0],R_elbow:[-20,0,0],L_knee:[15,0,0],R_knee:[15,0,0]});
  let lift=merge(out,{R_hip:[-25,0,0],R_knee:[75,0,0],R_ankle:[20,0,0],L_knee:[18,0,0]}),orbit=[];for(let i=1;i<=20;i++){let u=i/20,th=360*(u<.5?4*u*u*u:1-Math.pow(2-2*u,3)/2),r=th*R;orbit.push({t:+(.95*u).toFixed(4),root:{turn:+th.toFixed(3),side:+(.11*(1-Math.cos(r))).toFixed(4),fwd:+(.11*Math.sin(r)).toFixed(4)},rootEase:'linear'})}return compileClip([{t:0,contact:{L:2,R:1}},{t:.1,contact:{R:0}},{t:.2,pose:lift,ease:'easeOut'},...orbit,{t:.85,pose:lift},{t:1.05,pose:full(STAND),ease:'easeIn',contact:{R:1}},{t:1.15,contact:{L:0,R:0}}])}},
 punch:{label:'Đấm thẳng',group:'Chiến đấu · Tay không',params:['side'],make:()=>{let g=GUARD(),anti=merge(g,{chest:[8,-12,0],hips:[0,-6,0],R_shoulder:[-35,0,-14],R_elbow:[-125,0,0],R_hip:[14,0,-4],R_knee:[24,0,0]});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.14,pose:g,hands:{L:'fist',R:'fist'},ease:'easeInOut'},{t:.26,pose:anti,ease:'easeOut',contact:{L:0}},{t:.32,pose:{L_hip:[-30,0,4],L_knee:[45,0,0]}},{t:.38,pose:full(P('punch')),root:{fwd:.07},ease:'strike',contact:{L:1}},{t:.48,pose:full(P('punch')),root:{fwd:.07}},{t:.82,pose:g,root:{fwd:.03},ease:'easeOut'},{t:.84,contact:{L:0,R:0}}])}},
 hook:{label:'Đấm móc ngang',group:'Chiến đấu · Tay không',params:['side'],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),wind=merge(g,{hips:[0,-14,0],chest:[10,-22,0],head:[-4,16,0],R_shoulder:[-52,-22,-48],R_elbow:[-96,0,0],R_hip:[16,0,-4],R_knee:[26,0,0]}),pk=full(P('hook'));
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.12,pose:g,hands:{L:'fist',R:'fist'},ease:'easeInOut'},{t:.26,pose:wind,ease:'easeOut',contact:{L:0}},{t:.33,pose:{L_hip:[-28,0,4],L_knee:[42,0,0]}},{t:.4,pose:pk,root:{fwd:+(.08*sc).toFixed(4)},ease:'strike',contact:{L:1}},{t:.5,pose:pk,root:{fwd:+(.08*sc).toFixed(4)}},{t:.84,pose:g,root:{fwd:+(.03*sc).toFixed(4)},ease:'easeOut'},{t:.86,contact:{L:0,R:0}}])}},
 uppercut:{label:'Đấm móc dưới',group:'Chiến đấu · Tay không',params:['side'],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),dip=merge(g,{hips:[0,-12,0],chest:[18,-16,6],head:[-10,12,0],R_shoulder:[-24,0,-14],R_elbow:[-115,0,0],L_hip:[-28,0,4],R_hip:[-12,0,-4],L_knee:[42,0,0],R_knee:[36,0,0],L_ankle:[-18,0,0],R_ankle:[-24,0,0]}),pk=full(P('uppercut'));
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.12,pose:g,hands:{L:'fist',R:'fist'},ease:'easeInOut'},{t:.27,pose:dip,root:{up:+(-.08*sc).toFixed(4)},ease:'easeOut',contact:{L:0}},{t:.34,pose:{L_hip:[-24,0,4],L_knee:[36,0,0]}},{t:.4,pose:pk,root:{fwd:+(.06*sc).toFixed(4),up:+(.01*sc).toFixed(4)},ease:'strike',contact:{L:1}},{t:.5,pose:pk,root:{fwd:+(.06*sc).toFixed(4),up:+(.01*sc).toFixed(4)}},{t:.84,pose:g,root:{fwd:+(.02*sc).toFixed(4),up:0},ease:'easeOut'},{t:.86,contact:{L:0,R:0}}])}},
 combo_punch:{label:'Đấm liên hoàn 1-2',group:'Chiến đấu · Tay không',params:['side'],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),jab=merge(g,{hips:[0,-10,0],chest:[6,-20,0],head:[-6,16,0],L_shoulder:[-88,0,0],L_elbow:[-5,0,0],R_shoulder:[-52,0,-14],R_elbow:[-122,0,0],L_hip:[-22,0,4],L_knee:[32,0,0]}),coil=merge(g,{hips:[0,-14,0],chest:[8,-18,0],L_shoulder:[-55,0,12],L_elbow:[-110,0,0],R_shoulder:[-38,0,-16],R_elbow:[-125,0,0]}),cross=full(P('punch'));
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'fist'}},{t:.1,pose:g,ease:'easeInOut'},{t:.18,contact:{L:0}},{t:.28,pose:jab,root:{fwd:+(.05*sc).toFixed(4)},ease:'strike',contact:{L:1}},{t:.35,pose:jab,root:{fwd:+(.05*sc).toFixed(4)}},{t:.52,pose:coil,root:{fwd:+(.06*sc).toFixed(4)},ease:'easeOut',contact:{R:0}},{t:.7,pose:cross,root:{fwd:+(.11*sc).toFixed(4)},ease:'strike',contact:{R:1}},{t:.8,pose:cross,root:{fwd:+(.11*sc).toFixed(4)}},{t:1.1,pose:g,root:{fwd:+(.04*sc).toFixed(4)},ease:'easeOut'},{t:1.12,contact:{L:0,R:0}}])}},
 kick:{label:'Đá ngang',group:'Chiến đấu · Tay không',params:['side'],make:()=>{let g=GUARD(),chamber=merge(g,{chest:[5,0,-12],R_hip:[-75,0,-30],R_knee:[115,0,0],R_ankle:[20,0,0],L_knee:[14,0,0],L_ankle:[-8,0,0]});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.12,pose:g,ease:'easeInOut',hands:{L:'fist',R:'fist'}},{t:.15,contact:{R:0}},{t:.36,pose:chamber,ease:'easeOut'},{t:.5,pose:full(P('kick')),ease:'strike'},{t:.62,pose:full(P('kick'))},{t:.8,pose:chamber,ease:'easeOut'},{t:1.05,pose:g,ease:'easeIn'},{t:1.06,contact:{R:1}},{t:1.08,contact:{L:0,R:0}}])}},
 front_kick:{label:'Đá tống trước',group:'Chiến đấu · Tay không',params:['side'],make:()=>{let g=GUARD(),chamber=merge(g,{chest:[-4,0,0],R_hip:[-102,0,-4],R_knee:[125,0,0],R_ankle:[-20,0,0],L_knee:[14,0,0],L_ankle:[-8,0,0]}),pk=full(P('front_kick'));
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.1,pose:g,hands:{L:'fist',R:'fist'},ease:'easeInOut'},{t:.13,contact:{R:0}},{t:.34,pose:chamber,ease:'easeOut'},{t:.5,pose:pk,ease:'strike'},{t:.62,pose:pk},{t:.78,pose:chamber,ease:'easeOut'},{t:.98,pose:g,ease:'easeIn'},{t:1,contact:{R:1}},{t:1.02,contact:{L:0,R:0}}])}},
 low_kick:{label:'Đá thấp (phá trụ)',group:'Chiến đấu · Tay không',params:['side'],make:()=>{let g=GUARD(),chamber=merge(g,{chest:[6,10,-10],R_hip:[-48,-16,-26],R_knee:[86,0,0],R_ankle:[16,0,0],L_knee:[16,0,0],L_ankle:[-10,0,0]}),pk=merge(g,{hips:[0,18,0],chest:[4,22,-16],head:[-4,-16,10],R_hip:[-44,16,-34],R_knee:[12,0,0],R_ankle:[22,0,0],L_knee:[18,0,0],L_ankle:[-10,0,0]});
  return compileClip([{t:0,contact:{L:2,R:1}},{t:.1,pose:g,hands:{L:'fist',R:'fist'},ease:'easeInOut'},{t:.13,contact:{R:0}},{t:.26,pose:chamber,ease:'easeOut'},{t:.4,pose:pk,ease:'strike'},{t:.52,pose:pk},{t:.7,pose:chamber,ease:'easeOut'},{t:.92,pose:g,ease:'easeIn',contact:{L:1,R:1}},{t:.94,contact:{L:0,R:0}}])}},
 knee_strike:{label:'Lên gối',group:'Chiến đấu · Tay không',params:['side'],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),load=merge(g,{chest:[16,0,0],L_knee:[24,0,0],R_knee:[28,0,0]}),pk=full(P('knee_strike'));
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.1,pose:load,root:{up:+(-.03*sc).toFixed(4)},hands:{L:'fist',R:'fist'},ease:'easeOut'},{t:.13,contact:{R:0}},{t:.4,pose:pk,root:{fwd:+(.08*sc).toFixed(4),up:0},ease:'strike'},{t:.52,pose:pk,root:{fwd:+(.08*sc).toFixed(4),up:0}},{t:.84,pose:g,root:{fwd:+(.02*sc).toFixed(4),up:0},ease:'easeInOut',contact:{R:1}},{t:.86,contact:{L:0,R:0}}])}},
 dodge:{label:'Né đòn (sang trái)',group:'Chiến đấu · Tay không',params:['side','distance'],make:({distance=.32}={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),sd=Math.min(.4,Math.max(.1,distance));return compileClip([{t:0,contact:{L:1,R:1}},{t:.08,contact:{L:0}},{t:.16,pose:{L_hip:[-18,0,10],L_knee:[45,0,0]}},{t:.26,pose:full(P('dodge')),root:{side:sd,up:+(-.06*sc).toFixed(4)},ease:'easeOut'},{t:.27,contact:{L:1}},{t:.45,pose:full(P('dodge'))},{t:.3,contact:{R:0}},{t:.42,pose:{R_hip:[-15,0,-6],R_knee:[40,0,0]}},{t:.55,contact:{R:1}},{t:.8,pose:g,root:{side:sd,up:0},ease:'easeInOut'},{t:.83,contact:{L:0,R:0}}])}},
 block:{label:'Đỡ đòn',group:'Chiến đấu · Tay không',params:[],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD();return compileClip([{t:0,contact:{L:1,R:1}},{t:.14,pose:full(P('block')),root:{fwd:+(-.05*sc).toFixed(4),up:+(-.03*sc).toFixed(4)},ease:'strike',hands:{L:'fist',R:'fist'}},{t:.5,pose:full(P('block')),root:{fwd:+(-.05*sc).toFixed(4),up:+(-.03*sc).toFixed(4)}},{t:.8,pose:g,root:{fwd:+(-.05*sc).toFixed(4),up:0},ease:'easeOut'},{t:.82,contact:{L:0,R:0}}])}},
 counter:{label:'Né rồi phản công',group:'Chiến đấu · Tay không',params:['side','distance'],make:(o,ctx)=>concatClips([MOTIONS.dodge.make(o||{},ctx),MOTIONS.punch.make({},ctx)],-.15)},
 hit_react:{label:'Trúng đòn (choáng lùi)',group:'Chiến đấu · Tay không',params:['side'],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=GUARD(),snapP=full({chest:[-22,-14,8],spine:[-8,0,4],head:[22,18,-10],L_shoulder:[-36,0,26],R_shoulder:[-30,0,-30],L_elbow:[-78,0,0],R_elbow:[-72,0,0],L_hip:[-16,0,4],R_hip:[-8,0,-4],L_knee:[28,0,0],R_knee:[36,0,0],L_ankle:[-10,0,0],R_ankle:[-18,0,0]});
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'fist'}},{t:.05,contact:{R:0}},{t:.22,pose:snapP,root:{fwd:+(-.14*sc).toFixed(4),up:+(-.04*sc).toFixed(4)},ease:'easeOut'},{t:.36,pose:merge(snapP,{R_hip:[10,0,-4],R_knee:[22,0,0]}),root:{fwd:+(-.22*sc).toFixed(4),up:+(-.03*sc).toFixed(4)},contact:{R:1}},{t:.4,contact:{L:0}},{t:.56,pose:{L_hip:[-24,0,4],L_knee:[40,0,0]}},{t:.82,pose:g,root:{fwd:+(-.24*sc).toFixed(4),up:0},ease:'easeInOut',contact:{L:1}},{t:.85,contact:{L:0,R:0}}])}},
 fall:{label:'Ngã ngửa',group:'Chiến đấu · Tay không',params:[],make:(o,ctx)=>{let sc=ctx?.scale||1,lie=full(P('fallen')),up=ctx.groundUp(lie);return compileClip([{t:0,contact:{L:1,R:1}},{t:.3,pose:full({chest:[-25,0,0],head:[20,0,0],L_shoulder:[-60,0,45],R_shoulder:[-60,0,-45],L_knee:[30,0,0],R_knee:[25,0,0],L_hip:[-10,0,0],R_hip:[-5,0,0]}),root:{fwd:+(-.15*sc).toFixed(4)},ease:'easeOut'},{t:.32,contact:{L:0,R:0}},{t:.52,pose:{L_hip:[-55,0,6],L_knee:[55,0,0],R_hip:[-62,0,-6],R_knee:[65,0,0]}},{t:.75,pose:full({hips:[-35,0,0],chest:[-10,0,0],L_hip:[-60,0,6],R_hip:[-70,0,-6],L_knee:[70,0,0],R_knee:[80,0,0],L_shoulder:[-50,0,40],R_shoulder:[-50,0,-40]}),root:{fwd:+(-.35*sc).toFixed(4),up:+(up*.5).toFixed(4)},ease:'easeIn'},{t:1.1,pose:lie,root:{fwd:+(-.55*sc).toFixed(4),up:+up.toFixed(4)},ease:'easeIn'},{t:1.3,pose:merge(lie,{head:[-20,0,0]}),root:{fwd:+(-.55*sc).toFixed(4),up:+(up+.02*sc).toFixed(4)},ease:'easeOut'},{t:1.5,pose:lie,root:{fwd:+(-.55*sc).toFixed(4),up:+up.toFixed(4)},ease:'easeIn'}])}},
 get_up:{label:'Đứng dậy sau khi ngã',group:'Chiến đấu · Tay không',params:[],make:(o,ctx)=>{let sc=ctx?.scale||1,lie=full(P('fallen')),roll=full({hips:[-64,0,0],spine:[12,0,0],chest:[18,0,0],head:[8,0,0],L_shoulder:[10,0,34],R_shoulder:[10,0,-34],L_elbow:[-45,0,0],R_elbow:[-45,0,0],L_hip:[-34,0,6],R_hip:[-48,0,-6],L_knee:[64,0,0],R_knee:[82,0,0],L_ankle:[4,0,0],R_ankle:[-6,0,0]}),prop=full({hips:[-38,0,0],spine:[22,0,0],chest:[26,0,0],head:[10,0,0],L_shoulder:[24,0,28],R_shoulder:[24,0,-28],L_elbow:[-55,0,0],R_elbow:[-55,0,0],L_hip:[-52,0,6],R_hip:[-64,0,-6],L_knee:[96,0,0],R_knee:[108,0,0],L_ankle:[-14,0,0],R_ankle:[-18,0,0]}),squat=full(P('crouch')),st=full(STAND),u0=+ctx.groundUp(lie).toFixed(4),uR=+ctx.groundUp(roll).toFixed(4),u1=+ctx.groundUp(prop).toFixed(4),u2=+ctx.groundUp(squat).toFixed(4),u3=+ctx.groundUp(st).toFixed(4);
  return compileClip([{t:0,pose:lie,root:{up:u0},hands:{L:'open',R:'open'}},{t:.24,pose:roll,root:{fwd:+(.07*sc).toFixed(4),up:uR},ease:'easeInOut'},{t:.48,pose:prop,root:{fwd:+(.16*sc).toFixed(4),up:u1},ease:'easeInOut'},{t:.95,pose:squat,root:{fwd:+(.34*sc).toFixed(4),up:u2},contact:{L:1,R:1},ease:'easeInOut'},{t:1.55,pose:st,root:{fwd:+(.38*sc).toFixed(4),up:u3},hands:{L:'relaxed',R:'relaxed'},ease:'easeOut'},{t:1.58,contact:{L:0,R:0}}])}},
 draw_sword:{label:'Rút kiếm',group:'Chiến đấu · Vũ khí',params:[],make:()=>{let reach=full({chest:[10,25,0],head:[0,-15,0],R_shoulder:[-30,0,25],R_elbow:[-105,0,0],L_shoulder:[-10,0,10],L_elbow:[-40,0,0],...guardLegs});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.35,pose:reach,hands:{R:'open'},ease:'easeInOut'},{t:.45,pose:reach,hands:{R:'sword'}},{t:.75,pose:full({chest:[0,-15,0],R_shoulder:[-120,0,0],R_elbow:[-20,0,0],L_shoulder:[-10,0,25],L_elbow:[-20,0,0],...guardLegs}),ease:'strike'},{t:1.15,pose:full(P('sword_ready')),hands:{L:'sword',R:'sword'},ease:'easeOut'},{t:1.17,contact:{L:0,R:0}}])}},
 swing_sword:{label:'Vung kiếm',group:'Chiến đấu · Vũ khí',params:[],make:()=>{let ready=full(P('sword_ready')),raise=full(P('sword_raise'));
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'sword',R:'sword'}},{t:.1,pose:ready,ease:'easeInOut'},{t:.4,pose:raise,root:{up:.02},ease:'easeOut',contact:{L:0}},{t:.48,pose:{L_hip:[-45,0,4],L_knee:[55,0,0]}},{t:.55,pose:full({chest:[28,0,0],head:[-15,0,0],R_shoulder:[-35,0,6],R_elbow:[-8,0,0],L_shoulder:[-40,0,-14],L_elbow:[-15,0,0],L_hip:[-25,0,4],R_hip:[14,0,-4],L_knee:[35,0,0],R_knee:[14,0,0],L_ankle:[-10,0,0],R_ankle:[-26,0,0]}),root:{fwd:.12,up:-.05},ease:'strike',contact:{L:1}},{t:.7,pose:full({chest:[34,0,0],R_shoulder:[-15,0,6],R_elbow:[-8,0,0],L_shoulder:[-20,0,-14],L_elbow:[-10,0,0],L_hip:[-25,0,4],R_hip:[14,0,-4],L_knee:[38,0,0],R_knee:[14,0,0],L_ankle:[-12,0,0],R_ankle:[-26,0,0]}),root:{fwd:.13,up:-.06},ease:'easeOut'},{t:1.15,pose:ready,root:{fwd:.13,up:0},ease:'easeInOut'},{t:1.17,contact:{L:0,R:0}}])}},
 sword_slash:{label:'Chém kiếm (bộ mới)',group:'Chiến đấu · Vũ khí',params:[],make:()=>{let g=full(P('sword_guard')),hi=full(P('sword_high')),st=full(P('sword_strike')),thru=merge(st,{chest:[24,0,0],R_shoulder:[-50,0,6]}),recoil=merge(st,{chest:[4,0,0],R_shoulder:[-140,0,8],R_elbow:[-60,0,0],R_forearm:[0,-60,0],R_wrist:[-20,40,-65]});
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'sword'}},{t:.1,pose:g,ease:'easeInOut'},{t:.38,pose:hi,root:{up:.02},ease:'easeOut',contact:{L:0}},{t:.47,pose:{L_hip:[-45,0,4],L_knee:[55,0,0]}},{t:.55,pose:st,root:{fwd:.12,up:-.05},ease:'strike',contact:{L:1}},{t:.68,pose:thru,root:{fwd:.13,up:-.06},ease:'easeOut'},
   // recover: the blade springs up (away from whatever it hit), then the front foot steps back into guard
   {t:.84,pose:recoil,root:{fwd:.12,up:-.02},ease:'easeOut'},{t:.86,contact:{L:0}},{t:.96,pose:{L_hip:[-30,0,4],L_knee:[45,0,0]}},{t:1.12,pose:g,root:{fwd:0,up:0},ease:'easeInOut',contact:{L:1}},{t:1.14,contact:{L:0,R:0}}])}},
 sword_thrust:{label:'Đâm kiếm thẳng',group:'Chiến đấu · Vũ khí',params:[],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=full(P('sword_guard')),coil=merge(g,{chest:[6,-18,0],head:[-4,14,0],R_shoulder:[14,0,12],R_elbow:[-112,0,0],R_forearm:[0,-70,0],R_wrist:[-10,34,-65]}),th=full(P('sword_thrust')),thru=merge(th,{chest:[18,0,0],R_shoulder:[-105,0,4]});
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'sword'}},{t:.1,pose:g,ease:'easeInOut'},{t:.28,pose:coil,ease:'easeOut',contact:{L:0}},{t:.38,pose:{L_hip:[-44,0,4],L_knee:[56,0,0]}},{t:.48,pose:th,root:{fwd:+(.18*sc).toFixed(4),up:+(-.05*sc).toFixed(4)},ease:'strike',contact:{L:1}},{t:.58,pose:thru,root:{fwd:+(.2*sc).toFixed(4),up:+(-.06*sc).toFixed(4)},ease:'easeOut'},{t:.76,pose:coil,root:{fwd:+(.14*sc).toFixed(4),up:+(-.02*sc).toFixed(4)},ease:'easeOut'},{t:.79,contact:{L:0}},{t:.92,pose:{L_hip:[-28,0,4],L_knee:[42,0,0]}},{t:1.06,pose:g,root:{fwd:0,up:0},ease:'easeInOut',contact:{L:1}},{t:1.08,contact:{L:0,R:0}}])}},
 sword_combo:{label:'Liên hoàn kiếm (chém đôi)',group:'Chiến đấu · Vũ khí',params:[],make:(o={},ctx={})=>{let sc=ctx.scale||1,g=full(P('sword_guard')),hi=full(P('sword_high')),st1=full(P('sword_strike')),wind2=merge(g,{chest:[10,24,0],R_shoulder:[-58,30,22],R_elbow:[-92,0,0],R_forearm:[0,-50,0],R_wrist:[10,20,-55]}),st2=merge(st1,{chest:[16,-18,0],head:[-8,12,0],R_shoulder:[-80,-22,-22],R_elbow:[-12,0,0],R_forearm:[0,-75,0],R_wrist:[-18,38,-60]});
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'sword'}},{t:.1,pose:g,ease:'easeInOut'},{t:.3,pose:hi,ease:'easeOut',contact:{L:0}},{t:.45,pose:st1,root:{fwd:+(.1*sc).toFixed(4),up:+(-.04*sc).toFixed(4)},ease:'strike',contact:{L:1}},{t:.66,pose:wind2,root:{fwd:+(.11*sc).toFixed(4),up:+(-.03*sc).toFixed(4)},ease:'easeOut',contact:{R:0}},{t:.88,pose:st2,root:{fwd:+(.16*sc).toFixed(4),up:+(-.05*sc).toFixed(4)},ease:'strike',contact:{R:1}},{t:1.0,pose:st2,root:{fwd:+(.16*sc).toFixed(4),up:+(-.05*sc).toFixed(4)}},{t:1.15,contact:{L:0}},{t:1.38,pose:g,root:{fwd:+(.04*sc).toFixed(4),up:0},ease:'easeInOut',contact:{L:1}},{t:1.42,contact:{L:0,R:0}}])}},
 sword_parry:{label:'Đỡ kiếm',group:'Chiến đấu · Vũ khí',params:[],make:()=>{let g=full(P('sword_guard')),pa=full(P('sword_parry'));return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'sword'}},{t:.14,pose:pa,root:{fwd:-.04,up:-.03},ease:'strike'},{t:.5,pose:pa,root:{fwd:-.04,up:-.03}},{t:.85,pose:g,root:{fwd:-.04,up:0},ease:'easeOut'},{t:.87,contact:{L:0,R:0}}])}},
 sheathe_sword:{label:'Tra kiếm',group:'Chiến đấu · Vũ khí',params:[],make:()=>{let reach=full({chest:[10,25,0],head:[0,-15,0],R_shoulder:[-30,0,25],R_elbow:[-105,0,0],L_shoulder:[-10,0,10],L_elbow:[-40,0,0],...guardLegs});
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.1,pose:full(P('sword_ready')),ease:'easeInOut',hands:{L:'sword',R:'sword'}},{t:.55,pose:reach,hands:{L:'relaxed'},ease:'easeInOut'},{t:.7,pose:reach,hands:{R:'open'}},{t:1.1,pose:full(STAND),hands:{L:'relaxed',R:'relaxed'},ease:'easeInOut'},{t:1.12,contact:{L:0,R:0}}])}},
 // sit_down / stand_up: the feet stay exactly where they stand; the root moves back (and down) by exactly what each key
 // pose needs to keep both ankles on those spots (ctx.plant), so the hips travel back over the seat (~0.42 m) instead of
 // dropping straight down and sliding the feet forward. Hip abduction is 0 so the ankles keep their width; knees 112° with
 // ankles −24° keep the soles flat and set the pelvis 0.75 cm above a standard 0.45 m seat. Chair centre: 0.35 m behind the
 // standing actor's root (safe 0.31–0.40 m), backrest behind — measured in tests/furniture.test.mjs.
 sit_down:{label:'Ngồi xuống ghế',group:'Đời thường & diễn xuất',params:[],make:(o,ctx)=>{let bend=full({chest:[30,0,0],L_hip:[-50,0,0],R_hip:[-50,0,0],L_knee:[50,0,0],R_knee:[50,0,0],L_shoulder:[-40,0,6],R_shoulder:[-40,0,-6]}),sit=full({...P('sit'),L_hip:[-88,0,0],R_hip:[-88,0,0],L_knee:[112,0,0],R_knee:[112,0,0],L_ankle:[-24,0,0],R_ankle:[-24,0,0]}),a=ctx.plant(bend),b=ctx.plant(sit);return compileClip([{t:0,contact:{L:1,R:1}},{t:.45,pose:bend,root:a,ease:'easeIn'},{t:1,pose:sit,root:b,ease:'easeOut'},{t:1.02,contact:{L:0,R:0}}])}},
 stand_up:{label:'Đứng dậy',group:'Đời thường & diễn xuất',params:[],make:(o,ctx)=>{let lean=full({chest:[40,0,0],head:[-20,0,0],L_hip:[-90,0,0],R_hip:[-90,0,0],L_knee:[95,0,0],R_knee:[95,0,0],L_ankle:[-5,0,0],R_ankle:[-5,0,0],L_shoulder:[-70,0,6],R_shoulder:[-70,0,-6],L_elbow:[-20,0,0],R_elbow:[-20,0,0]}),stand=full(STAND),a=ctx.plant(lean),b=ctx.plant(stand);return compileClip([{t:0,contact:{L:1,R:1}},{t:.35,pose:lean,root:a,ease:'easeInOut'},{t:1.05,pose:stand,root:b,rootEase:'easeInOut',ease:'easeOut'},{t:1.07,contact:{L:0,R:0}}])}},
 crouch_down:{label:'Ngồi thụp xuống',group:'Đời thường & diễn xuất',params:[],make:(o,ctx)=>{let mid=full({chest:[22,0,0],head:[-14,0,0],L_hip:[-54,0,4],R_hip:[-54,0,-4],L_knee:[70,0,0],R_knee:[70,0,0],L_ankle:[-16,0,0],R_ankle:[-16,0,0],L_shoulder:[-28,0,8],R_shoulder:[-28,0,-8],L_elbow:[-35,0,0],R_elbow:[-35,0,0]}),cr=full(P('crouch')),a=ctx.plant(mid),b=ctx.plant(cr);
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'relaxed',R:'relaxed'}},{t:.28,pose:mid,root:a,ease:'easeIn'},{t:.68,pose:cr,root:b,ease:'easeOut'},{t:.74,contact:{L:0,R:0}}])}},
 pick_up:{label:'Cúi nhặt đồ',group:'Đời thường & diễn xuất',params:['side'],make:(o,ctx)=>{let low=full({chest:[42,10,0],spine:[16,0,0],head:[-22,-8,0],L_hip:[-90,0,0],R_hip:[-86,0,0],L_knee:[108,0,0],R_knee:[104,0,0],L_ankle:[-18,0,0],R_ankle:[-18,0,0],R_shoulder:[-58,0,-6],R_elbow:[-12,0,0],L_shoulder:[-24,0,10],L_elbow:[-65,0,0]}),stand=full(merge(STAND,{R_shoulder:[-16,0,-6],R_elbow:[-42,0,0]})),a=ctx.plant(low),b=ctx.plant(stand);
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'relaxed',R:'open'}},{t:.58,pose:low,root:a,ease:'easeInOut'},{t:.7,pose:low,root:a,hands:{R:'fist'}},{t:1.3,pose:stand,root:b,ease:'easeOut'},{t:1.34,contact:{L:0,R:0}}])}},
 wave_hand:{label:'Vẫy tay chào',group:'Đời thường & diễn xuất',params:['side'],make:()=>{let upA=full(merge(STAND,{head:[0,-6,4],R_shoulder:[-22,0,-146],R_elbow:[-26,0,0],R_wrist:[0,0,-12]})),upB=full(merge(STAND,{head:[0,-6,-4],R_shoulder:[-22,0,-132],R_elbow:[-62,0,0],R_wrist:[0,0,14]}));
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'relaxed',R:'open'}},{t:.32,pose:upA,ease:'easeOut'},{t:.54,pose:upB,ease:'easeInOut'},{t:.76,pose:upA,ease:'easeInOut'},{t:.98,pose:upB,ease:'easeInOut'},{t:1.16,pose:upA,ease:'easeInOut'},{t:1.48,pose:full(STAND),hands:{L:'relaxed',R:'relaxed'},ease:'easeInOut'},{t:1.5,contact:{L:0,R:0}}])}},
 bow_greet:{label:'Cúi chào',group:'Đời thường & diễn xuất',params:[],make:(o,ctx)=>{let bow=full({spine:[18,0,0],chest:[26,0,0],neck:[10,0,0],head:[8,0,0],L_hip:[-14,0,0],R_hip:[-14,0,0],L_ankle:[10,0,0],R_ankle:[10,0,0],L_shoulder:[4,0,4],R_shoulder:[4,0,-4],L_elbow:[-12,0,0],R_elbow:[-12,0,0]}),st=full(STAND),a=ctx.plant(bow),b=ctx.plant(st);
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'open',R:'open'}},{t:.48,pose:bow,root:a,ease:'easeInOut'},{t:.74,pose:bow,root:a},{t:1.26,pose:st,root:b,hands:{L:'relaxed',R:'relaxed'},ease:'easeOut'},{t:1.3,contact:{L:0,R:0}}])}},
 nod:{label:'Gật đầu',group:'Đời thường & diễn xuất',params:[],make:()=>{let d1=full(merge(STAND,{neck:[10,0,0],head:[16,0,0]})),u1=full(merge(STAND,{neck:[-2,0,0],head:[-4,0,0]})),d2=full(merge(STAND,{neck:[8,0,0],head:[12,0,0]}));
  return compileClip([{t:0,contact:{L:1,R:1}},{t:.24,pose:d1,ease:'easeInOut'},{t:.46,pose:u1,ease:'easeInOut'},{t:.66,pose:d2,ease:'easeInOut'},{t:.92,pose:full(STAND),ease:'easeOut'},{t:.95,contact:{L:0,R:0}}])}},
 cheer:{label:'Ăn mừng chiến thắng',group:'Đời thường & diễn xuất',params:[],make:(o={},ctx={})=>{let sc=ctx.scale||1,dip=full(merge(STAND,{chest:[12,0,0],L_hip:[-22,0,4],R_hip:[-22,0,-4],L_knee:[36,0,0],R_knee:[36,0,0],L_ankle:[-14,0,0],R_ankle:[-14,0,0],L_shoulder:[-50,0,16],R_shoulder:[-50,0,-16],L_elbow:[-95,0,0],R_elbow:[-95,0,0]})),hi=full(P('victory')),mid=merge(hi,{chest:[-4,0,0],L_shoulder:[-148,0,18],R_shoulder:[-148,0,-18],L_elbow:[-55,0,0],R_elbow:[-55,0,0]});
  return compileClip([{t:0,contact:{L:1,R:1},hands:{L:'fist',R:'fist'}},{t:.18,pose:dip,root:{up:+(-.05*sc).toFixed(4)},ease:'easeOut'},{t:.44,pose:hi,root:{up:+(.02*sc).toFixed(4)},ease:'overshoot'},{t:.72,pose:mid,root:{up:0},ease:'easeInOut'},{t:.96,pose:hi,root:{up:+(.01*sc).toFixed(4)},ease:'overshoot'},{t:1.15,pose:hi,root:{up:0}},{t:1.52,pose:full(STAND),hands:{L:'relaxed',R:'relaxed'},ease:'easeInOut'},{t:1.55,contact:{L:0,R:0}}])}},
};
export function concatClips(clips,overlap=0){let out={},t=0,root={fwd:0,side:0,up:0,turn:0};for(let c of clips){let base=t,last={};for(let k in c.channels){let rk=k.startsWith('$root.')?k.slice(6):null;for(let key of c.channels[k]){let v=key[1];if(rk){v=rk==='up'?v:v+root[rk];last[rk]=v}(out[k]||(out[k]=[])).push([+(base+key[0]).toFixed(4),v,...key.slice(2)])}}
  for(let r of ['fwd','side','turn'])if(last[r]!==undefined)root[r]=last[r];t=base+c.duration+overlap}
 for(let k in out){out[k].sort((a,b)=>a[0]-b[0]);out[k]=out[k].filter((x,i,a)=>!i||x[0]>a[i-1][0])}return {duration:Math.max(...Object.values(out).flat().map(k=>k[0])),channels:out}}
// RC21.18 · Tên kênh "<khớp>.<trục>": tách ở dấu chấm cuối (uid phụ kiện có thể chứa dấu chấm).
export const splitChannel=k=>{let i=String(k).lastIndexOf('.');return i<0?[String(k),'']:[k.slice(0,i),k.slice(i+1)]};
// RC21.18 · Kiểm tra từng kênh của clip trước khi nhập / áp dụng: khớp sai tên (left_elbow thay vì L_elbow), trục lạ,
// preset tay không có, giá trị không phải số → trả về danh sách lỗi; clip lỗi không được ghi gì vào cảnh.
export function clipErrors(clip){let errs=[],E=m=>{if(errs.length<10)errs.push(m)},fin=Number.isFinite;if(!clip||typeof clip!=='object')return ['không phải clip'];
 if(!fin(clip.duration)||clip.duration<=0)E('duration phải là số giây > 0');if(!clip.channels||typeof clip.channels!=='object'||Array.isArray(clip.channels))return [...errs,'thiếu channels'];
 for(let [k,keys] of Object.entries(clip.channels)){let [j,ax]=splitChannel(k),n=`kênh "${k}"`,ok;
  if(j==='$root')ok=['fwd','side','up','turn'].includes(ax)?v=>fin(v):null;else if(ax==='preset')ok=/^[LR]_hand$/.test(j)?v=>!!HAND_PRESETS[v]:null;else if(ax==='contact')ok=/^[LR]_foot$/.test(j)?v=>v===0||v===1||v===2:null;
  else if(j.startsWith('acc:')){let a=parseAccJoint(j);ok=a&&(['x','y','z'].includes(ax)||(!a.bone&&/^[ps][xyz]$/.test(ax)))?v=>fin(v):null}else if(!JOINTS.includes(j)){E(n+': khớp không tồn tại');continue}else ok=['x','y','z'].includes(ax)?v=>fin(v):null;
  if(!ok){E(n+': trục không hợp lệ');continue}if(!Array.isArray(keys)){E(n+': keys phải là mảng');continue}
  for(let key of keys){if(!Array.isArray(key)||key.length<2||!fin(key[0])||key[0]<0){E(n+': key phải là [t ≥ 0, giá trị, ease?]');break}if(!ok(key[1])){E(n+`: giá trị "${key[1]}" không hợp lệ`);break}}}
 return errs}
export function mirrorClip(c){let ch={};for(let k in c.channels){let [j,ax]=splitChannel(k),m=j.startsWith('L_')?'R_'+j.slice(2):j.startsWith('R_')?'L_'+j.slice(2):j,neg=(j!=='$root'&&(ax==='y'||ax==='z'))||(j==='$root'&&(ax==='side'||ax==='turn'));ch[m+'.'+ax]=c.channels[k].map(key=>neg?[key[0],-key[1],...key.slice(2)]:key.slice())}return {...c,channels:ch}}
export function listMotions(p){return {...Object.fromEntries(Object.entries(MOTIONS).map(([k,m])=>[k,{label:m.label,group:m.group||'Có sẵn',params:m.params,builtIn:true}])),...Object.fromEntries(Object.entries(p?.library?.motions||{}).map(([k,m])=>[k,{label:m.label||k,params:['direction','side'],builtIn:false}]))}}
// Insert a clip for one actor at t0. opts: speed (time ×), duration (s, overrides speed), direction (deg), side ('L'|'R' mirrors
// a right-handed motion), distance/height (generators), note (string|false). Same JSON result as manual editing.
// side: 'L'/'R' (also 'left'/'right', 'trái'/'phải'). punch/kick/spin: which limb; dodge: which way to lean (default L).
export function normSide(s){if(s==null||s==='')return null;let k=String(s).trim().toLowerCase();if(k==='l'||k==='left'||k==='trái'||k==='trai')return 'L';if(k==='r'||k==='right'||k==='phải'||k==='phai')return 'R';throw Error(`side phải là L/R (hoặc left/right, trái/phải), không phải "${s}"`)}
// Clip dài `total` giây phải chạy nhanh gấp mấy. fitUntil (chỉnh lại đoạn cũ): kết thúc đúng mốc đó, và nếu nhịp cũ đã khớp mốc thì giữ y nguyên nhịp cũ.
const speedOf=(p,t0,total,o)=>{let v=o.speed||1;if(o.fitUntil!==undefined){t0=snap(p,t0);let end=frameOf(p,o.fitUntil);return frameOf(p,t0+total/v)===end?v:frameOf(p,t0+total)===end?1/* RC21.142 · kéo dài rồi kéo về thì về đúng nhịp gốc */:total/(o.fitUntil-t0)}return o.duration?total/o.duration:v};
export function applyMotion(p,actor,name,t0,opts={}){if(!p.characters.some(c=>c.id===actor))throw Error(`Không có nhân vật "${actor}" (có: ${p.characters.map(c=>c.id).join(', ')||'chưa có ai'})`);
 if((name==='walk'||name==='run')&&opts.path&&opts.over&&!opts._part){let r=overPath(p,actor,name,t0,opts);if(r)return r}let lBase=evalLocal(p,actor,t0),ctx={scale:lBase?.bodyScale||1,groundUp:pose=>{let l=evalLocal(p,actor,t0);let w=fk({...l,pos:[0,0,0],yaw:0,rot:pose});return -lowestPoint(w)-l.pos[1]}};
 {let l=evalPose(p,actor,snap(p,t0)),w=fk(l),dy=(l.yaw+(opts.direction||0))*R,d=[Math.sin(dy),Math.cos(dy)];ctx.feet={L:(w.pos.L_ankle[0]-l.pos[0])*d[0]+(w.pos.L_ankle[2]-l.pos[2])*d[1],R:(w.pos.R_ankle[0]-l.pos[0])*d[0]+(w.pos.R_ankle[2]-l.pos[2])*d[1]};let rt=[d[1],-d[0]];ctx.lat={L:(w.pos.L_ankle[0]-w.pos.L_hip[0])*rt[0]+(w.pos.L_ankle[2]-w.pos.L_hip[2])*rt[1],R:(w.pos.R_ankle[0]-w.pos.R_hip[0])*rt[0]+(w.pos.R_ankle[2]-w.pos.R_hip[2])*rt[1]}}
 // RC21.134 · Cho dáng đi mới: chỗ và hướng hai bàn chân lúc bắt đầu, độ cao sàn, một frame dài mấy giây, đường đi có bậc / dốc không.
 // RC21.138 · opts.path = [[x, z], …] điểm trên sàn (m, toạ độ cảnh): đi theo đường cong qua các điểm đó, bắt đầu từ chỗ đang đứng.
 let trail=null;if((name==='walk'||name==='run')&&opts.path){let l=evalLocal(p,actor,snap(p,t0)),k=100/ctx.scale,s=Math.sin(l.yaw*R),c=Math.cos(l.yaw*R),pts=checkPath(opts.path);
  trail=buildPath([[0,0],...pts.map(([x,z])=>{let dx=(x-l.pos[0])*k,dz=(z-l.pos[2])*k;return [dx*c-dz*s,dx*s+dz*c]})],{radius:name==='run'?95:38,ds:2});trail.start=0;trail.turn=trail.at(0).h/R;/* endYaw: phía sau còn động tác thì dừng lại đúng hướng cũ */if(Number.isFinite(opts.endYaw)){let d=((opts.endYaw-l.yaw-trail.at(trail.length).h/R)%360+540)%360-180;if(Math.abs(d)>1&&Math.abs(d)<=85)trail.finish=d*R}ctx.path=trail;opts={...opts,distance:trail.length*ctx.scale/100,direction:0};}
 if(name==='walk'||name==='run'){let l=evalLocal(p,actor,snap(p,t0)),w=fk(evalPose(p,actor,snap(p,t0))),dir=l.yaw+(trail?trail.turn:opts.direction||0),s=Math.sin(dir*R),c=Math.cos(dir*R),low=lowestPoint(fk(l)),D=Math.max(0,opts.distance??2);ctx.proportions=lBase?.bodyProportions;ctx.start={};
  for(let k of ['L','R']){let a=w.pos[k+'_ankle'],x=a[0]-l.pos[0],z=a[2]-l.pos[2],f=QT.rot(w.q[k+'_ankle'],[0,0,1]),turn=((Math.atan2(f[0],f[2])/R-dir)%360+540)%360-180;ctx.start[k]={fwd:x*s+z*c,side:x*c-z*s,yaw:Math.max(-60,Math.min(60,turn)),pitch:Math.atan2(-f[1],Math.hypot(f[0],f[2]))/R}}
  ctx.from=l.rot;ctx.lift=+((Math.abs(low)<.08*ctx.scale?0:low)-l.pos[1]).toFixed(4);{let st=fk({...l,pos:[0,0,0],yaw:0,rot:GAIT_REST}),h=x=>(x.pos.L_hip[1]+x.pos.R_hip[1])/2;ctx.start.drop=h(st)+l.pos[1]+ctx.lift-h(w)}/* gốc lệch vài cm (thủ thế thấp hơn đứng thẳng 1,4 cm): lúc dừng trả gốc về đúng độ cao cũ, để đòn đánh ngay sau đó ra y như trước */ctx.settle=Math.abs(ctx.lift)<=.03*ctx.scale?ctx.lift:0;ctx.tick=total=>speedOf(p,t0,total,opts)/p.fps;if(opts._open){/* RC21.148 · nối liền với động tác vượt vật cản */ctx.open=opts._open;ctx.lift=+(opts._open.floor-l.pos[1]).toFixed(4);ctx.settle=0;ctx.from=evalPose(p,actor,snap(p,t0)).rot}
  if(hasTerrain(p)){let ys=[],Y=Math.sin(l.yaw*R),Z=Math.cos(l.yaw*R),sc=ctx.scale/100;for(let i=0;i<=Math.ceil(D/.1);i++)for(let side of [-.15,0,.15]){let u=Math.min(D,i*.1);if(trail){let q=trail.at(u/sc),x=q.x*sc+side*Math.cos(q.h),z=q.z*sc-side*Math.sin(q.h);ys.push(groundAt(p,t0,l.pos[0]+x*Z+z*Y,l.pos[2]-x*Y+z*Z))}else ys.push(groundAt(p,t0,l.pos[0]+s*u+c*side,l.pos[2]+c*u-s*side))}ctx.rough=Math.max(...ys)-Math.min(...ys)>.01}}
 // Hướng nhìn: opts.look = [{u, to:[x,y,z]} | {u, actor:'B'} | {u, ahead:true}], u = phần thời gian của cả đoạn (0 = đầu, 1 = cuối).
 if((name==='walk'||name==='run')&&opts.look?.length){let l=evalLocal(p,actor,snap(p,t0)),k=100/ctx.scale,s=Math.sin(l.yaw*R),c=Math.cos(l.yaw*R),lead=opts._lead||0,keys=checkLook(p,opts.look);
  ctx.look=total=>{let v=speedOf(p,t0,total,opts),all=lead+total/v,local=q=>{let dx=(q[0]-l.pos[0])*k,dz=(q[2]-l.pos[2])*k;return [dx*c-dz*s,(q[1]-l.pos[1])*k,dx*s+dz*c]};
   return keys.map(q=>({t:Math.max(0,q.u*all-lead)*v,at:q.ahead?null:q.actor?t=>{let h=fk(evalPose(p,q.actor,Math.min(p.duration,t0+t/v)));return local(h.pos.head)}:()=>local(q.to)}))}}
 // plant(pose): root offset {fwd, up} (facing frame) that puts the pose's ankles exactly where the actor's feet are now
 ctx.plant=pose=>{let l=evalLocal(p,actor,t0),w=fk({...l,pos:[0,0,0],yaw:0,rot:pose});return {fwd:+((ctx.feet.L+ctx.feet.R)/2-(w.pos.L_ankle[2]+w.pos.R_ankle[2])/2).toFixed(4),up:+ctx.groundUp(pose).toFixed(4)}};
 let clip=MOTIONS[name]?MOTIONS[name].make(opts,ctx):p.library?.motions?.[name]?clone(p.library.motions[name]):null;if(!clip)throw Error('Chuyển động không có: '+name);
 let defaultSide=name==='dodge'?'L':'R',sided=!MOTIONS[name]||MOTIONS[name].params.includes('side'),side=normSide(opts.side);if(opts.mirror||(sided&&side&&side!==defaultSide))clip=mirrorClip(clip);
 if(opts.skip?.length){const sk=new Set(opts.skip);for(const k of Object.keys(clip.channels))if(sk.has(splitChannel(k)[0]))delete clip.channels[k]}/* e.g. keep a sword arm as it is while dodging */
 let gait=clip.gait;delete clip.gait;/* RC21.135 · ghi chú nhớ thông số dáng đi / chạy để mở lại chỉnh tiếp (retuneGait) */const remember=n=>{if(gait)n.gait={distance:+(opts.distance??2).toFixed(4),...(opts.path?{path:checkPath(opts.path)}:{}),...(opts.path&&opts.over&&!opts._part?{over:checkOver(opts.over),...overMark(obstaclePath(p,actor,name,snap(p,t0),checkPath(opts.path),checkOver(opts.over)))}:{}),...(opts.look?.length?{look:checkLook(p,opts.look)}:{}),...(Math.abs(opts.direction||0)>1?{direction:opts.direction}:{}),...(opts.skip?.length?{skip:[...opts.skip]}:{}),...(Math.abs(speed-1)>1e-9?{speed}:{}),set:gait}};
 let speed=speedOf(p,t0,clip.duration,opts),label=MOTIONS[name]?.label||clip.label||name;
 let loco=['walk','run'].includes(name);if(trail&&Math.abs(trail.turn)>40){// lối đi bắt đầu lệch hẳn hướng đang đứng: quay tại chỗ trước, góc càng lớn càng lâu
  let lead=Math.round((.35+.55*Math.abs(trail.turn)/180)*p.fps)/p.fps;t0=snap(p,t0);let l0=evalLocal(p,actor,t0),t1=snap(p,t0+lead);for(let s of ['L','R'])setKey(p,actor,s+'_foot','contact',t0,2);setKey(p,actor,'$root','yaw',t0,+l0.yaw.toFixed(3),'smooth');setKey(p,actor,'$root','yaw',t1,+(l0.yaw+trail.turn).toFixed(3),'easeInOut');
  let r=applyMotion(p,actor,name,t1,{...opts,_lead:t1-t0,note:false});if(opts.note!==false)remember(addNote(p,{t:t0,until:r.end,actor,text:opts.note||`${actor}: ${label} theo lối vẽ ${opts.distance.toFixed(1)}m`,motion:name}));return {start:t0,end:r.end,speed:r.speed}}
 let turnFirst=loco&&Math.abs(opts.direction||0)>1;
 if(turnFirst){// turn in place on the balls of both feet, then walk straight ahead
  t0=snap(p,t0);let l0=evalLocal(p,actor,t0);for(let s of ['L','R'])setKey(p,actor,s+'_foot','contact',t0,2);setKey(p,actor,'$root','yaw',t0,+l0.yaw.toFixed(3),'smooth');setKey(p,actor,'$root','yaw',t0+.35,+(l0.yaw+opts.direction).toFixed(3),'easeInOut');
  let r=applyMotion(p,actor,name,t0+.35,{...opts,direction:0,note:false});if(opts.note!==false)remember(addNote(p,{t:t0,until:r.end,actor,text:opts.note||`${actor}: quay ${Math.round(opts.direction)}° rồi ${label}${opts.distance?` ${opts.distance}m`:''}`,motion:name}));return {start:t0,end:r.end}}
 let r=applyClip(p,actor,t0,clip,{speed,direction:opts.direction||0,face:loco});
 if(opts.note!==false)remember(addNote(p,{t:r.start,until:r.end,actor,text:opts.note||`${actor}: ${label}${trail?` theo lối vẽ ${opts.distance.toFixed(1)}m`:opts.distance&&(!MOTIONS[name]||MOTIONS[name].params.includes('distance'))?` ${opts.distance}m`:''}${opts.direction?` hướng ${opts.direction}°`:''}`,motion:name}));return r}
// ---------- RC21.148 · Lối đi gặp vật cản ----------
// opts.over = {'tên vật': {how, speed, lead, rest}} ({} = tự chọn hết). Đoạn đi được chẻ thành: đi tới sát vật → vượt → đi tiếp…, tất cả vẫn là một ghi chú "đi theo lối vẽ".
export function checkOver(over){if(!over||typeof over!=='object'||Array.isArray(over))throw Error('over phải là {tên vật: {how, speed, lead, rest}}');let out={};for(let k in over){let o=over[k]||{},r={};if(o.how!==undefined&&!Object.hasOwn(HOW,o.how))throw Error('over.how phải là '+Object.keys(HOW).join('/'));if(o.how&&o.how!=='auto')r.how=o.how;if(Number.isFinite(o.speed)&&Math.abs(o.speed-1)>1e-6)r.speed=+Math.max(.4,Math.min(2.5,o.speed)).toFixed(3);if(o.lead==='L'||o.lead==='R')r.lead=o.lead;if(o.rest>0)r.rest=+Math.min(20,o.rest).toFixed(2);if(Object.keys(r).length)out[k]=r}return out}
/** Lối đi thật trên sàn (m), đã vòng qua những vật phải đi vòng, kèm danh sách vật cản trên đường. */
export function obstaclePath(p,actor,name,t,path,over={},built=null){let l=evalLocal(p,actor,t),sc=l.bodyScale||1,k=100/sc,o=[l.pos[0],l.pos[2]],floor=l.pos[1],line=pts=>buildPath([[0,0],...pts.map(([x,z])=>[(x-o[0])*k,(z-o[1])*k])],{radius:name==='run'?95:38,ds:2}).line.map(([x,z])=>[o[0]+x/k,o[1]+z/k]);
 /* built = vật cản đúng như lúc dựng đoạn này (gait.solids): so phần sửa tay thì phải dùng chỗ cũ của vật */let all=built||solids(p,t),under=all.filter(s=>Math.abs(s.top-floor)<.06);if(!under.length&&Math.abs(floor)>.06)under=[];let L=line(path),hits=onPath(all,L,floor,sc,over),round=hits.filter(h=>h.how==='around');if(round.length){L=detour(L,round,(name==='run'?.52:.42)*sc);let pts=simplifyStroke(L,.03,60).slice(1);L=line(pts.length?pts:[L.at(-1)]);hits=[...onPath(all,L,floor,sc,over).filter(h=>h.how!=='around'),...round]}
 return {line:L,hits,climb:hits.filter(h=>h.how==='climb'||h.how==='over'),floor,scale:sc}}
/** Dấu nhận biết các vật cản lúc dựng đường: vật dời, đổi cỡ, thêm, bớt thì dấu khác đi. */
export const overSig=o=>o.hits.map(h=>[h.name,h.how,h.s0.toFixed(1),h.len.toFixed(1),h.h.toFixed(2)].join()).join('|');
const overMark=o=>({sig:overSig(o),solids:o.hits.map(({name,H,top,base,flat})=>({name,H:H.map(q=>q.slice()),top,base,flat}))});
/** Vật cản trên lối đi của một đoạn, và đường đã dựng có còn khớp với chỗ đặt vật không. */
export function pathObstacles(p,note){let g=note?.gait;if(!g?.path)return {hits:[],stale:false,on:false};let o=obstaclePath(p,note.actor,note.motion,note.t,g.path,g.over||{});return {hits:o.hits,on:!!g.over,stale:g.over?overSig(o)!==(g.sig||''):o.hits.length>0,floor:o.floor,scale:o.scale}}
function overPath(p,actor,name,t0,opts){
 t0=snap(p,t0);let over=checkOver(opts.over),path=checkPath(opts.path),O=obstaclePath(p,actor,name,t0,path,over,opts._solids),{line:L,floor,scale:sc}=O;if(!O.climb.length&&!O.hits.some(h=>h.how==='around'))return null;
 let l0=evalLocal(p,actor,t0),props=l0.bodyProportions,ground=level(O.climb,floor),rest=Object.fromEntries(Object.entries(GAIT_REST).map(([j,v])=>[j,v.slice()])),M=measure(rest,sc,props),S=[0];for(let i=1;i<L.length;i++)S.push(S[i-1]+Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));
 let total=S.at(-1),at=s=>{s=Math.max(0,Math.min(total,s));let i=1;while(i<S.length-1&&S[i]<s)i++;let u=S[i]>S[i-1]?(s-S[i-1])/(S[i]-S[i-1]):0;return [L[i-1][0]+(L[i][0]-L[i-1][0])*u,L[i-1][1]+(L[i][1]-L[i-1][1])*u]},dirAt=s=>{let a=at(s-.06),b=at(s+.06);return Math.atan2(b[0]-a[0],b[1]-a[1])/R},wrap=d=>((d%360)+540)%360-180,step=(q,yaw,d)=>[q[0]+Math.sin(yaw*R)*d,q[1]+Math.cos(yaw*R)*d];
 const light=k=>k==='up'||k==='down'||k==='over',stepLen=Math.min(.62,.0092*(resolveGait(name,opts.gait).step||68))*sc;
 const next=(from,y)=>{for(let q=from;q<=total;q+=.01){let a=at(q),v=ground(a[0],a[1]);if(Math.abs(v-y)>.04*sc)return {s:q,y:v}}return null},ray=(pos,yaw,y,max=1.2)=>{for(let d=.02;d<=max*sc;d+=.01){let v=ground(...step(pos,yaw,d));if(Math.abs(v-y)>.04*sc)return {d,y:v}}return null};
 /** Chỗ đổi độ cao kế tiếp trên đường: vật nào, vượt bằng cách nào, nên đứng cách mép bao xa. */
 const look=(from,y)=>{let n=next(from,y);if(!n)return null;let edge=at(n.s),dir=dirAt(n.s),h=n.y-y,up=h>0,mid=o=>[0,1].map(i=>o.H.reduce((m,q)=>m+q[i],0)/o.H.length),far=o=>Math.hypot(...mid(o).map((v,i)=>v-edge[i])),who=O.climb.filter(o=>Math.abs(o.top-Math.max(n.y,y))<.02).sort((a,b)=>far(a)-far(b))[0],set=over[who?.name]||{},nn=next(n.s,n.y),a=Math.abs(h)/sc,back=nn&&Math.abs(nn.y-y)<.04*sc;
  let kind=up?(who?.how==='over'&&back?'over':a<=.5?'up':a<=1.35?'climb':'high'):a<=.38?'down':'drop',want=(kind==='over'?.27:kind==='up'?.3:kind==='climb'?.42:kind==='high'?.4:.17)*sc;
  let normal=faceYaw(O.climb,edge,dir),face=dir;if(normal!==null){let d=wrap(normal-dir),lim=up&&light(kind)?25:12;if(!up)lim=25;if(Math.abs(d)>lim)face=dir+Math.sign(d)*(Math.abs(d)-lim)}
  return {n,kind,want,who,set:up?set:{...set,lead:undefined}/* chân lên trước chỉ tính lúc đi lên */,h,up,dir,face,len:nn?nn.s-n.s:total-n.s+.3,rise:nn&&nn.y>n.y+.04*sc?nn.s-n.s:Infinity,after:kind==='over'?nn.s:n.s,y2:kind==='over'?y:n.y}};
 // 1) kế hoạch: danh sách đoạn đi và động tác vượt, chưa ghi gì vào cảnh.
 // mode = lúc này đang: stand (đứng hai chân) · stride (giữa sải) · foot (chân trước đang đứng đúng chỗ để vượt vật kế tiếp luôn). sf = chân trước đang ở đâu trên đường.
 let steps=[],pos=at(0),yaw=l0.yaw,y=ground(pos[0],pos[1]),s=0,sf=0,mode='stand',prev=null,cur=look(0,y);
 const walkTo=(to,face,open)=>{let pts=simplifyStroke(L.filter((_,i)=>S[i]>s+.05&&S[i]<to-.03).concat([at(to)]),.012,40);if(!pts.length)pts=[at(to)];steps.push({walk:pts.map(q=>q.map(v=>+v.toFixed(3))),y,open:{start:mode==='stride',end:!!open,lead:open?.lead},...(face===undefined?{}:{face})});pos=at(to);yaw=face??dirAt(to-.03);s=to};
 for(let guard=0;guard<80;guard++){
  if(!cur){if(mode==='stride'||total-s>.1)walkTo(total);break}
  let {n,kind,want,who,set,face}=cur,goal=n.s-want,foot=pos,flow=false; // foot = chỗ (hai) chân đứng để vượt
  if(mode==='foot'){foot=prev.foot;flow=true;if(Math.abs(wrap(face-yaw))<=14)face=yaw}
  else if(mode==='stride'||goal-sf>=.75*sc){walkTo(goal,face,{lead:light(kind)?set.lead:undefined});foot=at(goal);flow=true}
  else if(goal-s>.5*sc){walkTo(goal,face);foot=pos}
  else if(goal-s>.2*sc){/* quãng ngắn: bước một bước tới sát mép */let b=at(goal),g0=[b[0]-pos[0],b[1]-pos[1]],to=Math.atan2(g0[0],g0[1])/R,d=Math.hypot(...g0);let q={kind:'over',o:{f:0,h:0,len:Math.max(0,d-.26*sc),k:0,lead:'L'},speed:1.15,rest:0,y,turn:Math.abs(wrap(to-yaw))<35?wrap(to-yaw):0,edge:pos};steps.push(q);yaw+=q.turn;q.face=yaw;pos=step(pos,yaw,Math.max(d,.26*sc));s=goal;foot=pos}
  else if(Math.abs(wrap(face-yaw))>30){steps.push({turn:wrap(face-yaw)});yaw=face}
  let hit=ray(foot,face,y)||{d:want,y:n.y},f=Math.max(.12*sc,Math.min(hit.d,(cur.up?.6:.55)*sc)),side=q=>{let r=ray(step(foot,face+90,q),face,y);return r?r.d:f},k=Math.max(-.5,Math.min(.5,(side(.16*sc)-side(-.16*sc))/(.32*sc))),edge=step(foot,face,f),inner=ray(step(edge,face,.03),face,n.y,2);
  let o={f,h:Math.abs(cur.h),len:Math.max(.04,inner?inner.d+.03:Math.min(cur.len,1.5)),k,lead:set.lead||'R',room:cur.rise},P=plan(kind,o,M,sc),land=n.s+(P.land-f),nxt=look(cur.after+.02,cur.y2),D=(nxt?nxt.n.s-nxt.want:total)-land,straight=Math.abs(wrap((nxt?nxt.face:dirAt(land+.3*sc))-face))<(nxt&&D<.9*sc?14:35),leave=null,to='stand',gait=1.05*sc*(name==='run'?1.5:1);
  // ra khỏi vật: còn chỗ thì bước luôn vào nhịp đi; vật kế tiếp sát ngay đó thì lấy chính bước này làm bước lấy đà
  if(set.rest||!straight);else if(light(kind)){let free=!(nxt&&light(nxt.kind)&&nxt.set.lead);if(nxt&&kind!=='over'&&light(nxt.kind)&&nxt.kind!=='over'&&free&&D>=-.16*sc&&D<=.28*sc){leave={cut:true};to='foot'}else if(nxt&&D>.28*sc&&D<=.85*sc&&free){leave={go:Math.max(.36*sc,D),v:gait};to='foot'}else if(D>.85*sc){leave={go:D<1.2*sc?D/2:stepLen,v:gait};to='stride'}}
  else if(D>=.5*sc){leave={cut:true};to='stride'}
  if(leave)P=plan(kind,o,M,sc,leave);
  steps.push({kind,o,name:who?.name,speed:set.speed||1,rest:cur.up&&kind!=='over'?set.rest||0:0,turn:wrap(face-yaw),face,edge,y,flow,leave,prev:mode==='foot'&&prev.cut?prev.edge:null});
  let tip=leave?.go?P.land+leave.go:leave&&light(kind)?P.land:P.end[0];prev={foot:step(foot,face,tip),edge:{at:edge,h:-cur.h},cut:!!leave&&!leave.go&&light(kind)};yaw=face;pos=step(foot,face,P.end[0]);y=cur.y2;
  let near=n.s,best=1e9;for(let q=n.s-.3*sc;q<=Math.min(total,n.s+1.9*sc);q+=.01){let b=at(q),d=Math.hypot(b[0]-pos[0],b[1]-pos[1]);if(d<best){best=d;near=q}}s=to==='stand'?Math.max(near,n.s+.01):near;sf=to==='stand'?s:n.s+(tip-f);mode=to;cur=nxt}
 if(!steps.length)return null;
 // 2) ghi vào cảnh. Muốn vừa một khoảng giờ cho trước thì dựng thử một lần trên bản sao để biết tổng thời gian.
 const made=new Map(),scene=(q,t,yaw)=>{let l=evalPose(q,actor,t),w=fk(l),dt=1/q.fps,b=t>=dt?fk(evalPose(q,actor,t-dt)):w,mid=(w,i)=>(w.pos.L_hip[i]+w.pos.R_hip[i])/2;return {l,w,v:((mid(w,0)-mid(b,0))*Math.sin(yaw*R)+(mid(w,2)-mid(b,2))*Math.cos(yaw*R))/dt}};
 const write=(q,v,fit,times)=>{let t=t0,out=[];steps.forEach((st,i)=>{let from=t,last=i===steps.length-1,end=last&&fit!==undefined?fit:null,r;
   if(st.walk){let o={path:st.walk,gait:opts.gait,skip:opts.skip,_part:true,note:false,...(times&&opts.look?.length?{look:partLook(opts.look,t0,times.end,times.list[i])}:{}),...(end!==null?{fitUntil:end}:{speed:v})};if(st.face!==undefined)o.endYaw=st.face;else if(last&&Number.isFinite(opts.endYaw))o.endYaw=opts.endYaw;
    if(st.open.start||st.open.end)o._open={...st.open,floor:st.y,v0:st.open.start?Math.max(0,scene(q,t,evalLocal(q,actor,t).yaw).v)/v:0};r=applyMotion(q,actor,name,t,o)}
   else if(!st.kind){let l=evalLocal(q,actor,t),e=snap(q,t+(.3+.35*Math.abs(st.turn)/120)/v);for(let s of ['L','R'])setKey(q,actor,s+'_foot','contact',t,2);setKey(q,actor,'$root','yaw',t,+l.yaw.toFixed(3),'smooth');setKey(q,actor,'$root','yaw',e,+(l.yaw+st.turn).toFixed(3),'easeInOut');for(let s of ['L','R'])setKey(q,actor,s+'_foot','contact',e,0);r={end:e}}
   else{let sp=v*st.speed*(name==='run'?light(st.kind)?1.5:1.25:1),{l,w,v:pace}=scene(q,t,st.face),o={...st.o},start=null,fwd=(a)=>(a[0]-l.pos[0])*Math.sin(st.face*R)+(a[1]-l.pos[2])*Math.cos(st.face*R),left=(a)=>(a[0]-l.pos[0])*Math.cos(st.face*R)-(a[1]-l.pos[2])*Math.sin(st.face*R),turn=Math.abs(wrap(st.face-l.yaw))>.5?wrap(st.face-l.yaw):0;
    if(st.name)o.f=fwd(st.edge)-o.k*left(st.edge);if(st.flow){start=entry(l,w,M,st.y,Math.max(0,pace)/sp);if(st.prev)o.prev={edge:fwd(st.prev.at),h:st.prev.h}}
    let make=k=>{let key=JSON.stringify([st.kind,o,k,turn,st.leave,start],(_,x)=>typeof x==='number'?Math.round(x*1e4)/1e4:x),c=made.get(key);if(!c){c=obstacleClip(st.kind,o,{rest,sc,props,turn,tick:k/q.fps,rate:k,leave:st.leave&&{...st.leave,v:(st.leave.v||0)/st.speed},start});made.set(key,c)}return c},clip=make(sp);if(end!==null){sp=clip.duration/Math.max(.2,end-t);clip=make(sp)}
    r=applyClip(q,actor,t,clip,{speed:sp,direction:0});if(st.rest&&!last)r.end=snap(q,r.end+st.rest)}
   out.push([from,r.end]);t=r.end});return {end:t,list:out}};
 const trial=(v,times)=>{let q={...p,tracks:p.tracks.map(tr=>tr.actor===actor?{...tr,keys:tr.keys.slice()}:tr),notes:[]};return write(q,v,undefined,times)};
 let v=opts.speed||1,fit=opts.fitUntil!==undefined?snap(p,opts.fitUntil):opts.duration?snap(p,t0+opts.duration):undefined,first=fit!==undefined||opts.look?.length?trial(v):null;if(fit!==undefined){for(let i=0;i<3;i++){let k=(first.end-t0)/(fit-t0);if(Math.abs(k-1)<.004)break;v*=k;first=trial(v)}}
 let r=write(p,v,fit,first),dist=total;
 if(opts.note!==false){let n=addNote(p,{t:t0,until:r.end,actor,text:opts.note||`${actor}: ${MOTIONS[name].label} theo lối vẽ ${dist.toFixed(1)}m`,motion:name});n.gait={distance:+dist.toFixed(4),path,over,...overMark(O),...(opts.look?.length?{look:checkLook(p,opts.look)}:{}),...(opts.skip?.length?{skip:[...opts.skip]}:{}),...(Math.abs(v-1)>1e-9?{speed:v}:{}),set:resolveGait(name,opts.gait)}}
 if(r.end>p.duration)p.duration=Math.ceil(r.end);return {start:t0,end:r.end,speed:v,steps:steps.map((s,i)=>({kind:s.kind||(s.walk?'walk':'turn'),name:s.name,from:r.list[i][0],to:r.list[i][1]}))}}
// Hướng nhìn đặt theo tỷ lệ cả đoạn: tính lại theo tỷ lệ của từng khúc đi.
function partLook(look,t0,end,[a,b]){let T=look.map(k=>({...k,t:t0+k.u*(end-t0)})),out=[];for(let k of T){let {t,...x}=k;if(t<=a)out=[{...x,u:0}];else if(t<b)out.push({...x,u:(t-a)/(b-a)})}return out}
// RC21.135 · Chỉnh lại dáng của một đoạn đi / chạy đã có. note = ghi chú của đoạn đó (note.gait nhớ quãng đường, hướng, thông số dáng).
// Giờ bắt đầu, giờ kết thúc, điểm đến đều giữ nguyên nên những gì đứng sau không bị dời.
export const gaitNoteAt=(p,actor,t)=>(p.notes||[]).filter(n=>n.gait&&n.actor===actor&&MOTIONS[n.motion]&&n.until>n.t&&t>=n.t-1e-6&&t<=n.until+1e-6).sort((a,b)=>b.t-a.t)[0]||null;
export function checkLook(p,look){if(!Array.isArray(look)||look.length>60)throw Error('look phải là danh sách điểm nhìn');return look.map(k=>{if(!Number.isFinite(k?.u))throw Error('look: mỗi điểm cần u (0–1)');let u=+Math.max(0,Math.min(1,k.u)).toFixed(5);if(k.ahead)return {u,ahead:true};if(k.actor){if(!p.characters.some(c=>c.id===k.actor))throw Error('look: không có nhân vật '+k.actor);return {u,actor:k.actor}}if(!Array.isArray(k.to)||k.to.length!==3||!k.to.every(Number.isFinite))throw Error('look: cần to [x, y, z], actor hoặc ahead');return {u,to:k.to.map(v=>+v.toFixed(3))}}).sort((a,b)=>a.u-b.u)}
/** change = {path?, look?, seconds?, hand?}. Đổi lối đi mà sau đoạn này nhân vật chưa có key nào thì giữ tốc độ, giờ kết thúc dài ngắn theo quãng đường; còn lại giờ đầu và giờ cuối đứng yên.
 *  Phần sửa tay trong đoạn được cộng lại sau khi dựng. hand: null = bỏ phần sửa tay; hoặc kết quả gaitHand() tính sẵn (kéo thanh liên tục thì khỏi tính lại mỗi lần). */
export function retuneGait(p,note,set,change={}){let hand=change.hand||gaitHand(p,note);if(change.hand===null)hand={...hand,layer:null,keep:[]};let r=buildGait(p,note,set,change,hand.own);if(hand.layer||hand.keep.length)layHand(p,note,hand);if(hand.layer)note.gait.hand=hand.layer;else delete note.gait.hand;return r}
const joinedAt=(p,note,f)=>(p.notes||[]).some(m=>m.actor===note.actor&&m.motion&&m.until>m.t&&frameOf(p,m.t)===f);
const trackKey=tr=>tr.joint+'|'+tr.axis,isStep=tr=>['contact','preset','attach'].includes(tr.axis);
// Bỏ key trong (f0, f1] của các track của đoạn; track nào chỉ có key trong đoạn thì giữ giá trị đang có ở mốc đầu.
function cutGait(p,note,own){let f0=frameOf(p,note.t),f1=frameOf(p,note.until);for(let tr of p.tracks){if(tr.actor!==note.actor||!(own?own.has(trackKey(tr)):GAIT_TRACKS.test(tr.joint)))continue;let had=tr.keys.some(k=>frameOf(p,k[0])<=f0),v=had||!tr.keys.length||isStep(tr)?null:sample(tr.keys,note.t);tr.keys=tr.keys.filter(k=>{let f=frameOf(p,k[0]);return f<=f0||f>f1});if(v!==null)tr.keys.unshift([note.t,v,'smooth'])}p.tracks=p.tracks.filter(tr=>tr.keys.length)/* track rỗng bị đọc thành 0: nhân vật nhảy về gốc toạ độ */}
// own = các track do chính đoạn này sinh ra. Track khác trong đoạn (vd tay cầm kiếm để riêng) không bị xoá, đổi độ dài thì co giãn theo.
function buildGait(p,note,set,change,own){let g=note?.gait;if(!g||!['walk','run'].includes(note.motion))throw Error('Đoạn này không có thông số dáng đi để chỉnh');let gait=resolveGait(note.motion,set),path=change.path||g.path,look=change.look===undefined?g.look:change.look;
 let f0=frameOf(p,note.t),f1=frameOf(p,note.until),mine=tr=>tr.actor===note.actor&&GAIT_TRACKS.test(tr.joint),busy=p.tracks.some(tr=>mine(tr)&&tr.keys.some(k=>frameOf(p,k[0])>f1)),free=(!!change.path||!!change.over)&&!busy;
 let until=change.seconds?snap(p,note.t+Math.max(.3,change.seconds)):note.until,lead=g.path?0:Math.abs(g.direction||0)>1?.35:0;if(!(until-note.t-lead>.1))throw Error('Đoạn này quá ngắn để chỉnh dáng');
 let over=change.over===undefined?g.over:change.over;let base={distance:g.distance,direction:g.direction,skip:g.skip,look,gait,speed:g.speed,note:false,...(path?{path}:{}),...(over?{over}:{}),...(change.asBuilt&&g.solids?{_solids:g.solids}:{}),...(free?{}:{fitUntil:until})},endYaw=path&&busy?g.endYaw??+evalLocal(p,note.actor,note.until).yaw.toFixed(3):undefined;if(endYaw!==undefined)base.endYaw=endYaw;
 // thử trên bản sao trước: lối đi không hợp lệ thì cảnh giữ nguyên
 if(change.path||change.look||change.seconds||change.over){let q={...p,tracks:p.tracks.map(tr=>tr.actor===note.actor?{...tr,keys:tr.keys.slice()}:tr)};let r=applyMotion(q,note.actor,note.motion,note.t,base);if(r.end<=note.t)throw Error('Lối đi không hợp lệ')}
 // mốc cuối có động tác khác nối vào: dựng xong phải trả lại mốc đầu của động tác đó
 let joined=joinedAt(p,note,f1),ends=busy?p.tracks.filter(tr=>tr.actor===note.actor).map(tr=>[tr,tr.keys.find(k=>frameOf(p,k[0])===f1)]).filter(x=>x[1]&&(joined||!isStep(x[0]))):[];
 cutGait(p,note,own);
 // cất tạm key phía sau đoạn: không thì tư thế lúc bắt đầu bước bị kéo về phía động tác đứng sau
 let later=[],isMine=tr=>tr.actor===note.actor&&(own?own.has(trackKey(tr)):GAIT_TRACKS.test(tr.joint)),upTo=k=>frameOf(p,k[0])<=f1;p.tracks=p.tracks.filter(tr=>{if(!isMine(tr)||!tr.keys.some(k=>!upTo(k))||!isStep(tr)&&!tr.keys.some(upTo))return true;later.push([tr,tr.keys.filter(k=>!upTo(k))]);tr.keys=tr.keys.filter(upTo);return tr.keys.length>0});
 let r;try{r=applyMotion(p,note.actor,note.motion,note.t,base)}finally{let end=r?frameOf(p,r.end):f1;for(let [old,L] of later){let tr=findTrack(p,note.actor,old.joint,old.axis);if(!tr)p.tracks.push(tr=old);tr.keys=[...tr.keys,...L.filter(k=>frameOf(p,k[0])>end)]}p.tracks=p.tracks.filter(tr=>tr.keys.length)}
 let dist=path?pathMeters(p,note.actor,note.t,path,note.motion):g.distance,fe=frameOf(p,r.end);
 if(fe===f1)for(let [old,k] of ends){let tr=findTrack(p,note.actor,old.joint,old.axis);if(!tr)continue;let i=tr.keys.findIndex(x=>frameOf(p,x[0])===f1);if(isStep(tr)){if(i<0)tr.keys.push(k.slice());else tr.keys[i]=k.slice()}else if(i<0){let past=tr.keys.filter(x=>frameOf(p,x[0])<f1).at(-1);if(past)tr.keys.push([k[0],past[1],'smooth'])}else continue;tr.keys.sort((a,b)=>a[0]-b[0])}
 if(own&&fe!==f1)for(let tr of p.tracks)if(mine(tr)&&!own.has(trackKey(tr))&&tr.keys.some(k=>{let f=frameOf(p,k[0]);return f>f0&&f<=f1})&&!tr.keys.some(k=>frameOf(p,k[0])===fe&&fe>f1)){let seen=new Map();for(let k of tr.keys){let f=frameOf(p,k[0]),x=k.slice();if(f>f0&&f<=f1){f=Math.max(f0+1,Math.round(f0+(f-f0)*(fe-f0)/(f1-f0)));x[0]=f/p.fps}seen.set(f,x)}tr.keys=[...seen.values()].sort((x,y)=>x[0]-y[0])}
 note.until=r.end;note.gait={...g,distance:dist,set:gait};if(path){note.gait.path=checkPath(path);delete note.gait.direction}if(over){note.gait.over=checkOver(over);let o=obstaclePath(p,note.actor,note.motion,note.t,note.gait.path||g.path,note.gait.over),L=o.line;Object.assign(note.gait,overMark(o));let d=0;for(let i=1;i<L.length;i++)d+=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);note.gait.distance=+d.toFixed(4)}if(endYaw===undefined)delete note.gait.endYaw;else note.gait.endYaw=endYaw;if(look?.length)note.gait.look=checkLook(p,look);else delete note.gait.look;
 if(change.seconds||free){let v=r.speed;if(v&&Math.abs(v-1)>1e-9)note.gait.speed=v;else if(change.seconds)delete note.gait.speed}
 if(path&&/ theo lối vẽ [\d.]+m/.test(note.text||''))note.text=note.text.replace(/ theo lối vẽ [\d.]+m/,` theo lối vẽ ${dist.toFixed(1)}m`);return r}
// RC21.142 · Phần sửa tay trong một đoạn đi / chạy (kéo đường chuyển động, IK, xoay khớp, thêm hay bỏ key) = chênh lệch giữa cảnh đang có và bản dựng từ thông số,
// ghi theo tỷ lệ thời gian của đoạn: layer = {'khớp|trục': [[u 0–1, độ hoặc mét], …]}. Riêng chỗ đứng của thân ghi theo hướng đang đi (side, fwd) để nắn lối đi vẫn đúng.
const handTol=id=>id.startsWith('$root|')&&id!=='$root|yaw'?.001:.12,lerpAt=(L,u)=>{if(!L.length)return 0;let a=[0,0];for(let k of L){if(k[0]>=u-1e-9)return k[0]-a[0]<1e-9?k[1]:a[1]+(k[1]-a[1])*Math.max(0,Math.min(1,(u-a[0])/(k[0]-a[0])));a=k}return a[1]};
function handDiff(p,q,note,own){let f0=frameOf(p,note.t),f1=frameOf(p,note.until),span=f1-f0,mapOf=x=>new Map(x.tracks.filter(tr=>tr.actor===note.actor).map(tr=>[trackKey(tr),tr.keys])),P=mapOf(p),Q=mapOf(q),c=p.characters.find(c=>c.id===note.actor);
 let def=id=>id==='$root|yaw'?c.yaw||0:id.startsWith('$root|')?c.position['xyz'.indexOf(id.at(-1))]:0,at=(M,id,t)=>M.get(id)?.length?sample(M.get(id),t):def(id),frames=ids=>{let S=new Set();for(let id of ids)for(let M of [P,Q])for(let k of M.get(id)||[]){let f=frameOf(p,k[0]);if(f>f0&&f<=f1)S.add(f)}return [...S].sort((a,b)=>a-b)};
 let layer={},put=(id,F,fn)=>{let tol=handTol(id),L=F.map(f=>[+((f-f0)/span).toFixed(6),+fn(f/p.fps).toFixed(tol<.01?5:4)]);if(!L.some(k=>Math.abs(k[1])>tol))return;layer[id]=L.filter((k,i)=>i===L.length-1||k[1]||L[i-1]?.[1]||L[i+1]?.[1])};
 for(let id of own){let ax=id.split('|')[1];if(['contact','preset','attach'].includes(ax)||id==='$root|x'||id==='$root|z')continue;put(id,frames([id]),t=>at(P,id,t)-at(Q,id,t))}
 let F=frames(['$root|x','$root|z']),off=t=>{let y=at(Q,'$root|yaw',t)*R,dx=at(P,'$root|x',t)-at(Q,'$root|x',t),dz=at(P,'$root|z',t)-at(Q,'$root|z',t);return [dx*Math.cos(y)-dz*Math.sin(y),dx*Math.sin(y)+dz*Math.cos(y)]};put('$root|side',F,t=>off(t)[0]);put('$root|fwd',F,t=>off(t)[1]);
 // khoá chân, dáng bàn tay sửa tay: chỉ giữ được khi nhịp bước không đổi
 let keep=[],top=joinedAt(p,note,f1)?f1-1:f1,plain=keys=>{/* key lặp lại trạng thái cũ không tính: lưu dự án tự lược bớt chúng */let was=null,out=[];for(let k of keys||[]){let f=frameOf(p,k[0]);if(f>top)break;if(f>f0&&k[1]!==was&&!(was===null&&!k[1]))out.push([f-f0,k[1]]);was=k[1]}return JSON.stringify(out)};for(let id of own)if(/\|(contact|preset)$/.test(id)&&plain(P.get(id))!==plain(Q.get(id)))keep.push({id,was:plain(Q.get(id)),keys:(P.get(id)||[]).filter(k=>{let f=frameOf(p,k[0]);return f>f0&&f<=top}).map(k=>[frameOf(p,k[0])-f0,...k.slice(1)])});
 return {layer:Object.keys(layer).length?layer:null,keep}}
/** Phần sửa tay đang có trong đoạn: {layer, keep, own}. layer null và keep rỗng = đoạn còn nguyên như lúc tạo. */
export function gaitHand(p,note){let twin=()=>({...p,tracks:p.tracks.map(tr=>tr.actor===note.actor?{...tr,keys:tr.keys.slice()}:tr)}),q=twin(),m=clone(note),f0=frameOf(p,note.t),f1=frameOf(p,note.until),top=joinedAt(p,note,f1)?f1-1:f1;buildGait(q,m,note.gait?.set||{},{asBuilt:true});
 let own=new Set(q.tracks.filter(tr=>tr.actor===note.actor&&tr.keys.some(k=>{let f=frameOf(p,k[0]);return f>f0&&f<=top})&&GAIT_TRACKS.test(tr.joint)).map(trackKey)),d=handDiff(p,q,note,own);
 if(d.layer&&note.gait.hand){/* phần sửa tay đã nhớ vẫn đúng: dùng lại bản gốc, chỉnh nhiều lần không bị mòn dần */layHand(q,m,{layer:note.gait.hand,keep:[]});if(!handDiff(p,q,note,own).layer)d.layer=clone(note.gait.hand)}return {...d,own}}
function layHand(p,note,{layer,keep}){let id0=note.actor,f0=frameOf(p,note.t),span=frameOf(p,note.until)-f0,U=f=>(f-f0)/span,yaw=findTrack(p,id0,'$root','yaw')?.keys.slice(),spec=p.characters.find(c=>c.id===id0),face=t=>(yaw?.length?sample(yaw,t):spec.yaw||0)*R;
 let add=(joint,axis,lists,D)=>{let id=joint+'|'+axis,tr=findTrack(p,id0,joint,axis),lim=joint==='$root'?null:jointLimit(joint,axis),tol=handTol(id)*5;if(!tr){let v=joint!=='$root'?0:axis==='yaw'?spec.yaw||0:spec.position['xyz'.indexOf(axis)];tr={actor:id0,joint,axis,keys:[[note.t,v,'smooth']]};p.tracks.push(tr)}
  let old=tr.keys.slice(),F=old.map(k=>frameOf(p,k[0])).filter(f=>f>f0&&f<=f0+span),val=f=>{let b=sample(old,f/p.fps),v=b+D(U(f),f/p.fps);if(lim)v=Math.max(Math.min(lim[0],b),Math.min(Math.max(lim[1],b),v));return +v.toFixed(4)},S=new Set(F),want=[...new Set(lists.flatMap(L=>L.map(k=>f0+Math.round(k[0]*span))))].filter(f=>f>f0&&f<=f0+span&&!S.has(f)).sort((a,b)=>a-b),extra=[];
  // chỗ sửa tay rơi vào giữa hai key của dáng mới: thêm key ở đó, trừ khi đường nối hai bên đã đi đúng qua
  for(let f of want){let all=[f0,...F,...extra].sort((a,b)=>a-b),a=all.filter(x=>x<f).at(-1),b=all.find(x=>x>f),d=x=>D(U(x),x/p.fps),mid=b===undefined?d(a):d(a)+(d(b)-d(a))*(f-a)/(b-a);if(Math.abs(d(f)-mid)>tol)extra.push(f)}
  let ease=f=>{let k=old.find(k=>frameOf(p,k[0])>f)||old.at(-1);return k?.[2]&&k[2]!=='hold'?k[2]:'flow'};tr.keys=[...old.map(k=>{let f=frameOf(p,k[0]);return f>f0&&f<=f0+span?[k[0],val(f),k[2]||'smooth']:k}),...extra.map(f=>[f/p.fps,val(f),ease(f)])].sort((a,b)=>a[0]-b[0])};
 for(let id in layer||{}){let [j,ax]=id.split('|');if(ax==='side'||ax==='fwd')continue;add(j,ax,[layer[id]],u=>lerpAt(layer[id],u))}
 let S=layer?.['$root|side']||[],W=layer?.['$root|fwd']||[];if(S.length||W.length){add('$root','x',[S,W],(u,t)=>lerpAt(S,u)*Math.cos(face(t))+lerpAt(W,u)*Math.sin(face(t)));add('$root','z',[S,W],(u,t)=>-lerpAt(S,u)*Math.sin(face(t))+lerpAt(W,u)*Math.cos(face(t)))}
 for(let k of keep||[]){let [j,ax]=k.id.split('|'),tr=findTrack(p,id0,j,ax),inn=x=>{let f=frameOf(p,x[0]);return f>f0&&f<=(joinedAt(p,note,f0+span)?f0+span-1:f0+span)};if(!tr)continue;{let was=null,out=[];for(let x of tr.keys){if(inn(x)&&x[1]!==was&&!(was===null&&!x[1]))out.push([frameOf(p,x[0])-f0,x[1]]);if(frameOf(p,x[0])<=f0+span)was=x[1]}if(JSON.stringify(out)!==k.was)continue}tr.keys=[...tr.keys.filter(x=>!inn(x)),...k.keys.map(x=>[(f0+x[0])/p.fps,...x.slice(1)])].sort((a,b)=>a[0]-b[0])}}
const GAIT_TRACKS=/^(\$root|hips|spine|chest|neck|head|[LR]_(clavicle|shoulder|elbow|forearm|wrist|hip|knee|ankle|foot|hand|toe\d_0))$/;
const pathMeters=(p,actor,t,path,name)=>{let l=evalLocal(p,actor,t),k=100/(l.bodyScale||1);return +(buildPath([[0,0],...path.map(([x,z])=>[(x-l.pos[0])*k,(z-l.pos[2])*k])],{radius:name==='run'?95:38,ds:2}).length/k).toFixed(4)};
/** Đường cong thật nhân vật sẽ đi (điểm [x, z] theo mét), để vẽ lên màn hình. */
export function pathLine(p,note){let g=note.gait;if(g.over){let o=obstaclePath(p,note.actor,note.motion,note.t,g.path,g.over),y=level(o.climb,o.floor),L=o.line,step=Math.max(1,Math.floor(L.length/220));return L.filter((_,i)=>i%step===0||i===L.length-1).map(q=>[q[0],q[1],y(q[0],q[1])])}let l=evalLocal(p,note.actor,note.t),k=100/(l.bodyScale||1),b=buildPath([[0,0],...g.path.map(([x,z])=>[(x-l.pos[0])*k,(z-l.pos[2])*k])],{radius:note.motion==='run'?95:38,ds:2}),n=Math.max(8,Math.min(160,Math.ceil(b.length/8)));return Array.from({length:n+1},(_,i)=>{let q=b.at(b.length*i/n);return [l.pos[0]+q.x/k,l.pos[2]+q.z/k]})}
// Đoạn đó có phần sửa key bằng tay không.
export function gaitEdited(p,note){try{let h=gaitHand(p,note);return !!h.layer||h.keep.length>0}catch{return true}}
export function applyClip(p,actor,t0,clip,{speed=1,direction=0,face=false}={}){t0=snap(p,Math.max(0,t0));let st=evalLocal(p,actor,t0);if(!st)throw Error('Không có nhân vật: '+actor);{let bad=clipErrors(clip);if(bad.length)throw Error('Đòn không hợp lệ, chưa áp dụng: '+bad.slice(0,3).join('; '))}let who=p.characters.find(c=>c.id===actor);
 // RC21.18 · Giá trị đầu đoạn: khớp lấy từ tư thế đang thấy; phụ kiện (xoay x/y/z, dịch px..pz, tỷ lệ sx..sz) lấy từ track của chính nó.
 let now=(j,ax)=>{if(j.startsWith('acc:')){let tr=findTrack(p,actor,j,ax);return tr?.keys?.length?sample(tr.keys,t0):restOf(p,actor,j,ax)}return (st.rot[j]||[0,0,0])['xyz'.indexOf(ax)]??0};let T=dt=>snap(p,t0+dt/speed),end=T(clip.duration),ch=clip.channels,dirYaw=st.yaw+direction;
 let writes=new Map(),W=(joint,axis,keys,anchor)=>writes.set(joint+'|'+axis,{joint,axis,keys,anchor});
 for(let k in ch){let [j,ax]=splitChannel(k);if(j==='$root'||!ch[k].length)continue;if(j.startsWith('acc:')&&!charHasAccJoint(who,j))continue;/* phụ kiện nhân vật này không đeo */if(ax==='preset'){let side=j[0],cur=presetAt(p,actor,side,t0);if(p.tracks.some(tr=>tr.actor===actor&&fingerJoints(side).includes(tr.joint))){let names=ch[k];for(let fj of fingerJoints(side))for(let a of 'xyz')W(fj,a,names.map(n=>[n[0],presetAngles(n[1],side)[fj][a],n[2]||'smooth']),(st.rot[fj]||[0,0,0])['xyz'.indexOf(a)])}else{let first=ch[k].filter(x=>frameOf(p,T(x[0]))<=frameOf(p,t0)).at(-1);W(j,'preset',ch[k],first?first[1]:(cur||'open'))}continue}
  if(ax==='contact'){let first=ch[k].filter(x=>frameOf(p,T(x[0]))<=frameOf(p,t0)).at(-1);W(j,'contact',ch[k],first?first[1]:contactValueAt(p,actor,j[0],t0));continue}W(j,ax,ch[k],now(j,ax))}
 // root: facing-frame → world
 let rk=n=>ch['$root.'+n]||[],times=[...new Set([...rk('fwd'),...rk('side')].map(k=>k[0]))].sort((a,b)=>a-b),fs=Math.sin(dirYaw*R),fc=Math.cos(dirYaw*R);
 if(times.length){let fk_=rk('fwd'),sk=rk('side'),ease=t=>(fk_.find(k=>k[0]===t)||sk.find(k=>k[0]===t))?.[2]||'smooth';let f=t=>fk_.length?sample(fk_,t):0,s=t=>sk.length?sample(sk,t):0;
  W('$root','x',times.map(t=>[t,+(st.pos[0]+fs*f(t)+fc*s(t)).toFixed(4),ease(t)]),st.pos[0]);W('$root','z',times.map(t=>[t,+(st.pos[2]+fc*f(t)-fs*s(t)).toFixed(4),ease(t)]),st.pos[2])}
 if(rk('up').length)W('$root','y',rk('up').map(k=>[k[0],+(st.pos[1]+k[1]).toFixed(4),k[2]||'smooth']),st.pos[1]);
 let turn=rk('turn').map(k=>[k[0],st.yaw+direction*(face?1:0)+k[1],k[2]||'smooth']);if(face&&direction){if(!turn.length)turn=[[Math.min(.25,clip.duration),st.yaw+direction,'easeInOut']];else turn.unshift([Math.min(.25,turn[0][0]/2),st.yaw+direction,'easeInOut'])}
 if(turn.length)W('$root','yaw',turn,st.yaw);
 for(let {joint,axis,keys,anchor} of writes.values()){let tr=findTrack(p,actor,joint,axis);if(!tr){tr={actor,joint,axis,keys:[]};p.tracks.push(tr)}
  let f0=frameOf(p,t0),fe=frameOf(p,end);let had=tr.keys.some(k=>frameOf(p,k[0])===f0);tr.keys=tr.keys.filter(k=>{let f=frameOf(p,k[0]);return f<=f0||f>fe});
  if(!had)tr.keys.push(axis==='contact'?[t0,anchor]:[t0,anchor,'smooth']);
  else if(axis==='contact'&&keys.some(k=>frameOf(p,T(k[0]))<=f0)){let i=tr.keys.findIndex(k=>frameOf(p,k[0])===f0);tr.keys[i]=[tr.keys[i][0],anchor]}/* RC21.142 · nối ngay sau động tác khác: khoá / nhả chân theo động tác bắt đầu ở mốc này. Trước đây chân không được khoá nên trượt */
  for(let k of keys){let t=T(k[0]);if(frameOf(p,t)<=f0)continue;tr.keys=tr.keys.filter(x=>frameOf(p,x[0])!==frameOf(p,t));tr.keys.push(axis==='contact'?[t,k[1]]:[t,k[1],k[2]||'smooth'])}
  tr.keys.sort((a,b)=>a[0]-b[0])}
 if(end>p.duration)p.duration=Math.ceil(end);return {start:t0,end,speed}}
// Save a timeline range of one actor as a reusable clip (stored in project.library.motions → shared with AI).
// RC21.18 · Key của một track trong (t1, t2], kèm đoạn nội suy bị cắt ngang: khi hai key điều khiển nằm ngoài vùng chọn
// (ví dụ đầu quay từ giây 0 tới giây 4, lưu vùng 1–2 s) thì lấy mẫu từng frame (linear) để clip giữ đúng chuyển động.
export function clipRangeKeys(keys,t1,t2,dt){let out=[],eps=1e-9,at=m=>t1+m*dt;if(!keys?.length)return out;
 for(let n=0;n<keys.length;n++){let k=keys[n],a=keys[n-1],to=k[0];if(to<=t1+eps)continue;if(a&&a[0]>=t2-eps)break;
  if(!a){if(to<=t2+eps)out.push([to,k[1],k[2]||'smooth']);continue}
  let cutStart=a[0]<t1-eps,cutEnd=to>t2+eps,flowCut=flowBias(k[2])!==null&&(keyPin(a)||keyPin(k)/* RC21.136 · clip không mang vận tốc ghim */||keys[n-2]?.[0]<t1-eps||keys[n+1]?.[0]>t2+eps)/* RC21.128 · 'flow' cần key kề nằm ngoài vùng */;if(!cutStart&&!cutEnd&&!flowCut){out.push([to,k[1],k[2]||'smooth']);continue}
  let lo=Math.max(a[0],t1),hi=Math.min(to,t2);if(a[1]!==k[1])for(let m=Math.max(1,Math.ceil((lo-t1)/dt-1e-6));at(m)<hi-eps;m++)out.push([at(m),sample(keys,at(m)),'linear']);
  out.push(cutEnd?[t2,sample(keys,t2),'linear']:[to,k[1],'linear'])}
 return out}
export function extractClip(p,actor,t1,t2,{name,label}={}){let st=evalLocal(p,actor,t1);if(!st)throw Error('Không có nhân vật: '+actor);let ch={},yaw=st.yaw*R,fs=Math.sin(yaw),fc=Math.cos(yaw),inR=k=>k[0]>t1+1e-9&&k[0]<=t2+1e-9,dt=1/(p.fps||30);
 for(let tr of p.tracks){if(tr.actor!==actor)continue;let keys=['contact','preset'].includes(tr.axis)?tr.keys.filter(inR):clipRangeKeys(tr.keys,t1,t2,dt);if(!keys.length)continue;let rel=k=>+(k[0]-t1).toFixed(4);
  if(tr.joint==='$root'){if(tr.axis==='yaw')ch['$root.turn']=keys.map(k=>[rel(k),+(k[1]-st.yaw).toFixed(3),k[2]||'smooth']);else if(tr.axis==='y')ch['$root.up']=keys.map(k=>[rel(k),+(k[1]-st.pos[1]).toFixed(4),k[2]||'smooth']);continue}
  let [j,ax]=[tr.joint,tr.axis];ch[j+'.'+ax]=keys.map(k=>ax==='contact'?[rel(k),k[1]]:ax==='preset'?[rel(k),k[1],k[2]||'smooth']/* RC21.142 · dáng bàn tay là chữ ('fist'), trước đây bị đổi thành số hỏng nên đòn đã lưu không dùng lại được */:[rel(k),+(+k[1]).toFixed(4),k[2]||'smooth'])}
 let xs=findTrack(p,actor,'$root','x'),zs=findTrack(p,actor,'$root','z');if(xs||zs){let rk=[...clipRangeKeys(xs?.keys,t1,t2,dt),...clipRangeKeys(zs?.keys,t1,t2,dt)],times=[...new Set(rk.map(k=>+k[0].toFixed(6)))].sort((a,b)=>a-b),ease=t=>rk.find(k=>Math.abs(k[0]-t)<1e-6)?.[2]||'smooth';
  if(times.length){ch['$root.fwd']=[];ch['$root.side']=[];for(let t of times){let l=evalLocal(p,actor,t),dx=l.pos[0]-st.pos[0],dz=l.pos[2]-st.pos[2];ch['$root.fwd'].push([+(t-t1).toFixed(4),+(fs*dx+fc*dz).toFixed(4),ease(t)]);ch['$root.side'].push([+(t-t1).toFixed(4),+(fc*dx-fs*dz).toFixed(4),ease(t)])}}}
 let clip={label:label||name,duration:+(t2-t1).toFixed(4),channels:ch};if(name){p.library=p.library||{};p.library.motions=p.library.motions||{};p.library.motions[name]=clip}return clip}

// ---------------------------------------------------------------- timeline range ops (whole scene: all tracks + camera)
// layer: 'motion' = nhân vật + vật thể, 'camera' = cameraKeys, bỏ trống = cả hai.
function eachKeyList(p,fn,layer){if(layer!=='camera')for(let tr of p.tracks)tr.keys=fn(tr.keys,tr);if(layer!=='motion'&&p.cameraKeys)p.cameraKeys=fn(p.cameraKeys,null)}
// Move (or copy) every key whose frame is in `frames` by deltaSeconds. Collisions at the destination are overwritten.
export function moveKeys(p,frames,delta,{copy=false,layer}={}){let F=new Set(frames),df=Math.round(delta*p.fps);if(!df)return 0;let n=0;
 // RC21.142 · động tác có sẵn (ghi chú có .motion) đi theo khi MỌI key của nó cùng dời; trước đây tên và thông số dáng đi ở lại mốc cũ
 const inside=layer==='camera'?[]:(p.notes||[]).filter(m=>{if(!m.motion||!m.actor||!(m.until>m.t))return false;let a=frameOf(p,m.t),b=frameOf(p,m.until),any=false;for(let tr of p.tracks)if(tr.actor===m.actor)for(let k of tr.keys){let f=frameOf(p,k[0]);if(f<a||f>b)continue;if(!F.has(f))return false;any=true}return any});
 // RC21.18 · Key đang được bảo vệ: không cho đè lên (giống Timeline chi tiết); dời key thì khoá đi theo key.
 const locks=layer!=='camera'?p.studio?.manualLocks:null,keyAt=(actor,f)=>p.tracks.some(t=>t.actor===actor&&t.keys.some(k=>frameOf(p,k[0])===f));
 if(locks?.length&&locks.some(l=>!(F.has(l.frame)&&!copy)&&keyAt(l.actor,l.frame)&&[...F].some(f=>Math.max(0,f+df)===l.frame&&keyAt(l.actor,f))))throw Error('Đích có key đang được bảo vệ · mở khoá trước');
 eachKeyList(p,keys=>{let sel=keys.filter(k=>F.has(frameOf(p,k[0])));if(!sel.length)return keys;n+=sel.length;let moved=sel.map(k=>{let c=k.slice();c[0]=Math.max(0,(frameOf(p,k[0])+df)/p.fps);return c}),dest=new Set(moved.map(k=>frameOf(p,k[0])));let rest=(copy?keys:keys.filter(k=>!F.has(frameOf(p,k[0])))).filter(k=>!dest.has(frameOf(p,k[0])));let out=[...rest,...moved].sort((a,b)=>a[0]-b[0]);return out.filter((k,i)=>i===out.length-1||frameOf(p,k[0])!==frameOf(p,out[i+1][0]))},layer);
 if(locks?.length&&!copy){let seen=new Set();p.studio={...p.studio,manualLocks:locks.map(l=>F.has(l.frame)?{...l,frame:Math.max(0,l.frame+df)}:l).filter(l=>{let id=l.actor+'|'+l.frame;return !seen.has(id)&&seen.add(id)})}}
 // RC21.129 · mép khối (keyframe lớn) đi theo key; Alt+kéo cả khối thì có thêm một khối mới
 if(Array.isArray(p.studio?.keyBlocks)){let list=p.studio.keyBlocks,add=[],go=t=>Math.max(0,(frameOf(p,t)+df)/p.fps);for(let b of list){if(layer&&(b.layer||'motion')!==layer)continue;let a=F.has(frameOf(p,b.from)),z=F.has(frameOf(p,b.to));
  if(copy){if(a&&z){let i=1;while([...list,...add].some(x=>x.id==='k'+i))i++;add.push({...b,id:'k'+i,from:go(b.from),to:go(b.to)})}continue}if(a)b.from=go(b.from);if(z)b.to=go(b.to);if(b.from>b.to)[b.from,b.to]=[b.to,b.from]}if(add.length)p.studio={...p.studio,keyBlocks:[...list,...add]}}
 if(layer!=='camera'&&!copy&&Array.isArray(p.studio?.locks)){const go=t=>F.has(frameOf(p,t))?Math.max(0,(frameOf(p,t)+df)/p.fps):t;for(let l of p.studio.locks){l.from=go(l.from);if(l.to!=null)l.to=Math.max(l.from,go(l.to));if(Array.isArray(l.rot)){for(let r of l.rot)r[0]=go(r[0]);l.rot.sort((a,b)=>a[0]-b[0])}}}/* RC21.132 · khoá đi theo key của nó */
 if(inside.length){for(let m of inside)if(copy)p.notes.push({...clone(m),t:Math.max(0,m.t+df/p.fps),until:Math.max(0,m.until+df/p.fps)});else{m.t=Math.max(0,(frameOf(p,m.t)+df)/p.fps);m.until=Math.max(0,(frameOf(p,m.until)+df)/p.fps)}p.notes.sort((a,b)=>a.t-b.t)}
 let mx=maxOf(sceneKeyTimes(p));if(mx>p.duration)p.duration=Math.ceil(mx);return n}
// RC21.18 · Sao chép vùng (C) chụp lại key ngay lúc sao chép; dán (V) lấy từ bản chụp.
// Trước đây V đọc lại key hiện tại của vùng nguồn, nên lần dán đầu đè lên vùng nguồn thì lần dán sau ra chuyển động khác.
const listId=tr=>tr?`${tr.actor}|${tr.joint}|${tr.axis}`:'camera';
export function captureKeys(p,frames,{layer}={}){let F=new Set(frames),lists=[];
 eachKeyList(p,(keys,tr)=>{let sel=keys.filter(k=>F.has(frameOf(p,k[0])));if(sel.length)lists.push({id:listId(tr),track:tr?{actor:tr.actor,joint:tr.joint,axis:tr.axis}:null,keys:sel.map(k=>k.slice())});return keys},layer);
 return {fps:p.fps,start:Math.min(...frames),frames:[...F].sort((a,b)=>a-b),lists}}
export function pasteKeys(p,clip,delta,{layer}={}){if(!clip?.lists?.length)return 0;let df=Math.round(delta*p.fps);if(!df)return 0;
 const shift=k=>Math.max(0,Math.round(k[0]*p.fps)+df),byId=new Map(clip.lists.map(l=>[l.id,l]));
 const locks=layer!=='camera'?p.studio?.manualLocks:null;
 if(locks?.length){let hit=locks.find(l=>clip.lists.some(c=>c.track?.actor===l.actor&&c.keys.some(k=>shift(k)===l.frame))&&p.tracks.some(t=>t.actor===l.actor&&t.keys.some(k=>frameOf(p,k[0])===l.frame)));if(hit)throw Error('Đích có key đang được bảo vệ · mở khoá trước')}
 // track chưa có trong cảnh (đã bị xoá sau khi sao chép) thì tạo lại
 if(layer!=='camera')for(let c of clip.lists)if(c.track&&!p.tracks.some(t=>listId(t)===c.id))p.tracks.push({...c.track,keys:[]});
 let n=0;eachKeyList(p,(keys,tr)=>{let c=byId.get(listId(tr));if(!c)return keys;let moved=c.keys.map(k=>{let x=k.slice();x[0]=shift(k)/p.fps;return x}),dest=new Set(moved.map(k=>frameOf(p,k[0])));n+=moved.length;return [...keys.filter(k=>!dest.has(frameOf(p,k[0]))),...moved].sort((a,b)=>a[0]-b[0])},layer);
 let mx=maxOf(sceneKeyTimes(p));if(mx>p.duration)p.duration=Math.ceil(mx);return n}
// Stretch keys in [t1,t2] by factor around t1; later keys ripple so the rest keeps its timing.
export function scaleRange(p,t1,t2,factor,{layer}={}){if(!(factor>0))throw Error('Hệ số phải > 0');if(t2<t1)[t1,t2]=[t2,t1];let f1=frameOf(p,t1),f2=frameOf(p,t2),shift=Math.round((f2-f1)*(factor-1));
 // RC21.18 · Chỉ key TRONG đoạn bị giãn/nén; key trước đoạn giữ nguyên, key sau đoạn chỉ dời đúng shift, không bị làm tròn về lưới frame
 // (trước đây key lệch lưới như 8.98s bị kéo thành 8.967s, và ở 24fps key cắt cảnh 0.98s trùng frame với 1s nên bị xoá luôn).
 const E=1e-9,r6=t=>Math.round(t*1e6)/1e6,end=t2+shift/p.fps,inSeg=t=>t>=t1-E&&t<=t2+E;
 const before=layer!=='camera'&&(p.studio?.ikKeys||p.studio?.manualLocks)?structuredClone(p):null;
 let move=t=>{if(t<t1-E)return t;if(t>t2+E)return r6(t+shift/p.fps);if(t<=t1+E)return t1;if(t>=t2-E)return r6(end);let u=t1+(t-t1)*(end-t1)/(t2-t1),f=t*p.fps;return Math.abs(f-Math.round(f))<1e-6?Math.round(u*p.fps)/p.fps:r6(u)};
 eachKeyList(p,keys=>{let out=keys.map(k=>{let c=k.slice();c[0]=move(k[0]);return c});return out.filter((k,i)=>i===out.length-1||!(inSeg(keys[i][0])&&inSeg(keys[i+1][0])&&frameOf(p,k[0])===frameOf(p,out[i+1][0])))},layer);
 if(layer!=='motion'&&p.cameraRig){const mapKeys=keys=>{let out=(keys||[]).map(k=>{let c=k.slice();c[0]=move(k[0]);return c});return out.filter((k,i)=>i===out.length-1||!(inSeg(keys[i][0])&&inSeg(keys[i+1][0])&&frameOf(p,k[0])===frameOf(p,out[i+1][0])))};for(let c of p.cameraRig.cams||[])if(c.id!==p.cameraRig.edit&&Array.isArray(c.keys))c.keys=mapKeys(c.keys);if(Array.isArray(p.cameraRig.cuts)){let orig=p.cameraRig.cuts,out=orig.map(c=>[move(c[0]),c[1]]);p.cameraRig.cuts=out.filter((c,i)=>i===out.length-1||!(inSeg(orig[i][0])&&inSeg(orig[i+1][0])&&frameOf(p,c[0])===frameOf(p,out[i+1][0])))}}
 // RC21.129 · khối (keyframe lớn) giãn / dời theo key của nó
 if(Array.isArray(p.studio?.keyBlocks))for(let b of p.studio.keyBlocks)if(!layer||(b.layer||'motion')===layer){b.from=move(b.from);b.to=move(b.to)}
 if(layer!=='camera'&&Array.isArray(p.studio?.locks))for(let l of p.studio.locks){l.from=move(l.from);if(l.to!=null)l.to=move(l.to);if(Array.isArray(l.rot))for(let r of l.rot)r[0]=move(r[0])}/* RC21.132 · khoá khớp */
 if(layer!=='camera'){for(let n of p.notes||[]){n.t=move(n.t);if(n.until!==undefined)n.until=move(n.until)}
  // RC21.18 · Ghim chân / tay, tiếp xúc dự kiến, key khoá và mục tiêu IK đã lưu cũng đi theo chuyển động (trước đây ở lại mốc cũ).
  for(let c of p.intendedContacts||[]){c.from=move(c.from);c.to=move(c.to)}
  for(let c of p.livePins||[]){c.from=move(c.from);c.to=Math.max(move(c.to),c.from+1/p.fps)}
  }
 let mx=maxOf([...sceneKeyTimes(p),...(layer!=='camera'?[...(p.livePins||[]).map(c=>c.to),...(p.intendedContacts||[]).map(c=>c.to)]:[])]);if(mx>p.duration)p.duration=Math.ceil(mx);
 // RC21.18 · mở rộng thời lượng TRƯỚC khi dời khoá / mục tiêu IK: trước đây giãn qua cuối cảnh thì khoá và mục tiêu bị kẹp lại ở mốc cuối cũ.
 if(before)remapStudioKeys(before,p,move,{blocks:false});
 return {shift:shift/p.fps}}
export function deleteFrames(p,frames,{layer}={}){let F=new Set(frames),n=0;if(layer!=='camera'&&p.studio?.manualLocks?.some(l=>F.has(l.frame)&&p.tracks.some(t=>t.actor===l.actor&&t.keys.some(k=>frameOf(p,k[0])===l.frame))))throw Error('Vùng có key đang được bảo vệ · mở khoá trước khi xoá');eachKeyList(p,keys=>{let out=keys.filter(k=>!F.has(frameOf(p,k[0])));n+=keys.length-out.length;return out},layer);if(layer!=='motion'&&p.cameraRig)for(let c of p.cameraRig.cams||[])if(c.id!==p.cameraRig.edit&&Array.isArray(c.keys)){let out=c.keys.filter(k=>!F.has(frameOf(p,k[0])));if(out.length||!c.keys.length){n+=c.keys.length-out.length;c.keys=out}}p.tracks=p.tracks.filter(t=>t.keys.length);
 // RC21.142 · động tác đã bị xoá hết key ở giữa thì bỏ luôn khối của nó
 if(layer!=='camera'&&n&&p.notes)p.notes=p.notes.filter(m=>{if(!m.motion||!m.actor||!(m.until>m.t))return true;let a=frameOf(p,m.t),b=frameOf(p,m.until),hit=false;for(let f of F)if(f>a&&f<b){hit=true;break}return !hit||p.tracks.some(t=>t.actor===m.actor&&t.keys.some(k=>{let f=frameOf(p,k[0]);return f>a&&f<b}))});
 return n}

// ---------------------------------------------------------------- notes & camera helpers
const PROP_COLORS=['#64748b','#82916e','#776b58','#8b6f5a','#5f7d8c','#7a6a8f'];
// Unique prop name ("Vật thể 5", or "Ghế gỗ 2" when duplicating)
export function uniqueObjectName(p,base){let used=new Set((p.objects||[]).map((o,i)=>objectName(o,i).toLowerCase()));if(!used.has(base.toLowerCase()))return base;let m=/^(.*?)(?:\s+(\d+))?$/.exec(base),root=m[1],n=m[2]?+m[2]+1:2;while(used.has(`${root} ${n}`.toLowerCase()))n++;return `${root} ${n}`}
// Thư viện đạo cụ dựng sẵn. Trục dài luôn là X, chuôi / báng ở đầu -X để "Đặt khít vào lòng bàn tay" cầm đúng chuôi.
// size là kích thước thật (m); vật vẫn là hộp bao khi tính toán, shape chỉ đổi hình hiển thị 3D.
export const PROP_SHAPES={
 greatsword:{label:'Đại kiếm',group:'Vũ khí',size:[1.4,.32,.09],color:'#526c89',desc:'đại kiếm fantasy bản rộng, chắn tay trang trí'},
 scissors:{label:'Kéo đóng',group:'Dụng cụ',size:[.23,.11,.025],color:'#497ca0',desc:'kéo hai vòng tay cầm, tư thế đóng'},
 scissors_open:{label:'Kéo mở',group:'Dụng cụ',size:[.23,.16,.025],color:'#497ca0',desc:'kéo hai vòng tay cầm, tư thế mở'},
 cleaver:{label:'Dao bếp bản rộng',group:'Dụng cụ',size:[.34,.11,.03],color:'#73523d',desc:'dao bếp bản rộng, cán gỗ'},
 wrench:{label:'Cờ lê',group:'Dụng cụ',size:[.25,.065,.018],color:'#8b9cac',desc:'cờ lê hai đầu, màu thép'},
 screwdriver:{label:'Tua vít',group:'Dụng cụ',size:[.22,.035,.035],color:'#dd8240',desc:'tua vít cán nhựa'},
 flashlight:{label:'Đèn pin',group:'Dụng cụ',size:[.22,.06,.06],color:'#445b74',desc:'đèn pin cầm tay'},
 shovel:{label:'Xẻng',group:'Dụng cụ',size:[1.05,.25,.08],color:'#71523d',desc:'xẻng cán gỗ, lưỡi thép'},

 sword:{label:'Kiếm',group:'Vũ khí',size:[1,.2,.04],color:'#c9d1d9',desc:'kiếm thẳng hai lưỡi, chuôi bọc da, chắn tay bằng đồng'},
 saber:{label:'Đao',group:'Vũ khí',size:[1.05,.12,.04],color:'#c9d1d9',desc:'đao một lưỡi bản rộng, lưỡi hơi cong'},
 katana:{label:'Kiếm Nhật',group:'Vũ khí',size:[1.02,.08,.08],color:'#c9d1d9',desc:'katana lưỡi cong, chuôi quấn dây, tsuba tròn'},
 dagger:{label:'Dao găm',group:'Vũ khí',size:[.32,.08,.03],color:'#c9d1d9',desc:'dao găm lưỡi nhọn hai cạnh'},
 knife:{label:'Dao',group:'Vũ khí',size:[.3,.05,.025],color:'#c9d1d9',desc:'dao một lưỡi, cán gỗ'},
 spear:{label:'Giáo',group:'Vũ khí',size:[2.15,.1,.06],color:'#8b5a2b',desc:'giáo cán gỗ dài, mũi thép hình lá'},
 staff:{label:'Gậy',group:'Vũ khí',size:[1.6,.04,.04],color:'#8b5a2b',desc:'gậy gỗ tròn'},
 axe:{label:'Rìu',group:'Vũ khí',size:[.7,.26,.04],color:'#8b5a2b',desc:'rìu cán gỗ, lưỡi thép'},
 hammer:{label:'Búa',group:'Vũ khí',size:[.5,.16,.08],color:'#8b5a2b',desc:'búa cán gỗ, đầu sắt'},
 pistol:{label:'Súng ngắn',group:'Vũ khí',size:[.2,.14,.035],color:'#2b2e33',desc:'súng ngắn bán tự động màu đen'},
 rifle:{label:'Súng trường',group:'Vũ khí',size:[1.05,.24,.06],color:'#2b2e33',desc:'súng trường báng gỗ, nòng thép, có ống ngắm'},
 shotgun:{label:'Súng săn',group:'Vũ khí',size:[1.1,.16,.05],color:'#2b2e33',desc:'súng săn hai nòng, báng gỗ'},
 bow:{label:'Cung',group:'Vũ khí',size:[1.3,.3,.04],color:'#8b5a2b',desc:'cung gỗ có dây'},
 shield:{label:'Khiên',group:'Vũ khí',size:[.6,.6,.08],color:'#7a4a2a',desc:'khiên tròn gỗ bọc viền sắt'},
 bat:{label:'Gậy bóng chày',group:'Vũ khí',size:[.85,.07,.07],color:'#c49a6c',desc:'gậy bóng chày gỗ'},
 chair:{label:'Ghế',group:'Đồ vật',size:[.45,.9,.45],color:'#8b5a2b',desc:'ghế gỗ có lưng tựa'},
 table:{label:'Bàn',group:'Đồ vật',size:[1.2,.75,.7],color:'#8b5a2b',desc:'bàn gỗ bốn chân'},
 crate:{label:'Thùng gỗ',group:'Đồ vật',size:[.6,.6,.6],color:'#9a6b3f',desc:'thùng gỗ đóng nẹp'},
 barrel:{label:'Thùng phuy',group:'Đồ vật',size:[.58,.88,.58],color:'#3f6b8a',desc:'thùng phuy sắt sơn xanh'},
 bottle:{label:'Chai',group:'Đồ vật',size:[.08,.3,.08],color:'#2f7a4a',desc:'chai thuỷ tinh xanh'},
 cup:{label:'Cốc',group:'Đồ vật',size:[.09,.1,.09],color:'#e8e2d6',desc:'cốc sứ có quai'},
 phone:{label:'Điện thoại',group:'Đồ vật',size:[.075,.155,.009],color:'#1c1f24',desc:'điện thoại thông minh màn hình đen'},
 book:{label:'Sách',group:'Đồ vật',size:[.16,.23,.035],color:'#7a2e2e',desc:'quyển sách bìa cứng'},
 ball:{label:'Quả bóng',group:'Đồ vật',size:[.22,.22,.22],color:'#e8e2d6',desc:'quả bóng'},
 box:{label:'Khối hộp',group:'Bối cảnh',size:[1,1,1],color:'#788577',desc:'khối hộp'},
 floor:{label:'Sàn',group:'Bối cảnh',size:[12,.1,12],color:'#586676',desc:'mặt sàn phẳng'},
 wall:{label:'Tường',group:'Bối cảnh',size:[4,3,.2],color:'#8994a0',desc:'tường phẳng'},
 tree:{label:'Cây',group:'Bối cảnh',size:[1.5,3,1.5],color:'#54865b',desc:'cây xanh'},
 house:{label:'Nhà',group:'Bối cảnh',size:[4,4,4],color:'#a39482',desc:'nhà mái dốc'},
 rock:{label:'Tảng đá',group:'Đồ vật',size:[.6,.4,.5],color:'#7d7a74',desc:'tảng đá xám'},
};
// display unit of each kit item: scenery in m, a phone in mm, everything else in cm (sizes above stay in metres)
for(const [k,d] of Object.entries(PROP_SHAPES))d.unit=k==='phone'?'mm':d.group==='Bối cảnh'?'m':'cm';
export function addObject(p,{name,desc,position=[0,.25,0],size=[.5,.5,.5],color,shape,unit,bones}={}){p.objects=p.objects||[];let i=p.objects.length;if(unit!==undefined&&!isValidUnit(unit))throw Error('unit phải là mm, cm hoặc m');let sh=PROP_SHAPES[shape]?shape:undefined,o={name:uniqueObjectName(p,(name||'').trim()||`Vật thể ${i+1}`),...(desc?{desc}:{}),...(sh?{shape:sh}:{}),unit:unit||PROP_SHAPES[sh]?.unit||defaultObjectUnit({shape:sh,size}),position:position.map(Number),size:size.map(Number),color:color||PROP_COLORS[i%PROP_COLORS.length],...(Array.isArray(bones)&&bones.length?{bones:clone(bones)}:{})};p.objects.push(o);return i}
// Remove prop i; tracks of later props are renumbered so their animation stays attached to the right box.
// RC21.12.3 · Xoá một nhân vật khỏi cảnh, kèm mọi dữ liệu trỏ tới nó (track, khoá khớp, IK key, khoá tay, điểm chạm có chủ đích…).
export function removeCharacter(p,id){let i=(p.characters||[]).findIndex(c=>c.id===id);if(i<0)throw Error('Không có nhân vật '+id);if(p.characters.length<=1)throw Error('Cảnh phải còn ít nhất 1 nhân vật');p.characters.splice(i,1);
 p.tracks=(p.tracks||[]).filter(t=>t.actor!==id);
 // RC21.18 · Đạo cụ nhân vật này đang cầm / đeo: thả ra (key null) thay vì để key trỏ tới nhân vật không còn.
 // Bỏ key thả trùng liên tiếp; track chỉ còn toàn key thả thì xoá luôn.
 p.tracks=p.tracks.filter(t=>{if(!isAttachTrack(t))return true;let out=[];for(let [kt,v] of t.keys){if(v?.to===id)v=null;if(!v&&(!out.length||!out[out.length-1][1]))continue;out.push([kt,v])}t.keys=out;return out.some(k=>k[1])});
 if(p.livePins)p.livePins=p.livePins.filter(c=>c.actor!==id&&!(c.reference?.kind==='actor'&&c.reference.actor===id));
 if(p.intendedContacts)p.intendedContacts=p.intendedContacts.filter(c=>!(Array.isArray(c.actors)&&c.actors.includes(id)));
 // Phần còn lại (studio.ikKeys, studio.manualLocks, production…): bỏ mọi mục {actor:id} trong mảng.
 const sweep=o=>{if(Array.isArray(o)){for(let k=o.length-1;k>=0;k--){let x=o[k];if(x&&typeof x==='object'&&!Array.isArray(x)&&x.actor===id)o.splice(k,1);else sweep(x)}}else if(o&&typeof o==='object')for(const v of Object.values(o))sweep(v)};
 for(const k of Object.keys(p))if(!['characters','tracks','objects','cameraKeys','library'].includes(k))sweep(p[k]);
 return p.characters.length}
export function removeObject(p,i){if(!p.objects?.[i])throw Error('Không có vật thể '+i);p.objects.splice(i,1);if(p.livePins)p.livePins=p.livePins.filter(c=>c.reference?.kind!=='object'||c.reference.index!==i).map(c=>{if(c.reference?.kind==='object'&&c.reference.index>i)c.reference.index--;return c});p.tracks=p.tracks.filter(t=>t.actor!=='@object:'+i).map(t=>{let m=/^@object:(\d+)$/.exec(t.actor);return m&&+m[1]>i?{...t,actor:'@object:'+(+m[1]-1)}:t});return p.objects.length}
// Duplicate prop i as a static copy at its pose at time t, shifted by `offset`.
// RC21.18 · Lấy vị trí / góc xoay thực tế tại t (propTransform), nên đạo cụ đang cầm trên tay được nhân bản ngay cạnh tay.
export function duplicateObject(p,i,t=0,offset=[.6,0,0]){let o=p.objects?.[i];if(!o)throw Error('Không có vật thể '+i);let tr=(j,ax)=>p.tracks.find(x=>x.actor==='@object:'+i&&x.joint===j&&x.axis===ax),tf=propTransform(p,i,t);
 let pos=tf.pos.map((v,k)=>+(v+offset[k]).toFixed(4)),size=[...tf.size];let j=addObject(p,{name:uniqueObjectName(p,objectName(o,i)),desc:o.desc,position:pos,size,color:o.color,shape:o.shape,unit:objectUnit(o),bones:o.bones});if(o.modelAsset){p.objects[j].shape='model';p.objects[j].modelAsset=o.modelAsset}if(o.assetId)p.objects[j].assetId=o.assetId;if(o.terrain)p.objects[j].terrain=true;
 for(let k=0;k<3;k++){let r=tf.rotDeg[k];if(Math.abs(r)>1e-6)p.tracks.push({actor:'@object:'+j,joint:'$root',axis:'r'+'xyz'[k],keys:[[0,+r.toFixed(3)]]})}
 for(let b of o.bones||[])for(let ax of ['x','y','z']){let bt=tr(b.id,ax);if(bt){let bv=sample(bt.keys,t);if(Math.abs(bv)>1e-6)p.tracks.push({actor:'@object:'+j,joint:b.id,axis:ax,keys:[[0,+bv.toFixed(3)]]})}}return j}
export function addNote(p,{t,until,text,actor,motion}){p.notes=p.notes||[];let n={t:snap(p,t),text};if(until!==undefined)n.until=snap(p,until);if(actor)n.actor=actor;if(motion)n.motion=motion;p.notes.push(n);p.notes.sort((a,b)=>a.t-b.t);return n}
export function setCamera(p,{at=0,azimuth=0,elevation=15,distance=5,target=[0,1,0],ease='smooth'}){p.cameraKeys=p.cameraKeys||[];let t=snap(p,at);p.cameraKeys=p.cameraKeys.filter(k=>frameOf(p,k[0])!==frameOf(p,t));p.cameraKeys.push([t,azimuth,elevation,distance,ease,...target]);p.cameraKeys.sort((a,b)=>a[0]-b[0])}
// Frame a set of characters at time t (auto target + distance).
export function frameCamera(p,{at=0,actors,azimuth=0,elevation=12,ease='smooth',padding=1.3}){let ids=actors||p.characters.map(c=>c.id),pts=[];for(let id of ids){let w=fk(evalPose(p,id,at));/* RC21.22 · tính cả độ nâng địa hình */pts.push(w.pos.head,w.pos.L_ankle,w.pos.R_ankle,w.pos.L_wrist,w.pos.R_wrist)}if(!pts.length)return;let mn=[0,1,2].map(i=>Math.min(...pts.map(q=>q[i]))),mx=[0,1,2].map(i=>Math.max(...pts.map(q=>q[i]))),c=mn.map((v,i)=>(v+mx[i])/2),size=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2],1),d=size*padding/(2*Math.tan(21*R));setCamera(p,{at,azimuth,elevation,distance:+d.toFixed(3),target:c.map(v=>+v.toFixed(3)),ease})}

// ---------------------------------------------------------------- prompt for video models
const shot=d=>d<1.6?'close-up':d<3.2?'medium shot':d<6.5?'wide shot':'extreme wide shot';
const angle=e=>e>35?'high angle, looking down':e>8?'slightly high angle':e<-8?'low angle, looking up':'eye level';
const side=a=>{a=((a%360)+360)%360;return a<22.5||a>=337.5?'from the front (+Z)':a<67.5?'from front-right':a<112.5?'from the right side (+X)':a<157.5?'from back-right':a<202.5?'from behind (−Z)':a<247.5?'from back-left':a<292.5?'from the left side (−X)':'from front-left'};
export function makePrompt(p,{aspect='16:9',style=''}={}){p=flattenCameraRig(p,{compact:true});let L=[],cam=p.cameraKeys?.length?p.cameraKeys:[[0,...DEFAULT_CAMERA.slice(0,3),'smooth',...DEFAULT_CAMERA.slice(3)]];
 L.push(`Reference motion clip: ${p.duration}s, ${p.fps} fps, aspect ${aspect}. Colored mannequins = characters, boxes = props/set (listed by name below). Follow the reference EXACTLY for blocking, body motion, timing and camera.`);
 L.push('','CHARACTERS:');for(let c of p.characters){let l=evalLocal(p,c.id,0);let nm=typeof c.name==='string'&&c.name.trim()?` = "${c.name.trim()}"`:'';L.push(`- ${c.id}${nm}${c.desc?`: ${c.desc}`:''} (${c.color||''} mannequin): starts at x=${l.pos[0].toFixed(2)}, z=${l.pos[2].toFixed(2)}, facing ${Math.round(l.yaw)}°.`)}
 if(p.objects?.length){L.push('','PROPS / SET (each box in the reference is one of these objects):');p.objects.forEach((o,i)=>{let tr=p.tracks.filter(t=>t.actor==='@object:'+i&&t.keys.length>1&&!isAttachTrack(t)&&varies(t)),mv='';if(tr.length){let ts=tr.flatMap(t=>t.keys.map(k=>k[0])),what=[...new Set(tr.map(t=>({p:'moves',r:'rotates',s:'changes size'})[t.axis[0]]))].join(', ');mv=` — ${what} between ${Math.min(...ts).toFixed(1)}s and ${Math.max(...ts).toFixed(1)}s`}
  let hs=propHolds(p,i).map(h=>{let after=propTransform(p,i,Math.min(p.duration,h.to+.6)),end=propTransform(p,i,p.duration);return `held in ${h.by}'s ${({R_wrist:'right hand',L_wrist:'left hand',chest:'back',hips:'hip',head:'head'})[h.joint]||h.joint} ${h.from.toFixed(1)}–${h.to.toFixed(1)}s`+(h.to<p.duration-1e-6&&!attachAt(p,i,h.to+1e-3)?`, then released and ends at x=${end.pos[0].toFixed(2)}, z=${end.pos[2].toFixed(2)}${propLowest(end)<.05?' on the floor':''}`:'')}).join('; ');
  let t0=propTransform(p,i,0);L.push(`- "${objectName(o,i)}"${o.desc?`: ${o.desc}`:''} (${o.shape||'box'} ${formatDimensions(t0.size,objectUnit(o))}${objectUnit(o)!=='m'?` = ${t0.size.map(v=>+(+v).toFixed(3)).join('×')} m`:''}, starts at x=${t0.pos[0].toFixed(2)}, y=${t0.pos[1].toFixed(2)}, z=${t0.pos[2].toFixed(2)})${mv}${hs?' — '+hs:''}`)})}
 L.push('','CAMERA:');cam.forEach((k,i)=>{let prev=cam[i-1],move='';if(prev){let da=k[1]-prev[1],dd=k[3]-prev[3];move=[Math.abs(da)>5?`orbit ${da>0?'left':'right'} ${Math.abs(Math.round(da))}°`:'',dd<-.4?'push in':dd>.4?'pull out':''].filter(Boolean).join(', ')||'hold'}L.push(`- ${k[0].toFixed(1)}s: ${shot(k[3])}, ${angle(k[2])}, ${side(k[1])}${move?` (${move}, ${k[4]||'smooth'})`:''}`)});
 L.push('','ACTION BEATS:');let notes=(p.notes||[]).slice().sort((a,b)=>a.t-b.t);if(notes.length)for(let n of notes)L.push(`- ${n.t.toFixed(1)}${n.until!==undefined?'–'+n.until.toFixed(1):''}s: ${n.text}`);else L.push('- (no notes — describe the action here)');
 L.push('','RENDER:',`- Replace mannequins with the final characters; keep exact poses, contact with the ground and timing.${style?' Style: '+style+'.':''}`,'- No extra cuts, no extra characters, no text overlays.');return L.join('\n')}

// ---------------------------------------------------------------- agent API (same JSON as the UI)
// RC21.19 · Bối cảnh bằng lệnh: ánh sáng, bộ cảnh dựng sẵn, góc xoay vật thể (để AI khác dựng môi trường từ Bảng JSON).
export const LIGHTINGS={studio:'Studio (nền xám trung tính)',void:'Không gian kiểu Blender (nền xám, lưới sàn vô tận, không tường)',dojo:'Võ đường (sàn gỗ, đèn ấm trong nhà)',day:'Ban ngày (nắng trời trong)',dusk:'Hoàng hôn (nắng cam thấp)',night:'Đêm trăng (xanh lạnh, tối)','forest-sunset':'Rừng hoàng hôn (ảnh HDRI thật, nắng cam xuyên tán cây, đồi thấp, cây cổ thụ)','forest-dark':'Rừng u tối (ảnh HDRI thật, trời âm u mùa thu, ánh sáng dịu lạnh)','forest-morning':'Rừng buổi sáng (ảnh HDRI thật, sườn đồi rừng nắng sớm trong trẻo)'};
export function setLighting(p,v){if(!LIGHTINGS[v])throw Error('lighting phải là '+Object.keys(LIGHTINGS).join('/'));p.studio={...(p.studio||{}),lighting:v};return v}
export function setObjectRotation(p,i,rot){if(!p.objects?.[i])throw Error('Không có vật thể '+i);let r=Array.isArray(rot)?rot:[0,+rot,0];if(r.length!==3||!r.every(v=>Number.isFinite(+v)))throw Error('rotation phải là [rx,ry,rz] (độ) hoặc một số = ry');p.tracks=p.tracks||[];['rx','ry','rz'].forEach((axis,k)=>{let v=+r[k];if(!v)return;let tr=p.tracks.find(x=>x.actor==='@object:'+i&&x.joint==='$root'&&x.axis===axis);if(tr)tr.keys=[[0,v,'linear']];else p.tracks.push({actor:'@object:'+i,joint:'$root',axis,keys:[[0,v,'linear']]})})}
export const WORLDS={stairs:'Cầu thang 6 bậc (đi lên theo +Z, mỗi bậc cao 14 cm, sâu 32 cm)',platform:'Bục cao 30 cm, 2,4×2,4 m',ramp:'Dốc nghiêng 12°, 1,6×2,2 m',arena:'Đấu trường: bệ 3×3 m + 4 cột cách tâm 3 m',alley:'Hẻm phố: 2 tường dài 7 m hai bên (x=±2) + khối kiến trúc',forest:'Rừng khối: 9 cây (thân + tán) bán kính 2,2–3,8 m quanh tâm'};
export function addWorld(p,kind,{x=0,z=0,scale=1}={}){const fin=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;if(!WORLDS[kind])throw Error('kind phải là '+Object.keys(WORLDS).join('/'));if(!fin(x,-30,30)||!fin(z,-30,30)||!fin(scale,.25,4))throw Error('Tọa độ (±30 m) / tỷ lệ (0.25–4) không hợp lệ');p.tracks=p.tracks||[];let before=p.objects?.length||0,first=before;const put=(name,pos,size,color,terrain=false,desc='')=>{let i=addObject(p,{name,position:[x+pos[0]*scale,pos[1]*scale,z+pos[2]*scale],size:size.map(v=>v*scale),color,desc,unit:'m'});if(terrain)p.objects[i].terrain=true;return i};switch(kind){case 'stairs':for(let i=0;i<6;i++)put('Bậc '+(i+1),[0,(i+1)*.07,(i+.5)*.32],[1.6,(i+1)*.14,.32],'#8793a0',true,'Stone stair');break;case 'platform':put('Bục cao',[0,.15,0],[2.4,.3,2.4],'#8793a0',true);break;case 'ramp':{let i=put('Dốc',[0,.26,0],[1.6,.12,2.2],'#8793a0',true);p.tracks.push({actor:'@object:'+i,joint:'$root',axis:'rx',keys:[[0,-12,'linear']]});break}case 'arena':for(let i=0;i<4;i++){let a=i*Math.PI/2;put('Cột đấu trường '+(i+1),[Math.cos(a)*3,1.4,Math.sin(a)*3],[.45,2.8,.45],'#8b8272')}put('Bệ trung tâm',[0,.075,0],[3,.15,3],'#656d77',true);break;case 'alley':for(let s of [-1,1]){put('Tường '+s,[s*2,1.5,0],[.3,3,7],'#686a73');for(let i=0;i<3;i++)put('Khối kiến trúc '+s+' '+i,[s*2.4,.5,i*2-2],[.65,1,1.1],'#93929b')}break;case 'forest':for(let i=0;i<9;i++){let a=i*2.39996,r=2.2+(i%3)*.8,tx=Math.cos(a)*r,tz=Math.sin(a)*r;put('Thân cây '+(i+1),[tx,1.35,tz],[.22,2.7,.22],'#624b38');put('Tán cây '+(i+1),[tx,2.6,tz],[1.3,1,1.3],'#40654a')}break}return {added:p.objects.length-before,objects:p.objects.slice(first).map((o,k)=>({index:first+k,name:o.name}))}}
export const COMMANDS=[...Object.keys(DIRECTOR_COMMANDS),'character','object','duration','fps','pose','joints','motion','hand','key','contact','camera','frame','note','hold','mirror','saveMotion','retime','moveKeys','optimize','face','reach','approach','allowContact','removeObject','rename','grab','release','drop','snapToHand','touch','hit','evade','expect','equip','lighting','backdrop','world','reset','environment'];
export function newProject({fps=30,duration=10}={}){return {schemaVersion:SCHEMA_VERSION,app:APP_VERSION,fps,duration,characters:[],objects:[],tracks:[],cameraKeys:[[0,0,15,5,'smooth',0,1,0]],notes:[]}}
// at: number | "end" | "end+0.2" | "end-0.1" (relative to the end of this actor's previous motion/command).
// Mỗi lệnh là một giao dịch: lỗi giữa chừng thì dự án quay về đúng như trước lệnh đó (rolledBack:true).
// strict:true còn huỷ cả lệnh chạy được nhưng làm fullReport có thêm lỗi hoặc cảnh báo (va chạm ngoài ý đồ…);
// strict:'errors' chỉ chặn lỗi. Chạm có chủ đích: khai báo allowContact / dùng hit TRƯỚC lệnh gây chạm. ~0.2 s mỗi lệnh.
const issueKey=i=>typeof i==='string'?i:[i.code,i.actor,i.other,i.joint,i.from,i.to].join('|');
function reportIssues(p,strict){let r=fullReport(p),w=strict!=='errors';return [...r.validation.errors,...(w?r.validation.warnings:[]),...r.motion.filter(i=>i.severity==='error'||(w&&i.severity==='warning'))]}
export function runCommands(input,commands,{strict=false,ends:startEnds}={}){let p=input?migrate(input):newProject(),ends={...(startEnds||{})},results=[],known=strict?new Set(reportIssues(p,strict).map(issueKey)):null;let at=(c)=>{let a=c.at??0;if(typeof a==='string'){let m=/^end([+-][\d.]+)?$/.exec(a.trim());if(!m)throw Error('at không hợp lệ: '+a);a=(ends[c.actor]??0)+(m[1]?+m[1]:0)}return Math.max(0,+a)};
 commands.forEach((c,i)=>{let before=clone(p),endsBefore={...ends};try{let r=null,t;switch(c.op){
  case 'combo':{let {project:q,...rest}=directCombo(p,{...c,at:at(c)},runCommands);p=q;r=rest;for(let id of rest.actors)ends[id]=rest.end;break}
  case 'pin':case 'blend':case 'repair':case 'fix':{let {project:q,...rest}=({pin:directorPin,blend:directorBlend,repair:directorRepair,fix:directorFix}[c.op])(p,c);p=q;r=rest;break}
  case 'audit':r=directorAudit(p,c);break;
  case 'touch':{r=planTouch(p,c);p=r.project;ends[c.actor]=c.to;break}
  case 'character':{if(p.characters.some(x=>x.id===c.id))throw Error('Trùng id '+c.id);p.characters.push({id:c.id,...(c.name?{name:c.name}:{}),...(c.desc?{desc:c.desc}:{}),position:c.position||[0,0,0],yaw:c.yaw||0,color:c.color||['#65caff','#ff9865','#84ed83','#bf9aff'][p.characters.length%4]});break}
  case 'object':r=addObject(p,{name:c.name||c.id,desc:c.desc,position:c.position||[0,.5,0],size:c.size||(PROP_SHAPES[c.shape]?.size.slice())||[1,1,1],color:c.color,shape:c.shape,unit:c.unit});if(c.terrain)p.objects[r].terrain=true;if(c.id)p.objects[r].id=c.id;if(c.visual!==undefined){if(!validVisual(c.visual))throw Error('visual không hợp lệ');p.objects[r].visual=clone(c.visual)}if(c.rotation!=null)setObjectRotation(p,r,c.rotation);break;
  case 'reset':{let lib=p.library;p=newProject({fps:c.fps||30,duration:c.duration||p.duration||10});if(lib)p.library=lib;for(let k in ends)delete ends[k];break}/* RC21.22 · dựng lại cảnh từ đầu (giữ thư viện đòn của người dùng); Ctrl+Z trên web để quay lại */
  case 'lighting':setLighting(p,c.value??c.name);break;
  case 'backdrop':{let {op,...o}=c;setBackdrop(p,o);break}/* RC21.146 · phông nền: {kind:'green'|'color'|'scene', chroma, color, shadow, props} */
  case 'environment':{let e={kind:c.kind,quality:c.quality??(c.build===false?p.environment?.quality:undefined)??'low',seed:c.seed??(c.build===false?p.environment?.seed:undefined)??42,mist:c.mist??(c.build===false?p.environment?.mist:undefined)??.45,rays:c.rays??(c.build===false?p.environment?.rays:undefined)??.7};for(let k of ['reflection','embers','wind'])if(c[k]!==undefined)e[k]=c[k];else if(c.build===false&&p.environment?.[k]!==undefined)e[k]=p.environment[k];if(!validEnvironment(e))throw Error('environment không hợp lệ (dragon-cave, low/high/ultra, seed, mist/rays 0–1)');if(p.environment&&c.build!==false)throw Error('Đã có environment; dùng reset hoặc build:false');p.environment=e;setLighting(p,'night');if(c.build!==false){p.floorSizeCm=[2600,12,3800];for(let o of caveLayout(e.seed)){let i=addObject(p,o);p.objects[i].visual=o.visual;if(o.terrain)p.objects[i].terrain=true;if(o.rotation)setObjectRotation(p,i,o.rotation)} }break;}
  case 'world':r=addWorld(p,c.kind,{x:c.x??c.position?.[0]??0,z:c.z??c.position?.[2]??0,scale:c.scale??1});break;
  case 'removeObject':{let i=Number.isInteger(c.index)?c.index:(p.objects||[]).findIndex((o,k)=>objectName(o,k)===c.name);if(i<0)throw Error('Không tìm thấy vật thể '+(c.name??c.index));removeObject(p,i);break}
  case 'rename':{if(c.actor){let ch=p.characters.find(x=>x.id===c.actor);if(!ch)throw Error('Không có nhân vật '+c.actor);if(c.name!==undefined)ch.name=c.name;if(c.desc!==undefined)ch.desc=c.desc}else{let o=p.objects?.[c.index];if(!o)throw Error('Không có vật thể '+c.index);if(c.name)o.name=c.name;if(c.desc!==undefined)o.desc=c.desc}break}
  case 'duration':p.duration=c.value;break;case 'fps':p.fps=c.value;break;
  case 'pose':t=at(c);applyPose(p,c.actor,c.name,t,{ease:c.ease||'smooth',ground:c.ground!==false});ends[c.actor]=t;break;
  case 'joints':t=at(c);applyJoints(p,c.actor,t,c.joints,{ease:c.ease||'smooth',ground:c.ground===true,hands:c.hands});ends[c.actor]=t;break;
  case 'motion':t=at(c);r=applyMotion(p,c.actor,c.name,t,c);ends[c.actor]=r.end;break;
  case 'hand':t=at(c);r=applyHand(p,c.actor,c.side,c.preset,t,c.ease||'smooth');break;
  case 'key':t=at(c);setKey(p,c.actor,c.joint,c.axis,t,c.value,c.ease||'smooth');ends[c.actor]=Math.max(ends[c.actor]||0,t);break;
  case 'contact':setKey(p,c.actor,c.foot+'_foot','contact',c.from,c.mode===2||c.pivot?2:1);if(c.to!==undefined)setKey(p,c.actor,c.foot+'_foot','contact',c.to,0);break;
  case 'camera':setCamera(p,{...c,at:at(c)});break;
  case 'frame':frameCamera(p,{...c,at:at(c)});break;
  case 'note':addNote(p,{...c,t:at(c)});break;
  /* RC21.144 · vừa đi vừa vẫy, chống hông, gật đầu…: {op:'hold',actor,at,parts:['R_arm'],look:'chao',move:'wave',seconds:2,up,down} */
  case 'hold':r=addHold(p,{...c,at:at(c)});r={from:r.t,to:r.until,text:r.text};break;
  case 'mirror':t=at(c);mirrorPose(p,c.actor,t,{ease:c.ease});break;
  case 'saveMotion':extractClip(p,c.actor,c.from,c.to,{name:c.name,label:c.label});break;
  case 'retime':r=scaleRange(p,c.from,c.to,c.factor,{layer:c.layer});break;
  case 'moveKeys':{let fr=(c.layer==='camera'?(p.cameraKeys||[]).map(k=>k[0]):c.layer==='motion'?motionKeyTimes(p):sceneKeyTimes(p)).filter(k=>k>=c.from-1e-9&&k<=c.to+1e-9).map(k=>frameOf(p,k));r=moveKeys(p,fr,c.by,{copy:!!c.copy,layer:c.layer});break}
  case 'optimize':p=optimize(p).project;break;
  case 'face':t=at(c);r=faceTarget(p,c.actor,c.target,t,c);ends[c.actor]=r.end;break;
  case 'reach':t=at(c);r=reach(p,c.actor,c.limb,c.target,t,c);if(!r.reached&&c.strict)throw Error(`không với tới (thiếu ${r.error}m)`);break;
  case 'approach':t=at(c);r=approach(p,c.actor,c.target,t,c);ends[c.actor]=r.end;break;
  case 'allowContact':allowContact(p,c);break;
  case 'hit':case 'evade':{let {project:q,...rest}=(c.op==='hit'?hit:evade)(p,{...c,at:at(c)});p=q;r=rest;if(rest.end!=null)ends[c.actor]=rest.end;break}
  case 'expect':r=expect(p,c);break;
  case 'equip':{t=at(c);let joint=(normSide(c.hand)||'R')+'_wrist',i;if(c.object!=null){i=propIndex(p,c.object);equipObject(p,i,c.actor,joint,t,c)}else{i=addEquippedProp(p,c.shape||'sword',c.actor,joint,t,{position:c.position||[0,.25,0]});if(c.name)p.objects[i].name=c.name;if(c.desc)p.objects[i].desc=c.desc}r={object:i,part:'prop:'+i,name:p.objects[i].name};break}
  case 'grab':t=at(c);r=grabObject(p,c.object,c.actor,c.joint||(c.hand==='L'?'L_wrist':'R_wrist'),t,c);break;
  case 'release':t=at(c);r=releaseObject(p,c.object,t,c);break;
  case 'drop':t=at(c);r=dropObject(p,c.object,t,c);break;
  case 'snapToHand':t=at(c);r=snapToHand(p,c.object,t);break;
  default:throw Error('op không có: '+c.op+' (dùng '+COMMANDS.join('/')+')')}
  if(strict){let errs=reportIssues(p,strict),fresh=errs.filter(x=>!known.has(issueKey(x)));if(fresh.length){let e=Error(`strict: lệnh tạo thêm ${fresh.length} lỗi/cảnh báo · `+fresh.slice(0,3).map(x=>typeof x==='string'?x:x.message).join(' · '));e.newErrors=fresh;throw e}known=new Set(errs.map(issueKey))}
  results.push({i,op:c.op,ok:true,...(r&&typeof r==='object'?r:r!=null?{result:r}:{})})}catch(e){p=before;Object.keys(ends).forEach(k=>delete ends[k]);Object.assign(ends,endsBefore);results.push({i,op:c.op,ok:false,error:e.message,rolledBack:true,...(e.newErrors?{newErrors:e.newErrors}:{})})}});
 return {project:p,results,ends}}
// Fluent wrapper for JS agents: new Studio().character('A',{...}).motion('A','walk',{at:0,distance:2}).toJSON()
// RC21.18 · Studio nhớ mốc kết thúc của từng nhân vật giữa các lần gọi: .motion(...) rồi .motion(..., {at:'end'}) nối tiếp đúng như gửi chung một runCommands.
export class Studio{constructor(project){this.p=project?migrate(project):newProject();this.log=[];this.ends={}}
 run(cmds,opts){let r=runCommands(this.p,cmds,{...opts,ends:this.ends});this.p=r.project;this.ends=r.ends;this.log.push(...r.results);let bad=r.results.filter(x=>!x.ok);if(bad.length)throw Error(bad.map(b=>`#${b.i} ${b.op}: ${b.error}`).join('\n'));return this}
 character(id,o={}){return this.run([{op:'character',id,...o}])}object(o={}){return this.run([{op:'object',...o}])}
 pose(actor,name,o={}){return this.run([{op:'pose',actor,name,...o}])}motion(actor,name,o={}){return this.run([{op:'motion',actor,name,...o}])}
 hand(actor,side,preset,o={}){return this.run([{op:'hand',actor,side,preset,...o}])}camera(o){return this.run([{op:'camera',...o}])}frame(o){return this.run([{op:'frame',...o}])}
 note(at,text,o={}){return this.run([{op:'note',at,text,...o}])}fix(o={}){return this.run([{op:'fix',...o}])}check(){return fullReport(this.p)}inspect(t){return inspect(this.p,t)}bake(o){return bakeProject(this.p,o)}face(actor,target,o={}){return this.run([{op:'face',actor,target,...o}])}reach(actor,limb,target,o={}){return this.run([{op:'reach',actor,limb,target,...o}])}approach(actor,target,o={}){return this.run([{op:'approach',actor,target,...o}])}prompt(o){return makePrompt(this.p,o)}toJSON(){return this.p}toString(){return stringifyProject(this.p)}}
export function catalog(){return {app:APP_VERSION,schemaVersion:SCHEMA_VERSION,commands:COMMANDS,holds:{parts:HOLD_PARTS,looks:Object.fromEntries(Object.entries(HOLD_LOOKS).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([n,x])=>[n,x.label]))])),moves:Object.fromEntries(Object.entries(HOLD_MOVES).map(([k,v])=>[k,v.label]))},director:DIRECTOR_COMMANDS,environments:['dragon-cave'],visualKinds:['stone','rock','stalactite','pillar','banner','brazier','paving'],lightings:LIGHTINGS,worlds:WORLDS,objectShapes:Object.fromEntries(Object.entries(PROP_SHAPES).map(([k,v])=>[k,{label:v.label,size:v.size}])),landmarks:Object.keys(LANDMARKS),poses:Object.fromEntries([...Object.entries(POSES),...Object.entries(TOPVIEW_POSES)].map(([k,v])=>[k,v.label])),motions:Object.fromEntries(Object.entries(MOTIONS).map(([k,v])=>[k,{label:v.label,params:v.params}])),gait:{controls:GAIT_CONTROLS,styles:Object.fromEntries(Object.entries(GAIT_STYLES).map(([k,v])=>[k,v.label]))},handPresets:Object.fromEntries(Object.entries(HAND_PRESETS).map(([k,v])=>[k,v.label])),eases:['smooth','linear','easeIn','easeOut','easeInOut','hold','strike','overshoot','cubic-bezier(x1,y1,x2,y2)'],motionParams:{at:'giây | "end" | "end+0.2" (end = hết lệnh trước của actor đó)',speed:'× thời gian (2 = nhanh gấp đôi)',duration:'giây (ghi đè speed)',distance:'m (walk/run/jump: quãng đường; dodge: độ sâu lách 0.1–0.4)',direction:'độ, so với hướng đang nhìn (walk/run sẽ quay người theo)',height:'m (jump)',side:'L|R (bên ra đòn / hướng né)',note:'chuỗi ghi chú hoặc false'},joints:JOINTS}}


// ================= v0.13 agent helpers: aim, reach (IK), approach, intended contacts, bake to v0.11 =================
function wrapNear(v,ref){return v+Math.round((ref-v)/360)*360}
// Write a joint rotation as keys, keeping Euler angles continuous with the current curve (no ±360° flips).
// Euler XYZ has two triples for every rotation: (x,y,z) and (x+180, 180−y, z+180). IK may return either one;
// keep the triple that moves least from the current pose (and stays inside the joint range), so the joint
// never spins ~200° between two keys.
export function nearEuler(vec,cur,joint){let opts=[vec,[vec[0]+180,180-vec[1],vec[2]+180]].map(v=>v.map((x,k)=>wrapNear(x,cur[k])));
 let cost=v=>v.reduce((s,x,k)=>{let l=joint&&jointLimit(joint,'xyz'[k]),out=l?Math.max(0,l[0]-x,x-l[1]):0;return s+Math.abs(x-cur[k])+4*out},0);return cost(opts[1])<cost(opts[0])-1e-6?opts[1]:opts[0]}
export function writeRot(p,actor,joint,t,vec,ease='smooth'){let cur=evalLocal(p,actor,t).rot[joint]||[0,0,0];nearEuler(vec,cur,joint).forEach((v,k)=>setKey(p,actor,joint,'xyz'[k],t,+v.toFixed(3),ease))}
export const worldAt=(p,actor,t)=>fk(evalPose(p,actor,t));
// target: [x,z] | [x,y,z] | "ActorId" (hips) | {actor, joint, offset:[x,y,z]}
export function targetPoint(p,target,t){if(Array.isArray(target))return target.length===2?[target[0],1,target[1]]:target.slice();if(typeof target==='string')target={actor:target,joint:'hips'};let w=worldAt(p,target.actor,t);let q=w.pos[target.joint||'hips'];if(!q)throw Error('Không có khớp '+target.joint);return target.offset?q.map((v,i)=>v+target.offset[i]):q.slice()}
// Turn an actor (shortest way) to face a target. Keys: hold at t, facing at t+duration.
export function faceTarget(p,actor,target,t,{duration=.3,ease='easeInOut',offset=0,pivot=true}={}){let l=evalLocal(p,actor,t),q=targetPoint(p,target,t),dx=q[0]-l.pos[0],dz=q[2]-l.pos[2];let yaw=wrapNear(Math.atan2(dx,dz)/R+offset,l.yaw);
 if(pivot&&Math.abs(yaw-l.yaw)>2){let w=worldAt(p,actor,t).pos;for(let s of ['L','R'])if(w[s+'_ankle'][1]<ANK+.03)setKey(p,actor,s+'_foot','contact',t,2)}/* turn on the balls of the planted feet */setKey(p,actor,'$root','yaw',t,+l.yaw.toFixed(3),'smooth');setKey(p,actor,'$root','yaw',t+duration,+yaw.toFixed(3),ease);return {yaw:+yaw.toFixed(2),turn:+(yaw-l.yaw).toFixed(2),end:snap(p,t+duration)}}
const CHAINS={L_foot:['L_hip','L_knee','L_ankle'],R_foot:['R_hip','R_knee','R_ankle'],L_hand:['L_shoulder','L_elbow','L_wrist'],R_hand:['R_shoulder','R_elbow','R_wrist']};
// IK: put a hand (wrist) or foot (ankle) on a world target at time t. stop = metres short of the target (surface contact).
// Legs: knee bends forward; hips lean automatically if the hip would leave its range. hold: also keep the pose until t+hold.
export function reach(p,actor,limb,target,t,{stop=0,ease='smooth',hold=0,lean=true,upPole=false}={}){let ch=CHAINS[limb];if(!ch)throw Error('limb phải là '+Object.keys(CHAINS).join('/'));let leg=limb.endsWith('foot'),side=limb[0];t=snap(p,t);
 let solveAt=tt=>{let l=evalPose(p,actor,tt),w=fk(l),goal=targetPoint(p,target,t),root=w.pos[ch[0]],dir=V3n([goal[0]-root[0],goal[1]-root[1],goal[2]-root[2]]);goal=goal.map((v,i)=>v-dir[i]*stop);
  let pole=leg?QT.rot(w.q.hips,upPole?[0,1,.25]:[0,0,1]):QT.rot(w.q.chest,[0,-.6,-1]);let r=solveHinge(w,l,ch[0],ch[1],ch[2],goal,null,pole,leg?1:-1);return {r,goal}};
 let tBack=snap(p,t+hold+.25),hipsBack=(evalLocal(p,actor,tBack).rot.hips||[0,0,0]).slice(),leanZ=0,res,prevOver=Infinity;for(let pass=0;pass<4;pass++){res=solveAt(t);if(!res.r)throw Error('IK không giải được');if(!leg||!lean)break;let hz=res.r[ch[0]][2],lim=jointLimit(ch[0],'z'),over=hz<lim[0]+5?hz-(lim[0]+5):hz>lim[1]-5?hz-(lim[1]-5):0;if(Math.abs(over)<.5||Math.abs(over)>=prevOver-.5||Math.abs(leanZ)>=35)break;prevOver=Math.abs(over);leanZ=Math.max(-35,Math.min(35,leanZ+over));writeRot(p,actor,'hips',t,[...(evalLocal(p,actor,t).rot.hips||[0,0,0]).slice(0,2),leanZ],ease)}
 for(let tt of hold?[t,t+hold]:[t]){if(tt!==t){if(leanZ)writeRot(p,actor,'hips',tt,[...(evalLocal(p,actor,tt).rot.hips||[0,0,0]).slice(0,2),leanZ],'linear')}for(let j of [ch[0],ch[1]])writeRot(p,actor,j,tt,res.r[j],tt===t?ease:'linear')}
 if(leanZ)writeRot(p,actor,'hips',tBack,hipsBack,'easeInOut');/* lean is released after the contact */
 let got=worldAt(p,actor,t).pos[ch[2]],err=Math.hypot(...got.map((v,i)=>v-res.goal[i]));return {reached:err<.02,error:+err.toFixed(3),hipsLean:+leanZ.toFixed(2)}}
const V3n=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
// Walk (or run) so the actor ends `distance` m (hips to hips) from the target, then face it.
// Arm joints (and hand presets). A character holding a weapon keeps them as they are while walking or dodging, so the
// sword stays in guard instead of swinging with the walk cycle or dropping into a boxing guard.
export const ARM_JOINTS=['L_shoulder','L_elbow','L_forearm','L_wrist','L_hand','R_shoulder','R_elbow','R_forearm','R_wrist','R_hand'];
export const holdsProp=(p,actor,t)=>(p.objects||[]).some((o,i)=>attachAt(p,i,t)?.to===actor);
export function approach(p,actor,target,t0,{distance=.9,run=false,speed,note,keepArms}={}){let l=evalLocal(p,actor,t0),q=targetPoint(p,target,t0),w=worldAt(p,actor,t0).pos.hips,dx=q[0]-w[0],dz=q[2]-w[2],d=Math.hypot(dx,dz),travel=d-distance;if(travel<.03)return {start:t0,end:t0,travel:0,...faceTarget(p,actor,target,t0)};
 let dir=((Math.atan2(dx,dz)/R-l.yaw)%360+540)%360-180,r=applyMotion(p,actor,run?'run':'walk',t0,{distance:+travel.toFixed(3),direction:+dir.toFixed(2),speed,note,skip:(keepArms??holdsProp(p,actor,t0))?ARM_JOINTS:undefined});let f=faceTarget(p,actor,target,r.end,{duration:.2});return {...r,travel:+travel.toFixed(3),end:f.end}}
export function allowContact(p,{from,to,actors}){p.intendedContacts=p.intendedContacts||[];p.intendedContacts.push({from:snap(p,from),to:snap(p,to),...(actors?{actors}:{})})}
// Snapshot for agents: world joint positions, facing, contacts and closest approach between characters at time t.
export function inspect(p,t,{joints=['hips','head','chest','L_wrist','R_wrist','L_ankle','R_ankle']}={}){let out={time:t,characters:{}},ws={};for(let c of p.characters){let l=evalPose(p,c.id,t),w=fk(l);ws[c.id]=w;out.characters[c.id]={root:l.pos.map(v=>+v.toFixed(3)),yaw:+l.yaw.toFixed(2),contact:{L:contactValueAt(p,c.id,'L',t),R:contactValueAt(p,c.id,'R',t)},joints:Object.fromEntries(joints.map(j=>[j,w.pos[j].map(v=>+v.toFixed(3))]))}}
 let ids=Object.keys(ws);out.pairs=[];for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){let h=limbHit(ws[ids[a]].pos,ws[ids[b]].pos,ws[ids[a]].bodyScale||1,ws[ids[b]].bodyScale||1),A=ws[ids[a]].pos.hips,B=ws[ids[b]].pos.hips;out.pairs.push({a:ids[a],b:ids[b],hipsDistance:+Math.hypot(A[0]-B[0],A[2]-B[2]).toFixed(3),clearance:+h.d.toFixed(3),closest:h.A+' ↔ '+h.B})}return out}
// Bake: evaluate everything (contacts/foot lock, presets, any ease) per frame and simplify to linear keys → plain v0.11 JSON.
function rdp(series,tols){let n=series[0].length,keep=new Uint8Array(n);keep[0]=keep[n-1]=1;let st=[[0,n-1]];while(st.length){let [a,b]=st.pop(),mx=-1,mi=-1;for(let i=a+1;i<b;i++){let d=0;for(let c=0;c<series.length;c++){let s=series[c],v=s[a]+(s[b]-s[a])*(i-a)/(b-a);d=Math.max(d,Math.abs(s[i]-v)/tols[c])}if(d>mx){mx=d;mi=i}}if(mx>1){keep[mi]=1;st.push([a,mi],[mi,b])}}let r=[];for(let i=0;i<n;i++)if(keep[i])r.push(i);return r}
export function bakeProject(input,{tolDeg=.1,tolPos=.0005}={}){let p=flattenCameraRig(migrate(input)),fps=p.fps,F=Math.round(p.duration*fps);checkBudget(p,'frames',F+1);checkBudget(p,'keys',(F+1)*Math.max(1,p.characters.length)*JOINTS.length*3);let T=f=>+(f/fps).toFixed(5),tracks=[],unwrap=a=>{for(let i=1;i<a.length;i++)a[i]+=Math.round((a[i-1]-a[i])/360)*360;return a};
 let poses={};for(let c of p.characters){let P=[];for(let f=0;f<=F;f++)P.push(evalPose(p,c.id,f/fps));poses[c.id]=P;
  let add=(joint,axis,vals,rest,tol)=>{if(vals.every(v=>Math.abs(v-rest)<1e-9))return;let idx=vals.every(v=>Math.abs(v-vals[0])<tol)?[0]:rdp([vals],[tol]);tracks.push({actor:c.id,joint,axis,keys:idx.map((i,k)=>k?[T(i),+vals[i].toFixed(4),'linear']:[T(i),+vals[i].toFixed(4)])})};
  ['x','y','z'].forEach((ax,k)=>add('$root',ax,P.map(l=>l.pos[k]),c.position[k],tolPos));add('$root','yaw',unwrap(P.map(l=>l.yaw)),c.yaw||0,tolDeg*.5);
  for(let j of JOINTS)for(let k=0;k<3;k++)add(j,'xyz'[k],unwrap(P.map(l=>(l.rot[j]||[0,0,0])[k])),0,tolDeg);
  for(let tr of p.tracks)if(tr.actor===c.id&&tr.joint?.startsWith('acc:'))tracks.push(clone(tr))}
 (p.objects||[]).forEach((o,i)=>{let mine=p.tracks.filter(tr=>tr.actor==='@object:'+i);if(!mine.some(isAttachTrack)){for(let tr of mine)tracks.push(clone(tr));return}
  let tfs=[];for(let f=0;f<=F;f++)tfs.push(propTransform(p,i,f/fps));let add=(axis,vals,tol)=>{let idx=vals.every(v=>Math.abs(v-vals[0])<tol)?[0]:rdp([vals],[tol]);tracks.push({actor:'@object:'+i,joint:'$root',axis,keys:idx.map((j,k)=>k?[T(j),+vals[j].toFixed(4),'linear']:[T(j),+vals[j].toFixed(4)])})};
  for(let k=0;k<3;k++){add('p'+'xyz'[k],tfs.map(x=>x.pos[k]),tolPos);add('r'+'xyz'[k],unwrap(tfs.map(x=>x.rotDeg[k])),tolDeg)}for(let tr of mine)if(tr.joint!=='$root'||/^s[xyz]$/.test(tr.axis))tracks.push(clone(tr))});
 // RC21.18 · tiêu cự là một kênh khi rút gọn key: camera đứng yên nhưng zoom 24 → 85 → 24 mm vẫn giữ key 85 mm.
 let hasLens=p.cameraKeys?.some(k=>Number.isFinite(k[8])),cams=p.cameraKeys?.length?[1,2,3,5,6,7].map(i=>{let ch=cameraChannel(p.cameraKeys,i),a=[];for(let f=0;f<=F;f++)a.push(sample(ch,f/fps));return a}):null;if(cams&&hasLens){let a=[];for(let f=0;f<=F;f++)a.push(cameraLens(p.cameraKeys,f/fps));cams.push(a)}let cameraKeys=cams?rdp(cams,[tolDeg,tolDeg,.002,.002,.002,.002,...(hasLens?[.05]:[])]).map(i=>[T(i),...[0,1,2].map(c=>+cams[c][i].toFixed(4)),'linear',...[3,4,5].map(c=>+cams[c][i].toFixed(4)),...(hasLens?[+cams[6][i].toFixed(2)]:[])]):[];
 let out={version:'0.3',fps,duration:p.duration,characters:p.characters.map(c=>({id:c.id,...(c.name?{name:c.name}:{}),...(c.desc?{desc:c.desc}:{}),position:c.position,yaw:c.yaw||0,...(c.color?{color:c.color}:{}),/* RC21.18 · giữ tỷ lệ cơ thể, nếu không khớp đọc lại bị thấp / ngắn đi */...(Number.isFinite(c.bodyScale)&&c.bodyScale!==1?{bodyScale:c.bodyScale}:{}),...(c.bodyProportions?{bodyProportions:clone(c.bodyProportions)}:{}),...(c.accessories?.length?{accessories:clone(c.accessories)}:{})})),objects:(p.objects||[]).map(o=>{let x=clone(o);delete x.terrain;return x}),tracks,cameraKeys};/* RC21.20 · độ nâng địa hình đã nằm trong $root của bản bake: bỏ cờ terrain để không nâng lần hai */
 // verify through the plain (contact-free) evaluator
 let maxErr=0;for(let f=0;f<=F;f++)for(let c of p.characters){let a=fk(evalLocal(out,c.id,f/fps)).pos,b=fk(poses[c.id][f]).pos;for(let j in a)maxErr=Math.max(maxErr,Math.hypot(a[j][0]-b[j][0],a[j][1]-b[j][1],a[j][2]-b[j][2]))}
 if(maxErr>.02)throw Error(`Bake lệch ${(maxErr*1000).toFixed(1)} mm so với cảnh gốc · không xuất file sai`);
 return {project:out,intendedContacts:p.intendedContacts||[],report:{tracks:tracks.length,keys:tracks.reduce((n,t)=>n+t.keys.length,0),cameraKeys:cameraKeys.length,maxJointError_mm:+(maxErr*1000).toFixed(2),notes:p.notes||[]}}}

// ================= v0.18: ai-brief.json — the scene written for another AI to understand and reproduce =================
const BRIEF_LEVELS={standard:{dt:.1,joints:'body',rotations:false,source:false,label:'Chuẩn: 0.1 s, 21 khớp thân'},detailed:{dt:null,joints:'body',rotations:true,source:false,label:'Chi tiết: mỗi frame, 21 khớp + góc xoay'},max:{dt:null,joints:'all',rotations:true,source:true,label:'Tối đa: mỗi frame, 71 khớp + góc xoay + project gốc'}};
export const briefLevels=()=>Object.fromEntries(Object.entries(BRIEF_LEVELS).map(([k,v])=>[k,v.label]));
const KEY_JOINTS=['hips','chest','head','L_shoulder','R_shoulder','L_elbow','R_elbow','L_wrist','R_wrist','L_hip','R_hip','L_knee','R_knee','L_ankle','R_ankle'];
const PART={'hips→spine':'pelvis','spine→chest':'torso','chest→neck':'upper chest','neck→head':'neck','head→head':'head'};
const partName=seg=>{if(PART[seg])return PART[seg];if(/^[LR]_wrist→[LR]_finger$/.test(seg))return (seg[0]==='L'?'left':'right')+' hand';let m=/^([LR])_(\w+?)→[LR]_(\w+?)(?:\d_\d)?$/.exec(seg);if(!m)return seg;let s=m[1]==='L'?'left':'right',k=m[2]+'→'+m[3].replace(/\d.*$/,'');return `${s} ${({'shoulder→elbow':'upper arm','elbow→wrist':'forearm','hip→knee':'thigh','knee→ankle':'shin','ankle→toe':'foot'})[k]||k}`};
const r3=v=>+v.toFixed(3),r1=v=>+v.toFixed(1),wrapDeg=a=>((a%360)+540)%360-180;
// clip-time of the decisive moment of each library motion (scaled by the real beat length)
export const PEAK={punch:.38,hook:.4,uppercut:.4,combo_punch:.7,kick:.5,front_kick:.5,low_kick:.4,knee_strike:.4,swing_sword:.55,sword_slash:.55,sword_thrust:.48,sword_combo:.88,dodge:.26,block:.14,sword_parry:.14,counter:1.06,hit_react:.22,spin:.55,draw_sword:.75,sheathe_sword:.7,sit_down:1,stand_up:1.05,crouch_down:.68,pick_up:.58,wave_hand:.54,bow_greet:.48,nod:.24,cheer:.44,fall:1.1,get_up:.95,land:.18,jump:'apex'};
const ATTACK=new Set(['punch','hook','uppercut','combo_punch','kick','front_kick','low_kick','knee_strike','swing_sword','sword_slash','sword_thrust','sword_combo','counter']),DEFENSE={dodge:'evade',block:'guard',sword_parry:'guard',counter:'evade then strike'};
function facingWords(p,actor,t,yaw){let me=evalLocal(p,actor,t),out=[];for(let c of p.characters){if(c.id===actor)continue;let o=evalLocal(p,c.id,t),d=Math.atan2(o.pos[0]-me.pos[0],o.pos[2]-me.pos[2])*180/Math.PI,diff=Math.abs(wrapDeg(d-yaw));out.push(diff<30?`faces ${c.id}`:diff>150?`back to ${c.id}`:`${c.id} is on his ${wrapDeg(d-yaw)>0?'left':'right'} (${Math.round(diff)}°)`)}return out.join(', ')||`facing ${Math.round(yaw)}°`}
export function makeAiBrief(input,{level='detailed'}={}){const L=BRIEF_LEVELS[level]||BRIEF_LEVELS.detailed,p=flattenCameraRig(migrate(input)),fps=p.fps,dt=L.dt||1/fps,N=Math.floor(p.duration/dt+1e-9),T=i=>r3(i*dt);
 const W=(id,t)=>{let l=evalPose(p,id,t);return {l,w:fk(l)}};
 const jointsOf=L.joints==='all'?JOINTS:BODY_JOINTS;
 const issues=checkMotion(p),rep=fullReport(p);
 // cast & props
 const cast=p.characters.map(c=>{let {l}=W(c.id,0);return {id:c.id,...(c.name?{name:c.name}:{}),...(c.desc?{desc:c.desc}:{}),color:c.color,heightM:1.79198*(c.bodyScale||1),start:{position:l.pos.map(r3),facingDeg:r1(l.yaw),facing:facingWords(p,c.id,0,l.yaw)}}});
 const propTrack=(i,ax)=>p.tracks.find(t=>t.actor==='@object:'+i&&t.axis===ax);
 const props=(p.objects||[]).map((o,i)=>{let tr=p.tracks.filter(t=>t.actor==='@object:'+i&&t.keys.length>1&&!isAttachTrack(t)&&varies(t)),anim=null;if(tr.length){let ts=tr.flatMap(t=>t.keys.map(k=>k[0]));anim={from:r3(Math.min(...ts)),to:r3(Math.max(...ts)),changes:[...new Set(tr.map(t=>({p:'position',r:'rotation',s:'size'})[t.axis[0]]))]}}
  let holds=propHolds(p,i);return {index:i,name:objectName(o,i),...(o.desc?{desc:o.desc}:{}),...(holds.length?{holds:holds.map(h=>({from:h.from,to:h.to,by:h.by,part:h.joint}))}:{}),shape:o.shape||'box',...(o.visual?{visual:clone(o.visual)}:{}),unit:objectUnit(o),...(()=>{let t0=propTransform(p,i,0);return {sizeM:t0.size.map(r3),sizeInUnit:metersToUnit(t0.size,objectUnit(o)).map(r3),dimensionsText:formatDimensions(t0.size,objectUnit(o)),position:t0.pos.map(r3),rotationDeg:t0.rotDeg.map(r1)}})(),color:o.color,...(anim?{animated:anim}:{})}});
 // camera
 const cams=(p.cameraKeys?.length?p.cameraKeys:[[0,...DEFAULT_CAMERA.slice(0,3),'smooth',...DEFAULT_CAMERA.slice(3)]]).map((k,i,a)=>{let tgt=[k[5]??0,k[6]??1,k[7]??0],A=k[1]*Math.PI/180,E=k[2]*Math.PI/180,pos=[tgt[0]+Math.sin(A)*Math.cos(E)*k[3],tgt[1]+Math.sin(E)*k[3],tgt[2]+Math.cos(A)*Math.cos(E)*k[3]],prev=a[i-1],move='static';
  if(prev){let da=k[1]-prev[1],dd=k[3]-prev[3];move=[Math.abs(da)>5?`orbit ${da>0?'left':'right'} ${Math.abs(Math.round(da))}°`:'',dd<-.4?'push in':dd>.4?'pull out':''].filter(Boolean).join(' + ')||'hold'}
  return {t:r3(k[0]),shot:shot(k[3]),angle:angle(k[2]),side:side(k[1]),move,ease:k[4]||'smooth',azimuthDeg:r1(k[1]),elevationDeg:r1(k[2]),distanceM:r3(k[3]),target:tgt.map(r3),position:pos.map(r3)}});
 // contacts between bodies (from the motion check)
 const contacts=issues.filter(i=>i.code==='INTENDED_CONTACT'||i.code==='LIMB_COLLISION').map(i=>{let [x,y]=String(i.joint).split(' ↔ ');return {from:i.from,to:i.to,a:{actor:i.actor,part:partName(x)},b:{actor:i.other,part:partName(y)},depthM:r3(i.peak),intended:i.code==='INTENDED_CONTACT'}});
 // planted feet
 const feet={};for(let c of p.characters){feet[c.id]={};for(let s of ['L','R']){let tr=p.tracks.find(t=>t.actor===c.id&&t.joint===s+'_foot'&&t.axis==='contact'),iv=[];if(tr){let on=null;for(let i=0;i<=Math.round(p.duration*fps);i++){let t=i/fps,st=contactAt(tr.keys,t);if(st?.on&&on==null)on=t;if(!st?.on&&on!=null){iv.push([r3(on),r3(t)]);on=null}}if(on!=null)iv.push([r3(on),r3(p.duration)])}feet[c.id][s==='L'?'left':'right']=iv}}
 // beats (from timeline notes; library motions get a decisive "peak" pose and a result)
 const beats=(p.notes||[]).slice().sort((a,b)=>a.t-b.t).map(n=>{let from=r3(n.t),to=r3(n.until??n.t),b={from,to,...(n.actor?{actor:n.actor}:{}),...(n.motion?{action:n.motion}:{}),text:n.text};if(!n.actor)return b;
  let times=[['start',from]];if(n.motion&&PEAK[n.motion]!=null&&to>from){let pk;if(PEAK[n.motion]==='apex'){let best=-1;for(let t=from;t<=to;t+=1/fps){let y=evalLocal(p,n.actor,t).pos[1];if(y>best){best=y;pk=t}}}else{let m=MOTIONS[n.motion],d=m?m.make({},defaultMotionCtx()).duration:to-from;pk=from+(to-from)*Math.min(1,PEAK[n.motion]/d)}times.push(['peak',r3(pk)])}if(to>from)times.push(['end',to]);
  let tPeak=(times.find(x=>x[0]==='peak')||times.at(-1))[1],others=p.characters.filter(c=>c.id!==n.actor).map(c=>{let a=fk(evalPose(p,n.actor,tPeak)).pos.hips,o=fk(evalPose(p,c.id,tPeak)).pos.hips;return {id:c.id,d:Math.hypot(a[0]-o[0],a[2]-o[2])}}).sort((x,y)=>x.d-y.d);
  if(others.length)b.target=others[0].id;
  b.keyPoses=times.map(([label,t])=>{let {l,w}=W(n.actor,t);let kp={label,t,root:l.pos.map(r3),facingDeg:r1(l.yaw),facing:facingWords(p,n.actor,t,l.yaw),joints:Object.fromEntries(KEY_JOINTS.map(j=>[j,w.pos[j].map(r3)])),distanceToM:Object.fromEntries(p.characters.filter(c=>c.id!==n.actor).map(c=>{let o=fk(evalPose(p,c.id,t)).pos.hips;return [c.id,r3(Math.hypot(w.pos.hips[0]-o[0],w.pos.hips[2]-o[2]))]}))};return kp});
  if(n.motion&&ATTACK.has(n.motion)&&b.target){let def=(p.notes||[]).find(o=>o.actor===b.target&&o.motion&&['block','dodge'].includes(o.motion)&&o.t<=tPeak+1e-6&&(o.until??o.t)>=tPeak-1e-6);
   // closest approach of the two bodies around the decisive moment: < 3 cm counts as contact
   // striking limb = the hand / foot moving fastest at the decisive moment; impact = the defender part it reaches
   let sp=j=>{let a=fk(evalPose(p,n.actor,tPeak-1/fps)).pos[j],c=fk(evalPose(p,n.actor,tPeak+1/fps)).pos[j];return Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2])};
   let limb=['L_wrist','R_wrist','L_ankle','R_ankle'].sort((x,y)=>sp(y)-sp(x))[0],strike=limb.endsWith('wrist')?[limb,limb[0]+'_finger2_0']:[limb,limb[0]+'_toe2_0'];b.strikingLimb=limb;
   let partMin={},best={d:9};for(let t=Math.max(from,tPeak-.12);t<=Math.min(to,tPeak+.18)+1e-9;t+=1/fps){let FA=fk(evalPose(p,n.actor,t)),FB=fk(evalPose(p,b.target,t)),A=FA.pos,B=FB.pos;for(let [p1,q1,r1] of SEG){let d=segDist(A[strike[0]],A[strike[1]],B[p1],B[q1])-r1*(FB.bodyScale||1)-.045*(FA.bodyScale||1),key=p1+'→'+q1;if(!(key in partMin)||d<partMin[key])partMin[key]=d;if(d<best.d)best={d,t,A:strike[0]+'→'+strike[1].replace(/finger2_0/,'finger').replace(/toe2_0/,'toe2_0'),B:key}}}
   b.closestApproachM=r3(Math.max(0,best.d));
   let planned=(p.intendedContacts||[]).some(ic=>ic.from<=tPeak+.2&&ic.to>=tPeak-.2&&(!ic.actors||(ic.actors.includes(n.actor)&&ic.actors.includes(b.target))));b.planned=planned;
   if(best.d<(planned?.05:.01)){let mine=partName(best.A),theirs=partName(best.B),arm=/forearm|upper arm|hand/.test(theirs);b.result=def?.motion==='block'&&arm?'blocked':def?.motion==='dodge'&&arm?'dodged':'hit';b.impact={t:r3(best.t),with:mine,on:`${b.target} ${theirs}`,depthM:r3(Math.max(0,-best.d)),...(b.result==='dodged'?{graze:true}:{})};let also=Object.entries(partMin).filter(([k,d])=>k!==best.B&&d<(planned?.05:.01)&&d-best.d<.03).map(([k])=>`${b.target} ${partName(k)}`);if(also.length)b.impact.alsoTouches=[...new Set(also)]}else b.result=def?.motion==='dodge'?'dodged':'miss';
   if(def)b.defense={actor:def.actor,action:def.motion}}
  else if(n.motion&&DEFENSE[n.motion])b.result=DEFENSE[n.motion];else if(n.motion==='fall')b.result='knocked down';
  return b});
 // dense trajectory
 const traj={dt:+dt.toFixed(6),...(L.dt?{}:{fps,note:'one sample per frame: t[i] = i / fps'}),samples:N+1,t:Array.from({length:N+1},(_,i)=>T(i)),joints:jointsOf,characters:{}};
 for(let c of p.characters){let root=[],pos=Object.fromEntries(jointsOf.map(j=>[j,[]])),rot=L.rotations?Object.fromEntries(jointsOf.map(j=>[j,[]])):null;
  for(let i=0;i<=N;i++){let {l,w}=W(c.id,i*dt);root.push([...l.pos.map(r3),r1(l.yaw)]);for(let j of jointsOf){pos[j].push(w.pos[j].map(r3));if(rot)rot[j].push((l.rot[j]||[0,0,0]).map(r1))}}
  traj.characters[c.id]={root_xyz_yaw:root,worldPosition:pos,...(rot?{localRotationDeg:rot}:{})}}
 let propTraj={};(p.objects||[]).forEach((o,i)=>{let tr=p.tracks.filter(t=>t.actor==='@object:'+i);if(!tr.some(t=>t.keys.length>1||isAttachTrack(t)))return;if(tr.some(isAttachTrack)){let tf=traj.t.map((t,k)=>propTransform(p,i,k*dt));propTraj[objectName(o,i)]={position:tf.map(x=>x.pos.map(r3)),rotationDeg:tf.map(x=>x.rotDeg.map(r1)),sizeM:tf.map(x=>x.size.map(r3)),heldBy:tf.map(x=>x.held?`${x.held.to}:${x.held.joint}`:null)};return}let g=(ax,d)=>{let t=tr.find(x=>x.axis===ax);return t?tt=>sample(t.keys,tt):()=>d};let P=[0,1,2].map(k=>g('p'+'xyz'[k],o.position[k])),Rr=[0,1,2].map(k=>g('r'+'xyz'[k],0)),S=[0,1,2].map(k=>g('s'+'xyz'[k],o.size[k]));
  propTraj[objectName(o,i)]={position:traj.t.map(t=>P.map(f=>r3(f(t)))),rotationDeg:traj.t.map(t=>Rr.map(f=>r1(f(t)))),sizeM:traj.t.map(t=>S.map(f=>r3(f(t))))}});
 if(Object.keys(propTraj).length)traj.props=propTraj;
 const brief={format:'ai-motion-studio/ai-brief',version:1,app:APP_VERSION,detail:{level,description:L.label},
  howToRead:['Units: metres, seconds, degrees. World axes: +Y up, floor at y=0. A character with yaw 0° faces +Z; yaw +90° faces +X.',
   'Characters use a native Xbot rig (approximately 1.79 m at default scale). "root" is the point between the feet on the floor; "hips" is ~1.03 m above it. Joint names: L_ = the character\'s own left.',
   'cast/props: who and what is in the scene (name + desc = how it should look). Each prop has a shape and bounding box of sizeM at position (centre). props[].holds = time ranges when a character holds it (part = joint: R_wrist right hand, L_wrist left hand, chest back, hips hip); after a hold ends the prop is released (it falls / stays where trajectory.props says).',
   'beats: the action timeline. keyPoses give world positions of the main joints at start / peak (decisive moment) / end; result = hit | blocked | miss | dodged | evade | guard | knocked down. strikingLimb = the hand/foot delivering the attack; impact = what it touched first; alsoTouches = other parts touched at the same moment (within 3 cm); graze:true = only brushed the defender\'s arm while dodging.',
   'contacts: body parts touching between characters (intended = planned hit). feetOnGround: time ranges when each foot is planted (no sliding).',
   'camera: shot description plus exact numbers; position = where the camera is, target = what it looks at; vertical FOV 42°.',
   'trajectory: dense motion — for every sample time t[i], worldPosition[joint][i] = [x,y,z]; root_xyz_yaw[i] = root position + facing; localRotationDeg = joint Euler XYZ relative to its parent (rig in motion-schema.json).',
   'Reproduce or describe the motion from trajectory/keyPoses; do not invent extra actions. Timing in seconds is exact.'],
  scene:{durationS:p.duration,fps,floorY:0,characters:p.characters.length,props:(p.objects||[]).length},
  cast,props,camera:{fovVerticalDeg:42,keys:cams},beats,contacts,feetOnGround:feet,
  validation:{errors:rep.summary.errors,warnings:rep.summary.warnings,issues:[...rep.validation.errors,...rep.validation.warnings,...rep.motion.filter(i=>i.code!=='INTENDED_CONTACT').map(i=>`${i.from}–${i.to}s ${i.message}`)]},
  trajectory:traj};
 if(L.source)brief.sourceProject=p;
 return brief}
// Readable but compact: one line per joint series / list item
// RC21.18 · Định dạng gọn theo cấu trúc (mảng số / mảng các mảng số viết trên một dòng), không sửa chuỗi bằng regex:
// trước đây ghi chú "Hold [ camera left ] until cue" bị đổi thành "Hold [cameraleft] until cue".
export function stringifyBrief(b){const prim=x=>x===null||typeof x!=='object',flat=v=>v.every(x=>prim(x)||(Array.isArray(x)&&x.every(prim)));
 const ser=(v,ind)=>{if(v&&typeof v.toJSON==='function')v=v.toJSON();if(prim(v))return JSON.stringify(v)??'null';let pad=ind+' ';if(Array.isArray(v)){if(!v.length)return '[]';if(flat(v))return JSON.stringify(v);return '[\n'+v.map(x=>pad+(x===undefined||typeof x==='function'?'null':ser(x,pad))).join(',\n')+'\n'+ind+']'}let ks=Object.keys(v).filter(k=>v[k]!==undefined&&typeof v[k]!=='function');if(!ks.length)return '{}';return '{\n'+ks.map(k=>pad+JSON.stringify(k)+': '+ser(v[k],pad)).join(',\n')+'\n'+ind+'}'};return ser(b,'')}

// ================= v0.19: grab / release / drop props =================
const varies=t=>{let v=t.keys.map(k=>k[1]).filter(Number.isFinite);return v.length>1&&Math.max(...v)-Math.min(...v)>1e-6};
export const HOLD_JOINTS={R_wrist:'tay phải',L_wrist:'tay trái',chest:'lưng / ngực',hips:'hông',head:'đầu'};
const QL=QT;
function propIndex(p,ref){if(Number.isInteger(ref))return ref;let i=(p.objects||[]).findIndex((o,k)=>objectName(o,k)===ref);if(i<0)throw Error('Không tìm thấy vật thể '+ref);return i}
// Attach prop i to a character joint at time t, keeping its current world pose (the grip = where you placed it).
export function grabObject(p,i,actor,joint,t,{handPreset='auto'}={}){i=propIndex(p,i);t=snap(p,t);if(!p.characters.some(c=>c.id===actor))throw Error('Không có nhân vật '+actor);if(!JOINTS.includes(joint))throw Error('Khớp cầm không hợp lệ '+joint);
 let tf=propTransform(p,i,t),w=fk(evalPose(p,actor,t)),jp=w.pos[joint],jq=w.q[joint],inv=QL.inv(jq),d=[tf.pos[0]-jp[0],tf.pos[1]-jp[1],tf.pos[2]-jp[2]];
 let offset=QL.rot(inv,d).map(v=>+v.toFixed(4)),rot=QL.toEuler(QL.mul(inv,tf.q)).map(v=>+(v/R).toFixed(2));
 setKey(p,'@object:'+i,'$root','attach',t,{to:actor,joint,offset,rot});
 if(handPreset&&/_wrist$/.test(joint))applyHand(p,actor,joint[0],handPreset==='auto'?'sword':handPreset,t);
 return {offset,rot,distanceM:+Math.hypot(...d).toFixed(3)}}
// Auto equip visual props at their handle, rather than preserving the old world pose.
// Fractions along the normalized visual asset, not dimensions of real tools.
export const AUTO_GRIP_FRACTION=Object.freeze({sword:.13,saber:.13,katana:.13,greatsword:.16,dagger:.13,knife:.19,cleaver:.19,scissors:.16,scissors_open:.16,spear:.43,staff:.5,axe:.18,hammer:.18,wrench:.48,screwdriver:.25,flashlight:.34,shovel:.26});
export function handOccupied(p,actor,joint,t,except=-1){return (p.objects||[]).findIndex((o,i)=>{if(i===except)return false;let h=attachAt(p,i,t);return h?.to===actor&&h.joint===joint})}
export function equipObject(p,i,actor,joint,t,{handPreset='auto'}={}){i=propIndex(p,i);t=snap(p,t);if(!p.objects?.[i])throw Error('Không có đạo cụ');if(!p.characters.some(c=>c.id===actor))throw Error('Không có nhân vật '+actor);if(!/^[LR]_wrist$/.test(joint))throw Error('Chọn tay trái hoặc tay phải');if(handOccupied(p,actor,joint,t,i)>=0)throw Error('Tay này đang cầm vật thể khác. Hãy thả trước hoặc chọn tay còn lại.');
 let r=grabObject(p,i,actor,joint,t,{handPreset});return {...r,...snapToHand(p,i,t)}}
export function addEquippedProp(p,shape,actor,joint,t,{position=[0,.25,0],handPreset='auto'}={}){let d=PROP_SHAPES[shape];if(!d||!Object.hasOwn(AUTO_GRIP_FRACTION,shape))throw Error('Đạo cụ chưa có điểm cầm tự động');if(!p.characters.some(c=>c.id===actor)||! /^[LR]_wrist$/.test(joint))throw Error('Chọn nhân vật và tay');if(handOccupied(p,actor,joint,snap(p,t))>=0)throw Error('Tay này đang cầm vật thể khác. Hãy thả trước hoặc chọn tay còn lại.');let i=addObject(p,{name:d.label,desc:d.desc,shape,color:d.color,size:d.size.slice(),position});equipObject(p,i,actor,joint,t,{handPreset});return i}
// Release at time t: the prop stays exactly where it left the hand (keys px..rz written at t); animate the fall yourself or use dropObject.
export function releaseObject(p,i,t,{handPreset='auto'}={}){i=propIndex(p,i);t=snap(p,t);let held=attachAt(p,i,t);if(!held)throw Error('Vật thể đang không được cầm');let tf=propTransform(p,i,t);
 setKey(p,'@object:'+i,'$root','attach',t,null);let a='@object:'+i,cur=evalAxis=>{let tr=findTrack(p,a,'$root',evalAxis);return tr?sample(tr.keys,t):null};
 for(let k=0;k<3;k++){setKey(p,a,'$root','p'+'xyz'[k],t,+tf.pos[k].toFixed(4),'smooth');let c=cur('r'+'xyz'[k]),v=tf.rotDeg[k];if(c!=null)v+=Math.round((c-v)/360)*360;setKey(p,a,'$root','r'+'xyz'[k],t,+v.toFixed(2),'smooth')}
 if(handPreset&&/_wrist$/.test(held.joint))applyHand(p,held.to,held.joint[0],handPreset==='auto'?'open':handPreset,t);
 return {t,position:tf.pos.map(v=>+v.toFixed(3)),from:held}}
// Release + a physically plausible fall to the floor (gravity, small bounce, lands flat on its widest face). Edit the keys afterwards.
export function dropObject(p,i,t,{bounce=true}={}){i=propIndex(p,i);t=snap(p,t);let dt=1/p.fps,before=propTransform(p,i,Math.max(0,t-dt)),tf=propTransform(p,i,t);let rel=releaseObject(p,i,t);
 let size=tf.size,vAx=[0,1,2].reduce((m,k)=>size[k]<size[m]?k:m,0),rest=size[vAx]/2,base=vAx===1?[0,0,0,1]:vAx===0?QL.euler(0,0,Math.PI/2):QL.euler(-Math.PI/2,0,0);
 let L=[0,1,2].reduce((m,k)=>size[k]>size[m]?k:m,0),ax=[0,0,0];ax[L]=1;let now=QL.rot(tf.q,ax),d0=QL.rot(base,ax),yaw=Math.atan2(now[0],now[2])-Math.atan2(d0[0],d0[2]);if(Math.hypot(now[0],now[2])<1e-3)yaw=0;
 let qEnd=QL.mul(QL.euler(0,yaw,0),base),eEnd=QL.toEuler(qEnd).map(v=>v/R);
 let h=Math.max(.02,tf.pos[1]-rest),T=Math.max(.12,Math.sqrt(2*h/9.8)),vx=(tf.pos[0]-before.pos[0])/dt,vz=(tf.pos[2]-before.pos[2])/dt,sp=Math.hypot(vx,vz),k=sp>1e-6?Math.min(1.2,sp*T*.6)/sp:0,land=[tf.pos[0]+vx*k,rest,tf.pos[2]+vz*k],a='@object:'+i,t1=t+T;
 const GRAV='cubic-bezier(0.333,0,0.667,0.333)';
 setKey(p,a,'$root','px',t1,+land[0].toFixed(4),'linear');setKey(p,a,'$root','pz',t1,+land[2].toFixed(4),'linear');setKey(p,a,'$root','py',t1,+rest.toFixed(4),GRAV);
 for(let k=0;k<3;k++){let tr=findTrack(p,a,'$root','r'+'xyz'[k]),c=sample(tr.keys,t),v=eEnd[k];v+=Math.round((c-v)/360)*360;setKey(p,a,'$root','r'+'xyz'[k],t1,+v.toFixed(2),'easeIn')}
 if(bounce&&h>.15){let up=Math.min(.06,h*.08);setKey(p,a,'$root','py',t1+.12,+(rest+up).toFixed(4),'easeOut');setKey(p,a,'$root','py',t1+.24,+rest.toFixed(4),'easeIn');let sx=vx*k*.08,sz=vz*k*.08;setKey(p,a,'$root','px',t1+.24,+(land[0]+sx).toFixed(4),'easeOut');setKey(p,a,'$root','pz',t1+.24,+(land[2]+sz).toFixed(4),'easeOut')}
 if(t1+.3>p.duration)p.duration=Math.ceil(t1+.3);
 return {...rel,landAt:+(t1).toFixed(3),landing:[land[0],rest,land[2]].map(v=>+v.toFixed(3))}}
// Hold intervals of prop i: [{from,to,by,joint}]
export function propHolds(p,i){let tr=p.tracks.find(x=>x.actor==='@object:'+i&&x.axis==='attach');if(!tr)return [];let out=[],cur=null;for(let k of tr.keys){if(cur){cur.to=k[0];out.push(cur);cur=null}if(k[1]&&k[1].to)cur={from:k[0],by:k[1].to,joint:k[1].joint}}if(cur){cur.to=p.duration;out.push(cur)}return out.map(h=>({...h,from:+h.from.toFixed(3),to:+h.to.toFixed(3),part:HOLD_JOINTS[h.joint]||h.joint}))}

// Snap the active grip: the prop's longest side runs across the fist (joint local +X), handle end in the palm.
export function snapToHand(p,i,t){i=propIndex(p,i);let held=attachAt(p,i,t);if(!held)throw Error('Vật thể đang không được cầm');let tf=propTransform(p,i,t),size=tf.size,L=[0,1,2].reduce((m,k)=>size[k]>size[m]?k:m,0);
 let shape=p.objects[i].shape,known=Object.hasOwn(AUTO_GRIP_FRACTION,shape),wrist=/_wrist$/.test(held.joint);if(known)L=0;
 let rot=L===0?[0,0,0]:L===1?[0,0,-90]:[0,90,0],len=size[L],grip=wrist?[0,-.075,-.035]:[0,0,.12],fraction=known?AUTO_GRIP_FRACTION[shape]:null,offset=[grip[0]+(fraction===null?Math.max(0,len/2-.09):len*(.5-fraction)),grip[1],grip[2]].map(v=>+v.toFixed(4));
 let tr=p.tracks.find(x=>x.actor==='@object:'+i&&x.axis==='attach'),k=tr.keys.find(k=>Math.abs(k[0]-held.from)<1e-9);k[1]={...k[1],offset,rot};return {offset,rot}}

// ================= v0.20: personal library — poses + clips reused across projects =================
// File/localStorage shape: {type:'ams-my-library',version:1,poses:{name:{label,joints,hands?}},motions:{name:clip}}
const sameJSON=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function newLibrary(){return {type:'ams-my-library',version:1,poses:{},motions:{}}}
export function normLibrary(x){if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Không phải file thư viện');if(x.characters||x.tracks)throw Error('Đây là file cảnh (project), không phải thư viện');let L=newLibrary(),n=0;
 for(let [k,v] of Object.entries(x.poses||{}))if(v&&typeof v.joints==='object'){L.poses[k]={...v,label:v.label||k};n++}
 let rejected=[];for(let [k,v] of Object.entries(x.motions||{}))if(Number.isFinite(v?.duration)&&v.duration>0&&v.channels&&typeof v.channels==='object'){let bad=clipErrors(v);if(bad.length){rejected.push({name:k,errors:bad});continue}L.motions[k]={...v,label:v.label||k};n++}
 Object.defineProperty(L,'rejected',{value:rejected});/* RC21.18 · đòn lỗi không vào thư viện */
 if(!n&&!rejected.length&&(x.poses||x.motions)===undefined)throw Error('Không phải file thư viện');return L}
// Put an item under a free name (never shadows a built-in; same content = same name). Returns the name used.
export function libPut(lib,kind,name,item){let builtIn=kind==='poses'?POSES:MOTIONS,base=String(name||'').trim()||(kind==='poses'?'Tư thế':'Đòn'),n=base,i=2,body=it=>({...it,label:undefined});
 while(builtIn[n]||(lib[kind][n]&&!sameJSON(body(lib[kind][n]),body(item))))n=`${base} (${i++})`;lib[kind][n]={...clone(item),label:n};return n}
export function mergeLibrary(dst,src){let L=normLibrary(src),added=0,same=0;for(let kind of ['poses','motions'])for(let [k,v] of Object.entries(L[kind])){let had=Object.keys(dst[kind]).length,n=libPut(dst,kind,k,v);Object.keys(dst[kind]).length>had?added++:same++}return {added,same,rejected:L.rejected}}
// Snapshot a character's pose at t. rot (optional) = what the editor shows, {joint:[x,y,z]} in degrees.
// RC21.18 · Chụp đúng hình đang thấy: thêm ngón chân; tay đang chuyển giữa hai preset (góc ngón không trùng preset nào) thì lưu góc
// từng đốt ngón thay vì tên preset trước đó. Ngón tay lưu đủ 15 đốt (kể cả 0°) để áp sang nhân vật khác ra đúng bàn tay.
export function capturePose(p,actor,t,{rot,label}={}){let l=evalLocal(p,actor,t);if(!l)throw Error('Không có nhân vật: '+actor);rot=rot||l.rot;let joints={},hands={},val=j=>rot[j]||l.rot[j]||[0,0,0],put=(j,all)=>{let v=val(j);if(all||v.some(x=>Math.abs(x)>1e-3))joints[j]=v.map(x=>+(+x).toFixed(2))};
 for(let j of POSE_JOINTS)put(j);
 for(let s of ['L','R']){let fj=fingerJoints(s),explicit=p.tracks.some(tr=>tr.actor===actor&&fj.includes(tr.joint)),name=presetAt(p,actor,s,t);
  if(!explicit&&name){let ang=presetAngles(name,s);if(!fj.every(j=>{let v=val(j);return Math.abs(v[0]-ang[j].x)<.01&&Math.abs(v[1]-ang[j].y)<.01&&Math.abs(v[2]-ang[j].z)<.01}))name=null}
  if(!explicit&&(name||!findTrack(p,actor,s+'_hand','preset')))hands[s]=name||'open';else fj.forEach(j=>put(j,true))}
 return {label:label||'Tư thế',joints,...(Object.keys(hands).length?{hands}:{})}}
// Copy a personal clip into the project library (so the exported JSON is self-contained). Returns the project key.
export function useLibMotion(p,clip,name){{let bad=clipErrors(clip);if(bad.length)throw Error('Đòn không hợp lệ, chưa áp dụng: '+bad.slice(0,3).join('; '))}p.library=p.library||{};p.library.motions=p.library.motions||{};let m=p.library.motions,base=String(name).trim(),n=base,i=2,body=c=>({...c,label:undefined});
 while(MOTIONS[n]||(m[n]&&!sameJSON(body(m[n]),body(clip))))n=`${base} (${i++})`;if(!m[n])m[n]={...clone(clip),label:n};return n}
export const camWords={shot,angle,side};
