// Choreography-as-Code Engine for AI Motion Studio (pure ES module, zero DOM/Three.js).
// Lets AI agents and developers author multi-character interactions, combat exchanges,
// exact metric displacements (mm / cm / m), aerial strikes, knockbacks, and dynamic cameras
// declaratively without frame-guessing or screenshot loops.
import {evalLocal,evalPose,fk,V,Q,validate,fullReport,stringifyProject,propTransform} from './core.js';
import {newProject,MOTIONS,POSES,PROP_SHAPES,applyPose,applyMotion,applyJoints,setKey,faceTarget,reach,allowContact,addNote,addObject,addEquippedProp,frameCamera,setCamera} from './library.js';
import {buildWorld} from './studio-production.js';
import {unitToMeters,formatScalar,setFloorCm} from './metric.js';
import {objectColliders,capsuleBoxContact,sceneCollisionsAt} from './motion-polish.js';

const R=Math.PI/180;
const snap=(p,t)=>Math.round(t*p.fps)/p.fps;
const r3=v=>+Number(v).toFixed(3);

// Parse metric value: number (metres), "10cm", "10 cm", "2.5m", "450mm", or { value, unit }.
export function parseLength(v,fallback=0){
 if(v===undefined||v===null||v==='')return fallback;
 if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Độ dài không hợp lệ: '+v);return v}
 if(typeof v==='object'&&Number.isFinite(v.value))return unitToMeters(v.value,v.unit||'m');
 if(typeof v==='string'){
  const m=/^\s*(-?\d+(?:\.\d+)?)\s*(mm|cm|m)?\s*$/i.exec(v);
  if(!m)throw Error(`Không đọc được đơn vị độ dài "${v}" (dùng vd: "10cm", "2.5m", "150mm" hoặc số mét)`);
  return unitToMeters(Number(m[1]),(m[2]||'m').toLowerCase());
 }
 throw Error('Độ dài không hợp lệ: '+String(v));
}

// Metadata for every attack motion so the solver computes exact hit-frame & reach automatically.
export const STRIKE_META={
 punch:{limb:'R_hand',joint:'R_wrist',hitTime:()=>.38,windup:.26,defaultStop:.07},
 heavy_punch:{limb:'R_hand',joint:'R_wrist',hitTime:()=>.44,windup:.28,defaultStop:.07},
 uppercut:{limb:'R_hand',joint:'R_wrist',hitTime:()=>.42,windup:.26,defaultStop:.08},
 jump_punch:{limb:'R_hand',joint:'R_wrist',hitTime:o=>+(.30+Math.sqrt(2*Math.max(.22,o?.height??.48)/9.8)*1.42).toFixed(4),windup:.30,defaultStop:.08,aerial:true},
 kick:{limb:'R_foot',joint:'R_ankle',hitTime:()=>.50,windup:.36,defaultStop:.18,sideStance:true},
 swing_sword:{limb:'R_hand',joint:'R_wrist',hitTime:()=>.55,windup:.40,defaultStop:.12,weapon:true},
 counter:{limb:'R_hand',joint:'R_wrist',hitTime:()=>1.06,windup:.80,defaultStop:.08},
};

function resolveLimb(meta,side){
 const s=side||meta.limb[0];
 return {
  side:s,
  limb:s+'_'+meta.limb.slice(2),
  joint:s+'_'+meta.joint.slice(2),
 };
}

// Measure exact forward horizontal reach (m) from attacker's root at t=0 of `move`
// to the striking joint (plus held weapon length if applicable) at the exact impact instant!
export function probeStrikeReach(actorSpec,move,opts={}){
 const meta=STRIKE_META[move]||STRIKE_META.punch;
 const {side,limb,joint}=resolveLimb(meta,opts.side);
 const probe=newProject({fps:60,duration:10});
 probe.characters=[{...structuredClone(actorSpec),id:'_P',position:[0,0,0],yaw:0}];
 applyPose(probe,'_P','guard',0);
 const res=applyMotion(probe,'_P',move,0,{...opts,side,note:false});
 const tHit=Math.min(res.end,meta.hitTime(opts)/(opts.speed||1));
 const w=fk(evalPose(probe,'_P',tHit));
 const p=w.pos[joint];
 // Forward reach along +Z (yaw=0 faces +Z)
 const forward=Math.max(.35,p[2]);
 const weaponLen=Number.isFinite(opts.weaponReach)?opts.weaponReach:0;
 return {forward:forward+weaponLen,height:p[1],tHit,clipDuration:res.end,side,limb,joint};
}

