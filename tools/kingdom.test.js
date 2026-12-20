import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { layout, plans } from '../src/atlas.js';
import { planKingdoms } from '../src/kingdom.js';
import { world } from '../src/world.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function fakeWorldForKingdoms(t, meta) {
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  const W = 64;
  Object.assign(world, {
    W,
    H: W,
    sizeX: 2400,
    sizeZ: 2400,
    unitsPerSrcPx: 2400 / meta.srcWidth,
    heights: new Float32Array(W * W).fill(6),
    mask0: new Uint8Array(W * W * 4),
    mask1: new Uint8Array(W * W * 4),
    regionIds: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
    meta,
  });
}

test('không còn kinh đô hình tròn (đã xóa capital.js và bỏ lát nền theo wallR)', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/capital.js')), false, 'src/capital.js phải bị xóa');
  assert.equal(fs.existsSync(path.join(ROOT, 'tools/capital.test.js')), false, 'tools/capital.test.js phải bị xóa');

  const terrainSrc = fs.readFileSync(path.join(ROOT, 'src/terrain.js'), 'utf8');
  assert.equal(terrainSrc.includes('wallR'), false, 'terrain.js không được dùng wallR');
  assert.equal(terrainSrc.includes('14.0, 17.5'), false, 'terrain.js không được giữ lưới ô phố 14×17.5 của kinh đô tròn');
  assert.equal(terrainSrc.includes('capital.js'), false, 'terrain.js không được nhắc tới capital.js');

  const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
  assert.equal(mainSrc.includes('capital.js'), false, 'main.js không được import capital.js');
});

test('cả 8 kinh đô đều có quy hoạch trong atlas và đại doanh nằm trong 120 đơn vị quanh phủ chúa', (t) => {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/world.json'), 'utf8'));
  // 8 kinh đô bản đồ cũ có quy hoạch riêng; 7 kinh đô lục địa BẮC (vùng 9–15) dùng quy hoạch mặc định của atlas
  const all = meta.cities.filter((c) => c.kind === 'capital');
  assert.equal(all.length, 15, 'phải có 8 kinh đô cũ + 7 kinh đô lục địa bắc');
  const capitals = all.filter((c) => c.region <= 8);
  assert.equal(capitals.length, 8, 'phải có đủ 8 kinh đô');

  for (const cap of capitals) {
    assert.ok(Array.isArray(plans[cap.region]), `vùng ${cap.region} (${cap.name}) phải có quy hoạch trong atlas`);
    const p = layout(cap, 0);
    assert.equal(p.cap, true);
    assert.equal(p.seat.length, 2);
    assert.equal(p.army.length, 2);
    assert.ok(p.routes.length >= 4);
  }

  fakeWorldForKingdoms(t, { ...meta, roads: [] });
  const sites = capitals.map((c) => ({
    ...c,
    wx: (c.x - meta.srcWidth / 2) * (2400 / meta.srcWidth),
    wz: (c.y - meta.srcHeight / 2) * (2400 / meta.srcWidth),
    radius: 113,
  }));
  const realm = planKingdoms(sites);
  assert.equal(realm.kingdoms.length, 8);
  for (const k of realm.kingdoms) {
    assert.ok(k.camp, `vương quốc ${k.name} phải có đại doanh`);
    const dist = Math.hypot(k.camp.x - k.x, k.camp.z - k.z);
    assert.ok(dist <= 120, `đại doanh ${k.name} cách tâm kinh đô ${dist.toFixed(1)} > 120 đơn vị`);
  }
});
