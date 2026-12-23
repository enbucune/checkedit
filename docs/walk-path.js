// RC21.138 · Lối đi vẽ tay: các điểm [x, z] trên sàn → đường cong mượt, đi đều theo quãng đường. Dữ liệu thuần, chạy cả trong trình duyệt lẫn Node.
const hyp = Math.hypot;
/** Nét vẽ dày đặc → ít chấm để kéo sửa. tol = lệch tối đa (m). */
export function simplifyStroke(points, tol = .1, most = 24) {
  const P = points.filter((p, i) => !i || hyp(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-4); if (P.length < 3) return P.map(p => p.slice());
  const run = eps => { const keep = new Set([0, P.length - 1]), todo = [[0, P.length - 1]];
    while (todo.length) { const [a, b] = todo.pop(), [ax, az] = P[a], dx = P[b][0] - ax, dz = P[b][1] - az, L = dx * dx + dz * dz; let m = eps, at = -1;
      for (let i = a + 1; i < b; i++) { const u = L ? Math.max(0, Math.min(1, ((P[i][0] - ax) * dx + (P[i][1] - az) * dz) / L)) : 0, d = hyp(P[i][0] - ax - u * dx, P[i][1] - az - u * dz); if (d > m) { m = d; at = i; } }
      if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); } }
    return [...keep].sort((x, y) => x - y).map(i => P[i].slice()); };
  let out = run(tol); for (let e = tol * 1.4; out.length > most; e *= 1.4) out = run(e); return out;
}
// Đường cong đi qua mọi điểm (Catmull-Rom hướng tâm: không tạo vòng thắt ở điểm gần nhau).
function spline(P, ds) {
  if (P.length === 2) return P.map(p => p.slice());
  const G = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P.at(-1)[0] - P.at(-2)[0], 2 * P.at(-1)[1] - P.at(-2)[1]]], out = [P[0].slice()];
  for (let i = 1; i < G.length - 2; i++) { const [a, b, c, d] = [G[i - 1], G[i], G[i + 1], G[i + 2]], k = (p, q) => Math.max(1e-4, Math.sqrt(hyp(q[0] - p[0], q[1] - p[1]))), t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d), n = Math.max(2, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / ds));
    for (let j = 1; j <= n; j++) { const t = t1 + (t2 - t1) * j / n; out.push([0, 1].map(x => { const A1 = (a[x] * (t1 - t) + b[x] * t) / t1, A2 = (b[x] * (t2 - t) + c[x] * (t - t1)) / (t2 - t1), A3 = (c[x] * (t3 - t) + d[x] * (t - t2)) / (t3 - t2), B1 = (A1 * (t2 - t) + A2 * t) / t2, B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1); return (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1); })); } }
  return out;
}
function even(P, ds) { // chia lại cho đều quãng đường
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S.at(-1), n = Math.max(2, Math.round(L / ds)), out = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < P.length - 2 && S[j + 1] < s) j++; const u = S[j + 1] > S[j] ? (s - S[j]) / (S[j + 1] - S[j]) : 0; out.push([P[j][0] + (P[j + 1][0] - P[j][0]) * u, P[j][1] + (P[j + 1][1] - P[j][1]) * u]); } return { P: out, L, ds: L / n };
}
const headings = P => { const H = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let h = Math.atan2(b[0] - a[0], b[1] - a[1]); if (i) h += 2 * Math.PI * Math.round((H[i - 1] - h) / (2 * Math.PI)); H.push(h); } return H; };
/**
 * points = [[x, z], …] (đơn vị nào cũng được, miễn radius và ds cùng đơn vị). radius = góc cua gắt nhất cho phép; gắt hơn thì tự vuốt tròn.
 * Trả về {length, at(s) → {x, z, h}, line}: h = hướng đi (radian, 0 = +Z, dương = quay về +X). Ngoài hai đầu thì kéo thẳng tiếp.
 */
export function buildPath(points, { radius = .4, ds = .02 } = {}) {
  let P = points.filter((p, i) => !i || hyp(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > ds * .5); if (P.length < 2) throw Error('Lối đi quá ngắn');
  let e = even(spline(P, ds), ds), H = headings(e.P);
  for (let round = 0; round < 60; round++) { let k = 0; for (let i = 2; i < H.length - 2; i++) k = Math.max(k, Math.abs(H[i + 1] - H[i - 1]) / (2 * e.ds)); if (k <= 1 / radius) break;
    for (let n = 0; n < 24; n++) { const Q = e.P; e.P = Q.map((p, i) => i && i < Q.length - 1 ? [0, 1].map(x => (Q[i - 1][x] + 2 * p[x] + Q[i + 1][x]) / 4) : p); } e = even(e.P, ds); H = headings(e.P); }
  // hướng đi mượt thêm một chút để thân không lắc theo nét tay run
  for (let n = 0; n < 12; n++) H = H.map((h, i) => i && i < H.length - 1 ? (H[i - 1] + 2 * h + H[i + 1]) / 4 : h);
  const n = e.P.length - 1, L = e.L;
  return { length: L, line: e.P, at(s) { if (s <= 0) { const h = H[0]; return { x: e.P[0][0] + s * Math.sin(h), z: e.P[0][1] + s * Math.cos(h), h }; } if (s >= L) { const h = H[n], d = s - L; return { x: e.P[n][0] + d * Math.sin(h), z: e.P[n][1] + d * Math.cos(h), h }; }
    const f = s / L * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, a = e.P[i], b = e.P[i + 1]; return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, h: H[i] + (H[i + 1] - H[i]) * u }; } };
}
export function checkPath(points) {
  if (!Array.isArray(points) || !points.length || points.length > 200 || !points.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) <= 200))) throw Error('path phải là danh sách điểm [x, z] trên sàn (mét)');
  return points.map(p => p.map(v => +v.toFixed(3)));
}
