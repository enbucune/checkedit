import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  WARD_ROOFS,
  capitalModels,
  createCapitals,
  isClearOfTrade,
  isOnStreet,
  layoutCapital,
  toLocal,
} from '../src/capital.js';
import { CAPITAL, wardAt } from '../src/kingdom.js';
import { world } from '../src/world.js';

const TAU = Math.PI * 2;

function fakeWorld(t, h = 6) {
  const saved = { ...world };
  t.after(() => {
    for (const k in world) if (!(k in saved)) delete world[k];
    Object.assign(world, saved);
  });
  const W = 64;
  Object.assign(world, {
    W,
    H: W,
    sizeX: 1200,
    sizeZ: 1200,
    heights: new Float32Array(W * W).fill(h),
    mask0: new Uint8Array(W * W * 4),
    mask1: new Uint8Array(W * W * 4),
    noise: new Uint8Array(256 * 256 * 4).fill(128),
  });
}

function makeKingdom(axis = 0.35) {
  const W = CAPITAL.wallR;
  const q = (k) => axis + (k * Math.PI) / 2;
  const gates = [0, 1, 2, 3].map((i) => {
    const a = axis + (i * Math.PI) / 2;
    return { a, x: Math.cos(a) * W, z: Math.sin(a) * W, road: i, main: i === 0 };
  });
  const suburbs = gates.map((g) => {
    const pts = [];
    for (let r = W + 4; r <= CAPITAL.outerR; r += 6) pts.push([Math.cos(g.a) * r, Math.sin(g.a) * r]);
    return pts;
  });
  return {
    region: 8,
    name: 'Đông Hoa',
    color: 0xd83028,
    x: 0,
    z: 0,
    axis,
    citadel: { x: 0, z: 0, half: CAPITAL.citadel, yaw: axis, gate: [Math.cos(axis) * CAPITAL.citadel, Math.sin(axis) * CAPITAL.citadel] },
    wallR: W,
    outerR: CAPITAL.outerR,
    fieldR: CAPITAL.fieldR,
    gates,
    avenues: [],
    wards: [
      { kind: 'palace', a0: 0, a1: TAU, r0: 0, r1: CAPITAL.citadel * 1.45 },
      { kind: 'nobles', a0: q(1), a1: q(3), r0: CAPITAL.citadel * 1.45, r1: W * 0.55 },
      { kind: 'market', a0: q(-1), a1: q(0), r0: CAPITAL.citadel * 1.45, r1: W },
      { kind: 'artisans', a0: q(0), a1: q(1), r0: W * 0.55, r1: W },
      { kind: 'temple', a0: q(1.5), a1: q(2.5), r0: W * 0.55, r1: W },
      { kind: 'commons', a0: q(1), a1: q(1.5), r0: W * 0.55, r1: W },
      { kind: 'commons', a0: q(2.5), a1: q(3), r0: W * 0.55, r1: W },
      { kind: 'commons', a0: q(0), a1: q(1), r0: CAPITAL.citadel * 1.45, r1: W * 0.55 },
    ],
    suburbs,
    trade: {
      bazaar: { x: Math.cos(axis - Math.PI / 4) * W * 0.55, z: Math.sin(axis - Math.PI / 4) * W * 0.55, r: W * 0.16 },
      warehouses: { x: Math.cos(axis - 0.35) * W * 0.82, z: Math.sin(axis - 0.35) * W * 0.82, a: axis - 0.35, river: false },
      fair: { x: Math.cos(axis) * (W + 34), z: Math.sin(axis) * (W + 34), r: 16 },
    },
  };
}

test('wardAt phân chia đúng các khu vực hoàng thành, quý tộc, chợ, thợ, chùa, dân', () => {
  const k = makeKingdom(0);
  assert.equal(wardAt(k, 10, 0), 'palace');
  assert.equal(wardAt(k, -70, 0), 'nobles');
  assert.equal(wardAt(k, 75, -75), 'market');
  assert.equal(wardAt(k, 85, 85), 'artisans');
  assert.equal(wardAt(k, -120, 0), 'temple');
  assert.equal(wardAt(k, 50, 50), 'commons');
  assert.equal(wardAt(k, 200, 0), null);
});

