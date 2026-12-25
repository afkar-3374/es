import { Finds } from './Finds';
import * as T from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { canvasTexture } from '../world/materials';
import { groundAt } from '../world/map';
import { Toys } from './Toys';
import { rainbow, gold, ink, milk } from './fairground';
import { guide, stops, type Stop } from './tour';
import { phone, scene } from './client';
import { dist } from './travel';

const skip = () => {};
// Small festive accents on Mogral's existing street, leaving the road network intact.
function festival() {
  const b = new Toys();
  for (const z of [3.8, 16.9]) {
    const height = (i: number) => 8.4 - 1.37 * Math.abs(Math.sin((Math.PI * i) / 22));
    for (let i = 0; i < 66; i++) {
      const x = (i - 33) * 1.15;
      b.bar(ink, [x, height(i), z], [x + 1.15, height(i + 1), z], 0.016);
      b.puff('#ffed7b', x, height(i) - 0.06, z, 0.105);
      b.drum(rainbow[i % 6], x + 0.57, height(i + 0.5) - 0.36, z, 0.01, 0.76, 37, 4);
      if (i % 22 === 0) {
        b.drum('#405883', x, 4.2, z, 0.095, 8.4);
        b.puff(gold, x, 8.55, z, 0.2);
      }
    }
    b.drum('#405883', 33 * 1.15, 4.2, z, 0.095, 8.4);
  }
  // Petals mark the visitor information point outside the library.
  for (let ring = 1; ring <= 3; ring++)
    for (let i = 0; i < ring * 12; i++) {
      const a = (i * 2 * Math.PI) / (ring * 12);
      b.box(
        i % 2 ? milk : [gold, '#fc4f69', '#13b796'][ring - 1],
        3 + Math.sin(a) * ring * 0.34,
        0.06,
        2.72 + Math.cos(a) * ring * 0.34,
        0.18,
        0.04,
        0.31,
        a,
      );
    }
  for (const x of [-8.5, 8.5]) {
    for (const z of [2.5, 3.6]) {
      b.drum('#fc8349', x, 0.46, z, 0.41, 0.91, 1.37);
      for (let j = 0; j < 6; j++) {
        const dx = Math.sin(2 * j) * 0.38,
          dz = Math.cos(2 * j) * 0.38,
          y = 1.35 + 0.22 * Math.sin(j * 3);
        b.bar('#29aa60', [x, 0.88, z], [x + dx, y, z + dz], 0.073, 1.2);
        b.puff(j % 2 ? '#ff5662' : '#ffc636', x + dx, y, z + dz, 0.22);
      }
    }
  }
  // A shaded gathering spot behind the Mogral crossing.
  b.box('#d8a976', 0, 0.066, 21.7, 8, 0.13, 7.6);
  for (const side of [-1, 1]) {
    const x = side * 3.15;
    b.drum('#bb6041', x, 0.41, 21, 0.65, 0.6, 1.15);
    b.bar('#805639', [x, 0.52, 21], [x + 0.28 * side, 4.5, 21], 0.22, 0.6);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      b.bar(j % 2 ? '#29a56a' : '#54b83c', [x + 0.28 * side, 4.5, 21], [x + 1.45 * dx, 5, 21 + 1.45 * dz], 0.12, 2);
      b.bar('#238553', [x + 1.45 * dx, 5, 21 + 1.45 * dz], [x + 2.45 * dx, 4, 21 + 2.45 * dz], 0.26, 0.08);
    }
    for (const z of [22.8, 24]) b.box('#435259', side * 2, 0.38, z, 0.13, 0.5, 0.13);
    b.box('#ffa43b', side * 2, 0.65, 23.4, 0.6, 0.12, 1.85);
    b.box('#ff743f', side * 2.27, 1, 23.4, 0.11, 0.5, 1.85);
  }
  return b.bake();
}
function Pin({ stop }: { stop: Stop }) {
  const text = useMemo(
    () =>
      canvasTexture(768, 194, (g) => {
        g.fillStyle = ink;
        g.beginPath();
        g.roundRect(0, 0, 768, 194, 42);
        g.fill();
        g.fillStyle = '#ffd44b';
        g.font = 'bold 39px system-ui';
        g.textAlign = 'center';
        g.fillText('✦  KASARAGOD  •  ' + String(stop.id + 1).padStart(2, '0') + '  ✦', 384, 62);
        g.fillStyle = milk;
        g.font = '900 62px system-ui';
        g.fillText(stop.name, 384, 146, 710);
      }),
    [stop],
  );
  useEffect(() => () => text.dispose(), [text]);
  const group = useRef<T.Group>(null),
    sign = useRef<T.Mesh>(null),
    gem = useRef<T.Mesh>(null);
  const x = stop.id ? stop.x - Math.sin(stop.yaw) * 5 : 3,
    z = stop.id ? stop.z - Math.cos(stop.yaw) * 5 : 2.72;
  useFrame(({ camera, clock }) => {
    group.current!.position.set(x, groundAt(x, z) + 0.22, z);
    sign.current!.quaternion.copy(camera.quaternion);

    gem.current!.rotation.y = clock.elapsedTime * 1.77;
    gem.current!.position.y = 1.4 + 0.19 * Math.sin(clock.elapsedTime * 2.8);
  });
  return (
    <group
      ref={group}
      userData={{ interact: { label: 'Explore ' + stop.name, onUse: () => phone('Explore', undefined, String(stop.id)), reach: 8 } }}
    >
      <mesh ref={sign} position={[0, 2.69, 0]}>
        <planeGeometry args={[3.85, 0.966]} />
        <meshBasicMaterial map={text} transparent depthWrite={false} />
      </mesh>
      <mesh ref={gem}>
        <octahedronGeometry args={[0.52]} />
        <meshStandardMaterial color={gold} emissive="#ea6308" emissiveIntensity={0.47} flatShading />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.79, 0.064, 6, 32]} />
        <meshBasicMaterial color="#ffc642" />
      </mesh>
    </group>
  );
}
function Kites() {
  const group = useRef<T.Group>(null);
  const geometry = useMemo(() => {
    const b = new Toys();
    for (let i = 0; i < 7; i++) {
      const x = -24 + 9 * i,
        y = 15 + Math.cos(i * 3) * 3 + i * 0.87,
        z = -14 - Math.sin(i) * 8;
      b.box(rainbow[i % 6], x, y, z, 1.8, 1.8, 0.08, 0.1, 0.2, 0.78);
      b.box(milk, x, y, z + 0.08, 0.078, 2.49, 0.06);
      for (let j = 0; j < 7; j++)
        b.box(rainbow[(j + i) % 6], x + 0.16 * j + 0.19 * Math.sin(j), y - 1.34 - j * 0.44, z, 0.26, 0.39, 0.071, 0, 0, 0.26);
    }
    return b.bake();
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current!.position.set(Math.sin(t * 0.48) * 1.47, 0.74 * Math.cos(t * 0.72), 0);
    group.current!.rotation.z = Math.sin(t * 0.37) * 0.045;
  });
  return (
    <group ref={group}>
      <mesh geometry={geometry} raycast={skip}>
        <meshLambertMaterial vertexColors />
      </mesh>
    </group>
  );
}
export function TrailMarkers({ entered }: { entered: boolean }) {
  const flags = useMemo(festival, []),
    [stop, set] = useState<Stop | undefined>(stops[0]);
  const last = useRef(-1);
  const [far, setFar] = useState(false);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.26) return;
    last.current = clock.elapsedTime;
    const current = scene.room ? undefined : stops.find((v) => dist(v) < 150);
    if (current !== stop) set(current);
    setFar(!!current && dist(current) > 14);
  });
  return (
    <>
      <RouteArrows />
      {!stop?.id && stop && (
        <>
          <mesh geometry={flags} raycast={skip}>
            <meshLambertMaterial vertexColors />
          </mesh>
          <Kites />
        </>
      )}
      {far && stop && <Pin stop={stop} />}
      {entered && stop && <Finds stop={stop} />}
    </>
  );
}

