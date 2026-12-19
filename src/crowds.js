// Người đi phố dùng đoạn đường đã gắn phường. Mỗi kiệu tính cả người ngồi và bốn phu.
import * as THREE from 'three';
import { merge, part } from './models.js';
import { ball, box, cone, cyl, limb } from './wonderkit.js';
import { mulberry } from './world.js';
import { beastModel, cartModel, movingTraffic, robeModel, TRADE_LAND } from './trade.js';

const PEOPLE = 3640, VEHICLES = 280;
const PALETTE = {
  royal: [0xd5a540], noble: [0x3c3053, 0x642d39, 0x263653],
  merchant: [0xa93e4c, 0x378787, 0xd48a36, 0x824d86], artisan: [0x89613e, 0x71503c, 0xac7951],
  commoner: [0x36476c, 0x405781, 0x2f405f], poor: [0xb8aa91, 0xb2a58c, 0xcabda4],
  monk: [0xc78839, 0x975e35, 0xc49a42],
};

export function socialClass(ward, roll) {
  switch (ward) {
    case 'palace': return 'royal';
    case 'nobles': return 'noble';
    case 'market': return roll < 0.60 ? 'merchant' : 'artisan';
    case 'artisans': return 'artisan';
    case 'temple': return 'monk';
    case 'suburb': case 'suburbs': return roll < 0.65 ? 'poor' : 'commoner';
    case 'slums': return 'poor';
    case 'commons': return 'commoner';
    default: return null;
  }
}

export function crowdDensity(ward, avenue, hour, night) {
  const busy = avenue || ward === 'market';
  const h = THREE.MathUtils.euclideanModulo(hour, 24);
  const daylight = Math.max(0, Math.min(1, (h - 5) / 2, (20 - h) / 2));
  return 0.065 + ((busy ? 1 : 0.80) - 0.065) * daylight * (1 - THREE.MathUtils.clamp(night, 0, 1));
}

function litter(royal) {
  const p = [], wood = royal ? 0x963d2e : 0x50313e, trim = royal ? 0xe1b955 : 0xab946c;
  for (const s of [-1, 1]) {
    p.push(part(box(1.44, 0.035, 0.04), wood, { y: 0.31, z: s * 0.15 }));
    for (const e of [-1, 1]) {
      p.push(robeModel({ coat: 0x485674 }).translate(e * 0.55, 0, s * 0.205));
      p.push(part(cyl(0.019, 0.019, 0.44, 5), trim, { x: e * 0.27, y: 0.58, z: s * 0.165 }));
    }
  }
  p.push(part(box(0.66, 0.09, 0.43), wood, { y: 0.35 }),
    part(box(0.42, 0.18, 0.34), wood, { x: -0.08, y: 0.47 }),
    robeModel({ hat: false }).scale(0.87, 0.8, 0.87).translate(-0.055, 0.4, 0),
    part(box(0.70, 0.056, 0.49), wood, { y: 0.81 }),
    part(box(0.65, 0.03, 0.51), trim, { y: 0.795 }));
  if (royal) p.push(part(cyl(0.018, 0.02, 0.37, 6), trim, { y: 1.0 }),
    part(cone(0.53, 0.20, 12), 0xe4b647, { y: 1.16 }), part(cone(0.035, 0.11), wood, { y: 1.3 }));
  return merge(p);
}

function crowdModels() {
  const p = [robeModel(), limb([-0.36, 0.325, 0.065], [0.36, 0.325, 0.065], 0.014, 0.014, 0xb99654)];
  for (const s of [-1, 1]) {
    for (const v of [-1, 1]) p.push(limb([s * 0.34, 0.32, 0.065], [s * 0.34, 0.18, 0.065 + v * 0.073], 0.008, 0.008, 0xae935d));
    p.push(part(cyl(0.113, 0.078, 0.095, 8), 0xb18b55, { x: s * 0.34, y: 0.14, z: 0.065 }),
      part(ball(0.08, 1, 0.58, 1, 0), s > 0 ? 0x7d9145 : 0xc78949, { x: s * 0.34, y: 0.19, z: 0.065 }));
  }
  const horse = beastModel('horse');
  const rider = robeModel({ hat: false }).scale(1, 0.83, 1).translate(0, 0.35, 0);
  const cart = cartModel().scale(0.76, 0.76, 0.76).rotateY(Math.PI).translate(0.68, 0, 0);
  return {
    pedestrian: robeModel({ hat: false }), barefoot: robeModel({ hat: false, bare: true }),
    monk: merge([robeModel({ bald: true, hat: false }),
      limb([0.04, 0.33, -0.057], [0.06, 0.21, 0.055], 0.027, 0.024, 0x995b31)]),
    carrier: merge(p), pushcart: merge([robeModel(), cart]), rider: merge([horse, rider]),
    royalLitter: litter(true), nobleLitter: litter(false),
  };
}

