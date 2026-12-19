// Giao thương dùng chung đơn vị và trục +X cho đầu xe, đầu ngựa và mũi thuyền.
import * as THREE from 'three';
import { buildingModels, instancedMaterial, merge, part } from './models.js';
import { createSiteKit } from './sitekit.js';
import { ball, box, cone, cyl, gable, limb, TAU } from './wonderkit.js';
import { heightAt, masksAt, regionAt } from './world.js';

export const TRADE_LAND = { heightAt, masksAt, regionAt };
const TILE = 96, STOP_TIME = 9, SPEED = 1.6;
const CLOTH = [0xb45241, 0x437d84, 0xd29b43, 0x754d72, 0x6b844e, 0x475b85];
const ROOFS = [0x736452, 0x44627a, 0x2f6b4a, 0xe0bc84, 0xa8442c, 0xb0542e, 0x2d7e94, 0x5d6368, 0x8a3a48];
const WALLS = [0xa99a83, 0x9aa2a8, 0x8f8a76, 0xcfa66e, 0xb2785a, 0xb3aa98, 0xc2c4bc, 0x7e7f80, 0xe6ddd2];
const WOOD = 0x68432d, PLANK = 0xa2784a, SKIN = 0xdca782;
const dry = (land, x, z) => land.heightAt(x, z) >= 0.4 && land.masksAt(x, z).river <= 0.15;
const sea = (land, x, z) => land.heightAt(x, z) < -0.25;
const sailingDepth = (land, x, z) => sea(land, x, z) && sea(land, x - 1, z) && sea(land, x + 1, z)
  && sea(land, x, z - 1) && sea(land, x, z + 1);
const river = (land, x, z) => land.masksAt(x, z).river > 0.46;
const waterY = (land, x, z) => Math.max(0, land.heightAt(x, z)) + 0.035;
const board = (w, h, d, color, x, y, z) => part(box(w, h, d), color, { x, y, z });
const oval = (w, h, d, color, x, y, z) => part(ball(1, w, h, d, 0), color, { x, y, z });
const mod = THREE.MathUtils.euclideanModulo;

function offset(site, angle, u, v) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [site.x + u * c - v * s, site.z + u * s + v * c];
}

// Gót chân, đai áo và tóc được nhuộm riêng, chỉ thân và tay áo nhận màu instance.
export function robeModel({ hat = true, bare = false, bald = false, coat = 0xffffff } = {}) {
  const dye = { tint: coat === 0xffffff ? 1 : 0 };
  const p = [
    part(cyl(0.064, 0.094, 0.23, 7), coat, { y: 0.23, ...dye }),
    part(cyl(0.078, 0.081, 0.029, 7), 0x695133, { y: 0.23 }),
    oval(0.065, 0.073, 0.061, SKIN, 0.005, 0.399, 0),
    ...[-1, 1].flatMap(s => [
      limb([0, 0.316, s * 0.058], [0.045, 0.22, s * 0.082], 0.038, 0.028, coat, dye),
      oval(0.026, 0.031, 0.024, SKIN, 0.047, 0.211, s * 0.082),
      board(0.047, 0.12, 0.041, bare ? SKIN : 0x393844, s * 0.026, 0.08, s * 0.034),
      board(0.078, 0.03, 0.044, bare ? SKIN : WOOD, s * 0.026 + 0.013, 0.018, s * 0.034),
    ]),
  ];
  if (!bald) p.push(oval(0.065, 0.04, 0.063, 0x30292a, -0.007, 0.444, 0));
  if (hat) p.push(part(cone(0.115, 0.085, 8), 0xd6b679, { y: 0.483 }));
  return merge(p);
}

export function beastModel(kind) {
  const camel = kind === 'camel', ox = kind === 'ox';
  const hide = camel ? 0xc5935a : ox ? 0x716456 : 0x995d3e;
  const back = camel ? 0.46 : 0.37, head = back + (camel ? 0.31 : ox ? 0.10 : 0.20);
  const p = [
    oval(0.35, 0.15, 0.14, hide, 0, back, 0),
    limb([0.22, back, 0], [0.32, head, 0], 0.09, 0.055, hide),
    oval(0.123, 0.073, 0.063, hide, 0.365, head, 0),
    limb([-0.3, back, 0], [-0.36, back - 0.23, 0.025], 0.024, 0.016, WOOD),
  ];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) p.push(limb([end * 0.21, back, side * 0.08], [end * 0.24, 0.018, side * 0.083], 0.042, 0.026, hide));
    if (ox) p.push(limb([0.32, head + 0.04, side * 0.05], [0.27, head + 0.13, side * 0.17], 0.036, 0.006, 0xe6d1a7));
    else p.push(part(cone(0.028, 0.091), hide, { x: 0.32, y: head + 0.075, z: side * 0.038 }));
    if (camel) p.push(oval(0.108, 0.135, 0.105, hide, side * 0.10, back + 0.09, 0));
  }
  return merge(p);
}

