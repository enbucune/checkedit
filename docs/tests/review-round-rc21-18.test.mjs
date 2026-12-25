// RC21.18 · Lỗi review sau đợt thiết kế lại nút bấm: Shift+Delete xoá nhầm vùng, bấm lại thẻ nhân vật mất mô tả,
// dán vùng lần 2 ra chuyển động khác, giãn đoạn qua cuối cảnh làm lệch khoá / mục tiêu IK.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,sample} from '../core.js';
import {moveKeys,captureKeys,pasteKeys,scaleRange} from '../library.js';
import {readGoal,storeGoal} from '../precision.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const base=(extra={})=>migrate({fps:30,characters:[{id:'A',position:[0,0,0]}],tracks:[],...extra});
const at=(p,f)=>p.tracks[0].keys.find(k=>Math.round(k[0]*p.fps)===f)?.[1];

test('Shift+Delete luôn xoá mọi key tại mốc như menu ghi; vùng chọn dùng Ctrl/⌘+Delete',()=>{
  const e=src('engine.js'),w=src('workflow-ui.js');
  assert.match(e,/if\(c==='Delete'\|\|c==='Backspace'\)\{e\.preventDefault\(\);if\(e\.repeat\)return;if\(!e\.shiftKey&&selFrames\.size&&selLayer===workspaceLayer\(\)\)deleteChosen\(\);else if\(workspace\(\)==='film'\|\|e\.shiftKey\)deleteKey\(\);else \$\('scopeDelete'\)\.click\(\);return\}/); // RC21.149 · Delete trơn: có key đang tô vàng thì xoá đúng các key đó
  assert.doesNotMatch(e,/e\.shiftKey\)selFrames\.size\?deleteSelection\(\)/);
  assert.match(e,/if\(mod\)\{if\(c==='Delete'\|\|c==='Backspace'\)\{e\.preventDefault\(\);if\(!e\.repeat&&selFrames\.size\)deleteSelection\(\);return\}/);
  assert.match(w,/item\('Vùng đang chọn trên timeline', 'Ctrl\/⌘\+Delete'/);
});

test('bấm lại thẻ nhân vật / tài nguyên đang chỉnh dở không nạp lại form',()=>{
  const w=src('workspaces.js');
  assert.match(w,/b\.onclick=\(\)=>\{if\(a\.libraryId===active&&mode==='character'&&!rigEdit&&\(accSaveTimer\|\|formDirty\(\)\)\)\{[^}]*return\}safe\(\(\)=>choose\(a\.libraryId\)\)\}/);
  assert.match(w,/b\.onclick=\(\)=>\{if\(a\.assetId===assetActive&&formDirty\(\)\)\{[^}]*return\}safe\(\(\)=>chooseAsset\(a\.assetId\)\)\}/);
});

test('dán cùng một vùng hai lần cho cùng chuyển động dù lần dán đầu đè lên vùng nguồn',()=>{
  const mk=()=>base({duration:6,tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,10],[1,20]]}]});
  // cách cũ (đọc lại vùng nguồn): lần 2 ra 10° / 10°
  let old=mk();moveKeys(old,[0,30],1,{copy:true,layer:'motion'});moveKeys(old,[0,30],3,{copy:true,layer:'motion'});
  assert.equal(at(old,120),10,'tái hiện lỗi cũ');
  const p=mk(),clip=captureKeys(p,[0,30],{layer:'motion'});
  pasteKeys(p,clip,1,{layer:'motion'});pasteKeys(p,clip,3,{layer:'motion'});
  assert.deepEqual([at(p,30),at(p,60)],[10,20]);assert.deepEqual([at(p,90),at(p,120)],[10,20]);
  assert.equal(at(p,0),10);
  // camera: chỉ đụng key camera
  const q=base({duration:4,tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,5]]}],cameraKeys:[[0,0,10,3,'smooth'],[1,90,10,3,'smooth']]});
  const cc=captureKeys(q,[0,30],{layer:'camera'});pasteKeys(q,cc,1,{layer:'camera'});pasteKeys(q,cc,2,{layer:'camera'});
  assert.deepEqual(q.cameraKeys.map(k=>[Math.round(k[0]*30),k[1]]),[[0,0],[30,0],[60,0],[90,90]]);
  assert.deepEqual(q.tracks[0].keys,[[0,5]]);
});

