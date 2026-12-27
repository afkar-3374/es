import { useEffect, useMemo, useRef } from 'react';
import * as T from 'three';
import { useFrame } from '@react-three/fiber';
import { cone, summitHeight, summitRoad } from './island';
import { Board } from './Bay';
import { phone } from './client';
import { Toys } from './Toys';

function ascent() {
  const rock = new Toys(),
    road = new Toys();
  const at = (a: number, r: number, lift = 0): [number, number, number] => [
    Math.sin(a) * r,
    summitHeight(r) + lift,
    Math.cos(a) * r,
  ];
  const rings = [0, 16, 34, 64, 96, 126, 160, 180, 200];
  for (let i = 0; i < 192; i++) {
    const a = (i * Math.PI) / 96,
      b = ((i + 1) * Math.PI) / 96;
    for (let j = 1; j < rings.length; j++) {
      const u = rings[j - 1],
        v = rings[j];
      const tint =
        j === 1
          ? '#ff6333'
          : j === 2
            ? '#663e48'
            : j === 8
              ? '#dfa473'
              : j > 5
                ? '#567254'
                : ['#553b49', '#533e4c', '#624853'][(i * 17 + j) % 3];
      rock.quad(tint, at(a, u), at(a, v), at(b, v), at(b, u));
    }
    if (i % 4 === 0 && i > 8 && i < 184)
      rock.puff('#392d42', Math.sin(a) * 18, 46.2, Math.cos(a) * 18, 1.5, 0.5 + (i % 3), 1.6);
  }
  const edge = (i: number, o: number, h = 0.09): [number, number, number] => {
    const p = summitRoad(i / 640, o);
    return [p.x - cone.x, p.y + h, p.z - cone.z];
  };
  for (let i = 0; i < 640; i++) {
    const stripe = (c: string, l: number, r: number, h: number) =>
      road.quad(c, edge(i, l, h), edge(i, r, h), edge(i + 1, r, h), edge(i + 1, l, h));
    stripe('#704a40', 5, 12, 0.038);
    stripe('#343449', -5, 5, 0.08);
    if (i % 4 < 2) stripe('#ffda74', -0.09, 0.09, 0.12);
    for (const side of [-1, 1]) stripe(i % 8 < 4 ? '#fff4ce' : '#ea6434', side * 4.5 - 0.22, side * 4.5 + 0.22, 0.13);
    if (i % 8 === 0) {
      const [x, y, z] = edge(i, 5);
      road.drum('#222d45', x, y + 0.48, z, 0.12, 0.96, 1, 6);
      road.puff('#ffe2a0', x, y + 1, z, 0.2);
    }
  }
  return [rock.packed(), road.packed()];
}
export function Ember() {
  const [rock, road] = useMemo(ascent, []);
  const plume = useRef<T.Group>(null);
  useEffect(
    () => () => {
      rock.dispose();
      road.dispose();
    },
    [rock, road],
  );
  useFrame(({ clock }) => {
    plume.current?.children.forEach((p, i) => {
      const t = (clock.elapsedTime * 0.12 + i / 9) % 1;
      p.position.set(13 * t + Math.sin(i * 3) * 5, 44 + t * 48, Math.cos(i * 4) * 6);
      p.scale.setScalar(3 + 8 * t);
      (p as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material.opacity = 0.55 * (1 - t);
    });
  });
  return (
    <group name="Ember Peak" position={[cone.x, 0, cone.z]}>
      <mesh geometry={rock} receiveShadow>
        <meshLambertMaterial vertexColors side={T.DoubleSide} />
      </mesh>
      <mesh geometry={road} receiveShadow>
        <meshLambertMaterial vertexColors side={T.DoubleSide} />
      </mesh>
      <mesh position-y={44.9} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[11.6, 48]} />
        <meshBasicMaterial color="#ff9c31" />
      </mesh>
      <group ref={plume}>
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i}>
            <icosahedronGeometry />
            <meshBasicMaterial color={i % 2 ? '#e87448' : '#735465'} transparent depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[6, 1, 172]}>
        <cylinderGeometry args={[0.105, 0.14, 2, 6]} />
        <meshLambertMaterial color="#5f3a2b" />
      </mesh>
      <group position={[6, 0, 172]} rotation-y={-2.3}>
        <Board at={[0, 2, 0]} title="EMBER PEAK" sub="Follow the gold line • Garage" use={() => phone('Garage')} />
      </group>
      <Board at={[0, 48, 17]} title="THE RIM" sub="Take a postcard" use={() => phone('Camera')} />
    </group>
  );
}
