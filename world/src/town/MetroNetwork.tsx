import { RigidBody, CuboidCollider } from '@react-three/rapier';
import { StationHall } from './StationHall';
import { RegionalWorld, Yard } from './RegionalWorld';
import { PlatformGates } from './PlatformGates';
import { permanentWay, stationShell, viaduct, gaugeHalf } from './railGeometry';
import { DistrictFinish } from './Surfaces';
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { ground, offshore } from './island';
import { site } from './rail.mjs';
import { Board } from './Bay';
import { Toys } from './Toys';
import { useFigure } from './Figure';
import { advanceMetro, chooseSeat, railRide, gatePosition } from './metroRide';
import { tracks, platformAt, type Track } from './railSpace';
import { carPose, connections } from './rail.mjs';
import { access, usePassage } from './stationAccess';
import { Concourse } from './Concourse';

const navy = '#101f33',
  ivory = '#edf6ff',
  yellow = '#ffc34f',
  steel = '#718795';
const open = () => window.dispatchEvent(new Event('metro-open'));
export function platform(id: string, t: Track) {
  access(id, t, 'Escalator');
}
function tunnel(t: Track) {
  const b = new Toys(),
    n = t.length / 2;
  for (const side of [-1, 1]) {
    if (side < 0) {
      for (const end of [-1, 1]) {
        b.box('#263947', n + (end * (n + 67)) / 2, 2, -3, n - 93, 5.4, 0.28);
        b.box('#314c63', n + end * 80, 2, -5.5, 0.3, 5.4, 5);
      }
      b.box('#263947', n, 2, -8, 160, 5.4, 0.28);
      b.box(t.color, n, 1.6, -7.85, 160, 0.22, 0.08);
      b.box('#172435', n, 4.6, -7, 160, 0.3, 2.6);
      b.box('#233340', n, -0.58, -7, 160, 0.4, 2.6);
      continue;
    }
    b.box('#263947', n, 2, side * 3, t.length - 26, 5.4, 0.28);
    b.box(t.color, n, 1.6, side * 2.85, t.length - 26, 0.22, 0.08);
  }
  b.box('#172435', n, 4.6, 0, t.length + 28, 0.3, 12);
  b.box('#233340', n, -0.58, 0, t.length + 28, 0.4, 12);
  for (let i = 14; i < t.length - 13; i += 12) {
    const wall = Math.abs(i - n) < 80 ? -7.75 : -2.75;
    b.box('#fff2bc', i, 3.8, wall, 4, 0.1, 0.1);
    b.box('#87fff3', i, 3.8, 2.75, 4, 0.1, 0.1);
    b.box(steel, i, 2.1, wall, 0.16, 4.7, 0.18);
  }
  for (const x of [0, t.length]) {
    for (let u = -12; u <= 12; u += 2) {
      b.box('#20364d', x + u, 4.22, 0.32, 0.32, 0.31, 6);
      if (Math.abs(u) >= 4) b.bar('#6686a1', [x + u, 3, -2.65], [x + u, 4.23, -1.27], 0.17, 1, 8);
      if (Math.abs(u) >= 4) b.bar('#bafffa', [x + u, 2.96, -2.49], [x + u, 4.09, -1.24], 0.045);
      b.box('#32506c', x + u, 1.66, -2.72, 0.26, 2.72, 0.32);
      b.box(t.color, x + u, 1.7, -2.54, 0.045, 2.64, 0.045);
    }
    b.box('#b8fbff', x, 4.02, 0.36, 26, 0.065, 0.17);
    b.box('#afffef', x, 0.33, -2.51, 26, 0.06, 0.1);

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
    }
  }
  return b.packed();
}
function cabin(color: string) {
  const b = new Toys();
  b.box(navy, 0, 0.12, 0, 14, 0.25, 3);
  b.box('#c5d4d6', 0, 0.26, 0, 13.9, 0.05, 2.95);
  b.box('#e1eaf0', 0, 3.23, 0, 14.1, 0.22, 3.12);
  for (const side of [-1, 1]) {
    // Rounded cab shoulders, dark window band and recessed running lights.
    b.box(navy, side * 7.04, 2.98, 0, 0.3, 0.49, 2.9, 0, 0, side * 0.15);
    b.box(color, side * 7.11, 1.31, 0, 0.24, 0.17, 2.74);
    b.box('#283e50', side * 7.05, 0.49, 0, 0.49, 0.36, 2.35);
    b.box('#3b5363', side * 7.41, 0.52, 0, 0.48, 0.16, 0.38);
    b.box(steel, side * 2.68, 3.42, 0, 3.4, 0.16, 1.86);
    for (let i = -5; i <= 5; i++) b.box('#22374a', side * 2.68 + i * 0.26, 3.51, 0, 0.13, 0.045, 1.54);
    for (const edge of [-1, 1]) {
      b.box('#152e45', side * 7.19, 1.02, edge * 0.92, 0.22, 0.39, 0.87);
      b.box('#fff5c2', side * 7.32, 1.07, edge * 0.91, 0.05, 0.09, 0.64);
      b.box('#a0ffff', side * 7.32, 0.93, edge * 1.13, 0.05, 0.05, 0.21);
      b.box('#162637', side * 6.98, 2.04, edge * 1.26, 0.3, 1.56, 0.15, 0, 0, side * 0.12);
      b.box('#c4dce9', side * 6.95, 3.22, edge * 1.28, 0.35, 0.2, 0.42);
    }
    b.box(color, 0, 3.16, side * 1.54, 13.86, 0.19, 0.09);
    b.box('#253648', 0, 0.15, side * 1.39, 13.2, 0.27, 0.17);
    b.box('#5aa4b6', 0, 0.33, side * 1.53, 13.64, 0.05, 0.08);
  }
  for (const s of [-1, 1]) {
    b.box('#8ffffb', 0, 3.14, s * 1.57, 13.82, 0.06, 0.07);
    b.box('#182f46', 0, 2.99, s * 1.15, 13.9, 0.13, 0.63);
    b.box('#334c64', s * 6.96, 0.63, 0, 0.6, 0.72, 2.74, 0, 0, s * 0.21);
    b.box('#cffffe', s * 7.22, 0.88, 0, 0.09, 0.1, 2.45);
    b.box('#77e9ff', s * 7.04, 2.85, 0, 0.075, 0.065, 2.16);
    for (const h of [-1, 1]) {
      b.bar('#98fffa', [s * 7.24, 0.9, h * 0.97], [s * 7.03, 1.22, h * 1.39], 0.065);
      b.box('#8bafc5', h * 4, 2.97, s * 1.24, 2, 0.12, 0.2);
    }
    for (let n = -2; n <= 2; n++) {
      b.box('#334967', n * 1.13, 1.18, s * 1.28, 1.06, 0.72, 0.18, 0, -s * 0.12);
      b.box('#6bcfc3', n * 1.13, 1.52, s * 1.24, 0.88, 0.08, 0.08);
    }
    // Hanging grips remain above the standing eye line and clear of the doorway.
    const aisle=s*.68;
    b.box(steel,0,2.92,aisle,11.6,.045,.045);
    for(const x of [-5.48,-2.38,-1.18,0,1.18,2.38,5.48]){
      b.box(navy,x,2.82,aisle,.05,.22,.04);
      for(const d of [-1,1]) b.bar(yellow,[x,2.72,aisle],[x+d*.106,2.55,aisle],.019);
      b.box(yellow,x,2.55,aisle,.235,.044,.042);
    }
    for(const x of [-3.98,3.98]){
      b.box(yellow,x,.294,s*1.35,1.85,.025,.085);
      b.box(navy,x,2.93,s*1.36,1.84,.18,.075);
      b.box('#86ffe2',x,2.93,s*1.31,1.55,.04,.025);
    }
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
      b.box('#243442', s * 4.4, 0.095, h * gaugeHalf, 2, 0.19, 0.36);
      for (const d of [-1, 1])
        b.bar(
          '#43596c',
          [s * 4.4 + d * 0.71, 0.14, h * (gaugeHalf - 0.14)],
          [s * 4.4 + d * 0.71, 0.14, h * (gaugeHalf + 0.14)],
          0.14,
          1,
          12,
        );
    }
    for (const [x, w] of [
      [-5.97, 2],
      [0, 6],
      [5.97, 2],
    ]) {
      b.box('#10283e', x, 0.43, s * 1.53, w, 0.35, 0.07);
      b.box('#97fff2', x, 0.63, s * 1.54, w, 0.055, 0.06);
      b.box('#2c475b', x, 1.46, s * 1.52, w, 0.12, 0.1);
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
    for (let i = 0; i < 3; i++)
      b.box('#dbfff5', u + side * (i * 0.16 - 0.17), 1, 0.064, 0.06, 0.38, 0.02, 0, 0, -side * 0.32);
    b.box(color, u, 0.84, 0, 0.97, 1.18, 0.1);
    b.box(navy, u, 2.77, 0, 0.97, 0.49, 0.1);
    for (const s of [-1, 1]) b.box(navy, u + s * 0.44, 1.96, 0, 0.09, 1.27, 0.1);
    b.box('#a3eeec', u, 2.93, 0.07, 0.63, 0.065, 0.06);
  }
  return b.packed();
}
function Commuter({ index, t, car }: { index: number; t: Track; car: number }) {
  const figure = useFigure(index ? 3 : 6),
    walker = useRef<T.Group>(null);
  useFrame((_, dt) => {
    const { reverse, t: ms } = carPose(t, railRide.frameTime, car);
    const boarding = (reverse ? 1 : 0) === index;
    const u = Math.min(1, Math.max(0, (ms - (boarding ? 3800 : 1050)) / 2300));
    const k = boarding ? 1 - u : u;
    const g = walker.current!;
    const shift = boarding ? 0 : Math.min(1, Math.max(0, (ms - 3350) / 3500));
    const outside = boarding ? Math.max(0, 1 - ms / 3800) : shift;
    // Clear the door pocket after boarding and leave the aisle walkable.
    const clear = boarding ? Math.min(1, Math.max(0, (ms - 6100) / 1500)) : 1 - Math.min(1, ms / 1050);
    g.visible = outside < 1;
    const { u: along, v: across } = carPose(
      t,
      railRide.frameTime,
      car,
      (index ? 1 : -1) * (4 + 1.4 * clear) * (1 - outside),
      k * 3.7 + outside * 1.8 - clear * 0.91,
    );
    g.position.set(along, 0.28, across);
    const dx = world.player.x - t.x,
      dz = world.player.z - t.z;
    if (
      Math.abs(world.player.y - t.y) < 3 &&
      Math.hypot(dx * t.c - dz * t.s - g.position.x, dx * t.s + dz * t.c - g.position.z) < 0.88
    )
      g.visible = false;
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
  const [shell, left, right, deck, rail, way] = useMemo(
    () =>
      [
        cabin(t.color),
        door(-1, t.color),
        door(1, t.color),
        stationShell(t),
        t.y < 0 ? tunnel(t) : viaduct(t),
        permanentWay(t),
      ] as const,
    [t],
  );
  return (
    <group name={'Rail ' + t.id} position={[t.x, t.y, t.z]} rotation-y={t.yaw}>
      <mesh geometry={rail} name={t.y > 0 ? t.name + ' line' : 'Tunnel ' + t.id} raycast={() => {}}>
        {t.y > 0 ? <DistrictFinish /> : <meshBasicMaterial vertexColors />}
      </mesh>
      <mesh geometry={way} name={'Track ' + t.id} raycast={() => {}}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {[t.a, t.b].map((id, i) => (
        <group key={id} position-x={i * t.length}>
          <mesh geometry={deck}>
            <meshBasicMaterial vertexColors />
          </mesh>
          <PlatformGates track={t} id={id} open={open} />
          {t.y > 0 && (
            <Board
              title={site(id).name.toUpperCase()}
              sub={t.name + ' • METRO'}
              at={[0, t.name === 'Kochi' ? 2.52 : 3.23, t.name === 'Kochi' ? (i ? 13.64 : 8.14) : 5.92]}
              w={t.name === 'Kochi' ? 4 : 8}
              use={open}
            />
          )}

          <Board title="EXIT  ↕" sub="Lift • Escalator" at={[0, 3.1, 5.18]} w={3} flip use={open} />
        </group>
      ))}
      {[0, 1].map((index) => (
        <Consist key={index} index={index} t={t} shell={shell} left={left} right={right} />
      ))}
    </group>
  );
}
function Consist({
  index,
  t,
  shell,
  left,
  right,
}: {
  index: number;
  t: Track;
  shell: T.BufferGeometry;
  left: T.BufferGeometry;
  right: T.BufferGeometry;
}) {
  const car = useRef<T.Group>(null);
  const panels = useRef<(T.Mesh | null)[]>([]);
  useFrame(() => {
    const { u, v, turn, door } = carPose(t, railRide.frameTime, index);
    const train = car.current!;
    train.position.set(u, 0, v);
    train.rotation.y = turn;
    for (let i = 0; i < 2; i++) panels.current[i]!.position.x = (i ? 1 : -1) * door;
  });
  return (
    <group>
      <group ref={car} name={'Metro ' + t.id + (index ? ' B' : '')}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh
            key={i}
            position={[((i % 5) - 2) * 1.13, 0.878, i < 5 ? -1.035 : 1.035]}
            userData={{
              interact: {
                label: 'Sit',
                reach: 3,
                onUse: () => {
                  if (world.seat?.metro === t.id) void chooseSeat(i + 1);
                },
              },
            }}
          >
            <boxGeometry args={[1.04, 0.046, 0.56]} />
            <meshStandardMaterial color={i < 5 ? '#398998' : '#3976aa'} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 7, 2.03, 0]} rotation-z={s * 0.12}>
            <boxGeometry args={[0.045, 1.49, 2.48]} />
            <meshStandardMaterial
              color="#173a52"
              transparent
              opacity={0.42}
              metalness={0.48}
              roughness={0.16}
              depthWrite={false}
            />
          </mesh>
        ))}
        <mesh geometry={shell}>
          <meshBasicMaterial vertexColors />
        </mesh>
        {[-1, 1].flatMap((sign) =>
          [-6, 0, 6].map((x) => (
            <mesh key={sign + ':' + x} position={[x, 2.08, sign * 1.45]}>
              <boxGeometry args={[x ? 1.8 : 5.85, 1.24, 0.025]} />
              <meshStandardMaterial
                color="#204e64"
                transparent
                opacity={0.18}
                depthWrite={false}
                metalness={0.65}
                roughness={0.16}
              />
            </mesh>
          )),
        )}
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
      {[0, 1].map((rider) => (
        <Commuter key={rider} car={index} t={t} index={rider} />
      ))}
    </group>
  );
}
function Entrance({ id }: { id: string }) {
  const geo = useMemo(() => {
    const b = new Toys();
    if (id === 'central') {
      // Paved forecourt on the west side. Keep the crossing and ticket readers clear.
      for (let i = -4; i <= 4; i++)
        for (let j = 0; j < 7; j++) {
          b.box((i + j) % 2 ? '#bcc9cb' : '#b2bec3', i * 1.24, 0.009, 1.67 + j * 1.14, 1.23, 0.018, 1.13);
        }
      for (const side of [-1, 1]) {
        const x = side * 4.93;
        b.box('#344459', x, 0.25, 5.3, 1.08, 0.49, 4.2);
        b.box('#83a1a8', x, 0.5, 5.3, 1.14, 0.1, 4.27);
        for (let j = 0; j < 7; j++) {
          b.puff(j % 2 ? '#427d5d' : '#5e9970', x, 0.69, 3.56 + j * 0.57, 0.48, 0.38, 0.5);
          b.puff(j % 2 ? '#ffc575' : '#e67469', x, 0.99, 3.56 + j * 0.57, 0.14, 0.12, 0.14);
        }
        b.box('#9efff4', x - side * 0.55, 0.33, 5.3, 0.03, 0.05, 4.05);
        for (let j = 0; j < 10; j++) b.box('#e2a848', side * 0.79, 0.03, 2.36 + j * 0.63, 0.19, 0.025, 0.56);
      }
    }
    return b.packed();
  }, [id]);
  const { x, z } = gatePosition(id);
  return (
    <group name={'Metro gate ' + id} position={[x, ground(x, z), z]}>
      <mesh geometry={geo}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {id === 'central' &&
          [-1, 1].map((side) => (
            <CuboidCollider key={side} args={[0.55, 0.47, 2.13]} position={[side * 4.93, 0.47, 5.3]} />
          ))}
      </RigidBody>
      <StationHall id={id} />
      {id === 'turbo' && (
        <group position={[27, 0, 28]}>
          <Yard />
        </group>
      )}
    </group>
  );
}
export function MetroNetwork({ active }: { active: string }) {
  const passage = usePassage();
  const [link, set] = useState('');
  const [near, update] = useState<string[]>([]);
  const [island, changeIsland] = useState('');
  useFrame((_, dt) => {
    advanceMetro(dt);
    const id = railRide.link || platformAt(world.dismountAt ?? world.player)?.t.id || '';
    if (id !== link) set(id);
    const p = world.dismountAt ?? world.player;
    const sector = offshore.find((d) => Math.hypot(p.x - d.x, p.z - d.z) < 300)?.id ?? '';
    if (island !== sector) changeIsland(sector);
    const visible = tracks
      .filter((t) => {
        if (t.y < 0 || p.y < -18) return false;
        const dx = p.x - t.x,
          dz = p.z - t.z,
          u = dx * t.c - dz * t.s;
        return Math.hypot(dx * t.s + dz * t.c, Math.max(0, -u, u - t.length)) < (near.includes(t.id) ? 480 : 410);
      })
      .map((t) => t.id);
    if (visible.length !== near.length || visible.some((v, i) => near[i] !== v)) update(visible);
  }, -1);
  return (
    <>
      <RegionalWorld />
      {passage && <Concourse ride={passage} />}
      {tracks
        .filter((t) => near.includes(t.id) || link === t.id)
        .map((t) => (
          <Shuttle key={t.id} t={t} />
        ))}
      {(active + ',' + island)
        .split(',')
        .filter((id) => id && connections(id).length)
        .map((id) => (
          <Entrance key={id} id={id} />
        ))}
    </>
  );
}