export function cartModel() {
  const p = [board(0.62, 0.08, 0.38, PLANK, 0, 0.24, 0),
    board(0.34, 0.20, 0.26, 0xc49b60, -0.09, 0.378, 0), oval(0.12, 0.103, 0.14, 0xd9c7a1, 0.17, 0.35, 0)];
  for (const side of [-1, 1]) {
    p.push(board(0.72, 0.035, 0.034, WOOD, 0.45, 0.26, side * 0.13),
      part(new THREE.TorusGeometry(0.163, 0.025, 4, 10), WOOD, { y: 0.184, z: side * 0.215 }));
    for (let i = 0; i < 3; i++) p.push(part(box(0.32, 0.020, 0.024).rotateZ(i * Math.PI / 3), PLANK, { y: 0.184, z: side * 0.215 }));
  }
  return merge(p);
}

function tradeModels() {
  const m = buildingModels();
  const frame = [board(1.22, 0.08, 0.65, PLANK, 0, 0.43, 0), board(1.1, 0.37, 0.46, WOOD, 0, 0.20, 0)];
  for (const x of [-0.60, 0.60]) for (const z of [-0.38, 0.38]) frame.push(board(0.042, 1.02, 0.042, WOOD, x, 0.51, z));
  for (let j = 0; j < 5; j++) frame.push(part(box(0.29, 0.048, 0.94).rotateX(0.10), j === 2 ? 0xe7d3a9 : 0xffffff, { x: (j - 2) * 0.285, y: 1.02, tint: j === 2 ? 0 : 1 }));
  const stall = merge(frame);
  const goods = [[], [], [], []];
  for (let i = 0; i < 5; i++) {
    const x = ((i % 3) - 1) * 0.30 + (i > 2 ? 0.13 : 0), y = i < 3 ? 0.55 : 0.67;
    goods[0].push(oval(0.17, 0.115, 0.18, 0xd4bb8a, x, y, 0), part(cone(0.042, 0.053), PLANK, { x, y: y + 0.11 }));
    goods[1].push(part(cyl(0.082, 0.082, 0.38, 8).rotateX(Math.PI / 2), CLOTH[i], { x, y }));
    goods[2].push(part(cyl(0.059, 0.096, 0.06, 8), 0xad6b49, { x, y: 0.65, z: i > 2 ? -0.15 : 0.13 }),
      oval(0.11, 0.12, 0.11, i % 2 ? 0x668583 : 0xb7724f, x, 0.56, i > 2 ? -0.15 : 0.13));
    for (const z of [-0.083, 0.083]) goods[3].push(oval(0.085, 0.083, 0.085, i % 2 ? 0xd87838 : 0x94a443, x, y - 0.015, z));
  }
  const hall = [board(8, 0.18, 5.3, 0xa49a88, 0, 0.09, 0)];
  for (const x of [-3.5, -1.2, 1.2, 3.5]) for (const z of [-2, 2]) hall.push(board(0.17, 2.03, 0.17, WOOD, x, 1.15, z));
  hall.push(part(gable(5.5, 1.13, 8.5), 0xffffff, { y: 2.13, ry: Math.PI / 2, tint: 1 }),
    board(8.7, 0.13, 0.15, WOOD, 0, 3.27, 0));
  const stable = [part(gable(1.08, 0.48, 2.4), 0xffffff, { y: 0.94, ry: Math.PI / 2, tint: 1 }),
    board(2.15, 0.66, 0.08, PLANK, 0, 0.35, -0.41)];
  for (const x of [-1.05, 0, 1.05]) {
    for (const z of [-0.41, 0.41]) stable.push(board(0.075, 0.94, 0.075, WOOD, x, 0.47, z));
    stable.push(board(0.075, 0.32, 0.81, PLANK, x, 0.35, 0));
  }
  const cart = cartModel(), ox = beastModel('ox'), driver = robeModel();
  const pack = kind => merge([beastModel(kind),
    ...[-1, 1].map(side => oval(0.145, 0.11, 0.091, 0xb99b71, 0, kind === 'camel' ? 0.48 : 0.4, side * 0.14)),
    driver.clone().translate(0.52, 0, 0.18)]);
  const crane = merge([board(0.32, 2.6, 0.32, WOOD, 0, 1.3, 0),
    limb([-0.6, 1.9, 0], [1.85, 3.0, 0], 0.11, 0.078, PLANK),
    limb([0, 0.9, 0], [1.05, 2.61, 0], 0.09, 0.07, WOOD),
    limb([1.80, 2.97, 0], [1.80, 1.23, 0], 0.025, 0.025, WOOD),
    board(0.56, 0.46, 0.50, PLANK, 1.80, 1.02, 0)]);
  return { ...m, hall: merge(hall), stable: merge(stable), crane, ox, cart, horse: beastModel('horse'),
    oxCart: merge([cart.clone().translate(-0.48, 0, 0), ox.clone().translate(0.42, 0, 0), driver.clone().translate(-0.28, 0.27, 0)]),
    packHorse: pack('horse'), packCamel: pack('camel'),
    cargoBoat: merge([m.boat, m.crates.clone().scale(0.85, 0.85, 0.85).translate(-0.13, 0.245, 0)]),
    ...Object.fromEntries(goods.map((g, i) => ['stall' + i, merge([stall, ...g])])) };
}

