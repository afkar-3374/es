import * as T from 'three';
import { Toys } from '../town/Toys';
import { mesh, sign, mint, pink, ink, cream, gold } from './architecture';
import { today } from './calendar.mjs';

export const decks = [
  { name: 'Cloud Café', x: 21, y: 30, door: 22, z: 56, act: 'Sip tea' },
  { name: 'Sky Lounge', x: -42, y: 62, door: -44, z: 79, act: 'Dance' },
  { name: 'Studio', x: 63, y: 60, door: 54, z: 56, act: 'Relax' },
  { name: 'Penthouse', x: -84, y: 66, door: -84, z: 79, act: 'Relax' },
];
export const deckZ = 76;
export function motor(kind: string, color = pink) {
  const b = new Toys(),
    l = new Toys(),
    bike = kind === 'Scooter';
  const w = bike ? 0.34 : 1.65,
    d = bike ? 1.5 : 3.18;
  b.box(color, 0, 0.48, 0, w, 0.42, d);
  if (bike) {
    b.box(ink, 0, 0.77, -0.16, 0.41, 0.19, 0.82);
    b.box(color, 0, 1, 0.58, 0.18, 0.84, 0.16);
    b.box(ink, 0, 1.35, 0.58, 0.82, 0.09, 0.09);
  } else {
    b.box(ink, 0, 0.85, -0.2, 1.41, 0.41, 1.81);
    b.box(color, 0, 1.08, -0.2, 1.53, 0.09, 1.9);
  }
  for (const s of [-1, 1]) {
    for (const k of bike ? [0] : [-1, 1]) {
      b.bar(
        ink,
        [(bike ? 0 : k * 0.75) - 0.115, 0.31, s * d * 0.31],
        [(bike ? 0 : k * 0.75) + 0.115, 0.31, s * d * 0.31],
        0.3,
        1,
        12,
      );
    }
    l.box(s > 0 ? cream : pink, 0, bike ? 1.2 : 0.59, s * d * 0.5, w * 0.89, 0.11, 0.06);
  }
  const g = new T.Group();
  g.add(mesh(b), mesh(l, true));
  return g;
}
export function life(root: T.Scene, small: boolean) {
  const b = new Toys(),
    l = new Toys();
  for (const [i, v] of decks.entries()) {
    const { x, y } = v,
      z = deckZ,
      c = [mint, pink, gold, '#ab81ff'][i];
    b.box('#31265a', x, y / 2, 83, 13.4, y, 4.6);
    for (let floor = 4; floor < y - 1.5; floor += 3.1) {
      b.box('#544597', x, floor, 83, 13.7, 2.4, 4.8);
      for (let w = -3; w <= 3; w++) {
        l.box((w + Math.round(floor)) % 3 ? c : gold, x + w * 1.78, floor + 0.3, 80.54, 1.44, 0.66, 0.09);
      }
      l.box(c, x, floor - 1, 80.54, 13.65, 0.07, 0.07);
    }
    for (const side of [-1, 1]) {
      b.box(ink, x + side * 6, y / 2, 82, 1.4, y, 2);
      l.box(c, x + side * 6, y / 2, 80.98, 0.13, y, 0.1);
    }
    b.box(ink, x, y - 0.35, z, 18, 0.7, 15);
    b.box('#ad8297', x, y - 0.04, z, 17.7, 0.08, 14.7);
    l.box(c, x, y - 0.27, z, 18.1, 0.12, 15.1);
    b.box(ink, x, y + 2.4, z + 7, 18, 4.8, 0.38);
    for (const s of [-1, 1]) {
      b.box(ink, x + s * 8.7, y + 1.5, z, 0.25, 3, 14);
      l.box(c, x + s * 8.7, y + 3, z, 0.35, 0.1, 14);
      b.drum('#60385b', x + s * 7, y + 0.6, z - 5, 0.65, 1.2);
      for (let j = 0; j < 6; j++)
        b.puff('#35b78b', x + s * 7 + 0.52 * Math.sin(j), y + 1.5, z - 5 + 0.52 * Math.cos(j), 0.42, 0.83, 0.42);
      b.box(c, x + s * 5, y + 0.45, z - 1, 2.5, 0.9, 3.7);
      b.box(ink, x + s * 6, y + 1.1, z - 1, 0.55, 1.2, 3.7);
      b.drum('#f7cd9a', x + s * 3.1, y + 0.66, z - 1, 0.86, 0.15);
      b.drum(ink, x + s * 3.1, y + 0.28, z - 1, 0.16, 0.6);
      b.drum(cream, x + s * 3.1, y + 0.89, z - 1, 0.16, 0.32);
    }
    l.box(c, x, y + 1, z - 7, 18, 0.07, 0.08);
    b.box(ink, x, y + 0.52, z + 4.9, 10, 1.04, 1.7);
    l.box(c, x, y + 1.1, z + 4.9, 10.1, 0.12, 1.81);
    if (i !== 1) {
      b.box(ink, x, y + 5, z, 18, 0.29, 14.6);
      for (let j = -3; j <= 3; j++) l.box(c, x + j * 2.48, y + 4.81, z, 0.07, 0.08, 14.15);
      for (const side of [-1, 1]) {
        b.box(ink, x + side * 8.64, y + 3.1, z - 6.84, 0.36, 3.75, 0.36);
        b.box('#624678', x + side * 7.26, y + 1.95, z + 5.84, 2.38, 3.9, 1.87);
        for (let j = 0; j < 4; j++) l.box(c, x + side * 7.26, y + 0.52 + j * 0.93, z + 4.87, 2.1, 0.055, 0.08);
      }
    }
    b.drum('#713769', x, y + 0.018, z, 2.12, 0.04, 1, 32);
    l.drum(c, x, y + 0.041, z, 1.87, 0.01, 1, 32);
    b.drum('#3a2456', x, y + 0.051, z, 1.81, 0.013, 1, 32);
    if (i >= 2) {
      b.box(cream, x, y + 1.27, z + 4.7, 4, 0.3, 2.9);
      for (const k of [-1, 1]) b.puff(c, x + k, y + 1.55, z + 5.5, 0.78, 0.23, 0.49);
    } else for (let k = -4; k <= 4; k++) b.drum(k % 2 ? pink : gold, x + k, y + 1.5, z + 4.9, 0.14, 0.7);
    const label = sign(v.name.toUpperCase(), x, y + 3, z + 6.76, 8, 1.32);
    label.rotation.y = Math.PI;
    root.add(label);
    l.drum(c, v.door, 0.04, v.z, 1.25, 0.08);
    const entry = sign(v.name.toUpperCase(), v.door, 2.7, v.z, 4, 0.7);
    entry.rotation.y = Math.PI;
    root.add(entry);
  }
  // Beach promenade beyond the eastern road
  b.box('#eab18b', 155, -0.51, 0, 20, 1, 106);
  for (let j = -3; j <= 3; j++) {
    const z = j * 14;
    b.drum(cream, 155, 1.4, z, 0.08, 2.8);
    b.drum(j % 2 ? pink : mint, 155, 2.83, z, 2.5, 0.79, 0.08, 10);
    for (const k of [-1, 1]) b.box(cream, 155, 0.32, z + k, 3, 0.35, 0.81);
  }
  root.add(mesh(b), mesh(l, true));
  const traffic = Array.from({ length: small ? 8 : 16 }, (_, i) => {
    const car = motor('Roadster', [mint, pink, gold, cream][i % 4]);
    root.add(car);
    return car;
  });
  const pets = Array.from({ length: 6 }, (_, i) => {
    const coat = i % 2 ? '#ad5c29' : '#ecbd88',
      a = new Toys();
    a.puff(coat, 0, 0.52, 0, 0.28, 0.29, 0.55, true);
    a.puff(coat, 0, 0.8, 0.41, 0.28, 0.27, 0.3, true);
    a.puff(cream, 0, 0.71, 0.68, 0.16, 0.1, 0.13);
    for (const k of [-1, 1]) {
      a.puff(ink, k * 0.13, 0.88, 0.62, 0.038, 0.046, 0.04);
      a.puff('#623046', k * 0.23, 0.85, 0.39, 0.093, 0.23, 0.124);
    }
    const dog = mesh(a);
    const legs = Array.from({ length: 4 }, (_, k) => {
      const leg = new Toys();
      leg.box(coat, 0, -0.2, 0, 0.11, 0.46, 0.13);
      const foot = mesh(leg);
      foot.position.set(k % 2 ? 0.15 : -0.15, 0.45, k < 2 ? 0.28 : -0.28);
      dog.add(foot);
      return foot;
    });
    const tail = new Toys();
    tail.box(coat, 0, 0.14, -0.12, 0.08, 0.36, 0.09, 0, -0.65);
    const wag = mesh(tail);
    wag.position.set(0, 0.59, -0.43);
    dog.add(wag);
    root.add(dog);
    return { dog, legs, wag };
  });
  const birds = Array.from({ length: small ? 7 : 16 }, () => {
    const g = new T.Group();
    for (const s of [-1, 1]) {
      const a = new Toys();
      a.bar(cream, [0, 0, 0], [s * 0.69, 0.21, -0.18], 0.064, 0.12);
      g.add(mesh(a));
    }
    root.add(g);
    return g;
  });
  const drops = new Float32Array((small ? 360 : 1200) * 6);
  for (let i = 0; i < drops.length; i += 6) {
    drops[i] = drops[i + 3] = Math.random() * 35 - 17.5;
    drops[i + 1] = Math.random() * 16;
    drops[i + 2] = drops[i + 5] = Math.random() * 35 - 17.5;
  }
  const attr = new T.BufferAttribute(drops, 3);
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', attr),
    new T.LineBasicMaterial({ color: '#a9eaff', transparent: true, opacity: 0.56 }),
  );
  rain.frustumCulled = false;
  root.add(rain);
  const stage = new T.PointLight(pink, 80, 17);
  stage.position.set(0, 4, -55);
  root.add(stage);
  const confetti = new Toys();
  for (let i = 0; i < 220; i++)
    confetti.box(
      [gold, mint, pink][i % 3],
      Math.sin(31 * i) * 13,
      2 + (i % 12),
      -55 + Math.cos(i) * 6,
      0.12,
      0.25,
      0.06,
      i,
      i,
    );
  const sparks = mesh(confetti, true);
  root.add(sparks);
  return (ms: number, dt: number, camera: T.Camera, storm: number) => {
    const t = ms * 0.001;
    stage.color.setHSL((t * 0.23) % 1, 0.92, 0.65);
    stage.position.x = 5 * Math.sin(t * 1.7);
    sparks.visible = !!today(ms).festival || t % 90 < 24;
    sparks.position.y = Math.sin(t * 1.3) * 2;
    traffic.forEach((car, i) => {
      const dir = i % 2 ? 1 : -1,
        u = (t * 7 + i * 41) % 748;
      const x = 115 + dir * 2,
        z = 72 + dir * 2;
      if (u < 230) car.position.set(((u - 115) * x) / 115, 0, z);
      else if (u < 374) car.position.set(x, 0, ((302 - u) * z) / 72);
      else if (u < 604) car.position.set(((489 - u) * x) / 115, 0, -z);
      else car.position.set(-x, 0, ((u - 676) * z) / 72);
      car.position.x *= dir;
      car.rotation.y = (u < 230 ? Math.PI / 2 : u < 374 ? Math.PI : u < 604 ? -Math.PI / 2 : 0) * dir;
    });
    pets.forEach(({ dog, legs, wag }, i) => {
      const a = t * 0.073 + i * 2.3,
        v = Math.cos(a);
      dog.position.set(Math.sin(a) * 27 + (i % 2 ? 38 : -38), 0, (i < 3 ? 1 : -1) * (47 + Math.sin(a * 3) * 1.45));
      dog.rotation.y = Math.atan2(v * 27, Math.cos(a * 3) * 4.35 * (i < 3 ? 1 : -1));
      legs.forEach(
        (foot, k) => (foot.rotation.x = Math.sin(t * 10 + i) * 0.72 * Math.abs(v) * (k === 0 || k === 3 ? 1 : -1)),
      );
      wag.rotation.y = Math.sin(t * 12);
    });
    birds.forEach((g, i) => {
      const a = t * (0.12 + i * 0.002) + i * 2.1;
      g.position.set(46 * Math.sin(a) + Math.cos(i) * 17, 8 + (i % 6) + 3 * Math.sin(a * 2), 26 * Math.cos(a));
      g.rotation.y = Math.atan2(46 * Math.cos(a), -26 * Math.sin(a));
      g.children.forEach(
        (w, k) =>
          (w.rotation.z = (k ? 1 : -1) * (0.16 + Math.sin(t * 6 + i) * 0.66 * Math.max(0, Math.cos(a * 3)))),
      );
    });
    rain.visible = storm > 0.1;
    if (rain.visible) {
      rain.position.copy(camera.position);
      for (let i = 0; i < drops.length; i += 6) {
        drops[i + 1] = (drops[i + 1] + 16 - dt * 13) % 16;
        drops[i + 4] = drops[i + 1] + 0.56;
      }
      attr.needsUpdate = true;
    }
  };
}