// Clamp backward knockback/skid distance if a solid wall/obstacle sits behind the character.
function clampPathByObstacles(p,actorId,t,dirVec,desiredDist){
 if(!(desiredDist>0)||!(p.objects?.length))return {distance:desiredDist,blockedBy:null};
 const l=evalLocal(p,actorId,t),r=.24*(l.bodyScale||1);
 let allowed=desiredDist,blockedBy=null;
 const samples=Math.max(4,Math.ceil(desiredDist/.12));
 for(let s=1;s<=samples;s++){
  const d=desiredDist*s/samples;
  const testA=[l.pos[0]+dirVec[0]*d,l.pos[1]+.35,l.pos[2]+dirVec[2]*d];
  const testB=[testA[0],l.pos[1]+1.5*(l.bodyScale||1),testA[2]];
  for(let i=0;i<p.objects.length;i++){
   const o=p.objects[i];
   if(o.terrain||o.shape==='floor')continue;
   const tf=propTransform(p,i,t);
   if(tf.held)continue;
   for(const col of objectColliders(o,tf)){
    const hit=capsuleBoxContact(testA,testB,r,col);
    if(hit&&hit.depth>0){
     allowed=Math.max(0,desiredDist*(s-1)/samples-.05);
     blockedBy={index:i,name:o.name||`Vật thể ${i+1}`};
     return {distance:+allowed.toFixed(4),blockedBy};
    }
   }
  }
 }
 return {distance:desiredDist,blockedBy:null};
}

function actorPos(p,id,t){return evalLocal(p,id,t).pos}
function horizDist(a,b){return Math.hypot(b[0]-a[0],b[2]-a[2])}
function dirFromTo(a,b){const dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz)||1;return [dx/d,0,dz/d]}
function yawToward(a,b){return Math.atan2(b[0]-a[0],b[2]-a[2])/R}

const TARGET_MAP={
 chest:(def)=>({actor:def,joint:'chest',offset:[0,-.02,0],stop:.16}),
 head:(def)=>({actor:def,joint:'head',offset:[0,.02,0],stop:.14}),
 stomach:(def)=>({actor:def,joint:'spine',offset:[0,.02,0],stop:.15}),
 torso:(def)=>({actor:def,joint:'spine',offset:[0,.05,0],stop:.16}),
 guard:(def,side)=>({actor:def,joint:(side==='R'?'L':'R')+'_wrist',offset:[0,.02,0],stop:.065}),
};

export class Choreographer{
 constructor({fps=30,duration=8,floorCm}={}){
  this.p=newProject({fps,duration});
  if(floorCm)setFloorCm(this.p,floorCm);
  this.cursor=0;
  this.actorEnd={};
  this.beats=[];
 }

 at(t){this.cursor=Math.max(0,snap(this.p,Number(t)||0));return this}
 wait(sec){this.cursor=snap(this.p,this.cursor+Math.max(0,Number(sec)||0));return this}

 floor(widthM,depthM,thicknessCm=2){
  setFloorCm(this.p,[Math.round(parseLength(widthM,12)*100),thicknessCm,Math.round(parseLength(depthM,12)*100)]);
  return this;
 }

 cast(id,{name,desc,pos=[0,0,0],yaw=0,face,pose='guard',color,bodyScale=1,bodyProportions,weapon,weaponHand='R'}={}){
  if(this.p.characters.some(c=>c.id===id))throw Error('Trùng mã nhân vật: '+id);
  const position=pos.map(v=>parseLength(v,0));
  const palette=['#65caff','#ff9865','#84ed83','#bf9aff'];
  const c={
   id,
   ...(name?{name}:{}),
   ...(desc?{desc}:{}),
   position,
   yaw:Number(yaw)||0,
   color:color||palette[this.p.characters.length%palette.length],
   ...(bodyScale!==1?{bodyScale}:{}),
   ...(bodyProportions?{bodyProportions}:{}),
  };
  this.p.characters.push(c);
  // Auto-resolve pending `face` references once both characters exist
  c._pendingFace=face||null;
  for(const ch of this.p.characters){
   if(ch._pendingFace){
    const other=this.p.characters.find(x=>x.id===ch._pendingFace);
    if(other){
     ch.yaw=+yawToward(ch.position,other.position).toFixed(2);
     delete ch._pendingFace;
    }
   }
  }
  if(pose)applyPose(this.p,id,pose,0,{ground:true});
  if(weapon&&PROP_SHAPES[weapon]){
   const joint=weaponHand==='L'?'L_wrist':'R_wrist';
   addEquippedProp(this.p,weapon,id,joint,0,{position:[position[0],1,position[2]]});
  }
  this.actorEnd[id]=0;
  return this;
 }

