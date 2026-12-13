// Ven sông khi bay thấp: bến giặt, guồng nước, thuyền nan buộc bờ, lờ tre, lửa trại, đá kê lối qua sông, lá súng,
// đá cuội bờ sông, đèn hoa đăng thả trôi gần thành phố (sáng về đêm).
// main.js: const riverside = new Riverside(settlements, riverModels); scene.add(riverside.group); trong vòng lặp riverside.update(camera).
import * as THREE from 'three';
import { heightAt, masksAt, mulberry } from './world.js';
import { part, merge } from './models.js';
import { inField } from './settlements.js';
import { CellScatter, relief, RING8, TAU } from './scatter.js';

const CELL = 16;
export const WET = 0.46; // từ ngưỡng này mặt nạ sông được vẽ thành nước

function models() {
  const flat = (r, c, o = {}) => part(new THREE.CylinderGeometry(r, r * 1.1, 0.08, 7), c, { tint: 1, ...o });
  // lá súng: đĩa xanh khuyết một góc, vài lá có hoa
  const pad = (r, x, z, a) => part(new THREE.CircleGeometry(r, 9, 0.4, TAU - 0.4).rotateX(-Math.PI / 2), 0x4a8a3a, { x, z, y: 0.02, ry: a });
  const lily = merge([pad(0.22, 0, 0, 0), pad(0.16, 0.35, 0.1, 2), pad(0.13, -0.2, 0.3, 4), part(new THREE.OctahedronGeometry(0.07, 0).scale(1, 0.7, 1), 0xffffff, { x: 0.05, y: 0.06, z: 0.02, tint: 1 })]);
  const cobble = merge([0, 1, 2, 3].map((i) => part(new THREE.DodecahedronGeometry(0.1 + (i % 2) * 0.06, 0).scale(1, 0.55, 0.85), 0x8e887c, { x: Math.cos(i * 1.9) * 0.22, z: Math.sin(i * 1.9) * 0.22, y: 0.03, tint: 1 })));
  const step = flat(0.28, 0x9a948a, { y: 0.03 });
  const dock = merge([part(new THREE.BoxGeometry(1, 0.06, 1.4), 0x7a5232, { y: 0.02, z: 1.6 }), part(new THREE.BoxGeometry(1.2, 0.12, 0.8), 0x9a948a, { y: 0.03, z: 0.5 })]);
  const wheel = merge([part(new THREE.BoxGeometry(0.06, 1.1, 0.06), 0x4a3020, { y: 0.45, z: 0.35 }), part(new THREE.BoxGeometry(0.06, 1.1, 0.06), 0x4a3020, { y: 0.45, z: 0.85 })]);
  const sampan = merge([part(new THREE.SphereGeometry(0.5, 8, 4, 0, TAU, Math.PI / 2, Math.PI / 2).scale(2.2, 0.5, 0.9), 0x5a4030, { y: 0.2 })]);
  const trap = merge([part(new THREE.ConeGeometry(0.18, 0.7, 8).rotateZ(Math.PI / 2.4), 0xb8a060, { y: 0.05 })]);
  const camp = merge([part(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 9), 0x8a8478, { y: 0.04 })]);
  const lamp = merge([part(new THREE.ConeGeometry(0.14, 0.12, 8), 0xf6b0c8, { y: 0.06, tint: 1 }), part(new THREE.SphereGeometry(0.03, 6, 4), 0xffc860, { y: 0.15, glow: 1 })]);
  // bánh guồng và ngọn lửa tách riêng để chuyển động (gốc ở tâm trục / đáy lửa)
  const rim = merge([part(new THREE.TorusGeometry(0.9, 0.05, 4, 16), 0xb8a060)]);
  const flame = merge([part(new THREE.ConeGeometry(0.12, 0.4, 6), 0xff9a30, { y: 0.2, glow: 1 })]);
  // guồng có việc: nước gáo đổ vào máng, chảy vào bờ xuống ruộng mạ; bọt nơi gáo quẫy
  const spill = merge([part(new THREE.BoxGeometry(0.12, 0.16, 0.03), 0xbfe8ff, { y: -0.08, z: -0.1 })]);
  const flow = merge([part(new THREE.BoxGeometry(0.17, 0.02, 3.1), 0x7cc8f0, { y: 1.35, z: -1.1 })]);
  const foam = merge([part(new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), 0xffffff, { y: 0.01 })]);
  const paddy = merge([part(new THREE.BoxGeometry(1.8, 0.04, 1.8), 0x6aa8c0, { y: 0.05 }), part(new THREE.BoxGeometry(2, 0.14, 0.14), 0x7a6040, { y: 0.06, z: 0.95 })]);
  return { lily, cobble, step, dock, wheel, rim, spill, flow, foam, paddy, sampan, trap, camp, flame, lamp };
}

