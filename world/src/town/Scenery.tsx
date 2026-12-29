import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as T from 'three';
import { Toys } from './Toys';
import { Board } from './Bay';
import { phone, townTime } from './client';
import { course, type Place } from './city.mjs';
import { world } from '../world/state';

const gold = '#ffbd54',
  night = '#19334d',
  white = '#e8fbff',
  azure = '#58cbfe',
  green = '#288461',
  wood = '#895133',
  cyan = '#71ffde';
type Box = [number, number, number, number, number, number];
function make(p: Place, season: number, gardens: number) {
  const b = new Toys(),
    walls: Box[] = [];
  function block(c: string, ...args: Box) {
    b.box(c, ...args);
    walls.push(args);
  }
  const id = p.id,
    sky = id === 'sky',
    snow = id === 'snow',
    water = ['mangrove', 'reef', 'waterpark', 'fishing', 'bridge'].includes(id);
  const leaf = ['#55ad51', '#1f9a74', '#c78332', '#469079'][season];
  function tree(x: number, z: number, h: number) {
    b.drum(wood, x, h * 0.45, z, 0.38, h * 0.9, 0.62, 7);
    if (snow) {
      for (let j = 0; j < 3; j++)
        b.drum(j % 2 ? '#386569' : white, x, h * 0.55 + j * 1.65, z, 2.85 - j * 0.6, 4, 0.01, 8);
    } else
      for (let j = 0; j < 3; j++)
        b.puff(
          [leaf, green, '#91c64e'][j],
          x + Math.cos(j * 2) * 1.13,
          h + j * 0.76,
          z + Math.sin(j * 2) * 1.4,
          2.67,
          2.84,
          2.7,
        );
  }
  if (sky) {
    block(night, 0, -0.75, 0, 70, 1.5, 70);
    for (const side of [-1, 1]) {
      block(cyan, side * 34.8, 0.73, 0, 0.3, 1.5, 70);
      block(cyan, 0, 0.73, side * 34.8, 70, 1.5, 0.3);
      b.drum('#6694cb', side * 17, -3, 0, 10, 6, 1.6, 12);
    }
  }
  const surface = snow
    ? '#deeff5'
    : id === 'dunes'
      ? '#eeb670'
      : water
        ? '#129ca9'
        : sky
          ? '#2b4963'
          : id === 'training'
            ? '#a2694c'
            : id === 'cavern'
              ? '#40516b'
              : id === 'underground'
                ? night
                : '#538964';
  b.box(surface, 0, 0.015, 0, sky ? 69 : 76, 0.03, sky ? 69 : 76);
  if (water) {
    for (let j = 0; j < 34; j++)
      b.box('#79ddd5', Math.sin(j * 39) * 31, 0.042, j * 2 - 33, 1.2 + (j % 5), 0.02, 0.08);
    for (let j = -28; j <= 28; j++) b.box(j % 2 ? wood : '#b48052', 0, 0.059, j, 5, 0.08, 0.94);
    for (let j = -7; j <= 7; j++) for (const s of [-1, 1]) b.drum(wood, s * 2.55, 0.72, j * 4, 0.13, 1.5);
  }
  if (id === 'bridge') {
    for (const s of [-1, 1]) {
      for (const z of [-19, 19]) block(night, s * 2.8, 7, z, 0.54, 14, 0.57);
      for (let j = -19; j < 19; j++) {
        const h = 3 + (j * j) / 33;
        b.bar(gold, [s * 2.8, h, j], [s * 2.8, 3 + (j + 1) ** 2 / 33, j + 1], 0.14);
        if (j % 2 === 0) b.bar(white, [s * 2.8, h, j], [s * 2.8, 1, j], 0.055);
      }
      b.bar(white, [s * 2.8, 1, -28], [s * 2.8, 1, 28], 0.1);
    }
  }
  if (['village', 'fishing', 'ruins'].includes(id)) {
    for (let j = 0; j < 10; j++) {
      const x = (j % 2 ? 1 : -1) * (11 + (j % 3) * 3),
        z = Math.floor(j / 2) * 13 - 26;
      const ruin = id === 'ruins';
      if (ruin) {
        for (let k = -2; k <= 2; k++) {
          const h = 1 + Math.sin(j * k + 1) ** 2 * 6;
          block('#78685d', x + k * 1.55, h / 2, z, 1.43, h, 2);
        }
        b.puff(green, x, 2, z, 2, 1.4, 1.8);
      } else {
        block('#ffe3a8', x, 2, z, 8, 4, 7);
        b.drum('#b64b36', x, 5.1, z, 6.4, 2.3, 0.38, 4);
        b.box(wood, x, 1.38, z + 3.51, 1.5, 2.8, 0.14);
        for (const s of [-1, 1]) b.box('#267984', x + s * 2.4, 2, z + 3.52, 1.36, 1.42, 0.09);
        if (id === 'fishing') {
          b.puff(gold, x - 5, 0.5, z + 3, 1.1, 0.61, 3.2);
          b.bar(wood, [x - 5, 0.5, z + 3], [x - 5, 6, z + 3], 0.11);
        }
      }
      tree(x * 1.9, z + 3, 7);
    }
  }
  if (['rainforest', 'tea', 'mangrove', 'snow', 'dunes', 'reef', 'cavern'].includes(id)) {
    for (let i = 0; i < 96; i++) {
      const angle = i * 2.4,
        r = 10 + (i % 25),
        x = Math.sin(angle) * r,
        z = Math.cos(angle) * r;
      if (Math.abs(x) < 4) continue;
      if (id === 'rainforest' || id === 'mangrove' || (snow && i % 3 === 0)) {
        tree(x, z, id === 'rainforest' ? 9 + (i % 11) : 5 + (i % 3));
        if (id === 'mangrove')
          for (let j = 0; j < 4; j++)
            b.bar(wood, [x, 2, z], [x + Math.cos(j * 1.6) * 2, 0, z + Math.sin(j * 1.6) * 2], 0.17);
      } else if (id === 'tea') {
        for (let k = -16; k <= 16; k++)
          if (i < 15 && Math.abs(k) > 2)
            b.puff(i % 2 ? green : leaf, k * 1.95, 1, i * 4.7 - 34 + Math.sin(k * 0.43) * 2, 1.46, 1.26, 1.6);
      } else if (id === 'reef') {
        for (let j = 0; j < 4; j++)
          b.bar(
            ['#df7283', gold, '#c298ff'][i % 3],
            [x, 0, z],
            [x + Math.cos(j * 2), 0.5 + j * 0.35, z + Math.sin(j * 2)],
            0.21,
            0.44,
          );
      } else if (id === 'cavern') {
        b.drum('#544867', x, 11, z, 2, 8 + (i % 4), 0.09, 6);
        if (i % 3 === 0) b.drum(i % 2 ? cyan : '#b282ff', x, 1.5, z, 1, 3, 0.01, 5);
      } else {
        const h = (snow ? 2 : 1) * (2 + (i % 7)),
          w = snow ? 4 : 5;
        b.drum(snow ? '#9ebbd0' : '#da974f', x, h / 2, z, w, h, 0.04, 8);
        if (snow) b.drum(white, x, h * 0.9, z, 1.5, h * 0.33, 0.03, 8);
      }
    }
    if (id === 'cavern') b.drum('#188baf', 0, 0.06, -9, 7, 0.12, 1, 32);
  }
  if (id === 'underground' || id === 'cavern') {
    block('#302944', 0, 16, 0, 72, 2, 72);
    for (let k = -4; k <= 4; k++)
      for (const s of [-1, 1]) {
        const x = s * 34,
          z = k * 8;
        block('#433756', x, 7.5, z, 5, 15, 8);
        b.puff('#655777', x, 7, z, 6, 11, 5);
        b.box(cyan, s * 5, 14.85, z, 0.12, 0.18, 6);
      }
  }
  if (['sky', 'tech', 'industry', 'underground'].includes(id)) {
    for (const s of [-1, 1])
      for (let j = -2; j <= 2; j++) {
        const x = s * (12 + Math.abs(j % 2) * 9),
          z = j * 12,
          h = id === 'underground' ? 10 : id === 'industry' ? 7 : 12 + (j + 2) * 5 + (s + 1) * 4;
        block(j % 2 ? night : '#365470', x, h / 2, z, 9, h, 9);
        for (let l = 1; l < h; l += 2) {
          b.box(j % 2 ? cyan : azure, x, l, z, 9.12, 0.45, 9.12);
          b.box(gold, x + s * 4.5, l, z, 0.22, 1.5, 1);
        }
        if (id === 'industry') {
          b.drum('#a05439', x, h + 4, z, 1.15, 9, 0.75, 9);
          b.drum(white, x, h + 7, z, 0.91, 0.85);
        }
      }
  }
  if (id === 'training') {
    for (let j = -4; j <= 4; j++)
      for (const s of [-1, 1]) {
        block('#766444', s * 25, 1.6, j * 6, 4, 3.2, 5);
        b.box('#d4b675', s * 25, 3.3, j * 6, 4.3, 0.28, 5.1);
      }
    for (const [x, z] of course.slice(0, 3)) {
      for (const s of [-1, 1]) b.box(night, x + s * 2, 1.85, z, 0.2, 3.7, 0.2);
      b.box(gold, x, 3.65, z, 4.42, 0.36, 0.35);
    }
  }
  if (id === 'waterpark') {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 44; j++) {
        const u = j * 0.19,
          v = u + 0.19;
        b.bar(
          s > 0 ? '#fa6775' : gold,
          [s * 14 + Math.cos(u) * 6, 12 - j * 0.256, Math.sin(u) * 6],
          [s * 14 + Math.cos(v) * 6, 12 - (j + 1) * 0.256, Math.sin(v) * 6],
          1.1,
          1,
          12,
        );
      }
      block(white, s * 14, 6.2, 0, 1.2, 12.4, 1.2);
    }
  }
  if (id === 'festival') {
    block(night, 0, 0.92, -8, 22, 1.84, 11);
    for (let i = -5; i <= 5; i++)
      b.box(i % 2 ? '#ff58aa' : cyan, i * 1.83, 5, -13, 1.73, 6 + 2 * Math.sin(i), 0.24);
    for (const s of [-1, 1]) block(night, s * 10, 3, -3, 2, 6, 2);
    for (let j = 0; j < gardens; j++) {
      const x = (j % 2 ? 1 : -1) * 17,
        z = Math.floor(j / 2) * 6 - 12;
      b.box('#c58865', x, 0.38, z, 4, 0.76, 4);
      tree(x, z, 5);
      for (let i = 0; i < 12; i++)
        b.puff(i % 2 ? gold : '#ff75ac', x + 1.4 * Math.sin(i), 1, z + 1.4 * Math.cos(i), 0.42);
    }
  }
  return { geo: b.bake(), walls };
}
export function Scenery({ p, gardens }: { p: Place; gardens: number }) {
  const season = Math.floor(new Date(townTime()).getUTCMonth() / 3);
  const { geo, walls } = useMemo(() => make(p, season, gardens), [p, season, gardens]);
  const lights = useRef<T.Group>(null),
    sky = p.id === 'sky';
  useFrame(({ clock }) => {
    if (lights.current)
      lights.current.children.forEach((m, i) => (m.rotation.z = Math.sin(clock.elapsedTime * 1.7 + i) * 0.6));
  });
  const open = () => phone('City', undefined, p.id);
  return (
    <group name={'Atlas ' + p.id} position={[p.x, p.y + (sky ? 62 : 0), p.z]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {walls.map(([x, y, z, w, h, d], i) => (
          <CuboidCollider key={i} args={[w / 2, h / 2, d / 2]} position={[x, y, z]} />
        ))}
      </RigidBody>
      <Board at={[0, 2, 0]} w={5.5} title={p.name} sub="EXPLORE • CITY ATLAS" use={open} />
      {p.id === 'training' &&
        course
          .slice(0, 3)
          .map(([x, z], i) => (
            <Board
              key={i}
              at={[x, 3.54, z + 0.2]}
              w={3}
              title={i ? 'Gate ' + i : 'Start / finish'}
              sub="TRAINING GROUNDS"
              use={open}
            />
          ))}
      {p.id === 'festival' && (
        <group ref={lights}>
          {[-7, -4, 4, 7].map((x) => (
            <mesh key={x} position={[x, 7, -6]}>
              <cylinderGeometry args={[2.2, 0.12, 10, 12]} />
              <meshBasicMaterial
                color={x > 0 ? cyan : '#ff77ea'}
                transparent
                depthWrite={false}
                opacity={0.34}
              />
            </mesh>
          ))}
        </group>
      )}
      {sky && (
        <Board
          at={[0, 1.6, 19]}
          title="Down to street"
          sub="RETURN"
          w={5}
          use={() => {
            if (!world.riding) phone('City', undefined, 'sky');
          }}
        />
      )}
    </group>
  );
}
