import * as THREE from 'three';
import { mulberry } from './world.js';

// Bán kính nền nhà, bậc thềm hoặc phần mái thấp, theo đơn vị của mẫu.
const footprint = {
  world_tree: 2.5, treehouse: 1.48, elf_arch: 1.34, crystal_lamp: .16,
  hide_hut: 1.27, war_hall: 2.37, spike: .17, totem: .29, bonfire: .68, drum: .37,
  stone_gate: 3.2, stone_house: 1.06, forge: 1.19, minecart: .53,
  shell_dome: 1.51, mushroom_house: 1.27, menhir: .79, giant_fire: .68,
  snake_pillar: .43, sand_dome: 1.12, palm_pool: 2.7,
};

export function villageObstacles(group) {
  const obstacles = [];
  const m = new THREE.Matrix4();
  for (const mesh of group.children) {
    const radius = footprint[mesh.name];
    if (!radius) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      obstacles.push({ x: m.elements[12], z: m.elements[14], r: radius * m.getMaxScaleOnAxis() });
    }
  }
  return obstacles;
}

// Khoảng cách ngắn nhất từ một công trình tới đường tròn là |d - r|.
// Chọn lộ trình một lần lúc dựng làng để không dò va chạm lại mỗi khung hình.
export function fitVillagePaths(group, residents, seed) {
  const obstacles = villageObstacles(group);
  const rnd = mulberry(seed);
  for (const actor of residents) {
    if (actor.sit !== undefined) continue;
    const v = actor.v;
    const body = actor.s * (actor.type === 'warg' ? .57 : actor.type === 'giant' ? .24 : .19);
    const open = (x, z, r) => Math.hypot(x - v.x, z - v.z) + r + body <= v.r &&
      obstacles.every(o => Math.abs(Math.hypot(x - o.x, z - o.z) - r) >= o.r + body);
    if (open(actor.x, actor.z, actor.r)) continue;
    for (let i = 0; i < 192; i++) {
      const angle = rnd() * Math.PI * 2;
      const r = actor.swim ? 9.45 + rnd() * 1.09 : actor.type === 'giant' ? 3.33 + rnd() * .77 : actor.r * (1 - .76 * i / 192);
      const d = actor.swim || actor.type === 'giant' ? 0 : Math.sqrt(rnd()) * (v.r - r - body);
      const x = v.x + d * Math.cos(angle), z = v.z + d * Math.sin(angle);
      if (!open(x, z, r)) continue;
      Object.assign(actor, { x, z, r });
      break;
    }
  }
}
