// Local coordinates of the GLB entrance. Y up, front +Z, origin shared with fortressHall.
import { bakeSolids } from './manifold.js';
export const gate = { floor: 9.7, spring: 15.7, radius: 3, front: 9.08, panels: 13 };

export function generateGate({floor, spring, radius, front, panels} = gate) {
  if (!(spring > floor && radius > 0 && Number.isInteger(panels) && panels >= 3 && panels <= 48))
    throw new RangeError('Invalid gate parameters');
  const arch = (r, base) => {
    const outline = [[-r, base], [r, base]];
    for (let i = 0; i <= panels * 4; ++i) {
      const t = Math.PI * i / (panels * 4);
      outline.push([r * Math.cos(t), spring + r * Math.sin(t)]);
    }
    return outline;
  };
  // One radial lozenge per voussoir. Two vertical rows continue the pattern on the jambs.
  const ornaments = [];
  for (let i = 0; i < panels; ++i) {
    const t = (i + .5) * Math.PI / panels;
    ornaments.push([(radius + .40) * Math.cos(t), spring + (radius + .40) * Math.sin(t), t]);
  }
  for (const side of [-1, 1]) for (let j = 0; j < 5; ++j)
    ornaments.push([side * (radius + .40), floor + (j + .5) * (spring - floor) / 5, 0]);
  return bakeSolids(({prism, subtract, union, paint}) => {
    const band = (a, b, z0, z1) => subtract(
      prism(arch(radius + b, floor), front + z0, front + z1),
      prism(arch(radius + a, floor - .2), front + z0 - .1, front + z1 + .1));
    const diamonds = (width, height, z0, z1) => ornaments.map(([x,y,t]) => {
      const c = Math.cos(t), s = Math.sin(t);
      return prism([[width,0],[0,height],[-width,0],[0,-height]].map(([u,v]) =>
        [x + c*u - s*v, y + s*u + c*v]), front + z0, front + z1);
    });
    // Recesses are real Boolean cuts. The backing plate and smaller studs sit below the lips.
    paint(band(.025,.77,-.13,.045), 0x30231c);
    paint(subtract(band(.105,.695,.035,.125), ...diamonds(.208,.31,0,.17)), 0x946039);
    paint(union(band(.03,.115,.039,.17), band(.685,.765,.039,.17)), 0xd9a05a);
    paint(union(...diamonds(.123,.203,.038,.103)), 0xf0ad4e,.18);
  });
}
