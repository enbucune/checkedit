// main.js — import { DesertDetail } from './desertDetail.js'; sau createWonders: const desert = new DesertDetail(settlements); scene.add(desert.group); mỗi khung hình: desert.update(camera, time);
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge, instancedMaterial, swapBlend } from './models.js';
import { inField } from './settlements.js';

const CELL = 24, FADE = 76, TAU = Math.PI * 2;
const terrain = { heightAt, masksAt };
// Bán kính bao chân mẫu, dung sai mặt đất và sức chứa của từng lưới.
const kinds = {
  sand:  { radius: 1.1, error: .045, cap: 5200 },
  grass: { radius: .35, error: .09, cap: 3200 },
  cactus: { radius: .52, error: .10, cap: 420 },
  snag:  { radius: .8, error: .14, cap: 90 },
  rock:  { radius: 1.12, error: .15, cap: 90 },
  bones: { radius: .89, error: .045, cap: 80 },
  ruin:  { radius: 1.85, error: .09, cap: 80 },
  tent:  { radius: 1.65, error: .055, cap: 80 },
  camel: { radius: 1.02, error: .045, cap: 80 },
  trail: { radius: .83, error: .024, cap: 850 },
  pool:  { radius: 2.25, error: .7, cap: 80 },
  palm:  { radius: 1.08, error: .16, cap: 240 },
};

const paint = (g, color, at) => part(g, color, { tint: 1, ...at });
const stone = (x, y, z, w, h, d, color, ry = 0) =>
  paint(new THREE.BoxGeometry(w, h, d), color, { x, y, z, ry });
const oval = (x, y, z, w, h, d, color, detail = 0) =>
  paint(new THREE.IcosahedronGeometry(1, detail).scale(w, h, d), color, { x, y, z });
const drum = (x, y, z, top, base, h, sides, color) =>
  paint(new THREE.CylinderGeometry(top, base, h, sides), color, { x, y, z });

function stick(from, to, base, tip, color, sides = 5) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const delta = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(tip, base, delta.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
  const mid = a.lerp(b, .5);
  return paint(g, color, mid);
}

function faces(vertices, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  return paint(g, color);
}

// Mặt đón gió thoải, sống cát cong và thấp dần ở hai đầu.
function sandRidge() {
  const stoss = [], slip = [];
  const rows = [-1, -.76, -.34, .12, .58, .85, 1].map(x => {
    const width = 1 - x * x, bend = x * x * .22;
    return [[x, -.025, bend - .4 * width], [x, .14 * width - .014, bend + .12 * width],
      [x, -.025, bend + .34 * width]];
  });
  for (let i = 1; i < rows.length; i++) {
    const [a, b, c] = rows[i - 1], [d, e, f] = rows[i];
    stoss.push(a, b, d, b, e, d);
    slip.push(b, c, e, c, f, e);
  }
  return merge([faces(stoss, 0xd8b279), faces(slip, 0xc49a61)]);
}

function dryGrass() {
  const blades = [];
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a);
    const r = .06 + .045 * (i % 4), h = .16 + (i * 3 % 7) * .047;
    const root = [dx * r * .4, -.035, dz * r * .4];
    const knee = [dx * r, h * .6, dz * r], tip = [dx * (r + .11), h, dz * (r + .11)];
    const edge = [knee[0] - dz * .023, knee[1] - .022, knee[2] + dx * .023];
    blades.push(faces([root, edge, knee, knee, edge, tip], [0xab824b, 0xc1a364, 0xd3b876][i % 3]));
  }
  return merge(blades);
}

function cactus() {
  const green = 0x63855c, sun = 0x7e995f;
  const parts = [drum(0, .55, 0, .12, .15, 1.19, 9, green), oval(0, 1.13, 0, .12, .11, .12, sun)];
  for (const [x, z, y, top] of [[.32, .06, .51, 1.03], [-.25, .04, .38, .73], [.04, -.23, .72, .94]]) {
    const elbow = [x, y + .11, z];
    parts.push(stick([0, y, 0], elbow, .095, .077, green, 7),
      stick(elbow, [x, top, z], .078, .067, sun, 7), oval(x, top, z, .067, .07, .067, sun));
  }
  return merge(parts);
}

