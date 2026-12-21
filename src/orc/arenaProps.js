// Đồ KayKit Dungeon Remastered (CC0) bày quanh đấu trường. Toạ độ riêng của đấu trường (mét, +Z về Lô vua):
// y = 0 là đất ngoài, y = -1 là mặt cát. Mỗi dòng: [mẫu, x, z, xoay (độ), tỉ lệ, y].
import * as THREE from 'three';
import { ARENA_OUTER, ARENA_PIT_Y, ARENA_WALL } from './arena.js';

const DEG = Math.PI / 180;
const onEllipse = (e, deg, out) => {
  const a = deg * DEG, x = Math.sin(a) * e.rx, z = Math.cos(a) * e.rz;
  const l = Math.hypot(x / e.rx ** 2, z / e.rz ** 2);
  return [x + (x / e.rx ** 2 / l) * out, z + (z / e.rz ** 2 / l) * out];
};
// Chân tường ngoài / chân tường sân: quay lưng vào tường
const wall = (type, deg, out, turn, s) => [type, ...onEllipse(ARENA_OUTER, deg, out), deg + turn, s, 0];
const pit = (type, deg, gap, turn, s) => [type, ...onEllipse(ARENA_WALL, deg, -gap), deg + 180 + turn, s, ARENA_PIT_Y];

export const ARENA_PROPS = [
  // Bàn cá cược trước cổng (phía tây)
  ['table', 17.5, -39.5, 12, 0.62, 0],
  ['stool', 16.6, -41.1, 30, 0.8, 0],
  ['stool', 18.6, -40.9, -20, 0.8, 0],
  ['chest', 20.6, -38.7, 205, 0.7, 0],
  ['coins', 21.7, -39.6, 40, 0.7, 0],
  ['trunk', 14.6, -38.6, 170, 0.8, 0],
  // Kho rượu, hàng tiếp tế trước cổng (phía đông)
  ['keg', -16.8, -38.8, 190, 0.7, 0],
  ['barrels', -19.2, -38.2, 172, 0.72, 0],
  ['barrel', -20.9, -39.0, 40, 0.66, 0],
  ['crates', -23.2, -37.2, 200, 0.72, 0],
  ['stool', -16.2, -40.6, 15, 0.8, 0],
  // Hàng hoá tựa chân tường ngoài
  wall('crates', 128, 3.5, 8, 0.7), wall('barrel', 124, 3.3, 0, 0.66), wall('boxes', 112, 4.2, -10, 0.62),
  wall('barrels', -112, 3.5, 0, 0.7), wall('box', -116, 3.5, 25, 0.7), wall('crates', -128, 3.5, -8, 0.7),
  wall('boxes', 68, 3.7, 12, 0.6), wall('barrels', -68, 3.5, 0, 0.7), wall('trunk', -72, 3.3, 14, 0.8),
  // Dọc chân tường sân: thùng nước, khiên gãy, bàn gãy
  pit('barrel', 50, 1.3, 0, 0.55), pit('broken', 54, 1.1, 0, 0.62), pit('box', -50, 1.3, 18, 0.62),
  pit('barrel', -54, 1.2, 0, 0.55), pit('smashed', 136, 1.7, 30, 0.62), pit('barrel', 140, 1.2, 0, 0.55),
  pit('broken', -136, 1.1, 0, 0.62), pit('barrel', -141, 1.2, 70, 0.55), pit('trunk', -145, 1.2, -12, 0.75),
];

export const propMatrix = ([, x, z, deg, s, y], target = new THREE.Matrix4()) => target.compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg * DEG), new THREE.Vector3(s, s, s));

/** Gom theo mẫu thành InstancedMesh, gắn cùng ma trận với đấu trường. */
export function createArenaProps(models, material, arenaMatrix) {
  const group = new THREE.Group(), white = new THREE.Color(1, 1, 1);
  group.name = 'arenaProps';
  for (const type of new Set(ARENA_PROPS.map((p) => p[0]))) {
    if (!models[type]) continue;
    const list = ARENA_PROPS.filter((p) => p[0] === type);
    const mesh = new THREE.InstancedMesh(models[type], material, list.length);
    list.forEach((p, i) => { mesh.setMatrixAt(i, propMatrix(p).premultiply(arenaMatrix)); mesh.setColorAt(i, white); });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
