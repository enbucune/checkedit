// RC21.18 · Lỗi review đợt 8: clip dịch chuyển phụ kiện ghi key đầu "undefined", clip phụ kiện có dấu chấm trong uid bị tách sai,
// lưu lại pose trùng tên khi ghi lỗi làm mất bản cũ, hoàn tác lần đầu thêm đòn cá nhân vẫn để clip trong cảnh.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,validate} from '../core.js';
import {extractClip,applyClip,applyMotion,useLibMotion,setKey,splitChannel,mirrorClip} from '../library.js';
const scene=()=>migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0],accessories:[{uid:'ear.left',assetId:'obj:x',mode:'bone',joint:'head'}]}],tracks:[]});
const accKeys=(p,ax)=>p.tracks.find(t=>t.joint==='acc:ear.left'&&t.axis===ax).keys;

test('dùng lại clip khuyên tai (uid "ear.left", dịch py + xoay z) ở giây 2: cảnh vẫn hợp lệ, key đầu đúng giá trị đang có',()=>{
  const p=scene();assert.deepEqual(validate(p).errors,[]);
  setKey(p,'A','acc:ear.left','py',0,0);setKey(p,'A','acc:ear.left','py',1,.02);setKey(p,'A','acc:ear.left','z',0,0);setKey(p,'A','acc:ear.left','z',1,30);
  const clip=extractClip(p,'A',0,1);assert.deepEqual(Object.keys(clip.channels).sort(),['acc:ear.left.py','acc:ear.left.z']);
  assert.deepEqual(splitChannel('acc:ear.left.z'),['acc:ear.left','z']);assert.deepEqual(splitChannel('L_elbow.x'),['L_elbow','x']);
  const q=structuredClone(p);useLibMotion(q,clip,'Khuyên');applyMotion(q,'A','Khuyên',2);
  assert.deepEqual(validate(q).errors,[]);assert.ok(!q.tracks.some(t=>t.joint==='acc:ear'));
  const py=accKeys(q,'py'),z=accKeys(q,'z');
  assert.deepEqual(py.find(k=>k[0]===2).slice(0,2),[2,.02],'key đầu py = giá trị đang có ở giây 2');assert.deepEqual(py.at(-1).slice(0,2),[3,.02]);
  assert.deepEqual(z.find(k=>k[0]===2).slice(0,2),[2,30],'key đầu z = góc đang có, không phải 0');
  // phụ kiện chưa có track: dùng giá trị nghỉ (tỷ lệ 1, còn lại 0)
  const r=scene();applyClip(r,'A',0,{duration:1,channels:{'acc:ear.left.sx':[[1,1.5]],'acc:ear.left.px':[[1,.01]]}});assert.deepEqual(validate(r).errors,[]);
  assert.equal(accKeys(r,'sx')[0][1],1);assert.equal(accKeys(r,'px')[0][1],0);
  assert.deepEqual(Object.keys(mirrorClip(clip).channels).sort(),['acc:ear.left.py','acc:ear.left.z']);
});

test('tìm động tác tương thích tách tên kênh ở dấu chấm cuối (mã nguồn)',()=>{
  const s=fs.readFileSync(new URL('../studio-motion.js',import.meta.url),'utf8');
  assert.match(s,/function clipProject\(clip,p\)\{[^\n]*let \[joint,axis\]=splitChannel\(key\)/);assert.doesNotMatch(s,/key\.split\('\.'\)/);
});

test('lưu lại pose / đòn khi ghi lỗi giữ bản cũ; thêm đòn cá nhân chép clip sau snapshot (mã nguồn)',()=>{
  const e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/let keep=\{\.\.\.myLib\.poses\},n=libPut\(myLib,'poses'[^\n]*if\(!saveMyLib\(\)\)\{myLib\.poses=keep;return\}/);
  assert.match(e,/keepM=\{\.\.\.myLib\.motions\},n=libPut\(myLib,'motions',name,clip\),ok=saveMyLib\(\);if\(!ok\)myLib\.motions=keepM;/);
  assert.doesNotMatch(e,/delete myLib\.(poses|motions)\[n\]/);
  assert.match(e,/ snapshot\(\);try\{if\(prep\)name=prep\(\);let q=structuredClone\(project\)/);
  assert.match(e,/catch\(e\)\{dropSnapshot\(\);if\(prep\)\{let l=JSON\.parse\(lib0\);if\(l===null\)delete project\.library;else project\.library=l\}/);
  assert.match(e,/try\{_add\(\(\)=>useLibMotion\(project,clip,v\.slice\(3\)\)\)\}finally/);
});
