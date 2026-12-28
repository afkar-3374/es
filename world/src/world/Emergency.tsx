import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { world } from './state';
import { er, drillSite, response as r, type Drill } from './health';
import { Toys } from '../town/Toys';
import { Board } from '../town/Bay';
import { useFigure } from '../town/Figure';
import { ground } from '../town/island';
import { Expedition } from './Expedition';
import { Heli } from './vehicleModels';

const panel = () => window.dispatchEvent(new Event('zity-health'));
function Staff({ x, look }: { x: number; look: number }) {
  const model = useFigure(look);
  useFrame((_, dt) => model.pose(dt, 0, false, ''));
  return <primitive object={model.root} position={[x, 0.08, 1.6]} />;
}
function Hospital() {
  const geo = useMemo(() => {
    const b = new Toys();
    b.box('#bddee0', 0, 0, 0.8, 9, 0.12, 6);
    b.box('#d2edf1', 0, 2, -1, 8, 4, 3);
    for (const s of [-1, 1]) {
      b.box('#1d546b', s * 2.75, 1.6, 0.54, 2.1, 2.4, 0.12);
      b.box('#80efd7', s * 2.75, 1.6, 0.62, 0.1, 2.4, 0.1);
      b.box('#254158', s * 3.7, 1.55, 2.7, 0.18, 3, 0.18);
      b.box('#338797', s * 0.68, 1.38, 0.56, 1.26, 2.75, 0.16);
      b.box('#e4fcff', s * 0.17, 1.3, 0.69, 0.07, 0.55, 0.12);
    }
    b.box('#134261', 0, 3.24, 0.4, 8.7, 0.4, 6);
    b.box('#72f8ce', 0, 3.2, 3.43, 8.6, 0.12, 0.05);
    b.box('#ec5769', 0, 4.7, 0, 1.7, 0.6, 0.6);
    b.box('#ec5769', 0, 4.7, 0, 0.6, 1.7, 0.6);
    return b.bake();
  }, []);
  return (
    <group position={[er.x, ground(er.x, er.z), er.z]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0, 2, -1]} args={[4, 2, 1.5]} />
      </RigidBody>
      <mesh geometry={geo}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Board at={[0, 3.35, 3.55]} w={3.55} title="CENTRAL HOSPITAL" sub="Emergency  ·  24 h" use={panel} />
      <Staff x={-1.65} look={5} />
      <Staff x={1.65} look={1} />
      <Board at={[-1.65, 2.05, 1.65]} title="Doctor" sub="Treatment" w={1.45} use={panel} />
      <Board at={[1.65, 2.05, 1.65]} title="Nurse" sub="Triage" w={1.45} use={panel} />
    </group>
  );
}
function Pickup({ call }: { call: NonNullable<typeof r.call> }) {
  const group = useRef<T.Group>(null);
  const medic = useFigure(4);
  const cable = useRef<T.Mesh>(null);
  const air = call.kind === 'heli';
  useFrame((_, dt) => {
    const g = group.current!,
      u = Math.min(1, call.time / 6),
      left = (1 - u) ** 2;
    g.rotation.y = call.yaw;
    g.position.x = call.x - 22 * left * Math.cos(call.yaw) - 6 * Math.sin(call.yaw);
    g.position.y = call.y + (air ? 4 + left * 12 : 0);
    g.position.z = call.z - 6 * Math.cos(call.yaw) + 22 * left * Math.sin(call.yaw);
    g.children[1].visible = Math.floor(call.time * 3) % 2 === 0;
    if (air)
      g.children[0].traverse((o) => {
        if (o.userData.rotor === 'main') o.rotation.y += dt * 23;
        else if (o.userData.rotor) o.rotation.z += dt * 28;
      });
    const descent = air ? T.MathUtils.smoothstep(call.time, 5, 7.5) : 1;
    const walk = T.MathUtils.smoothstep(call.time, air ? 7.5 : 5, air ? 9.5 : 8);
    medic.root.visible = call.time > 5;
    medic.pose(dt, walk > 0 && walk < 1 ? 1.2 : 0, false, '');
    medic.root.position.set(0, air ? -4 * descent : 0, 1.5 + walk * 3.1);
    if (cable.current) {
      const length = 4 * descent * (1 - T.MathUtils.smoothstep(call.time, 7.5, 9));
      cable.current.scale.y = length;
      cable.current.position.y = 1.45 - length / 2;
    }
  });
  return (
    <group ref={group}>
      {air ? <Heli color="#ec5448" /> : <Expedition kind="ambulance" color="#ffffff" />}
      <mesh position={[0, 2, 0]}>
        <boxGeometry args={[0.75, 0.25, 0.45]} />
        <meshBasicMaterial color="#54dfff" />
      </mesh>
      {air && (
        <>
          <mesh position={[0, 1.45, 1]}>
            <boxGeometry args={[0.1, 0.1, 1]} />
            <meshStandardMaterial color="#294150" />
          </mesh>
          <mesh ref={cable} position={[0, 1.45, 1.5]}>
            <cylinderGeometry args={[0.032, 0.032, 1, 6]} />
            <meshBasicMaterial color="#273546" />
          </mesh>
        </>
      )}
      <primitive object={medic.root} />
    </group>
  );
}
function Training({ kind }: { kind: Drill }) {
  const actor = useFigure(2),
    effects = useRef<T.Group>(null);
  const y = ground(drillSite.x, drillSite.z);
  useFrame(({ clock }, dt) => {
    const d = r.drill;
    if (!d) return;
    const a = actor.root;
    const p = world.player;
    const target = d.safe
      ? new T.Vector3(p.x - drillSite.x - 1, p.y - y, p.z - drillSite.z)
      : new T.Vector3(0, kind === 'Flood' ? 0.35 : 0, kind === 'Fire' ? Math.min(3, d.time * 0.7) : 1.5);
    const moving = a.position.distanceTo(target) > 0.2;
    actor.pose(dt, moving ? 1.8 : 0, false, moving ? '' : 'Wave');
    a.position.lerp(target, Math.min(1, dt * 3));
    const g = effects.current!;
    g.visible = !d.safe;
    if (kind === 'Fire')
      g.children.forEach((o, i) => {
        const f = (clock.elapsedTime * 0.65 + i * 0.23) % 1;
        o.position.y = i < 8 ? 0.65 + f : 1 + f * 5;
        o.scale.setScalar(((i < 8 ? 1.3 - f : 0.32 + f) * d.power) / 3);
      });
  });
  return (
    <group position={[drillSite.x, y, drillSite.z]}>
      <Board at={[0, 3.65, 2.15]} title={kind.toUpperCase()} sub="Rescue drill · select Health" w={3.25} use={panel} />
      {kind === 'Fire' && (
        <>
          <ExpeditionAt />
          <mesh position={[0, 2.7, -1]}>
            <boxGeometry args={[4.5, 0.24, 3.55]} />
            <meshStandardMaterial color="#293846" />
          </mesh>
          {[-1.3, 1.3].map((x) => (
            <mesh key={x} position={[x, 1.55, 0.52]}>
              <boxGeometry args={[1.05, 1.25, 0.08]} />
              <meshStandardMaterial color="#203848" />
            </mesh>
          ))}
          <mesh position={[0, 1.08, 0.52]}>
            <boxGeometry args={[1.1, 2.16, 0.08]} />
            <meshStandardMaterial color="#312225" />
          </mesh>
          <mesh position={[0, 1.3, -1]}>
            <boxGeometry args={[4, 2.6, 3]} />
            <meshStandardMaterial color="#874e38" />
          </mesh>
        </>
      )}
      <group ref={effects}>
        {kind === 'Fire' ? (
          Array.from({ length: 16 }, (_, i) => (
            <mesh key={i} position={[Math.sin(i * 5) * 1.45, 0, 0.85]}>
              {i < 8 ? <coneGeometry args={[0.56, 2.6, 6]} /> : <icosahedronGeometry args={[0.82]} />}
              <meshBasicMaterial color={i >= 8 ? '#596675' : i % 2 ? '#ff8431' : '#ffcf52'} />
            </mesh>
          ))
        ) : kind === 'Flood' ? (
          <mesh>
            <boxGeometry args={[8, 0.95, 6]} />
            <meshStandardMaterial color="#218eb6" transparent opacity={0.73} />
          </mesh>
        ) : kind === 'Landslide' ? (
          Array.from({ length: 14 }, (_, i) => (
            <mesh key={i} position={[Math.sin(i * 7) * 2, 0.5, Math.cos(i) * 2]}>
              <icosahedronGeometry args={[0.9]} />
              <meshStandardMaterial color="#725746" />
            </mesh>
          ))
        ) : null}
      </group>
      <primitive object={actor.root} />
    </group>
  );
}
function ExpeditionAt() {
  return (
    <group position={[-6, 0, 3]} rotation-y={1.57}>
      <Expedition kind="fire" color="#ed4331" />
    </group>
  );
}
export function Emergency() {
  const [near, setNear] = useState(false),
    [call, setCall] = useState(r.call),
    [kind, setKind] = useState(r.drill?.kind);
  useFrame(() => {
    const close = Math.hypot(world.player.x - er.x, world.player.z - er.z) < 130;
    if (close !== near) setNear(close);
    if (call !== r.call) setCall(r.call);
    if (kind !== r.drill?.kind) setKind(r.drill?.kind);
  });
  return (
    <>
      {near && <Hospital />}
      {call && <Pickup call={call} />}
      {kind && <Training kind={kind} />}
    </>
  );
}
