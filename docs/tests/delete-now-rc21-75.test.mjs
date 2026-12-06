import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const line = /function delTarget\(\)\{.*\}/.exec(readFileSync(new URL('../engine.js', import.meta.url), 'utf8'))[0];
const run = o => new Function('frameOf', 'time', 'scope', 'ownFrames', 'workspace', 'laneRows', 'markerFrames', line + ';return delTarget()')(
  t => t, 30, () => o.sc ?? null, o.own ?? [], () => o.ws ?? 'animation', o.rows ?? [], { m: new Set(o.marks ?? []) });

test('RC21.75 · Delete chọn đúng thứ cần xoá tại mốc đang đứng', () => {
  const sc = { actor: 'A', joint: 'chest' }, rows = [{ item: { actor: 'A' }, frames: [30] }];
  assert.deepEqual(run({ sc, own: [30], rows, marks: [30] }), sc);
  assert.deepEqual(run({ sc, own: [], rows, marks: [30] }), { actor: 'A' });
  assert.equal(run({ marks: [30] }), 'all');
  assert.equal(run({ sc: { actor: 'A' }, rows: [{ item: { actor: 'A' }, frames: [] }], marks: [30] }), 'all');
  assert.equal(run({ marks: [60] }), null);
  assert.equal(run({ ws: 'film', marks: [30] }), null);
});
