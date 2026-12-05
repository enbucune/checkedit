// RC21.18 · Lỗi review đợt 7: đòn sai tên khớp vẫn được nhập và áp dụng, lưu tư thế giữa hai preset tay lưu tên preset cũ,
// tư thế bỏ sót ngón chân, đổi tên trong thư viện báo thành công dù ghi thất bại.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {migrate,validate,evalLocal,stringifyProject} from '../core.js';
import {newLibrary,normLibrary,mergeLibrary,useLibMotion,applyMotion,applyClip,capturePose,applyPose,applyHand,setKey,clipErrors,mirrorClip} from '../library.js';
const base=()=>migrate({fps:30,duration:4,characters:[{id:'A',position:[0,0,0]},{id:'B',position:[2,0,0]}],tracks:[]});
const bad={duration:1,channels:{'left_elbow.x':[[0,0],[1,-60]]}},good={duration:1,channels:{'L_elbow.x':[[0,0],[1,-60]]}};

test('đòn dùng "left_elbow.x" bị từ chối khi nạp thư viện, đòn đúng vẫn vào',()=>{
  assert.match(clipErrors(bad)[0],/left_elbow\.x.*khớp không tồn tại/);assert.deepEqual(clipErrors(good),[]);
  const lib=newLibrary(),r=mergeLibrary(lib,{motions:{bad,good}});
  assert.deepEqual(Object.keys(lib.motions),['good']);assert.equal(r.added,1);assert.deepEqual(r.rejected.map(x=>x.name),['bad']);
  assert.ok(!('rejected' in JSON.parse(JSON.stringify(normLibrary({motions:{bad}})))),'không ghi danh sách lỗi vào thư viện');
  for(const c of [{duration:1,channels:{'L_hand.preset':[[0,'nope']]}},{duration:1,channels:{'$root.fly':[[0,1]]}},{duration:1,channels:{'L_elbow.w':[[0,1]]}},{duration:1,channels:{'L_elbow.x':[[0,'a']]}},{duration:1,channels:{'L_foot.contact':[[0,5]]}}])
    assert.equal(clipErrors(c).length,1,JSON.stringify(c.channels));
});

test('áp đòn lỗi không đổi gì trong cảnh; cảnh sau khi áp đòn đúng vẫn mở lại được',()=>{
  const p=base(),before=JSON.stringify(p);
  assert.throws(()=>useLibMotion(p,bad,'bad'),/chưa áp dụng/);assert.equal(JSON.stringify(p),before);
  p.library={motions:{bad}};const before2=JSON.stringify(p);
  assert.throws(()=>applyMotion(p,'A','bad',0),/khớp không tồn tại/);assert.equal(JSON.stringify(p),before2);
  assert.throws(()=>applyClip(p,'A',0,bad));assert.equal(JSON.stringify(p),before2);
  const q=base();useLibMotion(q,good,'good');applyMotion(q,'A','good',0);assert.deepEqual(validate(migrate(JSON.parse(stringifyProject(q)))).errors,[]);
});

test('đòn của phụ kiện: nhân vật không đeo phụ kiện đó thì bỏ qua kênh, cảnh vẫn hợp lệ',()=>{
  const clip={duration:1,channels:{'acc:hat.v2.x':[[0,0],[1,30]],'L_elbow.x':[[0,0],[1,-40]]}};assert.deepEqual(clipErrors(clip),[]);
  assert.deepEqual(Object.keys(mirrorClip(clip).channels).sort(),['R_elbow.x','acc:hat.v2.x']);
  const p=base();applyClip(p,'A',0,clip);assert.deepEqual(validate(p).errors,[]);assert.ok(!p.tracks.some(t=>t.joint.startsWith('acc:')));
});

test('lưu tư thế giữa preset mở (0 s) và nắm (2 s): áp sang nhân vật khác ra đúng góc đang thấy',()=>{
  const p=base();applyHand(p,'A','L','open',0);applyHand(p,'A','L','fist',2);
  const shown=evalLocal(p,'A',1).rot.L_finger1_1[0];assert.ok(shown>10&&shown<80,'đang gập dở '+shown);
  const pose=capturePose(p,'A',1);assert.equal(pose.hands?.L,undefined,'không lưu tên preset cũ');
  applyPose(p,'B',pose,1);
  for(const j of ['L_finger0_0','L_finger1_1','L_finger4_2'])evalLocal(p,'A',1).rot[j].forEach((v,k)=>assert.ok(Math.abs(evalLocal(p,'B',1).rot[j][k]-v)<.01,j));
  // đúng mốc preset thì vẫn lưu tên preset như trước
  assert.deepEqual(capturePose(p,'A',2).hands,{L:'fist',R:'open'});
});

test('tư thế lưu cả ngón chân; tư thế đầy đủ đưa ngón chân không có trong tư thế về 0',()=>{
  const p=base();setKey(p,'A','L_toe1_1','x',0,20);const pose=capturePose(p,'A',0);
  assert.deepEqual(pose.joints.L_toe1_1,[20,0,0]);applyPose(p,'B',pose,0);assert.equal(evalLocal(p,'B',0).rot.L_toe1_1[0],20);
  applyPose(p,'A',{joints:{}},0);assert.equal(evalLocal(p,'A',0).rot.L_toe1_1[0],0);
});

test('đổi tên / xoá / nạp thư viện: ghi thất bại thì trả về như cũ, không báo thành công (mã nguồn)',()=>{
  const e=fs.readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  assert.match(e,/function renameMy\(kind,k\)\{[^\n]*if\(!saveMyLib\(\)\)\{myLib\[kind\]=keep;[^\n]*return\}refreshMy\(\);\$\('status'\)\.textContent=`Đã đổi tên/);
  assert.match(e,/function deleteMy\(kind,k\)\{[^\n]*if\(!saveMyLib\(\)\)\{myLib\[kind\]=keep;/);
  assert.match(e,/function importLib\(j\)\{[^\n]*if\(!saveMyLib\(\)\)\{Object\.assign\(myLib,keep\)/);
});
