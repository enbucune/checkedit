import {writeRows} from './scoped-bake.js';
import {checkBudget} from './work-budget.js';
import {evalLocal,evalPose,fk,Q,V,SEG,lowestPoint,propTransform,propLowest,objectName,validate,BODY_JOINTS,actorTracks,contactAt,FOOT_BLEND,segDist} from './core.js';
import {maskIncludes,MASKS} from './animation-tools.js';
import {objectUnit,formatScalar} from './metric.js';

const rad=Math.PI/180,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>x*x*(3-2*x),near=(v,r)=>v+360*Math.round((r-v)/360);
function range(p,id,a,b,{bake=true}={}){if(!p.characters.some(c=>c.id===id)||![a,b].every(Number.isFinite)||a<0||b>p.duration||b<=a)throw Error('Chọn nhân vật và đoạn hợp lệ');let n=Math.ceil(p.duration*p.fps-1e-8);a=Math.round(a*p.fps)/p.fps;b=Math.abs(b-p.duration)<1e-8?p.duration:Math.min(p.duration,Math.round(b*p.fps)/p.fps);if(b<=a)throw Error('Đoạn quá ngắn');if(bake)checkBudget(p,'frames',Math.ceil((b-a)*p.fps)+1);return {a,b,n}}
// Preserve original off-grid key times in addition to frame samples.
function bake(p,id,r,channels,fn){let times=new Set([r.a,r.b]);for(let i=Math.ceil(r.a*p.fps-1e-8);i<=Math.floor(r.b*p.fps+1e-8);i++)times.add(Math.min(i/p.fps,p.duration));let names=new Set(channels.map(x=>x.join('|')));for(let tr of p.tracks)if(tr.actor===id&&names.has(tr.joint+'|'+tr.axis))for(let k of tr.keys)if(k[0]>=r.a&&k[0]<=r.b)times.add(k[0]);let ts=[...times].sort((a,b)=>a-b);checkBudget(p,'keys',ts.length*channels.length);return writeRows(p,id,{...r,ts},channels,ts.map(t=>fn(evalLocal(p,id,t),t)))}
function nearestEuler(q,ref){let a=Q.toEuler(q).map(v=>v/rad),candidates=[a,[a[0]+180,180-a[1],a[2]+180]].map(x=>x.map((v,i)=>near(v,ref[i])));return candidates.sort((a,b)=>a.reduce((s,v,i)=>s+(v-ref[i])**2,0)-b.reduce((s,v,i)=>s+(v-ref[i])**2,0))[0]}

export function blendBridge(p,id,a,b,{mask='all',root=false}={}){let r=range(p,id,a,b);if(!Object.hasOwn(MASKS,mask))throw Error('Vùng không hợp lệ');let joints=BODY_JOINTS.filter(n=>maskIncludes(mask,n)),A=evalLocal(p,id,r.a),B=evalLocal(p,id,r.b),ch=joints.flatMap(n=>[...'xyz'].map(ax=>[n,ax]));if(root||mask==='root')ch.push(...['x','y','z'].map(ax=>['$root',ax]),['$root','yaw']);let prev={},prevYaw=A.yaw;return bake(p,id,r,ch,(l,t)=>{if(t<=r.a){for(let j of joints)prev[j]=l.rot[j]||[0,0,0];prevYaw=l.yaw;return l}let inside=t<=r.b,u=smooth(clamp((t-r.a)/(r.b-r.a)));for(let j of joints){let x=A.rot[j]||[0,0,0],y=B.rot[j]||[0,0,0],cur=l.rot[j]||[0,0,0],q=inside?Q.slerp(Q.euler(...x.map(v=>v*rad)),Q.euler(...y.map(v=>v*rad)),u):Q.euler(...cur.map(v=>v*rad));let v=nearestEuler(q,prev[j]||x);l.rot[j]=v;prev[j]=v}if(root||mask==='root'){if(inside){l.pos=V.lerp(A.pos,B.pos,u);l.yaw=A.yaw+(near(B.yaw,A.yaw)-A.yaw)*u}else l.yaw=near(l.yaw,prevYaw);prevYaw=l.yaw}return l})}

