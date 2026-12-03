import assert from 'node:assert/strict';
import {newProject,setKey} from '../library.js';
import {evalLocal,fk,lowestPoint,validate} from '../core.js';
import {activeRagdoll} from '../active-ragdoll.js';
import {addLivePin} from '../target-motion.js';
const p=newProject({duration:4,fps:30});p.characters=[{id:'A',position:[0,0,0]},{id:'B',position:[3,0,0]}];setKey(p,'B','head','y',0,10);setKey(p,'B','head','y',4,50);const orig=JSON.stringify(p);
const opts={impulse:240,direction:0,drive:.12,recovery:.5};let result=activeRagdoll(p,'A',1,3,opts),q=result.project;
assert.deepEqual(validate(q).errors,[]);assert(result.contacts>0);assert(result.peak>.1);assert.equal(result.frames,61);assert.deepEqual(q.tracks.filter(t=>t.actor==='B'),p.tracks);assert.equal(JSON.stringify(p),orig);assert.deepEqual(evalLocal(q,'A',.5).pos,evalLocal(p,'A',.5).pos);assert.deepEqual(evalLocal(q,'A',3).pos,evalLocal(p,'A',3).pos);
for(let i=31;i<90;i++){let l=evalLocal(q,'A',i/30);assert(Object.values(l.rot).flat().every(Number.isFinite));assert(lowestPoint(fk(l))>=-1e-7)}
assert.deepEqual(activeRagdoll(p,'A',1,3,opts).project,q);let fall=activeRagdoll(p,'A',1,3,{...opts,recovery:0});assert.notDeepEqual(evalLocal(fall.project,'A',3).pos,evalLocal(p,'A',3).pos);let wrist=fk(evalLocal(p,'A',0)).pos.L_wrist;let pin=addLivePin(p,{actor:'A',joint:'L_wrist',from:1,to:2,target:wrist,fade:0});assert.throws(()=>activeRagdoll(pin,'A',1,3),/khóa/);assert.throws(()=>activeRagdoll(p,'A',1,3,{impulse:Infinity}));console.log('PASS ragdoll deterministic, ground projection, recovery, protected contacts, actor isolation, source intact');
