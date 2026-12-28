import { VehicleModel } from './vehicleModels';
import { town } from '../town/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { Board } from '../town/Bay';
import { Toys } from '../town/Toys';
import { ground } from '../town/island';
import { Expedition } from './Expedition';
import { road, loadDriver, depots, hazards, motor } from './roadClub';
import { world } from './state';

function Depot({ site }: { site: (typeof depots)[number] }) {
  const { x, z } = site,
    y = ground(x, z);
  const [parked, park] = useState(0);
  useFrame(() => {
    const p = road.data,
      level = p.depot === site.name && !p.caseAt ? p.level : 0;
    if (level !== parked) park(level);
  });
  const geo = useMemo(() => {
    const b = new Toys();
    for (const side of [-1, 1]) {
      b.box('#173345', side * 4, 2, 0, 0.45, 4, 0.45);
      b.box(side < 0 ? '#f47746' : '#17c7b2', side * 3, 0.85, 0, 1, 1.7, 0.85);
      b.box('#142838', side * 3, 1.15, 0.44, 0.77, 0.43, 0.05);
      b.box('#d4fff9', side * 3, 1.15, 0.48, 0.48, 0.13, 0.04);
      for (const col of [6, 14]) b.box('#203849', col, 3, side * 3, 0.4, 6, 0.4);
    }
    for (const h of [0, 3, 6]) {
      b.box('#82939d', 10, h, 0, 9, 0.24, 7);
      b.box('#ffc85b', 10, h, 3.55, 9, 0.16, 0.08);
    }
    b.box('#133552', 0, 4, 0, 10, 0.6, 6);
    b.box('#4df4c9', 0, 3.72, 3, 10, 0.12, 0.06);
    b.box('#172c40', 0, 2, 8, 0.18, 4, 0.18);
    b.box('#feb646', 0, 4, 8, 0.8, 0.8, 0.6);
    b.box('#102236', 0, 4, 8.32, 0.4, 0.4, 0.05);
    return b.bake();
  }, []);
  useEffect(() => {
    const stops = [-4, -3, 3, 4, 6, 8, 10, 12, 14].map((dx) => ({ x: x + dx, y, z }));
    stops.forEach((o) => hazards.set(o, 'Garage'));
    return () => stops.forEach((o) => hazards.delete(o));
  }, [x, y, z]);
  return (
    <group position={[x, y, z]}>
      <mesh geometry={geo}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Board at={[0, 4.5, 3.1]} title="PETROL  /  EV" sub={site.name + ' · Road Club'} w={7} use={() => road.open()} />
      {parked > 0 && (
        <group position={[10, 0.13 + (parked - 1) * 3, 0]}>
          <VehicleModel kind="car" color={road.data.paint} plateText="EV 012" />
        </group>
      )}
      <Board at={[10, 4.6, 3.6]} title="P  01 · 02" sub="Parking · Driving school" w={6} use={() => road.open()} />
      <Board at={[0, 2.55, 8.2]} title="40" sub="CAMERA" w={2.4} use={() => road.open()} />
    </group>
  );
}
function Rescue({ site }: { site: NonNullable<typeof road.incident> }) {
  const ref = useRef<T.Group>(null);
  useFrame(() => {
    const time = (Date.now() - site.at) / 1000;
    ref.current!.children.forEach((unit, i) => {
      unit.position.x = -6 - i * 6 - Math.max(0, 3 + i * 2 - time, time - 20) * 9;
      unit.children[1].visible = Math.floor(time * 4 + i) % 2 === 0;
    });
  });
  return (
    <group position={[site.x, site.y, site.z]} rotation-y={site.yaw}>
      <ImpactSpray />
      <group ref={ref}>
        {(['police', 'ambulance', 'truck'] as const).map((kind, i) => (
          <group key={kind} position={[-50, 0, 3]}>
            <Expedition kind={kind} color={i === 2 ? '#e88316' : '#e6f1fa'} />
            <mesh position={[0, 2.7, 0]}>
              <boxGeometry args={[0.7, 0.19, 0.72]} />
              <meshBasicMaterial color={i ? '#ff5045' : '#499aff'} />
            </mesh>
            {i === 2 && (
              <mesh position={[-1.6, 2.1, 0]} rotation-z={-0.58}>
                <boxGeometry args={[4, 0.25, 0.3]} />
                <meshStandardMaterial color="#f9be22" />
              </mesh>
            )}
          </group>
        ))}
      </group>
      {[-4, -2, 0, 2, 4].map((n) => (
        <mesh key={n} position={[n, 0.48, -2]}>
          <coneGeometry args={[0.33, 0.96, 8]} />
          <meshStandardMaterial color="#ff6c13" />
        </mesh>
      ))}
    </group>
  );
}
export function RoadScene() {
  const [site, set] = useState(road.incident),
    [near, show] = useState(-1);
  const last = useRef(-1);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.35) return;
    last.current = clock.elapsedTime;
    if (road.incident && Date.now() - road.incident.at > 23000) road.incident = null;
    if (road.incident !== site) set(road.incident);
    const i = depots.findIndex((d) => Math.hypot(d.x - world.player.x, d.z - world.player.z) < 145);
    if (i !== near) {
      if (i >= 0 && !world.riding) loadDriver(town().me?.id);
      show(i);
    }
  });
  return (
    <>
      {near >= 0 && <Depot site={depots[near]} />}
      {site && <Rescue site={site} />}
    </>
  );
}

