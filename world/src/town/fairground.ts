import { Toys } from './Toys';
import { BAY_X, BAY_Z, booths } from './bayLayout';
import { roadPath, segments } from './island';
export const pink = '#ff4868',
  gold = '#ffbc26',
  teal = '#00b6a9',
  milk = '#fff5d6',
  ink = '#293871';
export const rainbow = [pink, gold, teal, '#9570ec', '#ff8733', '#45bbf7'];
const tau = Math.PI * 2;
const greens = ['#279e68', '#6ecb43', '#a7db36', '#0eb684'];
export function palm(b: Toys, x: number, z: number, h: number) {
  const bend = Math.sin(x + z);
  b.drum('#68b676', x, 0.014, z, 1.45, 0.025);
  b.bar('#a56142', [x, 0, z], [x + bend * 0.32, h * 0.55, z], 0.26, 0.78, 8);
  b.bar('#c37c43', [x + bend * 0.32, h * 0.55, z], [x + bend, h, z], 0.22, 0.75, 8);
  x += bend;
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10 + h,
      dx = Math.cos(a),
      dz = Math.sin(a),
      height = h + (i % 2 ? 0.88 : 0.29);
    const r = i % 2 ? 1.9 : 2.7;
    b.bar(greens[i % 4], [x, h, z], [x + dx * r * 0.55, height, z + dz * r * 0.55], 0.11, 4, 5);
    b.bar(greens[i % 4], [x + dx * r * 0.55, height, z + dz * r * 0.55], [x + dx * r, height - 1, z + dz * r], 0.44, 0.02, 5);
  }
  for (const dx of [-0.28, 0, 0.28]) b.puff('#895032', x + dx, h - 0.2, z + 0.25, 0.26, 0.33, 0.26);
}
function shop(b: Toys, { x, z, color: c }: (typeof booths)[number]) {
  b.box('#cb8654', x, 0.08, z, 6.9, 0.16, 5.5);
  b.box(c, x, 1.95, z, 6, 3.8, 4);
  // Shuttered, lamp-lit windows on the promenade side.
  for (const side of [-1, 1]) {
    const wx = x + side * 1.43;
    b.box(milk, wx, 1.99, z - 2.05, 1.93, 1.85, .13);
    b.box('#403872', wx, 1.99, z - 2.14, 1.72, 1.66, .08);
    b.box('#ffa764', wx, 1.93, z - 2.2, 1.53, 1.46, .07);
    b.box('#ffe69a', wx, 1.94, z - 2.24, 1.45, 1.27, .04);
    b.box(ink, wx, 1.98, z - 2.29, .08, 1.61, .06);
    b.box(ink, wx, 2.25, z - 2.29, 1.69, .08, .06);
    b.box('#ad483f', wx, 1, z - 2.32, 1.96, .39, .55);
    for (let j=-2;j<=2;j++) {
      b.puff(greens[(j+2)%4],wx+j*.34,1.24,z-2.42,.29,.23,.24);
      b.puff(j%2 ? milk : pink,wx+j*.34,1.4,z-2.58,.14);
    }
  }
  b.box(milk, x, 2.02, z + 2.04, 5.65, 2.9, 0.14);
  b.box('#223459', x, 1.91, z + 2.13, 5.22, 1.98, 0.12);
  b.box('#65403b', x, 1.02, z + 2.45, 5.95, 0.2, 1);
  for (let i = 0; i < 13; i++) {
    const tint = i % 2 ? milk : c;
    b.box(tint, x + (i - 6) * 0.52, 3.05, z + 2.74, 0.523, 0.14, 1.6, 0, 0.32);
    b.puff(tint, x + (i - 6) * 0.52, 2.77, z + 3.48, 0.35, 0.3, 0.16);
    if (i % 2) b.drum(rainbow[i % 6], x + (i - 6) * 0.4, 1.31, z + 2.35, 0.15, 0.4, 1.15, 8);
  }
  for (const side of [-1, 1]) {
    b.box(milk, x + side * 2.87, 1.95, z + 2.15, 0.23, 3.75, 0.28);
    b.box(milk, x + side * 3.07, 2, z, 0.15, 1.9, 2.6);
    b.box(ink, x + side * 3.16, 2, z, 0.05, 1.56, 2.26);
    b.box(milk, x + side * 3.2, 2, z, 0.06, 1.6, 0.13);
    b.box('#9b453a', x, 4.25, z + side * 1.36, 7, 0.28, 3.13, 0, side * 0.44);
    for (let j = 0; j < 19; j++)
      b.box(j % 2 ? '#f66840' : '#fc7849', x + (j - 9) * 0.367, 4.39, z + side * 1.36, 0.365, 0.15, 3.12, 0, side * 0.44);
    b.drum('#e16d42', x + side * 3.34, 0.42, z + 2.8, 0.43, 0.84, 1.28);
    for (let i = -1; i <= 1; i++) b.puff(greens[i + 1], x + side * 3.34 + 0.32 * i, 1.15, z + 2.8, 0.35, i ? 0.45 : 0.8, 0.38);
  }
  b.box('#f34638', x, 5.07, z, 7.27, 0.25, 0.35);
  b.box(ink, x, 4.31, z + 2.75, 5.45, 1.59, 0.28);
  for (let i = -5; i <= 5; i++) b.puff('#ffdc54', x + i * 0.49, 5.14, z + 2.82, 0.097);
}
export function island() {
  const b = new Toys();
  const roadClearance = (x: number, z: number) => segments.some(([a, c]) => {
    const path = roadPath(a, c);
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1], q = path[i], dx = q.x - p.x, dz = q.z - p.z;
      const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - p.x - t * dx, z - p.z - t * dz) < 42) return true;
    }
    return false;
  });
  b.drum('#ffe296', 0, -0.05, 0, 45, 0.11, 1, 64);
  b.drum('#ffe0a6', 0, 0, 0, 16, 0.028, 1, 64);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    b.box('#ffdfac', 0, 0.013 + i * 0.001, 0, 5, 0.02, 81, a);
    for (let j = -18; j <= 18; j++) {
      const along = j * 2.07,
        dx = Math.sin(a) * along,
        dz = Math.cos(a) * along;
      if (Math.abs(j) < 5) continue;
      for (const side of [-1, 1])
        b.box(j % 2 ? '#ffb478' : '#fff1cf', dx + side * 2.4 * Math.cos(a), 0.034, dz - side * 2.4 * Math.sin(a), 0.22, 0.055, 2, a);
    }
  }
  for (let i = 0; i < 80; i++) {
    const a = (i * tau) / 80;
    b.box(i % 2 ? '#f48a6e' : '#fff1d7', Math.sin(a) * 14, 0.035, Math.cos(a) * 14, 1.08, 0.036, 0.53, a);
  }
  for (let i = 0; i < 25; i++) {
    const a = ((i + 0.44) * tau) / 25,
      r = 33 + Math.sin(2 * i) * 4,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    palm(b, x, z, 4.8 + 1.3 * Math.sin(i));
    for (let j = 0; j < 6; j++) {
      const xx = x + Math.sin(j * 2) * 2,
        zz = z + Math.cos(j * 2) * 1.65;
      b.puff(greens[(i + j) % 4], xx, 0.4, zz, 1.1, 0.76, 0.95);
      b.puff(rainbow[j], xx, 1.11, zz, 0.24);
    }
    if (i % 4 === 0) {
      const px = Math.sin(a) * 40,
        pz = Math.cos(a) * 40;
      b.drum(milk, px, 1.32, pz, 0.08, 2.65);
      b.drum(rainbow[i % 6], px, 2.8, pz, 2, 0.89, 0.02, 12);
      b.drum(milk, px, 3.03, pz, 1.08, 0.44, 0.02, 12);
      b.box(rainbow[i % 6], px + 1, 0.13, pz + 1, 1.2, 0.08, 2.5, a);
    }
  }
  for (const [x, z, h] of [
    [-14, 4, 7],
    [15, 5, 6],
    [-20, -7, 6],
    [21, -16, 8],
    [-8, -12, 8],
    [8, 19, 6],
    [-8, 19, 6],
    [-26, 16, 6],
    [28, 12, 8],
  ])
    palm(b, x, z, h);
  for (const booth of booths) shop(b, booth);
  // Inlaid sunburst around the fountain.
  for (let i=0;i<40;i++) {
    const a=i*tau/40;
    b.box(i%2 ? '#e87661' : '#fff8d9',Math.sin(a)*4.1,.035,Math.cos(a)*4.1,.6,.014,.38,a);
    if(i%2===0) b.box('#fff2ce',Math.sin(a)*4.65,.036,Math.cos(a)*4.65,.32,.014,.32,a+Math.PI/4);
  }
  // Fountain
  b.drum('#f78a6a', 0, 0.27, 0, 3.25, 0.54, 1.04, 32);
  b.drum(milk, 0, 0.63, 0, 3.49, 0.24, 1, 32);
  b.drum('#23ceeb', 0, 0.77, 0, 3.18, 0.1, 1, 32);
  b.drum('#148cd2', 0, 1.32, 0, 0.58, 1.14, 0.74);
  b.drum(milk, 0, 1.87, 0, 0.55, 0.39, 2.7, 24);
  b.drum('#40dcff', 0, 2.1, 0, 1.42, 0.11);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12,
      s = Math.sin(a),
      c = Math.cos(a);
    b.bar('#7aedff', [s * 0.39, 2, c * 0.39], [s * 1.4, 2.34, c * 1.4], 0.074, 0.86);
    b.bar('#7aedff', [s * 1.4, 2.34, c * 1.4], [s * 2.5, 1, c * 2.5], 0.063, 0.66);
  }
  // Cantilever the axle from a rear A-frame, clear of the cabin sweep.
  for (const side of [-1, 1]) {
    const foot = 11 + side * 5.25;
    b.bar(ink, [foot, 0, -14.4], [11, 11.8, -13.6], 0.53, 0.77, 10);
    b.drum(pink, foot, 0.45, -14.4, 0.85, 0.9);
  }
  b.bar(gold, [11, 11.8, -14.1], [11, 11.8, -10.5], 0.65, 1, 12);
  // Bunting along the promenade
  for (const [z, h, w] of [
    [11, 7.4, 25],
    [-20, 7.8, 37],
    [24, 6, 21],
  ]) {
    for (const side of [-1, 1]) {
      b.drum(ink, (side * w) / 2, h / 2, z, 0.107, h);
      b.puff(gold, (side * w) / 2, h, z, 0.24);
    }
    const y = (i: number) => h - 1.45 * Math.sin((i * Math.PI) / 20);
    for (let i = 0; i < 20; i++) {
      const x = (i / 20 - 0.5) * w;
      b.bar(ink, [x, y(i), z], [x + w / 20, y(i + 1), z], 0.024);
      b.drum(rainbow[i % 6], x + w / 40, y(i + 0.5) - 0.37, z, 0.012, 0.74, 30, 4);
      b.puff('#fff491', x, y(i) - 0.04, z, 0.099);
    }
  }
  // Lighthouse with striped shaft on the western beach
  for (let i = 0; i < 6; i++) b.drum(i % 2 ? pink : milk, -20, 1.13 + 2.25 * i, -27, 2.6 - 0.2 * i, 2.27, 1 - 0.2 / (2.6 - 0.2 * i), 14);
  b.drum(ink, -20, 13.72, -27, 2.32, 0.46);
  b.drum('#fff699', -20, 15, -27, 1.42, 2.2);
  b.drum(pink, -20, 16.8, -27, 2.36, 1.66, 0.03);
  for (let i = 0; i < 8; i++) b.drum(ink, -20 + Math.sin((i * tau) / 8) * 1.41, 15, -27 + Math.cos((i * tau) / 8) * 1.41, 0.085, 2.22);
  // South stage, seating and stage lights
  b.box(ink, 0, 0.22, 31, 15, 0.44, 6);
  b.box('#ff9172', 0, 3.23, 33.5, 14, 6, 0.52);
  for (let i = -6; i <= 6; i++) {
    b.box(rainbow[(i + 6) % 6], i, 3.23, 33, 0.82, 5.5, 0.48);
    b.puff('#fff297', i, 6.27, 32.82, 0.25);
  }
  for (const side of [-1, 1]) {
    b.box(ink, side * 6, 1.83, 29, 1.49, 2.8, 1.4);
    for (const y of [1.25, 2.49]) b.bar('#4b5d8f', [side * 6, y, 28.31], [side * 6, y, 28.18], 0.54, 1, 16);
  }
  for (const x of [-6, 6])
    for (const z of [1, 24]) {
      b.box('#b66446', x, 0.52, z, 3, 0.19, 0.76);
      b.box('#d57b43', x, 0.98, z - 0.34, 3, 0.6, 0.15);
      for (const side of [-1, 1]) b.box(ink, x + side * 1.23, 0.23, z, 0.14, 0.53, 0.61);
    }
  for (let i = 0; i < 27; i++) {
    const a = (i * tau) / 27,
      r = 161 + 27 * Math.sin(i * 17),
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    // Broad shoreline mounds cover the north and south coastal roads. Leave
    // a clear sightline where the island ring intersects the road corridors.
    if (roadClearance(BAY_X + x, BAY_Z + z)) continue;
    b.puff(['#49a79a', '#68bf99', '#72aaba'][i % 3], x, -3, z, 21 + (i % 6) * 4, 11 + (i % 4) * 7, 28);
    for (let j = 0; j < 4; j++) b.puff('#fff8e8', x + j * 6, 28 + (i % 7) * 4, z, 8, 3 + Math.sin(j) * 3, 6, true);
    if (i % 3 === 1) {
      const xx = Math.sin(a) * 65,
        zz = Math.cos(a) * 65;
      b.puff(rainbow[i % 6], xx, -0.46, zz, 4, 1.4, 1.9);
      b.box(milk, xx, 3, zz, 0.15, 6, 0.14);
      for (let j = 0; j < 8; j++) b.box(j % 2 ? milk : gold, xx + (8 - j) * 0.17, 1.32 + j * 0.55, zz, (8 - j) * 0.34, 0.551, 0.15);
    }
  }
  return b.bake();
}
export function ferris() {
  const b = new Toys();
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      dx = Math.cos(a),
      dy = Math.sin(a);
    for (const depth of [-0.52, 0.52]) {
      b.bar(i % 4 < 2 ? pink : milk, [9.5 * dx, 9.5 * dy, depth], [9.5 * Math.cos(a + tau / 48), 9.5 * Math.sin(a + tau / 48), depth], 0.18);
      b.bar(gold, [8.7 * dx, 8.7 * dy, depth], [8.7 * Math.cos(a + tau / 48), 8.7 * Math.sin(a + tau / 48), depth], 0.075);
      if (i % 2 === 0) b.bar(i % 4 ? teal : milk, [0, 0, depth], [9.5 * dx, 9.5 * dy, depth], i % 4 ? 0.072 : 0.126);
      b.puff('#fff685', 9.5 * dx, 9.5 * dy, depth * 1.35, 0.15);
    }
  }
  b.bar('#ff535e', [0, 0, -1.18], [0, 0, 1.18], 1.65, 1, 30);
  b.bar(gold, [0, 0, -1.24], [0, 0, 1.24], 1.27, 1, 30);
  return b.bake();
}
export function gondola(c: string) {
  const b = new Toys();
  b.drum(c, 0, -1.38, 0.0, 1.14, 0.86, 1.16, 10);
  b.drum(milk, 0, -0.94, 0, 1.37, 0.12, 1, 10);
  b.drum(c, 0, 0.55, 0, 1.42, 0.55, 0.6, 10);
  for (const x of [-0.96, 0.96]) for (const z of [-0.58, 0.58]) b.drum(milk, x, -0.25, z, 0.055, 1.24);
  return b.bake();
}
export function balloon(c: string) {
  const b = new Toys();
  b.puff(c, 0, 0, 0, 3.72, 4.43, 3.72, true);
  b.drum(milk, 0, -0.4, 0, 3.7, 1.13, 1, 16);
  b.drum(gold, 0, -3.88, 0, 1.16, 1.5, 2.19, 16);
  b.drum('#9c5033', 0, -6, 0, 0.86, 1.08, 1.16, 8);
  for (const x of [-0.72, 0.72]) b.bar(ink, [x, -4, 0], [x, -6, 0], 0.084);
  return b.bake();
}
