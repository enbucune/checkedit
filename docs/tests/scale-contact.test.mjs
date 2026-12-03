import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {fk,lowestPoint,limbHit,validate} from '../core.js';
import {collisionAt} from '../motion-polish.js';
import {scanStrike} from '../precision.js';
const close=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,`${a} vs ${b}`);
const stand=(x=0,bodyScale=1,foot)=>({pos:[x,0,0],yaw:0,rot:{},bodyScale,...(foot?{bodyProportions:{foot}}:{})});
const scene=chars=>({version:2,fps:30,duration:2,characters:chars.map(([id,x,bodyScale])=>({id,position:[x,0,0],yaw:0,bodyScale})),tracks:[],cameraKeys:[]});

test('a character standing in the neutral pose touches the floor exactly, at any size',()=>{for(let s of [.5,1,2])close(lowestPoint(fk(stand(0,s))),0,1e-6);close(lowestPoint(fk(stand(0,1,1.4))),0,1e-6)});
test('neutral stance is not reported as floor penetration',()=>{let p=scene([['A',0,1],['B',2,1.6]]);assert.deepEqual(validate(p).errors,[]);for(let id of ['A','B'])assert.equal(collisionAt(p,id,0).filter(h=>h.kind==='floor').length,0)});
test('capsule radii follow bodyScale so contact distances scale with the body',()=>{let d1=limbHit(fk(stand(0)).pos,fk(stand(.35)).pos).d,d2=limbHit(fk(stand(0,2)).pos,fk(stand(.7,2)).pos,2,2).d;close(d2,2*d1,1e-9);// 40 cm apart: two normal bodies clear each other, a double-size neighbour reaches into A.
 let hitsAt=s=>collisionAt(scene([['A',0,1],['B',.4,s]]),'A',0).filter(h=>h.kind==='actor');assert.equal(hitsAt(1).length,0);assert(hitsAt(2)[0]?.depth>.03)});
test('strike reach grows with the size of attacker and defender',()=>{let p=scene([['A',0,1],['B',.6,1]]),q=scene([['A',0,2],['B',.6,2]]);let a=scanStrike(p,'A','B','R_wrist',0,0),b=scanStrike(q,'A','B','R_wrist',0,0);assert(b.arc[0].clearance<a.arc[0].clearance)});
test('scale tool resizes characters through the shared library with undo',()=>{let e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');assert.match(e,/mode==='scale'\)\{if\(selected.actor\)previewActorScale/);assert.match(e,/onpointerup=canvas.onpointercancel=\(\)=>\{drag=null;commitActorScale\(\)\}/);assert.match(e,/__libraryScale/);let w=readFileSync(new URL('../workspaces.js',import.meta.url),'utf8');assert.match(w,/ams-library-changed/)});
import {linkSceneCharacters,syncCharacters} from '../character-library.js';
test('reopening an unlinked scene reuses the library entries instead of adding copies',()=>{let p=scene([['A',0,1],['B',2,1]]),n=0,id=()=>'lib'+(++n);let first=linkSceneCharacters(p,[],id);assert.equal(first.library.length,2);first.library[0].bodyScale=1.4;let again=linkSceneCharacters(p,first.library,id);assert.equal(again.library.length,2);assert.equal(again.project.characters[0].libraryId,first.project.characters[0].libraryId);assert.equal(again.project.characters[0].bodyScale,1.4);let twoAs={...p,characters:[...p.characters,{id:'A2',name:'A',position:[4,0,0]}]};let r=linkSceneCharacters(twoAs,again.library,id);assert.equal(r.library.length,3);assert.notEqual(r.project.characters[2].libraryId,r.project.characters[0].libraryId)});
