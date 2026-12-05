// RC21.18 · Lỗi review đợt 6: xuất làm mất bản nháp, Flow quay liên tục qua điểm cắt, Flow bỏ ghi chú ở ranh giới,
// video điều khiển dư một frame, Flow coi nhân vật to là đang nhảy, OpenPose không theo tỷ lệ rig.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,evalPose,fk} from '../core.js';
import {makeFlowPack,cameraCutTimes,videoFrames,describeMotion,poseKeypoints} from '../exporters.js';
const sample=f=>migrate(JSON.parse(fs.readFileSync(new URL('../samples/'+f,import.meta.url))));
const base=(extra={})=>migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0]}],tracks:[],...extra});

test('Flow: đoạn 0–2 s của "Hành lang pha lê" tách tại điểm cắt camera giây 1',()=>{
  const p=sample('hanh-lang-pha-le.json');assert.ok(cameraCutTimes(p).includes(1));
  const f=makeFlowPack(p,{t0:0,t1:2,seg:2});
  assert.deepEqual(f.segments.map(s=>[s.a,s.b]),[[0,1],[1,2]]);
  // không có điểm cắt thì vẫn chia theo độ dài đã chọn
  assert.deepEqual(makeFlowPack(base(),{seg:2}).segments.map(s=>[s.a,s.b]),[[0,2],[2,4]]);
});

test('Flow: ghi chú đúng mốc chuyển đoạn không bị mất',()=>{
  const p=base({notes:[0,1,2,3,4].map(t=>({t,text:'ghi chú '+t}))});
  const segs=makeFlowPack(p,{seg:2}).segments,has=(s,t)=>s.prompt.includes('ghi chú '+t);
  for(const t of [0,1,2,3,4])assert.equal(segs.filter(s=>has(s,t)).length,1,`ghi chú ${t}s xuất hiện đúng một lần`);
  assert.ok(has(segs[1],2),'ghi chú 2 s thuộc đoạn 2–4 s');assert.ok(has(segs[1],4),'ghi chú ở mốc cuối thuộc đoạn cuối');
  assert.match(segs[1].prompt,/- 2\.0s: ghi chú 2/);
});

test('video điều khiển: đoạn 1 s ở 30 fps có đúng 30 frame, dài đúng 1 s',()=>{
  const p=base(),v=videoFrames(p,0,1);assert.equal(v.length,30);assert.ok(Math.abs(v.at(-1).t-29/30)<1e-6);
  assert.equal(v.at(-1).timestamp+v.at(-1).duration,1e6);
  const odd=videoFrames(base({duration:1.01}),0,1.01);assert.equal(odd.length,31);assert.equal(odd.at(-1).timestamp+odd.at(-1).duration,1010000);
  const e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/let vf=videoFrames\(project,t0,t1\),ts=vf\.map\(f=>f\.t\)/);assert.match(e,/timestamp:vf\[i\]\.timestamp,duration:vf\[i\]\.duration/);
});

test('Flow: nhân vật bodyScale 2 đứng yên không bị mô tả là đang nhảy',()=>{
  for(const s of [.5,1,2]){const p=base({characters:[{id:'A',position:[0,0,0],bodyScale:s}]});
    assert.ok(!describeMotion(p,'A',0,1).some(x=>/jump/.test(x)),'bodyScale '+s)}
  // nhảy thật vẫn được nhận ra
  const j=base({tracks:[{actor:'A',joint:'$root',axis:'y',keys:[[0,0],[.5,.5],[1,0]]}]});assert.ok(describeMotion(j,'A',0,1).some(x=>/jump/.test(x)));
});

test('OpenPose: mắt và đầu ngón tay co theo bodyScale như cổ tay',()=>{
  const kp=s=>poseKeypoints(fk(evalPose(base({characters:[{id:'A',position:[0,0,0],bodyScale:s}]}),'A',0))),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const small=kp(.5),big=kp(2);
  assert.ok(Math.abs(d(big.body[4],big.body[7])/d(small.body[4],small.body[7])-4)<1e-6,'hai cổ tay ×4');
  assert.ok(Math.abs(d(big.body[14],big.body[15])/d(small.body[14],small.body[15])-4)<1e-6,'hai mắt ×4');
  assert.ok(Math.abs(d(big.hands.R[4],big.hands.R[3])/d(small.hands.R[4],small.hands.R[3])-4)<1e-6,'đầu ngón ×4');
});

test('xuất giữ bản nháp tư thế / camera (mã nguồn)',()=>{
  const e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/let prev=time,keepDraft=new Map\(draft\),keepCam=camDraft;exporting=true/);
  assert.match(e,/finally\{[^\n]*for\(let \[g,v\] of keepDraft\)draft\.set\(g,v\);camDraft=keepCam;draw\(\)\}\}/);
});
