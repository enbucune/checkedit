// Các tiện ích hình học, bảng màu và hằng số dùng chung cho mọi khu kinh đô Orc 石州.
// Quy ước API mỗi file khu trong src/orc/:
//   export function models() -> { [type]: BufferGeometry đã merge }
//   export function place(ctx) -> tùy chọn trả về { update(t, dt, camera) }
// ctx gồm:
//   cx, cz, realm, H, dry, free, ok, spot, foot, put, reserve, face, rnd,
//   riverMid, riverX, roads, routes, smokes, steams, zones, extras
import * as THREE from 'three';
import { part } from '../models.js';
import { ORC_RIVER } from '../atlas.js';
import { UNITS_PER_M, RACE_SCALE } from '../worldScale.js';
import { ORC_COMPACT as ORC_COMPACT_SHARED } from './constants.js';

// Hệ số tỉ lệ chung kinh đô Orc theo anh chốt (20/12/2026):
// - Người = 1/3 cây (~0.9), orc tối đa bằng cây (~2.7).
// - ORC_SCALE = UNITS_PER_M * RACE_SCALE.orc = 0.5 * 1.5 = 0.75 (orc 2.1m ≈ 1.58 đơn vị ≈ 0.59 cây).
export const ORC_SCALE = UNITS_PER_M * RACE_SCALE.orc;
// K = 1: KHÔNG giãn bố cục nữa (vật và bố cục dùng chung hệ số ORC_SCALE).
export const ORC_LAYOUT = ORC_SCALE;
export const ORC_K = 1;
// Hệ số bố cục từ nguồn chung src/orc/constants.js (vòng 31 = 1.0, không nén chen chúc nữa).
export const ORC_COMPACT = ORC_COMPACT_SHARED;

export const TAU = Math.PI * 2;
export const VIEW_DIST = 1500;
export const ANIM_DIST = 600;

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
export const ball = (r, sx = 1, sy = 1, sz = 1, d = 1) => new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz);
export const hipRoof = (w, h, d) => cyl(0.28, 0.72, h, 4).rotateY(Math.PI / 4).scale(w, 1, d);
export const yawOf = (dx, dz) => Math.atan2(dx, dz);

export const C = {
  timber: 0x4a3424,
  darkTimber: 0x35251a,
  hide: 0x9a6a44,
  hideDark: 0x7a5236,
  red: 0xa8281c,
  bone: 0xe8dcc0,
  rock: 0x4f4a45,
  stone: 0x7b736a,
  sand: 0xcfb487,
  fire: 0xff7a1a,
  water: 0x76d3cc,
  thatch: 0xc79a55,
};

// Ngà cong: n đoạn trụ, mọc thẳng rồi uốn dần về hướng phi (0 = +z, π/2 = +x)
export function tusk(x, y, z, len, r, phi, bend = 1.9, color = C.bone) {
  const n = 6;
  const l = len / n;
  const out = [];
  let px = x, py = y, pz = z;
  for (let i = 0; i < n; i++) {
    const th = (bend * (i + 0.5)) / n;
    const dx = Math.sin(th) * Math.sin(phi), dy = Math.cos(th), dz = Math.sin(th) * Math.cos(phi);
    const rr = r * (1 - (0.8 * i) / n);
    out.push(part(cyl(rr * 0.8, rr, l * 1.08, 6), color, {
      x: px + (dx * l) / 2,
      y: py + (dy * l) / 2,
      z: pz + (dz * l) / 2,
      rx: th,
      ry: phi,
    }));
    px += dx * l; py += dy * l; pz += dz * l;
  }
  return out;
}

// Trả về tọa độ x tâm nhánh sông Orc tại độ sâu z theo đường polyline ORC_RIVER
export function orcRiverX(z) {
  if (z <= ORC_RIVER[0][1]) return ORC_RIVER[0][0];
  for (let q = 1; q < ORC_RIVER.length; q++) {
    const [ax, az] = ORC_RIVER[q - 1];
    const [bx, bz] = ORC_RIVER[q];
    if (z <= bz) {
      const t = (z - az) / (bz - az || 1);
      return ax + (bx - ax) * t;
    }
  }
  return ORC_RIVER.at(-1)[0];
}

// Nội suy điểm và góc yaw theo độ dài cung trên đường polyline [[x, z], ...]
export function alongPath(pts, t) {
  if (!pts.length) return [0, 0, 0];
  if (pts.length === 1) return [pts[0][0], pts[0][1], 0];
  const segs = [];
  let total = 0;
  for (let q = 1; q < pts.length; q++) {
    const l = Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]);
    segs.push(l);
    total += l;
  }
  if (total <= 0) return [pts[0][0], pts[0][1], 0];
  let d = (((t % 1) + 1) % 1) * total;
  for (let q = 0; q < segs.length; q++) {
    if (d <= segs[q]) {
      const k = d / (segs[q] || 1);
      const [ax, az] = pts[q], [bx, bz] = pts[q + 1];
      return [ax + (bx - ax) * k, az + (bz - az) * k, yawOf(bx - ax, bz - az)];
    }
    d -= segs[q];
  }
  const e = pts.at(-1);
  return [e[0], e[1], 0];
}
