import assert from 'node:assert/strict';import fs from 'node:fs';
import {migrate,evalLocal,fk,validate,V,Q} from '../core.js';
import {readGoal,setPrecisionGoal,isToeGoal} from '../precision.js';
const p=migrate(JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url))));p.duration=4;p.fps=30;p.characters[0].position=[0,0,0];p.characters[0].yaw=0;p.tracks=[{actor:'A',joint:'L_knee',axis:'x',keys:[[0,10],[1,20],[4,10]]}];delete p.livePins;
const W=(q,t)=>fk(evalLocal(q,'A',t));
const unchanged=(a,b,ts)=>{for(let t of ts){let x=W(a,t),y=W(b,t);for(let j in x.pos)assert(V.len(V.sub(x.pos[j],y.pos[j]))<1e-8,`${j} changed at ${t}`)}};
const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))))*180/Math.PI;
assert(isToeGoal('L_toe')&&isToeGoal('R_toe')&&!isToeGoal('L_ankle'));
// Đọc: đích = đầu ngón giữa, hướng = đốt ngón.
{let g=readGoal(p,'A','L_toe',1),w=W(p,1);assert(V.len(V.sub(g.target,w.pos.L_toe2_1))<1e-9);assert(angle(g.rotation,w.q.L_toe2_0)<1e-3);assert.equal(g.saved,false)}
// Mặc định: dời đầu ngón chân lên trước 10 cm, cả chân đi theo, hướng bàn chân giữ nguyên.
{let g=readGoal(p,'A','L_toe',1),before=W(p,1);g.target=V.add(g.target,[0,.1,.06]);let r=setPrecisionGoal(p,'A','L_toe',1,g);
 assert(r.error<.002,`toe error ${r.error}`);assert(r.orientationError<1,`toe orient ${r.orientationError}`);let a=W(r.project,1);
 assert(angle(a.q.L_ankle,before.q.L_ankle)<1,'foot orientation kept');assert(V.len(V.sub(a.pos.R_toe2_1,before.pos.R_toe2_1))<1e-9,'other foot untouched');
 assert(V.len(V.sub(a.pos.hips,before.pos.hips))<1e-9,'hips stay');assert.equal(readGoal(r.project,'A','L_toe',1).saved,true);unchanged(p,r.project,[0,4]);assert.deepEqual(validate(r.project).errors,[])}
// Kiễng chân: gập đốt ngón 35°, đầu ngón giữ tại chỗ nên cổ chân (gót) nhấc lên.
{let g=readGoal(p,'A','R_toe',1),before=W(p,1);g.rotation=Q.mul(Q.euler(35*Math.PI/180,0,0),g.rotation);let r=setPrecisionGoal(p,'A','R_toe',1,g);
 assert(r.error<.002,`bend error ${r.error}`);assert(r.orientationError<1,`bend orient ${r.orientationError}`);let a=W(r.project,1),l=evalLocal(r.project,'A',1).rot;
 for(let i=0;i<5;i++)assert(Math.abs(l['R_toe'+i+'_0'][0]-l.R_toe2_0[0])<1e-6,'all five toes bend together');assert(V.len(V.sub(a.pos.R_toe2_1,before.pos.R_toe2_1))<.002);assert(a.pos.R_ankle[1]-before.pos.R_ankle[1]>.04,'heel lifts (tiptoe)')}
// Chỉ gập ngón (giữ cổ chân): đích nhấc 3 cm, cổ chân đứng yên, ngón không quá giới hạn 70°.
{let g=readGoal(p,'A','L_toe',1),before=W(p,1);g.target=V.add(g.target,[0,.03,0]);let r=setPrecisionGoal(p,'A','L_toe',1,g,{toeOnly:true}),a=W(r.project,1);
 assert(V.len(V.sub(a.pos.L_ankle,before.pos.L_ankle))<1e-9,'ankle held');let len=V.len(V.sub(before.pos.L_toe2_1,before.pos.L_toe2_0)),gap=Math.abs(V.len(V.sub(g.target,before.pos.L_toe2_0))-len);assert(Math.abs(r.error-gap)<1e-4,`toeOnly error ${r.error} vs ${gap}`);
 let far=readGoal(p,'A','L_toe',1);far.target=V.add(far.target,[0,.5,0]);let r2=setPrecisionGoal(p,'A','L_toe',1,far,{toeOnly:true});for(let i=0;i<5;i++)assert(Math.abs(evalLocal(r2.project,'A',1).rot['L_toe'+i+'_0'][0])<=70+1e-6,'toe limit');assert(r2.error>.1,'unreachable reported as error')}
console.log('PASS toe IK: read tip goal, move leg keeping foot orientation, toe bend with tip hold, toe-only bend with limits, key-local, validate');