const CAPS = { spill: 24, flow: 24, foam: 24, paddy: 24, rim: 24, flame: 30, lily: 700, cobble: 900, step: 260, dock: 40, wheel: 24, sampan: 50, trap: 120, camp: 30, lamp: 400 };
const PETAL = [0xffffff, 0xffc0d8, 0xfff0a0];
const STONE = [0xffffff, 0xe6e0d8, 0xd4ccc0, 0xf2eee6];

// hướng từ bờ ra lòng sông (theo chiều mặt nạ sông tăng), null nếu không rõ
export function towardWater(x, z, land = { masksAt }) {
  let ax = 0, az = 0;
  for (const [dx, dz] of RING8) {
    const w = land.masksAt(x + dx * 3, z + dz * 3).river;
    ax += dx * w;
    az += dz * w;
  }
  return Math.hypot(ax, az) > 0.08 ? Math.atan2(ax, az) : null;
}

export function planRiverCell(cx, cz, ctx = {}, land = { heightAt, masksAt }) {
  const { clearings = [], towns = [] } = ctx;
  const rnd = mulberry(Math.imul(cx, 668265263) ^ Math.imul(cz, 374761393) ^ 0x2b7e15);
  const items = [];
  const mx = (cx + 0.5) * CELL, mz = (cz + 0.5) * CELL;
  // ô không có sông thì bỏ qua sớm (dò tâm và bốn góc)
  const probe = [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
  if (probe.every(([a, b]) => land.masksAt(mx + a * CELL, mz + b * CELL).river < 0.04)) return items;
  const blocked = (x, z, r) => clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r || inField(c, x, z, r));
  const nearTown = (x, z) => towns.some((s) => Math.hypot(s.wx - x, s.wz - z) < s.radius * 2.2 + 20);
  const put = (type, x, z, extra = {}) => {
    const h = land.heightAt(x, z);
    if (h < 0.35) return false;
    items.push({ type, x, y: h, z, yaw: rnd() * TAU, s: 0.8 + rnd() * 0.4, tint: 0.9 + rnd() * 0.2, ...extra });
    return true;
  };
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = cx * CELL + (i + rnd()) * 2, z = cz * CELL + (j + rnd()) * 2;
      const m = land.masksAt(x, z), w = m.river;
      if (w < 0.03 || m.road > 0.3) continue;
      const roll = rnd();
      if (w > 0.62) {
        if (roll < 0.06 && m.desert < 0.3 && m.cold < 0.5) put('lily', x, z, { y: land.heightAt(x, z) + 0.005, color: PETAL[Math.floor(rnd() * 3)] });
        else if (roll < 0.12 && nearTown(x, z)) put('lamp', x, z, { y: land.heightAt(x, z) + 0.005, color: PETAL[Math.floor(rnd() * 3)], s: 1.5 + rnd() * 0.6 });
      } else if (w > WET) {
        if (roll < 0.08) put('trap', x, z, { y: land.heightAt(x, z) - 0.05 });
        else if (roll < 0.16) put('cobble', x, z, { color: STONE[Math.floor(rnd() * 4)] });
      } else if (w > 0.12) {
        if (roll < 0.22 && !blocked(x, z, 0.3)) put('cobble', x, z, { color: STONE[Math.floor(rnd() * 4)], s: 0.7 + rnd() * 0.7 });
      }
    }
  // đá kê lối qua sông: một hàng đá cắt ngang dòng, chỉ ở đoạn hẹp, xa làng
  const focal = rnd();
  const fx = mx + (rnd() - 0.5) * 10, fz = mz + (rnd() - 0.5) * 10;
  const fw = land.masksAt(fx, fz).river;
  if (focal < 0.12 && fw > 0.75) {
    const a = towardWater(fx + 4, fz, land) ?? rnd() * TAU; // ngang dòng
    const dx = Math.sin(a), dz = Math.cos(a);
    for (let k = -7; k <= 7; k++) {
      const x = fx + dx * k * 0.75 + (rnd() - 0.5) * 0.15, z = fz + dz * k * 0.75 + (rnd() - 0.5) * 0.15;
      const w = land.masksAt(x, z).river;
      if (w > 0.25) put('step', x, z, { color: STONE[Math.floor(rnd() * 4)], s: 0.85 + rnd() * 0.35 });
    }
    return items;
  }
  // điểm nhấn trên bờ: tìm chỗ mép bờ (mặt nạ 0.15–0.35), bằng phẳng, quay về phía nước
  for (let t = 0; t < 6; t++) {
    const x = mx + (rnd() - 0.5) * CELL, z = mz + (rnd() - 0.5) * CELL;
    const w = land.masksAt(x, z).river;
    if (w < 0.15 || w > 0.35 || blocked(x, z, 2)) continue;
    const yaw = towardWater(x, z, land);
    if (yaw == null || relief(x, z, 1.2, land).d > 0.5) continue;
    const town = nearTown(x, z);
    if (focal < (town ? 0.45 : 0.2)) put('dock', x, z, { yaw, s: 1 });
    else if (focal < 0.55) {
      // guồng đứng ở mép nước, mặt bánh xe song song dòng chảy, gáo dưới nhúng xuống sông
      const wx = x + Math.sin(yaw) * 1.4, wz = z + Math.cos(yaw) * 1.4;
      const s = 1 + rnd() * 0.25, y = land.heightAt(wx, wz) - 0.3;
      if (put('wheel', wx, wz, { yaw, s, y })) {
        const base = items.at(-1);
        for (const type of ['rim', 'spill', 'flow', 'foam']) items.push({ ...base, type });
        // ruộng mạ nhận nước ở cuối máng (3,6 đơn vị vào trong bờ theo hệ của guồng)
        const px = wx - Math.sin(yaw) * 3.6 * s, pz = wz - Math.cos(yaw) * 3.6 * s;
        const ph = land.heightAt(px, pz);
        if (ph - y < 1.1 && land.masksAt(px, pz).river < 0.1 && land.masksAt(px, pz).road < 0.2 && !blocked(px, pz, 1.3))
          items.push({ type: 'paddy', x: px, y: ph - 0.04, z: pz, yaw, s, tint: 1 });
      }
    }
    else if (focal < 0.75) {
      // thuyền nan đậu ngay mép nước, dọc theo dòng
      const bx = x + Math.sin(yaw) * 1.6, bz = z + Math.cos(yaw) * 1.6;
      put('sampan', bx, bz, { yaw: yaw + Math.PI / 2, s: 0.9 + rnd() * 0.2, y: land.heightAt(bx, bz) - 0.12 });
    } else if (focal < 0.85) {
      const bx = x - Math.sin(yaw) * 2.5, bz = z - Math.cos(yaw) * 2.5;
      if (land.masksAt(bx, bz).river < 0.12 && !blocked(bx, bz, 1.2) && put('camp', bx, bz, { s: 1 })) items.push({ ...items.at(-1), type: 'flame' });
    }
    break;
  }
  return items;
}

export class Riverside extends CellScatter {
  constructor(settlements, blend = {}) {
    super({ name: 'Riverside', geos: models(), blend, swap: { spill: 'rSpill', flow: 'rFlow', foam: 'rFoam', paddy: 'rPaddy', rim: 'rWheelRim', flame: 'rFlame', dock: 'rDock', wheel: 'rWheel', sampan: 'rSampan', trap: 'rTrap', camp: 'rCamp', lamp: 'rLamp' }, caps: CAPS, cell: CELL, range: 84, fade: 58,
      anim: { rim: { pivot: [0, 0.95, 0.6], spin: -0.9 }, spill: { pivot: [0, 1.85, 0.6], pulse: 0.35 }, foam: { pivot: [0, 0.3, 0.6], spinY: 0.6 }, flame: { pulse: 0.18 } } });
    this.ctx = { clearings: settlements.clearings, towns: settlements.sites };
  }

  plan(cx, cz) {
    return planRiverCell(cx, cz, this.ctx);
  }
}
