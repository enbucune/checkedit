// RC21.125–127 · Animation Studio: lăn chuột = camera chạy tới / lùi đều tay; quay lại góc nhìn trước. Camera Studio giữ cách cũ.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wheelDistanceFree,zoomDelta,dollyStep,ZOOM_STEP_CAP,DOLLY_MIN,DOLLY_MAX} from '../viewport-wheel.js';

test('chạy tới / lùi: mỗi nấc như nhau dù chuột tăng tốc (100, 400, 1200)', () => {
  for (const dy of [100, 400, 1200]) assert.deepEqual(dollyStep(5, dy), dollyStep(5, ZOOM_STEP_CAP));
  for (const dy of [-100, -400, -1200]) assert.deepEqual(dollyStep(5, dy), dollyStep(5, -ZOOM_STEP_CAP));
  assert.ok(Math.abs(dollyStep(5, 100).distance - 5.6) < 1e-9);   // lùi 12 %
  assert.ok(Math.abs(dollyStep(5, -100).distance - 4.4) < 1e-9);  // tới 12 %
  assert.ok(dollyStep(5, -4).move > 0 && dollyStep(5, -4).move < dollyStep(5, -60).move); // trackpad: nhích từng chút
  assert.equal(zoomDelta(undefined), 0); assert.deepEqual(dollyStep(5, 0), {distance: 5, push: 0, move: 0});
});

test('sát tâm thì không kẹt: camera vẫn chạy tới, tâm nhìn được đẩy theo', () => {
  let d = 1, travelled = 0;
  for (let i = 0; i < 40; i++) { const r = dollyStep(d, -100); assert.ok(r.move >= .06 - 1e-12); travelled += r.move; d = r.distance; }
  assert.equal(d, DOLLY_MIN); assert.ok(travelled > 2);
  const r = dollyStep(DOLLY_MIN, -100); assert.ok(Math.abs(r.push - r.move) < 1e-12);
  assert.equal(dollyStep(DOLLY_MAX, 100).distance, DOLLY_MAX);
  assert.equal(dollyStep(.3, -100).distance, .3); // đang gần hơn mức tối thiểu (F vào ngón tay): không bị giật ra xa
});

test('Camera Studio giữ cách lăn cũ (zoom theo con trỏ, không chặn mỗi nấc)', () => {
  assert.equal(wheelDistanceFree(5, 300), 5 * Math.exp(300 * .0018));
  assert.equal(wheelDistanceFree(80, 500), 80);
});

test('engine: Animation Studio dùng dollyCamera; nhớ góc nhìn, Shift+H / nút để quay lại', () => {
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(e, /else if\(workspace\(\)==='animation'\)dollyCamera\(state,w\.dy\);else zoomAtCursor\(state,e,w\.dy\)/);
  assert.match(e, /function zoomAtCursor\(state,e,dy\)\{[^\n]*wheelDistanceFree\(d,dy\)/);
  assert.match(e, /addEventListener\('wheel',e=>\{if\(!project\|\|recording\)return;e\.preventDefault\(\);if\(workspace\(\)==='animation'\)rememberView\(\);/);
  assert.match(e, /function frameSelected\(\)\{if\(!project\|\|recording\)return;rememberView\(true\);/);
  assert.match(e, /e\.code!=='KeyH'\|\|!e\.shiftKey/);
  assert.match(e, /id:'viewBackBtn'/); assert.match(e, /id:'viewHomeBtn'/);
});
