import { Toys } from './Toys';
const gold = '#f5ad44',
  ivory = '#fff4ce',
  wood = '#643624',
  teal = '#087473',
  glow = '#ffcb78';
export function cafe(b: Toys) {
  for (const s of [-1, 1]) {
    const x = s * 2.65;
    b.drum(wood, x, 0.43, 2.28, 0.085, 0.85);
    b.drum('#d08547', x, 0.86, 2.28, 0.82, 0.1);
    for (const dz of [-1, 1]) {
      b.drum(teal, x, 0.42, 2.28 + dz, 0.35, 0.12);
      b.drum(wood, x, 0.2, 2.28 + dz, 0.12, 0.4);
      b.box(wood, x, 0.75, 2.28 + dz * 1.29, 0.56, 0.59, 0.09);
      b.drum(ivory, x, 0.93, 2.28 + dz * 0.4, 0.196, 0.035);
      b.drum(teal, x, 1.036, 2.28 + dz * 0.4, 0.09, 0.18);
    }
    b.drum(wood, x, 2.96, 2.28, 0.024, 2.2);
    b.drum(glow, x, 1.96, 2.28, 0.237, 0.32, 0.35);
    for (let i = 0; i < 8; i++) b.box(wood, s * (1.36 + i * 0.38), 2.36, -3.83, 0.21, 2.86, 0.11);
  }
  for (let k = -4; k <= 4; k++) {
    b.drum('#fece74', k * 0.44, 1.4, -0.96, 0.142, 0.34);
    b.drum(teal, k * 0.44, 1.61, -0.96, 0.15, 0.087);
  }
}
export function roomTrim(flat: boolean) {
  const b = new Toys();
  for (const side of [-1, 1]) {
    b.box(wood, side * 6.89, 0.13, 0, 0.045, 0.26, 11.81);
    b.box(wood, 0, 0.13, side * 5.89, 13.8, 0.26, 0.04);
    for (let k = -2; k <= 2; k++) b.box(gold, k * 0.38, 0.9, side * 0.6, 0.24, 0.012, 0.044);
    b.box(gold, 0, 0.074, 1.39 * side, 4.13, 0.012, 0.048);
    b.box(gold, 2.04 * side, 0.074, 0, 0.05, 0.012, 2.8);
    if (side === 1) b.box(wood, -4.9, 1.07, -5.73, 3.27, 2.14, 0.24);
    b.box(ivory, -4.9 + side * 0.606, 0.991, -4.86, 1.09, 0.22, 0.61, 0, 0.18);
  }
  for (let i = -5; i <= 5; i++) b.box('#ae6842', -4.9 + i * 0.27, 1.52, -5.58, 0.16, 1, 0.04);
  for (let i = 0; i < 4; i++) {
    b.box(wood, 3.6 + i * 0.94, 2.65, -5.68, 0.91, 0.94, 0.42);
    b.box(gold, 3.6 + i * 0.94, 2.31, -5.45, 0.27, 0.052, 0.04);
  }
  if (flat) {
    // Inset bay window with a layered skyline and sliding teak screens.
    b.box(wood, 6.855, 2.1, 2.38, 0.11, 2.7, 5.68);
    b.box('#80d7e4', 6.77, 2.1, 2.38, 0.09, 2.44, 5.42);
    b.puff('#fce993', 6.715, 2.75, 3.44, 0.038, 0.315, 0.314, true);
    for (let i = 0; i < 17; i++) {
      const h = 0.38 + ((i * 13) % 9) * 0.12,
        z = -0.12 + i * 0.31;
      b.box(i % 2 ? '#185676' : '#387384', 6.67, 0.89 + h / 2, z, 0.023, h, 0.313);
      for (let j = 0; j < h - 0.15; j += 0.24) b.box(ivory, 6.65, 1 + j, z, 0.01, 0.075, 0.134);
    }
    for (const z of [-0.32, 1.5, 3.25, 5.07]) b.box(wood, 6.6, 2.1, z, 0.13, 2.53, 0.095);
    b.box(ivory, 6.56, 0.868, 2.37, 0.57, 0.11, 5.54);
  }
  return b.packed();
}
export function carnival() {
  const b = new Toys();
  for (const s of [-1, 1]) {
    b.box(teal, s * 6, 3.8, 19, 0.34, 7.6, 0.35);
    b.drum(gold, s * 6, 0.32, 19, 0.63, 0.64, 0.84);
    b.puff(glow, s * 6, 7.95, 19, 0.55, 0.85, 0.55, true);
  }
  for (let row = 0; row < 4; row++) {
    const z = 19 - row * 7;
    for (let i = 0; i < 22; i++) {
      const x = (i - 10.5) * 0.545,
        y = 7.45 - Math.cos(x * 0.26) * 1.24;
      b.bar(wood, [x - 0.28, y - 0.07 * Math.sin(x * 0.26), z], [x + 0.28, y + 0.07 * Math.sin(x * 0.26), z], 0.026);
      const c = [glow, '#ff64cf', '#58e3e7'][(i + row) % 3];
      if (i % 2) {
        b.drum(c, x, y - 0.35, z, 0.217, 0.49, 1, 8);
        for (const k of [-1, 1]) b.drum(gold, x, y - 0.35 + k * 0.254, z, 0.169, 0.055);
        b.bar(gold, [x, y, z], [x, y - 0.76, z], 0.02);
      } else b.drum(c, x, y - 0.28, z, 0.02, 0.54, 16, 4);
    }
  }
  return b.packed({ [glow]: 1.75, '#ff64cf': 1.1, '#58e3e7': 1.1 });
}
