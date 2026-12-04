import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {migrate} from '../core.js';
import {runCommands} from '../library.js';
import {contactsAt,contactReport,partGap,closestSegments,CONTACT_PARTS} from '../contact.js';
const two=(xB,{scaleA=1,scaleB=1,dur=1}={})=>migrate({version:2,fps:30,duration:dur,characters:[{id:'A',position:[0,0,0],yaw:90,bodyScale:scaleA},{id:'B',position:[xB,0,0],yaw:-90,bodyScale:scaleB}],tracks:[],cameraKeys:[]});

test('segment closest points are exact on crossing and parallel segments',()=>{let k=closestSegments([0,0,0],[2,0,0],[1,-1,1],[1,1,1]);assert.equal(k.d,1);assert.deepEqual(k.A,[1,0,0]);let p=closestSegments([0,0,0],[1,0,0],[0,.5,0],[1,.5,0]);assert(Math.abs(p.d-.5)<1e-12)});

test('gap ≤ 1 cm counts as touching, more does not; gap < 0 is penetration',()=>{// stand two bodies so the nearest parts are apart by a chosen surface gap (g0 is rounded to 0.1 mm, hence ±0.2 mm margins)
 let base=two(2),g0=contactsAt(base,0)[0].nearest.gap,shift=x=>two(2-(g0-x));
 for(const [gap,touch] of [[.02,false],[.0102,false],[.0098,true],[.004,true],[0,true],[-.03,true]]){let r=contactsAt(shift(gap),0)[0];assert.equal(r.touching,touch,`gap ${gap}`);assert(Math.abs(r.nearest.gap-gap)<2e-4,`${r.nearest.gap} vs ${gap}`)}
 let custom=contactsAt(shift(.025),0,{touch:.03})[0];assert(custom.touching,'threshold is configurable')});

test('body capsules scale with bodyScale: a double-size neighbour touches from twice as far',()=>{let g1=contactsAt(two(.8),0)[0].nearest.gap,g2=contactsAt(two(1.6,{scaleA:2,scaleB:2}),0)[0].nearest.gap;assert(Math.abs(g2-2*g1)<1e-4,`${g1} ${g2}`)});

test('fists and the crown are part of the body (old capsules stopped at the wrist and the head joint)',()=>{let ids=CONTACT_PARTS.map(p=>p[0]);for(const id of ['R_hand','L_hand','R_fingers','R_foot'])assert(ids.includes(id),id);let p=two(1),g=partGap(p,0,'A','head','B','head');assert(g.gap>0);assert.throws(()=>partGap(p,0,'A','nose','B','head'),/Bộ phận phải là/)});

test('fight scene: run 3 m together, straight punches to the head — report says who touched what, when and how fast',()=>{
 let cmds=[{op:'duration',value:5},{op:'character',id:'A',position:[-1.5,0,0],yaw:90},{op:'character',id:'B',position:[1.5,0,0],yaw:-90},{op:'pose',actor:'A',name:'guard',at:0},{op:'pose',actor:'B',name:'guard',at:0},
  {op:'motion',actor:'A',name:'run',at:0,distance:1.2,duration:2.8},{op:'motion',actor:'B',name:'run',at:0,distance:1.2,duration:2.8},
  {op:'reach',actor:'A',limb:'R_hand',target:{actor:'B',joint:'head'},at:3,stop:.22},{op:'reach',actor:'B',limb:'R_hand',target:{actor:'A',joint:'head'},at:3,stop:.22}];
 let p=runCommands(migrate({version:2,fps:30,duration:5,characters:[],tracks:[],cameraKeys:[]}),cmds).project;
 assert(partGap(p,3,'A','R_hand','B','head').touching,'fist reaches the head at the key');
 assert(!partGap(p,1,'A','R_hand','B','head').touching,'not while still running');
 let r=contactReport(p),head=r.events.find(e=>e.a==='A'&&e.partA==='R_hand'&&e.partB==='head');
 assert(head,'A fist ↔ B head event');assert(head.from>2.5&&head.from<=3.0,`first touch ${head.from}`);assert(head.impactSpeed>.5,'closing speed reported');assert.match(head.text,/nắm tay phải chạm B\.đầu/);
 assert(r.hits.length>=1&&r.pairs[0].touched);
 // too far apart: the same punch misses and the report says by how much
 let far=runCommands(migrate({version:2,fps:30,duration:5,characters:[],tracks:[],cameraKeys:[]}),cmds.map(c=>c.op==='motion'?{...c,distance:1.05}:c)).project;
 let miss=partGap(far,3,'A','R_hand','B','head');assert(!miss.touching&&miss.gap>.1,`miss gap ${miss.gap}`)});

test('first touch time is bisected between samples, not rounded to the sample grid',()=>{// B walks into A at constant speed: contact time is analytic
 let p=two(1.2,{dur:2});p.tracks.push({actor:'B',joint:'$root',axis:'x',keys:[[0,1.2,'linear'],[2,.2,'linear']]});
 let r=contactReport(p,{step:1/10}),first=Math.min(...r.events.map(e=>e.from)),g0=contactsAt(two(1.2),0)[0].nearest.gap,expect=(g0-.01)/.5;
 assert(Math.abs(first-expect)<.005,`${first} vs ${expect}`)});