function deadTree() {
  const dark = 0x74604b, pale = 0xa18a67;
  const fork = [-.12, .68, .02], knot = [.09, 1.16, -.04];
  return merge([
    stick([0, -.12, 0], fork, .15, .095, dark), stick(fork, knot, .10, .067, dark),
    stick(knot, [-.03, 1.75, .13], .072, .017, pale),
    stick(fork, [-.47, .94, .1], .081, .045, dark), stick([-.47, .94, .1], [-.66, 1.34, .03], .049, .009, pale),
    stick([-.47, .94, .1], [-.54, 1.03, .41], .034, .008, pale),
    stick(knot, [.43, 1.27, -.21], .06, .039, dark), stick([.43, 1.27, -.21], [.54, 1.59, -.29], .04, .009, pale),
    stick([.43, 1.27, -.21], [.7, 1.36, -.16], .03, .007, pale),
    stick([0, .15, 0], [.3, -.05, .08], .08, .014, dark),
  ]);
}

function rockStack() {
  // Các tầng sa thạch cùng một đường viền, cổ đá bị gió khoét hẹp.
  const rings = [[-.18,.83], [.16,.74], [.31,.56], [.69,.39], [.81,.52], [.89,.92], [1.10,1], [1.24,.78], [1.29,0]];
  const colors = [0x98704f, 0xca936a, 0xa87654, 0xc59165, 0x946a50, 0xb8835b, 0xd3a177, 0xdab186];
  const rim = (i, y, r) => {
    const a = i / 8 * TAU, k = 1 + .09 * Math.sin(3 * a);
    return [.08 * y + Math.cos(a) * r * k, y + .034 * r * Math.cos(a), Math.sin(a) * r * k * .84];
  };
  return merge(colors.map((c, j) => {
    const verts = [];
    for (let i = 0; i < 8; i++) {
      const a = rim(i, ...rings[j]), b = rim(i + 1, ...rings[j]);
      const d = rim(i, ...rings[j + 1]), e = rim(i + 1, ...rings[j + 1]);
      verts.push(a, d, b, b, d, e);
    }
    return faces(verts, c);
  }));
}

function bones() {
  const ivory = 0xdacbaa, sun = 0xebe0c4;
  const parts = [stick([-.71, .13, 0], [-.06, .17, 0], .043, .048, ivory),
    oval(.36, .12, .03, .19, .135, .15, sun, 1), oval(.55, .075, .03, .18, .082, .091, ivory)];
  for (const side of [-1, 1]) {
    parts.push(oval(.41, .15, .03 + side * .13, .065, .048, .023, 0x65584b),
      stick([.30, .18, .03 + side * .10], [.23, .16, .03 + side * .26], .057, .038, ivory),
      stick([.23, .16, .03 + side * .26], [.18, .26, .03 + side * .39], .039, .007, sun));
    for (let i = 0; i < 4; i++) {
      const x = -.59 + i * .13, z = side * (.13 + .026 * Math.sin(i));
      parts.push(stick([x, .14, 0], [x - .04, .19, z], .024, .021, sun),
        stick([x - .04, .19, z], [x + .016, -.015, z * 1.34], .022, .011, ivory));
    }
  }
  return merge(parts);
}

