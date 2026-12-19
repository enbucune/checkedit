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

test('thước đo theo cây chung: người = 1/3 cây, orc ≤ cây', async () => {
  const { toUnits, TREE_UNITS } = await import('../src/worldScale.js');
  const human = toUnits(heightOf('person'));
  assert.ok(Math.abs(human - TREE_UNITS / 3) < 0.15, 'người ≈ 1/3 cây');
  const orc = toUnits(SPECIES.orc[1], 'orc');
  assert.ok(orc <= TREE_UNITS && orc > human * 1.5, 'orc cao tối đa bằng cây, to hơn người rõ rệt');
});

test('auditScale bắt vật lệch tỉ lệ', async () => {
  const { auditScale, toUnits } = await import('../src/worldScale.js');
  assert.deepEqual(auditScale([{ kind: 'orc', height: toUnits(2.1, 'orc'), race: 'orc' }]), []);
  assert.equal(auditScale([{ kind: 'mammoth', height: 4.3, race: 'orc' }]).length, 1, 'voi 4,3 đơn vị là quá to');
  assert.equal(auditScale([{ kind: 'khongco', height: 1 }]).length, 1, 'vật chưa có trong bảng bị báo');
});

test('mọi vương quốc đăng ký đều có test auditScale', async () => {
  const fs = await import('node:fs');
  const { KINGDOMS } = await import('../src/worldScale.js');
  for (const name of Object.keys(KINGDOMS)) {
    const file = new URL(`./${name}.test.js`, import.meta.url);
    assert.ok(fs.existsSync(file), `thiếu tools/${name}.test.js`);
    assert.match(fs.readFileSync(file, 'utf8'), /auditScale\(/, `tools/${name}.test.js phải gọi auditScale()`);
  }
});
