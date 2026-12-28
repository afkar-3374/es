import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { town, scene } from './client';
import { me } from '../net/net';
import { Board } from './Bay';
import { Toys } from './Toys';
import { useFigure } from './Figure';
import { site } from './rail.mjs';
import { input } from '../player/input';
import { stepInto, finish, type Passage } from './stationAccess';

const dark = '#102339',
  mint = '#71ffe2',
  cream = '#fff2bd';
const ease = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};
// A shared cutaway hall avoids cutting shafts through hills, roads and other lines.
// Only the travelling client mounts it. The network position stays at the entrance.
function hall(color: string) {
  const b = new Toys();
  b.box(dark, 0, 2, -2.3, 40, 24, 0.3);
  for (let i = -15; i <= 15; i++) {
    b.box(i % 2 ? '#21435b' : '#254b62', i, 2, -2.09, 0.98, 15, 0.12);
    b.box(i % 4 ? '#507188' : mint, i, 2, -1.99, 0.035, 14, 0.05);
    b.box('#e0a775', i, 8, -1.83, 0.44, 1, 0.2);
  }
  for (const y of [-0.5, 3.5, 7.5]) {
    b.box(color, 0, y, -1.87, 32, 0.31, 0.1);
    b.box(cream, 0, y + 0.21, -1.86, 32, 0.035, 0.12);
  }
  for (const s of [-1, 1]) {
    const y = s === 1 ? 4 : 0;
    b.box('#354d63', s * 4.72, y - 0.45, 0, 1.44, 0.9, 3.4);
    b.box('#cadce5', s * 4.72, y - 0.06, 0, 1.44, 0.12, 3.4);
    b.box(color, s * 4.72, y - 0.18, 1.72, 1.44, 0.18, 0.05);
    for (let i = 0; i < 5; i++) b.box(cream, s * (4.1 + i * 0.09), y + 0.01, 0, 0.04, 0.02, 3.3);
    const z = s * 1.02;
    b.bar(dark, [-4, -0.26, z], [4, 3.74, z], 0.34, 1, 8);
    for (let i = 0; i < 17; i++) b.box('#78a4bb', -4 + i * 0.5, 0.31 + i * 0.25, z, 0.052, 1.23, 0.055);
    b.bar(dark, [-4, 0.98, z], [4, 4.98, z], 0.087);
    b.bar(mint, [-4, 0.86, z], [4, 4.86, z], 0.038);
    for (let i = -2; i < 9; i++) {
      b.box('#223549', 7 + s * 1.47, i, 0.4, 0.25, 0.09, 2.9);
      b.box(i % 4 === 0 ? cream : '#80afa9', 7 + s * 1.48, i, 1.86, 0.18, 0.07, 0.05);
    }
    b.box('#537890', 7 + s * 1.42, 3, 0.3, 0.18, 11, 2.8);
    b.box(cream, 7 + s * 1.39, 3, 1.73, 0.06, 11, 0.06);
  }
  b.box('#162c46', 0, 1.54, 0, 9, 0.61, 2, 0, 0, Math.atan(0.5));
  return b.packed();
}
function cab(color: string) {
  const b = new Toys();
  b.box(dark, 0, 1.38, -0.97, 2.56, 2.86, 0.15);
  for (const y of [0, 2.75]) {
    b.box('#56738a', 0, y, 0, 2.7, 0.16, 2.25);
    b.box(color, 0, y, 1.14, 2.7, 0.08, 0.06);
  }
  for (const s of [-1, 1]) {
    b.box('#a9bbcd', s * 1.27, 1.38, 0, 0.14, 2.7, 2.17);
    b.box(mint, s * 1.15, 1.4, -0.85, 0.08, 2.46, 0.08);
    b.box(cream, 0, 2.61, s * 0.64, 2.42, 0.05, 0.08);
  }
  b.box(color, 0, 1, -0.83, 2.4, 0.14, 0.08);
  for (const side of [-1, 1]) {
    b.box('#19324a', side * 1.21, 1.37, 1.07, 0.09, 2.7, 0.1);
    b.box(cream, side * 1.19, 1.37, 1.13, 0.027, 2.56, 0.035);
  }
  b.box('#19324a', 0.92, 1.32, 0.88, 0.26, 0.72, 0.14);
  for (let i = 0; i < 4; i++) b.box(i === 2 ? mint : cream, 0.92, 1.1 + 0.15 * i, 0.96, 0.1, 0.084, 0.05);
  return b.packed();
}
function panel() {
  const b = new Toys();
  b.box('#92b1c4', 0, 0.47, 0, 1.26, 0.79, 0.08);
  b.box('#244257', 0, 2.49, 0.06, 1.26, 0.35, 0.06);
  b.box(mint, 0, 0.89, 0.06, 1.24, 0.08, 0.06);
  return b.packed();
}
function tread() {
  const b = new Toys();
  b.box('#577184', 0, -0.126, 0, 0.397, 0.25, 1.92);
  b.box('#ffcc63', -0.174, 0.006, 0, 0.045, 0.012, 1.92);
  b.box('#ffd365', 0, -0.016, 0.968, 0.399, 0.04, 0.02);
  return b.packed();
}
export function Concourse({ ride }: { ride: Passage }) {
  const { track, mode, up, camera, id } = ride;
  const lift = mode === 'Lift';
  const rider = useFigure(town().me?.look ?? me.look);
  const [shell, car, door, step] = useMemo(() => [hall(track.color), cab(track.color), panel(), tread()], [track]);
  const steps = useRef<T.InstancedMesh>(null),
    cabin = useRef<T.Group>(null);
  const landing = useRef<T.Group>(null);
  const doors = useRef<(T.Mesh | null)[]>([]);
  const matrix = useMemo(() => new T.Matrix4(), []);
  const held = useRef(true);
  useFrame(({ size }, dt) => {
    const forward = input.forward + input.joystick.y > 0.4;
    if (forward && !held.current) stepInto(ride);
    held.current = forward;
    const ms = performance.now() - ride.start;
    const leaving = ride.stage === 'leaving';
    if (leaving && ms >= 950) return finish(ride);
    const walk =
      ride.stage === 'enter' ? -1 : leaving ? ease(ms / 950) : ride.stage === 'moving' ? ease(ms / 950) - 1 : 0;
    const p =
      ride.stage === 'enter' ? 0 : ride.stage === 'moving' ? Math.min(1, Math.max(0, (ms - 950) / ride.duration)) : 1;
    if (p === 1 && ride.stage === 'moving') ride.stage = 'leave';
    if (scene.phone || world.dismountAt || world.seat || world.riding) return finish(ride, true);

    const k = lift ? ease((p - 0.22) / 0.56) : Math.min(1, Math.max(0, (p - 0.08) / 0.84));
    const f = up ? k : 1 - k;
    const x = lift ? 7 : -4 + 8 * f + (up ? 1 : -1) * walk * 1.23,
      y = 4 * f;
    const opening = 1 - ease((p - 0.04) / 0.17) + ease((p - 0.79) / 0.17);
    // Show only the landing at the open end of the shaft in this cutaway.
    landing.current!.visible = lift && (k === 0 || k === 1);
    landing.current!.position.y = y;
    cabin.current!.position.y = lift ? y : 0;
    doors.current.forEach((d, i) => {
      if (d) d.position.x = (i ? 1 : -1) * (0.64 + 0.63 * opening);
    });
    const offset = (20 * f) % 1;
    for (let i = 0; i < 20; i++) {
      const u = (i + offset) / 20;
      steps.current!.setMatrixAt(i, matrix.makeTranslation(-4 + 8 * u, 0.02 + 4 * u, 0));
    }
    steps.current!.instanceMatrix.needsUpdate = true;
    rider.pose(dt, Math.abs(walk) > 0 && Math.abs(walk) < 1 ? 2 : 0, false, '');
    rider.root.position.set(x, y + (lift ? 0.08 : 0.02), lift ? Math.abs(walk) * 2.45 : 0);
    rider.root.rotation.y = lift ? Math.PI * ease(-walk * 3) : up ? Math.PI / 2 : -Math.PI / 2;
    const distance = (lift ? 4.4 + Math.abs(walk) * 2.45 : 5.3) * (size.width < size.height ? 1.19 : 1);
    camera.yaw = lift ? 0 : -0.28;
    camera.pitch = lift ? -0.08 : -0.23;
    camera.at.set(
      x + Math.sin(camera.yaw) * distance,
      3000.97 + y + distance * (lift ? 0.08 : 0.234),
      Math.cos(camera.yaw) * distance,
    );
    world.freeCam = camera;
  }, -2);
  return (
    <group position-y={3000} name="Station concourse">
      <mesh geometry={shell}>
        <meshBasicMaterial vertexColors />
      </mesh>
      {!lift && (
        <Board at={[0, 6.19, -1.7]} title={site(id).name} sub={track.name + ' • ' + mode} w={4.8} use={() => {}} />
      )}
      <instancedMesh ref={steps} args={[step, undefined, 20]} frustumCulled={false}>
        <meshBasicMaterial vertexColors />
      </instancedMesh>
      <group ref={landing} position-x={7}>
        <mesh position={[0, -0.05, 2.52]}>
          <boxGeometry args={[3, 0.25, 2.76]} />
          <meshBasicMaterial color="#8ba7ba" />
        </mesh>
        <mesh position={[0, 0.09, 1.48]}>
          <boxGeometry args={[3, 0.03, 0.14]} />
          <meshBasicMaterial color={cream} />
        </mesh>
      </group>
      <group ref={cabin} position-x={7}>
        <Board
          at={[0, 3.28, 1.13]}
          title={site(id).name}
          sub={track.name + ' • ' + (up ? 'UP ↑' : 'DOWN ↓')}
          w={2.5}
          use={() => {}}
        />
        <mesh geometry={car}>
          <meshBasicMaterial vertexColors />
        </mesh>
        {[0, 1].map((i) => (
          <mesh
            key={i}
            ref={(m) => {
              doors.current[i] = m;
            }}
            geometry={door}
            position-z={1.17}
          >
            <meshBasicMaterial vertexColors />
          </mesh>
        ))}
      </group>
      <primitive object={rider.root} />
    </group>
  );
}