// Ma trận các vật thể tĩnh chỉ ghi một lần. Khoảng cách đo tới mép ô gần nhất.
function tileOf(x, z) { return [Math.floor(x / TILE), Math.floor(z / TILE)]; }
function tileDistance(tile, cam) {
  return Math.hypot(Math.max(0, tile.x - cam.x, cam.x - tile.x - TILE), Math.max(0, tile.z - cam.z, cam.z - tile.z - TILE));
}

function staticTiles(group, models, list) {
  const material = instancedMaterial({ build: true });
  const kit = createSiteKit({}, models, group, () => material);
  const tiles = new Map();
  for (const it of list) {
    const [i, j] = tileOf(it.x, it.z), key = i + ',' + j;
    if (!tiles.has(key)) tiles.set(key, { x: i * TILE, z: j * TILE, low: Infinity, high: -Infinity, h: kit.holder(i * TILE, j * TILE) });
    const t = tiles.get(key);
    t.low = Math.min(t.low, it.y);
    t.high = Math.max(t.high, it.y + 5);
    t.h.add(it.type, it.x, it.y, it.z, -it.angle, it.sx, it.color, it.sy, it.sz);
  }
  for (const t of tiles.values()) t.group = t.h.build();
  return cam => {
    for (const t of tiles.values()) t.group.visible = Math.hypot(tileDistance(t, cam), Math.max(0, t.low - cam.y, cam.y - t.high)) <= 900;
  };
}

// Giữ ma trận trong ô hiện tại của từng người, xe hoặc thuyền. Qua mép ô thì
// chuyển đúng một instance. Từ 600 đến 900 vẫn vẽ tư thế cuối, kể cả khi đổi giờ.
export function movingTraffic(group, models, caps, actors) {
  const material = instancedMaterial({ roofLines: false }), meshes = {}, tiles = new Map();
  const kit = createSiteKit({}, models, group, () => material), dummy = new THREE.Object3D();
  for (const [type, cap] of Object.entries(caps)) {
    if (cap) {
      meshes[type] = kit.mover(models[type], material, cap);
      meshes[type].name = type;
    }
  }
  function pose(actor, index, type, x, y, z, angle, size, color, visible = true) {
    const body = actor.bodies[index] ??= { actor, matrix: new THREE.Matrix4(), color: new THREE.Color() };
    const tx = Math.floor(x / TILE) * TILE, tz = Math.floor(z / TILE) * TILE;
    if (body.tile?.x !== tx || body.tile?.z !== tz) {
      if (body.tile) {
        body.tile.bodies.delete(body);
        if (!body.tile.bodies.size) tiles.delete(body.tile.key);
      }
      const key = tx + ',' + tz;
      if (!tiles.has(key)) tiles.set(key, { x: tx, z: tz, key, bodies: new Set() });
      body.tile = tiles.get(key); body.tile.bodies.add(body);
    }
    Object.assign(body, { x, y, z, type, visible });
    if (!visible) return;
    dummy.position.set(x, y, z); dummy.rotation.y = -angle; dummy.scale.setScalar(size);
    dummy.updateMatrix(); body.matrix.copy(dummy.matrix); body.color.set(color);
  }
  for (const actor of actors) {
    actor.elapsed = 0; actor.bodies = [];
    actor.put = pose.bind(null, actor);
    actor.move(0, actor.put);
  }
  let previous = null;
  const near = new Set(), scheduled = actors.filter(actor => actor.route);
  let elapsed = 0;
  return (cam, time, night, hour) => {
    const dt = previous === null ? 0 : Math.max(0, time - previous);
    previous = time; elapsed += dt; near.clear(); kit.begin();
    for (const tile of tiles.values()) {
      if (tileDistance(tile, cam) > 600) continue;
      for (const body of tile.bodies) {
        if (!body.actor.route && Math.hypot(body.x - cam.x, body.y - cam.y, body.z - cam.z) <= 600) near.add(body.actor);
      }
    }
    if (dt > 0) for (const actor of near) {
      if (actor.present && !actor.present(night, hour)) continue;
      actor.elapsed += dt; actor.move(actor.elapsed, actor.put);
    }
    // Đường dài giữ lịch toàn tuyến. Khách chờ ở trạm vẫn gặp được đoàn xuất phát
    // ngoài tầm nhìn. Chỉ tra tọa độ trên lịch ở gần tuyến, trước khi dựng tư thế.
    for (const actor of scheduled) {
      const { left, right, top, bottom } = actor.route;
      if (cam.x < left - 600 || cam.x > right + 600 || cam.z < top - 600 || cam.z > bottom + 600) continue;
      const p = actor.at(elapsed), horizontal = Math.hypot(p.x - cam.x, p.z - cam.z);
      if (horizontal > 600 || Math.hypot(horizontal, actor.ground(p.x, p.z) - cam.y) > 600) continue;
      actor.move(elapsed, actor.put, p); actor.seen = elapsed;
    }
    for (const tile of tiles.values()) {
      if (tileDistance(tile, cam) > 900) continue;
      for (const b of tile.bodies) {
        if (!b.visible || (b.actor.present && !b.actor.present(night, hour))) continue;
        const distance = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z);
        if (distance > 900 || (distance <= 600 && b.actor.route && b.actor.seen !== elapsed)) continue;
        const m = meshes[b.type], i = m.count++;
        m.setMatrixAt(i, b.matrix); m.setColorAt(i, b.color);
      }
    }
    kit.end();
  };
}

