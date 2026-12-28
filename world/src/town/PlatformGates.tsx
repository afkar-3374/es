import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { canvasTexture } from '../world/materials';
import { platformSignX } from './railGeometry';
import { Toys } from './Toys';
import { railRide } from './metroRide';
import { type Track, site, trainAt, connections, boardingStatus, dwell } from './rail.mjs';

function leaf(side: number) {
  const b = new Toys();
  for (const x of [-4, 4]) {
    const c = x + side * 0.49;
    b.box('#273f56', c, 0.52, 1.96, 0.975, 0.47, 0.074);
    b.box('#54758a', c, 0.94, 1.96, 0.97, 0.37, 0.058);
    b.box('#dbe7eb', c, 1.15, 1.96, 0.98, 0.047, 0.08);
    for (const s of [-1, 1]) b.box('#162f44', c + s * 0.465, 1.05, 1.96, 0.05, 0.82, 0.07);
    b.box('#15293f', c, 1.45, 1.96, 0.975, 0.083, 0.087);
    for (let i = 0; i < 3; i++) b.box('#ffda74', c + (i - 1) * 0.2, 0.51, 2.005, 0.08, 0.22, 0.022, 0, 0, side * 0.37);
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
        g.fillText(id === t.a ? 'To ' + destination + '  →' : '←  To ' + destination, 194, 249, 790);
      }),
    [id, t, number, destination],
  );
  useEffect(() => () => sign.dispose(), [sign]);
  const display = useMemo(() => canvasTexture(768, 112, () => {}), []);
  const previous = useRef('');
  useEffect(() => () => display.dispose(), [display]);
  useFrame(() => {
    const now = railRide.frameTime;
    const { door } = trainAt(t, now);
    const { phase, remaining, ready } = boardingStatus(t, id, now);
    const message = phase === 'Arriving' ? 'Due ' + Math.ceil((remaining - dwell) / 1000) + 's' : phase;
    if (previous.current !== message) {
      previous.current = message;
      const ctx = display.image.getContext('2d')!;
      ctx.fillStyle = '#061727';
      ctx.fillRect(0, 0, 768, 112);
      ctx.fillStyle = t.color;
      ctx.fillRect(0, 0, 94, 112);
      ctx.font = 'bold 48px system-ui';
      ctx.fillStyle = '#0b1c28';
      ctx.fillText('P' + number, 16, 73);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(destination, 114, 73, 350);
      ctx.fillStyle = ready ? '#60ffb8' : '#ffcd7e';
      ctx.font = 'bold 37px system-ui';
      ctx.fillText(message, 485, 70, 263);
      display.needsUpdate = true;
    }
    const slide = door;
    panels.current[0]!.position.x = -slide;
    panels.current[1]!.position.x = slide;
    light.current!.color.set(ready ? '#52ffb5' : slide ? '#ff9a32' : '#fa6656');
  });
  return (
    <>
      <mesh position={[platformSignX, 2.86, -2.33]} userData={{ interact: { label: 'Metro station', reach: 8, onUse: open } }}>
        <planeGeometry args={[5.32, 1.5]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
      <mesh position={[0, 3.77, -0.56]} name={'Next train ' + id}>
        <planeGeometry args={[3.64, 0.53]} />
        <meshBasicMaterial map={display} toneMapped={false} />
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
