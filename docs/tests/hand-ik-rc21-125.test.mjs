// RC21.125 · Nắm / mở bàn tay nhanh + IK đầu ngón tay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gripAngles,gripAmount,fingerRot,fingerTip,solveFingerTip,fingerVarLimits,DIP_RATIO} from '../hand-ik.js';
import {presetAngles,JOINTS,jointLimit} from '../core.js';

const base = () => { const rot = {}; for (const j of JOINTS) rot[j] = [0, 0, 0]; return { pos: [0, 1, 0], yaw: 0, rot }; };

test('độ nắm 0 = mở tay, 100 = nắm đấm, 50 = nửa chừng; đọc lại đúng độ nắm', () => {
  for (const side of ['L', 'R']) {
    const fist = presetAngles('fist', side), open = presetAngles('open', side);
    const a1 = gripAngles(side, 1), a0 = gripAngles(side, 0), h = gripAngles(side, .5);
    for (const j in fist) {
      assert.deepEqual(a1[j], [fist[j].x, fist[j].y, fist[j].z].map(v => v || 0));
      assert.deepEqual(a0[j], [open[j].x, open[j].y, open[j].z].map(v => v || 0));
      if (!/finger0_/.test(j)) assert.ok(Math.abs(h[j][0] - (fist[j].x + open[j].x) / 2) < 1e-6); // RC21.141 · ngón cái khép sau bốn ngón
    }
    for (const v of [0, .25, .6, 1]) assert.ok(Math.abs(gripAmount(gripAngles(side, v), side) - v) < 1e-6);
  }
  assert.deepEqual(gripAngles('L', 7), gripAngles('L', 1)); // chặn 0…1
});

test('IK đầu ngón: tới đúng điểm đích của một dáng thật (sai số < 1 mm), mọi ngón, hai tay', () => {
  for (const side of ['L', 'R']) for (let f = 0; f < 5; f++) {
    const p = base(); Object.assign(p.rot, gripAngles(side, .2));
    const goal = { ...p, rot: { ...p.rot, ...fingerRot(p.rot, side, f, [55, 45, 6]) } };
    const r = solveFingerTip(p, side, f, fingerTip(goal, side, f));
    assert.ok(r.error < .001, `${side} ngón ${f}: ${r.error}`);
  }
});

test('IK đầu ngón giữ giới hạn khớp; đốt cuối gập theo đốt giữa', () => {
  const p = base(), far = fingerTip(p, 'L', 2).map((v, i) => v + [0, -.5, .5][i]);
  const r = solveFingerTip(p, 'L', 2, far), lim = fingerVarLimits('L', 2);
  r.vars.forEach((v, i) => assert.ok(v >= lim[i][0] - 1e-9 && v <= lim[i][1] + 1e-9));
  const [b, m, d] = ['L_finger2_0', 'L_finger2_1', 'L_finger2_2'];
  assert.ok(Math.abs(r.rot[d][0] - r.rot[m][0] * DIP_RATIO) < 1e-9);
  for (const j of [b, m, d]) { const [lo, hi] = jointLimit(j, 'x'); assert.ok(r.rot[j][0] >= lo - 1e-9 && r.rot[j][0] <= hi + 1e-9); }
});

test('tuỳ chọn all: 4 ngón dài gập theo cùng lúc, ngón cái giữ nguyên', () => {
  const p = base(), goal = { ...p, rot: { ...p.rot, ...fingerRot(p.rot, 'R', 2, [70, 60, 0]) } };
  const r = solveFingerTip(p, 'R', 2, fingerTip(goal, 'R', 2), { all: true });
  for (const f of [1, 3, 4]) assert.ok(Math.abs(r.rot[`R_finger${f}_0`][0] - r.vars[0]) < 1e-9);
  assert.equal(r.rot.R_finger0_0, undefined);
});

test('giao diện: thanh Nắm trong menu Bàn tay, chấm IK đầu ngón tay trong viewport', () => {
  for (const f of ['index.html', 'index-webgpu.html']) {
    const h = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.match(h, /id="handGrip" type="range" min="0" max="100"/);
    assert.match(h, /"\.\/hand-ik\.js":"\.\/hand-ik\.js\?v=/);
  }
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(e, /from '\.\/hand-ik\.js'/);
  assert.match(e, /beginToeIK\(selected,e\)\|\|beginFingerIK\(selected,e\)\|\|beginIK/);
  assert.match(e, /if\(ik\.finger\)return moveFingerIK\(ik\.finger,e\)/);
});
