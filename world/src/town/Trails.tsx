import { useMemo, useRef } from 'react';
import * as T from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../world/state';
import { road, motor } from '../world/roadClub';
import { SPECS } from '../world/vehicleModels';
import { marine, airborne } from '../world/Expedition';
import { detail } from '../world/graphics';
import { scene } from './client';
import { ground } from './island';

const capacity = 144;
type Effect = 'sole' | 'skid' | 'dust' | 'spray' | 'smoke';
const colors = { sole: '#50392d', skid: '#121923', dust: '#e8bc83', spray: '#d3ffff', smoke: '#626878' };
const skip = () => {};
function pool() {
  const slots = Array.from({ length: capacity }, () => ({
    at: new T.Vector3(),
    v: new T.Vector3(),
    age: 0,
    life: 0,
    kind: 'sole' as Effect,
    yaw: 0,
    length: 0,
    slope: 0,
  }));
  let index = 0,
    side = 1,
    last = -1,
    previous = '',
    smoke = 0;
  const origin = new T.Vector3(),
    stamp = new T.Object3D(),
    tint = new T.Color();
  function add(kind: Effect, x: number, y: number, z: number, yaw = 0, length = 0) {
    const f = slots[index++ % capacity];
    f.kind = kind;
    f.age = 0;
    f.yaw = yaw;
    f.length = length;
    f.life = length ? 10 : kind === 'smoke' ? 1.9 : kind === 'spray' ? 0.48 : 0.84;
    f.at.set(x, y, z);
    f.v.set(
      Math.random() - 0.5,
      kind === 'spray' ? 1.6 + Math.random() : kind === 'dust' ? 0.46 : 0.97,
      Math.random() - 0.5,
    );
    if (length) {
      const dx = (Math.sin(yaw) * length) / 2,
        dz = (Math.cos(yaw) * length) / 2;
      f.slope = -Math.atan2(ground(x + dx, z + dz, y) - ground(x - dx, z - dz, y), length);
    }
  }
  return (mesh: T.InstancedMesh, t: number) => {
    const dt = Math.max(0, t - last);
    last = t;
    const v = world.vehicle?.ridden ? world.vehicle : null;
    const p = v || world.player;
    const key = v?.kind ?? 'feet';
    const disabled =
      scene.room ||
      world.indoors ||
      world.seat ||
      scene.driver ||
      world.diving ||
      world.freeCam ||
      (v && airborne(v.kind));
    const dx = p.x - origin.x,
      dz = p.z - origin.z,
      d = Math.hypot(dx, dz);
    const water = world.swimming || (!!v && marine(v.kind));
    const wet = water || world.wet > 0.44;
    if (disabled || previous !== key || d > 6) {
      origin.set(p.x, p.y, p.z);
    } else {
      const floor = ground(p.x, p.z, p.y);
      if (v && !v.horse && !water && v.kind !== 'cycle' && t > smoke && motor().damage >= 65) {
        const h = SPECS[v.kind].half;
        add('smoke', p.x + Math.cos(v.yaw) * h[0] * 0.7, p.y + h[1], p.z - Math.sin(v.yaw) * h[0] * 0.7);
        smoke = t + 0.12;
      }
      if (d > (v ? 0.25 : 0.63)) {
        const yaw = Math.atan2(dx, dz);
        if (water || Math.abs(p.y - floor) < 0.42) {
          const y = water ? -0.48 : Math.max(floor + 0.022, p.y + 0.012);
          const skid =
            v &&
            !v.horse &&
            !water &&
            (road.brake || Math.abs(road.slip) > 0.09 || road.shock) &&
            Math.abs(v.speed) > 2;
          if (skid) {
            for (const sign of [-1, 1]) {
              const offset = sign * SPECS[v.kind].half[2] * 0.81;
              add(
                'skid',
                p.x - dx / 2 + Math.cos(yaw) * offset,
                (y + origin.y) / 2 + 0.025,
                p.z - dz / 2 - Math.sin(yaw) * offset,
                yaw,
                d + 0.04,
              );
            }
          } else if (!v && !water) {
            side = -side;
            add('sole', p.x + Math.cos(yaw) * 0.125 * side, y, p.z - Math.sin(yaw) * 0.125 * side, yaw, 0.255);
          }
          if (wet || skid || (v && Math.abs(v.speed) > 8 && floor > 0.5))
            for (let n = 0; n < (detail.pressure ? 2 : 5); n++)
              add(wet ? 'spray' : 'dust', p.x + Math.random() - 0.5, y, p.z + Math.random() - 0.5);
        }
        origin.set(p.x, p.y, p.z);
      }
    }
    previous = key;
    let count = 0;
    for (const f of slots) {
      if ((f.age += dt) >= f.life) continue;
      const k = f.age / f.life;
      stamp.position.copy(f.at);
      if (f.length) {
        stamp.rotation.set(f.slope, f.yaw, 0, 'YXZ');
        stamp.scale.set((f.kind === 'sole' ? 0.125 : 0.196) * Math.min(1, (1 - k) * 4), 0.009, f.length);
      } else {
        stamp.position.addScaledVector(f.v, f.age);
        if (f.kind === 'spray') stamp.position.y -= 4.9 * f.age * f.age;
        stamp.rotation.set(k * 2, k * 5, k);
        stamp.scale.setScalar((f.kind === 'spray' ? 0.075 : 0.1 + k * 0.68) * (1 - k));
      }
      stamp.updateMatrix();
      mesh.setMatrixAt(count, stamp.matrix);
      mesh.setColorAt(count++, tint.set(colors[f.kind]));
    }
    mesh.count = count;
    if (count) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  };
}
export function Trails() {
  const mesh = useRef<T.InstancedMesh>(null);
  const update = useMemo(pool, []);
  useFrame(({ clock }) => update(mesh.current!, clock.elapsedTime));
  return (
    <instancedMesh
      name="Ground traces"
      ref={mesh}
      args={[undefined, undefined, capacity]}
      frustumCulled={false}
      raycast={skip}
    >
      <boxGeometry />
      <meshLambertMaterial transparent opacity={0.57} depthWrite={false} />
    </instancedMesh>
  );
}
