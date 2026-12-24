import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('RC21.70 · gói Flow và video điều khiển chụp bằng lớp 3D thật ở mọi bối cảnh', () => {
  const e = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(e, /function renderFinal\(\)\{if\(globalThis\.__amsP3D\?\.on\)globalThis\.__amsP3D\.render\(\);else renderOutlined\(\)\}/);
  assert.match(e, /async function pngAt\(t,camT\)\{await globalThis\.__amsBackdrop\?\.at\(project,t\);frameAt\(t,camT\);renderFinal\(\);/);
  assert.match(e, /else if\(mode==='depth'\)renderDepth\(\);else renderFinal\(\);/);
  assert.doesNotMatch(e, /project\.environment&&globalThis\.__amsP3D\?\.on\)globalThis\.__amsP3D\.render\(\);else renderOutlined/);
  assert.match(e, /async function withExport\(size,fn\)\{if\(!project\|\|recording\)return;try\{await globalThis\.__amsP3D\?\.ready\?\.\(\)\}/);
  assert.match(e, /async ready\(\)\{if\(!on\)return;await init\(\);/);
});