 prop(name,{shape='box',pos=[0,.25,0],size,unit,color,terrain=false,structure,desc}={}){
  const d=PROP_SHAPES[shape];
  const u=unit||d?.unit||undefined;
  const sz=size?size.map(v=>typeof v==='number'&&u?unitToMeters(v,u):parseLength(v,.5)):(d?.size?.slice()||[.5,.5,.5]);
  const position=pos.map((v,k)=>v==='ground'?sz[1]/2:parseLength(v,k===1?sz[1]/2:0));
  addObject(this.p,{name:name||d?.label||'Vật thể',desc:desc||d?.desc,shape,position,size:sz,unit:u,color:color||d?.color,terrain,structure});
  return this;
 }

 world(kind,{x=0,z=0,scale=1}={}){
  const r=buildWorld(this.p,kind,{x:parseLength(x,0),z:parseLength(z,0),scale:Number(scale)||1});
  this.p=r.project;
  return this;
 }

 // Run multiple actions starting from the same timestamp, advancing cursor to the latest end.
 together(fn){
  const t0=this.cursor;
  let maxEnd=t0;
  const sub=new Proxy(this,{
   get:(target,prop)=>{
    const orig=target[prop];
    if(typeof orig!=='function')return orig;
    return (...args)=>{
     target.cursor=t0;
     const res=orig.apply(target,args);
     maxEnd=Math.max(maxEnd,target.cursor);
     return sub;
    };
   }
  });
  fn(sub);
  this.cursor=maxEnd;
  return this;
 }

 // Move an actor (walk / run / dash / retreat) by exact metric distance or toward another actor/point.
 move(actor,{mode='run',toward,to,distance,stopAt=0,speed,at,note}={}){
  const t0=snap(this.p,at??this.cursor);
  const startPos=actorPos(this.p,actor,t0);
  let endT=t0;
  if(mode==='retreat'){
   const dist=Math.max(.15,Math.abs(parseLength(distance,1.2)));
   if(toward){const f=faceTarget(this.p,actor,toward,t0,{duration:.18});endT=f.end}
   const r=applyMotion(this.p,actor,'walk',endT,{distance:-dist,speed:speed||1.65,note:note??`${actor} lùi giãn khoảng cách ${formatScalar(dist,dist<1?'cm':'m')}`});
   endT=r.end;
  }else if(toward||to){
   const goal=to?to.map(v=>parseLength(v,0)):actorPos(this.p,toward,t0);
   const f=faceTarget(this.p,actor,to||toward,t0,{duration:.18});
   endT=f.end;
   const curDist=horizDist(actorPos(this.p,actor,endT),goal);
   const stop=parseLength(stopAt,0);
   const travel=distance!==undefined?parseLength(distance,0):Math.max(0,curDist-stop);
   if(travel>=.2){
    const mName=mode==='dash'?'dash':mode==='walk'?'walk':'run';
    const r=applyMotion(this.p,actor,mName,endT,{distance:+travel.toFixed(4),speed,note});
    endT=r.end;
   }
  }else{
   const dist=parseLength(distance,1.5);
   const mName=mode==='dash'?'dash':mode==='walk'?'walk':'run';
   const r=applyMotion(this.p,actor,mName,t0,{distance:+dist.toFixed(4),speed,note});
   endT=r.end;
  }
  this.actorEnd[actor]=endT;
  this.cursor=Math.max(this.cursor,endT);
  this.beats.push({kind:'move',actor,mode,from:t0,to:endT});
  return this;
 }

 action(actor,move,{at,side,distance,height,speed,duration,direction=0,note}={}){
  const t0=snap(this.p,at??this.cursor);
  const opts={...(side?{side}:{}),...(speed?{speed}:{}),...(duration?{duration}:{}),direction};
  if(distance!==undefined)opts.distance=parseLength(distance,1);
  if(height!==undefined)opts.height=parseLength(height,.45);
  if(note!==undefined)opts.note=note;
  const r=applyMotion(this.p,actor,move,t0,opts);
  this.actorEnd[actor]=r.end;
  this.cursor=Math.max(this.cursor,r.end);
  this.beats.push({kind:'action',actor,move,from:t0,to:r.end});
  return this;
 }