test('CLI: contacts command prints the rule, the pair summary and accepts a threshold in cm',()=>{let out=execFileSync(process.execPath,[fileURLToPath(new URL('../ams-cli.mjs',import.meta.url)),'contacts',fileURLToPath(new URL('../samples/touch-demo.json',import.meta.url)),'1'],{encoding:'utf8'});assert.match(out,/gap ≤ 1 cm = chạm/);assert.match(out,/A–B: \d+ lần chạm/)});

test('Animation Studio has a contact card; lens preview is light while editing and full when recording',()=>{const e=readFileSync(new URL('../engine.js',import.meta.url),'utf8'),h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),w=readFileSync(new URL('../index-webgpu.html',import.meta.url),'utf8'),l=readFileSync(new URL('../3d/lens.js',import.meta.url),'utf8');
 for(const x of [h,w]){assert.match(x,/id="ctNow"/);assert.match(x,/"\.\/contact\.js":"\.\/contact\.js\?v=1\.0\.0-rc\.\d+(\.\d+)?"/);assert.match(x,/"\.\/choreo\.js":"\.\/choreo\.js\?v=/)}
 assert.match(e,/renderIKHandles\(\);updateContacts\(\);\}/);
 assert.match(e,/function lensQuick\(\)\{if\(recording\|\|exporting\|\|ZS\.preview==='full'\)return false;/);assert.match(e,/ecoPreview\(\)\|\|!lensActive\(\)\|\|lensQuick\(\)/);assert.match(e,/function blurActive\(\)\{return ZS\.mb&&ZS\.samples>1&&\(recording\|\|\(ZS\.preview==='full'&&/);
 assert.match(l,/xoá phông MỘT lần trên ảnh đã trộn/);assert.equal((l.match(/this\.quad\.material = this\.dofMat/g)||[]).length,1,'one DOF pass per frame')});
test('switching Studio with an unsaved key asks save / discard / stay instead of silently refusing',()=>{const w=readFileSync(new URL('../workspaces.js',import.meta.url),'utf8'),e=readFileSync(new URL('../engine.js',import.meta.url),'utf8');
 assert.match(w,/function apply\(next\)\{if\(ready&&next!==mode\)\{if\(window\.ams\.workspaceHasDraft\?\.\(\)\)\{askDraft\(next\);return\}/);for(const id of ['draftSave','draftDrop','draftStay'])assert(w.includes(`id="${id}"`),id);
 assert.match(w,/let st=\$\('status'\);if\(st\)st\.textContent='⚠ '\+e\.message/,'errors show in the top bar of every Studio');
 assert.match(e,/workspaceSaveDraft:\(\)=>\{commit\(\);/);assert.match(e,/workspaceDiscardDraft:\(\)=>\{seek\(time\)\}/)});

test('RC21.10: commands are transactions; strict rolls back new errors/warnings; contactGraph classifies spans',async()=>{
  const L=await import('../library.js'),K=await import('../contact.js'),C=await import('../core.js');
  const base=[{op:'character',id:'A',position:[0,0,0]},{op:'character',id:'B',position:[0,0,1.2],yaw:180},{op:'motion',actor:'A',name:'walk',at:0,distance:1}];
  const ok=L.runCommands(null,base),broken=L.runCommands(null,[...base,{op:'motion',actor:'A',name:'walk',at:'end',distance:'x?'}]);
  assert.equal(broken.results.at(-1).ok,false);assert.equal(broken.results.at(-1).rolledBack,true);
  assert.equal(JSON.stringify(broken.project),JSON.stringify(ok.project),'failed command leaves no partial edits');
  const bump=[...base.slice(0,2),{op:'motion',actor:'A',name:'walk',at:0,distance:2.5}];
  const loose=L.runCommands(null,bump),strict=L.runCommands(null,bump,{strict:true}),errOnly=L.runCommands(null,bump,{strict:'errors'});
  assert.ok(loose.results.at(-1).ok);assert.ok(C.fullReport(loose.project).summary.warnings>0);
  assert.equal(strict.results.at(-1).ok,false);assert.match(strict.results.at(-1).error,/^strict:/);assert.ok(strict.results.at(-1).newErrors.length>0);
  assert.equal(C.fullReport(strict.project).summary.warnings,0);
  assert.ok(errOnly.results.at(-1).ok,'strict:"errors" lets warnings through');
  const g=K.contactGraph(loose.project),P=g.pairs[0];
  assert.deepEqual([P.a,P.b],['A','B']);assert.equal(P.worst,'INTERSECTING');assert.equal(P.unintended,'INTERSECTING');
  for(let i=1;i<P.spans.length;i++){assert.notEqual(P.spans[i].kind,P.spans[i-1].kind);assert.ok(P.spans[i].from>P.spans[i-1].to)}
  assert.equal(P.spans[0].kind,'DISJOINT');assert.equal(P.spans[0].from,0);assert.equal(P.spans.at(-1).to,loose.project.duration);
  const far=K.contactGraph(L.runCommands(null,[base[0],{op:'character',id:'B',position:[0,0,4],yaw:180},base[2]]).project);assert.equal(far.pairs[0].worst,'DISJOINT');assert.match(far.text,/luôn DISJOINT/);
  assert.throws(()=>K.contactGraph(ok.project,{touch:.05,near:.01}),/near/);
});
