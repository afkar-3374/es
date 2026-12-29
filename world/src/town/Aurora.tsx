import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import * as T from 'three';
import { world } from '../world/state';
import { Toys } from './Toys';
import { Board } from './Bay';
import { phone, townTime } from './client';
import { go } from './zityLayout';

const mint = '#58fff1',
  rose = '#ff65c9',
  gold = '#ffcc68',
  ink = '#161a46';
type P = [number, number, number];
function garden(b: Toys, x: number, z: number, h: number) {
  const bend = 1.35 * Math.sin(x);
  b.bar('#683157', [x, 0, z], [x + bend * 0.22, h * 0.55, z], 0.31, 0.7);
  b.bar('#a35253', [x + bend * 0.22, h * 0.55, z], [x + bend, h, z], 0.22, 0.73);
  x += bend;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + h,
      r = i % 2 ? 3.9 : 2.8;
    const v = (j: number, s: number): P => [
      x + r * j * Math.cos(a) + s * Math.sin(a),
      h + Math.sin(j * 3.5) * 1.2 - j * (i % 3) * 0.68 - Math.abs(s) * 0.51,
      z + r * j * Math.sin(a) - s * Math.cos(a),
    ];
    for (let j = 0; j < 5; j++) {
      const t = j / 5,
        u = t + 0.2;
      for (const side of [-1, 1])
        b.quad(
          ['#087873', '#1a9c69', '#7fc74e', '#12445a'][(i + Number(side > 0)) % 4],
          v(t, 0),
          v(u, 0),
          v(u, side * Math.sin(u * Math.PI) * 0.48),
          v(t, side * Math.sin(t * Math.PI) * 0.48),
        );
    }
  }
}
function build() {
  const b = new Toys(),
    lights = new Toys(),
    walls: number[][] = [];
  const tower = (x: number, z: number, h: number, w: number, i: number) => {
    const accent = [mint, rose, gold, '#879aff'][i % 4],
      glass = ['#303575', '#263465', '#552f7c', '#204579'][i % 4];
    const rounded = i % 3 === 0;
    const part = (g: Toys, c: string, y: number, height: number, r: number) =>
      rounded ? g.drum(c, x, y, z, r, height, 1, 16) : g.box(c, x, y, z, r * 2, height, r * 2);
    part(b, glass, h * 0.5, h, w);
    walls.push([x, h / 2, z, w, h / 2, w]);
    for (let j = 3; j < h - 1; j += 2.8) {
      part(b, '#151d53', j, 0.52, w + 0.14);
      if (j % 14 < 3) part(lights, accent, j + 0.34, 0.15, w + 0.16);
      if (!rounded)
        for (let k = -3; k <= 3; k++) {
          const seed = Math.sin(7.4 * j + x * 2.77 + k * 56.2);
          const left = x + (k - 0.35) * w * 0.246,
            right = left + w * 0.17,
            front = z + w + 0.05;
          lights.quad(
            seed > 0.62 ? gold : seed > 0.24 ? accent : seed > -0.35 ? '#447ac2' : '#383575',
            [left, j + 0.68, front],
            [right, j + 0.68, front],
            [right, j + 2, front],
            [left, j + 2, front],
          );
        }
    }
    for (const side of [-1, 1]) {
      const edge = x + side * (w - 0.22);
      lights.box(accent, edge, h * 0.52, z + (rounded ? 0 : w + 0.12), 0.33, h * 0.96, 0.35);
    }
    part(lights, accent, h, 0.42, w + 0.29);
    part(b, ink, h + 1.9, 3.4, w * 0.83);
    part(lights, mint, h + 3.65, 0.32, w * 0.84);
    if (i % 2 === 1) {
      b.drum(glass, x, h + 6, z, w * 0.42, 5, 0.69);
      lights.drum(accent, x, h + 12, z, 0.32, 10, 0.16, 8);
      lights.puff(gold, x, h + 17, z, 0.38);
    }
  };
  for (let i = 0; i < 13; i++) tower((i - 6) * 23, -169, 24 + ((i * 29) % 44), 8 + (i % 3), i);
  for (let i = 0; i < 11; i++) if (i !== 5) tower((i - 5) * 25, -129, 14 + ((i * 17) % 29), 8, i + 1);
  for (let i = 0; i < 5; i++) {
    const y = i * 19,
      r = 10 - i * 1.72;
    b.drum('#314091', 0, y + 10, -138, r, 20, 0.86, 12);
    for (let j = 1; j <= 6; j++)
      lights.drum(
        j === 6 ? rose : mint,
        0,
        y + 3 * j,
        -138,
        r * (1 - 0.021 * j) + 0.11,
        j === 6 ? 0.65 : 0.18,
        1,
        12,
      );
  }
  for (const side of [-1, 1]) lights.bar(mint, [side * 10, 0, -137], [side * 2, 102, -137], 0.59, 0.3);
  b.drum(ink, 0, 65, -138, 8, 6, 1.75, 32);
  for (const y of [64, 67, 69]) lights.drum(y === 69 ? rose : mint, 0, y, -138, 14.4, 0.58, 1, 40);
  lights.drum(mint, 0, 105, -138, 1, 19, 0.08);
  lights.puff('#ffedc1', 0, 115, -138, 0.84);
  // Waterfront paving and a continuous walking path around the lagoon.
  for (const z of [-10, -110]) {
    b.box('#553e76', 0, 0.02, z, 300, 0.06, 20);
    for (let i = -49; i <= 49; i++) {
      b.box(i % 2 ? '#b57f97' : '#c3909e', i * 3, 0.055, z, 2.95, 0.025, 19.9);
      if (i % 4 === 0) {
        garden(b, i * 3, z === -10 ? -16 : -104, 7 + Math.cos(i) * 1.4);
      }
    }
    for (const sign of [-1, 1])
      lights.box(sign === 1 ? gold : mint, 0, 0.079, z + sign * 8.5, 299, 0.02, 0.1);
  }
  b.box('#6f466a', 100, 0.03, -60, 12, 0.07, 80);
  for (const sign of [-1, 1]) {
    lights.box(mint, 100 + sign * 5.5, 0.08, -60, 0.16, 0.05, 80);
    for (let j = 0; j < 10; j++) {
      const x = 100 + sign * 5,
        z = -24 - j * 8;
      b.drum(ink, x, 1.5, z, 0.09, 3);
      lights.drum(gold, x, 3.3, z, 0.18, 0.76);
    }
  }
  b.box('#644c7d', 0, 0.012, 9, 300, 0.065, 18);
  for (let i = -49; i <= 49; i++) {
    b.box(i % 2 ? '#947ba0' : '#8c7197', i * 3, 0.051, 9, 2.92, 0.019, 17.8);
    lights.box(i % 3 === 0 ? mint : gold, i * 3, 0.075, 13, 2.86, 0.05, 0.095);
  }
  for (const x of [-19, 6, 25, 40, 55, 70, 85, 100, 115]) garden(b, x, 1, 7 + Math.cos(x) * 2);
  for (let i = 0; i < 7; i++) {
    const x = 32 + i * 10;
    b.box(ink, x, 2, 6, 8, 4, 6);
    b.box('#415a99', x, 1.8, 2.98, 7, 3, 0.1);
    lights.box(i % 2 ? rose : mint, x, 3.8, 6, 8.3, 0.2, 6.4);
    walls.push([x, 2, 6, 4, 2, 3]);
  }
  for (const x of [-9, 1, -11.7]) {
    b.drum(ink, x, 1, -4, 0.08, 2);
    lights.drum(mint, x, 1.05, -4, 0.1, 0.21);
  }
  // Lighthouse on the far headland.
  for (let i = 0; i < 6; i++)
    b.drum(i % 2 ? '#e5486a' : '#fff3ca', 85, 2 + i * 4, -106, 4 - i * 0.41, 4, 0.9);
  b.drum(ink, 85, 24, -106, 3, 0.8);
  lights.drum(gold, 85, 25.5, -106, 1.7, 2.5);
  b.drum('#b32965', 85, 28, -106, 2.8, 2.6, 0.08);
  return { geo: b.packed(), neon: lights.packed(), walls };
}
function ferry() {
  const b = new Toys();
  b.box(ink, 0, 0.55, 0, 11, 1.2, 3.4);
  b.box(gold, 0, 1.1, 0, 11.1, 0.18, 3.5);
  b.box('#9d5946', 0, 2, 0, 8, 1.7, 3);
  for (let j = -3; j <= 3; j++) b.box('#ffe392', j, 2, 0, 0.83, 1.24, 3.07);
  b.box(ink, 0, 3, 0, 9, 0.37, 3.8);
  b.box(rose, 0, 3.2, 0, 8.9, 0.09, 3.7);
  for (const s of [-1, 1]) b.box(ink, s * 6, 1, 0, 2.5, 0.86, 3.35, 0, 0, s * 0.43);
  return b.packed();
}
function Waterfront() {
  const { geo, neon, walls } = useMemo(build, []);
  const boat = useMemo(ferry, []),
    craft = useRef<T.Mesh>(null);
  useFrame(() => {
    const t = townTime() / 1000,
      a = t * 0.047;
    if (craft.current) {
      craft.current.position.set(
        -22 + 80 * Math.sin(a),
        -0.34 + Math.sin(t * 1.4) * 0.12,
        -60 + 15 * Math.cos(a),
      );
      craft.current.rotation.set(0.035 * Math.sin(t), Math.atan2(15 * Math.sin(a), 80 * Math.cos(a)), 0);
    }
  });
  return (
    <group position={[1480, 0, 1760]} name="Aurora Quay">
      <mesh geometry={geo} castShadow receiveShadow>
        <meshLambertMaterial vertexColors side={T.DoubleSide} emissive="#241537" />
      </mesh>
      <mesh geometry={neon}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh ref={craft} geometry={boat}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {walls.map(([x, y, z, a, b, c], i) => (
          <CuboidCollider key={i} position={[x, y, z]} args={[a, b, c]} />
        ))}
      </RigidBody>
      <Board
        at={[-11.7, 1.87, -4]}
        title="Sky tour"
        sub="Panoramic camera"
        w={1.7}
        use={() => phone('Camera')}
      />
      <Board
        at={[-9, 1.87, -4]}
        title="Zity Central"
        sub="Fast travel  ↗"
        w={3.6}
        use={() => go('central')}
      />
      <Board
        at={[1, 1.87, -4]}
        title="Metro  →"
        sub="Station  •  18 m"
        w={3.6}
        use={() => window.dispatchEvent(new Event('metro-open'))}
      />
      {['Market', 'Garage', 'Bank', 'Camera', 'Play', 'City', 'Friends'].map((app, i) => (
        <Board
          key={app}
          at={[32 + i * 10, 2, 2.85]}
          title={app==='City'?'Explore':app}
          sub="Aurora promenade"
          w={5}
          flip
          use={() => phone(app)}
        />
      ))}
    </group>
  );
}
export function Aurora() {
  const [active, set] = useState(false);
  useFrame(() => {
    const p = world.dismountAt ?? world.player;
    const near = Math.hypot(p.x - 1480, p.z - 1700) < (active ? 570 : 495);
    if (near !== active) set(near);
  });
  return active ? (
    <>
      <Waterfront />
    </>
  ) : null;
}