 // Flagship paired interaction solver:
 // Automatically runs/dashes attacker into exact anatomical reach, aligns defender block/dodge/hit
 // to the exact impact frame, locks surface IK, applies exact metric knockback/skid/stagger,
 // and handles attacker post-strike recoil/retreat!
 strike({
  attacker,
  defender,
  approach='run',      // 'none' | 'walk' | 'run' | 'dash'
  approachSpeed,
  move='punch',        // 'punch' | 'heavy_punch' | 'uppercut' | 'jump_punch' | 'kick' | 'swing_sword'
  side='R',
  jumpDistance,        // optional override for jump_punch airborne forward travel
  jumpHeight='50cm',   // airborne apex for jump_punch
  target='chest',      // 'chest' | 'head' | 'stomach' | 'guard'
  defense='hit',       // 'hit' | 'block' | 'dodge'
  hitstop=.05,         // brief impact hold (s)
  reaction,            // { type: 'skid_back'|'knockback'|'hit_stagger'|'fall'|'none', distance: '10cm', height: '75cm' }
  afterStrike,         // optional attacker follow-up: { type: 'retreat'|'skid_back', distance: '2m' }
  at,
  note,
 }={}){
  const attSpec=this.p.characters.find(c=>c.id===attacker);
  const defSpec=this.p.characters.find(c=>c.id===defender);
  if(!attSpec||!defSpec)throw Error(`Cần đủ hai nhân vật "${attacker}" và "${defender}"`);
  let t=snap(this.p,at??this.cursor);

  // Ensure both characters face each other cleanly at start of exchange
  const fAtt=faceTarget(this.p,attacker,defender,t,{duration:.16});
  const fDef=faceTarget(this.p,defender,attacker,t,{duration:.16});
  if(defense==='block')applyPose(this.p,defender,'guard',t,{ease:'easeOut',ground:true});
  t=Math.max(fAtt.end,fDef.end);

  const meta=STRIKE_META[move]||STRIKE_META.punch;
  const moveOpts={side};
  if(move==='jump_punch'){
   moveOpts.height=Math.max(.22,parseLength(jumpHeight,.5));
   const curGap=horizDist(actorPos(this.p,attacker,t),actorPos(this.p,defender,t));
   moveOpts.distance=jumpDistance!==undefined?Math.max(.4,parseLength(jumpDistance,1.35)):Math.min(1.65,Math.max(.75,curGap*.46));
  }

  // Probe exact forward reach of this attacker & move!
  const probe=probeStrikeReach(attSpec,move,moveOpts);
  const defScale=defSpec.bodyScale||1;
  const targetKey=defense==='block'?'guard':(TARGET_MAP[target]?target:'chest');
  const tInfo=TARGET_MAP[targetKey](defender,probe.side);
  const stopDist=tInfo.stop*defScale;

  // Desired root-to-root distance at start of strike so striking limb lands right at target surface with a natural ~2cm reserve:
  const desiredGap=probe.forward+stopDist+(defense==='block'?.11*defScale:-.03*defScale);
  const curGap=horizDist(actorPos(this.p,attacker,t),actorPos(this.p,defender,t));

  // 1. Approach phase (run / dash / walk) if attacker is farther than desiredGap
  let tRunStart=t;
  if(approach&&approach!=='none'&&curGap>desiredGap+.18){
   const travel=curGap-desiredGap;
   const mName=approach==='dash'?'dash':approach==='walk'?'walk':'run';
   const rRun=applyMotion(this.p,attacker,mName,t,{
    distance:+travel.toFixed(4),
    speed:approachSpeed,
    note:`${attacker}: ${approach==='dash'?'bứt tốc':'chạy'} áp sát ${defender} (${formatScalar(travel,travel<1?'cm':'m')})`,
   });
   // Defender tracks attacker and raises guard while attacker rushes in
   if(defense==='block'){
    applyPose(this.p,defender,'block',snap(this.p,Math.max(t+.1,rRun.end-.18)),{ease:'easeOut',ground:true});
   }
   t=snap(this.p,rRun.end+.03);
  }else if(defense==='block'){
   applyPose(this.p,defender,'block',t,{ease:'easeOut',ground:true});
  }

  // If kick requires side stance, pivot 90° first
  if(meta.sideStance){
   const piv=faceTarget(this.p,attacker,defender,t,{offset:probe.side==='L'?-90:90,duration:.2});
   t=piv.end;
  }

  // 2. Strike execution
  const tStrikeStart=t;
  const strikeRes=applyMotion(this.p,attacker,move,tStrikeStart,{
   ...moveOpts,
   note:note||`${attacker}: ${MOTIONS[move]?.label||move} → ${defender} (${defense==='block'?'đỡ đòn':defense==='dodge'?'né đòn':'trúng '+target})`,
  });
  const tImpact=snap(this.p,tStrikeStart+probe.tHit);

  // 3. Defender synchronized defense + IK contact lock
  let ikReport=null,actualDisplacementM=0,blockedObstacle=null;
  const defStartBeforeHit=actorPos(this.p,defender,tStrikeStart).slice();
  let tReactionEnd=strikeRes.end;

  if(defense==='dodge'){
   const rDodge=applyMotion(this.p,defender,'dodge',snap(this.p,Math.max(0,tImpact-.26)),{
    side:probe.side==='R'?'L':'R',
    distance:.34,
    note:`${defender}: lách người né đòn`,
   });
   tReactionEnd=Math.max(tReactionEnd,rDodge.end);
  }else{
   if(defense==='block'){
    // Ensure tight block right up to impact
    applyPose(this.p,defender,'block',snap(this.p,Math.max(0,tImpact-.14)),{ease:'strike',ground:true});
   }
   // Clear any clip hold keys right after tImpact on the IK chain so reach() doesn't snap back in 1 frame (>2800°/s).
   const holdDur=Math.max(0,Math.min(.12,Number(hitstop)||0));
   const ikChain=probe.limb.endsWith('foot')?[probe.side+'_hip',probe.side+'_knee']:[probe.side+'_shoulder',probe.side+'_elbow'];
   for(const tr of this.p.tracks){
    if(tr.actor===attacker&&ikChain.includes(tr.joint)){
     tr.keys=tr.keys.filter(k=>k[0]<tImpact-1e-6||k[0]>tImpact+holdDur+.18);
    }
   }
   ikReport=reach(this.p,attacker,probe.limb,{actor:tInfo.actor,joint:tInfo.joint,offset:tInfo.offset},tImpact,{
    stop:+stopDist.toFixed(4),
    hold:holdDur,
    ease:'strike',
   });
   // Smoothly unwrap any post-impact recovery keys on ikChain so Euler angle stays continuous with the IK solution.
   for(const tr of this.p.tracks){
    if(tr.actor===attacker&&ikChain.includes(tr.joint)){
     for(let i=1;i<tr.keys.length;i++){
      if(tr.keys[i][0]>tImpact){
       tr.keys[i][1]=+(tr.keys[i][1]+Math.round((tr.keys[i-1][1]-tr.keys[i][1])/360)*360).toFixed(3);
      }
     }
    }
   }
   allowContact(this.p,{from:Math.max(0,tImpact-.1),to:tImpact+holdDur+.2,actors:[attacker,defender]});

   // 4. Defender reaction right after impact + hitstop
   const reactSpec=reaction||(defense==='block'?{type:'skid_back',distance:.15}:{type:'hit_stagger',distance:.55});
   if(reactSpec&&reactSpec.type!=='none'){
    const tReact=snap(this.p,tImpact+Math.max(1/this.p.fps,holdDur*.6));
    const pushDir=dirFromTo(actorPos(this.p,attacker,tImpact),actorPos(this.p,defender,tImpact));
    const rawDist=parseLength(reactSpec.distance,reactSpec.type==='knockback'?3.2:defense==='block'?.1:.55);
    const clamped=clampPathByObstacles(this.p,defender,tReact,pushDir,rawDist);
    const dist=clamped.distance;
    blockedObstacle=clamped.blockedBy;

    // Auto-grow floor if knockback pushes defender beyond current floor half-extent
    const defAfterEst=[defStartBeforeHit[0]+pushDir[0]*dist,0,defStartBeforeHit[2]+pushDir[2]*dist];
    const needHalfM=Math.max(Math.abs(defAfterEst[0]),Math.abs(defAfterEst[2]))+2.5;
    const curFloor=this.p.floorSizeCm||[1200,1,1200];
    if(needHalfM*200>curFloor[0]||needHalfM*200>curFloor[2]){
     const sideCm=Math.ceil(needHalfM*2)*100;
     setFloorCm(this.p,[Math.max(curFloor[0],sideCm),curFloor[1],Math.max(curFloor[2],sideCm)]);
    }

    // Ensure defender faces attacker so backward `-fwd` moves exactly along `pushDir`!
    const exactFaceYaw=+yawToward(actorPos(this.p,defender,tReact),actorPos(this.p,attacker,tReact)).toFixed(3);
    setKey(this.p,defender,'$root','yaw',tReact,exactFaceYaw,'hold');

    const rType=reactSpec.type;
    const unitHint=dist<1?'cm':'m';
    const rLabel=rType==='knockback'?`${defender}: bị đánh văng ${formatScalar(dist,unitHint)}`:rType==='skid_back'?`${defender}: thủ thế trượt lùi ${formatScalar(dist,unitHint)}`:rType==='fall'?`${defender}: trúng đòn ngã ngửa`:`${defender}: trúng đòn choáng lùi ${formatScalar(dist,unitHint)}`;
    const rRes=applyMotion(this.p,defender,rType,tReact,{
     distance:dist,
     ...(reactSpec.height!==undefined?{height:parseLength(reactSpec.height,.75)}:{}),
     note:rLabel+(blockedObstacle?` (chặn bởi ${blockedObstacle.name})`:''),
    });
    tReactionEnd=Math.max(tReactionEnd,rRes.end);
    const defEndPos=actorPos(this.p,defender,rRes.end);
    actualDisplacementM=+horizDist(defStartBeforeHit,defEndPos).toFixed(4);
   }
  }

  // Restore attacker facing if side-stance kick was used
  let tAttEnd=strikeRes.end;
  if(meta.sideStance){
   const rf=faceTarget(this.p,attacker,defender,tAttEnd,{duration:.22});
   tAttEnd=rf.end;
  }

  // 5. Optional attacker recoil / tactical retreat (e.g., stepping back after a blocked punch!)
  if(afterStrike&&afterStrike.type&&afterStrike.type!=='none'){
   const dist=parseLength(afterStrike.distance,1.2);
   const tAfter=snap(this.p,tAttEnd+.04);
   if(afterStrike.type==='retreat'){
    const rr=applyMotion(this.p,attacker,'walk',tAfter,{
     distance:-Math.abs(dist),
     speed:afterStrike.speed||1.75,
     note:afterStrike.note||`${attacker}: bật lùi giữ khoảng cách (${formatScalar(dist,dist<1?'cm':'m')})`,
    });
    tAttEnd=rr.end;
   }else if(afterStrike.type==='skid_back'){
    const rr=applyMotion(this.p,attacker,'skid_back',tAfter,{
     distance:Math.abs(dist),
     note:afterStrike.note||`${attacker}: dội lực trượt lùi ${formatScalar(dist,dist<1?'cm':'m')}`,
    });
    tAttEnd=rr.end;
   }
  }

  const endAll=Math.max(tAttEnd,tReactionEnd);
  this.actorEnd[attacker]=tAttEnd;
  this.actorEnd[defender]=tReactionEnd;
  this.cursor=endAll;
  this.beats.push({
   kind:'strike',
   attacker,
   defender,
   move,
   defense,
   from:tRunStart,
   strikeStart:tStrikeStart,
   impactTime:tImpact,
   to:endAll,
   ikErrorMm:ikReport?+(ikReport.error*1000).toFixed(2):0,
   defenderDisplacementM:actualDisplacementM,
   defenderDisplacementCm:+(actualDisplacementM*100).toFixed(2),
   blockedObstacle,
  });
  return this;
 }

