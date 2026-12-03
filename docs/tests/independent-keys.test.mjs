import assert from 'node:assert/strict';
import fs from 'node:fs';
import {independentEdits,poseEdits,detachActorConstraints} from '../independent-keys.js';
import {migrate,evalLocal,evalPose,fk,sample,validate,presetAngles,stringifyProject} from '../core.js';
const p=migrate(JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url))));
p.duration=4;p.fps=30;p.tracks=[{actor:'A',joint:'L_knee',axis:'x',keys:[[0,0],[4,20,'easeIn']]},{actor:'A',joint:'R_elbow',axis:'x',keys:[[0,0],[1,-30],[2,-40],[3,-20],[4,0]]},{actor:'B',joint:'head',axis:'z',keys:[[0,0],[2,10],[4,0]]},{actor:'A',joint:'L_hand',axis:'preset',keys:[[0,'open'],[4,'fist']]}];p.cameraKeys=[[0,0,15,5],[4,20,15,5]];delete p.livePins;
const times=[0,1,2,3,4],before=JSON.stringify(p),read=(q,id,j,a,t)=>evalLocal(q,id,t).rot[j]?.['xyz'.indexOf(a)]||0,close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`),other=(q,id,t)=>fk(evalPose(q,id,t)).pos;
let edits=[{actor:'A',joint:'L_knee',axis:'x',value:65},{actor:'A',joint:'L_hip',axis:'z',value:22},{actor:'A',joint:'L_ankle',axis:'x',value:-15},{actor:'A',joint:'$root',axis:'y',value:.4}];
let r=independentEdits(p,0,edits),q={...p,tracks:r.tracks};assert.equal(JSON.stringify(p),before);assert.equal(read(q,'A','L_knee','x',0),65);assert.equal(read(q,'A','L_hip','z',0),22);
for(let t of times.slice(1)){for(let j of Object.keys(other(p,'A',t))){let a=other(p,'A',t)[j],b=other(q,'A',t)[j];a.forEach((v,i)=>close(v,b[i]))}}
assert.equal(JSON.stringify(q.cameraKeys),JSON.stringify(p.cameraKeys));assert.equal(JSON.stringify(q.tracks.filter(x=>x.actor==='B')),JSON.stringify(p.tracks.filter(x=>x.actor==='B')));assert.deepEqual(validate(q).errors,[]);
// Edit the middle key after editing the first, and preserve all other keys including the first.
let old=q;r=independentEdits(q,2,[{actor:'A',joint:'L_knee',axis:'x',value:0},{actor:'A',joint:'L_hip',axis:'z',value:0}]);q={...q,tracks:r.tracks};for(const t of [0,1,3,4])for(const j of Object.keys(other(old,'A',t)))other(old,'A',t)[j].forEach((v,i)=>close(v,other(q,'A',t)[j][i]));assert.equal(read(q,'A','L_knee','x',2),0);
// Preset interpolation is protected as numeric finger channels.
old=q;let j='L_finger1_0';r=independentEdits(q,1,[{actor:'A',joint:j,axis:'x',value:45}]);q={...q,tracks:r.tracks};for(let t of [0,2,3,4])close(read(q,'A',j,'x',t),read(old,'A',j,'x',t));assert.equal(read(q,'A',j,'x',1),45);
// Serialize/load without changing any raw pose values.
const round=migrate(JSON.parse(stringifyProject(q)));for(let t of times)assert.deepEqual(evalLocal(round,'A',t),evalLocal(q,'A',t));
// Explicitly detach existing contact locks while preserving resolved positions at the markers.
let constrained={...p,tracks:[...p.tracks,{actor:'A',joint:'L_foot',axis:'contact',keys:[[0,1],[2,0],[4,1]]}]};let detached=detachActorConstraints(constrained,'A');assert(detached);assert(!detached.tracks.some(x=>x.actor==='A'&&x.axis==='contact'));for(let t of times)for(let j of Object.keys(other(constrained,'A',t)))other(constrained,'A',t)[j].forEach((v,i)=>close(v,other(detached,'A',t)[j][i]));assert.deepEqual(validate(detached).errors,[]);
// Budget errors leave source untouched.
let budget={...p,studio:{workBudget:{keys:1}}};assert.throws(()=>independentEdits(budget,0,edits),/ngân sách/);assert.equal(JSON.stringify(p),before);
console.log('PASS isolated keyframes: first and middle IK edits, FK pose, other actors, camera, interpolated fingers, roundtrip, contact detach, atomic budget');
