// Dựng các đô thị và kinh đô theo quy hoạch vùng từ atlas.js.
import * as T from 'three';
import { part, merge } from './models.js';
import { buildingSet } from './races.js';
import { world, heightAt, masksAt, srcToWorld, mulberry } from './world.js';
import { layout, distance } from './atlas.js';

export function urbanModels() {
  const {
    world_tree,
    treehouse,
    elf_arch,
    hide_hut,
    war_hall,
    totem,
    forge,
    sand_dome,
    stone_house,
    crystal_lamp,
  } = buildingSet();
  const box = (w, h, d, c, x, y, z, tint = 0) => part(new T.BoxGeometry(w, h, d), c, { x, y, z, tint });
  const stone = 0xe3d5b4;
  const gold = 0xe9b553;
  const roof = 0xffffff;
  const castle = [
    box(5, 2.7, 3, stone, 0, 1.35, 0),
    box(5.3, 0.24, 3.3, gold, 0, 2.7, 0),
    box(1, 1.9, 0.1, 0x563b31, 0, 0.95, 1.51),
  ];
  for (const x of [-2.35, 0, 2.35]) {
    for (const z of [-1.4, 1.4]) {
      const h = x ? 3.8 : 5.2;
      if (!x && z > 0) continue;
      castle.push(
        part(new T.CylinderGeometry(0.72, 0.83, h, 8), stone, { x, y: h / 2, z }),
        part(new T.ConeGeometry(0.92, 2, 8), roof, { x, y: h + 1, z, tint: 1 }),
        part(new T.SphereGeometry(0.13, 6, 4), gold, { x, y: h + 2, z }),
      );
    }
  }
  for (let i = -3; i <= 3; i++) castle.push(box(0.21, 0.61, 0.1, 0x443b35, i * 0.46, 2.24, 1.52));
  return {
    world_tree,
    treehouse,
    elf_arch,
    hide_hut,
    war_hall,
    totem,
    forge,
    sand_dome,
    stone_house,
    crystal_lamp,
    citadel: merge(castle),
    block: box(1, 1, 1, roof, 0, -0.5, 0, 1),
    lane: box(1, 0.055, 1, roof, 0, 0, 0, 1),
  };
}

