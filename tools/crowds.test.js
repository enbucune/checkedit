import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowds, crowdDensity, crowdLayout, socialClass } from '../src/crowds.js';
import { createTrade } from '../src/trade.js';

const land = { heightAt: () => 2, masksAt: () => ({ river: 0 }), regionAt: () => ({ id: 1 }) };
const wards = ['palace', 'nobles', 'market', 'artisans', 'temple', 'commons'];
const k = { region: 1, x: 0, z: 0, wallR: 120, outerR: 160, avenues: [{ a: [0, 0], b: [120, 0] }],
  wards: wards.map((kind, i) => ({ kind, r0: i * 20, r1: (i + 1) * 20, a0: 0, a1: Math.PI * 2 })) };
const streets = [...wards, 'slums'].map((ward, i) => ({ site: 0, ward, a: [i * 20 + 1, 0], b: [(i + 1) * 20 - 1, 0] }));
const realm = { kingdoms: [k] };
const context = (list = streets) => ({ land, settlements: { sites: [{ wx: 0, wz: 0, region: 1, kind: 'capital' }], streets: list } });
const camera = x => ({ position: { x, y: 2, z: 0 } });
const heads = layer => layer.group.children.reduce((sum, mesh) => sum + mesh.count * (mesh.name.endsWith('Litter') ? 5 : 1), 0);

test('bảy tầng lớp đúng phường và hình thức di chuyển', () => {
  const allowed = {
    palace: ['royal'], nobles: ['noble'], market: ['merchant', 'artisan'],
    artisans: ['artisan'], temple: ['monk'], commons: ['commoner'], slums: ['poor'],
  };
  const plan = crowdLayout(realm, context());
  const roles = new Set();
  for (const s of plan.tracks) for (const p of s.people) {
    assert.ok(allowed[s.ward].includes(p.role)); roles.add(p.role);
    if (p.role === 'royal') assert.equal(p.type, 'royalLitter');
    if (p.role === 'poor') assert.equal(p.type, 'barefoot');
    if (p.role === 'artisan') assert.equal(p.type, 'carrier');
  }
  assert.equal(roles.size, 7);
  assert.equal(socialClass('suburbs', 0), 'poor');
  assert.equal(socialClass('suburbs', 0.99), 'commoner');
  assert.equal(socialClass(undefined, 0), null);
});

test('cắt đoạn qua ranh phường, ngoài thành và nước trước khi cho người đi', () => {
  const list = [{ ward: 'palace', a: [8, 0], b: [33, 0] }, { ward: 'slums', a: [109, 0], b: [196, 0] }];
  const wet = { ...land, masksAt: x => ({ river: x >= 13 && x <= 15 ? 0.5 : 0 }) };
  const p = crowdLayout(realm, context(list), wet);
  assert.ok(p.tracks.length >= 3);
  for (const s of p.tracks) {
    const [[x], [bx]] = s.points;
    if (s.ward === 'palace') { assert.ok(bx <= 20); assert.ok(x > 15 || bx < 13); }
    else assert.ok(x > 120 && bx <= 160);
  }
  for (const list of [[], [{ a: [1, 0], b: [16, 0] }], [{ ward: 'market', a: [2, 0], b: [2, 0] }]]) {
    const layer = createCrowds(realm, context(list));
    layer.update(camera(0), 1, 0, 12);
    assert.equal(heads(layer), 0);
  }
});

test('giảm dân về đêm, đông ở chợ và đại lộ từ 7 đến 18 giờ', () => {
  for (const hour of [7, 12, 18]) {
    assert.ok(crowdDensity('market', false, hour, 0) > crowdDensity('commons', false, hour, 0));
    assert.ok(crowdDensity('commons', true, hour, 0) > crowdDensity('commons', false, hour, 0));
  }
  const layer = createCrowds(realm, context());
  layer.update(camera(0), 0, 0, 12);
  const noon = heads(layer);
  assert.ok(noon > 10);
  layer.update(camera(0), 1, 1, 23);
  assert.ok(heads(layer) < noon / 2);
  layer.update(camera(2500), 3, 0, 12);
  assert.equal(heads(layer), 0);
});

test('tổng người gồm phu kiệu và lái xe, tổng xe gồm cả xe đỗ, giữ trong mức chung', () => {
  const list = Array.from({ length: 1000 }, (_, i) => streets[i % streets.length]);
  const ctx = context(list), c = crowdLayout(realm, ctx);
  const roads = Array.from({ length: 75 }, () => ({ points: [[-40, 0], [0, 20], [45, 20]] }));
  const inns = Array.from({ length: 75 }, (_, i) => ({ x: i, z: -8, yaw: Math.PI / 2 }));
  const tr = createTrade({ ...realm, trade: { routes: roads, inns } }, ctx).group.userData;
  const people = Object.entries(c.models).reduce((sum, [key, n]) => sum + (key.endsWith('Litter') ? 5 : 1) * n, 0);
  const vehicles = ['royalLitter', 'nobleLitter', 'rider', 'pushcart'].reduce((sum, t) => sum + (c.models[t] ?? 0), 0);
  assert.equal(people, c.regions[1].people);
  assert.equal(vehicles, c.regions[1].vehicles);
  assert.ok(tr.people + people <= 4000);
  assert.ok(tr.vehicles + vehicles <= 600);
});
