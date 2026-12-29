import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { Board } from './Bay';
import { Toys } from './Toys';
import { Lamp } from '../world/Lamps';
import { phone, scene } from './client';
import { move, travelAllowed } from './travel';
import type { Place } from './city.mjs';

type Box = [number, number, number, number, number, number];
const ivory = '#fff2da',
  ink = '#16324a',
  gold = '#ffb64e',
  mint = '#70efd7';
function premises(p: Place) {
  const b = new Toys(),
    walls: Box[] = [],
    a = p.color;
  function solid(color: string, ...d: Box) {
    b.box(color, ...d);
    walls.push(d);
  }
  // Keep the central lane clear for the entrance and recovery point.
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 4; j++)
      b.box((i + j) % 2 ? '#c4c9c5' : '#d7dad3', i * 1.6, 0.02, 7.8 + j * 1.6, 1.57, 0.04, 1.57);
  for (const side of [-1, 1]) {
    b.box(a, side * 2.48, 0.052, 10.2, 0.12, 0.026, 6.4);
    b.box(ink, side * 6.32, 0.24, 11.24, 1.24, 0.48, 4.45);
    for (let j = -2; j <= 2; j++) {
      b.puff('#2b845e', side * 6.32, 0.64, 11.24 + j * 0.84, 0.65, 0.43, 0.59);
      b.puff(j % 2 ? gold : '#fe7882', side * 6.27, 1.02, 11.24 + j * 0.84, 0.19, 0.18, 0.2);
    }
  }
  solid('#d9d6c6', 0, 0.04, 0, 16, 0.08, 14);
  solid(ivory, 0, 3.9, -7, 16, 7.8, 0.22);
  solid(ink, 0, 7.95, 0, 16.6, 0.24, 14.5);
  for (const s of [-1, 1]) {
    solid(a, s * 8, 4, 0, 0.18, 8, 14);
    solid(a, s * 5.2, 1.95, 7, 5.6, 3.9, 0.24);
    solid(ink, s * 5.2, 4.5, 7, 5.6, 1.12, 0.24);
    for (let j = 0; j < 3; j++) {
      b.box('#23546e', s * (3.42 + j * 1.74), 2, 7.14, 1.55, 2.35, 0.1);
      b.box('#9fefff', s * (3.42 + j * 1.74), 2.95, 7.21, 1.46, 0.18, 0.04);
    }
    for (const x of [2.5, 7.85]) b.box(ink, x * s, 6.18, 7, 0.28, 4, 0.26);
    b.box(mint, s * 4.42, 7.97, 7.3, 7, 0.11, 0.14);
    b.drum('#995342', s * 6, 0.59, 8, 0.57, 1.17, 0.82);
    b.puff('#35945c', s * 6, 1.57, 8, 0.8, 0.84, 0.7);
    for (let j = 0; j < 3; j++) b.box('#ffefb2', s * 2.2, 3.76, -4.6 + j * 4, 0.24, 0.09, 2.25);
  }
  solid(a, 0, 4.02, 7.7, 16.7, 0.26, 1.68);
  solid(ivory, -1.45, 3.94, 0, 13.1, 0.2, 14);
  solid(ivory, 6.55, 3.94, -5.75, 2.9, 0.2, 2.5);
  solid(ivory, 6.55, 3.94, 5.35, 2.9, 0.2, 3.3);
  solid(a, 0, 4.56, 6.92, 16, 1, 0.21);
  // Mid landing and stair opening. Treads remain below the walker step height.
  for (let i = 0; i < 16; i++) {
    const h = (i + 1) * 0.2475;
    solid(i % 2 ? ink : '#31566d', 6.51, 0.08 + h / 2, 3.25 - i * 0.5, 2.71, h, 0.51);
    b.box(gold, 6.51, h + 0.08, 3.46 - i * 0.5, 2.65, 0.02, 0.046);
  }
  solid(ink, 5.08, 2, -0.52, 0.15, 4, 7.75);
  solid(a, 5.08, 4.5, -0.52, 0.14, 1, 7.75);
  for (const y of [0, 3.96]) {
    solid(ink, -6.44, y + 1.82, -5, 2.7, 3.65, 3.6);
    b.box('#99b6bd', -6.44, y + 1.55, -3.16, 2.22, 3, 0.1);
    b.box(ink, -6.44, y + 1.55, -3.1, 0.04, 3, 0.05);
    b.box(gold, -6.44, y + 3.2, -3.12, 2.34, 0.09, 0.06);
    for (let i = -1; i <= 1; i++) b.box('#5fc4de', i * 2.65, y + 2, -6.86, 2.36, 1.95, 0.06);
  }
  solid(a, 0, 0.61, -3.6, 5, 1.14, 1.4);
  b.box(ink, 0, 1.22, -3.6, 5.18, 0.1, 1.5);
  b.box(mint, 0, 0.96, -2.88, 4.9, 0.044, 0.04);
  b.box(ink, 1.62, 1.65, -3.65, 1, 0.78, 0.12);
  b.box('#8fffee', 1.62, 1.65, -3.56, 0.87, 0.6, 0.04);
  solid(ink, -1, 4.56, -2, 4.5, 1, 1.15);
  b.box(gold, -1, 5.1, -2, 4.62, 0.08, 1.25);
  for (const s of [-1, 1]) {
    const x = s * 3.1;
    if (p.kind === 'hotel' || p.kind === 'care') {
      solid(ivory, x, 0.52, 1.7, 1.86, 0.88, 3.25);
      b.box(a, x, 1, 2.2, 1.9, 0.18, 2.25);
      b.puff('#eeeaff', x, 1.1, 0.57, 0.8, 0.2, 0.4);
      if (p.kind === 'care') {
        b.box('#ec3e54', x, 1.12, 2, 0.86, 0.05, 0.25);
        b.box('#ec3e54', x, 1.12, 2, 0.25, 0.05, 0.86);
      }
    } else if (p.kind === 'industry' || p.kind === 'retail' || p.kind === 'produce') {
      solid(ink, x, 1.21, 1.42, 1, 2.35, 3.6);
      for (let k = 0; k < 3; k++)
        for (let j = -1; j <= 1; j++)
          b.box([gold, mint, a][k], x, 0.55 + k * 0.7, 1.42 + j * 1.12, 1.13, 0.58, 1.03);
    } else if (p.kind === 'rescue') {
      solid(a, x, 0.65, 1.7, 1.88, 1.05, 3.5);
      b.box(ink, x, 1.43, 1.5, 1.7, 0.76, 1.8);
      b.box(mint, x, 0.8, 3.46, 1.72, 0.17, 0.08);
    } else {
      for (const z of [0.12, 2.66]) {
        solid(ink, x, 0.56, z, 2, 0.92, 0.9);
        b.box(p.kind === 'food' ? ivory : gold, x, 1.04, z, 2.11, 0.06, 1);
        b.box(a, x, 0.47, z + 0.88, 1.15, 0.85, 0.6);
        if (p.kind === 'study') b.box('#5986a1', x, 1.35, z, 0.8, 0.58, 0.06);
        if (p.kind === 'food') b.drum('#fb6a4c', x, 1.18, z, 0.23, 0.24);
      }
    }
  }
  if (p.kind === 'cinema') {
    b.box(ink, 0, 5.91, -6.72, 8, 3, 0.14);
    b.box('#60a8db', 0, 5.91, -6.6, 7.72, 2.8, 0.08);
  }
  if (['port', 'warehouse', 'factory'].includes(p.id))
    for (let i = -1; i <= 1; i++) b.box(i === 0 ? gold : a, i * 5.5, 1.48, -11, 5.2, 3, 3.3);
  if (p.kind === 'produce')
    for (let i = -5; i <= 5; i++)
      for (let j = 0; j < 3; j++) b.puff('#40934c', i * 1.22, 0.45, -9 - j * 1.35, 0.6, 0.63, 0.58);
  return { geo: b.bake(), walls };
}
export function Building({ p, dark }: { p: Place; dark: boolean }) {
  const { geo, walls } = useMemo(() => premises(p), [p]);
  const open = () => phone('City', undefined, p.id);
  const lift = useRef<{
    at: Vector3;
    yaw: number;
    pitch: number;
    elapsed: number;
    from: number;
    to: number;
  } | null>(null);
  function useLift(up: boolean) {
    if (!travelAllowed() || world.freeCam || scene.room || Math.abs(world.player.y - p.y - (up ? 0 : 4)) > 1)
      return;
    const from = p.y + (up ? 0.08 : 4.04),
      to = p.y + (up ? 4.04 : 0.08);
    lift.current = {
      at: new Vector3(p.x - 6.44, from + 1.55, p.z - 2.48),
      yaw: Math.PI,
      pitch: 0,
      elapsed: 0,
      from,
      to,
    };
    world.freeCam = lift.current;
  }
  useFrame((_, dt) => {
    const l = lift.current;
    if (!l || l !== world.freeCam) return;
    const t = Math.min(1, (l.elapsed += dt) / 1.65);
    l.at.y = l.from + 1.55 + (l.to - l.from) * t * t * (3 - 2 * t);
    if (t === 1) {
      move(l.at.x, l.to + 0.15, p.z - 1.83, Math.PI);
      lift.current = null;
    }
  });
  return (
    <group name={'Venue ' + p.id} position={[p.x, p.y, p.z]}>
      <mesh geometry={geo} receiveShadow castShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {walls.map(([x, y, z, w, h, d], i) => (
          <CuboidCollider key={i} position={[x, y, z]} args={[w / 2, h / 2, d / 2]} />
        ))}
      </RigidBody>
      <Board at={[0, 5.18, 7.25]} title={p.name} sub="OPEN • 2 FLOORS" w={7.6} use={open} />
      <Board at={[0, 1.98, -2.85]} title={p.service} sub="CITY SERVICES" w={3.4} use={open} />
      <Board at={[-1, 5.8, -1.42]} title={p.name} sub="UPPER FLOOR" w={3.5} use={open} />
      {[true, false].map((up) => (
        <Board
          key={String(up)}
          at={[-6.44, up ? 1.7 : 5.66, -3]}
          title={up ? 'Lift up' : 'Lift down'}
          sub={up ? 'LEVEL 2' : 'LOBBY'}
          w={2.05}
          use={() => useLift(up)}
        />
      ))}
      <Lamp position={[0, 3.44, 0]} color="#ffe8bc" intensity={dark ? 0 : 25} distance={11} />
    </group>
  );
}
