import { useMemo } from 'react';
import { Toys } from './Toys';
import { connections } from './rail.mjs';
import { Board } from './Bay';
import { Counter } from './RegionalWorld';
import { CuboidCollider, RigidBody } from '@react-three/rapier';

const ink = '#10283b',
  steel = '#52768a',
  light = '#cafff9',
  amber = '#ffbb59';
const tickets = () => window.dispatchEvent(new Event('metro-open'));

function pavilion(id: string) {
  const b = new Toys(),
    routes = connections(id),
    stripe = routes[0].color;
  const wood = ['beach', 'palm', 'valley', 'forest', 'hills'].includes(id) ? '#ad693d' : '#c88c56';
  // Stone apron, a continuous tactile path and recessed floor lights.
  b.box('#94acb5', 0, -0.05, 1.45, 10, 0.21, 8.3);
  for (let i = -4; i <= 4; i++)
    for (let j = -2; j <= 5; j++)
      b.box((i + j) % 2 ? '#a8bdc6' : '#bccdd1', i * 1.1, 0.055, j + 0.1, 1.087, 0.04, 0.988);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) b.box(amber, s * 0.72, 0.085, 5.35 - j * 0.36, 0.16, 0.018, 0.32);
    for (let j = 0; j < 5; j++) b.box(light, s * 4.66, 0.084, 1 + j, 0.08, 0.018, 0.73);
    // Glazed concourse with a continuous stone plinth and deep metal reveals.
    b.box(ink, s * 3.46, 0.23, -0.13, 3.05, 0.34, 4.83);
    b.box(steel, s * 4.82, 2.15, -0.1, 0.22, 4.26, 4.94);
    b.box('#1b4056', s * 3.36, 2.2, -2.43, 2.98, 4.32, 0.23);
    for (let i = 0; i < 9; i++) {
      b.box(wood, s * (4.06 + i * 0.096), 2.22, 2.08, 0.053, 4.32, 0.51, -s * 0.27);
      b.box('#36556c', s * (2.06 + i * 0.34), 3.63, 1.91, 0.042, 1.1, 0.11);
    }
    for (const x of [1.93, 4.89]) {
      b.box(ink, s * x, 1.74, 2.08, 0.21, 3.45, 0.38);
      b.box(light, s * x, 1.78, 2.29, 0.04, 3.11, 0.035);
    }
    b.box(ink, s * 3.39, 3.01, 2.11, 2.83, 0.84, 0.38);
    b.box(stripe, s * 3.4, 2.56, 2.31, 2.81, 0.065, 0.06);
    b.box(steel, s * 3.34, 1.13, 1.66, 1.62, 1.6, 0.42);
    b.box(ink, s * 3.34, 1.51, 1.91, 1.39, 0.95, 0.16);
    b.box('#6ed6de', s * 3.34, 1.57, 2.01, 1.12, 0.56, 0.045);
    b.box(ink, s * 3.34, 1.12, 2.11, 1.56, 0.11, 0.5);
    b.box(amber, s * 3.03, 1.19, 2.2, 0.32, 0.038, 0.19);
    b.box(ink, s * 3.34, 0.74, 1.89, 0.94, 0.22, 0.11);
    b.box('#6effc4', s * 3.34, 0.84, 1.98, 0.88, 0.039, 0.05);
    // Swept columns support the cantilevered roof.
    b.bar(steel, [s * 4.81, 2.35, 2.04], [s * 5.36, 4.46, 3.61], 0.13, 1, 8);
    b.bar(steel, [s * 4.81, 2.35, 2.04], [s * 3.62, 4.46, 3.61], 0.115, 1, 8);
    b.box(ink, s * 1.42, 0.62, 1.42, 0.43, 1.11, 2.23);
    b.box('#91b4bc', s * 1.42, 1.2, 1.42, 0.45, 0.14, 2.33);
    b.box('#12344b', s * 1.42, 1.29, 2.14, 0.4, 0.11, 0.61);
    b.box('#4affba', s * 1.42, 1.37, 2.14, 0.26, 0.04, 0.28);
    b.box('#55ffb4', s * 1.42, 0.96, 2.55, 0.24, 0.065, 0.05);
    b.box(steel, s * 1.63, 2.14, -1.22, 0.18, 4.18, 2.48);
    b.box(ink, s * 1.25, 0.47, -1.08, 0.22, 0.76, 2.5);
    b.bar(light, [s * 1.23, 1.01, 0.1], [s * 1.23, 2.45, -2.41], 0.055);
    b.bar(steel, [s * 1.23, 0.57, 0.1], [s * 1.23, 2.01, -2.41], 0.23, 1, 8);
    for (let k = 0; k < 5; k++) b.box('#9dbfcf', s * 1.23, 0.57 + k * 0.29, -k * 0.51, 0.065, 0.87, 0.075);
  }
  b.box('#102133', 0, 2, -2.6, 3.38, 4.22, 0.21);
  for (let i = 0; i < 10; i++) {
    b.box('#496073', 0, 0.13 + i * 0.146, -0.07 - i * 0.25, 2.26, 0.155, 0.26);
    b.box(amber, 0, 0.213 + i * 0.146, 0.034 - i * 0.25, 2.2, 0.02, 0.042);
  }
  b.box(ink, 0, 2.91, 2.04, 3.74, 0.93, 0.32);
  b.box(light, 0, 2.43, 2.07, 3.55, 0.05, 0.35);
  b.box(ink, 0, 4.13, 2.24, 5.8, 1.42, 0.36);
  b.box(ink, 0, 4.02, -2.52, 5.8, 1.43, 0.26);
  // Shallow barrel canopy with bronze soffit, stringers and illuminated perimeter.
  for (let i = -15; i <= 15; i++) {
    const x = i * 0.36,
      y = 5.32 - 0.024 * x * x,
      angle = -0.048 * x;
    b.box('#d7e8e7', x, y, 0.34, 0.39, 0.22, 7.06, 0, 0, angle);
    b.box(ink, x, y - 0.17, 3.81, 0.39, 0.26, 0.17, 0, 0, angle);
    b.box(stripe, x, y - 0.29, 3.91, 0.39, 0.065, 0.06, 0, 0, angle);
    b.box(i % 5 === 0 ? light : wood, x, y - 0.19, 0.31, 0.196, 0.16, 6.92, 0, 0, angle);
    if (Math.abs(i) > 8) b.box(ink, x, 4.31, 1.99, 0.38, y - 4.32, 0.23);
  }
  for (const z of [-2.42, 2.09, 3.5]) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.97;
      b.box(steel, x, 5.01 - 0.024 * x * x, z, 1.02, 0.12, 0.14, 0, 0, -0.048 * x);
    }
  }
  return b.packed({ [light]: 1.4 });
}
export function StationHall({ id }: { id: string }) {
  const geo = useMemo(() => pavilion(id), [id]);
  return (
    <>
      <mesh geometry={geo}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.9, 1.22, .28]} position={[0, 3.64, 2.16]} />
        <CuboidCollider args={[1.7, 1, .12]} position={[0, 3.45, -2.6]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider args={[1.59, 2.13, 2.57]} position={[s * 3.32, 2.13, -0.09]} />
            <CuboidCollider args={[0.26, 0.7, 1.19]} position={[s * 1.42, 0.7, 1.4]} />
          </group>
        ))}
        <CuboidCollider args={[1.78, 1.25, 1.28]} position={[0, 1.25, -1.46]} />
      </RigidBody>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 3.44, 2.39, 1.84]}>
          <boxGeometry args={[2.86, 3.97, 0.06]} />
          <meshStandardMaterial
            color="#77d4ea"
            transparent
            opacity={0.34}
            roughness={0.14}
            metalness={0.37}
            depthWrite={false}
          />
        </mesh>
      ))}
      <Counter id={id} />
      <Board at={[0, 2.91, 2.26]} title="↑ Platforms" sub="Escalator   •   Lift" w={3.22} use={tickets} />
    </>
  );
}
