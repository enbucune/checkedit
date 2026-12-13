// Ven sông: đồ chỉ mọc ở ô có sông, xác định, bến/guồng quay về phía nước.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planRiverCell, towardWater, WET } from '../src/riverside.js';

// sông chạy dọc trục z, tim ở x = 8, rộng ~10
const river = (x) => Math.max(0, 1 - Math.abs(x - 8) / 6);
const land = {
  heightAt: (x, z) => 3 + Math.abs(x - 8) * 0.05 + 0.01 * Math.sin(z),
  masksAt: (x) => ({ forest: 0, desert: 0, red: 0, flat: 0, cold: 0, road: 0, river: river(x) }),
};

test('ô có sông thì có đồ, xác định', () => {
  let all = [];
  for (let cz = 0; cz < 30; cz++) all = all.concat(planRiverCell(0, cz, {}, land));
  assert.ok(all.length > 100, `chỉ có ${all.length}`);
  assert.deepEqual(planRiverCell(0, 5, {}, land), planRiverCell(0, 5, {}, land));
  const kinds = new Set(all.map((i) => i.type));
  for (const k of ['cobble', 'lily', 'trap']) assert.ok(kinds.has(k), `thiếu ${k}`);
  for (const it of all.filter((i) => i.type === 'lily')) assert.ok(river(it.x) > WET);
});

test('ô xa sông thì trống', () => {
  assert.equal(planRiverCell(5, 0, {}, land).length, 0);
});

test('hướng ra nước: từ bờ trái nhìn sang phải (+x)', () => {
  const a = towardWater(3, 0, land);
  assert.ok(Math.abs(a - Math.PI / 2) < 0.2, String(a));
});

test('đèn hoa đăng chỉ gần thành phố', () => {
  let far = [], near = [];
  for (let cz = 0; cz < 40; cz++) {
    far = far.concat(planRiverCell(0, cz, {}, land));
    near = near.concat(planRiverCell(0, cz, { towns: [{ wx: 8, wz: 300, radius: 20 }] }, land));
  }
  assert.equal(far.filter((i) => i.type === 'lamp').length, 0);
  assert.ok(near.some((i) => i.type === 'lamp'));
});
