import { AnimalCare } from './AnimalCare';
import { think } from './ecology';
import { ranger } from './ranger';
import { hazards } from '../world/roadClub';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import {legStretch} from '../world/graphics';
import { ground } from './island';
import { scene, phone } from './client';
import {
  animals,
  activeAt,
  domestic,
  nearbyHabitat,
  advance,
  createMotion,
  isBird,
  visitors,
  species,
  type Animal,
  type Site,
} from './wildlifeData';
import { ranges, validFor } from './roaming';
import { quality } from '../world/quality';
import { encounter, reaction, register, visibleAnimals } from './encounters';
import { animalRig } from './animalRig';
import { Toys } from './Toys';

const saved = new WeakMap<Animal, ReturnType<typeof createMotion>>();
const noNeighbors: never[] = [];
function motionFor(a: Animal) {
  let m = saved.get(a);
  if (!m) {
    m = createMotion(a, Math.floor(Date.now() / 300000));
    // Start at different stages of a journey, even when a whole flock loads together.
    const count = Math.floor(m.random() * 36);
    for (let i = 0; i < count; i++)
      advance(m, a, 0.1, activeAt(a.kind, world.night > 0.55), { x: 3000, z: 3000 }, noNeighbors, (_, x, z) =>
        validFor(a, x, z),
      );
    saved.set(a, m);
  }
  return m;
}
export function Creature({ animal: a, mode }: { animal: Animal; mode?: 'pet' | 'zoo' | 'companion' }) {
  const k = a.kind;
  const pet = mode === 'pet' || mode === 'companion';
  const skeleton = useMemo(() => animalRig(k, a.seed), [k, a.seed]);
  const { rig, head, tail, feet, wings, neck, mesh } = skeleton;
  useEffect(() => () => skeleton.dispose(), [skeleton]);
  const root = useRef<T.Group>(null),
    snack = useRef<T.Mesh>(null);
  const state = useMemo(() => motionFor(a), [mode ? a.kind : a]);
  useEffect(() => (mode ? undefined : register(state)), [state, mode]);
  useEffect(() => {
    if (mode || isBird(k)) return;
    const pos = root.current!.position;
    hazards.set(pos, 'Animal');
    return () => {
      hazards.delete(pos);
    };
  }, [mode, k]);
  const movement = useRef({ walk: 0, first: true });
  useFrame((_, elapsed) => {
    const g = root.current!,
      m = movement.current,
      dt = Math.min(0.12, elapsed);
    const t = Date.now() / 1000;
    const awake = activeAt(k, world.night > 0.55);
    if (state.rescued) {
      g.visible = false;
      hazards.delete(g.position);
      return;
    }
    g.visible = !pet || !(world.riding || world.seat || scene.room || scene.preview || world.swimming);
    if (!g.visible) {
      m.first = true;
      return;
    }
    const r = mode ? undefined : reaction(state),
      age = r ? (performance.now() - r.start) * 0.001 : 0;
    const feeding = !!r && domestic(k);
    const player = world.player;
    if (pet && (m.first || Math.hypot(state.x - player.x, state.z - player.z) > 16)) {
      state.x = player.x + 1.4 * Math.sin(world.heading + 0.7);
      state.z = player.z + 1.4 * Math.cos(world.heading + 0.7);
      state.remaining = 0;
    }
    if (!mode) think(state, a, dt, awake);
    const p = advance(
      state,
      a,
      dt,
      awake,
      player,
      mode ? noNeighbors : visibleAnimals,
      (_, x, z) => validFor(a, x, z),
      !!r,
      !!world.riding,
      pet,
    );
    const pace = p.speed,
      phase = p.phase,
      level = ground(p.x, p.z);
    g.position.x = p.x;
    g.position.z = p.z;
    g.rotation.y = p.yaw;
    g.userData.activity = p.activity;
    m.walk += (dt * pace * (rig.type === 'bird' ? 16 : k === 'cat' ? 10 : k === 'elephant' ? 3.3 : 5.8)) / a.scale;
    const lift = Math.abs(Math.sin(m.walk)) * Math.min(0.045, pace * 0.038);
    g.rotation.z = 0;
    if (rig.type === 'walker') {
      const grazing = feeding || (p.activity === 'drinking' && p.speed < 0.35) || p.activity === 'foraging';
      const rest = p.activity === 'resting' || p.activity === 'injured' ? 1 : 0;
      p.climb = T.MathUtils.damp(
        p.climb,
        p.activity === 'climbing' && Math.hypot(p.x - a.x, p.z - a.z) < 0.65
          ? 2.2
          : p.activity === 'hiding'
            ? -0.14
            : 0,
        3,
        dt,
      );
      g.position.y = p.climb + level + 0.012 + lift + 0.009 * Math.sin(p.breath);
      const trunk = k === 'elephant';
      const bend = trunk
        ? r
          ? -0.92 * Math.sin(Math.min(1, age / 7) * Math.PI)
          : 0.09 * Math.sin(phase)
        : grazing
          ? 1.07 + 0.07 * Math.cos(8 * t)
          : rest
            ? 0.57
            : -0.082 * Math.sin(phase * 3);
      head.rotation.x = T.MathUtils.damp(head.rotation.x, bend, 5, dt);
      head.rotation.y = T.MathUtils.damp(head.rotation.y, grazing ? 0.08 * Math.sin(phase) : p.look, 4, dt);
      head.position.y =
        rig.y +
        rig.lift -
        (trunk ? 0 : Math.sin(Math.max(0, head.rotation.x)) * (rig.y + rig.lift - 0.28)) -
        rest * 0.16;
      head.position.z = rig.neck + 0.15 * Math.max(0, head.rotation.x);
      const dy = head.position.y - neck.position.y,
        dzHead = head.position.z - neck.position.z;
      neck.rotation.x = Math.atan2(dzHead, dy);
      neck.scale.y = Math.hypot(dy, dzHead);
      if (k === 'deer')
        tail.rotation.x = T.MathUtils.damp(tail.rotation.x, p.alarm > 0 || p.activity === 'escaping' ? 1.6 : 0, 7, dt);
      tail.rotation.y = Math.sin(p.breath * (feeding ? 3 : 1) + 0.72 * Math.sin(phase)) * (k === 'cat' ? 0.8 : 0.43);
      feet.forEach((leg, i) => {
        const stride = T.MathUtils.smoothstep(pace, 1.1, 3.2);
        const cycle=m.walk + (i >= 2 ? Math.PI : 0) + (i % 2 ? Math.PI * (0.53 + 0.47 * stride) : 0);
        const step=Math.sin(cycle);
        leg.rotation.x = rest ? -0.2 : step * Math.min(0.42, pace * 0.43);
        let target=1;
        if(!rest && Math.abs(p.climb)<.05 && (player.x-p.x)**2+(player.z-p.z)**2<36**2){
          const x=leg.position.x*scale,z=(leg.position.z-rig.hip*Math.sin(leg.rotation.x))*scale;
          const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
          const floor=ground(p.x+x*c+z*s,p.z+z*c-x*s,level);
          const swing=Math.max(0,-Math.cos(cycle))*Math.min(.15,pace*.12)*rig.hip;
          target=legStretch(rig.hip,(floor-level)/scale+swing,leg.rotation.x,lift/scale);
        }
        leg.scale.y=T.MathUtils.damp(leg.scale.y,target,22,dt);
      });
      if (snack.current) {
        snack.current.visible = feeding;
        snack.current.scale.setScalar(Math.max(0.06, 1 - age / 7));
      }
    } else if (rig.type === 'bird') {
      const air = p.flight;
      g.rotation.z = -p.tilt * air;
      const glide = p.activity === 'gliding' && air > 0.86 ? 0.12 : 1;
      const groundStride = Math.min(1, pace * 1.7) * (1 - air);
      g.rotation.x = -0.15 * air * (1 - air) * 4;
      head.position.z = 0.225 + 0.044 * groundStride * Math.sin(m.walk * 2);
      const high = pet ? 1.5 : k === 'gull' ? 2.55 : k === 'pigeon' ? 2.1 : k === 'owl' ? 3.2 : 4.7;
      const perch =
        !mode && a.seed < 120 && a.site !== 'range' && !awake && isBird(k) && k !== 'pigeon' && k !== 'gull';
      const floor = k === 'gull' && level < 0 ? -0.53 : level + (perch ? 2.25 * (1 - air) : 0) + 0.28 * scale;
      if (perch && p.activity === 'resting') {
        p.x = T.MathUtils.damp(p.x, a.x, 2, dt);
        p.z = T.MathUtils.damp(p.z, a.z, 2, dt);
      }

      g.position.y =
        floor + lift * (1 - air) + air * (high + 0.54 * Math.sin(phase * 0.61) - (r && k !== 'pigeon' ? 1.15 : 0));
      wings.forEach((wing, i) => {
        const side = i ? 1 : -1;
        wing.rotation.z = side * T.MathUtils.lerp(-1.24, (k === 'gull' ? 0.245 : 0.72) * glide * Math.sin(p.flap), air);
        wing.rotation.y = side * (1 - air) * 0.83;
      });
      feet.forEach((leg, i) => {
        const swing = Math.sin(m.walk + i * Math.PI);
        leg.rotation.x = groundStride * swing * 0.57 + air * 1.25;
        leg.position.y = -0.081 + 0.044 * groundStride * Math.max(0, Math.cos(m.walk + i * Math.PI));
        leg.scale.setScalar(Math.max(0.001, 1 - air * 1.32));
      });
      const peck = feeding || (air < 0.08 && p.activity === 'foraging' && Math.sin(p.phase * 4) > 0.25);
      head.rotation.x = T.MathUtils.damp(
        head.rotation.x,
        peck ? 1.02 + 0.2 * Math.cos(p.flap) : 0.08 * Math.sin(p.breath),
        12,
        dt,
      );
      head.rotation.y = T.MathUtils.damp(
        head.rotation.y,
        k === 'owl' && r ? Math.sin(age * 2) * 1.35 : p.look * 0.7,
        6,
        dt,
      );
      head.position.y = T.MathUtils.damp(head.position.y, peck ? -0.105 : 0.128, 11, dt);
      if (snack.current) snack.current.visible = feeding;
    } else {
      const dolphin = k === 'dolphin',
        turtle = k === 'turtle';
      const jump = Math.PI * (1 - p.leap);
      const crest = Math.sin(jump);
      const lift = dolphin ? (r ? 2.7 : 1.55) : 0.55;
      g.position.y = !awake ? -1.5 : turtle ? -0.68 + 0.08 * Math.sin(t * 2) + (r ? 0.14 : 0) : -0.87 + lift * crest;
      g.rotation.x = turtle ? 0.04 * Math.sin(t * 2) : p.leap > 0 ? -0.61 * Math.cos(jump) : 0.03;
      if (turtle) wings.forEach((fin, i) => (fin.rotation.z = (i ? 1 : -1) * 0.59 * Math.sin(t * (r ? 5 : 2))));
      else if (dolphin) tail.rotation.x = 0.41 * Math.sin(p.flap * 0.43);
      else tail.rotation.y = 0.55 * Math.sin(p.flap * 0.82);
    }
    m.first = false;
  });
  const scale =
    a.scale *
    (k === 'fish' ? 0.23 : k === 'cow' ? 1.16 : k === 'deer' ? 1.08 : k === 'elephant' ? 1.31 : k === 'hen' ? 1.22 : 1);
  return (
    <group
      name={(mode || 'Wildlife') + ' ' + k}
      ref={root}
      scale={scale}
      userData={{
        interact: mode
          ? {
              label: pet ? 'Care for pet' : species[k][0] + ' · Safari',
              reach: 6,
              onUse: () =>
                mode === 'companion' ? ranger.show() : pet ? phone('Zity Life', undefined, 'Pets') : phone('Safari'),
            }
          : {
              label: species[k][1] + ' · ' + species[k][0],
              reach: 7,
              onUse: () => (state.hurt ? ranger.show() : encounter(state)),
            },
      }}
    >
      <primitive object={mesh} />
      {domestic(k) && (
        <mesh
          ref={snack}
          visible={false}
          position={[0, rig.type === 'bird' ? -0.225 : 0.084, rig.type === 'walker' ? rig.length + 0.27 : 0.39]}
          scale={[0.62, 0.28, 0.56]}
        >
          <icosahedronGeometry args={[0.16, 0]} />
          <meshLambertMaterial color={k === 'cow' || k === 'goat' ? '#82bc37' : '#eab057'} />
        </mesh>
      )}
    </group>
  );
}