function ruin() {
  const parts = [stone(-.92, .10, -.06, .84, .39, .82, 0xaa825e),
    drum(-.92, .37, -.06, .35, .42, .18, 8, 0xd4ad80),
    drum(-.92, .93, -.06, .27, .32, 1.04, 8, 0xc9a377),
    drum(-.91, 1.63, -.04, .25, .28, .33, 8, 0xd9b58a),
    stone(-.88, 1.85, -.06, .59, .14, .56, 0xba926b, .08),
    stone(.85, .025, .7, .60, .21, .35, 0xc3a079, -.38)];
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 4 - j; i++) {
      parts.push(stone(-.46 + i * .53 + j * .19, .085 + j * .25, -.2 + .024 * (i % 2),
        .52, j ? .25 : .38, .39, [0xb38c63, 0xd2ae7f, 0xc59c73][(i + j) % 3], .025 * (i - j)));
    }
  }
  return merge(parts);
}

function nomadTent() {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(stick([0, -.09, s * .74], [0, 1.0, s * .74], .034, .03, 0x795938));
    for (let i = 0; i < 6; i++) {
      const z = -.9 + i * .3, end = z + .3;
      const a = [0, .96, z], b = [0, .96, end], c = [s * .52, .61, z], d = [s * .52, .61, end];
      const e = [s * .83, .12, z], f = [s * .83, .12, end];
      parts.push(faces([a, b, c, b, d, c, c, d, e, d, f, e], [0xa5684e, 0xc7956d, 0x82584a][i % 3]));
    }
    for (const z of [-.82, .82]) {
      parts.push(stick([s * .80, .16, z], [s * 1.12, -.04, z * 1.12], .012, .012, 0x90714d));
    }
  }
  parts.push(faces([[0,.95,-.89],[-.83,.12,-.89],[.83,.12,-.89]], 0x8d624e),
    stone(0, .01, .73, .74, .05, .67, 0x985944));
  return merge(parts);
}

function tetheredCamel() {
  const coat = 0xbf935e, dark = 0x876643;
  const parts = [oval(-.09,.50,0,.37,.17,.16,coat,1), oval(-.18,.65,0,.17,.18,.14,coat),
    stick([.14,.49,0],[.31,.86,0],.096,.064,coat), oval(.38,.87,0,.14,.086,.068,coat,1),
    oval(.49,.85,0,.067,.046,.058,dark), stick([-.42,.54,0],[-.46,.24,.04],.021,.015,dark),
    stone(-.01,.63,0,.16,.09,.32,0xa3503f), stick([.87,-.08,.25],[.87,.32,.25],.037,.028,dark),
    stick([.47,.84,.04],[.67,.46,.13],.012,.012,0x806245), stick([.67,.46,.13],[.87,.28,.25],.012,.012,0x806245)];
  for (const x of [-.31,.12]) for (const z of [-.09,.09]) {
    parts.push(stick([x,.44,z],[x+.024,-.025,z],.046,.027,dark));
  }
  for (const z of [-.045,.045]) parts.push(oval(.31,.95,z,.027,.052,.023,coat));
  return merge(parts);
}

function trailSegment() {
  const parts = [];
  for (const s of [-1, 1]) {
    const z = s * .24;
    const tail = [-.77, .015, z], head = [.77, .015, z];
    const a = [-.49, .017, z + .036], b = [-.49, .017, z - .032];
    const c = [.56, .016, z + .029], d = [.56, .016, z - .024];
    parts.push(faces([tail, a, b, b, a, c, b, c, d, d, c, head], 0xb28a57),
      oval(s * .35, .014, s * .068, .067, .012, .038, 0xad8454));
  }
  return merge(parts);
}

function oasisPalm() {
  const crown = [.16, 1.86, .05];
  const parts = [stick([0,-.11,0],[-.045,.85,0],.112,.082,0x91704c,7),
    stick([-.045,.84,0],crown,.087,.069,0xaa8258,7)];
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a), long = i % 2 ? .70 : .89;
    const p = (r, y, w = 0) => [crown[0]+r*dx-w*dz,y,crown[2]+r*dz+w*dx];
    const mid = p(long*.48,2.12), tip = p(long,1.75+(i%3)*.05);
    const left = p(long*.51,2.035,.105), right = p(long*.51,2.035,-.105);
    parts.push(faces([crown,left,mid,mid,left,tip,crown,mid,right,mid,tip,right], i%2 ? 0x618749 : 0x799654));
  }
  return merge(parts);
}