 // Two characters clash fists / weapons in the middle, holding tension with subtle vibration,
 // then optionally blast both characters apart (`pushApart`: e.g. '2.5m' or '80cm')!
 clash({a,b,hold=.4,pushApart=0,at,note}={}){
  let t=snap(this.p,at??this.cursor);
  const posA=actorPos(this.p,a,t),posB=actorPos(this.p,b,t);
  const mid=[(posA[0]+posB[0])*.5,0,(posA[2]+posB[2])*.5];
  const gap=horizDist(posA,posB);
  if(gap>1.25){
   this.at(t).together(s=>{
    s.move(a,{mode:'dash',to:mid,stopAt:.58});
    s.move(b,{mode:'dash',to:mid,stopAt:.58});
   });
   t=this.cursor;
  }
  faceTarget(this.p,a,b,t,{duration:.12});
  faceTarget(this.p,b,a,t,{duration:.12});
  const tLock=snap(this.p,t+.14),tRelease=snap(this.p,tLock+Math.max(.18,Number(hold)||.4));
  applyPose(this.p,a,'punch',tLock,{ease:'strike',ground:true});
  applyPose(this.p,b,'punch',tLock,{ease:'strike',ground:true});
  const meet=[mid[0],1.32,mid[2]];
  reach(this.p,a,'R_hand',meet,tLock,{stop:.03,hold:tRelease-tLock,ease:'strike'});
  reach(this.p,b,'R_hand',meet,tLock,{stop:.03,hold:tRelease-tLock,ease:'strike'});
  allowContact(this.p,{from:tLock-.08,to:tRelease+.15,actors:[a,b]});
  addNote(this.p,{t:tLock,until:tRelease,actor:a,text:note||`${a} & ${b}: đọ lực giằng co`});

  let endT=tRelease;
  const apart=parseLength(pushApart,0);
  if(apart>.01){
   const rA=applyMotion(this.p,a,'skid_back',tRelease,{distance:apart,note:`${a}: bật lùi ${formatScalar(apart,apart<1?'cm':'m')}`});
   const rB=applyMotion(this.p,b,'skid_back',tRelease,{distance:apart,note:`${b}: bật lùi ${formatScalar(apart,apart<1?'cm':'m')}`});
   endT=Math.max(rA.end,rB.end);
  }
  this.actorEnd[a]=this.actorEnd[b]=endT;
  this.cursor=endT;
  this.beats.push({kind:'clash',a,b,from:t,impactTime:tLock,to:endT,pushApartM:apart});
  return this;
 }