export function buildTowns({ add, sites, streets, chimneys, flags, styles, dry }) {
  world.meta.cities.forEach((city, i) => {
    const { seat, army, works, farm, routes, bank, cap } = layout(city, i);
    const [cx, cz] = srcToWorld(city.x, city.y);
    const rnd = mulberry(590 + i);
    const id = city.region;
    const style = styles[id] ?? styles[1];
    const elf = id === 2;
    const sand = id === 3;
    const orc = id === 7;
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const roof = () =>
      pick(sand ? [0xf4cc91, 0xc88a56, 0xffdfa8] : orc ? [0x973f2f, 0x804934, 0xb27245] : style.roofs);
    const H = (x, z) => heightAt(cx + x, cz + z);
    const put = (type, x, z, s = 1, c = 0xffffff, rot = 0, h = s, y = H(x, z) - 0.035, d = s) =>
      add(type, cx + x, y, cz + z, rot, s, h, d, c);
    const lots = [];
    const edges = [];
    const site = { ...city, wx: cx, wz: cz, wy: H(0, 0), radius: cap ? 113 : 65, seat, army, works, farm, lots };
    sites.push(site);
    const free = (x, z, r) => lots.every((p) => (x - p.x) ** 2 + (z - p.z) ** 2 > (r + p.r) ** 2);
    function reserve(x, z, r, kind) {
      if (!free(x, z, r)) return false;
      const y = H(x, z);
      for (const [a, b] of [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        if (!dry(cx + x + a, cz + z + b) || Math.abs(H(x + a, z + b) - y) > Math.max(0.52, r * 0.38)) return false;
      }
      lots.push({ x, z, r, kind });
      return true;
    }

    const [sx, sz] = seat;
    const S = cap ? 1 : 0.52;
    const royal =
      !cap && !elf && !orc && !sand
        ? id === 1
          ? 'stone_house'
          : id === 6
            ? 'longhouse'
            : 'hall'
        : elf
          ? 'world_tree'
          : sand
            ? 'sand_dome'
            : orc
              ? 'war_hall'
              : 'citadel';
    const color = [0, 0x526983, 0x91bd59, 0xe6ae38, 0x983f30, 0x254791, 0x26888d, 0x933725, 0xa83a5e][id] ?? 0x983f30;
    const regionColor = world.meta.regions.find((r) => r.id === id)?.color ?? '#ffffff';

    // Mặt tiền cung điện hướng về đoạn đường tiếp cận cuối cùng
    const approach = routes.find((p) => p.at(-1)[0] === sx && p.at(-1)[1] === sz) ?? routes[0];
    const [ax, az] = approach.at(-2) ?? [0, 0];
    const theta = Math.atan2(ax - sx, az - sz);
    const palace = (kind, u, v, w, h, c) => {
      const x = sx + S * (u * Math.cos(theta) + v * Math.sin(theta));
      const z = sz + S * (v * Math.cos(theta) - u * Math.sin(theta));
      put(kind, x, z, S * w, c, theta, S * h, H(sx, sz) + 0.25 * S);
    };
    lots.push({ x: sx, z: sz, r: 10 * S, kind: royal });
    // kinh đô: chừa trọn khu đại doanh (army.js dựng rào 44×44 tại đây) để nhà dân không mọc trong trại
    if (cap) lots.push({ x: army[0], z: army[1], r: 33, kind: 'camp' });
    const orcCap = cap && orc; // kinh đô Orc 石州: công trình do src/orcCapital.js dựng theo ảnh tham khảo
    if (!orcCap) put('block', sx, sz, 16 * S, style.wall, theta, 2.3 * S, H(sx, sz) + 0.25 * S, 12 * S);
    if (!orcCap) palace(
      royal,
      0,
      -1,
      elf ? 1.65 : sand ? 4 : orc ? 2.6 : cap ? 1.8 : 4,
      elf ? 2.1 : sand ? 5 : orc ? 3.6 : cap ? 2.1 : 4,
      color,
    );
    if (!orcCap) for (const side of [-1, 1]) {
      palace(
        elf ? 'treehouse' : sand ? 'sand_dome' : orc ? 'totem' : 'tower',
        6.1 * side,
        2.8,
        elf ? 1.65 : sand ? 1.6 : 1.4,
        elf ? 2 : sand ? 3 : 2.6,
        color,
      );
      palace(elf ? 'elf_arch' : orc ? 'totem' : 'tower', 6.4 * side, -4, 1.15, 2.1, color);
    }
    if (elf) palace('elf_arch', 0, 4, 2, 2.4, 0xffffff);
    if (!orcCap) for (let k = 0; k < 3; k++) {
      const v = S * (6.25 + k * 0.52);
      put(
        'block',
        sx + v * Math.sin(theta),
        sz + v * Math.cos(theta),
        4 * S,
        style.wall,
        theta,
        0.65 * S,
        H(sx, sz) + (0.19 - 0.07 * k) * S,
        0.55 * S,
      );
    }

    // Đồn trú cạnh đô thị
    const [gx, gz] = army;
    if (reserve(gx, gz, 7 * S, 'garrison')) {
      for (const side of [-1, 1]) {
        put(
          orc ? 'war_hall' : elf ? 'treehouse' : 'longhouse',
          gx + side * 4 * S,
          gz,
          1.3 * S,
          roof(),
          (-side * Math.PI) / 2,
        );
        put(orc ? 'totem' : 'tower', gx + side * 5 * S, gz - 4 * S, 1.15 * S, 0xffffff, 0, 1.65 * S);
      }
      put('wall', gx, gz - 4.4 * S, 10 * S, style.wall, 0, 1.3 * S, H(gx, gz - 4.4 * S) - 0.2, S);
      flags.push({
        x: cx + gx + 5 * S,
        z: cz + gz - 4 * S,
        y: H(gx + 5 * S, gz - 4 * S) + 4 * S,
        s: S,
        c: regionColor,
      });
    }

    // kinh đô Orc 石州 có mạng đường riêng (orcCapital.js buildRoadGraph): không vẽ phố cũ theo atlas
    if (orcCap) return;
    // Gắn nhãn phường cho từng đoạn phố để crowds.js phân tầng lớp cư dân
    const wardOf = (lx, lz) => {
      if (Math.hypot(lx - sx, lz - sz) < (cap ? 14 : 7)) return 'palace';
      if (Math.hypot(lx - sx, lz - sz) < (cap ? 29 : 14)) return 'nobles';
      if (Math.hypot(lx, lz) < (cap ? 18 : 10)) return 'market';
      if (Math.hypot(lx - works[0], lz - works[1]) < (cap ? 24 : 14)) return 'artisans';
      if (Math.hypot(lx - farm[0], lz - farm[1]) < (cap ? 22 : 12)) return 'suburbs';
      return 'commons';
    };

    for (const [j, path] of routes.entries()) {
      for (let k = 1; k < path.length; k++) {
        const a = path[k - 1];
        const b = path[k];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.1) continue;
        const u = dx / len;
        const v = dz / len;
        const w = j === 0 ? 2.45 : 1.45;
        const rot = -Math.atan2(v, u);
        edges.push({ a, b, u, v, len, w, rot });
        const n = Math.ceil(len / 1.15);
        const step = len / n;
        let start = null;
        for (let l = 0; l <= n; l++) {
          const t = (l + 0.5) * step;
          const x = a[0] + u * t;
          const z = a[1] + v * t;
          const open = l < n && Math.hypot(x - sx, z - sz) > 6.6 * S && H(x, z) > 0.3;
          const wet = open && masksAt(cx + x, cz + z).river > 0.13;
          if (open) {
            const y = H(x, z);
            if (wet) {
              put(
                'block',
                x,
                z,
                step + 0.05,
                elf ? 0x986c45 : 0x998a73,
                rot,
                0.9,
                Math.max(y + 0.09, H(0, 0) + 0.12),
                w,
              );
            } else {
              const pitch = Math.atan2(
                H(x + (u * step) / 2, z + (v * step) / 2) - H(x - (u * step) / 2, z - (v * step) / 2),
                step,
              );
              add(
                'lane',
                cx + x,
                y + 0.04,
                cz + z,
                rot,
                (step * 1.04) / Math.cos(pitch),
                1,
                w,
                sand ? 0xe4b880 : orc ? 0x906744 : 0xbba783,
                pitch,
              );
            }
          }
          if (open && !wet) {
            if (start === null) start = l * step;
          } else if (start !== null) {
            const end = l * step;
            // kinh đô Orc không có dân người đi phố (trước đây họ lạc vào đấu trường)
            if (end - start > 2 && !orc) {
              const mid = (start + end) * 0.5;
              streets.push({
                site: i,
                a: [cx + a[0] + u * start, cz + a[1] + v * start],
                b: [cx + a[0] + u * end, cz + a[1] + v * end],
                len: end - start,
                ward: wardOf(a[0] + u * mid, a[1] + v * mid),
                avenue: j === 0,
              });
            }
            start = null;
          }
        }
      }
    }

    const clearRoad = (x, z, r) => edges.every((e) => distance(x, z, e.a, e.b) > e.w * 0.5 + r);
    if (orcCap) return;
    if (cap) {
      // Bến cảng nội đô dọc bờ sông
      for (const x of id === 6 ? [-54, -42, -31, 9, 22, 37, 53] : [-35, 27]) {
        const z = bank(x) - (id === 6 ? 11 : 9);
        if (!reserve(x, z, 0.65, 'quay')) continue;
        put('dock', x, z + 3.4, 2.8, 0xffffff, -Math.PI / 2, 1.45, H(x, z) - 0.26, 2.25);
      }
      if (orc) {
        for (const [x, z] of [
          [6, -12],
          [-10, -8],
          [-39, -10],
          [34, -20],
          [3, 14],
          [-42, 21],
        ]) {
          if (!clearRoad(x, z, 5.6) || !reserve(x, z, 5.6, 'arena')) continue;
          for (let j = 1; j < 22; j++) {
            if (j === 11) continue;
            const a = (j * Math.PI) / 11;
            const X = x + 5 * Math.sin(a);
            const Z = z + 5 * Math.cos(a);
            put('block', X, Z, 1.48, 0x713d28, a, 1.4, H(X, Z) + 1.23, 0.95);
            if (j % 3 === 0) put('totem', X, Z, 0.73, 0xffffff, a, 0.89, H(X, Z) + 1.23);
          }
          break;
        }
      }
    }

    // Dành chỗ cho khu xưởng và ruộng trước, rồi mới xếp nhà dọc mặt phố
    for (const [a, b, kind] of [
      [...works, 'forge'],
      [...farm, 'field'],
    ]) {
      for (let j = 0; j < (cap ? 42 : 19) || (j < 160 && !lots.some((p) => p.kind === kind)); j++) {
        const x = a + (rnd() - 0.5) * (j > 42 ? 48 : 25);
        const z = b + (rnd() - 0.5) * (j > 42 ? 45 : 23);
        const r = kind === 'field' ? 3.1 : 1.85;
        if (!clearRoad(x, z, r) || !reserve(x, z, r, kind)) continue;
        if (kind === 'field') {
          const c = pick([0xb5ae42, 0x849735, 0xc99942]);
          for (let q = -3; q <= 3; q++) put('crop', x, z + q * 0.59, 1, c);
        } else {
          put(elf ? 'longhouse' : 'forge', x, z, 1.1, roof(), Math.atan2(a - x, b - z));
          if (!elf) chimneys.push({ x: cx + x, z: cz + z, y: H(x, z) + 1.55, p: rnd() * 9 });
        }
      }
    }

    for (const { a, u, v, len, w, rot } of edges) {
      for (const side of [-1, 1]) {
        let prev = null;
        for (let t = 1 + rnd(); t < len; t += 1.85 + rnd() * 0.66) {
          const along = a[0] + t * u;
          const depth = a[1] + t * v;
          const market = Math.hypot(along, depth) < (cap ? 16 : 9);
          const rich = Math.hypot(along - sx, depth - sz) < (cap ? 29 : 14);
          const rural = Math.hypot(along - farm[0], depth - farm[1]) < 16 || (cap && depth > bank(along));
          const s = 0.8 + rnd() * 0.26;
          const kind = market
            ? pick(['stall', 'stall', 'shop', 'well', 'stall'])
            : rich
              ? elf
                ? 'treehouse'
                : sand
                  ? 'sand_dome'
                  : orc
                    ? 'war_hall'
                    : 'hall'
              : elf
                ? pick(['treehouse', 'house', 'treehouse'])
                : orc
                  ? 'hide_hut'
                  : sand
                    ? 'adobe'
                    : id === 1
                      ? 'stone_house'
                      : pick(['shop', 'house', 'house', 'house', 'longhouse']);
          const r =
            ({
              treehouse: 1.2,
              hide_hut: 1.3,
              war_hall: 2.35,
              longhouse: 1.3,
              hall: 1.32,
              stone_house: 1.25,
              sand_dome: 1.12,
              stall: 0.81,
              well: 0.65,
            }[kind] || 0.9) * s;
          const offset = side * (w / 2 + r + 0.35 + rnd() * 0.45);
          const x = along - v * offset;
          const z = depth + u * offset;
          if (
            rnd() < (rural ? 0.56 : rich ? 0.25 : 0.08) ||
            !clearRoad(x, z, r) ||
            masksAt(cx + x, cz + z).road > 0.36 ||
            !reserve(x, z, r, kind)
          ) {
            continue;
          }
          const c =
            kind === 'stall'
              ? pick([0xbd4836, 0xf1b33e, 0x347988, 0xeee0b4])
              : kind === 'sand_dome'
                ? color
                : roof();
          put(
            kind,
            x,
            z,
            s,
            c,
            rot + (side === 1 ? Math.PI : 0),
            kind === 'treehouse' ? s : s * (rich ? 1.34 : 1 + rnd() * 0.3),
          );
          if (elf && kind === 'treehouse') {
            if (prev && t - prev.t < 9) {
              const dx = x - prev.x;
              const dz = z - prev.z;
              const L = Math.hypot(dx, dz);
              const dy = H(x, z) + 2 * s - prev.y;
              add(
                'lane',
                cx + (x + prev.x) / 2,
                prev.y + dy / 2,
                cz + (z + prev.z) / 2,
                -Math.atan2(dz, dx),
                Math.hypot(L, dy),
                1.8,
                0.59,
                0x906535,
                Math.atan2(dy, L),
              );
            }
            prev = { x, z, t, y: H(x, z) + 2 * s };
          }
        }
      }
    }
  });
}