export function routeTrack(points) {
  const pts = [], distances = [];
  let length = 0, left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const p of points ?? []) {
    const prev = pts.at(-1), d = prev ? Math.hypot(p[0] - prev[0], p[1] - prev[1]) : 0;
    if (prev && d < 1e-6) continue;
    length += d; pts.push(p); distances.push(length);
    left = Math.min(left, p[0]); right = Math.max(right, p[0]);
    top = Math.min(top, p[1]); bottom = Math.max(bottom, p[1]);
  }
  return { points: pts, distances, length, left, right, top, bottom, stops: [] };
}

export function onRoute(track, distance, dir = 1) {
  const d = THREE.MathUtils.clamp(distance, 0, track.length);
  let lo = 0, hi = track.points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (track.distances[mid] <= d) lo = mid;
    else hi = mid;
  }
  const [x, z] = track.points[lo], [bx, bz] = track.points[hi];
  const t = (d - track.distances[lo]) / (track.distances[hi] - track.distances[lo]);
  return { x: x + (bx - x) * t, z: z + (bz - z) * t, angle: Math.atan2((bz - z) * dir, (bx - x) * dir) };
}

export function roadTracks(trade) {
  const tracks = (trade.routes ?? []).map(r => routeTrack(r.points)).filter(t => t.length > 0);
  for (const inn of trade.inns ?? []) {
    let best = null, score = Infinity;
    for (const t of tracks) for (let i = 1; i < t.points.length; i++) {
      const [x, z] = t.points[i - 1], [bx, bz] = t.points[i], dx = bx - x, dz = bz - z;
      const u = THREE.MathUtils.clamp(((inn.x - x) * dx + (inn.z - z) * dz) / (dx * dx + dz * dz), 0, 1);
      const ex = x + u * dx - inn.x, ez = z + u * dz - inn.z, d = Math.hypot(ex, ez);
      const facing = Math.cos(inn.yaw ?? 0) * ex + Math.sin(inn.yaw ?? 0) * ez;
      const cost = d + (d - facing) * 0.7;
      if (d <= 26 && cost < score) {
        score = cost; best = { track: t, d: t.distances[i - 1] + u * (t.distances[i] - t.distances[i - 1]) };
      }
    }
    if (best) best.track.stops.push(best.d);
  }
  for (const t of tracks) t.stops.sort((a, b) => a - b);
  return tracks;
}

// Lượt về đọc ngược đồng hồ của lượt đi, nên thời gian nghỉ ở hai chiều bằng nhau.
export function caravanAt(track, time, speed = SPEED) {
  const leg = track.length / speed + track.stops.length * STOP_TIME;
  const clock = mod(time, 2 * leg), dir = clock < leg ? 1 : -1;
  let run = dir === 1 ? clock : 2 * leg - clock;
  for (const d of track.stops) {
    if (run < d / speed) break;
    if (run <= d / speed + STOP_TIME) return { distance: d, dir, stopped: true };
    run -= STOP_TIME;
  }
  return { distance: run * speed, dir, stopped: false };
}