// Surface arrows give drivers a readable next turn at street level.
function RouteArrows() {
  const arrows = useRef<T.InstancedMesh>(null);
  const scratch = useMemo(() => new T.Object3D(), []);
  const chevron = useMemo(() => {
    const b = new Toys();
    for (const side of [-1, 1]) b.box('#47dcff', side * 0.4, 0, 0.37, 1.16, 0.09, 0.205, -side * 0.76);
    return b.bake();
  }, []);
  useFrame(({ clock }) => {
    const mesh = arrows.current!,
      road = guide.road;
    mesh.count = 0;
    if (!road || scene.room || road.pts.length < 2) return;
    let index = guide.nearest;
    for (let n = 0; n < 9; n++) {
      const d = road.at[guide.nearest] + 4 + n * 8;
      if (d > road.total) break;
      while (index < road.pts.length - 2 && road.at[index + 1] < d) index++;
      const [x, z] = road.pts[index],
        [nx, nz] = road.pts[index + 1];
      const pct = (d - road.at[index]) / Math.max(0.01, road.at[index + 1] - road.at[index]);
      const px = x + (nx - x) * pct,
        pz = z + (nz - z) * pct;
      scratch.position.set(px, groundAt(px, pz) + 0.38 + 0.065 * Math.sin(clock.elapsedTime * 3 - n), pz);
      scratch.rotation.y = Math.atan2(x - nx, z - nz);
      scratch.updateMatrix();
      mesh.setMatrixAt(mesh.count++, scratch.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh frustumCulled={false} raycast={skip} ref={arrows} args={[chevron, undefined, 9]}>
      <meshBasicMaterial vertexColors />
    </instancedMesh>
  );
}