test('không có công trình nào lọt vào vòng bazaar, warehouses, fair hoặc đè lên trục đường lưới', (t) => {
  fakeWorld(t);
  const k = makeKingdom(0.4);
  const items = layoutCapital(k);
  const buildings = items.filter((it) => ['house', 'twoStorey', 'shophouse', 'mansion', 'workshop', 'thatchHut', 'hall', 'pagoda', 'well', 'stall'].includes(it.type));
  assert.ok(buildings.length > 500);

  for (const it of buildings) {
    assert.ok(isClearOfTrade(k, it.x, it.z), `${it.type} lọt vào vùng giao thương`);
  }

  // Các nhà trong tường thành không được nằm trên trục đường lưới lx=14i, lz=17.5j hay đại lộ
  const innerHouses = items.filter((it) => ['shophouse', 'mansion', 'workshop', 'well', 'stall'].includes(it.type)
    || (['house', 'twoStorey'].includes(it.type) && Math.hypot(it.x - k.x, it.z - k.z) < k.wallR - 5 && it.ward !== 'palace'));
  for (const it of innerHouses) {
    assert.equal(isOnStreet(k, it.x, it.z), false, `${it.type} ở phường ${it.ward} đè lên đường`);
  }

});

const buildingTypes = new Set(['house', 'twoStorey', 'hall', 'pagoda', 'shophouse', 'workshop',
  'mansion', 'thatchHut', 'gallery', 'palaceHall', 'gatehouse', 'cityTower']);
const close = (a, b) => Math.abs(a - b) < 1e-5;

// Đo cả mái đua, bậc thềm và tường hồi trong hệ trục cung, kể cả khi kinh thành xoay.
function footprint(k, it, models) {
  const model = models[it.type];
  if (!model.boundingBox) model.computeBoundingBox();
  const [x, z] = toLocal(k, it.x, it.z);
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.yaw + k.axis),
    new THREE.Vector3(it.sx, it.sy, it.sz));
  return model.boundingBox.clone().applyMatrix4(matrix);
}

test('các nhà trong cung có cặp đối xứng cả mặt tiền lẫn kích thước, chín viện đều có chính phòng và hai chái', t => {
  fakeWorld(t);
  const k = makeKingdom(-1.17);
  const palace = layoutCapital(k).filter(it => it.ward === 'palace' && buildingTypes.has(it.type));
  const local = palace.map(it => {
    const [x, z] = toLocal(k, it.x, it.z), yaw = it.yaw + k.axis;
    return { it, x, z, dx: Math.sin(yaw), dz: Math.cos(yaw) };
  });
  for (const { it, x, z, dx, dz } of local.filter(p => !close(p.z, 0))) {
    assert.ok(local.some(p => p.it.type === it.type && close(p.x, x) && close(p.z, -z) &&
      close(p.dx, dx) && close(p.dz, -dz) && close(p.it.y, it.y) && p.it.color === it.color &&
      p.it.sx === it.sx && p.it.sz === it.sz && p.it.sy === it.sy), `thiếu nhà đối diện ${it.role} tại ${x},${z}`);
  }
  const residences = local.filter(p => p.it.role === 'residenceHall');
  assert.equal(residences.length, 9);
  assert.equal(residences.filter(p => close(p.z, 0)).length, 3);
  for (const hall of residences) {
    const wings = local.filter(p => p.it.role === 'residenceWing' && p.x > hall.x && p.x < hall.x + 3 &&
      Math.abs(p.z - hall.z) < 6);
    assert.equal(wings.length, 2);
    assert.ok(wings.every(p => p.dz * (hall.z - p.z) > 0), 'cửa chái phải trông vào sân');
    assert.ok(local.some(p => p.it.role === 'residenceGate' && close(p.z, hall.z) && p.x > hall.x && p.x < hall.x + 4));
  }
});