export function Wear({ half: [l, h, w], active }: { half: readonly number[]; active: () => boolean }) {
  const ref = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current!;
    if (!active()) {
      g.visible = false;
      return;
    }
    const m = motor();
    g.visible = m.damage > 0 || m.heat > 80 || road.bag > 0;
    if (!g.visible) return;
    const [light, glass, door, wheel, bag, smoke] = g.children;
    light.visible = m.damage >= 5;
    glass.visible = m.damage >= 16;
    door.visible = m.damage >= 26;
    wheel.visible = m.flat;
    bag.visible = road.bag > 0;
    bag.scale.setScalar(Math.max(0.01, Math.min(1, (1.5 - road.bag) * 8, road.bag * 2)));
    smoke.visible = m.damage >= 48 || m.heat > 80;
    smoke.children.forEach((p, i) => {
      const t = (clock.elapsedTime * 0.72 + i / 3) % 1;
      p.position.set(l * 0.75 - t * 0.4, h + 2 * t, 0);
      p.scale.setScalar(0.12 + t * 0.35);
    });
  });
  return (
    <group ref={ref} visible={false}>
      <mesh position={[l + 0.02, h * 0.85, w * 0.64]}>
        <boxGeometry args={[0.08, 0.21, 0.38]} />
        <meshStandardMaterial color="#262835" />
      </mesh>
      <group>
        {[-1, 1].map((n) => (
          <mesh key={n} rotation-z={n * 0.68} position={[0.12, h * 1.48, w + 0.016]}>
            <boxGeometry args={[0.58, 0.025, 0.02]} />
            <meshBasicMaterial color="#f0ffff" />
          </mesh>
        ))}
      </group>
      <mesh position={[-0.22, h * 0.82, w]} rotation-y={0.27}>
        <boxGeometry args={[l * 0.55, h * 0.76, 0.11]} />
        <meshStandardMaterial color="#6a5450" />
      </mesh>
      <mesh position={[l * 0.61, 0.16, w]} rotation-x={0.31}>
        <cylinderGeometry args={[0.35, 0.35, 0.16, 12]} />
        <meshStandardMaterial color="#181927" />
      </mesh>
      <mesh position={[0.38, h * 1.5, 0.27]}>
        <sphereGeometry args={[0.36, 10, 8]} />
        <meshStandardMaterial color="#fff4dc" />
      </mesh>
      <group>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <icosahedronGeometry />
            <meshBasicMaterial transparent opacity={0.53} color="#515359" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// A short ballistic burst at the point of impact stays on the road as the chassis rolls.
export function ImpactSpray() {
  const ref = useRef<T.Group>(null);
  useFrame(() => {
    const g = ref.current!,
      s = road.shock;
    g.visible = !!s && s.speed >= 6 && s.elapsed < 0.88;
    if (!s || !g.visible) return;
    const t = s.elapsed;
    g.children.forEach((o, i) => {
      const v = 2 + ((i * 7) % 9) * 0.45;
      const y = 0.48 + v * t - 6.4 * t * t;
      o.visible = y > 0;
      o.position.set(1.8 - (i % 5) * t, y, Math.sin(i * 8) * (0.7 + 4 * t));
      o.rotation.set(i + t * 8, i - t * 6, t * 5);
      o.scale.setScalar((1 - t / 0.88) * Math.min(s.speed / 12, 1));
    });
  });
  return (
    <group ref={ref} visible={false}>
      {Array.from({ length: 18 }, (_, i) => (
        <mesh key={i}>
          <boxGeometry args={[0.055, 0.045, 0.19]} />
          <meshBasicMaterial color={['#ffc347', '#fff4bb', '#758596'][i % 3]} />
        </mesh>
      ))}
    </group>
  );
}
