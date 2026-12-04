// RC21.18 · Năm lỗi review RC21.16: xuất / nhập kho đúng cảnh, gộp thư viện chuyển động, gói thiếu file không ghi gì,
// xoá nhân vật đang cầm đạo cụ, nhân bản đạo cụ đang cầm.
// Kho IndexedDB và localStorage được giả lập trong bộ nhớ (truyền qua tham số stores / storage của exportPack, importPack).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {exportPack,importPack,sceneBackupKey} from '../studio-pack.js';
import {zipStore} from '../exporters.js';
import {migrate,validate,propTransform} from '../core.js';
import {removeCharacter,duplicateObject,newLibrary} from '../library.js';

const memStorage=(init={})=>{const m=new Map(Object.entries(init));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),map:m}};
const memStores=(init={models:[],accessories:[]})=>{const s={models:new Map(init.models.map(r=>[r.id,r])),accessories:new Map(init.accessories.map(r=>[r.id,r])),writes:0};
  return {s,dumpStores:async()=>({models:[...s.models.values()],accessories:[...s.accessories.values()]}),putRecords:async(store,recs)=>{for(const r of recs){s[store].set(r.id,r);s.writes++}}}};
const asFile=blob=>({arrayBuffer:()=>blob.arrayBuffer()});
const scene=name=>({savedAt:1,time:0,project:{name,characters:[],tracks:[]}});
const sample=()=>migrate(JSON.parse(fs.readFileSync(new URL('../samples/hanh-lang-pha-le.json',import.meta.url))));

test('ô tự lưu: trang mặc định và trang ?scene= là hai ô khác nhau, giống engine.js',()=>{
  const path='/checkedit/index.html';
  assert.equal(sceneBackupKey({pathname:path,search:''}),'ai-motion-studio:/checkedit/index.html:backup');
  assert.equal(sceneBackupKey({pathname:path,search:'?scene=hanh-lang-pha-le.json&env=night'}),'ai-motion-studio:/checkedit/index.html?scene=hanh-lang-pha-le.json:backup');
  assert.equal(sceneBackupKey({pathname:path,search:'?scene=../x.js'}),'ai-motion-studio:/checkedit/index.html:backup');
  const engine=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(engine,/const backupKey=sceneBackupKey\(location\)/);
});

test('xuất / nhập kho trên trang ?scene= dùng đúng cảnh của link đó',async()=>{
  const def='ai-motion-studio:/index.html:backup',link='ai-motion-studio:/index.html?scene=a.json:backup';
  const ls=memStorage({[def]:JSON.stringify(scene('mặc định')),[link]:JSON.stringify(scene('cảnh link'))});
  const {blob,manifest}=await exportPack({stores:memStores(),storage:ls,backupKey:link});
  assert.equal(manifest.scene.project.name,'cảnh link');
  const other=memStorage({[def]:JSON.stringify(scene('cũ mặc định')),[link]:JSON.stringify(scene('cũ link'))});
  await importPack(asFile(blob),{stores:memStores(),storage:other,backupKey:link});
  assert.equal(JSON.parse(other.getItem(link)).project.name,'cảnh link');
  assert.equal(JSON.parse(other.getItem(def)).project.name,'cũ mặc định');
});