function intended(p,id,t,other){return (p.intendedContacts||[]).some(k=>t>=k.from-1e-9&&t<=k.to+1e-9&&(!k.actors||k.actors.includes(id)&&(!other||k.actors.includes(other))))}

// Extended anatomy capsules: full body + distal palms, scaled by both bodyScale and bodyProportions.
const COLLISION_SEG=[...SEG,['L_wrist','L_finger2_2',.028],['R_wrist','R_finger2_2',.028]];
function segPropScale(j,bp){
 if(!bp)return 1;
 if(j==='hips')return bp.pelvis??1;
 if(j==='spine'||j==='chest')return bp.torso??1;
 if(j==='neck')return bp.neck??1;
 if(j==='head')return bp.head??1;
 if(/_shoulder$/.test(j))return bp.upperArm??1;
 if(/_elbow$/.test(j))return bp.forearm??1;
 if(/_wrist$/.test(j))return bp.hand??1;
 if(/_hip$/.test(j))return bp.thigh??1;
 if(/_knee$/.test(j))return bp.shin??1;
 if(/_ankle$/.test(j))return bp.foot??1;
 return 1;
}
function segRadius(seg,w){return seg[2]*(w.bodyScale||1)*segPropScale(seg[0],w.bodyProportions)}

// Compound OBB decomposition for hollow furniture & shaped structures so sitting on chairs
// or putting legs under tables does not trigger false solid-bounding-box collisions.
export function objectColliders(o,tf){
 const sx=Math.abs(tf.size[0]),sy=Math.abs(tf.size[1]),sz=Math.abs(tf.size[2]),q=tf.q,p=tf.pos;
 const sub=(lx,ly,lz,wx,wy,wz,part)=>({
  pos:V.add(p,Q.rot(q,[lx*sx,ly*sy,lz*sz])),
  q,
  size:[Math.max(1e-4,wx*sx),Math.max(1e-4,wy*sy),Math.max(1e-4,wz*sz)],
  part
 });
 switch(o?.shape){
  case 'table':
   return [
    sub(0,.44,0,1,.12,1,'mặt bàn'),
    sub(-.41,-.06,-.42,.1,.88,.12,'chân bàn'),
    sub(.41,-.06,-.42,.1,.88,.12,'chân bàn'),
    sub(-.41,-.06,.42,.1,.88,.12,'chân bàn'),
    sub(.41,-.06,.42,.1,.88,.12,'chân bàn'),
   ];
  case 'chair':
   return [
    sub(0,0,0,.98,.1,.98,'mặt ghế'),
    sub(0,.275,-.44,.98,.45,.12,'lưng ghế'),
    sub(-.4,-.275,-.42,.12,.45,.12,'chân ghế'),
    sub(.4,-.275,-.42,.12,.45,.12,'chân ghế'),
    sub(-.4,-.275,.42,.12,.45,.12,'chân ghế'),
    sub(.4,-.275,.42,.12,.45,.12,'chân ghế'),
   ];
  case 'house':
   return [
    sub(0,-.175,0,.96,.65,.8,'thân nhà'),
    sub(0,.28,0,.72,.32,.86,'mái nhà'),
   ];
  case 'tree':
   return [
    sub(0,-.2,0,.14,.6,.14,'thân cây'),
    sub(0,.22,0,.78,.48,.65,'tán cây'),
   ];
  default:
   return [{pos:p,q,size:[Math.max(1e-4,sx),Math.max(1e-4,sy),Math.max(1e-4,sz)],part:'khối'}];
 }
}

