import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import * as T from 'three';
import { world } from '../world/state';
import { VehicleModel } from '../world/vehicleModels';
import { action, phone, scene, townTime, useTown } from './client';
import { advance, createMotion, animals } from './wildlifeData';
import { reaction, register } from './encounters';
import { counter, heroSpot, dogSpot, pet, rescue } from './keralaState';
import { Board } from './Bay';
import { DistrictFinish } from './Surfaces';
import { useFigure } from './Figure';
import { Toys } from './Toys';
import { Ember } from './Ember';
import { cone, floodDepth, ground } from './island';

const amber = '#ffcb78',
  brass = '#efa738',
  cream = '#fff2cd',
  teak = '#733926',
  blue = '#113349',
  jade = '#116a5d';
function stall() {
  const b = new Toys();
  b.box('#ddae80', 0, 0.04, 0, 9, 0.08, 6);
  b.box(jade, 0, 1.65, -2.8, 9, 3.3, 0.15);
  for (const s of [-1, 1]) {
    for (const z of [-2.6, 2.6]) b.box(teak, 4.25 * s, 1.75, z, 0.23, 3.5, 0.23);
    b.box('#b8492a', 0, 3.83, s * 1.75, 9.7, 0.21, 3.78, 0, s * 0.32);
    for (let i = -17; i <= 17; i++) b.bar('#ec8254', [i * 0.27, 4.55, 0], [i * 0.27, 3.39, s * 3.57], 0.076);
    b.box(cream, 0, 3.2, s * 3.43, 9.75, 0.26, 0.18);
    b.bar(blue, [s * 2.65, 3.5, 1], [s * 2.65, 2.72, 1], 0.024);
    b.drum(amber, s * 2.65, 2.65, 1, 0.28, 0.25, 0.55);
    b.box(teak, s * 3.55, 0.47, 0.46, 0.62, 0.13, 2.45);
    for (const z of [-0.49, 1.4]) b.box(teak, s * 3.55, 0.23, z, 0.45, 0.46, 0.17);
  }
  b.box(jade, 0, 0.56, 0.45, 5.55, 1.12, 1);
  b.box(cream, 0, 1.15, 0.45, 5.8, 0.11, 1.12);
  for (let j = -8; j <= 8; j++) b.box('#22a188', j * 0.31, 0.56, 0.97, 0.057, 0.98, 0.042);
  for (let level = 1; level <= 2; level++) {
    b.box(teak, 0, level, -2.48, 7.6, 0.12, 0.54);
    for (let j = -8; j <= 8; j++) {
      b.drum(
        [amber, '#ef6543', '#60c9aa', cream][(j + level + 8) % 4],
        j * 0.43,
        level + 0.27,
        -2.46,
        0.164,
        0.41,
        1,
        8,
      );
      b.drum(blue, j * 0.43, level + 0.52, -2.46, 0.17, 0.09, 1, 8);
      b.box(cream, j * 0.43, level + 0.23, -2.3, 0.19, 0.11, 0.02);
    }
  }
  for (let j = 0; j < 5; j++) {
    b.drum('#fbe5c0', j * 0.28 - 1.5, 1.32, 0.7, 0.102, 0.24, 1.13, 10);
    b.drum('#99471e', j * 0.28 - 1.5, 1.45, 0.7, 0.102, 0.025, 1, 10);
  }
  b.drum('#b6c6cf', 1.9, 1.75, 0.4, 0.41, 1.12, 0.95);
  for (const y of [1.28, 1.92, 2.28]) b.drum(blue, 1.9, y, 0.4, 0.423, 0.063);
  b.bar(brass, [1.9, 1.42, 0.75], [1.9, 1.42, 1.04], 0.062);
  b.box(cream, 0.69, 1.52, 0.96, 0.65, 0.65, 0.04);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++)
      if ((i * j + j + i * i) % 7 < 3)
        b.box(blue, 0.69 + (i - 4) * 0.06, 1.52 + (j - 4) * 0.06, 0.99, 0.06, 0.06, 0.015);
  return b.packed({ [amber]: 1.6 });
}
function Tea() {
  const geo = useMemo(stall, []);
  const person = useFigure(1 | (1 << 15) | (1 << 17));
  useFrame((_, dt) => person.pose(dt, 0, false, ''));
  const open = () => phone('Kerala', undefined, 'tea');
  return (
    <group name="Thanal Chaya" position={[counter.x, 0, counter.z]}>
      <mesh
        geometry={geo}
        receiveShadow
        castShadow
        userData={{ interact: { label: 'Scan · Thanal Chaya', reach: 7, onUse: open } }}
      >
        <DistrictFinish />
      </mesh>
      <primitive object={person.root} position={[0, 0, -0.67]} />
      <Board at={[0, 3.55, 3.62]} title="തണൽ ചായക്കട" sub="THANAL CHAYA  •  12 COINS" w={5.1} use={open} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.8, 0.6, 0.5]} position={[0, 0.6, 0.45]} />
        <CuboidCollider args={[4.5, 1.65, 0.3]} position={[0, 1.65, -2.6]} />
        {[-1, 1].map((s) => (
          <CuboidCollider key={s} args={[0.32, 0.28, 1.25]} position={[3.55 * s, 0.28, 0.46]} />
        ))}
      </RigidBody>
    </group>
  );
}
function dog() {
  const b = new Toys(),
    coat = '#b9652c';
  b.puff(coat, 0, 0.44, 0, 0.226, 0.239, 0.45, true);
  b.puff(cream, 0, 0.407, 0.27, 0.17, 0.19, 0.18, true);
  b.drum('#db2838', 0, 0.618, 0.299, 0.19, 0.073);
  b.puff(coat, 0, 0.759, 0.318, 0.249, 0.224, 0.23, true);
  b.puff(cream, 0, 0.687, 0.516, 0.156, 0.109, 0.136, true);
  b.puff('#231f26', 0, 0.73, 0.624, 0.068);
  for (const s of [-1, 1]) {
    b.puff(teak, s * 0.208, 0.823, 0.31, 0.079, 0.18, 0.109, true);
    b.puff('#211e1e', s * 0.107, 0.799, 0.51, 0.038);
  }
  return b.packed();
}
function Kuttu() {
  const root = useRef<T.Group>(null),
    tail = useRef<T.Group>(null);
  const biscuit = useRef<T.Mesh>(null);
  const geo = useMemo(dog, []);
  const feet = useRef<T.Group>(null);
  const paw = useMemo(() => {
    const b = new Toys();
    b.bar('#b9652c', [0, 0, 0], [0, -0.297, 0], 0.076, 0.76);
    b.puff(cream, 0, -0.307, 0.03, 0.08, 0.066, 0.107);
    return b.packed();
  }, []);
  const home = useMemo(() => ({ ...animals.find((a) => a.kind === 'dog')!, r: 2.9 }), []);
  const motion = useMemo(() => createMotion(home, Math.floor(Date.now() / 300000)), [home]);
  useEffect(() => register(motion), [motion]);
  useFrame(({ clock }, elapsed) => {
    const g = root.current!,
      t = clock.elapsedTime,
      happy = rescue.happyUntil > performance.now();
    const rest = !happy && world.night > 0.55;
    const p = advance(
      motion,
      home,
      Math.min(0.12, elapsed),
      !rest,
      world.player,
      [],
      (_, x, z) => z > -12.8 && x < -619,
      happy,
      !!world.riding,
    );
    feet.current!.children.forEach((leg, i) => {
      leg.rotation.x = Math.sin(p.phase * 5 + (i === 0 || i === 3 ? 0 : Math.PI)) * Math.min(0.6, p.speed * 0.49);
    });
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.yaw;
    g.rotation.x = p.activity === 'foraging' ? 0.13 : 0;
    tail.current!.rotation.y = Math.sin(t * (happy ? 20 : 5)) * (happy ? 1 : rest ? 0.04 : 0.26);
    biscuit.current!.visible = !!reaction(motion);
    g.scale.y = rest ? 0.57 + 0.012 * Math.sin(t * 2) : 1;
    g.position.y = rest ? 0 : (happy ? 0.13 : Math.min(0.035, p.speed * 0.028)) * Math.abs(Math.sin(t * 6));
  });
  return (
    <group
      ref={root}
      name="Kuttu"
      position={[dogSpot.x, 0, dogSpot.z]}
      userData={{ interact: { label: 'Pet Kuttu', reach: 5, onUse: pet } }}
    >
      <mesh geometry={geo} castShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <group ref={feet}>
        {[-0.128, 0.128].flatMap((x) =>
          [-0.26, 0.26].map((z) => (
            <mesh key={x + ',' + z} position={[x, 0.365, z]} geometry={paw} castShadow>
              <meshLambertMaterial vertexColors />
            </mesh>
          )),
        )}
      </group>
      <mesh ref={biscuit} visible={false} position={[0, 0.55, 0.72]}>
        <boxGeometry args={[0.22, 0.06, 0.16]} />
        <meshLambertMaterial color="#e9a54c" />
      </mesh>
      <group ref={tail} position={[0, 0.48, -0.34]}>
        <mesh position={[0, 0.16, -0.155]} rotation-x={-0.76}>
          <capsuleGeometry args={[0.047, 0.37, 3, 6]} />
          <meshLambertMaterial color={cream} />
        </mesh>
      </group>
    </group>
  );
}
function Veyil() {
  const hero = useFigure(5 | (1 << 19) | (1 << 17));
  const cape = useRef<T.Mesh>(null);
  useFrame(({ clock }, dt) => {
    hero.pose(dt, 0, false, 'Wave');
    cape.current!.rotation.x = 0.23 + 0.085 * Math.sin(clock.elapsedTime * 3);
  });
  return (
    <group
      name="Veyil"
      position={[heroSpot.x, 0, heroSpot.z]}
      userData={{
        interact: { label: 'Veyil · Solar guardian', reach: 6, onUse: () => phone('Kerala', undefined, 'hero') },
      }}
    >
      <primitive object={hero.root} />
      <mesh ref={cape} position={[0, 0.745, -0.394]}>
        <cylinderGeometry args={[0.26, 0.475, 0.97, 12, 1, true, Math.PI / 2, Math.PI]} />
        <meshLambertMaterial side={T.DoubleSide} color="#ef5026" />
      </mesh>
      <mesh position={[0, 1.042, 0.27]}>
        <octahedronGeometry args={[0.134]} />
        <meshBasicMaterial color="#ffdc50" />
      </mesh>
      <mesh position-y={1.997} rotation-x={1.35}>
        <torusGeometry args={[0.32, 0.02, 6, 24]} />
        <meshBasicMaterial color="#ffcb40" />
      </mesh>
      <mesh position-y={1} visible={false}>
        <boxGeometry args={[0.8, 2, 0.7]} />
      </mesh>
    </group>
  );
}
function Rider({ at, id }: { at: number; id: string }) {
  const group = useRef<T.Group>(null),
    rider = useFigure(4);
  const wheels = useRef<T.Object3D[]>([]);
  const last = useRef(new T.Vector3(0, -300, 0));
  useFrame((_, dt) => {
    const g = group.current!,
      p = world.player;
    if (!wheels.current.length)
      g.traverse((o) => {
        if (o.userData.wheel) wheels.current.push(o);
      });
    const distance = 2.8 + Math.max(0, 1 - (townTime() - at) / 15000) * 21;
    const x = p.x + distance,
      z = p.z - 1.6;
    const pos = last.current;
    // Approach at cycling speed. Re-stage after teleporting to a different district.
    if (Math.hypot(pos.x - x, pos.z - z) > 35 || !g.visible || pos.y === -300) pos.set(x, 0, z);
    const dx = x - pos.x,
      dz = z - pos.z,
      len = Math.hypot(dx, dz);
    const step = Math.min(len, dt * 5);
    if (len > 0.015) {
      pos.x += (dx * step) / len;
      pos.z += (dz * step) / len;
      g.rotation.y = Math.atan2(-dz, dx);
      for (const wheel of wheels.current) wheel.rotation.z -= step / 0.34;
    }
    pos.y = ground(pos.x, pos.z);
    g.visible = !scene.room && pos.y >= 0 && !world.riding && !world.seat;
    g.position.copy(pos);
    if (!g.visible) g.position.y = -300;
    rider.pose(dt, 0, true, '', 'bike');
  });
  return (
    <group
      name="Kitchen rider"
      ref={group}
      rotation-y={Math.PI}
      userData={{
        interact: {
          label: 'Collect delivery',
          reach: 5,
          onUse: () =>
            townTime() - at >= 15000 ? action('deliver', { id }, 'Added to Market stock') : phone('Delivery'),
        },
      }}
    >
      <VehicleModel kind="cycle" color="#e54422" />
      <group position={[-0.15, 0.76, 0]} rotation-y={Math.PI / 2}>
        <primitive object={rider.root} />
      </group>
      <mesh position={[-0.76, 1.13, 0]}>
        <boxGeometry args={[0.52, 0.51, 0.5]} />
        <meshLambertMaterial color="#ff712e" />
      </mesh>
    </group>
  );
}
function track(i: number) {
  const b = new Toys(),
    x = -600 + i * 96;
  const offset = i === 0 ? 16 : i === 6 ? -16 : 0,
    length = offset ? 64 : 96;
  b.box('#94a2ae', offset, 11.34, 0, length, 0.86, 4.5);
  for (const s of [-1, 1]) {
    b.box('#13b5b3', offset, 11.75, s * 2.25, length, 0.52, 0.16);
    b.box('#475564', offset, 11.9, s * 0.79, length, 0.2, 0.14);
  }
  for (let j = -2; j <= 2; j++) {
    const dx = j * 19;
    if ((i === 0 && j < 0) || (i === 6 && j > 0)) continue;
    // Gantries stand beyond the driving lanes.
    for (const s of [-1, 1]) {
      b.drum('#283b53',dx,.45,s*9,.98,.9,.83,8);
      b.drum('#b7ceda',dx,5.47,s*9,.75,9.5,.8,8);
      b.drum(amber,dx,1.1,s*9,.77,.12,1,8);
      b.bar('#3b5670',[dx,6.2,s*9],[dx,10.48,s*4.1],.5,1.35,8);
      for(const f of [-1,1]){
        b.bar('#4cfcf2',[dx+f*.71,1.45,s*9],[dx+f*.6,6.3,s*9],.06);
        b.bar('#4cfcf2',[dx+f*.6,6.3,s*9],[dx+f*.67,10.4,s*4.1],.07);
      }
    }
    b.box('#273b51', dx, 10.5, 0, 1.45, 1.07, 19.9);
    b.box(amber,dx,9.93,0,.32,.08,11);
  }
  if (i === 0 || i === 6) {
    b.box('#e8e0ce', 0, 11.85, 4, 31, 0.3, 3.4);
    b.box('#172b43', 0, 16.7, 2, 32, 0.36, 8);
    for(const sign of [-1,1]){
      b.box('#4cfcf2',0,16.56,2+sign*4.03,32,.12,.09);
      for(let i=-7;i<=7;i++)b.box('#e3f3fc',i*2,17.05,2+sign*2,.16,.28,4.2,0,-sign*.17);
    }
    for (let n = -2; n <= 2; n++) {
      b.box(cream, n * 7, 14.3, 5.47, 0.23, 4.6, 0.23);
      b.box(amber, n * 7, 16.45, 4, 4, 0.09, 0.28);
    }
  }
  return { x, geo: b.packed({ [amber]: 1.2, '#4cfcf2':1.8 }) };
}
function Viaduct() {
  const spans = useMemo(() => Array.from({ length: 7 }, (_, i) => track(i)), []);
  const flood = useRef<T.Mesh>(null);
  useFrame(() => {
    const water = flood.current!,
      depth = floodDepth(-320, 0, world.rain, world.wet);
    water.visible = depth > 0.004;
    water.position.y = 0.101 + depth * 0.55;
    water.scale.set(45 * Math.sqrt(depth / 0.18), 5 * Math.sqrt(depth / 0.18), 1);
  });
  return (
    <group name="Kochi line">
      {spans.map(({ x, geo }, i) => (
        <group key={i} position-x={x}>
          <mesh geometry={geo} receiveShadow raycast={() => {}}>
            <DistrictFinish />
          </mesh>
          {(i === 0 || i === 6) && (
            <Board
              at={[0, 2.6, 9.64]}
              title="METRO"
              sub="Kochi line • 8 coins"
              w={4}
              use={() => phone('Explore', undefined, 'Zity Metro')}
            />
          )}
          {(i === 0 || i === 6) && (
            <Board
              at={[0, 14.8, 5.65]}
              title={i === 0 ? 'MARKET ROW' : 'ZITY CENTRAL'}
              sub="കൊച്ചി മെട്രോ • KOCHI LINE"
              w={8}
              use={() => phone('Explore', undefined, 'Zity Metro')}
            />
          )}
        </group>
      ))}
      <mesh ref={flood} name="Monsoon crossing" rotation-x={-Math.PI / 2} position={[-320, 0.12, 0]}>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#63b2cd" roughness={0.06} metalness={0.38} transparent opacity={0.65} />
      </mesh>
    </group>
  );
}
export function KeralaWorld() {
  const s = useTown(),
    order = s.deliveries.find((d) => d.by === s.me?.id && !d.done && d.seller === 'town');
  const [zones, set] = useState('');
  useFrame(() => {
    const { x, z } = world.dismountAt ?? world.player;
    const active = scene.room
      ? ''
      : (Math.hypot(x - cone.x, z - cone.z) < 870 ? 'v' : '') +
        (Math.hypot(x + 618, z + 16) < 145 ? 't' : '') +
        (Math.hypot(x, z) < 70 ? 'h' : '') +
        (Math.abs(x + 312) < 650 && Math.abs(z) < 320 ? 'm' : '');
    if (active !== zones) set(active);
  });
  return (
    <>
      {zones.includes('v') && <Ember />}
      {zones.includes('t') && (
        <>
          <Tea />
          <Kuttu />
        </>
      )}
      {zones.includes('h') && <Veyil />}
      {zones.includes('m') && <Viaduct />}
      {order && <Rider key={order.id} id={order.id} at={order.at} />}
    </>
  );
}
