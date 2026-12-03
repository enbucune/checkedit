// Deterministic articulated active ragdoll approximation. Semi-implicit angular motors,
// fixed substeps, gravity torque and contact projection. All output is editable schema-v2 keys.
import {RIG,Q,V,evalLocal,fk,actorTracks,contactAt,FOOT_BLEND,jointLimit,lowestPoint} from './core.js?v=1.0.0-rc.20.1';
import {interval,writeRows,groundHeight} from './studio-motion.js?v=1.0.0-rc.20.1';
const RAD=Math.PI/180,AX=['x','y','z'],clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const joints=['hips','spine','chest','neck','head',...['L','R'].flatMap(s=>[s+'_shoulder',s+'_elbow',s+'_hip',s+'_knee',s+'_ankle'])];
const parent=Object.fromEntries(RIG.map(([n,p])=>[n,p]));
const masses={hips:12,spine:8,chest:12,neck:1,head:4,L_shoulder:2,R_shoulder:2,L_elbow:1.5,R_elbow:1.5,L_wrist:1,R_wrist:1,L_hip:6,R_hip:6,L_knee:4,R_knee:4,L_ankle:1,R_ankle:1};
const descendant=(child,j)=>{for(let n=parent[child];n;n=parent[n])if(n===j)return true;return false};
const parts=Object.fromEntries(joints.map(j=>[j,Object.keys(masses).filter(n=>descendant(n,j))]));
const total=Object.values(masses).reduce((a,b)=>a+b,0),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const delta=(a,b)=>((a-b+540)%360+360)%360-180;
function protect(p,id,t){const c=actorTracks(p,id).contacts;return (p.livePins||[]).some(x=>x.actor===id&&x.from<=t&&t<=x.to)||['L','R'].some(s=>{let v=c[s]&&contactAt(c[s].keys,t);return v&&(v.on||t-v.release<FOOT_BLEND)})}
export function activeRagdoll(p,id,a,b,{impulse=140,direction=0,vertical=0,drive=0.35,damping=6,recovery=.4,hit='chest',gravity=9.81}={}){
 const r=interval(p,id,a,b);if(!Object.hasOwn(masses,hit))throw Error('Điểm tác động không hợp lệ');
 for(let [v,l,h] of [[impulse,0,600],[direction,-360,360],[vertical,-1,1],[drive,0,1],[damping,1,20],[recovery,0,1],[gravity,0,20]])if(!Number.isFinite(v)||v<l||v>h)throw Error('Thông số ragdoll ngoài giới hạn');
 if(r.ts.some(t=>protect(p,id,t))||(p.livePins||[]).some(x=>x.actor===id&&x.from<=r.b&&x.to>=r.a))throw Error('Đoạn có khóa tay/chân; hãy nhả khóa trước khi mô phỏng ragdoll');
 const base=evalLocal(p,id,r.a),state=structuredClone(base),v=[0,0,0],omega=Object.fromEntries(joints.map(j=>[j,[0,0,0]]));
 for(let j of joints)state.rot[j]??=[0,0,0];
 const force=V.mul(V.norm([Math.sin(direction*RAD),vertical,Math.cos(direction*RAD)]),impulse),w0=fk(state);
 const initialV=V.mul(force,1/total);for(let i=0;i<3;i++)v[i]=initialV[i];
 const inertia=(w,j)=>Math.max(.08,parts[j].reduce((s,n)=>s+masses[n]*V.len(V.sub(w.pos[n],w.pos[j]))**2,0));
 for(let j of joints){if(j!==hit&&!descendant(hit,j))continue;const torque=cross(V.sub(w0.pos[hit],w0.pos[j]),force),q=w0.q[parent[j]||'$root'];omega[j]=Q.rot(Q.inv(q),torque).map(x=>clamp(x/inertia(w0,j)/RAD,-420,420))}
 let peak=0,contacts=0,rows=[structuredClone(state)],prev=r.a;
 for(let t of r.ts.slice(1)){
  const steps=Math.max(1,Math.ceil((t-prev)*120)),dt=(t-prev)/steps;
  for(let s=0;s<steps;s++){
   const at=prev+(s+1)*dt,target=evalLocal(p,id,at),w=fk(state),rec=recovery?smooth((at-(r.b-(r.b-r.a)*recovery))/((r.b-r.a)*recovery)):0;
   const stiffness=4+drive*75+rec*90;
   for(let j of joints){const I=inertia(w,j),q=w.q[parent[j]||'$root'];let torque=[0,0,0];for(let n of parts[j])torque=V.add(torque,cross(V.sub(w.pos[n],w.pos[j]),[0,-gravity*masses[n],0]));
    const local=Q.rot(Q.inv(q),torque);for(let i=0;i<3;i++){const cur=state.rot[j][i],goal=target.rot[j]?.[i]||0,lim=jointLimit(j,AX[i]);let acc=clamp(local[i]/I/RAD,-700,700)*(1-drive)*(1-rec)+stiffness*delta(goal,cur)-(damping+rec*13)*omega[j][i];omega[j][i]=clamp(omega[j][i]+dt*acc,-480,480);let next=cur+dt*omega[j][i];if(lim){const cl=clamp(next,...lim);if(cl!==next)omega[j][i]=0;next=cl}state.rot[j][i]=next}}
   for(let i=0;i<3;i++){let pull=rec*45*(target.pos[i]-state.pos[i]);v[i]+=dt*((i===1?-gravity*(1-rec):0)+pull-(.8+rec*11)*v[i]);state.pos[i]+=dt*v[i]}
   // Ground/terrain contact projection; normal impulse + friction on root.
   let fw=fk(state),ground=groundHeight(p,at,state.pos[0],state.pos[2]),penetration=ground-lowestPoint(fw);if(penetration>0){state.pos[1]+=penetration;contacts++;if(v[1]<0)v[1]*=-.12;v[0]*=Math.exp(-dt*5);v[2]*=Math.exp(-dt*5);for(let j of joints)omega[j]=omega[j].map(x=>x*Math.exp(-dt*2))}
   peak=Math.max(peak,V.len(V.sub(state.pos,base.pos)));
  }
  // Explicit return to original animation if recovery enabled; otherwise retain final pose.
  let out=structuredClone(state),target=evalLocal(p,id,t),fade=recovery?smooth((r.b-t)/Math.max(.001,(r.b-r.a)*recovery*.25)):1;
  if(recovery&&fade<1){out.pos=V.lerp(target.pos,out.pos,fade);for(let j of joints)out.rot[j]=(target.rot[j]||[0,0,0]).map((x,i)=>x+delta(out.rot[j][i],x)*fade)}
  out.yaw=target.yaw;for(let [j,rot] of Object.entries(target.rot))if(!joints.includes(j))out.rot[j]=rot;
  if(t<r.b||!recovery){let low=lowestPoint(fk(out)),g=groundHeight(p,t,out.pos[0],out.pos[2]);if(low<g)out.pos[1]+=g-low}
  rows.push(out);prev=t;
 }
 const channels=[...joints,'$root'].flatMap(j=>AX.map(ax=>[j,ax]));return {project:writeRows(p,id,r,channels,rows),contacts,peak,frames:rows.length};
}