// Fast scalar Capsule-vs-OBB solver returning { depth, clearance, point, normal } in world space.
// Zero array allocations inside the 18-step convex minimization loop.
export function capsuleBoxContact(a,b,r,tf){
 const inv=Q.inv(tf.q),x=Q.rot(inv,V.sub(a,tf.pos)),y=Q.rot(inv,V.sub(b,tf.pos));
 const hx=Math.abs(tf.size[0])*.5,hy=Math.abs(tf.size[1])*.5,hz=Math.abs(tf.size[2])*.5;
 if(Math.min(x[0],y[0])>hx+r||Math.max(x[0],y[0])<-hx-r||Math.min(x[1],y[1])>hy+r||Math.max(x[1],y[1])<-hy-r||Math.min(x[2],y[2])>hz+r||Math.max(x[2],y[2])<-hz-r)return null;
 const dx=y[0]-x[0],dy=y[1]-x[1],dz=y[2]-x[2];
 const sdf=u=>{
  const px=Math.abs(x[0]+dx*u)-hx,py=Math.abs(x[1]+dy*u)-hy,pz=Math.abs(x[2]+dz*u)-hz;
  const ox=px>0?px:0,oy=py>0?py:0,oz=pz>0?pz:0;
  const mx=px>py?(px>pz?px:pz):(py>pz?py:pz);
  return Math.hypot(ox,oy,oz)+(mx<0?mx:0);
 };
 let lo=0,hi=1;
 for(let i=0;i<18;i++){
  const u=(2*lo+hi)/3,v=(lo+2*hi)/3;
  if(sdf(u)<sdf(v))hi=v;else lo=u;
 }
 let bestU=0,bestD=sdf(0),d1=sdf(1),dm=sdf((lo+hi)*.5);
 if(d1<bestD){bestD=d1;bestU=1}
 if(dm<bestD){bestD=dm;bestU=(lo+hi)*.5}
 const lx=x[0]+dx*bestU,ly=x[1]+dy*bestU,lz=x[2]+dz*bestU;
 const cx=Math.max(-hx,Math.min(hx,lx)),cy=Math.max(-hy,Math.min(hy,ly)),cz=Math.max(-hz,Math.min(hz,lz));
 let nx=lx-cx,ny=ly-cy,nz=lz-cz,nl=Math.hypot(nx,ny,nz);
 let bx=cx,by=cy,bz=cz;
 if(nl>1e-9){nx/=nl;ny/=nl;nz/=nl}else{
  const gx=hx-Math.abs(lx),gy=hy-Math.abs(ly),gz=hz-Math.abs(lz);
  if(gx<=gy&&gx<=gz){nx=lx>=0?1:-1;ny=0;nz=0;bx=nx*hx}
  else if(gy<=gz){nx=0;ny=ly>=0?1:-1;nz=0;by=ny*hy}
  else{nx=0;ny=0;nz=lz>=0?1:-1;bz=nz*hz}
 }
 const normal=Q.rot(tf.q,[nx,ny,nz]),point=V.add(tf.pos,Q.rot(tf.q,[bx,by,bz]));
 return {depth:r-bestD,clearance:bestD-r,point,normal};
}

function capsuleObjectContact(a,b,r,o,tf,segLabel=''){
 let best=null;
 const isFoot=/_ankle→|_toe/.test(segLabel);
 for(const col of objectColliders(o,tf)){
  const c=capsuleBoxContact(a,b,r,col);
  if(!c)continue;
  // Feet resting on top of terrain (stairs/platforms/ramps) within 2 cm are ground support, not collisions.
  if(o?.terrain&&isFoot&&c.normal[1]>.82&&c.depth<=.02)continue;
  if(!best||c.depth>best.depth)best={...c,part:col.part};
 }
 return best;
}

