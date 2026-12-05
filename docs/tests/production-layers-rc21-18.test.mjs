// RC21.18 · Lỗi review đợt 4: lưu tập phim mất studio, Bake xoá layer đang tắt, camera tự động đổi góc ngoài đoạn,
// camera bám ghi shot vào camera nền, lưu nhận diện nhân vật liên kết kho bị trả về tên cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,validate} from '../core.js';
import {cameraAt} from '../exporters.js';
import {setEpisode,directCamera,productionPackage} from '../studio-production.js';
import {followCamera} from '../target-motion.js';
import {addCamera,addShot,compileShots} from '../production.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const base=(extra={})=>migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0]}],
  tracks:[{actor:'A',joint:'$root',axis:'x',keys:[[0,0],[4,2]]}],cameraKeys:[[0,0,10,5,'smooth',0,1,0],[4,20,10,5,'smooth',0,1,0]],...extra});
const az=(p,t)=>cameraAt(p,t).state[0];

test('lưu thông tin tập phim giữ mục tiêu IK, khoá key và workBudget',()=>{
  const ik={actor:'A',joint:'L_wrist',t:1,target:[0,1,0],pole:[0,0,1],rotation:[0,0,0,1],pose:'x'};
  const p=base({studio:{ikKeys:[ik],manualLocks:[{actor:'A',frame:30}],workBudget:{frames:5000},series:'old'}});
  const q=setEpisode(p,{scene:'S02'});
  assert.equal(q.studio.scene,'S02');assert.equal(q.studio.series,'');
  assert.deepEqual(q.studio.ikKeys,[ik]);assert.deepEqual(q.studio.manualLocks,[{actor:'A',frame:30}]);assert.deepEqual(q.studio.workBudget,{frames:5000});
});

test('gói sản xuất giữ khoá key đã dời theo từng clip',()=>{
  const p=base({studio:{scene:'S02',manualLocks:[{actor:'A',frame:90}]}});
  const pkg=productionPackage(p,0,4,2),f=pkg.files.find(x=>x.name==='clip-002/project.json');
  const clip2=JSON.parse(typeof f.data==='string'?f.data:new TextDecoder().decode(f.data));
  assert.equal(clip2.studio.scene,'S02');assert.deepEqual(clip2.studio.manualLocks,[{actor:'A',frame:30}]);
});

test('camera tự động cho đoạn 2–3 s không đổi góc máy ngoài đoạn',()=>{
  const p=base(),q=directCamera(p,2,3,{mode:'group',actor:'A'});
  assert.deepEqual(validate(q).errors,[]);
  for(let f=0;f<=59;f++)assert.ok(Math.abs(az(q,f/30)-az(p,f/30))<1e-6,`frame ${f}: ${az(q,f/30)} vs ${az(p,f/30)}`);
  for(let f=91;f<=120;f++)assert.ok(Math.abs(az(q,f/30)-az(p,f/30))<1e-6,`frame ${f}`);
  assert.ok(Math.abs(az(q,1)-az(p,1))<1e-9);
});

test('camera bám nhân vật không ghi shot đã ghép vào camera nền',()=>{
  let p=base();p=addCamera(p,'Cận',[100,5,3,0,1,0,35]);p=addShot(p,'Shot 1',p.production.cameras[0].id,0,1);p=compileShots(p);
  assert.ok(Math.abs(az(p,.5)-100)<1e-6,'shot đang ghép');
  let q=followCamera(p,'A','hips',2,3);
  assert.ok(Math.abs(az(q,.5)-100)<1e-6,'camera đang dùng vẫn có shot');
  q={...q,production:{...q.production,shots:[]}};q=compileShots(q);
  assert.ok(Math.abs(az(q,.5)-az(base(),.5))<1e-6,`sau khi xoá shot, giây 0,5 về camera nền (${az(q,.5)})`);
});

test('directCamera cũng không chép shot vào camera nền',()=>{
  let p=base();p=addCamera(p,'Cận',[100,5,3,0,1,0,35]);p=addShot(p,'Shot 1',p.production.cameras[0].id,0,1);p=compileShots(p);
  let q=directCamera(p,2,3,{actor:'A'});q={...q,production:{...q.production,shots:[]}};q=compileShots(q);
  assert.ok(Math.abs(az(q,.5)-az(base(),.5))<1e-6);
});

test('Bake giữ layer đang tắt; lưu nhận diện ghi tên / mô tả vào kho (mã nguồn)',()=>{
  const e=src('engine.js');
  assert.match(e,/let kept=layers\.filter\(l=>!l\.enabled\|\|l\.weight===0\);[^\n]*layers=kept;renderLayers\(\)/);
  assert.match(e,/function writeLibIdentity\(map\)/);
  assert.match(e,/writeLibIdentity\(\{\[lib\.libraryId\]:\{name:c\.name\|\|lib\.name,desc:c\.desc\|\|''\}\}\);/);
  assert.match(e,/h\.__libraryIdentity=before/);assert.match(e,/if\(libIdent\)\{[^\n]*writeLibIdentity\(libIdent\)\}/);
});
