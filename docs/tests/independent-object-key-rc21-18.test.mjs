// RC21.18 · Auto-key độc lập trên vật thể mới: chỉnh X ở giây 2 tạo 9 track × mọi mốc của cả cảnh (126 key mỗi track),
// và vật thể chỉ "nháy" đúng 1 frame vì key nhân vật khác ở 1,97 s / 2,03 s cũng bị bảo vệ.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,propTransform,sample,evalLocal,validate} from '../core.js';
import {independentEdits} from '../independent-keys.js';
const scene=()=>{const B=Array.from({length:60},(_,i)=>[i/15,i%7]);return migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0]},{id:'B',position:[1,0,0]}],
  objects:[{name:'Hộp',shape:'box',position:[0,.25,0],size:[.5,.5,.5]}],tracks:[{actor:'B',joint:'head',axis:'y',keys:B},{actor:'A',joint:'L_elbow',axis:'x',keys:[[0,0],[1,-30],[3,-30],[4,0]]}]})};
const objEdits=x=>['x','y','z'].flatMap(a=>[['p','position'],['r',null],['s','size']].map(([pre,f])=>({actor:'@object:0',joint:'$root',axis:pre+a,value:pre==='p'&&a==='x'?x:f?{position:[0,.25,0],size:[.5,.5,.5]}[f]['xyz'.indexOf(a)]:0})));

test('vật thể mới: chỉnh X ở giây 2 chỉ tạo track X, vật thể trượt tới vị trí mới rồi đứng yên',()=>{
  const p=scene(),r=independentEdits(p,2,objEdits(1),'smooth',{skipUnchanged:true}),q={...p,tracks:r.tracks};
  const mine=q.tracks.filter(t=>t.actor==='@object:0');assert.deepEqual(mine.map(t=>t.axis),['px']);
  assert.deepEqual(mine[0].keys.map(k=>k.slice(0,2)),[[0,0],[2,1]]);
  assert.deepEqual([0,1,2,3].map(t=>+propTransform(q,0,t).pos[0].toFixed(3)),[0,.5,1,1]);
  // chỉnh tiếp ở giây 4: key giây 2 giữ nguyên
  const q2={...q,tracks:independentEdits(q,4,objEdits(-.5),'smooth',{skipUnchanged:true}).tracks};
  assert.deepEqual(q2.tracks.find(t=>t.actor==='@object:0').keys.map(k=>k.slice(0,2)),[[0,0],[2,1],[4,-.5]]);assert.deepEqual(validate(q2).errors,[]);
  // không bật skipUnchanged (bấm K) vẫn ghi đủ 9 kênh nhưng mỗi kênh chỉ vài key, không phải mọi mốc của cả cảnh
  const all=independentEdits(p,2,objEdits(1)).tracks.filter(t=>t.actor==='@object:0');assert.equal(all.length,9);assert.ok(all.every(t=>t.keys.length<=2),all.map(t=>t.keys.length).join());
});

test('nhân vật: tư thế ở mọi key của chính nhân vật giữ nguyên; key nhân vật khác không làm khớp mới bị nháy',()=>{
  const p=scene(),q={...p,tracks:independentEdits(p,2,[{actor:'A',joint:'L_elbow',axis:'x',value:-90},{actor:'A',joint:'R_knee',axis:'x',value:40}]).tracks};
  for(const t of [0,1,3,4])assert.ok(Math.abs(evalLocal(q,'A',t).rot.L_elbow[0]-evalLocal(p,'A',t).rot.L_elbow[0])<1e-9,'khuỷu ở '+t+'s');
  assert.equal(evalLocal(q,'A',2).rot.L_elbow[0],-90);
  const knee=q.tracks.find(t=>t.actor==='A'&&t.joint==='R_knee');assert.deepEqual(knee.keys.map(k=>k[0]),[1,2,3],'gối mới chỉ chặn ở key gần nhất của A (1 s, 3 s)');
  assert.ok(Math.abs(evalLocal(q,'A',2+1/30).rot.R_knee[0]-40)<5,'không tụt về 0 ngay frame sau');
  assert.deepEqual(q.tracks.filter(t=>t.actor==='B'),p.tracks.filter(t=>t.actor==='B'));
});

test('auto-key truyền skipUnchanged (mã nguồn)',()=>{
  const e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/result=independentEdits\(project,time,pendingPoseEdits,easeChoice\(\),\{skipUnchanged:mode==='changed'\}\)/);
});