// 15-axis Separating Axis Theorem (SAT) for 3D OBB vs OBB (weapon clash, prop vs wall/table, structure overlap).
export function obbOverlap(tfA,tfB){
 const uA=[[1,0,0],[0,1,0],[0,0,1]].map(a=>Q.rot(tfA.q,a));
 const uB=[[1,0,0],[0,1,0],[0,0,1]].map(a=>Q.rot(tfB.q,a));
 const eA=tfA.size.map(v=>Math.max(1e-4,Math.abs(v)*.5)),eB=tfB.size.map(v=>Math.max(1e-4,Math.abs(v)*.5));
 const d=V.sub(tfA.pos,tfB.pos);
 if(Math.hypot(d[0],d[1],d[2])>Math.hypot(...eA)+Math.hypot(...eB))return null;
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const axes=[...uA,...uB];
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const c=cross(uA[i],uB[j]),l=Math.hypot(c[0],c[1],c[2]);
  if(l>1e-5)axes.push([c[0]/l,c[1]/l,c[2]/l]);
 }
 let minOverlap=Infinity,bestAxis=[0,1,0];
 for(const ax of axes){
  const rA=eA[0]*Math.abs(V.dot(uA[0],ax))+eA[1]*Math.abs(V.dot(uA[1],ax))+eA[2]*Math.abs(V.dot(uA[2],ax));
  const rB=eB[0]*Math.abs(V.dot(uB[0],ax))+eB[1]*Math.abs(V.dot(uB[1],ax))+eB[2]*Math.abs(V.dot(uB[2],ax));
  const dist=V.dot(d,ax),overlap=rA+rB-Math.abs(dist);
  if(overlap<=0)return null;
  if(overlap<minOverlap){minOverlap=overlap;bestAxis=dist>=0?ax:[-ax[0],-ax[1],-ax[2]]}
 }
 // Contact point approximated midway between the two penetrating support planes along bestAxis.
 const pA=V.sub(tfA.pos,V.mul(bestAxis,Math.max(0,(eA[0]*Math.abs(V.dot(uA[0],bestAxis))+eA[1]*Math.abs(V.dot(uA[1],bestAxis))+eA[2]*Math.abs(V.dot(uA[2],bestAxis)))-minOverlap*.5)));
 return {depth:minOverlap,point:pA,normal:bestAxis};
}

function objectObjectContact(oA,tfA,oB,tfB){
 let best=null;
 for(const cA of objectColliders(oA,tfA))for(const cB of objectColliders(oB,tfB)){
  const hit=obbOverlap(cA,cB);
  if(hit&&(!best||hit.depth>best.depth))best={...hit,partA:cA.part,partB:cB.part};
 }
 return best;
}

// Segment-segment closest points for accurate 3D contact point & normal between character limbs.
function segContact(p1,q1,r1,p2,q2,r2){
 const d1=V.sub(q1,p1),d2=V.sub(q2,p2),r=V.sub(p1,p2);
 const a=V.dot(d1,d1),e=V.dot(d2,d2),f=V.dot(d2,r);
 let s=0,t=0;
 if(a>=1e-9||e>=1e-9){
  if(a<1e-9)t=clamp(f/e);
  else{
   const c=V.dot(d1,r);
   if(e<1e-9)s=clamp(-c/a);
   else{
    const b=V.dot(d1,d2),den=a*e-b*b;
    s=den>1e-12?clamp((b*f-c*e)/den):0;
    t=(b*s+f)/e;
    if(t<0){t=0;s=clamp(-c/a)}else if(t>1){t=1;s=clamp((b-c)/a)}
   }
  }
 }
 const c1=V.add(p1,V.mul(d1,s)),c2=V.add(p2,V.mul(d2,t)),diff=V.sub(c1,c2),dist=V.len(diff);
 const normal=dist>1e-8?V.mul(diff,1/dist):[0,1,0];
 return {depth:r1+r2-dist,clearance:dist-r1-r2,point:V.lerp(c1,c2,.5),normal};
}

const active=(p,id,t)=>(p.livePins||[]).filter(c=>c.actor===id&&t>=c.from&&t<=c.to&&(c.fade===0||Math.min(t-c.from,c.to-t)>1e-8));
function footActive(p,id,t){let c=actorTracks(p,id).contacts;return ['L','R'].some(s=>{let st=c[s]&&contactAt(c[s].keys,t);return st&&(st.on||t-st.release<FOOT_BLEND)})}

function context(p,id,t){
 const allProps=(p.objects||[]).map((o,i)=>({i,o,tf:propTransform(p,i,t),pins:active(p,id,t).filter(c=>c.reference?.kind==='object'&&c.reference.index===i)}));
 return {
  p,id,t,
  others:p.characters.filter(c=>c.id!==id&&!intended(p,id,t,c.id)).map(c=>({id:c.id,w:fk(evalPose(p,c.id,t)),allowed:active(p,id,t).filter(pin=>pin.reference?.kind==='actor'&&pin.reference.actor===c.id)})),
  props:allProps.filter(({tf})=>tf.held?.to!==id),
  heldProps:allProps.filter(({tf})=>tf.held?.to===id),
 };
}
const segmentName=s=>s[0]+'→'+s[1];

