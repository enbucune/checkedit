// RC21.119 · Giới hạn vặn bắp tay (±SHOULDER_TWIST°) dùng chung cho viewport và IK chính xác.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,evalLocal,fk,V,Q,shoulderTwist,limitShoulderTwist,SHOULDER_TWIST,HIP_TWIST,twistLimitOf,limitTwist,boneTwist} from '../core.js';
import {readGoal,setPrecisionGoal} from '../precision.js';
const R=Math.PI/180,qe=r=>Q.euler(...r.map(x=>x*R)),twistQ=(q,d)=>Q.mul(q,[0,Math.sin(d*R/2),0,Math.cos(d*R/2)]);

test('đo vặn: dáng thư viện (Euler Y = 0) là 0°, vặn thêm quanh trục xương đo ra đúng góc',()=>{
 for(const r of [[0,0,0],[-90,0,0],[-50,0,14],[-150,0,-20],[40,0,10]])assert.ok(Math.abs(shoulderTwist(qe(r)))<1e-6,JSON.stringify(r));
 for(const d of [30,-70,120,-150])assert.ok(Math.abs(shoulderTwist(twistQ(qe([-60,0,10]),d))-d)<1e-6,String(d));
 assert.equal(shoulderTwist(qe([0,0,90])),null,'dang ngang chữ T: không xác định');
});

test('kẹp vặn: về đúng ±95°, hướng bắp tay giữ nguyên, trong giới hạn thì không đổi',()=>{
 const base=qe([-60,0,10]),bone=q=>Q.rot(q,[0,-1,0]);
 for(const d of [150,-130]){const q=twistQ(base,d),r=Q.toEuler(q).map(x=>x/R),c=limitShoulderTwist(r),qc=qe(c);
  assert.ok(Math.abs(Math.abs(shoulderTwist(qc))-SHOULDER_TWIST)<1e-6);assert.ok(V.len(V.sub(bone(qc),bone(q)))<1e-9,'cùng hướng xương')}
 const ok=Q.toEuler(twistQ(base,40)).map(x=>x/R);assert.deepEqual(limitShoulderTwist(ok),ok);
});

test('IK chính xác: pole làm vặn quá giới hạn → xoay pole, cổ tay vẫn đúng chỗ; tắt giới hạn thì giữ pole',()=>{
 const p=migrate(JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url))));p.duration=2;p.fps=30;p.characters[0].position=[0,0,0];p.characters[0].yaw=0;
 p.tracks=[{actor:'A',joint:'L_shoulder',axis:'x',keys:[[0,-70]]},{actor:'A',joint:'L_elbow',axis:'x',keys:[[0,-80]]}];delete p.livePins;
 const g=readGoal(p,'A','L_wrist',1),w=fk(evalLocal(p,'A',1)),u=V.norm(V.sub(g.target,w.pos.L_shoulder));
 g.pole=V.norm(V.sub(V.mul(g.pole,-1),V.mul(u,V.dot(V.mul(g.pole,-1),u))));// khuỷu lật ngược 180°
 const r=setPrecisionGoal(p,'A','L_wrist',1,g),tw=shoulderTwist(qe(evalLocal(r.project,'A',1).rot.L_shoulder));
 assert.ok(r.twistTurn!==0,'đã xoay pole');assert.ok(tw===null||Math.abs(tw)<=SHOULDER_TWIST+.5,`vặn ${tw}`);assert.ok(r.error<.01,`sai số ${r.error}`);
 const off=setPrecisionGoal(p,'A','L_wrist',1,g,{limits:false});assert.equal(off.twistTurn,0);assert.ok(Math.abs(shoulderTwist(qe(evalLocal(off.project,'A',1).rot.L_shoulder)))>SHOULDER_TWIST,'không giới hạn thì vặn quá');
});

test('RC21.120 · đùi: giới hạn ±60°, kẹp giữ hướng xương; khớp khác không bị kẹp vặn',()=>{
 assert.equal(twistLimitOf('L_hip'),HIP_TWIST);assert.equal(twistLimitOf('R_shoulder'),SHOULDER_TWIST);assert.equal(twistLimitOf('L_knee'),null);
 const base=qe([-40,0,6]),q=twistQ(base,90),r=Q.toEuler(q).map(x=>x/R),c=limitTwist('R_hip',r);
 assert.ok(Math.abs(boneTwist(qe(c))-HIP_TWIST)<1e-6);assert.ok(V.len(V.sub(Q.rot(qe(c),[0,-1,0]),Q.rot(q,[0,-1,0])))<1e-9);
 assert.deepEqual(limitTwist('R_knee',r),r);
});

test('RC21.120 · IK chính xác chân: pole gối lật ngược → xoay pole, cổ chân vẫn đúng chỗ, đùi trong ±60°',()=>{
 const p=migrate(JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url))));p.duration=2;p.fps=30;p.characters[0].position=[0,0,0];p.characters[0].yaw=0;
 p.tracks=[{actor:'A',joint:'R_hip',axis:'x',keys:[[0,-60]]},{actor:'A',joint:'R_knee',axis:'x',keys:[[0,70]]}];delete p.livePins;
 const g=readGoal(p,'A','R_ankle',1),w=fk(evalLocal(p,'A',1)),u=V.norm(V.sub(g.target,w.pos.R_hip)),n=V.mul(g.pole,-1);g.pole=V.norm(V.sub(n,V.mul(u,V.dot(n,u))));
 const r=setPrecisionGoal(p,'A','R_ankle',1,g),tw=boneTwist(qe(evalLocal(r.project,'A',1).rot.R_hip));
 assert.ok(r.twistTurn!==0,'đã xoay pole');assert.ok(tw===null||Math.abs(tw)<=HIP_TWIST+.5,`vặn ${tw}`);assert.ok(r.error<.01,`sai số ${r.error}`);
 const off=setPrecisionGoal(p,'A','R_ankle',1,g,{limits:false});assert.ok(Math.abs(boneTwist(qe(evalLocal(off.project,'A',1).rot.R_hip)))>HIP_TWIST,'không giới hạn thì vặn quá');
});
