// Khu 11 — Phông nền: thác nước đổ từ vách bắc / hai bên gò đông bắc, đàn voi trên cao nguyên.
// Vòng 9 sẽ bổ sung núi tuyết xa, núi lửa đông bắc có dung nham và cột khói.
import { orcCliffZ } from '../atlas.js';
import { part, merge } from '../models.js';
import { box, ball, TAU } from './common.js';

export function models() {
  const waterfall = merge([part(box(2.6, 1, 0.5), 0xdff2f6, { y: 0.5, glow: 0.12 })]);
  const foam = part(ball(1.6, 1.4, 0.5, 1), 0xf2fbff);
  const puff = part(ball(1, 1, 1, 1, 1), 0xffffff, { tint: 1 });
  return { waterfall, foam, puff };
}

export function place(ctx) {
  const { rnd, zones } = ctx;

  // Thác nước đổ từ vách bắc và hai bên gò đông bắc xuống đầu nhánh sông
  for (const x of [-45, 96, 146]) {
    const toe = orcCliffZ(x);
    const top = ctx.H(x, toe - 12), bot = ctx.H(x, toe + 2);
    ctx.put('waterfall', x, toe - 3.5, 0, [1.2, Math.max(4, top - bot), 1], 0xffffff, bot);
    ctx.put('foam', x, toe + 1.0, 0, 1.1, 0xffffff, bot - 0.3);
    (zones.waterfall ||= []).push([x, toe]);
  }

  // Đàn voi ma mút gặm cỏ trên cao nguyên phía bắc vách đá (z < orcCliffZ)
  for (let k = 0; k < 12; k++) {
    const x = -140 + rnd() * 240;
    const z = orcCliffZ(x) - 22 - rnd() * 32;
    ctx.put('mammoth', x, z, rnd() * TAU, 0.9 + rnd() * 0.2);
  }
}