function costume(role, variant) {
  if (role === 'royal') return 'royalLitter';
  if (role === 'noble') return variant < 0.15 ? 'nobleLitter' : variant < 0.45 ? 'rider' : 'pedestrian';
  if (role === 'merchant') return variant < 0.48 ? 'pushcart' : 'pedestrian';
  return { poor: 'barefoot', monk: 'monk', artisan: 'carrier', commoner: 'pedestrian' }[role];
}

const suburbWard = w => ['suburb', 'suburbs', 'slums'].includes(w);
function wardOfSector(k, x, z) {
  const TAU = Math.PI * 2;
  const d = Math.hypot(x - k.x, z - k.z);
  if (k.wallR && d > k.wallR) return null;
  const a = Math.atan2(z - k.z, x - k.x);
  for (const w of k.wards) {
    if (d < w.r0 || d > w.r1) continue;
    if (w.a1 - w.a0 >= TAU - 1e-6) return w.kind;
    const t = ((a - w.a0) % TAU + TAU) % TAU;
    if (t <= ((w.a1 - w.a0) % TAU + TAU) % TAU) return w.kind;
  }
  return 'commons';
}
function wardMatches(k, ward, x, z) {
  if (!k?.wards?.length) return true;
  const actual = wardOfSector(k, x, z);
  if (suburbWard(ward)) return actual === null && Math.hypot(x - k.x, z - k.z) <= (k.outerR ?? k.radius ?? 113);
  return actual === ward;
}

function onAvenue(k, a, b) {
  return k?.avenues?.some(({ a: [x, z], b: [bx, bz] }) => {
    const dx = bx - x, dz = bz - z, len = Math.hypot(dx, dz);
    const close = p => Math.abs(dx * (p[1] - z) - dz * (p[0] - x)) < 2 * len
      && (p[0] - x) * dx + (p[1] - z) * dz >= 0 && (p[0] - bx) * dx + (p[1] - bz) * dz <= 0;
    return len > 0 && close(a) && close(b);
  }) ?? false;
}

// Cắt đoạn qua ranh phường và qua nước trước khi phân dân về phố.
function walkableRuns(street, k, land) {
  const { a, b, ward } = street, dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const n = Math.ceil(len / 0.7), angle = Math.atan2(dz, dx), result = [];
  if (!n) return result;
  const at = i => [a[0] + dx * i / n, a[1] + dz * i / n];
  let first = -1;
  for (let i = 0; i <= n + 1; i++) {
    if (i <= n) {
      const [x, z] = at(i);
      if (land.heightAt(x, z) >= 0.4 && land.masksAt(x, z).river <= 0.15 && wardMatches(k, ward, x, z)) {
        if (first < 0) first = i;
        continue;
      }
    }
    if (first >= 0 && i - first >= 2) {
      const points = [at(first), at(i - 1)];
      result.push({ points, length: (i - 1 - first) * len / n, angle, ward, kingdom: k, people: [],
        avenue: street.avenue || onAvenue(k, ...points) });
    }
    first = -1;
  }
  return result;
}