function habitatDetails(site: Site) {
  const b = new Toys(),
    wood = '#875332';
  for (const animal of animals) {
    if (animal.site !== site || !['owl', 'hornbill', 'parrot'].includes(animal.kind)) continue;
    const { x, z } = animal,
      y = ground(x, z);
    b.bar(wood, [x, y, z], [x, y + 2.2, z], 0.069);
    b.bar(wood, [x - 0.62, y + 2.2, z], [x + 0.62, y + 2.2, z], 0.064);
  }
  if (site === 'farm' || site === 'wood') {
    const farm = site === 'farm',
      cx = farm ? 586 : -303,
      cz = farm ? 589 : -1251;
    for (let i = 0; i < 68; i++) {
      const x = cx + Math.sin(i * 57.87) * 8,
        z = cz + Math.cos(i * 38.45) * 5.6,
        y = ground(x, z);
      for (const s of [-1, 1])
        b.bar(
          i % 3 ? '#629636' : '#a9c138',
          [x, y, z],
          [x + s * 0.083, y + 0.21 + (i % 6) * 0.035, z + 0.053],
          0.035,
          0.05,
          4,
        );
      if (i % 6 === 0) b.puff(i % 4 ? '#fff1cf' : '#ff9c34', x + 0.09, y + 0.232, z + 0.05, 0.075);
    }
    if (farm) {
      for (let i = -4; i <= 4; i++) {
        const x = cx + i * 2;
        b.box(wood, x, 0.64, cz - 6, 0.155, 1.28, 0.155);
        if (i !== 4) for (const y of [0.49, 1]) b.box('#e4ba78', x + 1, y, cz - 6, 2, 0.126, 0.103);
      }
      for (const x of [579, 593]) {
        b.box('#c38a39', x, 0.41, 592, 1.62, 0.82, 1.12);
        for (const s of [-1, 1]) b.box('#fbd783', x + s * 0.46, 0.41, 592, 0.082, 0.85, 1.14);
      }
    }
  }
  if (site === 'garden' || site === 'wood') {
    const x = site === 'garden' ? -22 : -308,
      z = site === 'garden' ? 31 : -1252,
      y = ground(x, z);
    b.drum('#74422a', x, y + 1.42, z, 0.18, 2.84, 0.79, 8);
    b.puff('#3e9450', x, y + 3.52, z, 1.8, 1.16, 1.8);
    b.bar('#74422a', [x, y + 1.7, z], [x + 1, y + 2.2, z], 0.12);
    b.puff('#ac6e34', x + 0.88, y + 2.29, z, 0.39, 0.137, 0.35);
    for (const i of [-1, 0, 1]) b.puff('#fffce2', x + 0.88 + i * 0.13, y + 2.4, z, 0.063, 0.085, 0.06);
  }
  return b.packed();
}
function HabitatScene({ site }: { site: Site }) {
  const compact = quality.level === 0;
  const seed = useMemo(() => Math.floor(Math.random() * 2147483647), [site]);
  const residents = useMemo(() => visitors(site, seed, compact), [site, seed, compact]);
  const details = useMemo(() => habitatDetails(site), [site]);
  return (
    <group name={'Habitat ' + site}>
      {details.attributes.position.count > 0 && (
        <mesh geometry={details} raycast={() => {}}>
          <meshLambertMaterial vertexColors />
        </mesh>
      )}
      {residents.map((a) => (
        <Creature key={a.seed} animal={a} />
      ))}
    </group>
  );
}
export function Wildlife() {
  const sample = useMemo(ranges, []);
  const [roamers, change] = useState<Animal[]>([]);
  const last = useRef({ x: Infinity, z: Infinity, t: 0 });
  const [active, set] = useState<Site>();
  useFrame(() => {
    const p = world.dismountAt ?? world.player;
    const h = scene.room || scene.preview ? undefined : nearbyHabitat(p.x, p.z, active ? 104 : 88)?.id;
    if (active !== h) set(h);
    const now = performance.now();
    const prev = last.current;
    if (scene.room || scene.preview) {
      if (roamers.length) change([]);
      prev.x = Infinity;
    } else if (Math.hypot(p.x - prev.x, p.z - prev.z) > 7 || now - prev.t > 5000 || h !== active) {
      last.current = { x: p.x, z: p.z, t: now };
      const group = sample(p, Date.now() / 1000, world.night > 0.55, quality.level === 0 ? (h ? 5 : 8) : h ? 9 : 13);
      if (group.length !== roamers.length || group.some((a, i) => a !== roamers[i])) change(group);
    }
  });
  return (
    <>
      <AnimalCare />
      {active && <HabitatScene site={active} />}
      <group name="Roaming wildlife">
        {roamers.map((a) => (
          <Creature key={a.seed + '-' + a.kind} animal={a} />
        ))}
      </group>
    </>
  );
}