export const packAt = (land, x, z) => land.regionAt(x, z)?.id === 3 ? 'packCamel' : 'packHorse';

export function bazaarStalls(b, angle = 0) {
  const list = [], r = b.r ?? 26;
  for (let row = -Math.floor(r / 2.35); row <= Math.floor(r / 2.35); row++) {
    for (let col = -Math.floor(r / 1.63); col <= Math.floor(r / 1.63); col++) {
      const u = col * 1.63, v = row * 2.35;
      if (Math.abs(u) < 1.3 || Math.abs(v) < 1.5 || (Math.abs(u) < 5.6 && Math.abs(v) < 4.0)) continue;
      if (Math.hypot(Math.abs(u) + 0.75, Math.abs(v) + 0.49) > r) continue;
      const [x, z] = offset(b, angle, u, v);
      list.push({ x, z, angle: angle + (row % 2 ? Math.PI : 0), type: 'stall' + mod(row + col, 4), color: CLOTH[mod(2 * row + col, CLOTH.length)] });
    }
  }
  return list;
}

// Từ mốc trên bờ đi ra theo hướng bến, giữ cả đầu ván phía đất lẫn chỗ neo ở nước.
function landing(site, angle, reach, land, wet) {
  let lastDry = null;
  for (let d = 0; d <= reach; d += 1) {
    const [x, z] = offset(site, angle, d, 0);
    if (dry(land, x, z)) lastDry = { x, z, d };
    if (!lastDry || !wet(land, x, z)) continue;
    const [bx, bz] = offset(site, angle, d + 1.4, 0);
    if (!wet(land, bx, bz) || (wet === sea && !sailingDepth(land, bx, bz))) continue;
    return { bank: lastDry, berth: [bx, bz], angle };
  }
  return null;
}

function cityLanding(site, land) {
  const origin = { x: site.wx, z: site.wz }, reach = 3 * (site.radius ?? 36);
  let best = null, distance = reach;
  for (let i = 0; i < 32; i++) {
    const angle = i * TAU / 32;
    // Thử thô trước khi đo chính xác mép bờ của hướng có biển.
    for (let d = 4; d <= distance + 4; d += 4) {
      const [x, z] = offset(origin, angle, d, 0);
      if (!sea(land, x, z)) continue;
      const p = landing(origin, angle, Math.min(d + 9, reach), land, sea);
      if (p && p.bank.d < distance) { best = p; distance = p.bank.d; }
      break;
    }
  }
  return best;
}

function waterSegment(a, b, wet, spacing = 2) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing));
  for (let i = 0; i <= n; i++) if (!wet(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false;
  return true;
}

function streetDistance(x, z, { a, b }) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

// Lan đồng thời từ các bến tỉnh và thủy trại. Khi hai vệt gặp nhau trên biển,
// lần ngược về hai bến để có tuyến vòng qua bán đảo, kể cả khi đường chim bay cắt đất.
export function coastalLanes(ports, land) {
  if (ports.length < 2) return [];
  const step = 32, clear = (x, z) => sailingDepth(land, x, z);
  const xs = ports.map(p => p[0]), zs = ports.map(p => p[1]);
  const left = Math.floor(Math.min(...xs) / step) - 8, right = Math.ceil(Math.max(...xs) / step) + 8;
  const top = Math.floor(Math.min(...zs) / step) - 8, bottom = Math.ceil(Math.max(...zs) / step) + 8;
  const cols = right - left + 1, n = cols * (bottom - top + 1);
  const owner = new Int32Array(n).fill(-1), parent = new Int32Array(n).fill(-1), queue = [];
  const pos = i => [(left + i % cols) * step, (top + Math.floor(i / cols)) * step];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  ports.forEach((p, id) => {
    const i = Math.round(p[0] / step) - left, j = Math.round(p[1] / step) - top;
    const seeds = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const k = (j + dz) * cols + i + dx, q = pos(k);
      seeds.push({ k, q, d: Math.hypot(q[0] - p[0], q[1] - p[1]) });
    }
    const seed = seeds.sort((a, b) => a.d - b.d).find(s => owner[s.k] < 0 && waterSegment(p, s.q, clear, 1));
    if (seed) { owner[seed.k] = id; queue.push(seed.k); }
  });
  const chain = k => {
    const points = [ports[owner[k]]], reversed = [];
    for (; k >= 0; k = parent[k]) reversed.push(pos(k));
    return points.concat(reversed.reverse());
  };
  const lanes = [], pairs = new Set();
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head], col = k % cols, row = Math.floor(k / cols), p = pos(k);
    for (const [dx, dz] of dirs) {
      const i = col + dx, j = row + dz, next = j * cols + i;
      if (i < 0 || i >= cols || j < 0 || next >= n || owner[next] === owner[k]) continue;
      const pair = Math.min(owner[k], owner[next]) + ',' + Math.max(owner[k], owner[next]);
      if (owner[next] >= 0 && pairs.has(pair)) continue;
      const q = pos(next);
      if (!clear(...q) || !waterSegment(p, q, clear, 2)) continue;
      if (owner[next] < 0) { owner[next] = owner[k]; parent[next] = k; queue.push(next); }
      else { pairs.add(pair); lanes.push(chain(k).concat(chain(next).reverse())); }
    }
  }
  return lanes;
}

