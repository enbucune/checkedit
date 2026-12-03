// Optional real rigid-body simulation using Rapier WASM. Scene-v2 keyframe conversion.
import {RIG,BODY_JOINTS,Q,V,fk,evalLocal,evalPose,propTransform,jointLimit,lowestPoint,actorTracks,contactAt,FOOT_BLEND} from './core.js?v=1.0.0-rc.20.1';
import {interval,groundHeight,writeRows} from './studio-motion.js?v=1.0.0-rc.20.1';
import {checkBudget} from './work-budget.js';
const URL='https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.17.3/+esm',rad=Math.PI/180, axes=['x','y','z'];
const vec=([x,y,z])=>({x,y,z}),quat=([x,y,z,w])=>({x,y,z,w}),arr=v=>[v.x,v.y,v.z],qa=q=>[q.x,q.y,q.z,q.w],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rig=RIG.filter(([j])=>BODY_JOINTS.includes(j)),children=new Map(rig.map(([j])=>[j,rig.filter(([,p])=>p===j)]));
const radius=j=>/hips|chest/.test(j)?.105:/head/.test(j)?.095:/spine/.test(j)?.085:/hip|knee/.test(j)?.065:/ankle/.test(j)?.055:.042;
const mass=j=>/hips|chest/.test(j)?10:/spine/.test(j)?5:/head/.test(j)?4:/hip/.test(j)?5:/knee/.test(j)?3:/shoulder/.test(j)?2:1;
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
export function torqueError(current,target){let q=Q.mul(target,Q.inv(current));if(q[3]<0)q=q.map(x=>-x);let n=Math.hypot(...q.slice(0,3));return n<1e-8?[0,0,0]:V.mul(q.slice(0,3),2*Math.atan2(n,clamp(q[3],-1,1))/n)}
export async function loadRapier(){let mod;try{mod=await import(URL);let api=mod.default||mod;await api.init();return api}catch(e){throw Error('Không tải được Rapier WASM: '+e.message+' · dùng Active Ragdoll cũ hoặc thử lại khi có mạng')}}
function protect(p,id,t){let c=actorTracks(p,id).contacts;return ['L','R'].some(s=>{let v=c[s]&&contactAt(c[s].keys,t);return v&&(v.on||t-v.release<FOOT_BLEND)})}
function addBody(R,world,j,w,dynamic){let desc=dynamic?R.RigidBodyDesc.dynamic():R.RigidBodyDesc.kinematicPositionBased();desc.setTranslation(...w.pos[j]).setRotation(quat(w.q[j]));if(dynamic)desc.setLinearDamping(.15).setAngularDamping(.5).setCcdEnabled(true);let body=world.createRigidBody(desc),ch=children.get(j),r=radius(j),off=ch.find(([n])=>/spine|chest|neck|head|elbow|forearm|wrist|knee|ankle/.test(n))?.[2]||ch[0]?.[2];let cd;if(off&&V.len(off)>2*r){cd=R.ColliderDesc.capsule(Math.max(.005,V.len(off)/2-r),r).setTranslation(...V.mul(off,.5)).setRotation(quat(Q.fromUnit([0,1,0],V.norm(off))))}else cd=R.ColliderDesc.ball(r);cd.setFriction(.8).setRestitution(.08).setMass(mass(j));world.createCollider(cd,body);return body}
export async function rigidRagdoll(p,id,a,b,{impulse=140,direction=0,vertical=0,drive=.35,damping=6,recovery=.4,hit='chest',gravity=9.81,substeps=120,iterations=8}={},api=null){
 let r=interval(p,id,a,b);checkBudget(p,'keys',r.ts.length*(rig.length*3+3));if(!rig.some(([j])=>j===hit)||![impulse,direction,vertical,drive,damping,recovery,gravity,substeps,iterations].every(Number.isFinite)||impulse<0||drive<0||drive>1||recovery<0||recovery>1||damping<0||gravity<0||substeps<30||substeps>480||!Number.isInteger(iterations)||iterations<1||iterations>64)throw Error('Thông số vật lý không hợp lệ');
 if((p.livePins||[]).some(x=>x.actor===id&&x.from<=r.b&&x.to>=r.a)||r.ts.some(t=>protect(p,id,t)))throw Error('Đoạn có khóa tay/chân; nhả khóa trước khi dùng rigid-body');
 checkBudget(p,'frames',Math.ceil((r.b-r.a)*substeps)+1);let R=api||await loadRapier(),world=new R.World({x:0,y:-gravity,z:0});
 try{world.timestep=1/substeps;world.numSolverIterations=iterations;let base=evalLocal(p,id,r.a),w=fk(base),bodies=new Map(),other=[],props=[];
 world.createCollider(R.ColliderDesc.cuboid(10000,.1,10000).setTranslation(0,-.1,0).setFriction(.9));
 for(let [j,parent,offset] of rig){let body=addBody(R,world,j,w,true);bodies.set(j,body);if(parent){let joint=world.createImpulseJoint(R.JointData.spherical(vec(offset),vec([0,0,0])),bodies.get(parent),body,true);joint.setContactsEnabled(false)}}
 for(let c of p.characters){if(c.id===id)continue;let w=fk(evalPose(p,c.id,r.a));other.push({id:c.id,bodies:new Map(rig.map(([j])=>[j,addBody(R,world,j,w,false)]))})}
 for(let i=0;i<(p.objects||[]).length;i++){let t=propTransform(p,i,r.a);if(!t.size.every(s=>s>0))continue;let body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...t.pos).setRotation(quat(t.q)));world.createCollider(R.ColliderDesc.cuboid(...t.size.map(s=>s/2)).setFriction(.8),body);props.push([i,body,t.size])}
 let f=V.mul(V.norm([Math.sin(direction*rad),vertical,Math.cos(direction*rad)]),impulse);bodies.get(hit).applyImpulse(vec(f),true);let rows=[structuredClone(base)],prev=r.a,peak=0,contacts=0,maxAnchorError=0;
 for(let t of r.ts.slice(1)){let steps=Math.max(1,Math.ceil((t-prev)*substeps-1e-8)),dt=(t-prev)/steps;world.timestep=dt;
  for(let k=0;k<steps;k++){let at=prev+(k+1)*dt,target=evalLocal(p,id,at),tw=fk(target),rec=recovery?smooth((at-(r.b-(r.b-r.a)*recovery))/((r.b-r.a)*recovery)):0;
   for(let [j,parent] of rig){let body=bodies.get(j),q=qa(body.rotation()),parentQ=parent?qa(bodies.get(parent).rotation()):tw.q.$root,desired=parent?Q.mul(parentQ,Q.mul(Q.inv(tw.q[parent]),tw.q[j])):tw.q[j],err=torqueError(q,desired),av=arr(body.angvel()),motor=drive*18+rec*45,torque=V.sub(V.mul(err,mass(j)*motor),V.mul(av,mass(j)*(.1+damping*.18)));body.applyTorqueImpulse(vec(V.mul(torque,dt)),true)}
   if(rec>0){let root=bodies.get('hips'),pos=arr(root.translation()),vel=arr(root.linvel());root.applyImpulse(vec(V.mul(V.sub(V.mul(V.sub(tw.pos.hips,pos),mass('hips')*rec*30),V.mul(vel,mass('hips')*rec*6)),dt)),true)}
   for(let item of other){let w=fk(evalPose(p,item.id,at));for(let [j,body] of item.bodies){body.setNextKinematicTranslation(vec(w.pos[j]));body.setNextKinematicRotation(quat(w.q[j]))}}
   for(let [i,body] of props){let x=propTransform(p,i,at);body.setNextKinematicTranslation(vec(x.pos));body.setNextKinematicRotation(quat(x.q))}
   world.step();
  }
  let target=evalLocal(p,id,t),out=structuredClone(target),rootQ=Q.euler(0,out.yaw*rad,0),pos=arr(bodies.get('hips').translation());out.pos=V.sub(pos,Q.rot(rootQ,RIG[0][2]));let fade=recovery?smooth((r.b-t)/Math.max(.001,(r.b-r.a)*recovery*.25)):1;
  for(let [j,parent] of rig){let bq=qa(bodies.get(j).rotation()),pq=parent?qa(bodies.get(parent).rotation()):rootQ,local=Q.mul(Q.inv(pq),bq),e=Q.toEuler(local).map(x=>x/rad),original=target.rot[j]||[0,0,0],prior=rows.at(-1).rot[j]||original;out.rot[j]=e.map((x,i)=>{x+=360*Math.round((prior[i]-x)/360);let lim=jointLimit(j,axes[i]);if(lim)x=clamp(x,...lim);let o=original[i]+360*Math.round((x-original[i])/360);return recovery?o+(x-o)*fade:x})}
  if(recovery){out.pos=V.lerp(target.pos,out.pos,fade);if(t===r.b)out=target}
  let fw=fk(out),floor=groundHeight(p,t,out.pos[0],out.pos[2]),lift=floor-lowestPoint(fw);if(lift>0&&(!recovery||t<r.b)){out.pos[1]+=lift;contacts++}fw=fk(out);for(let [j] of rig)maxAnchorError=Math.max(maxAnchorError,V.len(V.sub(fw.pos[j],arr(bodies.get(j).translation()))));peak=Math.max(peak,V.len(V.sub(out.pos,base.pos)));rows.push(out);prev=t;
 }
 return {project:writeRows(p,id,r,[...rig.map(([j])=>j),'$root'].flatMap(j=>axes.map(ax=>[j,ax])),rows),contacts,peak,frames:rows.length,maxAnchorError,backend:'Rapier WASM'};
 }finally{world.free()}
}
