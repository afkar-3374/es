import * as T from 'three';
import { Toys } from '../town/Toys';
import { mesh, sign, ink, mint, pink, cream, gold } from './architecture';
import { stations } from './layout';
import { sample, stops, schedule, total, piers } from './line';
export { schedule, stops };
function car(lead: boolean) {
  const b = new Toys(),
    l = new Toys();
  b.box('#eceafa', 0, 1.4, 0, 3, 2.5, 8);
  b.box(ink, 0, 1.82, 0, 3.1, 1.23, 8.07);
  b.box('#6853bf', 0, 0.69, 0, 3.18, 0.44, 8.06);
  b.box(ink, 0, 0.18, 0, 2.5, 0.33, 7.95);
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      b.box('#3f326e', s * 1.55, 1.83, i * 1.04, 0.05, 1.05, 0.96);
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
