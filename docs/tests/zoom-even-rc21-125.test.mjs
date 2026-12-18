// RC21.125 · Zoom đều tay + quay lại góc nhìn trước.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wheelDistanceFree,wheelDistance,zoomDelta,zoomPivotDistance,ZOOM_STEP_CAP} from '../viewport-wheel.js';

test('một nấc lăn đi cùng một tỉ lệ dù chuột tăng tốc (delta 100, 300, 800 như nhau)', () => {
  const r = dy => wheelDistance(5, dy) / 5;
  assert.equal(r(100), r(300)); assert.equal(r(800), r(100)); assert.equal(r(-120), r(-1000));
  assert.ok(Math.abs(r(ZOOM_STEP_CAP) - Math.exp(ZOOM_STEP_CAP * .0018)) < 1e-12);
  assert.ok(r(4) > 1 && r(4) < r(60)); // trackpad: delta nhỏ vẫn mượt theo tỉ lệ
  assert.equal(zoomDelta(0), 0); assert.equal(zoomDelta(undefined), 0);
  assert.equal(wheelDistance(80, 500), 80); assert.equal(wheelDistance(.15, -500), .15);
});

test('điểm neo zoom nằm trong [0,4 ; 1,5] × khoảng cách nhìn: nền đất xa tít không làm zoom vọt', () => {
  assert.equal(zoomPivotDistance(90, 4), 6); assert.equal(zoomPivotDistance(.3, 4), 1.6);
  assert.equal(zoomPivotDistance(3, 4), 3); assert.equal(zoomPivotDistance(NaN, 4), 4);
});

test('engine: nhớ góc nhìn trước khi zoom / F / H, Shift+H và nút để quay lại, nút Về nhân vật khi zoom xa', () => {
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(e, /addEventListener\('wheel',e=>\{if\(!project\|\|recording\)return;e\.preventDefault\(\);if\(workspace\(\)==='animation'\)rememberView\(\);/);
  assert.match(e, /function frameSelected\(\)\{if\(!project\|\|recording\)return;rememberView\(true\);/);
  assert.match(e, /\$\('homeCamera'\)\.onclick=\(\)=>\{if\(!project\|\|recording\)return;rememberView\(true\);/);
  assert.match(e, /e\.code!=='KeyH'\|\|!e\.shiftKey/);
  assert.match(e, /id:'viewBackBtn'/); assert.match(e, /id:'viewHomeBtn'/);
  assert.match(e, /even\?zoomPivotDistance\(t,d\):t/);
  assert.match(e, /even=workspace\(\)==='animation',d=state\[2\],d2=even\?wheelDistance\(d,dy\):wheelDistanceFree\(d,dy\)/);
});

test('Camera Studio giữ cách lăn cũ: không chặn mỗi nấc', () => {
  assert.equal(wheelDistanceFree(5, 300), 5 * Math.exp(300 * .0018));
  assert.ok(wheelDistanceFree(5, 300) > wheelDistance(5, 300));
  assert.equal(wheelDistanceFree(80, 500), 80);
});