test('trình tự từ cổng Ngọ tới cổng bắc, dấu chân chính điện lớn nhất và sân quân trống suốt 20×14', t => {
  fakeWorld(t);
  const k = makeKingdom(0.83), models = capitalModels(), all = layoutCapital(k);
  const palace = all.filter(it => it.ward === 'palace');
  const byRole = role => palace.filter(it => it.role === role);
  const xOf = it => toLocal(k, it.x, it.z)[0];
  const extents = its => its.reduce((b, it) => b.union(footprint(k, it, models)), new THREE.Box3());
  const axial = ['meridianGate', 'supremeGate', 'greatHall', 'middleHall', 'rearHall', 'innerGate', 'northGate'].map(role => {
    assert.equal(byRole(role).length, 1, role);
    const [it] = byRole(role);
    assert.ok(close(toLocal(k, it.x, it.z)[1], 0), role);
    return it;
  });
  assert.ok(close(xOf(axial[0]), k.citadel.half));
  assert.ok(close(xOf(axial.at(-1)), -k.citadel.half));
  for (let i = 1; i < axial.length; i++) assert.ok(xOf(axial[i]) < xOf(axial[i - 1]));
  const court = extents(byRole('ceremonialCourt')), great = axial[2];
  assert.ok(!court.isEmpty() && court.max.x < footprint(k, axial[1], models).min.x);
  assert.ok(court.min.x > footprint(k, great, models).max.x);
  const area = it => {
    const b = footprint(k, it, models);
    return (b.max.x - b.min.x) * (b.max.z - b.min.z);
  };
  const oldArea = 11 * 8.2 * 1.75 ** 2;
  const greatArea = area(great);
  assert.ok(greatArea >= 2 * oldArea && greatArea <= 3 * oldArea);
  for (const it of all.filter(i => buildingTypes.has(i.type) && i !== great)) {
    // Đo trong hệ trục riêng của mỗi nhà để góc xoay không làm phình diện tích.
    const model = models[it.type];
    if (!model.boundingBox) model.computeBoundingBox();
    const size = model.boundingBox;
    assert.ok(greatArea > (size.max.x - size.min.x) * it.sx * (size.max.z - size.min.z) * it.sz, it.type);
    if (it.ward === 'palace') assert.ok(!court.intersectsBox(footprint(k, it, models)), it.role);
  }
  const yardX = k.citadel.half - 12;
  const yard = new THREE.Box3(new THREE.Vector3(yardX - 7 + 1e-5, -Infinity, -10 + 1e-5),
    new THREE.Vector3(yardX + 7 - 1e-5, Infinity, 10 - 1e-5));
  for (const it of all) assert.ok(!yard.intersectsBox(footprint(k, it, models)), `sân bị lấn bởi ${it.role ?? it.type}`);
  const bridges = byRole('goldenWaterBridge'), stream = byRole('stream');
  assert.equal(bridges.length, 5);
  for (const bridge of bridges) {
    const b = footprint(k, bridge, models);
    assert.ok(b.max.x < yard.min.x && b.min.x > xOf(axial[1]));
    assert.ok(stream.some(it => footprint(k, it, models).intersectsBox(b)));
  }
  assert.ok(Math.max(...stream.map(xOf)) - Math.min(...stream.map(xOf)) > 2);
});

test('đèn giấy nằm trên mẫu nhà có mái hiên, không có cột đèn đại lộ hoặc phường phố', t => {
  fakeWorld(t);
  const models = capitalModels(), items = layoutCapital(makeKingdom());
  assert.ok(!('lantern' in models) && items.every(it => it.type !== 'lantern'));
  const withPaper = Object.entries(models).filter(([, model]) => {
    const fx = model.getAttribute('fx');
    for (let i = 0; i < fx.count; i++) if (fx.getX(i) > 0 && fx.getX(i) < 0.5) return true;
    return false;
  }).map(([name]) => name);
  assert.deepEqual(withPaper.sort(), ['gatehouse', 'shophouse']);
  for (const role of ['inn', 'tavern']) assert.ok(items.some(it => it.role === role && withPaper.includes(it.type)));
});

test('đường ngoại thành bám từng đoạn gấp khúc, ngõ xóm nghèo đi sát từng cụm lều', t => {
  fakeWorld(t);
  const k = makeKingdom();
  const [a, b] = k.suburbs[0];
  k.suburbs[0].splice(1, 0, a, [a[0] + 0.15, a[1] - 0.12], [(a[0] + b[0]) / 2, b[1] + 1.2]);
  const streets = [], sites = [{ wx: -300, wz: 70 }, { wx: k.x, wz: k.z }];
  const items = layoutCapital(k, { settlements: { streets, sites } });
  const expected = k.suburbs.flatMap(path => path.slice(1).map((b, i) => [path[i], b]))
    .filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]);
  const suburbs = streets.filter(s => s.ward === 'suburbs'), slums = streets.filter(s => s.ward === 'slums');
  assert.deepEqual(suburbs.map(s => [s.a, s.b]), expected);
  assert.ok(slums.length > 0 && slums.every(s => s.len < 8));
  assert.ok(slums.some((s, i) => {
    const next = slums[i + 1];
    return next && close(s.b[0], next.a[0]) && close(s.b[1], next.a[1]) &&
      Math.abs((s.b[0] - s.a[0]) * (next.b[1] - s.b[1]) - (s.b[1] - s.a[1]) * (next.b[0] - s.b[0])) > 1;
  }), 'ngõ phải có khúc ngoặt nối liền');
  for (const s of [...suburbs, ...slums]) {
    assert.equal(s.site, 1);
    assert.ok(close(s.len, Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])));
  }
  const distance = (p, { a, b, len }) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = THREE.MathUtils.clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / len ** 2, 0, 1);
    return Math.hypot(p.x - a[0] - t * dx, p.z - a[1] - t * dz);
  };
  const huts = items.filter(it => it.ward === 'slums');
  assert.ok(huts.length > 0);
  for (const hut of huts) {
    const nearest = Math.min(...slums.map(s => distance(hut, s)));
    assert.ok(nearest >= 1.4 && nearest < 3, 'lều phải ở cạnh ngõ, chừa lòng ngõ đi bộ');
  }
});