function pool() {
  const fan = [];
  const edge = i => [2.25 * Math.cos(i * TAU / 24), 0, 2.25 * Math.sin(i * TAU / 24)];
  for (let i = 0; i < 24; i++) {
    fan.push([0, 0, 0], edge(i + 1), edge(i));
  }
  const g = faces(fan, 0x8ebca0), deep = new THREE.Color(0x398d8c);
  for (let i = 0; i < fan.length; i += 3) g.attributes.color.setXYZ(i, deep.r, deep.g, deep.b);
  return g;
}

const rim = Array.from({ length: 8 }, (_, i) => [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)]);

function touchesClearing(c, x, z, pad) {
  if (inField(c, x, z, pad)) return true;
  const dx = Math.abs(c.x - x), dz = Math.abs(c.z - z), r = c.r + pad;
  return c.noFarm ? dx <= r && dz <= r : dx * dx + dz * dz <= r * r;
}

function dryHeight(x, z, land) {
  const m = land.masksAt(x, z);
  if (m.desert <= .5 || m.flat >= .25 || m.river >= .15 || m.road >= .2) return null;
  const h = land.heightAt(x, z);
  return h > .4 ? h : null;
}

// Lấy mặt phẳng tiếp đất và kiểm tra cả mép mẫu, kể cả mép bên kia đường.
function surface(x, z, r, clearings, land, error) {
  if (clearings.some(c => touchesClearing(c, x, z, r))) return null;
  const y = dryHeight(x, z, land);
  if (y === null) return null;
  const heights = [];
  for (const [dx, dz] of rim) {
    const h = dryHeight(x + dx * r, z + dz * r, land);
    if (h === null) return null;
    heights.push(h);
  }
  const gx = (heights[0] - heights[4]) / (2 * r), gz = (heights[2] - heights[6]) / (2 * r);
  if (Math.hypot(gx, gz) > .32) return null;
  for (let i = 0; i < rim.length; i++) {
    const predicted = y + r * (gx * rim[i][0] + gz * rim[i][1]);
    if (Math.abs(heights[i] - predicted) > error) return null;
  }
  return { y, gx, gz, lowRim: Math.min(...heights) };
}

