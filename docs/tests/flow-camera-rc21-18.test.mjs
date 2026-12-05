// RC21.18 · Lỗi review đợt 9: Flow mô tả camera trượt ngang là đứng yên. Kèm kiểm tra lại đúng các kịch bản review
// (GLB 1,01 s, nhân vật bodyScale 2, ghi chú ở ranh giới, OpenPose tai / đầu ngón) đã sửa ở các bản trước.
import test from 'node:test';
import assert from 'node:assert/strict';
import {migrate,evalPose,fk} from '../core.js';
import {makeGLB,makeFlowPack,poseKeypoints} from '../exporters.js';
const scene=(extra={})=>migrate({fps:30,duration:2,characters:[{id:'A',position:[0,0,0]}],tracks:[],...extra});
const cam=k=>makeFlowPack(scene({cameraKeys:k}),{seg:2}).segments[0].prompt.match(/Camera:[^\n]*/)[0];
const K=(az,el,d,tx,ty,tz,lens)=>[0,az,el,d,'linear',tx,ty,tz,...(lens?[lens]:[])];
const glbJSON=b=>{let dv=new DataView(b.buffer,b.byteOffset),n=dv.getUint32(12,true);return JSON.parse(new TextDecoder().decode(b.subarray(20,20+n)))};

test('Flow: camera trượt ngang 2 m, giữ góc và khoảng cách → "truck", không phải "static camera"',()=>{
  const at=(t,k)=>{k[0]=t;return k};
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(0,10,5,2,1,0))]),/truck right 2\.0 m/);
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(0,10,5,-2,1,0))]),/truck left 2\.0 m/);
  assert.match(cam([K(90,10,5,0,1,0),at(2,K(90,10,5,0,1,-2))]),/truck right 2\.0 m/,'camera nhìn từ +X: dời về −Z là sang phải khung hình');
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(0,10,5,0,2,0))]),/pedestal up 1\.0 m/);
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(0,10,5,0,1,-2))]),/moves: push in\./,'tiến theo hướng nhìn');
  assert.match(cam([K(0,10,5,0,1,0,24),at(2,K(0,10,5,0,1,0,85))]),/zoom in/);
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(40,10,5,0,1,0))]),/moves: orbit left 40°\./,'quay quanh không bị tính thành tiến / lùi');
  assert.match(cam([K(0,10,5,0,1,0),at(2,K(0,10,5,.1,1,0))]),/static camera/,'rung nhỏ vẫn là đứng yên');
});

test('kịch bản review đợt 9 đã sửa trước đó vẫn đúng',()=>{
  const p=migrate({fps:30,duration:1.01,characters:[{id:'A',position:[0,0,0]}],tracks:[{actor:'A',joint:'head',axis:'y',keys:[[0,0],[1,0],[1.01,90]]}]});
  const g=glbJSON(makeGLB(p));assert.equal(g.animations.length,1);assert.ok(Math.abs(g.accessors[g.animations[0].samplers[0].input].max[0]-1.01)<1e-6);
  assert.ok(!makeFlowPack(scene({characters:[{id:'A',position:[0,0,0],bodyScale:2}]}),{seg:2}).segments[0].prompt.includes('jump'));
  const segs=makeFlowPack(scene({duration:4,notes:[0,1,2].map(t=>({t,text:'ghi chú '+t}))}),{seg:2}).segments;
  assert.deepEqual(segs.map(s=>s.prompt.match(/ghi chú \d/g)),[['ghi chú 0','ghi chú 1'],['ghi chú 2']]);
  const kp=s=>poseKeypoints(fk(evalPose(scene({characters:[{id:'A',position:[0,0,0],bodyScale:s}]}),'A',0))),d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const [one,two]=[kp(1),kp(2)];assert.ok(Math.abs(d(two.body[16],two.body[17])/d(one.body[16],one.body[17])-2)<1e-6,'tai ×2');
  assert.ok(Math.abs(d(two.hands.R[4],two.hands.R[3])/d(one.hands.R[4],one.hands.R[3])-2)<1e-6,'đầu ngón ×2');
});