test('nhập kho gộp tư thế / đòn riêng vào thư viện đã có trên máy',async()=>{
  const pose=x=>({joints:{L_elbow:[x,0,0]}});
  const mine={...newLibrary(),poses:{'Xbot chào':pose(10)}};
  const theirs={...newLibrary(),poses:{'Xbot chào':pose(10),'Thế kiếm riêng':pose(45),'Trùng tên':pose(1)},motions:{}};
  const here={...mine,poses:{...mine.poses,'Trùng tên':pose(2)}};
  const src=memStorage({'ams:mylib':JSON.stringify(theirs)});
  const {blob}=await exportPack({stores:memStores(),storage:src,backupKey:'k'});
  const ls=memStorage({'ams:mylib':JSON.stringify(here)});
  const x=await importPack(asFile(blob),{stores:memStores(),storage:ls,backupKey:'k',scene:false});
  const lib=JSON.parse(ls.getItem('ams:mylib'));
  assert.deepEqual(Object.keys(lib.poses).sort(),['Thế kiếm riêng','Trùng tên','Trùng tên (2)','Xbot chào'].sort());
  assert.equal(lib.poses['Trùng tên'].joints.L_elbow[0],2,'bản trên máy giữ nguyên');
  assert.equal(lib.poses['Trùng tên (2)'].joints.L_elbow[0],1,'bản trong gói được đặt tên mới');
  assert.equal(x.libraryAdded,2);
});

test('gói thiếu file: báo lỗi trước khi ghi, model đang có trên máy không bị thay',async()=>{
  const old={id:'glb:a',name:'model cũ',blob:new Blob([new Uint8Array([1])])};
  const manifest={type:'ams-studio-pack',version:1,storage:{'ams-rc9-library':JSON.stringify([{libraryId:'n1'}])},scene:scene('trong gói'),
    models:[{id:'glb:a',name:'model mới',file:'models/glb_a.glb',bytes:1}],accessories:[{id:'obj:x',file:'files/obj_x.glb',bytes:1}]};
  const blob=new Blob([zipStore([{name:'manifest.json',data:JSON.stringify(manifest)},{name:'models/glb_a.glb',data:new Uint8Array([2])}])]);
  const db=memStores({models:[old],accessories:[]}),ls=memStorage({k:JSON.stringify(scene('đang làm'))});
  await assert.rejects(importPack(asFile(blob),{stores:db,storage:ls,backupKey:'k'}),/files\/obj_x\.glb.*chưa nạp gì/);
  assert.equal(db.s.writes,0);assert.equal(db.s.models.get('glb:a').name,'model cũ');
  assert.equal(ls.getItem('ams-rc9-library'),null);assert.equal(JSON.parse(ls.getItem('k')).project.name,'đang làm');
});

test('xoá nhân vật từng cầm kiếm: key gắn được dọn, cảnh vẫn hợp lệ',()=>{
  const p=sample();assert.deepEqual(validate(p).errors,[]);
  removeCharacter(p,'A');
  assert.deepEqual(validate(p).errors,[]);
  assert.ok(!p.tracks.some(t=>t.axis==='attach'&&t.keys.some(k=>k[1]?.to==='A')));
  // nhân vật khác vẫn cầm được: key trỏ tới B giữ nguyên, key trỏ tới A thành thả
  const q=sample(),tr=q.tracks.find(t=>t.axis==='attach');tr.keys.push([9,{...tr.keys[1][1],to:'B'}]);
  removeCharacter(q,'A');const left=q.tracks.find(t=>t.axis==='attach');
  assert.deepEqual(left.keys.map(k=>k[1]?.to??null),['B']);assert.deepEqual(validate(q).errors,[]);
});

test('nhân bản kiếm đang cầm ở giây 8: bản sao nằm cạnh tay, chỉ lệch đúng 0,6 m theo X',()=>{
  const p=sample(),t=8,held=propTransform(p,0,t);assert.ok(held.held,'giây 8 kiếm đang trên tay');
  const j=duplicateObject(p,0,t);const copy=propTransform(p,j,t);
  copy.pos.forEach((v,k)=>assert.ok(Math.abs(v-(held.pos[k]+[.6,0,0][k]))<1e-3,`trục ${'xyz'[k]}: ${v} so với ${held.pos[k]}`));
  copy.rotDeg.forEach((v,k)=>assert.ok(Math.abs(((v-held.rotDeg[k]+540)%360)-180)<.01,`góc ${'xyz'[k]}`));
  assert.equal(copy.held,null);assert.deepEqual(validate(p).errors,[]);
});