// Only distal limb vs remote anatomy pairs: adjacent capsules overlap by design.
function selfHits(w){
 let out=[];
 for(let i=0;i<SEG.length;i++)for(let j=i+1;j<SEG.length;j++){
  let A=SEG[i],B=SEG[j];
  let distal=s=>/_elbow$|_ankle$/.test(s[0]),torso=s=>['hips','spine','chest','head'].includes(s[0]),side=s=>/^[LR]_/.test(s[0])?s[0][0]:'';
  if(!(distal(A)&&torso(B)||distal(B)&&torso(A)||distal(A)&&distal(B)&&side(A)!==side(B)))continue;
  let s=w.bodyScale||1,c=segContact(w.pos[A[0]],w.pos[A[1]],segRadius(A,w),w.pos[B[0]],w.pos[B[1]],segRadius(B,w));
  if(c.depth>.025*s)out.push({kind:'self',target:segmentName(B),joint:segmentName(A),depth:c.depth,point:c.point,normal:c.normal});
 }
 return out;
}

function hits(w,ctx,{self=false}={}){
 let out=[],low=lowestPoint(w);
 if(low<-.005){
  let footMid=V.lerp(w.pos.L_ankle,w.pos.R_ankle,.5);
  out.push({kind:'floor',depth:-low,point:[footMid[0],0,footMid[2]],normal:[0,1,0]});
 }
 // 1. Character body vs other characters
 for(let o of ctx.others){
  let best=null,joint='',otherJoint='';
  for(let A of COLLISION_SEG)for(let B of COLLISION_SEG){
   if(o.allowed.some(c=>A.includes(c.joint)&&B.includes(c.reference.joint)))continue;
   let c=segContact(w.pos[A[0]],w.pos[A[1]],segRadius(A,w),o.w.pos[B[0]],o.w.pos[B[1]],segRadius(B,o.w));
   if(c.depth>(best?.depth??0)){best=c;joint=segmentName(A);otherJoint=segmentName(B)}
  }
  if(best&&best.depth>.005)out.push({kind:'actor',target:o.id,depth:best.depth,joint,otherJoint,point:best.point,normal:best.normal});
 }
 // 2. Character body vs objects / structures / props held by others
 for(let {i,o,tf,pins} of ctx.props){
  if(tf.held?.to&&intended(ctx.p,ctx.id,ctx.t,tf.held.to))continue;
  let best=null,joint='';
  for(let A of COLLISION_SEG){
   if(pins.some(c=>A.includes(c.joint)))continue;
   let label=segmentName(A),c=capsuleObjectContact(w.pos[A[0]],w.pos[A[1]],segRadius(A,w),o,tf,label);
   if(c&&c.depth>(best?.depth??0)){best=c;joint=label}
  }
  if(best&&best.depth>.015)out.push({kind:'object',target:i,depth:best.depth,joint,part:best.part,unit:objectUnit(o),point:best.point,normal:best.normal});
 }
 // 3. Props/weapons currently HELD by this character vs floor, other characters, and other objects/structures/weapons!
 for(let {i,o,tf} of ctx.heldProps){
  const propLabel=objectName(o,i),u=objectUnit(o);
  const pLow=propLowest(tf);
  if(pLow<-.015)out.push({kind:'floor',depth:-pLow,viaProp:i,joint:propLabel,unit:u,point:[tf.pos[0],0,tf.pos[2]],normal:[0,1,0]});
  for(let other of ctx.others){
   let best=null,otherJoint='';
   for(let B of COLLISION_SEG){
    let bLabel=segmentName(B),c=capsuleObjectContact(other.w.pos[B[0]],other.w.pos[B[1]],segRadius(B,other.w),o,tf,bLabel);
    if(c&&c.depth>(best?.depth??0)){best=c;otherJoint=bLabel}
   }
   if(best&&best.depth>.008){
    // Normal from capsuleObjectContact points out of prop toward other; invert so it pushes holder away from other.
    const n=[-best.normal[0],-best.normal[1],-best.normal[2]];
    if(!out.some(x=>x.kind==='actor'&&x.target===other.id&&x.depth>=best.depth))
     out.push({kind:'actor',target:other.id,viaProp:i,joint:propLabel,otherJoint,unit:u,depth:best.depth,point:best.point,normal:n});
   }
  }
  for(let {i:j,o:oB,tf:tfB} of ctx.props){
   if(tfB.held?.to&&intended(ctx.p,ctx.id,ctx.t,tfB.held.to))continue;
   let hit=objectObjectContact(o,tf,oB,tfB);
   if(hit&&hit.depth>.008)out.push({kind:'object',target:j,viaProp:i,joint:propLabel,part:hit.partB,unit:objectUnit(oB),depth:hit.depth,point:hit.point,normal:hit.normal});
  }
 }
 return self?out.concat(selfHits(w)):out;
}

