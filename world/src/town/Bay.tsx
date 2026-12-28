import {centralWalk} from './island';
import {carnival} from './Decor';
import {DistrictFinish} from './Surfaces';
import * as T from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { canvasTexture } from '../world/materials';
import { world } from '../world/state';
import { ui, type Interactable } from '../world/interact';
import { ride } from '../world/ride';
import { seatInteract } from '../world/seats';
import { sfx } from '../game/sfx';
import { action, alertTown, phone, scene, town } from './client';
import { travel } from './travel';
import { BAY_X, BAY_Z, booths, trail, wheelGate } from './bayLayout';
import { island, ferris, gondola, balloon, gold, pink, teal, ink } from './fairground';

type Vec = [number, number, number];
const tau = Math.PI * 2;
const skip = () => {};
const cabColours = [pink, gold, teal, '#9951e9'];
export function Board({
  at,
  title,
  sub,
  w = 5,
  use,
  flip = false,
}: {
  at: Vec;
  title: string;
  sub: string;
  w?: number;
  use: () => void;
  flip?: boolean;
}) {
  const tex = useMemo(
    () =>
      canvasTexture(768, 216, (g) => {
        g.fillStyle = ink;
        g.fillRect(0, 0, 768, 216);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#fff5db';
        g.font = '1000 109px system-ui';
        g.fillText(title, 384, 70, 702);
        g.font = 'bold 49px system-ui';
        g.fillStyle = '#ffdd70';
        g.fillText(sub, 384, 164, 685);
      }),
    [title, sub],
  );
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={at} rotation-y={flip ? Math.PI : 0} userData={{ interact: { label: title, reach: 8, onUse: use } }}>
      <planeGeometry args={[w, (w * 216) / 768]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
function Hit({ at, size, item }: { at: Vec; size: Vec; item: Interactable }) {
  return (
    <mesh position={at} visible={false} userData={{ interact: item }}>
      <boxGeometry args={size} />
    </mesh>
  );
}
// One batch of soft bulbs per moving frame, with no extra shadow passes.
function Bulbs({wheel = false}: {wheel?: boolean}) {
  const lights = useMemo(() => {
    const xyz: number[] = [];
    if (wheel) {
      for (let i=0;i<48;i++) {
        const a = tau*i/48;
        for (const side of [-1,1]) xyz.push(Math.cos(a)*9.5, Math.sin(a)*9.5, side*.85);
      }
    } else {
      for (const {x,z} of booths) for(let j=-5;j<=5;j++) xyz.push(x+j*.49,5.16,z+2.95);
      for (const [z,h,w] of [[11,7.4,25],[-8.4,7.8,37],[24,6,21]]) {
        for (let i=0;i<20;i++) xyz.push((i/20-.5)*w,h-1.45*Math.sin(i*Math.PI/20)-.04,z+.1);
      }
      for (let i=0;i<20;i++) xyz.push(3.4*Math.sin(i*tau/20),.69,3.4*Math.cos(i*tau/20));
    }
    return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  },[wheel]);
  const map=useMemo(()=>canvasTexture(64,64,g=>{
    const halo=g.createRadialGradient(32,32,0,32,32,32);
    halo.addColorStop(0,'#fff');
    halo.addColorStop(.16,'#fffbd2');
    halo.addColorStop(.23,'#ffba5377');
    halo.addColorStop(1,'#ff950000');
    g.fillStyle=halo;
    g.fillRect(0,0,64,64);
  }),[]);
  useEffect(()=>()=>{lights.dispose();map.dispose()},[lights,map]);
  return <points geometry={lights} raycast={skip}>
    <pointsMaterial map={map} transparent depthWrite={false} size={wheel?2.6:1.65} blending={T.AdditiveBlending} />
  </points>
}
function Wheel() {
  const ring = useMemo(ferris, []);
  const cabs = useMemo(() => cabColours.map(gondola), []);
  const wheel = useRef<T.Mesh>(null),
    cars = useRef<T.Mesh[]>([]);
  const waiting = useRef(false);
  const board = async () => {
    if(waiting.current || world.riding || scene.driver || world.seat) return;
    if(!town().me) return ui.toast('Register for 5,000 coins to ride the Sky Wheel.');
    waiting.current=true;
    const ok=await action('ticket',{service:'Sky Wheel'});
    waiting.current=false;
    if(!ok || !wheel.current) return;
    if (world.riding || scene.driver || world.seat) return;
    const cabin = cars.current.reduce((best, c, i) => (c.position.y < cars.current[best].position.y ? i : best), 0);
    ride.wheelView = 'cabin';
    world.seat = { wheel: true, cabin, scale:.73, anchor:new T.Vector3(), eye: new T.Vector3(), yaw: 2.8, standAt: new T.Vector3(wheelGate.x, 0, wheelGate.z) };
    ui.setSeated(true);
    ui.toast('Switch views to see the whole bay!');
  };
  const ticket = useMemo(() => ({ label: 'Sky Wheel · 25 coins', reach: 8, onUse: board }), []);
  useEffect(() => () => ui.setWheel(null), []);
  useFrame(() => {
    const p = world.player;
    const nearby = !scene.driver && !world.seat && !world.riding && Math.abs(p.y) < 2 &&
      Math.hypot(p.x - BAY_X - 11, p.z - BAY_Z + 8) < 5 && p.z > BAY_Z - 9;
    ui.setWheel(nearby ? ticket : null);
    // Use a common phase so people on the same ride see one another in the cabins.
    const phase = ((Date.now() % 52000) * tau) / 52000;
    wheel.current!.rotation.z = phase;
    cars.current.forEach((c, i) => {
      c.position.set(9.5 * Math.cos(phase + (tau * i) / 12), 9.5 * Math.sin(phase + (tau * i) / 12), 0);
      if (world.seat?.wheel && world.seat.cabin === i) {
        const anchor=world.seat.anchor!;
        anchor.set(BAY_X+11+c.position.x,11.8+c.position.y-.88,BAY_Z-11);
        world.seat.eye.set(anchor.x,anchor.y+.69,anchor.z+.28);
      }
    });
  },-.2);
  return (
    <>
      <group position={[11, 11.8, -11]}>
        <mesh ref={wheel} geometry={ring} raycast={skip} castShadow>
          <Bulbs wheel />
          <meshLambertMaterial vertexColors />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              if (el) cars.current[i] = el;
            }}
            geometry={cabs[i % 4]}
            raycast={skip}
          >
            <meshLambertMaterial vertexColors />
          </mesh>
        ))}
      </group>
      <Board at={[16.4, 1.56, -8.9]} title="SKY WHEEL" sub="Tickets  •  25 coins" use={board} />
      <Hit at={[11, 1.6, -9.45]} size={[6, 3.2, 3]} item={ticket} />
    </>
  );
}
function Fountain() {
  const drops = useRef<T.InstancedMesh>(null);
  const matrix = useMemo(() => new T.Matrix4(), []);
  const star = useMemo(() => {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10,
        r = i % 2 ? 0.58 : 1.24;
      if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
      else s.moveTo(0, r);
    }
    s.closePath();
    return s;
  }, []);
  const group = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current!.rotation.y = t * 0.86;
    group.current!.position.y = 3.73 + Math.sin(t * 2) * 0.18;
    for (let i = 0; i < 60; i++) {
      const a = (i * tau) / 12,
        p = (t * 0.9 + Math.floor(i / 12) * 0.2) % 1,
        r = 0.33 + 2.23 * p;
      drops.current!.setMatrixAt(i, matrix.makeTranslation(Math.sin(a) * r, 2.08 + 3.25 * p - 4.45 * p * p, Math.cos(a) * r));
    }
    drops.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={drops} args={[undefined, undefined, 60]} frustumCulled={false} raycast={skip}>
        <icosahedronGeometry args={[0.112]} />
        <meshBasicMaterial color="#dfffff" />
      </instancedMesh>
      <group ref={group}>
        <mesh position={[0, 0, -0.13]}>
          <extrudeGeometry args={[star, { depth: 0.26, bevelSize: 0.086, bevelThickness: 0.09, bevelSegments: 1 }]} />
          <meshStandardMaterial color={gold} emissive="#ff8400" emissiveIntensity={0.48} />
        </mesh>
      </group>
      <Hit at={[0, 2, 0]} size={[6.7, 5, 6.7]} item={{ label: 'Spark fountain • Games', onUse: () => phone('Play'), reach: 7 }} />
    </>
  );
}
const balloonSpots: Vec[] = [
  [-35, 22, -45],
  [34, 25, -37],
  [1, 35, -69],
  [18, 26, 60],
];
function Breeze() {
  const models = useMemo(() => cabColours.map(balloon), []);
  const floats = useRef<T.Mesh[]>([]),
    foam = useRef<T.InstancedMesh>(null);
  const temp = useMemo(() => new T.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    floats.current.forEach((m, i) => {
      m.position.y = balloonSpots[i][1] + Math.sin(t * 0.48 + i) * 1.84;
      m.rotation.z = 0.058 * Math.sin(t * 0.73 + i);
    });
    for (let i = 0; i < 160; i++) {
      const a = i * 2.4,
        r = 49 + (i % 37) + Math.sin(t + i);
      temp.position.set(r * Math.cos(a), i % 37 < 12 ? -0.715 : -0.849, r * Math.sin(a));
      temp.rotation.y = -a + Math.PI / 2;
      temp.scale.set(1.9 + Math.sin(i + t), 0.038, 0.25);
      temp.updateMatrix();
      foam.current!.setMatrixAt(i, temp.matrix);
    }
    foam.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {models.map((geometry, i) => (
        <mesh
          key={i}
          position={balloonSpots[i]}
          geometry={geometry}
          ref={(el) => {
            if (el) floats.current[i] = el;
          }}
          raycast={skip}
        >
          <meshLambertMaterial vertexColors />
        </mesh>
      ))}
      <instancedMesh ref={foam} args={[undefined, undefined, 160]} frustumCulled={false} raycast={skip}>
        <boxGeometry />
        <meshBasicMaterial color="#a9fff8" />
      </instancedMesh>
    </>
  );
}
export const hunt = { start: 0, step: 0, active: false, kind: 'Treasure hunt', best: {} as Record<string,number> };
export function beginTrail(kind: string) {
  hunt.start = 0;
  hunt.step = 0;
  hunt.kind = kind;
  hunt.active = true;
  void travel(BAY_X, BAY_Z + 18);
}
function Gems({ entered }: { entered: boolean }) {
  const list = useRef<T.Mesh[]>([]);
  useEffect(
    () => () => {
      hunt.active = false;
      hunt.step = 0;
      hunt.start = 0;
    },
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    list.current.forEach((g, i) => {
      const next = i === hunt.step;
      g.visible = next || i > hunt.step;
      g.rotation.y = t * 2 + i;
      g.position.y = 1.15 + 0.22 * Math.sin(t * 3 + i);
      g.scale.setScalar(next ? 0.55 + 0.065 * Math.cos(t * 5) : 0.275);
      if (!next || !entered || scene.phone || world.seat || scene.driver || world.player.y > 3) return;
      if (Math.hypot(world.player.x - BAY_X - g.position.x, world.player.z - BAY_Z - g.position.z) > 1.65) return;
      if (!hunt.active) {
        hunt.active = true;
        hunt.kind = 'Treasure hunt';
      }
      if (!hunt.start) hunt.start = performance.now();
      hunt.step++;
      sfx.pick();
      if (hunt.step === trail.length) {
        const secs = (performance.now() - hunt.start) / 1000;
        hunt.best[hunt.kind] = Math.min(hunt.best[hunt.kind] || Infinity, secs);
        const score = Math.max(1, Math.round(1000 - secs * 8));
        if (town().me) void action('play', { kind: hunt.kind, score });
        hunt.active = false;
        hunt.step = 0;
        hunt.start = 0;
        sfx.sell();
        alertTown('Trail complete! ' + secs.toFixed(1) + ' s • ' + score + ' points');
      } else alertTown('✦ ' + hunt.step + ' / ' + trail.length + '  •  Chase the big crystal!');
    });
  });
  return (
    <>
      {trail.map(([x, z], i) => (
        <mesh
          key={i}
          position={[x, 1.1, z]}
          ref={(el) => {
            if (el) list.current[i] = el;
          }}
          raycast={skip}
        >
          <octahedronGeometry />
          <meshStandardMaterial color="#ffdc32" emissive="#ff9e09" emissiveIntensity={0.55} flatShading />
        </mesh>
      ))}
    </>
  );
}
export function Bay({ entered }: { entered: boolean }) {
  const lights=useMemo(carnival,[]);
  const ground = useMemo(island, []);
  return (
    <>
      <RigidBody type="fixed" colliders={false} position={[BAY_X, 0, BAY_Z]}>

        <CylinderCollider args={[0.54, 3.43]} position={[0, 0.54, 0]} />
        <CylinderCollider args={[7, 2.41]} position={[-20, 7, -27]} />
        <CuboidCollider args={[6.2, 1.3, 2]} position={[11, 1.3, -11]} />
        <CuboidCollider args={[7, 3, 0.6]} position={[0, 3, 33]} />
        {booths.map(({ x, z }) => (
          <CuboidCollider key={x} args={[3.1, 2, 2.55]} position={[x, 2, z + 0.4]} />
        ))}
      </RigidBody>
      <group position={[BAY_X, 0, BAY_Z]}>
        <mesh geometry={ground} raycast={skip} receiveShadow castShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        <mesh name="Lantern carnival" geometry={lights} raycast={()=>{}}><DistrictFinish/></mesh>
        <Breeze />
        <Bulbs />
        <Fountain />
        <Wheel />
        <Gems entered={entered} />
        {booths.map(({ x, z, app, title, sub }) => {
          const open = () =>
            app === 'District'
              ? travel(centralWalk.x, centralWalk.z)
              : app === 'Market'
                ? ui.takeDrink({ kind: 'chai', name: 'Bay chaya', from: 'cafe', emoji: '☕', sipsLeft: 4 })
                : app === 'Fishing'
                  ? phone('Play', undefined, app)
                  : phone(app);
          return (
            <group key={app}>
              <Board at={[x, 4.3, z + 2.91]} title={title} sub={sub} use={open} />
              <Hit at={[x, 2, z + 0.9]} size={[6.3, 4, 5.2]} item={{ label: title + ' • ' + sub, onUse: open, reach: 7 }} />
            </group>
          );
        })}
        <Board at={[0, 3.4, 32.68]} title="SPARK STAGE" sub="Open mic • Festivals" w={10} flip use={() => phone('Events')} />
        {[-6, 6].flatMap((x) =>
          [1, 24].map((z) => (
            <Hit
              key={x + '-' + z}
              at={[x, 0.73, z]}
              size={[3, 1.5, 1]}
              item={seatInteract('Sit on the bench', new T.Vector3(BAY_X+x, 0.58, z + BAY_Z), Math.PI, new T.Vector3(BAY_X+x, 0.1, z + 1 + BAY_Z))}
            />
          )),
        )}
      </group>
    </>
  );
}
