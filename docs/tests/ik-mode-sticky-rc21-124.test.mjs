// RC21.124 · Đang chỉnh IK thì công cụ không tự nhảy sang Xoay khi chọn khớp khác.
import test from 'node:test';
import assert from 'node:assert/strict';
import {wantMode} from '../edit-mode.js';
const J=name=>({kind:'joint',actor:'A',name});
test('đang IK: chọn bất kỳ khớp nào cũng giữ IK', () => {
  for(const n of ['L_shoulder','R_clavicle','L_hip','R_forearm','L_toe2_1','R_toe0_0','L_finger1_2','neck','L_wrist','R_ankle','hips','L_elbow'])
    assert.equal(wantMode(J(n),'ik'),null,n);
  // kể cả khi trước đó anh từng chọn Xoay cho loại khớp đó
  assert.equal(wantMode(J('L_wrist'),'ik',new Map([['wrist','rotate']])),null);
});
test('đang Xoay: cổ tay / cổ chân tự sang IK, khớp khác giữ Xoay, ưu tiên lựa chọn của anh', () => {
  assert.equal(wantMode(J('L_wrist'),'rotate'),'ik');
  assert.equal(wantMode(J('R_ankle'),'rotate'),'ik');
  assert.equal(wantMode(J('L_shoulder'),'rotate'),'rotate');
  assert.equal(wantMode(J('L_toe2_1'),'rotate'),'rotate');
  assert.equal(wantMode(J('L_wrist'),'rotate',new Map([['wrist','rotate']])),'rotate');
});
test('không phải khớp / phụ kiện: không đổi', () => {
  assert.equal(wantMode(null,'ik'),null);
  assert.equal(wantMode({kind:'object',index:0},'rotate'),null);
  assert.equal(wantMode(J('acc:hat'),'rotate'),null);
});