export function collisionAt(p,id,t,{self=true}={}){let l=evalPose(p,id,t);if(!l)throw Error('Chọn nhân vật');return hits(fk(l),context(p,id,t),{self})}

// Unified whole-scene collision & clearance query (characters, held weapons, props, furniture, and architectural structures).
export function sceneCollisionsAt(p,t,{self=true}={}){
 if(!p||!Number.isFinite(t))return [];
 const list=[],seenPairs=new Set();
 for(const c of p.characters||[]){
  for(const h of collisionAt(p,c.id,t,{self})){
   if(h.kind==='actor'){
    const key=[c.id,h.target].sort().join('|')+'|'+(h.viaProp??'body');
    if(seenPairs.has(key))continue;
    seenPairs.add(key);
   }
   const u=h.unit||'cm';
   const who=h.viaProp!=null?`${c.id} (${h.joint})`:c.id;
   const what=h.kind==='floor'?'Sàn':h.kind==='self'?`Tự xuyên (${h.joint} ↔ ${h.target})`:h.kind==='actor'?`${h.target}${h.otherJoint?' ('+h.otherJoint+')':''}`:`${objectName(p.objects[h.target],h.target)}${h.part&&h.part!=='khối'?' · '+h.part:''}`;
   list.push({...h,actor:c.id,depthCm:+(h.depth*100).toFixed(2),formattedDepth:formatScalar(h.depth,u),label:`${who} ↔ ${what}: ${formatScalar(h.depth,u)}`});
  }
 }
 // Free object vs floor & free object vs object (skip static environment pairs unless at least one is animated or non-terrain prop)
 const objs=(p.objects||[]).map((o,i)=>({i,o,tf:propTransform(p,i,t),animated:p.tracks.some(tr=>tr.actor==='@object:'+i&&(tr.axis==='attach'||tr.keys.length>1))}));
 for(let a=0;a<objs.length;a++){
  const A=objs[a];
  if(!A.tf.held&&A.o.shape!=='floor'){
   const low=propLowest(A.tf);
   if(low<-.015){
    const u=objectUnit(A.o);
    list.push({kind:'prop-floor',objectIndex:A.i,target:'floor',depth:-low,depthCm:+(-low*100).toFixed(2),unit:u,formattedDepth:formatScalar(-low,u),point:[A.tf.pos[0],0,A.tf.pos[2]],normal:[0,1,0],label:`${objectName(A.o,A.i)} ↔ Sàn: ${formatScalar(-low,u)}`});
   }
  }
  for(let b=a+1;b<objs.length;b++){
   const B=objs[b];
   // Held props were already checked via their holder; skip pure terrain-terrain architectural stair steps.
   if(A.tf.held||B.tf.held||(A.o.terrain&&B.o.terrain)||(A.o.structure&&A.o.structure===B.o.structure&&!A.animated&&!B.animated)||A.o.shape==='floor'||B.o.shape==='floor')continue;
   const hit=objectObjectContact(A.o,A.tf,B.o,B.tf);
   if(hit&&hit.depth>.012){
    const u=objectUnit(A.o);
    list.push({kind:'prop-object',objectIndex:A.i,otherObjectIndex:B.i,target:B.i,depth:hit.depth,depthCm:+(hit.depth*100).toFixed(2),unit:u,formattedDepth:formatScalar(hit.depth,u),point:hit.point,normal:hit.normal,label:`${objectName(A.o,A.i)} ↔ ${objectName(B.o,B.i)}: ${formatScalar(hit.depth,u)}`});
   }
  }
 }
 return list.sort((a,b)=>b.depth-a.depth);
}

