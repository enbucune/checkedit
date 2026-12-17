import assert from 'node:assert/strict';
import {newProject,setKey} from '../library.js';
import {evalLocal,validate} from '../core.js';
import {neighbours,capture,relativePose,betweenPose,writePose} from '../tween.js';

let p=newProject();p.characters=[{id:'A',position:[0,0,0],color:'#ff0000'}];p.duration=4;
setKey(p,'A','L_elbow','x',0,0);setKey(p,'A','L_elbow','x',2,-90);
setKey(p,'A','R_knee','x',0,10);setKey(p,'A','R_knee','x',2,10);
setKey(p,'A','$root','x',0,0);setKey(p,'A','$root','x',2,1);

// Key trước / sau
assert.deepEqual(neighbours(p,'A',1),{prev:0,next:2});
assert.deepEqual(neighbours(p,'A',0),{prev:null,next:2});
assert.equal(capture(p,'A',1,{mask:'leftArm',root:false}).prev,0);

// Chính giữa = slerp 50% (khuỷu -45°), hông giữa đường
let c=capture(p,'A',1);let mid=betweenPose(c,.5);
assert.ok(Math.abs(mid.rot.L_elbow[0]+45)<.01,'khuỷu giữa');assert.ok(Math.abs(mid.pos[0]-.5)<1e-6);
let n=writePose(p,c,mid);assert.ok(n>=2);
assert.ok(Math.abs(evalLocal(p,'A',1).rot.L_elbow[0]+45)<.01);
// Khớp không đổi (R_knee 10→10) không bị ghi thêm key
assert.equal(p.tracks.find(t=>t.joint==='R_knee').keys.length,2);
// Key ở mốc khác giữ nguyên
assert.equal(evalLocal(p,'A',2).rot.L_elbow[0],-90);assert.equal(evalLocal(p,'A',0).rot.L_elbow[0],0);

// Tương đối: +100% = y hệt key sau, -100% = y hệt key trước, 0 = giữ nguyên
let c2=capture(p,'A',1);
assert.ok(Math.abs(relativePose(c2,1).rot.L_elbow[0]+90)<.01);
assert.ok(Math.abs(relativePose(c2,-1).rot.L_elbow[0])<.01);
assert.ok(Math.abs(relativePose(c2,0).rot.L_elbow[0]+45)<.01);

// Chỉ tay trái: không đụng tới hông
let p2=newProject();p2.characters=[{id:'A',position:[0,0,0],color:'#ff0000'}];p2.duration=4;
setKey(p2,'A','L_elbow','x',0,0);setKey(p2,'A','L_elbow','x',2,-90);setKey(p2,'A','$root','x',0,0);setKey(p2,'A','$root','x',2,1);
let c3=capture(p2,'A',1,{mask:'leftArm'});writePose(p2,c3,betweenPose(c3,.25));
assert.equal(p2.tracks.find(t=>t.joint==='$root'&&t.axis==='x').keys.length,2);
assert.ok(Math.abs(evalLocal(p2,'A',1).rot.L_elbow[0]+22.5)<.01);

// Không có key nào: capture trả null; thiếu key sau thì betweenPose báo lỗi
let p3=newProject();p3.characters=[{id:'A',position:[0,0,0],color:'#ff0000'}];
assert.equal(capture(p3,'A',1),null);
assert.throws(()=>betweenPose(capture(p,'A',3),.5));
assert.equal(validate(p).errors.length,0);
console.log('tween ok');
