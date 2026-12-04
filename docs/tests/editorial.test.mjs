import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newProject,setKey,addEquippedProp,releaseObject} from '../library.js';
import {evalPose,evalLocal,fk,propTransform,attachAt,validate,migrate,V} from '../core.js';
import {cameraAt,makeBVH,makeGLB} from '../exporters.js';
import {addCamera,addShot,compileShots} from '../production.js';
import {retimeScene,extractScene,clipRanges,makeClipPack,sceneState} from '../editorial.js';
const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,`${a} != ${b}`);
const vec=(a,b,tol)=>a.forEach((x,i)=>near(x,b[i],tol));
let p=newProject({duration:4});p.characters=[{id:'A',position:[0,0,0]},{id:'B',position:[2,0,0]}];
setKey(p,'A','$root','x',0,0);setKey(p,'A','$root','x',2,.15,'easeInOut');setKey(p,'A','$root','x',4,.3,'linear');setKey(p,'A','L_foot','contact',0,1,'hold');setKey(p,'A','L_foot','contact',3,0,'hold');setKey(p,'B','head','y',0,0);setKey(p,'B','head','y',4,50,'easeIn');let i=addEquippedProp(p,'sword','A','R_wrist',0);releaseObject(p,i,3);p.notes=[{t:.5,until:2.5,text:'Movement'}];p.intendedContacts=[{from:1,to:2,actors:['A','B']}];p=addCamera(p,'front',[0,10,4,0,1,0,35]);p=addCamera(p,'side',[90,10,4,0,1,0,50]);p=addShot(p,'first','cam-1',0,2);p=addShot(p,'second','cam-2',2,4);p=compileShots(p);let original=JSON.stringify(p);
let fast=retimeScene(p,2);assert.equal(fast.duration,2);assert.equal(fast.notes[0].until,1.25);assert.equal(fast.intendedContacts[0].from,.5);assert.equal(fast.production.shots[1].start,1);for(let t of [0,.25,.5,1,1.5,2]){vec(evalLocal(fast,'A',t).pos,evalLocal(p,'A',t*2).pos);near(evalLocal(fast,'B',t).rot.head[1],evalLocal(p,'B',t*2).rot.head[1]);vec(cameraAt(fast,t).state,cameraAt(p,t*2).state);assert.equal(!!attachAt(fast,i,t),!!attachAt(p,i,t*2))}assert.deepEqual(validate(fast).errors,[]);assert.equal(JSON.stringify(p),original);assert.throws(()=>retimeScene(p,0));
let q=extractScene(p,1,4);assert.equal(q.duration,3);assert.equal(q.notes[0].t,0);assert.equal(q.notes[0].until,1.5);assert(q.tracks.every(t=>!['preset','contact'].includes(t.axis)));assert.deepEqual(validate(q).errors,[]);assert.equal(q.production.shots[0].end,1);
for(let f=0;f<=90;f++){let t=f/30;for(let c of p.characters){let x=fk(evalPose(p,c.id,t+1)),y=fk(evalPose(q,c.id,t));for(let [j,v] of Object.entries(x.pos))vec(v,y.pos[j],1e-6)}vec(cameraAt(p,t+1).state,cameraAt(q,t).state,1e-6);vec(propTransform(p,i,t+1).pos,propTransform(q,i,t).pos,1e-6);assert.equal(!!attachAt(p,i,t+1),!!attachAt(q,i,t))}
let ranges=clipRanges(p,0,4,3,{byShot:true});assert.deepEqual(ranges,[[0,2],[2,4]]);let pack=makeClipPack(p,0,4,3,{byShot:true});assert.equal(pack.manifest.clips.length,2);assert.equal(pack.files.find(f=>f.name==='clip-01/end-state.json').data,pack.files.find(f=>f.name==='clip-02/start-state.json').data);assert(pack.zip().length>100);assert(makeGLB(q).length>100);assert(makeBVH(q,'A').length>100);assert.equal(JSON.stringify(p),original);
for(let name of ['production-demo.json','smart-motion-demo.json','song-dau.json','don-phan.json','kiem-roi.json'].map(f=>'samples/'+f)){let a=migrate(JSON.parse(fs.readFileSync(name)));let z=extractScene(a,0,Math.min(1,a.duration));assert.deepEqual(validate(z).errors,[]);assert.deepEqual(validate(retimeScene(a,1.5)).errors,[])}
console.log('PASS synchronized retime, frame-exact clip, attachment, camera, IK, boundary identity, ZIP and compatibility');