export function scanSceneCollisions(p,a,b,{substeps=1}={}){
 if(![a,b].every(Number.isFinite)||a<0||b>p.duration||b<=a)throw Error('Khoảng thời gian quét không hợp lệ');
 if(![1,2,4].includes(substeps))throw Error('Mật độ mẫu không hợp lệ');
 a=Math.round(a*p.fps)/p.fps;b=Math.abs(b-p.duration)<1e-8?p.duration:Math.min(p.duration,Math.round(b*p.fps)/p.fps);
 const count=Math.ceil((b-a)*p.fps*substeps-1e-8);checkBudget(p,'frames',(count+1)*Math.max(1,p.characters.length));
 let runs=new Map(),events=[],frames=0,worst=0;
 for(let i=0;i<=count;i++){
  let t=Math.min(b,a+i/(p.fps*substeps)),hh=sceneCollisionsAt(p,t),keys=new Set();
  if(hh.length)frames++;
  for(let h of hh){
   let k=[h.kind,h.actor??h.objectIndex,h.target,h.viaProp??''].join('|');keys.add(k);
   let v=runs.get(k);
   if(v){v.to=t;if(h.depth>v.depth){Object.assign(v,h);v.peakTime=t}}
   else runs.set(k,{...h,from:t,to:t,peakTime:t});
   worst=Math.max(worst,h.depth);
  }
  for(let [k,v] of runs)if(!keys.has(k)){events.push(v);runs.delete(k)}
 }
 events.push(...runs.values());
 return {samples:count+1,frames,worst,events:events.sort((x,y)=>x.from-y.from||y.depth-x.depth)};
}

export function scanCollisionRange(p,id,a,b,{substeps=1}={}){let r=range(p,id,a,b,{bake:false});if(![1,2,4].includes(substeps))throw Error('Mật độ mẫu không hợp lệ');let count=Math.ceil((r.b-r.a)*p.fps*substeps-1e-8);checkBudget(p,'frames',count+1);let runs=new Map(),events=[],frames=0,worst=0;for(let i=0;i<=count;i++){let t=Math.min(r.b,r.a+i/(p.fps*substeps)),hh=collisionAt(p,id,t),keys=new Set();if(hh.length)frames++;for(let h of hh){let k=[h.kind,h.target,h.kind==='self'?h.joint:'',h.viaProp??''].join('|');keys.add(k);let v=runs.get(k);if(v){v.to=t;if(h.depth>v.depth){Object.assign(v,h);v.peakTime=t}}else runs.set(k,{...h,from:t,to:t,peakTime:t});worst=Math.max(worst,h.depth)}for(let [k,v] of runs)if(!keys.has(k)){events.push(v);runs.delete(k)}}events.push(...runs.values());return {samples:count+1,frames,worst,events:events.sort((a,b)=>a.from-b.from||b.depth-a.depth)}}