export function planDesertCell(cx, cz, clearings, land = terrain) {
  const rnd = mulberry(Math.imul(cx, 92837111) ^ Math.imul(cz, 689287499) ^ 0x4d97ac21);
  const between = (a, b) => a + (b - a) * rnd();
  const mx = (cx + .5) * CELL, mz = (cz + .5) * CELL;
  const nearby = clearings.filter(c => touchesClearing(c, mx, mz, CELL * .71 + 6));
  const items = [], occupied = [];
  function put(type, x, z, yaw, sx, sy = sx, sz = sx) {
    const { radius, error } = kinds[type];
    const ground = surface(x, z, radius * Math.max(sx, sz), nearby, land, error);
    if (!ground) return false;
    let { y, gx, gz } = ground;
    if (type === 'pool') {
      // Lấy mực nước dưới mép thấp nhất để chính địa hình cắt thành đường bờ.
      if (ground.lowRim - y < .045) return false;
      y += Math.min(.19, (ground.lowRim - y) * .68);
      gx = gz = 0;
    }
    items.push({ type, x, y, z, gx, gz, yaw, sx, sy, sz, tint: between(.84, 1.13) });
    return true;
  }
  const space = (x, z, r) => occupied.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r);
  const reserve = (x, z, r) => occupied.push({ x, z, r });
  // RC: ba lượt điểm nhấn mỗi ô (trước chỉ một) để sa mạc bớt trống; ốc đảo chỉ ở lượt đầu
  for (let f = 0; f < 3; f++) {
  const x = mx + between(-9, 9), z = mz + between(-9, 9);
  const yaw = between(0, TAU), focal = f ? .065 + rnd() * .655 : rnd(), size = between(.83, 1.29);
  if (focal < .065) {
    // Tìm đáy trũng trong ô đã chọn, rồi đặt từng cây cọ trên bờ riêng.
    for (let j = 0; j < 25; j++) {
      const px = mx + (j % 5 - 2) * 2.8, pz = mz + (Math.floor(j / 5) - 2) * 2.8;
      if (!put('pool', px, pz, yaw, size)) continue;
      const count = 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < count; i++) {
        const a = yaw + i * TAU / count + between(-.38, .38);
        const dist = between(2.35, 2.75) * size;
        put('palm', px + Math.cos(a) * dist, pz + Math.sin(a) * dist, a, between(.80, 1.28));
      }
      if (items.at(-1).type === 'pool') {
        items.pop();
        continue;
      }
      reserve(px, pz, 3.9 * size);
      break;
    }
  } else if (focal < .12) {
    if (put('tent', x, z, yaw, size)) {
      reserve(x, z, 1.7 * size);
      if (rnd() < .8) {
        const px = x + Math.cos(yaw) * 2.7 * size, pz = z - Math.sin(yaw) * 2.7 * size;
        if (put('camel', px, pz, yaw + 2.7, size)) reserve(px, pz, 1.05 * size);
      }
    }
  } else if (focal < .59) {
    const type = focal < .19 ? 'ruin' : focal < .33 ? 'rock' : focal < .47 ? 'snag' : 'bones';
    if (put(type, x, z, yaw, size)) reserve(x, z, kinds[type].radius * size);
  } else if (focal < .72) {
    const bend = between(-.03, .03), length = 7 + Math.floor(rnd() * 6);
    const step = size * 1.53, side = between(-1, 1);
    for (let i = 0; i < length; i++) {
      const d = (i - (length - 1) / 2) * step, offset = side + bend * d * d;
      const px = mx + d * Math.cos(yaw) + offset * Math.sin(yaw);
      const pz = mz - d * Math.sin(yaw) + offset * Math.cos(yaw);
      if (put('trail', px, pz, yaw - Math.atan(2 * bend * d), size)) reserve(px, pz, size * .56);
    }
  }
  }

  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const px = cx * CELL + (i + between(.21, .79)) * 4;
    const pz = cz * CELL + (j + between(.21, .79)) * 4;
    if (!space(px, pz, 1.6)) continue;
    const roll = rnd(), s = between(.65, 1.26), a = between(0, TAU);
    if (roll < .45) {
      put('grass', px, pz, a, s);
      if (rnd() < .47) put('grass', px + .36 * Math.cos(a), pz + .36 * Math.sin(a), -a, .71 * s);
    } else if (roll < .49) {
      put('cactus', px, pz, a, s * 1.22);
      for (let n = 0; n < 2; n++) {
        const b = a + 2.7 * n;
        put('cactus', px + Math.cos(b) * .62, pz + Math.sin(b) * .62, b, s * between(.32, .65));
      }
    } else if (roll < .90) {
      const wind = .58 + .16 * Math.sin(px * .036) + .15 * Math.sin(pz * .042) + between(-.12, .12);
      if (roll < .54) {
        if (space(px, pz, 2.5 * s)) put('sand', px, pz, wind, 1.48 * s, 2.65 * s, 2.18 * s);
      } else {
        const n = 3 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) {
          const d = (k - n / 2) * .27 * s;
          put('sand', px + Math.sin(wind) * d, pz + Math.cos(wind) * d, wind + k * .018,
            s * between(.79, 1.13), .40 * s, .48 * s);
        }
      }
    }
  }
  return items;
}

const modelBuilders = { sand: sandRidge, grass: dryGrass, cactus, snag: deadTree, rock: rockStack,
  bones, ruin, tent: nomadTent, camel: tetheredCamel, trail: trailSegment, pool, palm: oasisPalm };

