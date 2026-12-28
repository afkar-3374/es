import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { canvasTexture } from '../world/materials';
import { Toys } from './Toys';
import { railTime } from './metroRide';
import { type Track, site, trainAt, connections } from './rail.mjs';

function leaf(side: number) {
  const b = new Toys();
  for (const x of [-4, 4]) {
    const c = x + side * 0.49;
    b.box('#273f56', c, 0.52, 1.96, 0.975, 0.47, 0.074);
    b.box('#54758a', c, 0.94, 1.96, 0.97, 0.37, 0.058);
    b.box('#dbe7eb', c, 1.15, 1.96, 0.98, 0.047, 0.08);
    for (const s of [-1, 1]) b.box('#162f44', c + s * 0.465, 1.05, 1.96, 0.05, 0.82, 0.07);
    b.box('#15293f', c, 1.45, 1.96, 0.975, 0.083, 0.087);
    for (let i = 0; i < 3; i++)
      b.box('#ffda74', c + (i - 1) * 0.2, 0.51, 2.005, 0.08, 0.22, 0.022, 0, 0, side * 0.37);
  }
  return b.packed();
}
export function PlatformGates({ track: t, id, open }: { track: Track; id: string; open: () => void }) {
  const panels = useRef<(T.Mesh | null)[]>([]);
  const light = useRef<T.MeshBasicMaterial>(null);
  const leaves = useMemo(() => [leaf(-1), leaf(1)], []);
  const number = connections(id).findIndex((l) => l.id === t.id) + 1;
  const destination = site(id === t.a ? t.b : t.a).name;
  const sign = useMemo(
    () =>
      canvasTexture(1024, 288, (g) => {
        const grad = g.createLinearGradient(0, 0, 1024, 280);
        grad.addColorStop(0, '#102b42');
        grad.addColorStop(1, '#061628');
        g.fillStyle = grad;
        g.fillRect(0, 0, 1024, 288);
        g.fillStyle = t.color;
        g.fillRect(0, 0, 14, 288);
        g.fillRect(40, 35, 126, 126);
        g.font = '900 89px system-ui';
        g.fillStyle = '#071927';
        g.textAlign = 'center';
        g.fillText('0' + number, 103, 128, 112);
        g.textAlign = 'left';
        g.fillStyle = '#f6fffa';
        g.font = '800 86px system-ui';
        g.fillText(site(id).name, 194, 112, 790);
        g.font = '600 39px system-ui';
        g.fillStyle = '#a8c9df';
        g.fillText('ZITY METRO     /     ' + t.name.toUpperCase() + ' LINE', 198, 165, 776);
        g.fillStyle = t.color;
        g.fillRect(47, 227, 100, 8);
        for (const x of [47, 147]) {
          g.beginPath();
          g.arc(x, 231, 12, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#ffda81';
        g.font = 'bold 54px system-ui';
        g.fillText('To ' + destination + '  →', 194, 249, 790);
      }),
    [id, t, number, destination],
  );
  useEffect(() => () => sign.dispose(), [sign]);
  useFrame(() => {
    const { reverse, door } = trainAt(t, railTime());
    const slide = (reverse ? t.b : t.a) === id ? door : 0;
    panels.current[0]!.position.x = -slide;
    panels.current[1]!.position.x = slide;
    light.current!.color.set(slide >= 0.9 ? '#52ffb5' : slide ? '#ff9a32' : '#fa6656');
  });
  return (
    <>
      <mesh position={[0, 2.86, -2.33]} userData={{ interact: { label: 'Metro station', reach: 8, onUse: open } }}>
        <planeGeometry args={[6.34, 1.78]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      {leaves.map((geo, i) => (
        <mesh
          key={i}
          geometry={geo}
          ref={(m) => {
            panels.current[i] = m;
          }}
        >
          <meshBasicMaterial vertexColors />
        </mesh>
      ))}
      <mesh position={[0, 1.52, 1.91]}>
        <boxGeometry args={[5.86, 0.048, 0.06]} />
        <meshBasicMaterial ref={light} toneMapped={false} />
      </mesh>
    </>
  );
}
