import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
// forest.js chỉ dùng three trong hàm dựng cảnh (trình duyệt nạp qua importmap); test chỉ cần hằng số + groundHeight.
registerHooks({ resolve(specifier, context, nextResolve) { if (specifier === 'three') return { url: 'data:text/javascript,export {}', shortCircuit: true }; return nextResolve(specifier, context); } });
const { FOREST_SKIES, FOREST_GROUNDS, groundHeight, FLAT, isForest } = await import('../3d/forest.js');
import { LIGHTINGS, runCommands } from '../library.js';
import { SCENE_PRESETS, newScene } from '../scene-presets.js';

const dir = new URL('../3d/forest/', import.meta.url);

test('RC21.69 · đủ 12 file Poly Haven (CC0) trong 3d/forest', () => {
  for (const s of Object.values(FOREST_SKIES)) assert.ok(statSync(new URL(s.hdr, dir)).size > 1e6, s.hdr);
  for (const g of Object.keys(FOREST_GROUNDS)) for (const m of ['diff', 'nor_gl', 'arm']) assert.ok(existsSync(new URL(`${g}_${m}_1k.jpg`, dir)), g + m);
  for (const s of Object.values(FOREST_SKIES)) assert.ok(FOREST_GROUNDS[s.ground], s.ground);
});

test('RC21.69 · vùng giữa phẳng y = 0 cho nhân vật, đồi nhô dần phía ngoài', () => {
  for (const [x, z] of [[0, 0], [3, -2], [-6, 0], [0, 6.4]]) assert.equal(groundHeight(x, z), 0);
  let max = 0; for (let a = 0; a < 6.28; a += .2) max = Math.max(max, groundHeight(Math.cos(a) * 30, Math.sin(a) * 30));
  assert.ok(max > .5, 'có đồi ở 30 m');
  assert.ok(groundHeight(FLAT + .5, 0) < .05, 'mép vùng phẳng không có bậc');
});

test('RC21.69 · 3 ánh sáng rừng dùng được trong lệnh, studio, preset Rừng', () => {
  for (const k of Object.keys(FOREST_SKIES)) { assert.ok(isForest(k)); assert.ok(LIGHTINGS[k], k); assert.equal(runCommands(null, [{ op: 'lighting', value: k }]).results[0].ok, true); }
  assert.deepEqual(SCENE_PRESETS.forest.cmds, [{ op: 'lighting', value: 'forest-sunset' }]);
  const p = newScene('forest'); assert.equal(p.studio.lighting, 'forest-sunset'); assert.equal(p.characters.length, 2);
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  for (const k of Object.keys(FOREST_SKIES)) assert.match(e, new RegExp(`\\['${k}','`));
  assert.match(e, /groundSel/); assert.match(e, /project\.studio=\{\.\.\.\(project\.studio\|\|\{\}\),lighting:envSel\.value\}/);
  const s = readFileSync(new URL('../3d/stage.js', import.meta.url), 'utf8');
  assert.match(s, /isForest\(kind\)/); assert.match(s, /setGround\(name\)/);
  assert.match(readFileSync(new URL('../3d/forest.js', import.meta.url), 'utf8'), /ez-tree@1\.1\.0/);
});