export class DesertDetail {
  constructor(settlements, blend = {}) {
    this.clearings = settlements.clearings;
    this.group = new THREE.Group();
    this.group.name = 'DesertDetail';
    this.meshes = {};
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
    const material = instancedMaterial({ fadeStart: 52, fadeEnd: FADE, roofLines: false });
    const built = swapBlend(Object.fromEntries(Object.entries(modelBuilders).map(([k, f]) => [k, f()])), blend, { snag: 'pDeadTree', bones: 'pSkull' });
    for (const type of Object.keys(modelBuilders)) {
      const mesh = new THREE.InstancedMesh(built[type], material, kinds[type].cap);
      mesh.name = type;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, this.color);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      this.meshes[type] = mesh;
      this.group.add(mesh);
    }
    this.cache = new Map();
    this.queue = [];
    this.next = 0;
  }

  select(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.queue = [];
    this.next = 0;
    const keep = new Set();
    const reach = Math.ceil(FADE / CELL);
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
      // Khoảng cách ngắn nhất giữa hai ô, kể cả khi camera ở sát rìa.
      if (Math.hypot(Math.max(0, Math.abs(dx) - 1), Math.max(0, Math.abs(dz) - 1)) * CELL >= FADE) continue;
      const x = cx + dx, z = cz + dz, key = x + ',' + z;
      this.queue.push({ x, z, key, distance: dx * dx + dz * dz });
      keep.add(key);
    }
    this.queue.sort((a, b) => a.distance - b.distance);
    for (const k of this.cache.keys()) if (!keep.has(k)) this.cache.delete(k);
    for (const mesh of this.group.children) {
      mesh.count = 0;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceColor.clearUpdateRanges();
    }
  }

  append(items) {
    const mx = (this.cx + .5) * CELL, mz = (this.cz + .5) * CELL;
    for (const p of items) {
      // Bỏ phần ô ngoài tầm nhìn ở mọi vị trí camera trong ô hiện tại.
      const dx = Math.max(0, Math.abs(p.x - mx) - CELL / 2);
      const dz = Math.max(0, Math.abs(p.z - mz) - CELL / 2);
      if (dx * dx + dz * dz >= FADE * FADE) continue;
      const mesh = this.meshes[p.type];
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      // Hai trục ngang bám dốc, thân cây và cột đá vẫn thẳng đứng.
      this.matrix.set(c * p.sx, 0, s * p.sz, p.x,
        (p.gx * c - p.gz * s) * p.sx, p.sy, (p.gx * s + p.gz * c) * p.sz, p.y,
        -s * p.sx, 0, c * p.sz, p.z, 0, 0, 0, 1);
      mesh.setMatrixAt(mesh.count, this.matrix);
      mesh.setColorAt(mesh.count++, this.color.setRGB(p.tint, .32 + .68 * p.tint, .55 + .45 * p.tint));
    }
  }

  update(camera, time) {
    const { x, y, z } = camera.position;
    this.group.visible = y - Math.max(heightAt(x, z), 0) < FADE;
    if (!this.group.visible) return;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (cx !== this.cx || cz !== this.cz) this.select(cx, cz);
    if (this.next === this.queue.length) return;
    const meshes = this.group.children, starts = meshes.map(m => m.count);
    const start = performance.now();
    let built = 0;
    while (this.next < this.queue.length) {
      const cell = this.queue[this.next];
      if (!this.cache.has(cell.key)) {
        if (built && (built >= 4 || performance.now() - start >= 2)) break;
        this.cache.set(cell.key, planDesertCell(cell.x, cell.z, this.clearings));
        built++;
      }
      this.append(this.cache.get(cell.key));
      this.next++;
    }
    meshes.forEach((mesh, i) => {
      mesh.visible = mesh.count > 0;
      const n = mesh.count - starts[i];
      if (!n) return;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.addUpdateRange(starts[i] * attr.itemSize, n * attr.itemSize);
        attr.needsUpdate = true;
      }
    });
  }
}
