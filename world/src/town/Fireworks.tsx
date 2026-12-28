import { quest } from './Adventures';
import { midnight } from './adventure.mjs';
import { show } from './show';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Points, PointsMaterial } from 'three';
import { catalog, scene, town, townTime } from './client';
import { ground } from './island';
import { world } from '../world/state';

const colors = ['#ff606f', '#ffdf62', '#55fff0', '#cd8aff'];
// Reuse three particle clouds for the closest show. Server time keeps bursts in sync.
function Burst({ index }: { index: number }) {
  const ref = useRef<Points>(null);
  const vertices = useMemo(() => {
    const a = new Float32Array(96 * 3);
    for (let i = 0; i < 96; i++) {
      const y = 1 - (2 * i + 1) / 96;
      const r = Math.sqrt(1 - y * y);
      a.set([r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)], i * 3);
    }
    return a;
  }, []);
  useFrame(() => {
    const obj = ref.current!;
    const ms = Number(obj.parent!.userData.elapsed);
    if (!Number.isFinite(ms)) return;
    const t = (ms + index * 1300) / 3900;
    const n = Math.floor(t);
    const phase = t - n;
    const material = obj.material as PointsMaterial;
    material.color.set(colors[(n + index) % colors.length]);
    material.opacity = (1 - phase) ** 2;
    obj.position.set((index - 1) * 14, 21 + index * 4 - phase ** 2 * 9, -38 + (n % 2) * 5);
    obj.scale.setScalar(10 * (1 - Math.exp(-4 * phase)));
    obj.rotation.y = n + phase * 0.3;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
      </bufferGeometry>
      <pointsMaterial transparent size={0.65} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
    </points>
  );
}

export function Fireworks() {
  const group = useRef<import('three').Group>(null);
  const next = useRef(0);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const now = townTime();
    if (performance.now() >= next.current) {
      next.current = performance.now() + 400;
      let closest = 190;
      delete g.userData.start;
      const sky = show(now);
      const launch = now >= midnight && now < midnight + 120000;
      const center = Math.hypot(world.player.x, world.player.z - 16);
      if (launch) {
        // The same burst clock runs over each district. Keep the Central stage as the main viewing point.
        const x = center < 120 ? 0 : Math.round(world.player.x / 100) * 100;
        const z = center < 120 ? 16 : Math.round(world.player.z / 100) * 100;
        g.position.set(x, Math.max(ground(x, z), world.player.y), z);
        g.userData.start = midnight;
        closest = -1;
      } else if ((sky.active || (now >= midnight && now - quest.burst < 5200)) && center < closest) {
        closest = center;
        g.position.set(0, ground(0, 16), 16);
        g.userData.start = now >= midnight && now - quest.burst < 5200 ? quest.burst : sky.start;
      }
      for (const e of town().events) {
        if (now < e.at || now >= e.at + catalog.fireworkMinutes * 60000 || !catalog.fireworkShows.includes(e.type))
          continue;
        const d = Math.hypot(world.player.x - e.x, world.player.z - e.z);
        if (d > closest) continue;
        closest = d;
        g.position.set(e.x, ground(e.x, e.z), e.z);
        g.userData.start = e.at;
      }
    }
    g.visible = !scene.room && g.userData.start !== undefined;
    g.userData.elapsed = g.visible ? now - g.userData.start : undefined;
  }, -1);
  return (
    <group ref={group} name="Festival fireworks" visible={false}>
      {[0, 1, 2].map((i) => (
        <Burst key={i} index={i} />
      ))}
    </group>
  );
}
