import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scopeFrames, removeScopedFrame } from '../editing.js';

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('RC21.71 · nút Delete bật theo key của phần đang chọn, không theo hàng timeline', () => {
  const e = src('engine.js');
  assert.match(e, /ownFrames=sc\?\(sc\.cam\?camFrames\(sc\.cam\):scopeFrames\(project,sc\)\):\[\]/);
  assert.match(e, /n=!!sc&&ownFrames\.includes\(frameOf\(time\)\)/);
});

test('RC21.71 · xoá key của một khớp không đụng khớp khác', () => {
  const p = { fps: 30, duration: 2, tracks: [
    { actor: 'A', joint: 'chest', axis: 'x', keys: [[0, 1], [1, 2]] },
    { actor: 'A', joint: 'neck', axis: 'x', keys: [[0, 3], [1, 4]] }] };
  const sc = { actor: 'A', joint: 'chest' };
  assert.deepEqual(scopeFrames(p, sc), [0, 30]);
  assert.equal(removeScopedFrame(p, sc, 1), 1);
  assert.deepEqual(p.tracks.map(t => t.keys.length), [1, 2]);
});

test('RC21.71 · nút ghi Delete ở cả hai Studio', () => {
  const w = src('workflow-ui.js');
  assert.match(w, /del\.main\.textContent = 'Delete';/);
  assert.match(w, /delScope === 'all' \? 'Delete · ' \+ DEL\.all\.label : 'Delete'/);
  assert.match(src('workflow.css'), /#wfDelBtn:disabled\{opacity:\.7!important\}/);
});
