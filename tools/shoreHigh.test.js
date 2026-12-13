// Kiểm tra bờ biển và vùng núi: chọn chỗ xác định, không đặt xuống nước, đúng độ cao.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planShoreCell, waterDistance } from '../src/shoreline.js';
import { planHighCell, HIGH } from '../src/highlands.js';

// địa hình giả: biển ở x < 0, bãi thoải lên tới núi cao ở x > 300
const land = {
  heightAt: (x, z) => (x < 0 ? -1 : x < 300 ? 0.5 + x * 0.01 + 0.02 * Math.sin(z * 0.3) : 30 + (x - 300) * 0.05 + 0.05 * Math.sin(z * 0.5)),
  masksAt: () => ({ forest: 0, desert: 0, red: 0, flat: 0, cold: 0, road: 0, river: 0 }),
};

test('bờ biển: có đồ ven nước, xác định, không đặt xuống nước', () => {
  const a = planShoreCell(0, 3, [], land), b = planShoreCell(0, 3, [], land);
  assert.ok(a.length > 20, `chỉ có ${a.length} món`);
  assert.deepEqual(a, b);
  for (const it of a) assert.ok(land.heightAt(it.x, it.z) >= 0.42, `${it.type} nằm dưới nước`);
  assert.ok(a.some((it) => it.type === 'shell' || it.type === 'pebbles'));
});

test('bờ biển: ô xa nước thì trống', () => {
  assert.equal(planShoreCell(8, 0, [], land).length, 0);
  assert.equal(waterDistance(200, 0, 10, land), Infinity);
});

test('bờ biển: tránh vùng giữ chỗ của làng', () => {
  const items = planShoreCell(0, 3, [{ x: 9, z: 63, r: 40 }], land);
  assert.equal(items.length, 0);
});

test('núi cao: chỉ đặt trên độ cao HIGH, xác định', () => {
  const a = planHighCell(20, 2, land);
  assert.ok(a.length > 10, `chỉ có ${a.length} món`);
  assert.deepEqual(a, planHighCell(20, 2, land));
  for (const it of a) assert.ok(land.heightAt(it.x, it.z) >= HIGH);
  assert.equal(planHighCell(3, 2, land).length, 0);
});
