import { useFrame } from '@react-three/fiber';
import { useMemo, useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { animalRig } from './animalRig';
import { world } from '../world/state';
import { Board } from './Bay';
import { scene } from './client';
import { ranger, gap, persist, warn } from './ranger';
import { habitats, type Animal, type Kind } from './wildlifeData';
import { Creature } from './Wildlife';
import { hazards } from '../world/roadClub';
import { ground } from './island';
import { Expedition } from '../world/Expedition';

function Figure({ kind, speed, scale = 1 }: { kind: Kind; speed?: () => number; scale?: number }) {
  const rig = useMemo(() => animalRig(kind, 11), [kind]);
  useEffect(() => () => rig.dispose(), [rig]);
  const phase = useRef(0);
  useFrame(({ clock }, dt) => {
    const v = Math.abs(speed?.() || 0);
    phase.current += dt * v * 2.6;
    rig.feet.forEach(
      (leg, i) =>
        (leg.rotation.x = Math.sin(phase.current + (i === 0 || i === 3 ? 0 : Math.PI)) * Math.min(0.54, v * 0.21)),
    );
    rig.tail.rotation.y = 0.31 * Math.sin(clock.elapsedTime * 3);
    rig.head.rotation.x = 0.08 * Math.sin(clock.elapsedTime * 2);
  });
  return <primitive object={rig.mesh} scale={scale} />;
}
export function Mount({ speed = () => world.vehicle?.speed || 0 }: { speed?: () => number }) {
  return (
    <group rotation-y={Math.PI / 2}>
      <Figure kind="horse" scale={0.74} speed={speed} />
    </group>
  );
}
function Crossing() {
  const ref = useRef<T.Group>(null);
  const [broken, set] = useState(ranger.data.fence);
  useEffect(() => {
    const p = ref.current!.position;
    hazards.set(p, 'Animal');
    return () => {
      hazards.delete(p);
    };
  }, []);
  useFrame(() => {
    const g = ref.current!,
      phase = (Date.now() / 1000) % 32;
    const z = 12 - Math.abs(phase - 16) * 1.5;
    g.position.set(226, ground(226, z), z);
    g.rotation.y = phase < 16 ? 0 : Math.PI;
    if (Math.abs(z + 8) < 0.6 && !ranger.data.fence) {
      ranger.data.fence = true;
      persist();
      warn('Elephant crossing · fence damaged');
    }
    if (broken !== ranger.data.fence) set(ranger.data.fence);
  });
  return (
    <>
      <group ref={ref}>
        <Figure kind="elephant" speed={() => 1.5} />
      </group>
      <Board at={[231, 2.2, 8]} title="Slow down" sub="Elephant crossing" use={() => ranger.show()} />
      {[-1, 1].map((i) => (
        <mesh key={i} position={[226 + i * 1.8, 0.85, -8]}>
          <boxGeometry args={[0.23, 1.7, 0.23]} />
          <meshStandardMaterial color="#795337" />
        </mesh>
      ))}
      {[0.6, 1.25].map((h) => (
        <mesh key={h} position={[226, broken ? 0.14 : h, -8 + h * 0.2]} rotation-y={broken ? h * 0.5 : 0}>
          <boxGeometry args={[3.7, 0.15, 0.13]} />
          <meshStandardMaterial color="#e6b971" />
        </mesh>
      ))}
    </>
  );
}
function Station({ farm }: { farm: boolean }) {
  const x = farm ? 598 : -294,
    z = farm ? 590 : -1248,
    y = ground(x, z);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 1.42, 0]}>
        <boxGeometry args={[5.2, 2.84, 3.5]} />
        <meshStandardMaterial color={farm ? '#f2efe0' : '#bc874b'} />
      </mesh>
      <mesh position={[0, 3, 0]}>
        <boxGeometry args={[6, 0.41, 4.3]} />
        <meshStandardMaterial color="#185946" />
      </mesh>
      <mesh position={[0, 1, 1.78]}>
        <boxGeometry args={[1.3, 2, 0.1]} />
        <meshStandardMaterial color="#245364" />
      </mesh>
      {[-1, 1].map((i) => (
        <mesh key={i} position={[i * 1.6, 1.36, 1.8]}>
          <boxGeometry args={[1.15, 0.9, 0.1]} />
          <meshStandardMaterial color="#76bbc0" />
        </mesh>
      ))}
      <Board
        at={[0, 2.8, 2.21]}
        title={farm ? 'Vet hospital' : 'Sanctuary'}
        sub={farm ? 'Wildlife rescue' : 'Protected forest'}
        use={() => ranger.show()}
      />
    </group>
  );
}
function RangerVan() {
  const ref = useRef<T.Group>(null);
  const pos = useMemo(() => world.player.clone(), []);
  useFrame(() => {
    ref.current!.position.x = pos.x - 3 - Math.max(0, ranger.data.arrival - Date.now()) * 0.002;
  });
  return (
    <group ref={ref} position={[pos.x, pos.y, pos.z - 5]}>
      <Expedition kind="ambulance" color="#46af94" />
    </group>
  );
}
function Aquarium() {
  const x = -23,
    z = 32;
  return (
    <group position={[x, ground(x, z), z]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[2, 0.9, 1]} />
        <meshStandardMaterial color="#163c43" />
      </mesh>
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[2, 1, 1]} />
        <meshStandardMaterial transparent opacity={0.3} color="#39daf9" />
      </mesh>
      <group position={[0, 1.37, 0]} rotation-y={Math.PI / 2}>
        <Figure kind="fish" scale={0.28} />
      </group>
    </group>
  );
}
export function AnimalCare() {
  const [key, refresh] = useState(''),
    last = useRef(-1);
  const c = ranger.data,
    p = world.player;
  const farm = gap(p, habitats[1]) < 72,
    wood = gap(p, habitats[2]) < 72,
    garden = gap(p, habitats[0]) < 52,
    cross = Math.hypot(p.x - 226, p.z) < 70;
  const moving = c.arrival > Date.now(),
    inside = !!scene.room || !!scene.preview;
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < 0.35) return;
    last.current = clock.elapsedTime;
    const next = [farm, wood, garden, cross, inside, moving, c.pet, c.herd, c.young, c.patient, c.saved].join('/');
    if (next !== key) refresh(next);
  });
  const stock = useMemo(
    () =>
      Array.from(
        { length: c.herd + c.young },
        (_, i): Animal => ({
          site: 'farm',
          kind: 'goat',
          x: 581 + i * 2,
          z: 594,
          r: 2,
          seed: 801 + i,
          scale: i < 2 ? 1 : 0.54,
        }),
      ),
    [c.herd, c.young],
  );
  const pet = useMemo(
    (): Animal => ({ site: 'garden', kind: c.pet || 'dog', x: 0, z: 0, r: 6, scale: 1, seed: 792 }),
    [c.pet],
  );
  if (inside) return null;
  return (
    <>
      {cross && <Crossing />}
      {moving && <RangerVan />}
      {c.pet && c.pet !== 'fish' && <Creature animal={pet} key={c.pet} mode="companion" />}
      {garden && !c.patient && !c.saved && (
        <group position={[-20, ground(-20, 32), 32]}>
          <Figure kind="rabbit" />
          <Board at={[0, 0.86, 0]} title="Rescue" sub="Injured rabbit" w={1.6} use={() => ranger.show()} />
        </group>
      )}
      {wood && c.released && (
        <group position={[-301, ground(-301, -1249) + 0.08, -1249]}>
          <Figure kind={c.released} scale={0.85} />
        </group>
      )}
      {garden && c.pet === 'fish' && <Aquarium />}
      {farm && (
        <>
          <Station farm />
          {stock.map((a) => (
            <Creature key={a.seed} animal={a} />
          ))}
          {c.patient && !moving && (
            <group position={[596, ground(596, 594) + 0.25, 594]}>
              <Figure kind={c.patient} scale={0.56} />
            </group>
          )}
        </>
      )}
      {wood && <Station farm={false} />}
    </>
  );
}
