import {districtAlert} from "./districtAlert";
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as T from 'three';
import { world } from '../world/state';
import { road } from '../world/roadClub';
import { quality } from '../world/quality';
import { ui } from '../world/interact';
import { phone, scene, townTime } from './client';
import { visibleAnimals } from './encounters';
import { hunters } from './ranger';
import { destinations } from './zityLayout';
import { ground } from './island';
import { gatePosition } from './stationSites';
import { useFigure } from './Figure';
import { crowd, routine, type Resident } from './population';
import { trip } from './travelToWork';
import { DAY, IST } from './adventure.mjs';
import { localDay, greeting, memory, record } from './neighbours';

type Place = (typeof destinations)[number];
type Point = { x: number; z: number };
type Alarm = Point & { kind: 'Crash' | 'Fight' | 'Wildlife' | 'Emergency'; at: number };
function distance(p: Point, q: Point) {
  return Math.hypot(p.x - q.x, p.z - q.z);
}
function centre(d: Place) {
  if (d.id === 'aurora') return {x:1504,z:1752};
  return d.id === 'central' ? { x: -16, z: 22 } : d;
}
function alarm(): Alarm | null {
  const crash = road.incident,
    p = world.player;
  const hazard=districtAlert.event; if(hazard&&distance(hazard,p)<36)return {...hazard,kind:'Emergency',at:Date.now()};
  if (crash && Date.now() - crash.at < 18000 && distance(crash, p) < 45) return { ...crash, kind: 'Crash' };
  for (const a of visibleAnimals) {
    if (
      !a.rescued &&
      !a.hurt &&
      !a.safe &&
      hunters.has(a.kind) &&
      distance(a, p) < 11 &&
      a.order?.activity !== 'resting'
    )
      return { x: a.x, z: a.z, kind: 'Wildlife', at: Date.now() };
  }
  if (scene.gesture === 'Punch' && scene.until > performance.now())
    return { x: p.x, z: p.z, kind: 'Fight', at: Date.now() };
  return null;
}
function waypoint(d: Place, r: Resident, activity: string, slot: number, t: number) {
  const c = centre(d),
    a = slot * 2.4 + 0.55;
  const angle = a + Math.floor((t + r.id * 2) / (7 + (r.id % 6))) * 1.37;
  if (activity === 'Serving tea') return { x: c.x - 3.8, z: c.z + 1 };
  if (activity === 'Performing' || activity === 'Rehearsing') return { x: c.x + 3.6, z: c.z + 0.6 };
  if (activity === 'Celebrating') return { x: c.x + Math.cos(a) * 3, z: c.z + Math.sin(a) * 2.2 };
  if (activity === 'Guiding') return { x: c.x + 2, z: c.z - 1.2 };
  if (['Lunch', 'Dinner', 'Breakfast', 'Shopping'].includes(activity))
    return { x: c.x - 2.2 + Math.cos(a) * 1.35, z: c.z + 1 + Math.sin(a) * 1.55 };
  if ((activity === 'Commuting' || activity === 'Returning') && r.mode === 'Metro' && d.id !== 'peak') {
    const gate = gatePosition(d.id);
    return { x: gate.x + 0.65, z: gate.z + 2.8 };
  }
  return { x: c.x + Math.cos(angle) * (2.2 + (r.id % 3)), z: c.z + Math.sin(angle) * 2.4 };
}
function Stall() {
  return (
    <group name="Tea stall">
      <mesh position-y={0.45}>
        <boxGeometry args={[1.42, 0.9, 0.62]} />
        <meshStandardMaterial color="#20746a" />
      </mesh>
      <mesh position-y={0.94}>
        <boxGeometry args={[1.55, 0.1, 0.72]} />
        <meshStandardMaterial color="#efb670" />
      </mesh>
      {[-0.66, 0.66].map((x) => (
        <mesh key={x} position={[x, 1.65, -0.25]}>
          <cylinderGeometry args={[0.035, 0.035, 1.6, 6]} />
          <meshStandardMaterial color="#81523d" />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[(i - 2) * 0.36, 2.39, 0]} rotation-x={0.12}>
          <boxGeometry args={[0.36, 0.13, 1.3]} />
          <meshStandardMaterial color={i % 2 ? '#fff2da' : '#ed7750'} />
        </mesh>
      ))}
      {[-0.38, 0, 0.38].map((x) => (
        <mesh key={x} position={[x, 1.1, 0]}>
          <cylinderGeometry args={[0.09, 0.065, 0.21, 8]} />
          <meshStandardMaterial color="#fff5dd" />
        </mesh>
      ))}
    </group>
  );
}
const meal = (a: string) => ['Lunch', 'Breakfast', 'Dinner'].includes(a);
function Table({ base }: { base: Point }) {
  const x = base.x - 2.8,
    z = base.z + 2.8;
  return (
    <group name="Street café" position={[x, ground(x, z), z]}>
      <mesh position-y={0.76}>
        <cylinderGeometry args={[0.54, 0.54, 0.08, 16]} />
        <meshStandardMaterial color="#bc7943" />
      </mesh>
      <mesh position-y={0.38}>
        <cylinderGeometry args={[0.08, 0.2, 0.76, 8]} />
        <meshStandardMaterial color="#32445b" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0.22, s * 0.98]}>
            <cylinderGeometry args={[0.31, 0.27, 0.44, 12]} />
            <meshStandardMaterial color="#228a87" />
          </mesh>
          <mesh position={[0, 0.82, s * 0.28]}>
            <cylinderGeometry args={[0.2, 0.18, 0.04, 12]} />
            <meshStandardMaterial color="#fff5db" />
          </mesh>
          <mesh position={[0, 0.86, s * 0.28]}>
            <sphereGeometry args={[0.13, 8, 6]} scale-y={0.55} />
            <meshStandardMaterial color="#f9b943" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function Walker({
  r,
  d,
  slot,
  activity,
  alert,
  others,
  seat,
}: {
  r: Resident;
  d: Place;
  slot: number;
  seat: number;
  activity: string;
  alert: Alarm | null;
  others: Map<number, T.Vector3>;
}) {
  const ref = useRef<T.Group>(null),
    person = useFigure(r.look);
  const location = useRef({ init: false });
  const calendar = localDay();
  const travel = useMemo(() => trip(r, calendar), [r, calendar]);
  const stall = activity === 'Serving tea';
  const base = centre(d);
  useFrame((_, elapsed) => {
    const g = ref.current!,
      m = location.current,
      dt = Math.min(0.14, elapsed);
    const t = townTime() / 1000,
      p = world.player;
    const dest = waypoint(d, r, activity, slot, t);
    const side = slot % 2 ? 1 : -1;
    if ((d.id === 'central' || d.id === 'aurora') && !stall && activity !== 'Guiding' && activity !== 'Celebrating') {
      dest.x = base.x + side * (1.9 + 0.43 * (slot % 3));
      dest.z = base.z - 2.4 + ((slot * 1.5 + Math.floor(t / 13)) % 5);
    }
    if (seat >= 0) {
      dest.x = base.x - 2.8;
      dest.z = base.z + 2.8 + (seat ? 1 : -1) * 0.98;
    }
    if (travel) {
      const c = localDay(),
        ms = c.day * DAY - IST + c.minutes * 60000 + (townTime() % 60000);
      if (ms >= travel.depart && ms < travel.end) {
        g.visible = false;
        g.position.y = -300;
        others.delete(r.id);
        m.init = false;
        return;
      }
    }
    if (!m.init) {
      g.position.set(base.x + Math.cos(slot * 2.4) * 3, 0, base.z + Math.sin(slot * 2.4) * 2);
      if (d.id === 'central' || stall || seat >= 0 || activity === 'Guiding') g.position.set(dest.x, 0, dest.z);

      m.init = true;
    }
    others.set(r.id, g.position);
    const pos = g.position,
      close = distance(pos, p) < 1.7;
    const greetingNow = greeting.id === r.id && greeting.until > performance.now();
    let speed = 1.05 + (r.id % 5) * 0.11,
      gesture = '',
      focus: Point = dest;
    if (alert) {
      const dist = distance(alert, pos) || 0.1;
      if (alert.kind === 'Crash') {
        const angle = slot * 1.34;
        dest.x = alert.x + Math.cos(angle) * 5;
        dest.z = alert.z + Math.sin(angle) * 5;
        if (distance(dest, pos) < 0.4) {
          focus = alert;
          gesture = slot === 0 ? 'Wave' : 'Cry';
        }
      } else {
        const x = (pos.x - alert.x) / dist,
          z = (pos.z - alert.z) / dist;
        dest.x = alert.x + x * 10;
        dest.z = alert.z + z * 10;
        speed = 3.65;
        if (dist > 9.6) {
          focus = alert;
          gesture = 'Recoil';
        }
      }
    } else if ((close || greetingNow) && seat < 0) {
      dest.x = pos.x;
      dest.z = pos.z;
      focus = p;
      gesture = greetingNow
        ? greeting.gesture
        : memory(r.id).bond < 0
          ? 'Recoil'
          : r.trait === 'quiet' || (t + r.id) % 9 > 2
            ? ''
            : 'Wave';
    }
    let dx = dest.x - pos.x,
      dz = dest.z - pos.z;
    if (alert || (!stall && seat < 0))
      for (const [id, o] of others) {
        if (id === r.id) continue;
        const dist = distance(o, pos);
        if (dist < 0.95 && dist > 0.001) {
          dx += ((pos.x - o.x) * (0.95 - dist) * 2) / dist;
          dz += ((pos.z - o.z) * (0.95 - dist) * 2) / dist;
        }
      }
    const len = Math.hypot(dx, dz),
      step = len > 0.09 ? Math.min(len, dt * speed) : 0;
    let moved = 0;
    if (step) {
      const x = pos.x + (dx * step) / len,
        z = pos.z + (dz * step) / len,
        y = ground(x, z);
      if (y >= -0.01 && Math.abs(y - ground(pos.x, pos.z)) < 0.45 && distance({ x, z }, base) < 18) {
        pos.x = x;
        pos.z = z;
        moved = speed;
      }
    }
    const seated = seat >= 0 && !alert && distance(pos, dest) < 0.17;
    pos.y = ground(pos.x, pos.z) + (seated ? 0.32 : 0);
    g.visible = !scene.room && pos.y >= -0.01 && Math.abs(pos.y - p.y) < 8;
    if (!g.visible) {
      g.position.y = -300;
      m.init = false;
      others.delete(r.id);
      return;
    }
    if (!moved && !alert && !gesture) {
      focus = stall ? { x: pos.x, z: pos.z + 1 } : base;
      if (['Performing', 'Celebrating', 'Rehearsing'].includes(activity)) gesture = 'Dance';
      if (['Breakfast', 'Lunch', 'Dinner'].includes(activity)) gesture = 'Eat';
      if (activity === 'Visiting friends') gesture = 'Laugh';
    }
    const facing = seated
      ? seat
        ? Math.PI
        : 0
      : moved
        ? Math.atan2(dx, dz)
        : Math.atan2(focus.x - pos.x, focus.z - pos.z);
    const diff = facing - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-7 * dt));
    g.userData.activity = alert?.kind ?? activity;
    person.pose(dt, moved, seated, gesture);
  });
  return (
    <>
      <group
        name={(r.slot === 0 ? 'Guide ' : 'Resident ') + r.name}
        ref={ref}
        userData={{
          resident: r.id,
          interact: {
            label: 'Talk to ' + r.name + ' · ' + activity,
            reach: 5,
            onUse: () => phone('Locals', undefined, 'neighbour:' + r.id),
          },
        }}
      >
        <primitive object={person.root} />
        <mesh position-y={0.91} visible={false}>
          <capsuleGeometry args={[0.41, 1, 4, 6]} />
        </mesh>
      </group>
      {stall && (
        <group position={[base.x - 3.8, ground(base.x - 3.8, base.z + 1.68), base.z + 1.68]}>
          <Stall />
        </group>
      )}
    </>
  );
}
function Responder({ alert }: { alert: Alarm }) {
  const person = useFigure(137),
    ref = useRef<T.Group>(null);
  const ranger = alert.kind === 'Wildlife';
  useFrame((_, dt) => {
    const age = (Date.now() - alert.at) / 1000;
    const x = alert.x + Math.max(2, 14 - (age - 1.5) * 3.4),
      z = alert.z + 1.6;
    const g = ref.current!;
    g.visible = age > 1.5 && ground(x, z) >= 0;
    g.position.set(x, ground(x, z), z);
    // Use the same temporary safety window as the wildlife guard mechanic.
    if (ranger && g.visible && age >= 5) {
      for (const animal of visibleAnimals) {
        if (!animal.hurt && hunters.has(animal.kind) && distance(animal, g.position) < 10) {
          animal.safe = 12;
          if (animal.order?.activity === 'pursuing') animal.order = null;
        }
      }
    }
    person.pose(dt, age < 5 ? 3.4 : 0, false, age > 5 ? 'Wave' : '');
  });
  return (
    <group ref={ref} rotation-y={-Math.PI / 2} name={ranger ? 'Wildlife ranger' : 'Town patrol'}>
      <primitive object={person.root} />
      <mesh position-y={2.15}>
        <octahedronGeometry args={[0.16]} />
        <meshBasicMaterial color={ranger ? '#16e886' : '#42bcff'} />
      </mesh>
    </group>
  );
}
function Square({ d }: { d: Place }) {
  const [clock, setClock] = useState(localDay);
  const list = useMemo(() => crowd(d.id, clock, quality.level === 0), [clock, d]);
  const diners = list.filter((r) => meal(routine(r, clock).activity)).slice(0, 2);
  const others = useMemo(() => new Map<number, T.Vector3>(), [list]);
  const [alert, set] = useState<Alarm | null>(null),
    next = useRef(0),
    cool = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < next.current) return;
    next.current = clock.elapsedTime + 0.2;
    setClock(localDay());
    if (alert && Date.now() - alert.at > (alert.kind === 'Crash' ? 17500 : 9500)) set(null);
    if (alert || !list.length || Date.now() < cool.current || Math.abs(world.player.y - ground(d.x, d.z)) > 4)
      return;
    const event = alarm();
    if (!event) return;
    const witness = list.find((r) => {
      const pos = others.get(r.id);
      return pos && distance(pos, event) < (event.kind === 'Crash' ? 18 : 9);
    });
    if (!witness) return;
    set(event);
    cool.current = Date.now() + 20000;
    if (event.kind === 'Fight') record(witness.id, 'Scared');
    ui.toast(
      witness.name +
        (event.kind === 'Crash'
          ? ' called an ambulance'
          : event.kind === 'Fight'
            ? ' called the town patrol'
            : ' called a wildlife ranger'),
    );
  });
  return (
    <group name={'Neighbourhood ' + d.id}>
      {diners.length > 0 && <Table base={centre(d)} />}
      {list.map((r, slot) => (
        <Walker
          seat={diners.indexOf(r)}
          key={r.id}
          r={r}
          d={d}
          slot={slot}
          activity={routine(r, clock).activity}
          alert={alert}
          others={others}
        />
      ))}
      {alert && alert.kind !== 'Crash' && <Responder alert={alert} />}
    </group>
  );
}
export function Citizens({ active }: { active: string }) {
  const [near, select] = useState('');
  useFrame(() => {
    const d =
      scene.room || scene.preview
        ? undefined
        : destinations.find((v) => distance(v, world.player) < (near === v.id ? 90 : 75));
    const id = d && active.split(',').includes(d.id) ? d.id : '';
    if (id !== near) select(id);
  });
  const d = destinations.find((v) => v.id === near);
  return d ? <Square key={d.id} d={d} /> : null;
}
