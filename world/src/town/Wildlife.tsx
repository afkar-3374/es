import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { ground } from './island';
import { scene, phone } from './client';
import { animals, activeAt, domestic, nearbyHabitat, path, species, type Animal, type Site } from './wildlifeData';
import { encounter, reaction } from './encounters';
import { animalRig } from './animalRig';
import { Toys } from './Toys';

export function Creature({ animal: a, mode }: { animal: Animal; mode?: 'pet' | 'zoo' }) {
  const k = a.kind;
  const pet = mode === 'pet';
  const skeleton = useMemo(() => animalRig(k), [k]);
  const { rig, head, tail, feet, wings, neck, mesh } = skeleton;
  useEffect(() => () => skeleton.dispose(), [skeleton]);
  const root = useRef<T.Group>(null),
    snack = useRef<T.Mesh>(null);
  const movement = useRef({ walk: 0, air: 0, first: true, avoid: 0 });
  useFrame((_, elapsed) => {
    const g = root.current!,
      m = movement.current,
      dt = Math.min(0.1, elapsed);
    const t = Date.now() / 1000;
    const night = world.night > 0.55,
      awake = activeAt(k, night);
    g.visible = !pet || !(world.riding || world.seat || scene.room || scene.preview || world.swimming);
    if (!g.visible) {
      m.first = true;
      return;
    }
    const r = mode ? undefined : reaction(a.site, k),
      age = r ? (performance.now() - r.start) * 0.001 : 0;
    const feeding = !!r && domestic(k);
    const p = path(a, t, night);
    if (pet) {
      const angle = world.heading + 0.77;
      p.x = world.player.x + Math.sin(angle) * 1.64;
      p.z = world.player.z + Math.cos(angle) * 1.64;
      const dx = p.x - g.position.x,
        dz = p.z - g.position.z;
      p.speed = Math.min(2, Math.hypot(dx, dz) * 4);
      if (p.speed < 0.15) p.yaw = angle + Math.PI;
      else p.yaw = Math.atan2(dx, dz);
      if (Math.hypot(dx, dz) > 16) m.first = true;
    }
    const dx = world.player.x - a.x,
      dz = world.player.z - a.z;
    const shy = !mode && k === 'deer' && Math.hypot(dx, dz) < 3;
    m.avoid = T.MathUtils.damp(m.avoid, shy ? 1 : 0, 4, dt);
    const x = T.MathUtils.lerp(p.x, a.x - Math.sign(dx) * a.r, m.avoid);
    const z = T.MathUtils.lerp(p.z, a.z - a.r * 0.5, m.avoid);
    const watching = feeding || (!!r && (k === 'elephant' || k === 'deer'));
    const pace = watching ? 0 : p.speed;
    if (!watching || m.first) {
      g.position.x = m.first ? x : T.MathUtils.damp(g.position.x, x, 5, dt);
      g.position.z = m.first ? z : T.MathUtils.damp(g.position.z, z, 5, dt);
    }
    const yaw = watching
      ? Math.atan2(world.player.x - g.position.x, world.player.z - g.position.z)
      : !awake
        ? 0.38
        : shy
          ? Math.atan2(-dx, -dz)
          : p.yaw;
    const diff = yaw - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (m.first ? 1 : 1 - Math.exp(-dt * 6));
    m.first = false;
    const level = ground(g.position.x, g.position.z);
    const phase = p.phase;
    m.walk += dt * pace * 6;
    if (rig.type === 'walker') {
      const grazing = feeding || (!r && awake && k !== 'cat' && pace < 0.3);
      const rest = awake ? 0 : 1;
      g.position.y = level + 0.012;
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
      head.rotation.y = 0.17 * Math.sin(phase * 1.3);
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
      tail.rotation.y = Math.sin(t * (feeding ? 7 : 2) + a.seed) * (k === 'cat' ? 0.8 : 0.43);
      feet.forEach((leg, i) => {
        const step = Math.sin(m.walk) * (i === 0 || i === 3 ? 1 : -1);
        leg.rotation.x = rest ? -0.2 : step * Math.min(0.42, pace * 0.43);
      });
      if (snack.current) {
        snack.current.visible = feeding;
        snack.current.scale.setScalar(Math.max(0.06, 1 - age / 7));
      }
    } else if (rig.type === 'bird') {
      const flying = k !== 'hen' && awake && (k !== 'pigeon' || !!r || Math.cos(phase) > 0.25);
      m.air = T.MathUtils.damp(m.air, flying ? 1 : 0, 3, dt);
      const high = pet ? 1.5 : k === 'gull' ? 2.55 : k === 'pigeon' ? 2.1 : k === 'owl' ? 3.2 : 4.7;
      const perch = !mode && !awake && k !== 'hen' && k !== 'pigeon' && k !== 'gull';
      const floor = k === 'gull' ? -0.53 : level + (perch ? 2.25 : 0) + 0.28 * a.scale;
      g.position.y = floor + m.air * (high + 0.72 * Math.sin(phase * 2) - (r && k !== 'pigeon' ? 1.15 : 0));
      wings.forEach((wing, i) => {
        const side = i ? 1 : -1;
        wing.rotation.z =
          side * T.MathUtils.lerp(-1.24, (k === 'gull' ? 0.245 : 0.72) * Math.sin(t * 10 + a.seed), m.air);
        wing.rotation.y = side * (1 - m.air) * 0.83;
      });
      feet[0].scale.setScalar(m.air < 0.6 ? 1 : 0.001);
      head.rotation.x = feeding ? 1.02 + 0.2 * Math.cos(t * 10) : 0.08 * Math.sin(t * 3);
      head.rotation.y = k === 'owl' && r ? Math.sin(age * 2) * 1.35 : 0.2 * Math.sin(t * 1.4);
      head.position.y = feeding ? -0.105 : 0.128;
      if (snack.current) snack.current.visible = feeding;
    } else {
      const dolphin = k === 'dolphin',
        turtle = k === 'turtle';
      const jump = r ? Math.sin((age * Math.PI * 2) / 3 - a.seed * 0.35) : Math.sin(phase * 2);
      const crest = Math.max(0, jump);
      const lift = dolphin ? (r ? 2.7 : 1.55) : 0.55;
      g.position.y = !awake ? -1.5 : turtle ? -0.68 + 0.08 * Math.sin(t * 2) + (r ? 0.14 : 0) : -0.87 + lift * crest;
      g.rotation.x = turtle
        ? 0.04 * Math.sin(t * 2)
        : jump > 0
          ? -0.61 * Math.cos(r ? (age * Math.PI * 2) / 3 - a.seed * 0.35 : phase * 2)
          : 0.03;
      if (turtle) wings.forEach((fin, i) => (fin.rotation.z = (i ? 1 : -1) * 0.59 * Math.sin(t * (r ? 5 : 2))));
      else if (dolphin) tail.rotation.x = 0.41 * Math.sin(t * 4 + a.seed);
      else tail.rotation.y = 0.55 * Math.sin(t * 9 + a.seed);
    }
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
              onUse: () => (pet ? phone('Zity Life', undefined, 'Pets') : phone('Safari')),
            }
          : { label: species[k][1] + ' · ' + species[k][0], reach: 7, onUse: () => encounter(a.site, k) },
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
  return b.packed();
}
function HabitatScene({ site }: { site: Site }) {
  const details = useMemo(() => habitatDetails(site), [site]);
  return (
    <group name={'Habitat ' + site}>
      {details.attributes.position.count > 0 && (
        <mesh geometry={details} raycast={() => {}}>
          <meshLambertMaterial vertexColors />
        </mesh>
      )}
      {animals
        .filter((a) => a.site === site && a.kind !== 'dog')
        .map((a) => (
          <Creature key={a.seed} animal={a} />
        ))}
    </group>
  );
}
export function Wildlife() {
  const [active, set] = useState<Site>();
  useFrame(() => {
    const p = world.dismountAt ?? world.player;
    const h = scene.room || scene.preview ? undefined : nearbyHabitat(p.x, p.z, active ? 104 : 88)?.id;
    if (active !== h) set(h);
  });
  return active ? <HabitatScene site={active} /> : null;
}