 // Automatic action director camera: frames wide on approaches/knockbacks and medium-tight perpendicular on impacts!
 autoCamera({mode='combat_dynamic',azimuthBase=18,elevation=12}={}){
  this.p.cameraKeys=[];
  const actors=this.p.characters.map(c=>c.id);
  if(!actors.length)return this;
  const dur=+Math.max(1,this.cursor+.5).toFixed(2);
  this.p.duration=dur;

  // Compute perpendicular side angle from first two characters
  let baseAz=azimuthBase;
  if(this.p.characters.length>=2){
   const p0=actorPos(this.p,actors[0],0),p1=actorPos(this.p,actors[1],0);
   const lineAz=Math.atan2(p1[0]-p0[0],p1[2]-p0[2])/R;
   baseAz=lineAz-72; // 3/4 side view so horizontal runs, jumps, and 10cm skids read with maximum clarity!
  }
  frameCamera(this.p,{at:0,actors,azimuth:baseAz,elevation,ease:'smooth',padding:1.35});

  this.beats.forEach((b,idx)=>{
   if(b.kind==='strike'){
    const pre=Math.max(.05,b.strikeStart-.15);
    const imp=b.impactTime;
    const post=Math.min(this.p.duration,b.to);
    const swing=(idx%2===0?1:-1)*14;
    frameCamera(this.p,{at:pre,actors:[b.attacker,b.defender],azimuth:baseAz+swing*.5,elevation:10,ease:'easeInOut',padding:1.25});
    frameCamera(this.p,{at:imp,actors:[b.attacker,b.defender],azimuth:baseAz+swing,elevation:mode==='combat_dynamic'?7:11,ease:'easeOut',padding:1.18});
    frameCamera(this.p,{at:post,actors:[b.attacker,b.defender],azimuth:baseAz-swing*.4,elevation:13,ease:'easeInOut',padding:1.38});
   }else if(b.kind==='clash'){
    frameCamera(this.p,{at:b.impactTime,actors:[b.a,b.b],azimuth:baseAz+20,elevation:8,ease:'easeOut',padding:1.15});
    frameCamera(this.p,{at:b.to,actors:[b.a,b.b],azimuth:baseAz-10,elevation:14,ease:'easeInOut',padding:1.45});
   }
  });
  frameCamera(this.p,{at:this.p.duration,actors,azimuth:baseAz+6,elevation:14,ease:'easeInOut',padding:1.42});
  return this;
 }

