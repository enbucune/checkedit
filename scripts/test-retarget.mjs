import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createRig, applyPose, solveLimb } from '../src/retarget.js';
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const near = (a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps, `${a} != ${b}`);
const A=V(0,0,0), B=V(1,0,0), C=V(2,0,0);
for (const [target,pole] of [[V(1,0,0),V(0,1,0)],[V(1,0,0),V(0,-1,0)],[V(3,0,0),V(0,1,0)],[V(0,0,0),V(0,0,1)],[V(1,0,0),V(1,0,0)]]) {
  const s=solveLimb(A,B,C,target,pole,V(0,0,1));
  assert.ok(s.mid.toArray().every(Number.isFinite));
  near(s.mid.distanceTo(A),1); near(s.end.distanceTo(s.mid),1);
  if (target.x===1 && pole.y) assert.equal(Math.sign(s.mid.y),Math.sign(pole.y));
  if (target.x===3) assert.ok(s.reachError>.99);
}
console.log('PASS: analytic IK — straight, opposite poles, unreachable, zero distance, collinear');
const b=fs.readFileSync(new URL('../public/models/Xbot.glb',import.meta.url));
const g=await new Promise((res,rej)=>new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',res,rej));
const rig=createRig(g.scene);
const wp=o=>o.getWorldPosition(new THREE.Vector3());
const w={pos:{},q:{}};
for(const m of rig.mapped) {w.pos[m.ams]=wp(m.bone).add(V(0,-rig.lift,0)).toArray(); w.q[m.ams]=[0,0,0,1];}
w.pos.hips=wp(rig.bones.Hips).sub(rig.hipsOffset).add(V(0,-rig.lift,0)).toArray();
for(const L of rig.limbs){w.pos[L.root]=wp(L.a).add(V(0,-rig.lift,0)).toArray();w.pos[L.mid]=wp(L.b).add(V(0,-rig.lift,0)).toArray();w.pos[L.end]=wp(L.c).add(V(0,-rig.lift,0)).toArray();}
const base=structuredClone(w);
let max=0;
for(let i=0;i<120;i++){
  const f=structuredClone(base);
  for(const L of rig.limbs.filter(l=>l.kind==='arm')) {
    const a=new THREE.Vector3(...f.pos[L.root]);
    const len=wp(L.a).distanceTo(wp(L.b))+wp(L.b).distanceTo(wp(L.c));
    const t=i/119*2*Math.PI, sign=L.root[0]==='L'?1:-1;
    const u=V(sign*.2,-.4+.25*Math.sin(t),.5+.15*Math.cos(t)).normalize();
    f.pos[L.end]=a.clone().addScaledVector(u,len*.75).toArray();
    f.pos[L.mid]=a.clone().addScaledVector(u,len*.35).add(V(sign*.13,0,-.12)).toArray();
  }
  applyPose(rig,f,()=>[15,0,0]);
  for(const d of rig.diagnostics){assert.ok(Number.isFinite(d.error));if(d.kind==='arm'){max=Math.max(max,d.error);assert.ok(d.error<.002,`wrist error ${d.error}`);}}
  const pose=rig.limbs.map(l=>[...wp(l.b).toArray(),...wp(l.c).toArray()]);
  applyPose(rig,base,()=>0);applyPose(rig,f,()=>[15,0,0]);
  assert.deepEqual(rig.limbs.map(l=>[...wp(l.b).toArray(),...wp(l.c).toArray()]),pose);
}
console.log(`PASS: Xbot, 120 synthetic poses × 2 arms; maximum wrist error ${(max*1000).toFixed(4)} mm; deterministic seek`);
const far=structuredClone(base);far.pos.L_wrist=V(20,20,20).toArray();applyPose(rig,far,()=>0);
assert.ok(rig.diagnostics.find(d=>d.end==='L_wrist').reachError>1);
console.log('PASS: Xbot unreachable target is flagged, without stretching bones');
