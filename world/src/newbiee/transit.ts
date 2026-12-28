import * as T from 'three';
import { Toys } from '../town/Toys';
import { mesh, sign, ink, mint, pink, cream, gold } from './architecture';
import { stations } from './layout';
import { sample, stops, schedule, total, piers } from './line';
export { schedule, stops };
function car(lead: boolean) {
  const b = new Toys(),
    l = new Toys();
  b.box('#eceafa', 0, 0.42, 0, 3, 0.44, 8);
  b.box(ink, 0, 0.68, 0, 3, 0.08, 8);
  b.box('#ede5f8', 0, 2.78, 0, 3.14, 0.19, 8);
  for (const side of [-1, 1]) {
    b.box(ink, 0, 1.65, side * 3.95, 3, 0.0 + 2.05, 0.1);
    b.box(cream, side * 1.48, 1, 0, 0.13, 0.75, 8);
    l.box(cream, side * 0.8, 2.64, 0, 0.13, 0.08, 7.88);
    b.box('#834cd7', side * 1.1, 1.03, 0, 0.65, 0.21, 5.82);
    b.box('#624791', side * 1.37, 1.36, 0, 0.16, 0.71, 5.82);
    for (const z of [-3, 0, 3]) b.drum(gold, side * 0.72, 1.67, z, 0.034, 2);
  }

  b.box('#6853bf', 0, 0.69, 0, 3.18, 0.44, 8.06);
  b.box(ink, 0, 0.18, 0, 2.5, 0.33, 7.95);
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      b.box(ink, s * 1.51, 1.85, i * 1.12, 0.13, 1.62, 0.125);
      l.box(i % 2 ? mint : pink, s * 1.59, 2.23, i * 1.04, 0.04, 0.075, 0.92);
    }
    l.box(mint, s * 1.57, 0.96, 0, 0.09, 0.15, 8);
    l.box(pink, s * 1.5, 2.61, 0, 0.08, 0.08, 7.96);
  }
  if (lead) {
    b.puff('#d7eaff', 0, 1.21, 3.68, 1.57, 1.31, 2.38, true);
    b.puff(ink, 0, 1.73, 3.85, 1.48, 0.86, 2.12, true);
    for (const s of [-1, 1]) l.puff('#cfffff', s * 0.79, 1.12, 5.65, 0.47, 0.11, 0.17, true);
  }
  const g = new T.Group();
  g.add(mesh(b), mesh(l, true));
  return g;
}
export function transit(root: T.Scene) {
  const b = new Toys(),
    l = new Toys();
  for (let j = 0; j < 320; j++) {
    const a = sample(j / 320),
      c = sample((j + 1) / 320),
      len = a.distanceTo(c),
      r = Math.atan2(c.x - a.x, c.z - a.z);
    const m = a.clone().lerp(c, 0.5);
    b.box('#534475', m.x, 9.27, m.z, 4.1, 1.35, len + 0.2, r);
    for (const s of [-1, 1]) {
      const x = m.x + s * 2.07 * Math.cos(r),
        z = m.z - s * 2.07 * Math.sin(r);
      l.box(mint, x, 9.57, z, 0.11, 0.15, len + 0.23, r);
      b.box(cream, x, 9.04, z, 0.15, 0.69, len + 0.26, r);
    }
    if (piers.has(j)) {
      b.drum('#9b779a', a.x, 3.1, a.z, 0.98, 9, 0.82, 12);
      b.drum('#c09aae', a.x, 7.85, a.z, 0.82, 1.87, 2.7);
      l.drum(gold, a.x, 7.3, a.z, 1.33, 0.18);
    }
  }
  for (const [i, [x, z]] of stations.entries()) {
    const dir = z > 0 ? 1 : -1;
    const shelter = new Toys(),
      trim = new Toys();
    for (const k of [-1, 1]) {
      shelter.box('#d0c4ec', k * 3.47, -0.24, 0, 2.7, 0.49, 15);
      trim.box(gold, k * 2.32, 0.04, 0, 0.15, 0.08, 14.8);
      shelter.box(ink, k * 4.75, 0.56, 0, 0.09, 1.15, 15);
      for (const j of [-6, 0, 6]) shelter.box(ink, k * 4.62, 2, j, 0.21, 4, 0.21);
      trim.box(mint, k * 4.76, 1.15, 0, 0.13, 0.1, 15);
      shelter.box('#5d4395', k * 3.56, 4.24, 0, 3.16, 0.23, 15);
      trim.box(pink, k * 2.04, 4.13, 0, 0.14, 0.19, 15);
      const board = sign(stops[i].toUpperCase(), k * 4.46, 2.33, 0, 5, 0.88);
      board.rotation.y = (-k * Math.PI) / 2;
      const group = new T.Group();
      group.add(board);
      group.position.set(x, 10, z);
      group.lookAt(sample(schedule(i * 24000).u + 0.002));
      root.add(group);
    }
    const platform = new T.Group();
    platform.add(mesh(shelter), mesh(trim, true));
    platform.position.set(x, 10, z);
    platform.lookAt(sample(schedule(i * 24000).u + 0.002));
    root.add(platform);
    b.box(ink, x, 9.13, z, 9, 1.25, 13);
    l.box(pink, x, 9.19, z, 9.13, 0.16, 13.15);
    for (const s of [-1, 1]) {
      b.box('#423864', x + s * 3, 4.35, z, 0.65, 8.7, 3.2);
      l.box(mint, x + s * 3, 3.9, z - dir * 1.63, 0.1, 7.8, 0.08);
    }
    b.box(ink, x, 4.8, z, 7, 0.77, 3.3);
    for (const side of [-1, 1]) {
      const board = sign(stops[i].toUpperCase(), x, 4.65, z + side * 1.7, 7, 1.1);
      board.rotation.y = side === 1 ? 0 : Math.PI;
      root.add(board);
    }
    l.drum(mint, x, 0.025, z, 2.18, 0.05, 1, 32);
    b.drum('#262553', x, 0.057, z, 2.04, 0.03, 1, 32);
  }
  root.add(mesh(b), mesh(l, true));
  const cars = [car(true), car(false), car(false)];
  cars.forEach((c) => root.add(c));
  return (ms: number) => {
    const s = schedule(ms);
    cars.forEach((c, i) => {
      const u = s.u + ((1 - i) * 8.5) / total;
      c.position.copy(sample(u));
      c.lookAt(sample(u + 0.002));
    });
    return cars[1];
  };
}