 telemetry(){
  const rep=fullReport(this.p);
  return {
   durationS:this.p.duration,
   fps:this.p.fps,
   floorCm:this.p.floorSizeCm||[1200,1,1200],
   characters:this.p.characters.map(c=>({
    id:c.id,
    name:c.name||c.id,
    startM:actorPos(this.p,c.id,0).map(r3),
    endM:actorPos(this.p,c.id,this.p.duration).map(r3),
   })),
   beats:this.beats,
   validation:{
    errors:rep.summary.errors,
    warnings:rep.summary.warnings,
    issues:rep.motion.filter(m=>m.code!=='INTENDED_CONTACT'),
   },
  };
 }

 compile({tail=.5}={}){
  this.p.duration=+Math.max(1,this.cursor+tail).toFixed(2);
  if(!this.p.cameraKeys?.length)this.autoCamera();
  else this.p.cameraKeys=this.p.cameraKeys.map(k=>k[0]>this.p.duration?[this.p.duration,...k.slice(1)]:k).filter((k,i,a)=>!i||Math.abs(k[0]-a[i-1][0])>1e-6);
  const v=validate(this.p);
  if(v.errors.length)throw Error('Choreography lỗi dữ liệu: '+v.errors.join(' · '));
  return {project:this.p,telemetry:this.telemetry(),toString:()=>stringifyProject(this.p)};
 }
}

// Declarative JSON DSL runner: accepts { fps, floorCm, cast:[...], props:[...], world:[...], steps:[...], autoCamera:{...} }
export function compileChoreography(spec){
 if(!spec||typeof spec!=='object')throw Error('Choreography spec phải là object');
 const ch=new Choreographer({fps:spec.fps||30,duration:spec.duration||8,floorCm:spec.floorCm});
 for(const c of spec.cast||[])ch.cast(c.id,c);
 for(const w of spec.world||[])ch.world(w.kind,w);
 for(const pr of spec.props||[])ch.prop(pr.name,pr);
 const runStep=(target,s)=>{
  if(!s||typeof s!=='object')return;
  switch(s.op){
   case 'at':target.at(s.t??s.time);break;
   case 'wait':target.wait(s.seconds??s.duration??.3);break;
   case 'move':target.move(s.actor,s);break;
   case 'action':target.action(s.actor,s.move||s.name,s);break;
   case 'strike':target.strike(s);break;
   case 'clash':target.clash(s);break;
   case 'together':target.together(sub=>{for(const child of s.steps||[])runStep(sub,child)});break;
   default:throw Error('Choreography op không hợp lệ: '+s.op);
  }
 };
 for(const s of spec.steps||[])runStep(ch,s);
 if(spec.autoCamera!==false)ch.autoCamera(typeof spec.autoCamera==='object'?spec.autoCamera:{});
 return ch.compile({tail:spec.tail??.5});
}

