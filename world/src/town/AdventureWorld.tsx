import { canvasTexture } from '../world/materials';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useEffect, useState } from 'react';
import * as T from 'three';
import { quest } from './Adventures';
import { dayOf, plan, midnight, type Objective } from './adventure.mjs';
import { scene, townTime } from './client';
import { ground } from './island';
import { world } from '../world/state';
import { animalRig } from './animalRig';
import { Board } from './Bay';
import { Toys } from './Toys';
import { useFigure } from './Figure';
import { gatePosition } from './stationSites';
import { stations } from './rail.mjs';

const open = () => window.dispatchEvent(new Event('adventure-open'));
const palette = ['#ffc959', '#8ef2cd', '#ff7274', '#ab92ff'];
function Deer({ follow }: { follow: boolean }) {
  const animal = useMemo(() => animalRig('deer', 2), []);
  useEffect(() => () => animal.dispose(), [animal]);
  useFrame(({ clock }, dt) => {
    const { mesh, head, feet } = animal,
      t = clock.elapsedTime;
    const p = world.player;
    if (follow) {
      const x = p.x + 340 + 1,
        z = p.z + 1208;
      const moving = Math.hypot(mesh.position.x - x, mesh.position.z - z) > 0.4;
      if (moving) mesh.rotation.y = Math.atan2(x - mesh.position.x, z - mesh.position.z);
      mesh.position.x += (x - mesh.position.x) * Math.min(1, dt * 3);
      mesh.position.z += (z - mesh.position.z) * Math.min(1, dt * 3);
      feet.forEach((o, i) => (o.rotation.x = moving ? Math.sin(t * 10 + i * 3) * 0.5 : 0));
    }
    head.rotation.x = (follow ? 0 : 0.6) + Math.sin(t * 2) * 0.09;
  });
  return <primitive object={animal.mesh} />;
}
function Citizen({ dance = false }: { dance?: boolean }) {
  const actor = useFigure(4);
  useFrame((_, dt) => actor.pose(dt, 0, false, dance ? 'Dance' : 'Wave'));
  return <primitive object={actor.root} />;
}
function Token({ digits }: { digits: string }) {
  const face = useMemo(
    () =>
      canvasTexture(256, 256, (g) => {
        const fill = g.createLinearGradient(0, 0, 200, 256);
        fill.addColorStop(0, '#fff6a9');
        fill.addColorStop(1, '#ec892a');
        g.fillStyle = fill;
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = '#9c4b10';
        g.lineWidth = 7;
        g.beginPath();
        g.arc(128, 128, 114, 0, 2 * Math.PI);
        g.stroke();
        g.fillStyle = '#6e3009';
        g.font = '900 ' + (digits.length === 2 ? 115 : 67) + 'px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(digits, 128, 121);
      }),
    [digits],
  );
  useEffect(() => () => face.dispose(), [face]);
  const root = useRef<T.Group>(null);
  useFrame(({ camera, clock }) => {
    root.current!.quaternion.copy(camera.quaternion);
    root.current!.position.y = 1.4 + Math.sin(clock.elapsedTime * 3) * 0.13;
  });
  return (
    <group ref={root}>
      <mesh>
        <circleGeometry args={[0.65, 40]} />
        <meshBasicMaterial map={face} />
      </mesh>
    </group>
  );
}
function Marker({ target: s }: { target: Objective }) {
  const gem = useRef<T.Group>(null);
  useFrame(({ clock }) => {
    gem.current!.position.y = 2.6 + Math.sin(clock.elapsedTime * 3) * 0.14;
    gem.current!.rotation.y = clock.elapsedTime * 2;
  });
  const digits = s.label.match(/(2027|20|27) token/)?.[1];
  const deer = /deer|herd/.test(s.label),
    fire = /flames/.test(s.label);
  return (
    <group position={[s.x, ground(s.x, s.z) + 0.09, s.z]}>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.35, 1.46, 40]} />
        <meshBasicMaterial color="#ffdf7a" side={T.DoubleSide} />
      </mesh>
      <group ref={gem} userData={{ interact: { label: s.label, reach: 8, onUse: open } }}>
        <mesh>
          <octahedronGeometry args={[0.32]} />
          <meshStandardMaterial color="#ffcb41" emissive="#ec7d13" emissiveIntensity={0.75} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.45, 0.04, 8, 32]} />
          <meshBasicMaterial color="#ffed94" />
        </mesh>
      </group>
      {digits ? (
        <Token digits={digits} />
      ) : deer ? (
        <Deer follow={s.label.includes('herd')} />
      ) : fire ? (
        <group>
          {[-1, 0, 1].map((i) => (
            <mesh key={i} position={[i * 0.55, 0.8, 0]}>
              <coneGeometry args={[0.55, 1.9 - i * 0.25, 8]} />
              <meshBasicMaterial color={i ? '#ff7a2c' : '#ffe572'} />
            </mesh>
          ))}
        </group>
      ) : /passenger|friend|family|ranger|survivor/.test(s.label) ? (
        <Citizen />
      ) : (
        <group position={[0, 0.43, 0]}>
          {['#c55144', '#ffcb41', '#ffcb41'].map((color, i) => (
            <mesh key={i}>
              <boxGeometry args={[i === 1 ? 0.15 : 1, 0.8 + i * 0.01, i === 2 ? 0.14 : 0.82]} />
              <meshStandardMaterial color={color} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
function Decorations({ title, year, lit }: { title: string; year: boolean; lit: boolean }) {
  const geometry = useMemo(() => {
    const b = new Toys();
    for (const place of stations) {
      const { x, z } = gatePosition(place.id),
        y = ground(x, z);
      for (let i = -8; i <= 8; i++)
        b.puff(
          lit || place.id !== 'central' ? palette[(i + 8) % 4] : '#576577',
          x + i * 0.55,
          y + 4.84 - i * i * 0.009,
          z + 3.99,
          0.125,
        );
    }
    for (let k = 0; k < 5; k++) {
      const z = 32 + k * 9;
      for (const side of [-1, 1]) b.box('#264761', side * 8, 3.6, z, 0.12, 7.2, 0.12);
      for (let i = -15; i <= 15; i++) b.puff(palette[(i + 15 + k) % 4], i * 0.52, 6 + 0.005 * i * i, z, 0.14);
    }
    b.box('#183652', -26, 0.1, 28, 9, 0.22, 4);
    b.box('#102339', -26, 2.3, 26, 9, 4.6, 0.25);
    for (let i = 0; i < 28; i++) b.puff(palette[i % 4], -30 + i * 0.3, 4.5, 26.18, 0.11);
    for (const s of [-1, 1])
      for (let i = 0; i < 13; i++) b.puff(palette[i % 4], -26 + s * 4, 0.5 + i * 0.32, 26.23, 0.12);
    b.box('#62f2da', -26, 0.21, 30, 9, 0.1, 0.1);
    return b.packed(Object.fromEntries(palette.map((c) => [c, 1.6])));
  }, [lit]);
  return (
    <>
      <mesh geometry={geometry}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <Board
        title={year ? 'ZITY  2027' : title}
        sub="Photo stage  ·  Zity Central"
        at={[-26, 3.15, 26.23]}
        w={6.5}
        use={open}
      />
      {[-1, 1].map((s) => (
        <group key={s} position={[-26 + s * 3, 0.22, 28]}>
          <Citizen dance />
        </group>
      ))}
    </>
  );
}
function Particles({ rain }: { rain: boolean }) {
  const group = useRef<T.Group>(null);
  useFrame(() => {
    const t = townTime() / 1000;
    group.current!.position.copy(world.player);
    group.current!.children.forEach((o, i) => {
      o.position.set(Math.sin(i * 14) * 6, 8 - ((t * (rain ? 11 : 2) + i * 0.74) % 8), Math.cos(i * 7) * 6);
      if (!rain) o.rotation.set(t + i, 0, t * 4 + i);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: 56 }, (_, i) => (
        <mesh key={i}>
          <boxGeometry args={rain ? [0.018, 0.52, 0.018] : [0.12, 0.07, 0.014]} />
          <meshBasicMaterial color={rain ? '#9ad9fe' : palette[i % 4]} />
        </mesh>
      ))}
    </group>
  );
}
export function AdventureWorld() {
  const [key, set] = useState(''),
    next = useRef(0);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < next.current) return;
    next.current = clock.elapsedTime + 0.2;
    const now = townTime();
    const state = [
      dayOf(now),
      quest.tracking ? quest.step : -1,
      now - quest.burst < 5200 || (now >= midnight && now < midnight + 120000),
      quest.birthday,
      scene.room,
    ].join('/');
    if (state !== key) set(state);
  });
  const route = useMemo(() => plan(dayOf(townTime())), [key]);
  const s = quest.tracking ? route.steps[quest.step] : null;
  const burst = key.split('/')[2] === 'true';
  if (scene.room) return null;
  return (
    <>
      {route.festival && (
        <Decorations title={route.title} year={route.newYear} lit={!route.newYear || quest.step > 0} />
      )}
      {quest.birthday && (
        <group position={[-26, 0.7, 30]} userData={{ interact: { label: 'Birthday treasure', reach: 5, onUse: open } }}>
          <mesh>
            <boxGeometry args={[1.2, 1.2, 1.2]} />
            <meshStandardMaterial color="#ffbe37" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.26, 1.23, 1.23]} />
            <meshBasicMaterial color="#ed4662" />
          </mesh>
        </group>
      )}
      {s && <Marker key={s.label} target={s} />}
      {(burst || (s && route.forecast === 'Heavy rain' && !world.indoors)) && <Particles rain={!burst} />}
    </>
  );
}
