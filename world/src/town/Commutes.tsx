import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { VehicleModel } from '../world/vehicleModels';
import { hazards } from '../world/roadClub';
import { world } from '../world/state';
import { DAY, IST } from './adventure.mjs';
import { townTime, scene, phone } from './client';
import { localDay } from './neighbours';
import { residents, type Resident } from './population';
import { trip } from './travelToWork';
import { railRide } from './metroRide';
import { regionalRide } from './regional';
import { useFigure } from './Figure';

type Journey = NonNullable<ReturnType<typeof trip>>;
function Passenger({ r }: { r: Resident }) {
  const person = useFigure(r.look);
  useFrame((_, dt) => person.pose(dt, 0, false, ''));
  return <primitive object={person.root} />;
}
function Traveller({ j }: { j: Journey }) {
  const group = useRef<Group>(null),
    r = j.r;
  useEffect(() => {
    const pos = group.current!.position;
    return () => {
      hazards.delete(pos);
    };
  }, []);
  useFrame(() => {
    const g = group.current!,
      now = townTime();
    const ms = localDay().day * DAY - IST + localDay().minutes * 60000 + (now % 60000);
    const rail = r.mode === 'Metro';
    const p = j.position(rail && railRide.link === j.service ? railRide.frameTime : ms);
    g.visible =
      ms >= j.depart &&
      ms < j.end &&
      !scene.room &&
      Math.hypot(p.x - world.player.x, p.z - world.player.z) < 95 &&
      Math.abs(p.y - world.player.y) < 40 &&
      !(r.mode === 'Bus' && regionalRide.current?.run.s.code === j.service);
    if (!g.visible) {
      hazards.delete(g.position);
      g.position.y = -300;
      return;
    }
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    if (!rail) hazards.set(g.position, 'Traffic');
  });
  return (
    <group
      ref={group}
      name={'Commute ' + r.name}
      userData={{
        resident: r.id,
        interact: {
          label: r.name + ' · ' + r.mode,
          reach: 5,
          onUse: () => phone('Locals', undefined, 'neighbour:' + r.id),
        },
      }}
    >
      {r.mode === 'Metro' ? (
        <Passenger r={r} />
      ) : (
        <VehicleModel
          kind={r.mode === 'Bus' ? 'bus' : 'car'}
          color={r.mode === 'Bus' ? '#198b92' : '#cf7339'}
          plateText={j.service}
        />
      )}
    </group>
  );
}
export function Commutes() {
  const [clock, set] = useState(localDay);
  useFrame(() => {
    const next = localDay();
    if (clock !== next) set(next);
  });
  const trips = useMemo(
    () =>
      clock.weekend || clock.festival
        ? []
        : residents.flatMap((r) => {
            if (r.mode === 'Walk') return [];
            const j = trip(r, clock);
            if (!j) return [];
            const start = clock.day * DAY - IST + clock.minutes * 60000;
            return start < j.end && start + 60000 > j.depart ? [j] : [];
          }),
    [clock],
  );
  return (
    <>
      {trips.map((j) => (
        <Traveller key={j.r.id} j={j} />
      ))}
    </>
  );
}