// Safe evaluator for JavaScript choreography snippets pasted into the Studio's `</> AI Code` panel.
export function evaluateChoreographyCode(source){
 const code=String(source||'').trim();
 if(!code)throw Error('Chưa có mã kịch bản');
 // 1. Try pure JSON choreography spec first
 if(code.startsWith('{')){
  const parsed=JSON.parse(code);
  if(Array.isArray(parsed.steps)||Array.isArray(parsed.cast))return compileChoreography(parsed);
 }
 // 2. Execute pure JS snippet with Choreographer, compileChoreography, parseLength in scope (strip static import/export lines)
 const cleaned=code
  .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"]\s*;?\s*$/gm,'')
  .replace(/^\s*export\s+default\s+/gm,'return ');
 const fn=new Function('Choreographer','compileChoreography','parseLength',`"use strict";\n${cleaned}\n;if(typeof scene!=='undefined')return scene;if(typeof result!=='undefined')return result;`);
 const out=fn(Choreographer,compileChoreography,parseLength);
 if(out instanceof Choreographer)return out.compile();
 if(out?.project&&Array.isArray(out.project.characters))return out;
 if(out&&Array.isArray(out.characters)&&Array.isArray(out.tracks))return {project:out,telemetry:null};
 throw Error('Script cần trả về `scene` (từ `new Choreographer(...).compile()` hoặc `return ...`)');
}

// Built-in AI System Prompt template so any LLM generates 100% valid Choreography code on the first try!
export const AI_CHOREO_PROMPT=`Bạn đang viết code tạo animation 3D cho AI Motion Studio (Choreography-as-Code).
KHÔNG đoán góc khớp Euler hay tọa độ từng frame. Hãy viết đoạn code JavaScript ngắn gọn gán vào biến \`const scene = new Choreographer({ fps: 30 }) ... .compile();\`:

API có sẵn:
1. \`.cast(id, { name, desc, pos: [x, y, z], face: 'ID_khác', pose: 'guard'|'stand'|'sword_ready', color, bodyScale: 1, weapon: 'sword'|'katana'|'spear' })\`
2. \`.prop(name, { shape: 'wall'|'table'|'chair'|'crate'|'rock', pos: [x, 'ground', z], size: [rộng, cao, sâu], unit: 'cm'|'m'|'mm', terrain: false })\`
3. \`.world(kind, { x: 0, z: 0, scale: 1 })\` với kind: 'stairs' | 'platform' | 'ramp' | 'arena' | 'alley' | 'forest' | 'room' | 'arch'
4. \`.move(actor, { mode: 'walk'|'run'|'dash'|'retreat', toward: 'B', stopAt: '90cm', distance: '2m' })\`
5. \`.together(s => { s.move('A', ...); s.move('B', ...); })\` — chạy song song cùng lúc
6. \`.strike({
     attacker: 'A', defender: 'B',
     approach: 'run' | 'dash' | 'walk' | 'none',
     move: 'punch' | 'heavy_punch' | 'uppercut' | 'jump_punch' | 'kick' | 'swing_sword',
     side: 'R' | 'L',
     jumpHeight: '52cm',          // dùng khi move = 'jump_punch'
     target: 'chest' | 'head' | 'stomach' | 'guard',
     defense: 'hit' | 'block' | 'dodge',
     hitstop: 0.06,
     reaction: { type: 'skid_back' | 'knockback' | 'hit_stagger' | 'fall' | 'none', distance: '10cm', height: '75cm' },
     afterStrike: { type: 'retreat' | 'skid_back', distance: '2.1m' }
   })\`
7. \`.clash({ a: 'A', b: 'B', hold: 0.4, pushApart: '2m' })\` — 2 nhân vật đọ lực rồi bật ra xa
8. \`.action(actor, moveName, { side, distance, height, duration })\` & \`.wait(seconds)\`
9. \`.autoCamera({ mode: 'combat_dynamic' })\` và kết thúc bằng \`.compile()\`

Mọi thông số độ dài đều hiểu đơn vị đo trực tiếp: \`'10cm'\`, \`'52cm'\`, \`'2.5m'\`, \`'150mm'\`. Chỉ trả về khối code JavaScript.`;
