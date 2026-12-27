import {Reef} from './Reef';
import { useState, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { phone, scene, useTown, townTime } from './client';
import { ground, roadPath, segments } from './island';
import { Creature } from './Wildlife';
import { Board } from './Bay';
import { Toys } from './Toys';
import { venues } from './venues';
import { useFigure } from './Figure';
import { Expedition } from '../world/Expedition';
import { quality } from '../world/quality';

const gold = '#ffd065',
  ink = '#173049',
  cream = '#fff0cd',
  wood = '#9c6040';
type Venue = keyof typeof venues;
function pavilion(site: Venue) {
  const b = new Toys();
  if (site === 'zoo') {
    for (let j = -1; j <= 1; j++) {
      const x = j * 6;
      for (let i = -2; i <= 2; i++) {
        b.box(wood, x + i * 1.4, 0.52, -4, 0.12, 1, 0.12);
        if (i !== 0) b.box(wood, x + i * 1.4, 0.52, 2, 0.12, 1, 0.12);
      }
      for (let z of [-4, 2]) for (let h of [0.35, 0.84]) b.box(cream, x, h, z, 5.8, 0.088, 0.09);
      for (const side of [-1, 1]) {
        b.box(wood, x + side * 2.8, 0.72, -1, 0.09, 0.12, 6);
        b.bar(wood, [x + side * 2.36, 0, -3], [x + side * 2.36, 2.55, -3], 0.13);
        b.puff('#38935a', x + side * 2.36, 2.58, -3, 0.92, 1.3, 0.92);
      }
      b.box('#41834c', x, 0.035, -1, 5.6, 0.07, 5.9);
    }
  } else if (site === 'stage') {
    b.box(ink, 0, 0.17, -0.85, 11, 0.34, 5);
    b.box('#291c4b', 0, 2.1, -3, 10, 4, 0.2);
    for (let i = -7; i <= 7; i++)
      b.box(i % 2 ? '#ff977d' : '#48d5c6', i * 0.57, 1.9, -2.8, 0.26, 1.5 + Math.sin(i * 4), 0.18);
    for (const x of [-4, 4]) {
      b.box(ink, x, 1.45, 0.8, 1.4, 2.2, 1.1);
      for (const h of [0.95, 1.98]) b.bar('#788698', [x, h, 1.29], [x, h, 1.44], 0.43);
    }
    for (let i = 0; i < 36; i++)
      for (let j = 1; j < 5; j++)
        b.puff(
          [gold, '#f4583e', cream, '#e17d39'][j - 1],
          Math.sin(i * 0.17453) * j * 0.42,
          0.05,
          4 + Math.cos(i * 0.17453) * j * 0.42,
          0.26,
          0.065,
          0.26,
        );
  } else {
    b.box(wood, 0, 0.05, 0, 7, 0.1, 6);
    b.box(cream, 0, 1.7, -3, 7, 3.4, 0.18);
    b.box('#9f3c28', 0, 3.56, 0, 7.65, 0.25, 6.8);
    for (const x of [-3.4, 3.4]) b.box(cream, x, 1.7, 0, 0.2, 3.4, 6);
    b.box(wood, -1.6, 0.4, -0.7, 2.6, 0.8, 3.6);
    b.box('#50b5ac', -1.6, 0.91, -0.5, 2.64, 0.22, 3.35);
    b.box(cream, -1.6, 1.13, -1.92, 2, 0.24, 0.67);
    b.box(wood, 2, 0.55, -1, 1.65, 1.1, 1.2);
    b.drum(gold, 2, 1.51, -1, 0.32, 0.71, 0.64);
  }
  return b.packed();
}
function Performer({ x }: { x: number }) {
  const figure = useFigure(x < 0 ? 2246 : 943);
  useFrame(({ clock }, dt) => {
    figure.pose(dt, 0, false, 'Dance');
    figure.root.position.y = 0.34 + Math.abs(Math.sin(clock.elapsedTime * 5 + x)) * 0.23;
    figure.root.rotation.y = 0.55 * Math.cos(clock.elapsedTime * 4 + x);
  });
  return (
    <group position={[x, 0, -0.5]}>
      <primitive object={figure.root} />
    </group>
  );
}
function VenueScene({ site }: { site: Venue }) {
  const { x, z } = venues[site],
    y = ground(x, z);
  const geo = useMemo(() => pavilion(site), [site]);
  const label = site === 'zoo' ? 'Valley Zoo' : site === 'stage' ? 'Neon Live' : 'Spark Stay';
  const booked = (useTown().me?.stay || 0) > townTime();
  return (
    <group name={label}>
      <group position={[x, y, z]}>
        <mesh geometry={geo}>
          <meshLambertMaterial vertexColors />
        </mesh>
        <Board
          at={[0, site === 'zoo' ? 3.6 : 4.25, -1]}
          title={label}
          sub={
            site === 'stage' ? 'DANCE • ONAM • LIVE' : site === 'zoo' ? 'SPOTTED DEER • ELEPHANT • GOAT' : 'MISTY HILLS'
          }
          use={() =>
            site === 'zoo' ? phone('Safari') : phone('Zity Life', undefined, site === 'stage' ? 'Stage' : 'Home')
          }
        />
        {site === 'stage' && (
          <>
            <Performer x={-1.5} />
            <Performer x={1.5} />
          </>
        )}
        {site === 'lodge' && (
          <Board
            at={[-1.6, 1.5, 0.4]}
            title={booked ? 'Rest here' : 'Book a stay'}
            sub="SPARK STAY"
            w={2}
            use={() => {
              if (!booked) return phone('Zity Life', undefined, 'Home');
              scene.gesture = 'Sleep';
              scene.until = performance.now() + 9000;
              phone('');
            }}
          />
        )}
      </group>
      {site === 'zoo' &&
        (['deer', 'elephant', 'goat'] as const).map((kind, i) => (
          <Creature
            key={kind}
            mode="zoo"
            animal={{ kind, x: x + (i - 1) * 6, z: z - 1, r: 1, seed: i + 9, scale: 0.95, site: 'wood' }}
          />
        ))}
    </group>
  );
}

// Sample a small number of passing vehicles on the closest road. Stay clear of intersections.
const lanes = segments.flatMap(([from, to]) => {
  const pts = roadPath(from, to);
  return pts.slice(1).flatMap((b, i) => {
    const a = pts[i],
      dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz);
    return len > 105 ? [{ x: a.x, z: a.z, dx: dx / len, dz: dz / len, len }] : [];
  });
});
function Passing({ lane, index }: { lane: (typeof lanes)[number]; index: number }) {
  const ref = useRef<T.Group>(null);
  const d = index % 2 ? 1 : -1,
    t = useRef(index * 43 + 50);
  useFrame((_, dt) => {
    const g = ref.current!,
      p = world.player;
    const speed = index < 2 ? 10 : 7;
    const a = (t.current % (lane.len - 50)) + 25,
      at = d > 0 ? a : lane.len - a;
    const x = lane.x + lane.dx * at + lane.dz * d * 2.2,
      z = lane.z + lane.dz * at - lane.dx * d * 2.2;
    const ahead = ((p.x - x) * lane.dx + (p.z - z) * lane.dz) * d;
    if (!(ahead > 0 && ahead < 8 && Math.hypot(x - p.x, z - p.z) < 8)) t.current += Math.min(dt, 0.1) * speed;
    g.visible = Math.hypot(x - p.x, z - p.z) < 98;
    if (g.visible) g.position.set(x, ground(x, z), z);
  });
  return (
    <group ref={ref} name="Passing traffic" rotation-y={Math.atan2(-lane.dz * d, lane.dx * d)}>
      <Expedition
        kind={(['jeep', 'truck', 'police', 'ambulance', 'fire'] as const)[index]}
        color={index ? '#b34724' : '#16836e'}
      />
    </group>
  );
}
export function LivingWorld() {
  const [venue, set] = useState<Venue>(),
    [lane, select] = useState<(typeof lanes)[number]>();
  const p = useTown().me,
    pet = p?.pets?.[p.companion ?? -1];
  const last = useRef(-1);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.4) return;
    last.current = clock.elapsedTime;
    const { x, z } = world.player;
    const near = scene.room
      ? undefined
      : (Object.keys(venues) as Venue[]).find((k) => Math.hypot(x - venues[k].x, z - venues[k].z) < 68);
    if (near !== venue) set(near);
    let best = 60,
      next;
    if (!scene.room)
      for (const l of lanes) {
        const t = Math.max(0, Math.min(l.len, (x - l.x) * l.dx + (z - l.z) * l.dz));
        const dist = Math.hypot(x - l.x - t * l.dx, z - l.z - t * l.dz);
        if (dist < best) {
          next = l;
          best = dist;
        }
      }
    if (next !== lane) select(next);
  });
  return (
    <>
      <Reef/>
      {venue && <VenueScene key={venue} site={venue} />}
      {pet && (
        <Creature
          key={pet.kind}
          mode="pet"
          animal={{
            site: 'garden',
            kind: pet.kind,
            x: 0,
            z: 0,
            r: 1,
            scale: townTime() - pet.born < 3600000 ? 0.54 : 1,
            seed: 37,
          }}
        />
      )}
      {lane &&
        [0, 1, 2, 3, 4].slice(0, quality.level === 0 ? 2 : 5).map((i) => <Passing key={i} index={i} lane={lane} />)}
    </>
  );
}
