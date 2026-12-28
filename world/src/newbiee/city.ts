import * as T from 'three';
import { Toys } from '../town/Toys';
import { mesh, skyline, sign, ink, pink, mint, gold, cream, accents } from './architecture';
import { palms, benches, kiosks } from './layout';

function palm(b: Toys, x: number, z: number, h: number) {
  const bend = Math.sin(x * 7 + z) * 1.1;
  b.bar('#57324c', [x, 0, z], [x + bend * 0.3, h * 0.48, z], 0.29, 0.72, 8);
  b.bar('#8d4d51', [x + bend * 0.3, h * 0.48, z], [x + bend, h, z], 0.24, 0.7, 8);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + x,
      r = i % 3 === 0 ? 2.3 : 3.65;
    const v = (t: number, s: number): [number, number, number] => [
      x + bend + Math.cos(a) * r * t + Math.sin(a) * s,
      h + 1.18 * Math.sin(t * 3.57) - t * (i % 4) * 0.52 - Math.abs(s) * 0.5,
      z + Math.sin(a) * r * t - Math.cos(a) * s,
    ];
    for (let k = 0; k < 5; k++)
      for (const side of [-1, 1]) {
        const t = k / 5,
          u = t + 0.2;
        b.quad(
          ['#18456a', '#0c7065', '#00a077', '#66c960'][(i + Number(side > 0)) % 4],
          v(t, 0),
          v(u, 0),
          v(u, side * Math.sin(u * Math.PI) * 0.49),
          v(t, side * Math.sin(t * Math.PI) * 0.41),
        );
      }
  }
}
export function city(scene: T.Scene) {
  const b = new Toys(),
    l = new Toys();
  skyline(scene, b, l);
  for (const s of [-1, 1]) {
    b.box('#685080', 0, -1.55, s * 72.5, 292, 3, 65);
    b.box('#665580', s * 114, -1.55, 0, 64, 3, 80);
    for (const [x, z, w, d] of [
      [0, s * 40, 292, 0.34],
      [s * 82, 0, 0.34, 80],
      [0, s * 105, 292, 0.34],
      [s * 146, 0, 0.34, 210],
    ]) {
      b.box('#492e61', x, -0.69, z, w, 1.6, d);
      l.box(gold, x, 0.114, z, w, 0.08, d);
    }
    // Seams, inset light strips and alternating ceramic slabs.
    for (let i = -28; i <= 28; i++)
      for (let j = 0; j < 5; j++)
        b.box((i + j) % 2 ? '#aa80a0' : '#a57899', i * 5, -0.045, s * (42.5 + j * 5), 4.95, 0.08, 4.95);
    for (let i = -7; i <= 7; i++)
      for (let j = 0; j < 5; j++)
        b.box((i + j) % 2 ? '#8c79ac' : '#8974a5', s * (84.5 + j * 5), -0.045, i * 5, 4.95, 0.08, 4.95);
    for (const z of [44, 58, 65]) l.box(z === 44 ? mint : gold, 0, 0.006, s * z, 276, 0.018, 0.075);
    for (const x of [87, 106]) l.box(mint, s * x, 0.006, 0, 0.09, 0.018, 80);
    b.box('#30264d', 0, -0.019, s * 72, 242, 0.04, 12);
    b.box('#30264d', s * 115, -0.019, 0, 12, 0.04, 144);
    for (let j = -19; j <= 19; j++) b.box('#edbfaf', j * 6, 0.013, 72 * s, 3, 0.024, 0.13);
    for (let j = -11; j <= 11; j++) b.box('#edbfaf', 115 * s, 0.013, j * 6, 0.13, 0.024, 3);
    for (const x of [-91, -20, 20, 91])
      for (let j = -5; j <= 5; j++) b.box(cream, x, 0.014, 72 * s + j, 4, 0.03, 0.51);
    for (let i = -5; i <= 5; i++) {
      const x = i * 21;
      b.drum(ink, x, 2.5, s * 78, 0.09, 5);
      l.drum(gold, x, 4.5, s * 78, 0.16, 1.3);
    }
  }
  for (const [x, z] of palms) {
    b.drum('#514268', x, 0.21, z, 1.08, 0.42, 1, 16);
    l.drum(x % 2 ? pink : mint, x, 0.4, z, 1.09, 0.08);
    palm(b, x, z, 6.2 + 1.4 * Math.sin(x + z));
  }
  for (const [x, z] of benches) {
    for (let j = 0; j < 4; j++) b.box('#eb9263', x, 0.5, z + (j - 1.5) * 0.22, 3.4, 0.12, 0.19);
    for (const s of [-1, 1]) b.box(ink, x + 1.3 * s, 0.23, z, 0.12, 0.46, 0.94);
    l.box(gold, x, 0.39, z, 3.39, 0.05, 0.93);
  }
  for (const [i, [x, z, name]] of kiosks.entries()) {
    const color = accents[i % 4],
      dir = x > 90 ? -Math.PI / 2 : x < -90 ? Math.PI / 2 : z > 0 ? Math.PI : 0;
    const g = new T.Group(),
      shop = new Toys(),
      trim = new Toys();
    shop.box(ink, 0, 2, 0, 9.8, 4, 5.9);
    shop.box('#3c4883', 0, 2, 3, 9, 3, 0.18);
    for (let j = -4; j <= 4; j++) shop.box(cream, j, 2, 3.15, 0.08, 3, 0.12);
    shop.box('#fa897f', 0, 0.68, 3.2, 9.6, 1.35, 0.43);
    shop.box(cream, 0, 1.42, 3.25, 9.8, 0.12, 0.63);
    trim.box(color, 0, 1.21, 3.43, 9.5, 0.09, 0.09);
    shop.box(ink, 0, 4.42, 0, 10.5, 1, 6.8);
    trim.box(color, 0, 4.99, 0, 10.6, 0.2, 6.85);
    for (let j = -5; j <= 5; j++) shop.box(j % 2 ? color : cream, j * 0.9, 3.53, 3.84, 0.886, 0.13, 1.62, 0, 0.26);
    g.add(mesh(shop), mesh(trim, true), sign(name, 0, 4.4, 3.42, 6.3, 0.99, color));
    g.position.set(x, 0, z);
    g.rotation.y = dir;
    scene.add(g);
  }
  // Lighthouse, amphitheatre, flowerbeds and a stepped fountain.
  for (let i = 0; i < 6; i++)
    b.drum(i % 2 ? '#ff505e' : cream, 89, 1.7 + i * 3.4, -55, 3.4 - i * 0.31, 3.4, 0.91, 22);
  b.drum(ink, 89, 20.4, -55, 3.1, 0.65);
  l.drum(gold, 89, 21.8, -55, 1.9, 2.3);
  b.drum('#e4356b', 89, 24, -55, 3, 2.5, 0.04);
  const beam = new T.Group();
  for (const s of [-1, 1]) {
    const light = new T.Mesh(
      new T.ConeGeometry(3.6, 46, 18, 1, true),
      new T.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.075, depthWrite: false }),
    );
    light.rotation.z = (s * Math.PI) / 2;
    light.position.x = s * 23;
    beam.add(light);
  }
  beam.position.set(89, 22, -55);
  scene.add(beam);
  for (const z of [1, 14, -27]) {
    b.box('#af6188', -95, 0.32, z, 8, 0.64, 4);
    for (let j = 0; j < 60; j++) {
      const x = -98.6 + (j % 12) * 0.65,
        v = z - 1.5 + Math.floor(j / 12) * 0.69;
      b.puff('#06876c', x, 0.84, v, 0.6, 0.46, 0.52);
      b.puff(j % 3 ? pink : gold, x, 1.2 + 0.14 * Math.sin(j), v, 0.28, 0.23, 0.28);
    }
  }
  for (let i = 0; i < 3; i++) {
    b.drum(cream, -52, 0.38 + i * 0.93, 53, 3.35 - i * 1.08, 0.72);
    l.drum(mint, -52, 0.76 + i * 0.93, 53, 3.27 - i * 1.08, 0.09);
  }
  for (let i = 0; i < 28; i++) {
    const a = (Math.PI * i) / 14;
    l.bar(
      '#69dfff',
      [-52 + Math.cos(a) * 1.08, 2.7, 53 + Math.sin(a) * 1.08],
      [-52 + Math.cos(a) * 2.62, 0.77, 53 + Math.sin(a) * 2.62],
      0.044,
    );
  }
  for (let i = -6; i <= 6; i++)
    for (let j = 0; j < 8; j++) l.box(accents[(i + j + 8) % 4], i * 1.27, 0.02, -58 + j * 1.27, 1.18, 0.025, 1.18);
  for (let j = 0; j <= 24; j++) {
    const a = (j * Math.PI) / 24,
      x = Math.cos(a) * 10,
      y = Math.sin(a) * 10;
    l.bar(
      j % 2 ? mint : pink,
      [x, y, -60],
      [Math.cos(a + 0.13) * 10, Math.max(0, Math.sin(a + 0.13) * 10), -60],
      0.23,
    );
  }
  scene.add(sign('MOON STAGE', 0, 6, -60, 10, 1.6));
  const lamps = [32, 52, 72].map((x) => {
    b.drum(ink, x, 1.6, 49, 0.14, 3.2);
    const lamp = new T.Mesh(new T.SphereGeometry(0.46, 12, 8), new T.MeshBasicMaterial({ color: gold }));
    lamp.position.set(x, 3.3, 49);
    scene.add(lamp);
    return lamp;
  });
  const boat = new Toys();
  boat.box(ink, 0, 0.54, 0, 10, 1.14, 3.45);
  boat.box(gold, 0, 1.1, 0, 10.26, 0.17, 3.52);
  for (let j = -4; j <= 4; j++) boat.box('#ffcc76', j, 1.95, 0, 0.85, 1.5, 3.12);
  boat.box('#623367', 0, 2.93, 0, 9.7, 0.47, 3.75);
  for (const s of [-1, 1]) boat.box(ink, s * 5.6, 0.88, 0, 2, 0.9, 3.39, 0, 0, s * 0.41);
  const ferry = mesh(boat, true);
  scene.add(mesh(b), mesh(l, true), ferry);
  return {
    lamps,
    animate(t: number) {
      beam.rotation.y = t * 0.52;
      ferry.position.set(52 * Math.sin(t * 0.064), -0.83 + 0.12 * Math.sin(t), 23 * Math.cos(t * 0.064));
      ferry.rotation.y = Math.atan2(23 * Math.sin(t * 0.064), 52 * Math.cos(t * 0.064));
    },
  };
}