test('phường dân có thửa sân riêng, nhà chữ L/U, nhà góc hai tầng và giếng dùng chung', t => {
  fakeWorld(t);
  const k = makeKingdom(), homes = layoutCapital(k).filter(it => it.ward === 'commons');
  const houses = homes.filter(it => ['mainHouse', 'sideHouse'].includes(it.role));
  assert.ok(houses.every(it => it.sx >= 0.8 && it.sx <= 1.2 && close(Math.sin(2 * (it.yaw + k.axis)), 0)));
  assert.ok(Math.max(...houses.map(it => it.sx)) - Math.min(...houses.map(it => it.sx)) > 0.35);
  const tall = houses.filter(it => it.type === 'twoStorey');
  assert.ok(tall.length > 0 && tall.length < houses.length * 0.15);
  assert.ok(homes.some(it => it.type === 'well'));
  const wings = new Set();
  for (const yard of homes.filter(it => it.role === 'yard')) {
    const [x, z] = toLocal(k, yard.x, yard.z);
    const lot = houses.filter(it => {
      const [lx, lz] = toLocal(k, it.x, it.z);
      return Math.abs(lx - x) < yard.sx / 2 && Math.abs(lz - z) < yard.sz / 2;
    });
    if (lot.some(it => it.role === 'mainHouse')) wings.add(lot.filter(it => it.role === 'sideHouse').length);
  }
  assert.deepEqual([...wings].sort(), [0, 1, 2]);
});

test('nhà theo từng tầng lớp dùng đúng bảng màu mái và mật độ 9.000–14.000 instance', (t) => {
  fakeWorld(t);
  const k = makeKingdom(0.2);
  const items = layoutCapital(k);
  assert.ok(items.length >= 9000 && items.length <= 14000, `số lượng ngoài [9000, 14000]: ${items.length}`);

  const checkWardColor = (ward, types) => {
    const allowed = new Set(WARD_ROOFS[ward]);
    const list = items.filter((it) => it.ward === ward && types.includes(it.type));
    assert.ok(list.length > 0, `thiếu nhà ở phường ${ward}`);
    for (const it of list) assert.ok(allowed.has(it.color), `sai màu mái ${it.color.toString(16)} ở phường ${ward}`);
  };
  checkWardColor('nobles', ['mansion']);
  checkWardColor('market', ['shophouse']);
  checkWardColor('artisans', ['workshop']);
  checkWardColor('commons', ['house', 'twoStorey']);
  checkWardColor('slums', ['thatchHut']);

  // Mọi ô phố hợp lệ trong tường thành đều có công trình
  const buildings = items.filter((it) => it.ward && it.ward !== 'palace' && it.ward !== 'suburbs' && it.ward !== 'slums' && it.ward !== 'fields');
  const occupiedBlocks = new Set(
    buildings.map((it) => {
      const [lx, lz] = toLocal(k, it.x, it.z);
      return `${Math.floor(lx / 14)},${Math.floor(lz / 17.5)}`;
    }),
  );
  assert.ok(occupiedBlocks.size >= 200, `số ô phố có nhà quá ít: ${occupiedBlocks.size}`);
});

test('createCapitals dựng đủ InstancedMesh (tối đa 22 lượt vẽ), places kiểu Nhật, streets & chimneys và ẩn ô xa', (t) => {
  fakeWorld(t);
  const k = makeKingdom(0);
  const realmSnap = JSON.stringify({ kingdoms: [k] });
  const realm = JSON.parse(realmSnap);
  const ctx = {
    settlements: {
      sites: [{ kind: 'capital', wx: 0, wz: 0 }],
      streets: [],
      chimneys: [],
    },
  };
  const models = capitalModels();
  assert.ok(Object.keys(models).length <= 22);

  const cap = createCapitals(realm, ctx);
  assert.equal(JSON.stringify(realm), realmSnap, 'không được sửa realm');
  assert.equal(cap.places.length, 1);
  assert.equal(cap.places[0].name, '東都');
  assert.deepEqual(cap.places[0].view, [60, 90, 0.4]);
  assert.ok(ctx.settlements.streets.length > 10);
  assert.ok(ctx.settlements.chimneys.length > 0);
  assert.ok(cap.group.children.length <= 22);
  assert.ok(cap.group.children.every(m => m.isInstancedMesh && m.count > 0));
  const counts = cap.group.children.map(m => m.count);
  assert.equal(counts.reduce((a, b) => a + b, 0),
    layoutCapital(k, { settlements: { sites: ctx.settlements.sites, streets: [], chimneys: [] } }).length);

  // Camera bay xa > 900 -> tất cả các ô bị ẩn
  cap.update({ position: new THREE.Vector3(3000, 50, 3000) }, 1, 0, 12);
  assert.ok(cap.group.children.every((m) => m.count === 0));
  cap.update({ position: new THREE.Vector3(0, 50, 0) });
  assert.deepEqual(cap.group.children.map(m => m.count), counts);
});