// Theo nhánh nước liền với bến kho. Ưu tiên lòng sông đậm và giữ hướng qua khúc uốn.
function riverLane(port, land) {
  const wet = (x, z) => river(land, x, z), start = port.berth;
  function follow(initial) {
    const path = [];
    let angle = initial, p = start;
    for (let i = 0; i < 60; i++) {
      let best = null, score = -Infinity;
      for (const turn of [0, -0.28, 0.28, -0.57, 0.57, -0.86, 0.86]) {
        const a = angle + turn, q = [p[0] + 4 * Math.cos(a), p[1] + 4 * Math.sin(a)];
        if (!waterSegment(p, q, wet, 1) || path.some(v => Math.hypot(q[0] - v[0], q[1] - v[1]) < 3)) continue;
        const quality = land.masksAt(...q).river - 0.14 * Math.abs(turn);
        if (quality > score) { best = { q, a }; score = quality; }
      }
      if (!best) break;
      path.push(best.q); p = best.q; angle = best.a;
    }
    return path;
  }
  const left = follow(port.angle + Math.PI / 2), right = follow(port.angle - Math.PI / 2);
  return [...left.reverse(), start, ...right];
}

// Dấu chân công trình gồm mép và phần trong. Bến và thuyền có cao độ mặt nước riêng.
export function tradeLayout(realm, ctx = {}, land = ctx.land ?? TRADE_LAND) {
  const items = [], places = [], lanes = [], ports = [], regions = {};
  let vehicles = 0;
  const add = (type, x, y, z, angle = 0, sx = 1, sy = sx, sz = sx, color = 0xffffff) =>
    items.push({ type, x, y, z, angle, sx, sy, sz, color });
  const ashore = (type, site, angle, u, v, turn, scale, color, width, depth) => {
    const [x, z] = offset(site, angle, u, v), facing = angle + turn;
    const nx = Math.ceil(width / 2), nz = Math.ceil(depth / 2);
    if (!dry(land, x, z)) return false;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const [px, pz] = offset({ x, z }, facing, width * (i / nx - 0.5), depth * (j / nz - 0.5));
      if (!dry(land, px, pz)) return false;
    }
    add(type, x, land.heightAt(x, z), z, facing, ...scale, color);
    return true;
  };
  const place = (name, site) => places.push({ name, wx: site.x, wz: site.z, wy: land.heightAt(site.x, site.z), view: [14, 24, 0.45] });
  const park = (...args) => {
    if (vehicles < 175 && ashore('cart', ...args)) vehicles++;
  };
  function buildPort(p, isRiver, roof) {
    const { bank, berth, angle } = p;
    const span = Math.hypot(berth[0] - bank.x, berth[1] - bank.z);
    const h = waterY(land, ...berth);
    add('dock', (bank.x + berth[0]) / 2, h, (bank.z + berth[1]) / 2, angle, span / 3 + 0.25, 1.4, 2.2);
    if (isRiver) {
      for (const u of [-1.2, -2.0, -3.2, -4.5]) {
        if ([-1.2, 0, 1.2].some(v => ashore('crane', bank, angle, u, v, 0, [1, 1, 1], WOOD, 1.2, 1.1))) break;
      }
    } else {
      for (const v of [-2.3, 2.3]) ashore('longhouse', bank, angle, -4.0, v, 0, [1.35, 1.55, 1.35], roof, 3.4, 1.4);
    }
    for (const v of [-1.65, 1.65]) {
      const [x, z] = offset({ x: berth[0], z: berth[1] }, angle, 0.8, v);
      if (vehicles < 175 && (isRiver ? river : sea)(land, x, z)) {
        add('cargoBoat', x, waterY(land, x, z), z, angle + Math.PI / 2, 1.2, 1.2, 1.2, 0xddc996); vehicles++;
      }
    }
    if (isRiver) {
      const points = riverLane(p, land);
      if (points.length > 3) lanes.push(points);
    } else ports.push(berth);
  }

  for (const k of realm.kingdoms ?? []) {
    // kinh đô Orc 石州 (vùng 7) có chợ, kho riêng do src/orcCapital.js dựng: không đặt chợ phiên chung chắn cổng đấu trường
    if (k.region === 7) continue;
    const { bazaar: b, warehouses: w, fair: f } = k.trade ?? {}, a = k.axis ?? 0;
    const counts = regions[k.region] = { stalls: 0, halls: 0, warehouses: 0, fairs: 0, inns: 0, riverPorts: 0, coastalPorts: 0 };
    const roof = ROOFS[k.region] ?? ROOFS[0];
    if (b) {
      counts.halls += Number(ashore('hall', b, a, 0, 0, 0, [1, 1, 1], roof, 8.7, 5.5));
      const streets = (ctx.settlements?.streets ?? []).filter(s => s.ward && streetDistance(b.x, b.z, s) < (b.r ?? 26) + 2);
      for (const s of bazaarStalls(b, a)) {
        if (streets.some(path => streetDistance(s.x, s.z, path) < 1.65)) continue;
        counts.stalls += Number(ashore(s.type, s, s.angle, 0, 0, 0, [1, 1, 1], s.color, 1.46, 0.96));
      }
      if (counts.stalls) place('大市場', b);
    }
    if (w) {
      for (const u of [-8, -2, 4]) for (const v of [-5, 5]) counts.warehouses += Number(
        ashore('longhouse', w, w.a, u, v, Math.PI / 2, [2.7, 2.3, 2.1], roof, 6.6, 2.15));
      if (w.river) {
        const p = landing(w, w.a, 34, land, river);
        if (p) { buildPort(p, true, roof); counts.riverPorts++; }
      } else {
        const masonry = WALLS[k.region] ?? WALLS[0];
        for (const side of [-1, 1]) for (let i = -2; i <= 2; i++) {
          ashore('wall', w, w.a, i * 4 - 1, side * 10, 0, [4.05, 0.83, 1], masonry, 4.06, 0.62);
          if (i !== 0 || side < 0) ashore('wall', w, w.a, side * 10 - 1, i * 4, Math.PI / 2, [4.05, 0.83, 1], masonry, 4.06, 0.62);
        }
      }
      if (counts.warehouses) place('蔵屋敷', w);
    }
    if (f) {
      const first = items.length;
      for (let i = 0; i < 6; i++) ashore('tent', f, a, -7 + i % 3 * 5, -8 + Math.floor(i / 3) * 4.6, 0, [2.5, 2.8, 2.5], CLOTH[i], 3.5, 3.5);
      for (let i = 0; i < 4; i++) {
        park(f, a, -8 + 1.75 * i, 5.2, 0, [1.4, 1.4, 1.4], PLANK, 2.35, 0.75);
        ashore('ox', f, a, -7.4 + 1.75 * i, 6.6, 0, [1.2, 1.2, 1.2], WOOD, 1.1, 0.5);
      }
      for (const v of [-3.3, 4.8]) {
        for (const s of [-1, 1]) {
          ashore('fence', f, a, 8, v + s * 2.5, 0, [6, 1.8, 1], WOOD, 6, 0.12);
          ashore('fence', f, a, 8 + s * 3, v, Math.PI / 2, [5, 1.8, 1], WOOD, 5, 0.12);
        }
        for (let i = 0; i < 5; i++) ashore(v < 0 ? 'ox' : 'horse', f, a, 6.3 + i % 3 * 1.5, v + Math.floor(i / 3) - 0.5, i * 1.7, [1, 1, 1], WOOD, 0.98, 0.4);
      }
      if (items.length > first) { counts.fairs++; place('門前の市', f); }
    }
    if (k.harbor) {
      const p = landing(k.harbor, k.harbor.yaw, 38, land, sea);
      if (p) ports.push(p.berth);
    }
  }
  for (const inn of realm.trade?.inns ?? []) {
    const a = inn.yaw, reg = land.regionAt(inn.x, inn.z)?.id, roof = ROOFS[reg] ?? ROOFS[0];
    if (!ashore('shop', inn, a, 0, 0, -Math.PI / 2, [2, 1.6, 1.8], roof, 2.6, 2.3)) continue;
    ashore('stable', inn, a, -0.3, -3.4, Math.PI / 2, [1.45, 1.25, 1.15], roof, 3.6, 1.26);
    ashore('horse', inn, a, 1.5, -3.5, 0, [1, 1, 1], WOOD, 0.98, 0.4);
    ashore('fence', inn, a, 2.1, -2.7, Math.PI / 2, [2.7, 1.6, 1], WOOD, 2.7, 0.12);
    ashore('well', inn, a, 1.3, 2.2, 0, [1.2, 1.2, 1.2], PLANK, 0.72, 0.72);
    park(inn, a, -0.7, 3, 0, [1.2, 1.2, 1.2], PLANK, 2.0, 0.65);
    if (regions[reg]) regions[reg].inns++;
    place('街道の宿', inn);
  }
  for (const site of ctx.settlements?.sites ?? []) {
    if (site.kind !== 'city') continue;
    const p = cityLanding(site, land);
    if (p) {
      buildPort(p, false, ROOFS[site.region] ?? ROOFS[0]); place('商港', p.bank);
      if (regions[site.region]) regions[site.region].coastalPorts++;
    }
  }
  lanes.push(...coastalLanes(ports, land));
  return { items, lanes, places, regions, vehicles };
}

