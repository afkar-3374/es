import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { site, ground } from './island';
import { Board } from './Bay';
import { phone } from './client';
import { Toys } from './Toys';
import { useFigure } from './Figure';
import { advanceMetro, railRide, railTime } from './metroRide';
import { tracks, platformAt, type Track } from './railSpace';
import { trainAt, connections } from './rail.mjs';
import { move, travelAllowed } from './travel';

const navy = '#142639',
  ivory = '#f6f2df',
  yellow = '#ffc34f',
  steel = '#718795';
const open = () => phone('Explore', undefined, 'Zity Metro');
export function platform(id: string, t: Track) {
  if (!travelAllowed()) return;
  const u = id === t.a ? 0 : t.length;
  move(t.x + u * t.c + 4.3 * t.s, t.y, t.z - u * t.s + 4.3 * t.c, t.yaw + 0.67, -0.11);
  phone('');
}
function tunnel(t: Track) {
  const b = new Toys(),
    n = t.length / 2;
  for (const side of [-1, 1]) {
    b.box(steel, n, -0.08, side * 0.86, t.length + 26, 0.16, 0.16);
    b.box('#263947', n, 2, side * 3, t.length - 26, 5.4, 0.28);
    b.box(t.color, n, 1.6, side * 2.85, t.length - 26, 0.22, 0.08);
  }
  b.box('#172435', n, 4.6, 0, t.length + 28, 0.3, 12);
  b.box('#233340', n, -0.42, 0, t.length + 28, 0.4, 10);
  for (let i = 14; i < t.length - 13; i += 12) {
    b.box('#495c68', i, -0.15, 0, 0.5, 0.16, 4);
    b.box('#fff2bc', i, 3.8, -2.75, 4, 0.1, 0.1);
    b.box('#87fff3', i, 3.8, 2.75, 4, 0.1, 0.1);
    b.box(steel, i, 2.1, -2.8, 0.16, 4.7, 0.18);
  }
  for (const x of [0, t.length]) {
    b.box('#c2cfce', x, 0.01, 3.72, 26, 0.4, 4.2);
    b.box('#384e60', x, 1.9, -3, 26, 5, 0.32);
    b.box(t.color, x, 1.3, -2.8, 26, 0.4, 0.1);
    b.box(navy, x, 2.1, 5.8, 26, 4.7, 0.25);
    b.box(t.color, x, 2.55, 5.65, 26, 0.35, 0.14);
    for (const sign of [-1, 1]) {
      b.box(navy, x + sign * 13, 2, 4.4, 0.3, 5, 3);
      if ((x === 0) === (sign === -1)) b.box('#263947', x + sign * 13, 2, 0, 0.3, 5, 6);
    }
    for (let i = -12; i <= 12; i += 3) {
      b.box(steel, x + i, 2, 5.5, 0.09, 4, 0.2);
      b.box(ivory, x + i, 4.37, 2, 2.5, 0.1, 0.25);
      b.box('#283c50', x + i, 1.94, -2.78, 0.05, 4.3, 0.08);
      b.box('#d9f0ef', x + i, 3.9, -2.76, 2.5, 0.08, 0.1);
      b.box('#455e70', x + i, 0.6, -2.76, 2.93, 0.64, 0.1);
      b.box('#689299', x + i, 0.215, 3.7, 0.025, 0.015, 4);
    }
  }
  return b.packed();
}
function station(t: Track) {
  const b = new Toys(),
    y = t.y > 0 ? 0 : 0.21;
  b.box('#edf2e7', 0, y - 0.11, 2, 25, 0.22, 0.82);
  b.box(yellow, 0, y + 0.02, 2.13, 25, 0.03, 0.13);
  for (let x = -12; x <= 12; x++) b.box(navy, x, y + 0.024, 1.8, 0.46, 0.025, 0.11);
  for (const sign of [-1, 1]) {
    const x = sign * 8;
    b.box(steel, x, y + 0.23, 4.95, 3, 0.38, 0.64);
    b.box(t.color, x, y + 0.48, 4.95, 3.2, 0.14, 0.75);
    b.box(navy, x, y + 0.88, 5.25, 3.2, 0.76, 0.12);
    b.box(navy, sign * 11.5, y + 1.4, 4.6, 0.65, 2.8, 1.25);
    b.box(yellow, sign * 11.5, y + 1.7, 3.96, 0.45, 0.14, 0.05);
  }
  return b.packed();
}
function cabin(color: string) {
  const b = new Toys();
  b.box(navy, 0, 0.12, 0, 14, 0.25, 3);
  b.box('#c5d4d6', 0, 0.26, 0, 13.9, 0.05, 2.95);
  b.box(color, 0, 3.23, 0, 14.1, 0.25, 3.12);
  for (const s of [-1, 1]) {
    b.box(ivory, 0, 3.04, s * 0.7, 13.5, 0.08, 0.17);
    b.box(navy, s * 6.9, 0.75, 0, 0.22, 1.04, 3);
    b.box(steel, s * 6.57, 1.23, 0, 0.55, 0.14, 1.64);
    b.box(navy, s * 6.6, 1.32, 0, 0.47, 0.08, 1.47);
    for (let i = -3; i <= 3; i++) b.box(i < 0 ? yellow : '#7efed6', s * 6.45, 1.375, i * 0.17, 0.1, 0.04, 0.12);
    b.box(color, s * 7, 1.21, 0, 0.09, 0.35, 3);
    b.box(navy, s * 6.9, 2.9, 0, 0.2, 0.46, 3);
    for (const h of [-1, 1]) {
      b.box(yellow, s * 7.03, 0.86, h * 0.98, 0.08, 0.25, 0.52);
      b.box(navy, s * 6.86, 1.9, h * 1.38, 0.23, 2.3, 0.22);
      b.box(steel, s * 4.4, 0, h * 1.12, 1.95, 0.35, 0.3);
    }
    for (const [x, w] of [
      [-5.97, 2],
      [0, 6],
      [5.97, 2],
    ]) {
      b.box(ivory, x, 0.87, s * 1.46, w, 1.19, 0.12);
      b.box(color, x, 1.26, s * 1.53, w, 0.28, 0.06);
      b.box(navy, x, 2.91, s * 1.46, w, 0.45, 0.14);
      for (const h of [-1, 1]) b.box(navy, x + h * (w / 2 - 0.08), 2.04, s * 1.46, 0.16, 1.58, 0.14);
    }
    b.box(navy, 0, 2.09, s * 1.46, 0.13, 1.46, 0.11);
    b.box('#275277', 0, 0.53, s * 1.07, 5.6, 0.48, 0.67);
    b.box(color, 0, 0.81, s * 1.07, 5.6, 0.13, 0.68);
    b.box('#4079a2', 0, 1.1, s * 1.38, 5.6, 0.71, 0.12);
    for (let i = -2; i <= 2; i++) {
      b.box(steel, i * 1.13, 0.87, s * 1.07, 0.04, 0.04, 0.62);
      b.box(yellow, i * 1.13, 2.58, s * 0.71, 0.05, 0.46, 0.05);
      b.box(yellow, i * 1.13, 2.35, s * 0.71, 0.26, 0.06, 0.06);
    }
    b.box(steel, 0, 2.8, s * 0.71, 11, 0.08, 0.08);
    for (const x of [-2.8, 2.8]) b.box(yellow, x, 1.57, s * 0.68, 0.08, 2.64, 0.08);
  }
  return b.packed();
}
function door(side: number, color: string) {
  const b = new Toys();
  for (const x of [-4, 4]) {
    const u = x + side * 0.49;
    b.box(color, u, 0.84, 0, 0.97, 1.18, 0.1);
    b.box(navy, u, 2.77, 0, 0.97, 0.49, 0.1);
    for (const s of [-1, 1]) b.box(navy, u + s * 0.44, 1.96, 0, 0.09, 1.27, 0.1);
    b.box('#a3eeec', u, 2.93, 0.07, 0.63, 0.065, 0.06);
  }
  return b.packed();
}
function Commuter({ index, t }: { index: number; t: Track }) {
  const figure = useFigure(index ? 3 : 6),
    walker = useRef<T.Group>(null);
  useFrame((_, dt) => {
    const { fraction, reverse, t: ms } = trainAt(t, railTime());
    const boarding = (reverse ? 1 : 0) === index;
    const u = Math.min(1, Math.max(0, (ms - (boarding ? 3800 : 1050)) / 2300));
    const k = boarding ? 1 - u : u;
    const atPlatform = k === 1;
    const end = reverse ? 1 : 0;
    const g = walker.current!;
    const shift = boarding ? 0 : Math.min(1, Math.max(0, (ms - 3350) / 3500));
    const outside = boarding ? Math.max(0, 1 - ms / 3800) : shift;
    g.visible = outside < 1;
    g.position.set(
      (atPlatform ? end : fraction) * t.length + (index ? 4 : -4) * (1 - outside),
      0.28,
      k * 3.7 + outside * 1.8,
    );
    g.rotation.y = outside > 0 ? (index ? 1 : -1) * (boarding ? 0.99 : -0.99) : boarding ? Math.PI : 0;
    g.scale.setScalar(0.87);
    figure.pose(dt, ms < 6900 ? 1.6 : 0, false, '');
  });
  return (
    <group ref={walker}>
      <primitive object={figure.root} />
    </group>
  );
}
function Shuttle({ t }: { t: Track }) {
  const car = useRef<T.Group>(null);
  const panels = useRef<(T.Mesh | null)[]>([]);
  const [shell, left, right, deck, rail] = useMemo(
    () => [cabin(t.color), door(-1, t.color), door(1, t.color), station(t), t.y < 0 ? tunnel(t) : null] as const,
    [t],
  );
  useFrame(() => {
    const { fraction, door } = trainAt(t, railTime());
    const train = car.current!;
    train.position.x = t.length * fraction;
    for (let i = 0; i < 2; i++) panels.current[i]!.position.x = (i ? 1 : -1) * door;
  });
  return (
    <group name={'Rail ' + t.id} position={[t.x, t.y, t.z]} rotation-y={t.yaw}>
      {rail && (
        <mesh geometry={rail}>
          <meshBasicMaterial vertexColors />
        </mesh>
      )}
      {[t.a, t.b].map((id, i) => (
        <group key={id} position-x={i * t.length}>
          <mesh geometry={deck}>
            <meshBasicMaterial vertexColors />
          </mesh>
          <Board
            title={site(id).name.toUpperCase()}
            sub={t.name + ' • ' + site(i ? t.a : t.b).name}
            at={[0, 3.35, -2.66]}
            w={5.8}
            use={open}
          />
          <Board
            title="EXIT ↑"
            sub="Street level"
            at={[0, 2.2, 5.34]}
            w={3}
            flip
            use={() => {
              if (travelAllowed()) {
                const d = site(id);
                move(d.x, ground(d.x, d.z) + 0.2, d.z, d.yaw);
              }
            }}
          />
        </group>
      ))}
      <group ref={car} name={'Metro ' + t.id}>
        <mesh geometry={shell}>
          <meshBasicMaterial vertexColors />
        </mesh>
        {[left, right].map((geo, i) => (
          <mesh
            key={i}
            name={'Sliding door ' + i}
            ref={(m) => {
              panels.current[i] = m;
            }}
            geometry={geo}
            position-z={1.6}
          >
            <meshBasicMaterial vertexColors />
          </mesh>
        ))}
        <mesh geometry={left} position-z={-1.55}>
          <meshBasicMaterial vertexColors />
        </mesh>
        <mesh geometry={right} position-z={-1.55}>
          <meshBasicMaterial vertexColors />
        </mesh>
      </group>
      {[0, 1].map((index) => (
        <Commuter key={index} t={t} index={index} />
      ))}
    </group>
  );
}
export function MetroNetwork({ active }: { active: string }) {
  const [link, set] = useState('');
  useFrame(() => {
    advanceMetro();
    const id = railRide.link || platformAt(world.dismountAt ?? world.player)?.t.id || '';
    if (id !== link) set(id);
  }, -1);
  return (
    <>
      {tracks
        .filter((t) => t.y > 0 || link === t.id)
        .map((t) => (
          <Shuttle key={t.id} t={t} />
        ))}
      {active
        .split(',')
        .filter((id) => id && connections(id).length)
        .map((id) => {
          const d = site(id);
          return (
            <group key={id} position={[d.x + 3, ground(d.x + 3, d.z - 4), d.z - 4]}>
              <mesh position-y={1.18}>
                <boxGeometry args={[0.18, 2.36, 0.18]} />
                <meshStandardMaterial color={navy} />
              </mesh>
              <Board at={[0, 2.35, 0.11]} title="Ⓜ METRO" sub={d.name + ' • Platforms'} w={2.8} use={open} />
            </group>
          );
        })}
    </>
  );
}