test('dán vùng: không đè key đang khoá, tạo lại track đã bị xoá, nối dài cảnh',()=>{
  const p=base({duration:2,tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,10],[1,20],[2,0]]}]});p.studio={...p.studio,manualLocks:[{actor:'A',frame:60}]};
  const clip=captureKeys(p,[0,30],{layer:'motion'});
  assert.throws(()=>pasteKeys(p,clip,2,{layer:'motion'}),/bảo vệ/);
  p.tracks=[];pasteKeys(p,clip,3,{layer:'motion'});
  assert.deepEqual(p.tracks[0].keys.map(k=>[Math.round(k[0]*30),k[1]]),[[90,10],[120,20]]);assert.equal(p.duration,4);
});

test('giãn đoạn 1–2 s thành 1–3 s ở cảnh 2 s: khoá và mục tiêu IK theo key tới frame 90',()=>{
  let p=base({duration:2,tracks:[{actor:'A',joint:'L_elbow',axis:'x',keys:[[0,0],[1,-20],[2,-40]]},{actor:'A',joint:'L_shoulder',axis:'z',keys:[[0,0],[2,30]]}]});
  p=storeGoal(p,'A','L_wrist',2,readGoal(p,'A','L_wrist',2));p.studio.manualLocks=[{actor:'A',frame:60}];
  scaleRange(p,1,2,2);
  assert.equal(p.duration,3);
  assert.ok(p.tracks[0].keys.some(k=>Math.round(k[0]*30)===90),'key cổ tay tới frame 90');
  assert.deepEqual(p.studio.manualLocks,[{actor:'A',frame:90}]);
  assert.equal(p.studio.ikKeys.length,1);assert.equal(p.studio.ikKeys[0].t,3);
  assert.equal(readGoal(p,'A','L_wrist',3).saved,true);
  assert.ok(Math.abs(sample(p.tracks[0].keys,3)+40)<1e-9);
});

// ---- 7 lỗi review trước: kho ZIP, BVH, gói Flow ----
import {exportPack,importPack} from '../studio-pack.js';
import {makeFlowPack} from '../exporters.js';
const memStorage=(init={},{quotaKey}={})=>{const m=new Map(Object.entries(init));return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{if(k===quotaKey){const e=Error('The quota has been exceeded.');e.name='QuotaExceededError';throw e}m.set(k,String(v))},removeItem:k=>m.delete(k),map:m}};
const memStores=(init={models:[],accessories:[]},{failOn}={})=>{const s={models:new Map(init.models.map(r=>[r.id,r])),accessories:new Map(init.accessories.map(r=>[r.id,r]))};
  return {s,dumpStores:async()=>({models:[...s.models.values()],accessories:[...s.accessories.values()]}),
    putRecords:async(store,recs)=>{if(store===failOn&&recs.length)throw Object.assign(Error('QuotaExceededError'),{name:'QuotaExceededError'});for(const r of recs)s[store].set(r.id,r)},
    removeRecords:async(store,ids)=>{for(const id of ids)s[store].delete(id)}}};
const asFile=blob=>({arrayBuffer:()=>blob.arrayBuffer()});
const modelRec=(id,text)=>({id,name:id,ext:'glb',blob:new Blob([text])});
const packWith=async()=>(await exportPack({stores:memStores({models:[modelRec('m1','MỚI'),modelRec('m2','MỚI 2')],accessories:[modelRec('a1','PHỤ KIỆN MỚI')]}),storage:memStorage({'ams-rc9-library':JSON.stringify([{libraryId:'c1',name:'Mới'}])}),backupKey:'bk'})).blob;
const text=async r=>await r.blob.text();

test('nhập ZIP khi localStorage đầy: báo lỗi và model cũ KHÔNG bị ghi đè',async()=>{
  const blob=await packWith(),db=memStores({models:[modelRec('m1','CŨ')],accessories:[]}),ls=memStorage({'ams-rc9-library':'[{"libraryId":"c0"}]'},{quotaKey:'ams-rc9-library'});
  await assert.rejects(importPack(asFile(blob),{stores:db,storage:ls,backupKey:'bk'}),/Bộ nhớ trình duyệt đã đầy · chưa nạp gì/);
  assert.equal(await text(db.s.models.get('m1')),'CŨ');assert.equal(db.s.models.has('m2'),false);assert.equal(db.s.accessories.size,0);
  assert.equal(ls.getItem('ams-rc9-library'),'[{"libraryId":"c0"}]');
});