export function createTrade(realm, ctx = {}) {
  const group = new THREE.Group(), land = ctx.land ?? TRADE_LAND, models = tradeModels();
  const plan = tradeLayout(realm, ctx, land);
  const cull = staticTiles(group, models, plan.items);
  const roads = roadTracks(realm.trade ?? {}), actors = [];
  let caravans = 0, vessels = 0;
  // Phần dân cư giữ 280 xe và 3.640 người. Mỗi đoàn ở đây có hai người và một xe.
  const bridges = ctx.settlements?.bridges ?? [];
  function roadY(x, z) {
    const h = land.heightAt(x, z);
    if (h >= 0.4 && land.masksAt(x, z).river <= 0.15) return h;
    if (bridges.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 20) && land.masksAt(x, z).river > 0.15) return Math.max(h, 0) + 0.60;
    return null;
  }
  const lanes = plan.lanes.map(routeTrack).filter(lane => lane.length >= 1);
  const available = Math.max(0, Math.min(4 * roads.length, 180, 320 - plan.vehicles - lanes.length));
  for (const [index, road] of roads.entries()) {
    const count = Math.floor(available / roads.length) + Number(index < available % roads.length);
    const leg = road.length / SPEED + road.stops.length * STOP_TIME;
    for (let i = 0; i < count; i++) {
      const phase = (i + 0.24) * 2 * leg / count;
      actors.push({
        route: road, ground: land.heightAt,
        at(time) {
          const trip = caravanAt(road, time + phase);
          return { ...onRoute(road, trip.distance, trip.dir), ...trip };
        },
        move(time, put, lead = this.at(time)) {
          const pack = onRoute(road, lead.distance - 1.7 * lead.dir, lead.dir);
          const y = roadY(lead.x, lead.z), py = roadY(pack.x, pack.z);
          put(0, 'oxCart', lead.x, y ?? 0, lead.z, lead.angle, 1, CLOTH[i], y !== null);
          put(1, packAt(land, pack.x, pack.z), pack.x, py ?? 0, pack.z, pack.angle, 1, CLOTH[i], py !== null);
        },
      });
      caravans++;
    }
  }
  for (const lane of lanes) {
    if (vessels + caravans + plan.vehicles >= 320) break;
    const phase = (++vessels * 0.381966) % 1;
    actors.push({
      route: lane, ground: (x, z) => waterY(land, x, z),
      at(time) {
        const lap = mod(time * 1.85 + phase * 2 * lane.length, 2 * lane.length);
        const dir = lap < lane.length ? 1 : -1;
        return onRoute(lane, dir === 1 ? lap : 2 * lane.length - lap, dir);
      },
      move(time, put, p = this.at(time)) {
        const wet = sea(land, p.x, p.z) || river(land, p.x, p.z);
        put(0, 'cargoBoat', p.x, this.ground(p.x, p.z) + 0.016 * Math.sin(time * 1.6), p.z, p.angle, 1.55,
          CLOTH[Math.floor(phase * 6)], wet);
      },
    });
  }
  const animate = movingTraffic(group, models, { oxCart: caravans, packHorse: caravans, packCamel: caravans, cargoBoat: vessels }, actors);
  group.userData = { regions: plan.regions, caravans, merchantBoats: vessels, people: caravans * 2, vehicles: plan.vehicles + caravans + vessels };
  return { group, places: plan.places, update(camera, time, night, hour) {
    cull(camera.position); animate(camera.position, time, night, hour);
  } };
}