export function bakeAvoidance(p,id,a,b,{maxShift=.2,fade=.15}={}){
 let r=range(p,id,a,b);checkBudget(p,'frames',Math.ceil((r.b-r.a)*p.fps)+1);
 if(!Number.isFinite(maxShift)||maxShift<=0||maxShift>.5||!Number.isFinite(fade)||fade<0)throw Error('Thông số không hợp lệ');
 let skipped=0,remaining=0,worst=0,changed=0,rows=[];
 const score=hh=>hh.reduce((s,h)=>s+h.depth*h.depth,0);
 const shiftCtx=(ctx,d)=>({...ctx,heldProps:ctx.heldProps.map(hp=>({...hp,tf:{...hp.tf,pos:V.add(hp.tf.pos,d)}}))});
 const shift=(w,d)=>({...w,pos:Object.fromEntries(Object.entries(w.pos).map(([j,v])=>[j,V.add(v,d)]))});
 for(let i=Math.round(r.a*p.fps);i<=Math.ceil(r.b*p.fps-1e-8);i++){
  let t=Math.min(i/p.fps,r.b),ctx=context(p,id,t),w=fk(evalPose(p,id,t)),orig=hits(w,ctx);
  let locked=footActive(p,id,t)||active(p,id,t).length>0||intended(p,id,t),cap=locked?0:maxShift*(fade?smooth(clamp(Math.min(t-r.a,r.b-t)/fade)):1),delta=[0,0,0],best=score(orig);
  if(locked&&orig.length)skipped++;
  if(orig.length&&cap>0){
   let lift=Math.min(cap,Math.max(0,-lowestPoint(w))),candidates=[[0,lift,0]];
   // Normal-guided push-out candidates first, then 16-angle ring search.
   for(let h of orig){
    if(h.normal){
     let nx=h.normal[0],nz=h.normal[2],nl=Math.hypot(nx,nz);
     if(nl>1e-5)for(let mul of [1,1.25]){
      let dist=Math.min(cap,Math.max(.02,h.depth*mul)),up=Math.min(lift,cap),rem=Math.sqrt(Math.max(0,cap*cap-up*up)),stepH=Math.min(dist,rem);
      candidates.push([nx/nl*stepH,up,nz/nl*stepH]);
     }
    }
   }
   for(let k=0;k<16;k++)for(let f of [.5,1]){let ang=k*Math.PI/8,d=cap*f,up=Math.min(lift,d),h=Math.sqrt(Math.max(0,d*d-up*up));candidates.push([Math.cos(ang)*h,up,Math.sin(ang)*h])}
   for(let d of candidates){let h=hits(shift(w,d),shiftCtx(ctx,d)),s=score(h)+.002*V.dot(d,d);if(s<best-1e-10){best=s;delta=d}}
  }
  rows.push({t,w,ctx,orig,cap,delta});
 }
 // Smooth the root correction over three samples, never making the original collision worse.
 for(let i=0;i<rows.length;i++){
  let row=rows[i],avg=V.mul(V.add(V.add(rows[i-1]?.delta||[0,0,0],V.mul(row.delta,2)),rows[i+1]?.delta||[0,0,0]),.25),len=V.len(avg);
  if(len>row.cap)avg=V.mul(avg,row.cap/len);
  let h=hits(shift(row.w,avg),shiftCtx(row.ctx,avg)),raw=hits(shift(row.w,row.delta),shiftCtx(row.ctx,row.delta));
  let d=score(h)<=score(raw)+1e-7&&score(h)<=score(row.orig)+1e-9?avg:row.delta;
  row.final=d;if(V.len(d)>1e-8)changed++;
  let result=hits(shift(row.w,d),shiftCtx(row.ctx,d));if(result.length)remaining++;for(let x of result)worst=Math.max(worst,x.depth);
 }
 let q=bake(p,id,r,[...'xyz'].map(ax=>['$root',ax]),(l,t)=>{if(t<r.a-1e-9||t>r.b+1e-9)return l;let i=Math.min(rows.length-1,Math.max(0,Math.floor((t-r.a)*p.fps+1e-8))),a=rows[i],b=rows[Math.min(i+1,rows.length-1)],u=b.t>a.t?clamp((t-a.t)/(b.t-a.t)):0;l.pos=V.add(l.pos,V.lerp(a.final,b.final,u));return l});
 remaining=0;worst=0;for(let row of rows){let hh=collisionAt(q,id,row.t,{self:false});if(hh.length)remaining++;for(let h of hh)worst=Math.max(worst,h.depth)}
 return {project:q,changed,skipped,remaining,worst};
}

// Candidate local pose scoring for the joint-level repair tool.
export function collisionPose(p,id,t,local){return hits(fk(local),context(p,id,t),{self:true})}