test('nhập ZIP: IndexedDB đầy giữa chừng thì trả lại model cũ, xoá model mới và hoàn lại localStorage',async()=>{
  const blob=await packWith(),db=memStores({models:[modelRec('m1','CŨ')],accessories:[]},{failOn:'accessories'}),ls=memStorage({'ams-rc9-library':'[{"libraryId":"c0"}]'});
  await assert.rejects(importPack(asFile(blob),{stores:db,storage:ls,backupKey:'bk'}),/chưa nạp gì vào máy này/);
  assert.equal(await text(db.s.models.get('m1')),'CŨ');assert.equal(db.s.models.has('m2'),false);
  assert.equal(ls.getItem('ams-rc9-library'),'[{"libraryId":"c0"}]');assert.equal(ls.getItem('bk'),null);
  // trường hợp bình thường vẫn nạp đủ
  const ok=memStores({models:[modelRec('m1','CŨ')],accessories:[]}),ls2=memStorage();await importPack(asFile(blob),{stores:ok,storage:ls2,backupKey:'bk'});
  assert.equal(await text(ok.s.models.get('m1')),'MỚI');assert.ok(ok.s.models.has('m2'));assert.ok(ok.s.accessories.has('a1'));
});

test('BVH nhiều nhân vật: id ra cùng tên tệp thì thêm hậu tố, không file nào bị đè (mã nguồn)',()=>{
  const e=src('engine.js'),safe=s=>String(s).replace(/[^\p{L}\p{N}_-]+/gu,'_').slice(0,40)||'x';
  assert.equal(safe('A.1'),safe('A 1'),'tái hiện: hai id ra cùng tên');
  assert.match(e,/let used=new Set\(\),name=id=>\{let b=safeName\(id\),n=b,i=2;while\(used\.has\(n\.toLowerCase\(\)\)\)n=b\+'_'\+i\+\+;used\.add\(n\.toLowerCase\(\)\);return n\};save\(new Blob\(\[zipStore\(ids\.map\(id=>\(\{name:name\(id\)\+'\.bvh'/);
});

const K=(t,az,ease='smooth')=>[t,az,10,5,ease,0,1,0];
test('Flow: điểm cắt camera — khung cuối shot trước dùng camera shot trước, mô tả không thành "orbit"',()=>{
  const p=base({duration:4,cameraKeys:[K(0,0),K(1.98,0),K(2,90,'hold'),K(4,90)]});
  const fp=makeFlowPack(p,{seg:2});
  assert.deepEqual(fp.segments.map(s=>[s.a,s.b]),[[0,2],[2,4]]);
  const end=fp.frames.find(f=>f.camT!==undefined);assert.ok(end&&end.t===2&&end.camT<2,'có khung cuối riêng trước điểm cắt');
  assert.match(fp.segments[0].prompt,new RegExp('Last frame: '+end.file.replace('.','\\.')));
  assert.match(fp.segments[1].prompt,/First frame: k01_2\.00s\.png/);
  assert.match(fp.segments[0].prompt,/Camera:[^\n]*static camera/,'shot 1 đứng yên, không phải orbit 90°');
  assert.match(fp.readme,/_het-shot-truoc/);
});

test('Flow: điểm cắt lệch lưới frame làm tròn lên; cảnh 1,01 s giữ mốc cuối 1,01 s',()=>{
  const p=base({duration:3,cameraKeys:[K(0,0),K(1,0),K(1.01,90,'hold'),K(3,90)]});
  const cuts=makeFlowPack(p,{seg:2}).segments.map(s=>s.a);
  assert.ok(cuts.some(t=>Math.abs(t-31/30)<1e-9),'cắt tại frame 31 (1,033 s), sau điểm cắt 1,01 s: '+cuts);
  const q=base({duration:1.01});const fp=makeFlowPack(q,{seg:2});
  assert.equal(fp.frames.at(-1).t,1.01);assert.equal(fp.segments.at(-1).b,1.01);
});
