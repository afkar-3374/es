import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { Toys } from './Toys';
import { scene } from './client';
import { world } from '../world/state';
import { groundAt } from '../world/map';
import { ui } from '../world/interact';
import { game } from '../game/store';
import { sfx } from '../game/sfx';
import { type Stop, stops } from './tour';

// Daily trail points use the same device-local storage as the points board.
const key = 'es-town-finds-v1';
const day = () => Math.floor((Date.now() + 19800000) / 86400000);
let today = day();
const found = new Set<number>();
try {
  const data = JSON.parse(localStorage.getItem(key) || 'null');
  if (data?.day === today && Array.isArray(data.ids))
    for (const id of data.ids) if (Number.isInteger(id) && id >= 0 && id < stops.length * 3) found.add(id);
} catch {
  /* Private session */
}
export function countFinds(stop?: Stop) {
  const now = day();
  if (today !== now) {
    today = now;
    found.clear();
  }
  return stop ? [0, 1, 2].filter((i) => found.has(stop.id * 3 + i)).length : found.size;
}
const names = ['Mango', 'Hibiscus', 'Sailboat'];
function shape(kind: number) {
  const b = new Toys();
  if (kind === 0) {
    b.puff('#ffaf10', 0, 0, 0, 0.37, 0.46, 0.31, true);
    b.puff('#ff7425', 0.09, -0.14, 0, 0.31, 0.32, 0.285, true);
    b.bar('#835023', [0, 0.36, 0], [0.05, 0.59, 0], 0.031);
    b.puff('#33cd6b', -0.16, 0.47, 0, 0.23, 0.092, 0.13);
  } else if (kind === 1) {
    for (let j = 0; j < 6; j++) {
      const a = (Math.PI * j) / 3;
      b.puff(j % 2 ? '#ff4263' : '#ff726b', 0.29 * Math.cos(a), 0.29 * Math.sin(a), 0, 0.244, 0.244, 0.122, true);
    }
    b.puff('#ffcf26', 0, 0, 0, 0.215);
  } else {
    b.box('#ff693d', 0, -0.25, 0, 0.94, 0.18, 0.28);
    b.box('#6e3924', 0, 0.1, 0, 0.04, 0.72, 0.04);
    for (let j = 0; j < 10; j++) {
      const w = (10 - j) * 0.041;
      b.box('#fff4c9', -w / 2, -0.12 + j * 0.059, 0, w, 0.06, 0.085);
      b.box('#22c9dd', w / 2, -0.12 + j * 0.047, 0, w, 0.048, 0.085);
    }
  }
  return b.bake();
}
const skip = () => {};
function Find({ stop, index }: { stop: Stop; index: number }) {
  const ref = useRef<T.Group>(null);
  const id = stop.id * 3 + index,
    kind = (index + stop.id) % 3;
  const geo = useMemo(() => shape(kind), [kind]);
  const d = stop.id === 0 ? [3, 7.2, 11.7][index] : 3 + index * 2.6;
  const side = stop.id === 0 ? [-0.92, 0.88, -0.58][index] : [-0.88, 1, -1][index];
  const x = stop.x - Math.sin(stop.yaw) * d + Math.cos(stop.yaw) * side;
  const z = stop.z - Math.cos(stop.yaw) * d - Math.sin(stop.yaw) * side;
  useFrame(({ clock, camera }) => {
    const g = ref.current!,
      p = world.player,
      t = clock.elapsedTime;
    countFinds();
    g.visible = !scene.room && !found.has(id);
    if (!g.visible) return;
    const y = groundAt(x, z);
    g.position.set(x, y + 1.03 + 0.115 * Math.sin(t * 3 + index), z);
    g.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z) + 0.32 * Math.sin(t * 2);
    if (
      scene.phone ||
      scene.driver ||
      world.riding ||
      world.freeCam ||
      world.dismountAt ||
      world.seat ||
      Math.abs(y - p.y) > 2 ||
      Math.hypot(x - p.x, z - p.z) > 1.48
    )
      return;
    found.add(id);
    g.visible = false;
    try {
      localStorage.setItem(key, JSON.stringify({ day: today, ids: [...found] }));
    } catch {
      /* Session only */
    }
    const n = countFinds(stop),
      reward = n === 3 ? 15 : 5;
    game.addPoints(reward);
    if (n === 3) sfx.sell();
    else sfx.pick();
    ui.toast(n === 3 ? 'Trail complete! +15 points' : names[kind] + ' • ' + n + '/3 • +5 points');
  });
  return (
    <group ref={ref}>
      <mesh geometry={geo} raycast={skip}>
        <meshStandardMaterial vertexColors emissive="#ff9c30" emissiveIntensity={0.22} />
      </mesh>
      <mesh raycast={skip}>
        <torusGeometry args={[0.66, 0.025, 6, 36]} />
        <meshBasicMaterial color="#ffdf66" />
      </mesh>
      <mesh raycast={skip} position={[0.47, 0.48, 0]} scale={[0.1, 0.18, 0.1]}>
        <octahedronGeometry />
        <meshBasicMaterial color="#fffaad" />
      </mesh>
    </group>
  );
}
export function Finds({ stop }: { stop: Stop }) {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Find key={i} stop={stop} index={i} />
      ))}
    </>
  );
}
