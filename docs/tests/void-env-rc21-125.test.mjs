// RC21.125 · Môi trường "Không gian (kiểu Blender)": nền xám, lưới sàn vô tận, không tường / phông.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LIGHTINGS,setLighting} from '../library.js';
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('lighting "void" hợp lệ cho lệnh JSON và có trong catalog', () => {
  assert.ok(LIGHTINGS.void);
  const p = {}; assert.equal(setLighting(p, 'void'), 'void'); assert.equal(p.studio.lighting, 'void');
  assert.ok(JSON.parse(src('director-catalog.json')).lightings.void);
});

test('menu môi trường có mục Không gian; stage dựng lưới + nền xám, không vách / phông, không sương', () => {
  assert.match(src('engine.js'), /\['void','Không gian \(kiểu Blender\)'\]/);
  const s = src('3d/stage.js'), i = s.indexOf("kind === 'void'"), j = s.indexOf('} else { // studio');
  assert.ok(i > 0 && j > i); const b = s.slice(i, j);
  assert.match(b, /makeVoidGrid\(\)/); assert.match(b, /#3d3d3d/); assert.match(b, /ShadowMaterial/);
  assert.doesNotMatch(b, /BoxGeometry|makeCyc|Fog/);
});
