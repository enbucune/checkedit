import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('RC21.73 · IK Animation: trái chỉ IK, phải xoay, giữa / Shift dịch, lăn zoom', () => {
  const e = src('engine.js');
  // RC21.110 · bấm trượt chấm IK bằng chuột trái: kéo = xoay khung nhìn, bấm rồi thả tại chỗ = bỏ chọn
  assert.match(e, /if\(mode==='ik'&&e\.button===0&&!selected&&!ikMiss\)return;/);
  assert.match(e, /cam:mode==='camera'\|\|e\.button!==0\|\|!selected\|\|ikMiss,/);
  assert.match(e, /if\(drag\?\.missClick&&ev&&Math\.hypot\(ev\.clientX-drag\.x0,ev\.clientY-drag\.y0\)<4\)select\(null\);/);
  assert.match(e, /pan:mode==='ik'\?e\.button===1\|\|e\.shiftKey:e\.button===2\|\|/);
  assert.match(e, /viewportWheel\(\$\('tool'\)\.value==='ik'&&!e\.shiftKey&&!e\.altKey\?\{deltaX:0,/);
});

test('RC21.73 · IK thử dáng Character: cùng cách dùng chuột, tắt IK thì về mặc định', () => {
  assert.match(src('workspaces.js'), /\{LEFT:null,MIDDLE:T\.MOUSE\.PAN,RIGHT:T\.MOUSE\.ROTATE\}:\{LEFT:T\.MOUSE\.ROTATE,MIDDLE:T\.MOUSE\.DOLLY,RIGHT:T\.MOUSE\.PAN\}/);
});