export function crowdLayout(realm, ctx = {}, land = ctx.land ?? TRADE_LAND) {
  const kingdoms = realm.kingdoms ?? [], sites = ctx.settlements?.sites ?? [];
  const runs = new Map(), models = {}, regions = {};
  for (const s of ctx.settlements?.streets ?? []) {
    if (!socialClass(s.ward, 0) || !s.a || !s.b) continue;
    const site = sites[s.site], k = kingdoms.find(k => k.region === site?.region)
      ?? kingdoms.find(k => Math.hypot(s.a[0] - k.x, s.a[1] - k.z) <= (k.radius ?? 113));
    const key = k?.region ?? site?.region ?? 0;
    const spans = walkableRuns(s, k, land);
    if (!spans.length) continue;
    if (!runs.has(key)) runs.set(key, []);
    runs.get(key).push(...spans);
  }
  const maxPeople = Math.floor(PEOPLE / Math.max(1, runs.size)), maxVehicles = Math.floor(VEHICLES / Math.max(1, runs.size));
  const tracks = [];
  for (const [key, spans] of runs) {
    const rnd = mulberry(7865 + key), stats = regions[key] = { people: 0, vehicles: 0, classes: {} };
    // Xáo thứ tự phố theo hạt giống để những phường ở cuối danh sách cũng có người.
    for (let i = spans.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1)); [spans[i], spans[j]] = [spans[j], spans[i]];
    }
    // Dành kiệu cho đoạn trong cung trước khi cấp xe đẩy cho phường chợ.
    spans.sort((a, b) => Number(b.ward === 'palace') - Number(a.ward === 'palace'));
    let most = 0;
    for (const s of spans) {
      const spacing = s.ward === 'palace' ? 12 : s.ward === 'market' || s.avenue ? 2.5 : 4.6;
      s.target = Math.min(24, Math.max(1, Math.round(s.length / spacing)));
      most = Math.max(most, s.target);
    }
    for (let row = 0; row < most && stats.people < maxPeople; row++) for (const s of spans) {
      if (row >= s.target || stats.people >= maxPeople) continue;
      const role = socialClass(s.ward, rnd());
      let type = costume(role, rnd());
      let carried = type.endsWith('Litter'), vehicle = carried || type === 'pushcart' || type === 'rider';
      if (vehicle && (stats.vehicles >= maxVehicles || stats.people + (carried ? 5 : 1) > maxPeople)) {
        if (role === 'royal') continue;
        type = 'pedestrian'; carried = false; vehicle = false;
      }
      const colors = PALETTE[role];
      s.people.push({ type, role, color: colors[Math.floor(rnd() * colors.length)], phase: rnd() * 2,
        speed: (0.41 + rnd() * 0.32) * (carried ? 0.68 : type === 'rider' ? 1.35 : 1), rank: rnd() });
      models[type] = (models[type] ?? 0) + 1;
      stats.people += carried ? 5 : 1;
      stats.classes[role] = (stats.classes[role] ?? 0) + 1;
      if (vehicle) stats.vehicles++;
    }
    tracks.push(...spans.filter(s => s.people.length));
  }
  return { tracks, models, regions };
}

export function createCrowds(realm, ctx = {}) {
  const land = ctx.land ?? TRADE_LAND, plan = crowdLayout(realm, ctx, land), group = new THREE.Group();
  group.userData.regions = plan.regions;
  const actors = plan.tracks.flatMap(street => {
    const { points: [[ax, az], [bx, bz]], length } = street;
    return street.people.map(person => ({
      present: (night, hour) => person.rank < crowdDensity(street.ward, street.avenue, hour, night),
      move(time, put) {
        const lap = THREE.MathUtils.euclideanModulo(person.phase + time * person.speed / length, 2), forward = lap < 1;
        const u = forward ? lap : 2 - lap, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
        const y = land.heightAt(x, z);
        const valid = y >= 0.4 && land.masksAt(x, z).river <= 0.15 && wardMatches(street.kingdom, street.ward, x, z);
        const step = Math.abs(Math.sin(time * person.speed * 9 + person.phase * 5));
        put(0, person.type, x, y + 0.018 * step, z, street.angle + (forward ? 0 : Math.PI), 1, person.color, valid);
      },
    }));
  });
  const animate = movingTraffic(group, actors.length ? crowdModels() : {}, plan.models, actors);
  return { group, places: [], update(camera, time, night = 0, hour = 12) { animate(camera.position, time, night, hour); } };
}
