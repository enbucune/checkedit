// Bộ sinh số ngẫu nhiên tất định và hàm băm seed con (kiểu GameArchitect).
// Thuần JavaScript, không phụ thuộc three.js hay môi trường trình duyệt.

/** Bộ sinh số giả ngẫu nhiên Mulberry32: cùng seed luôn trả cùng chuỗi số trong [0, 1). */
export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Băm chuỗi/số thành seed con 32-bit ổn định từ seed cha và định danh phần tử.
 *  Thêm hoặc sửa một lô/nhà không làm đổi seed con của các lô/nhà khác. */
export function hashSeed(parentSeed, id) {
  let h = (parentSeed >>> 0) ^ 0x811c9dc5;
  const s = String(id);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Chọn ngẫu nhiên một phần tử từ mảng theo trọng số (tùy chọn). */
export function pickWeighted(rng, items) {
  let total = 0;
  for (const it of items) total += it.w ?? 1;
  let r = rng() * total;
  for (const it of items) {
    r -= it.w ?? 1;
    if (r <= 0) return it.v;
  }
  return items[items.length - 1]?.v;
}
