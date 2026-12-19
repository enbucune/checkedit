// Kiểm tra bảng tỉ lệ chung của thế giới (src/worldScale.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, STRUCTURES, ORDER, HUMAN, heightOf, scaleFor, fits } from '../src/worldScale.js';

test('mọi khoảng cỡ hợp lệ', () => {
  for (const [k, [a, b]] of Object.entries({ ...SPECIES, ...STRUCTURES })) {
    assert.ok(a > 0 && b >= a, `${k}: khoảng sai`);
  }
});

test('thứ tự lớn nhỏ giữa người, thú, cây, công trình', () => {
  for (let i = 1; i < ORDER.length; i++) {
    assert.ok(heightOf(ORDER[i]) > heightOf(ORDER[i - 1]), `${ORDER[i]} phải lớn hơn ${ORDER[i - 1]}`);
  }
});

test('quan hệ giữa các loài theo thước đo người', () => {
  assert.ok(Math.abs(heightOf('person') - HUMAN) < 0.15);
  const r = heightOf('mammoth') / heightOf('person');
  assert.ok(r > 1.8 && r < 2.5, 'voi ma mút ≈ 2 lần người');
  assert.ok(heightOf('pine') >= 3 * heightOf('mammoth'), 'thông cao ≥ 3 lần voi');
  assert.ok(heightOf('broadleaf') >= 2 * heightOf('mammoth'), 'cây lá rộng ≥ 2 lần voi');
  assert.ok(heightOf('dwarf') < heightOf('person') && heightOf('orc') > heightOf('person'));
  assert.ok(heightOf('giant') > 3 * heightOf('person'));
  assert.ok(heightOf('fairy') < heightOf('rabbit'));
  assert.ok(heightOf('horse') < heightOf('elephant') && heightOf('elephant') < heightOf('mammoth'));
  assert.ok(heightOf('wolf') < heightOf('warg') && heightOf('fox') < heightOf('wolf'));
  assert.ok(heightOf('tent') > 2.2 * 1.2, 'lều đủ cao cho người chui vào');
  assert.ok(heightOf('arena') > heightOf('house') && heightOf('fortress') > heightOf('arena'));
});

test('scaleFor và fits', () => {
  const s = scaleFor('mammoth', 4.3);
  assert.ok(fits('mammoth', 4.3 * s));
  assert.ok(!fits('pine', 3), 'cây thông cao 3 là sai tỉ lệ');
  assert.throws(() => heightOf('khong-co'));
});

test('cây chung của thế giới khớp hệ số đổi đơn vị', async () => {
  const { toUnits } = await import('../src/worldScale.js');
  // cây thông chung cao 1,5–3,6 đơn vị (mẫu 1,99 × scale 0,75–1,8)
  assert.ok(toUnits(SPECIES.pine[0]) >= 1.5 && toUnits(SPECIES.pine[0]) <= 3.6);
  assert.ok(toUnits(heightOf('mammoth')) * 3 <= 3.6, 'voi ma mút phải thấp hơn 1/3 cây thông lớn');
});
