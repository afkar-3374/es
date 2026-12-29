import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import atlas from './atlas.json';
import { forecast, type Place } from './city.mjs';
import { alertTown, scene, phone, townTime, useTown, town } from './client';
import { world } from '../world/state';
import { Building } from './Buildings';
import { Scenery } from './Scenery';
import { Board } from './Bay';
import { Toys } from './Toys';
import { type Conditions } from '../env/kasaragod';
import { districtAlert } from './districtAlert';
import { visibleAnimals } from './encounters';
import { quality } from '../world/quality';

export function useDistrictConditions(base: Conditions) {
  const [storm, change] = useState('');
  useEffect(() => {
    const timer = setInterval(() => {
      const e = districtAlert.event,
        p = world.player;
      change(e && !scene.room && Math.hypot(e.x - p.x, e.z - p.z) < 96 ? e.kind : '');
    }, 800);
    return () => clearInterval(timer);
  }, []);
  return useMemo(() => {
    if (!['Flood', 'Cyclone', 'Landslide'].includes(storm)) return base;
    return {
      ...base,
      weather: {
        ...base.weather,
        live: false,
        label: storm + ' drill',
        emoji: '⛈️',
        code: 95,
        rain: 8,
        cloudCover: 1,
        wind: storm === 'Cyclone' ? 65 : 32,
      },
    };
  }, [base, storm]);
}

function incident(kind: string, step: number) {
  const b = new Toys();
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.33,
      y = 0.1 + Math.abs(Math.sin(i * 4)),
      z = -1 + Math.cos(i * 6);
    switch (kind) {
      case 'Flood':
        b.box('#329ec5', x, 0.08, z, 1.39, 0.15, 4);
        b.box('#97f5ee', x, 0.17, z + 0.8, 0.85, 0.02, 0.18);
        break;
      case 'Cyclone':
        b.box('#ac5764', x, 0.5, z, 0.95, 1, 0.92, 0.54 * i);
        break;
      case 'Fallen tree':
        if (i === 0) b.bar('#804d2c', [-4, 0.39, -0.44], [4, 0.52, -1.47], 0.37);
        if (i > 0) b.puff('#458252', x, 0.8, z, 1.22, 1.04, 1.14);
        break;
      case 'Outage':
        b.box('#293844', x, 0.6, z, 0.56, 1.2, 0.51);
        b.box('#f0b84b', x, 0.95, z + 0.27, 0.34, 0.18, 0.1);
        break;
      case 'Wildfire':
        b.drum('#fa542e', x, y, z, 0.83, 2 * y, 0.08, 7);
        b.drum('#ffb43d', x, y * 0.66, z + 0.36, 0.5, y * 1.4, 0.02);
        break;
      case 'Earthquake':
      case 'Landslide':
        b.puff('#78635c', x, 0.5, z, 1, y + 0.36, 0.96);
        break;
      default:
        b.box('#3e4753', x, 0.06, z, 1.55, 0.11, 3);
        b.bar('#111523', [x, 0.13, z], [x + 0.5, 0.13, z + 1.4], 0.1);
    }
  }
  for (const s of [-1, 1])
    for (const x of [-5, 5]) {
      b.drum('#ee7826', x, 0.46, 2 * s, 0.32, 0.93, 0.16, 7);
      b.drum('#fff6c2', x, 0.53, 2 * s, 0.19, 0.12, 0.81);
    }
  if (step === 1) b.box('#fdc849', 0, 0.48, -2.3, 10, 0.2, 0.21);
  return b.bake();
}
function Relief({ ev, step }: { ev: ReturnType<typeof forecast>; step: number }) {
  const geo = useMemo(() => incident(ev.kind, step), [ev.kind, step]);
  const ref = useRef<T.Mesh>(null);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (ref.current && ev.kind === 'Wildfire') ref.current.scale.y = 0.85 + 0.23 * Math.sin(t * 5);
    if (ref.current && ev.kind === 'Cyclone') ref.current.rotation.y = t * 0.9;
  });
  return (
    <group name={'Incident ' + ev.kind} position={[ev.x, ev.y, ev.z]}>
      <mesh ref={ref} geometry={geo} scale-y={step ? 0.5 : 1}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Board
        at={[0, 2.15, 1.75]}
        title={ev.kind}
        sub={step ? ev.second : ev.first}
        w={4.6}
        use={() => phone('City', undefined, 'Forecast')}
      />
    </group>
  );
}
function Flurries({ p }: { p: Place }) {
  const data = useMemo(
    () =>
      Float32Array.from({ length: 720 }, (_, i) =>
        i % 3 === 1 ? Math.random() * 18 : Math.random() * 54 - 27,
      ),
    [],
  );
  const ref = useRef<T.Points>(null);
  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    ref.current.position.x = p.x + Math.sin(clock.elapsedTime) * 1.3;
    for (let i = 1; i < data.length; i += 3) data[i] = (18 + data[i] - Math.min(0.25, dt) * 2.4) % 18;
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points position={[p.x, p.y, p.z]} ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data, 3]} />
      </bufferGeometry>
      <pointsMaterial color="white" size={0.11} />
    </points>
  );
}
export function Expansion() {
  const s = useTown();
  const [loaded, set] = useState<Place[]>([]),
    [slot, tick] = useState(-1),
    notified = useRef(-1),
    last = useRef(-1);
  const ev = forecast(townTime()),
    stage = s.city?.slot === ev.slot ? s.city.stage : 0;
  useEffect(
    () => () => {
      districtAlert.event = null;
    },
    [],
  );
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.23 && !world.dismountAt) return;
    last.current = clock.elapsedTime;
    const p = world.dismountAt ?? world.player;
    const e = forecast(townTime());
    if (slot !== e.slot) tick(e.slot);
    const ongoing = town().city?.slot !== e.slot || town().city?.stage !== 2;
    districtAlert.event = ongoing ? e : null;
    if (ongoing && !scene.room && notified.current !== e.slot && Math.hypot(p.x - e.x, p.z - e.z) < 90) {
      notified.current = e.slot;
      alertTown(e.kind + ' near ' + e.site.name + ' · Choose Explore → Forecast to help');
    }
    if (ongoing) for (const a of visibleAnimals) if (Math.hypot(a.x - e.x, a.z - e.z) < 35) a.alarm = 2;
    const close = scene.room
      ? []
      : atlas.filter(
          (point) =>
            Math.hypot(p.x - point.x, p.z - point.z) <
            point.r + (quality.level ? 166 : 106) + (loaded.includes(point) ? 14 : 0),
        );
    if (close.length !== loaded.length || close.some((a, i) => loaded[i] !== a)) set(close);
  });
  return (
    <group name="City atlas">
      {loaded.map((p) =>
        p.kind === 'trail' ? (
          <group key={p.id}>
            <Scenery p={p} gardens={p.id === 'festival' ? Math.min(12, s.city?.publicScore || 0) : 0} />
            {p.id === 'snow' && <Flurries p={p} />}
          </group>
        ) : (
          <Building key={p.id} p={p} dark={p === ev.site && ev.kind === 'Outage' && stage < 2} />
        ),
      )}
      {stage < 2 && loaded.includes(ev.site) && <Relief ev={ev} step={stage} />}
    </group>
  );
}
