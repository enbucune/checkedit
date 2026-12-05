// RC21.18 · Lỗi review đợt 2 và 3: lưu clip mất kênh nội suy, đổi tốc độ / cắt cảnh làm lệch khoá và mục tiêu IK,
// GLB đạo cụ có xương không skin, GLB thiếu mốc cuối, phân nhóm timeline, Graph Editor, tự lưu phụ kiện.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,validate,sample} from '../core.js';
import {extractClip} from '../library.js';
import {retimeScene,extractScene} from '../editorial.js';
import {readGoal,storeGoal,groupFor} from '../precision.js';
import {makeGLB,frameTimes,propSkinWeights} from '../exporters.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const base=(extra={})=>migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0]}],tracks:[],...extra});
const glbJSON=bytes=>{let dv=new DataView(bytes.buffer,bytes.byteOffset),n=dv.getUint32(12,true);return JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)))};

test('lưu clip 1–2 s giữ kênh đầu dù hai key điều khiển ở giây 0 và 4',()=>{
  const p=base({tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,0],[4,60]]},{actor:'A',joint:'chest',axis:'y',keys:[[1,0],[2,20]]}]});
  const clip=extractClip(p,'A',1,2),head=clip.channels['head.y'];
  assert.ok(head,'có kênh head.y');assert.ok(clip.channels['chest.y']);
  for(const u of [.1,.5,.9,1])assert.ok(Math.abs(sample(head,u)-sample(p.tracks[0].keys,1+u))<.05,`đầu ở ${1+u}s`);
  assert.equal(head.at(-1)[0],1);
  // key nằm trọn trong vùng chọn vẫn giữ nguyên ease, không bị lấy mẫu
  assert.deepEqual(clip.channels['chest.y'],[[1,20,'smooth']]);
});

test('đổi tốc độ 2× và cắt đoạn 1–3 s: khoá key và mục tiêu IK đi theo tư thế',()=>{
  let p=base({tracks:[{actor:'A',joint:'L_elbow',axis:'x',keys:[[0,0],[2,-40],[4,-10]]},{actor:'A',joint:'L_shoulder',axis:'z',keys:[[0,0],[4,30]]}]});
  const g=readGoal(p,'A','L_wrist',2);p=storeGoal(p,'A','L_wrist',2,g);p.studio.manualLocks=[{actor:'A',frame:60}];
  assert.equal(readGoal(p,'A','L_wrist',2).saved,true);
  const fast=retimeScene(p,2);
  assert.deepEqual(fast.studio.manualLocks,[{actor:'A',frame:30}]);
  assert.equal(readGoal(fast,'A','L_wrist',1).saved,true);assert.equal(fast.studio.ikKeys[0].t,1);
  const cut=extractScene(p,1,3);
  assert.deepEqual(cut.studio.manualLocks,[{actor:'A',frame:30}]);
  assert.equal(readGoal(cut,'A','L_wrist',1).saved,true);
  // khoá / mục tiêu nằm ngoài đoạn cắt thì bỏ
  const tail=extractScene(p,2.5,4);assert.deepEqual(tail.studio.manualLocks,[]);assert.deepEqual(tail.studio.ikKeys,[]);
});

test('GLB: lưới đạo cụ có xương được skin, đầu gậy bám đốt trên',()=>{
  const p=base({duration:1,objects:[{name:'Gậy',shape:'staff',position:[0,1,0],size:[.05,1.2,.05],bones:[{id:'b1',name:'Đốt',parent:'b0',pos:[0,0,0]},{id:'b0',name:'Gốc',parent:null,pos:[0,-.5,0]}]}],
    tracks:[{actor:'@object:0',joint:'b1',axis:'x',keys:[[0,0],[1,60]]}]});
  assert.deepEqual(validate(p).errors,[]);
  const g=glbJSON(makeGLB(p)),skin=g.skins.find(s=>s.name==='Gậy');
  assert.ok(skin,'có skin cho gậy');assert.equal(skin.joints.length,2);
  const [b0,b1]=['Gậy_b0','Gậy_b1'].map(n=>g.nodes.findIndex(x=>x.name===n));
  assert.deepEqual(skin.joints,[b0,b1],'cha đứng trước con');
  assert.ok(Math.abs(g.nodes[b1].translation[1]-.6)<1e-6,'đốt trên cách gốc 0,6 m (đơn vị mét, không qua scale)');
  const skinned=g.nodes.findIndex(n=>n.skin===g.skins.indexOf(skin));assert.ok(g.scenes[0].nodes.includes(skinned),'nút lưới skin ở gốc cảnh');
  const prim=g.meshes[g.nodes[skinned].mesh].primitives[0];assert.ok(prim.attributes.JOINTS_0!==undefined&&prim.attributes.WEIGHTS_0!==undefined);
  assert.ok(g.animations[0].channels.some(c=>c.target.node===b1&&c.target.path==='rotation'));
  // trọng số: đỉnh ở đầu gậy theo đốt trên, đỉnh ở chân gậy theo đốt gốc
  const bones=[{id:'b0',parent:null,pos:[0,-.5,0]},{id:'b1',parent:'b0',pos:[0,0,0]}],{J,W}=propSkinWeights(new Float32Array([0,.6,0,0,-.6,0]),bones,[.05,1.2,.05]);
  const main=v=>W[v*4]>=W[v*4+1]?J[v*4]:J[v*4+1];assert.equal(main(0),1);assert.equal(main(1),0);
  for(let v=0;v<2;v++)assert.ok(Math.abs(W[v*4]+W[v*4+1]+W[v*4+2]+W[v*4+3]-1)<1e-6);
});

test('GLB: cảnh 1,01 s ở 30 fps có frame cuối đúng 1,01 s, cảnh tròn giây không đổi',()=>{
  const p=base({duration:1.01,tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,0],[1.01,60]]}]});
  assert.equal(frameTimes(p).at(-1),1.01);assert.equal(frameTimes(base({duration:1})).length,31);assert.equal(frameTimes(base({duration:1})).at(-1),1);
  const g=glbJSON(makeGLB(p));assert.ok(Math.abs(g.accessors[0].max[0]-1.01)<1e-6);
});

test('timeline: khoá chân và tư thế bàn tay thuộc đúng chi',()=>{
  assert.equal(groupFor('L_foot'),'LLeg');assert.equal(groupFor('R_foot'),'RLeg');
  assert.equal(groupFor('R_hand'),'RArm');assert.equal(groupFor('L_hand'),'LArm');
  assert.equal(groupFor('head'),'body');assert.equal(groupFor('chest'),'body');
});

test('Graph Editor và tự lưu phụ kiện (mã nguồn)',()=>{
  const e=src('engine.js'),w=src('workspaces.js');
  assert.match(e,/a\[0\]==='r'\?tf\.rotDeg\[/,'thêm key xoay đạo cụ đọc rotDeg');assert.doesNotMatch(e,/tf\.rot\[/);
  assert.match(e,/!atFrame\(old,k\[0\]\)&&\(project\.studio\?\.manualLocks\|\|\[\]\)\.some/,'dời key kiểm tra khoá');
  assert.match(e,/function dropSnapshot\(\)\{history\.pop\(\);future=lastFuture/);assert.match(e,/if\(!setEase\(e\)\)dropSnapshot\(\)/);
  assert.match(w,/let owner=active;accSaveTimer=setTimeout\(\(\)=>\{accSaveTimer=0;if\(active===owner\)/);
  assert.match(w,/function choose\(id\)\{[^\n]*if\(active&&active!==id&&mode==='character'&&!rigEdit&&\(accSaveTimer\|\|formDirty\(\)\)\)return keepThen/);
});
