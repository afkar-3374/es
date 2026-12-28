import { site,connections } from './rail.mjs';
import { canvasTexture } from '../world/materials';
import { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { Toys } from './Toys';
import { Board } from './Bay';
import { useFigure } from './Figure';
import { VehicleModel } from '../world/vehicleModels';
import { townTime } from './client';
import { advanceRegional, regionalRide } from './regional';
import { regional, isTrain, departure, seconds, type Service } from './timetable';

const ink = '#142941',
  white = '#e9eff3',
  mint = '#5bf0db',
  gold = '#ffd688',
  teal = '#138a89',
  navy = '#243e63';
const open = () => window.dispatchEvent(new CustomEvent('metro-open', { detail: 'Regional' }));
function Batch({ geo }: { geo: T.BufferGeometry }) {
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial vertexColors side={T.DoubleSide} />
    </mesh>
  );
}
function ferry() {
  const b = new Toys();
  b.box(white, 0, 0.72, 0, 3.45, 1.21, 10);
  b.box(teal, 0, 0.76, 0, 3.55, 0.36, 10.14);
  b.box(navy, 0, 1.39, 0, 3.6, 0.16, 10.35);
  b.box(white, 0, 3.96, 0, 3.52, 0.23, 8.96);
  b.box(teal, 0, 4.12, 0, 3.58, 0.16, 8.91);
  b.box(white, 0, 4.62, -2, 2.4, 1, 2.92);
  b.box(navy, 0, 4.75, -2, 2.46, 0.52, 3.01);
  b.box(gold, 0, 5.23, -2, 2.57, 0.12, 3.17);
  for (const h of [-1, 1]) {
    for (let j = -4; j <= 4; j++) {
      b.box(white, h * 1.61, 2.68, j, 0.09, 2.4, 0.1);
      b.box('#177496', h * 0.98, 1.74, j, 0.88, 0.47, 0.71);
      b.box('#135377', h * 0.98, 2.05, j + 0.27, 0.88, 0.77, 0.13);
    }
    b.box(white, h * 1.66, 2, 0, 0.1, 0.72, 9.8);
    b.box(gold, h * 1.66, 2.45, 0, 0.11, 0.09, 9.93);
    for (let j = -3; j <= 3; j += 3) b.bar('#fa7140', [h * 1.76, 2, j], [h * 1.89, 2, j], 0.36, 1, 12);
    b.box(mint, h * 1.61, 3.74, 0, 0.14, 0.09, 8.42);
  }
  return b.packed();
}
function airliner() {
  const b = new Toys();
  b.puff(white, 0, 1.88, 0, 1.45, 1.47, 10, true);
  b.puff('#294864', 0, 2.23, -8.65, 0.74, 0.42, 1.05, true);
  for (const side of [-1, 1]) {
    b.bar(ink, [side * 0.88, 0.81, 2.9], [side * 0.88, 0.16, 2.9], 0.08);
    b.bar(ink, [side * 0.76, 0.19, 2.9], [side * 1.02, 0.19, 2.9], 0.23);
  }
  b.box(teal, 0, 3.22, 7.7, 0.28, 3.5, 2.25, 0, 0.34);
  b.box(gold, 0, 4.75, 8.18, 0.32, 0.26, 2.28);
  for (const h of [-1, 1]) {
    b.box(white, h * 4.56, 1.41, 1.05, 9, 0.28, 2.6, -h * 0.29, 0, h * 0.057);
    b.box(teal, h * 8.89, 1.99, 2.36, 0.18, 1.24, 2.42, -h * 0.29);
    b.box(teal, h * 1.88, 2.36, 7.68, 4, 0.17, 1.51, -h * 0.28);
    b.bar(teal, [h * 3.9, 1, -1.3], [h * 3.9, 1, 1.28], 0.67, 0.84, 16);
    b.bar(ink, [h * 3.9, 1, -1.35], [h * 3.9, 1, -1.28], 0.56, 1, 16);
    b.bar(white, [h * 3.9, 1, -1.42], [h * 3.9, 1, -1.35], 0.17);
    for (let j = -6; j <= 6; j++) b.box(ink, h * (1.42 - 0.0085 * j * j), 2.04, j * 0.9, 0.14, 0.35, 0.35);
  }
  return b.packed();
}
function carriages(sleep: boolean) {
  const b = new Toys(),
    trim = sleep ? '#a879ef' : teal;
  for (const h of [-1, 1]) {
    const center = h * 5.75;
    b.box(ink, 0, 0.16, center, 3.6, 0.34, 10.9);
    b.box('#afbdc8', 0, 0.36, center, 3.52, 0.06, 10.88);
    b.box(trim, 0, 3.34, center, 3.67, 0.23, 10.96);
    b.box(ink, 0, 0.89, h * 11.1, 3.58, 1.06, 0.18);
    b.box(navy, 0, 3, h * 11.1, 3.58, 0.56, 0.18);
    for (const side of [-1, 1]) {
      b.box(ink, side * 1.68, 1.97, h * 11.1, 0.22, 1.8, 0.21);
      for (let j = 0; j < 9; j++)
        b.box(j % 2 ? '#c78d5a' : '#754e36', side * 1.26, 3.12, h * (0.94 + j * 1.18), 0.75, 0.08, 0.49);
    }
    for (const side of [-1, 1]) {
      b.box(gold, side * 1.34, 1.07, h * 11.22, 0.55, 0.17, 0.07);
      b.box(white, side * 1.72, 1, center, 0.14, 1.22, 10.9);
      b.box(trim, side * 1.81, 1.36, center, 0.04, 0.3, 10.9);
      b.box(ink, side * 1.74, 3, center, 0.19, 0.49, 10.9);
      b.box('#ffe3bb', side * 0.55, 3.18, center, 0.2, 0.04, 10.89);
      for (let i = 0; i < 5; i++) {
        const z = h * (1.22 + 2.15 * i);
        b.box(ink, side * 1.71, 2.01, z - 1, 0.17, 2.48, 0.13);
        b.box(navy, side * 1.12, 0.6, z, 1.01, 0.42, 1.94);
        if (sleep) {
          b.box('#d4b6e8', side * 1.12, 0.86, z, 0.99, 0.16, 1.95);
          b.box(white, side * 1.12, 1, z + 0.71, 0.81, 0.16, 0.41);
          b.box(ink, side * 1.13, 0.96, z - 1, 0.99, 1.12, 0.055);
          b.box(gold, side * 1.54, 1.84, z + 0.68, 0.13, 0.24, 0.23);
        } else {
          b.box(trim, side * 1.12, 0.94, z, 1, 0.24, 1.83);
          b.box('#305673', side * 1.54, 1.43, z, 0.17, 0.96, 1.89);
          b.box(gold, side * 0.7, 2.62, z, 0.05, 1.14, 0.05);
        }
      }
    }
  }
  b.box(ink, 0, 0.29, 0, 2.63, 0.2, 0.7);
  for (let i = -2; i <= 2; i++) {
    for (const h of [-1, 1]) b.box(i % 2 ? ink : navy, h * 1.18, 1.74, i * 0.13, 0.28, 2.88, 0.12);
    b.box(ink, 0, 3.07, i * 0.13, 2.6, 0.33, 0.12);
    b.box(gold, 0, 0.4, i * 0.13, 2.6, 0.022, 0.032);
  }
  return b.packed();
}
// Repeating track section follows the train in eight metre increments.
function tunnel(sea: boolean) {
  const b = new Toys();
  b.box(ink, 0, -0.44, 0, 11, 0.5, 192);
  b.box(sea ? '#0c5367' : '#223850', 0, 5.5, 0, 14, 0.33, 192);
  for (const h of [-1, 1]) {
    b.box('#859bad', h * 0.86, -0.08, 0, 0.15, 0.17, 192);
    b.box(sea ? '#064363' : '#314156', h * 6.4, 2, 0, 0.3, 9, 192);
    b.box(sea ? mint : gold, h * 3.3, 0.33, 0, 0.05, 0.11, 192);
  }
  for (let i = -12; i < 12; i++) {
    const z = i * 8;
    b.box('#56708a', 0, 4.67, z, 7.15, 0.27, 0.32);
    b.box(white, 0, 4.48, z, 1.6, 0.08, 0.3);
    for (const h of [-1, 1]) {
      b.box(navy, h * 3.45, 2.1, z, 0.32, 5.2, 0.36);
      b.bar(sea ? mint : gold, [h * 3.31, 3.15, z], [h * 2.14, 4.48, z], 0.055);
      if (sea) {
        b.puff(teal, h * 5.44, 0.08, z, 1, 1.3, 0.98);
        b.puff('#ff9d70', h * 4.7, 2.35, z + 2, 0.22, 0.25, 0.66);
        b.puff('#ffda86', h * 4.7, 2.35, z + 2.62, 0.13, 0.34, 0.14);
        for (let j = 0; j < 4; j++) b.puff('#9aebff', h * 4.63, 1.42 + j * 0.67, z + 0.34 * j, 0.083);
      }
    }
  }
  return b.packed();
}
function Passenger({ side }: { side: number }) {
  const passenger = useFigure(side === 1 ? 4 : 6);
  useFrame((_, dt) => passenger.pose(dt, 0, side === 1, ''));
  return (
    <group
      position={[side === 1 ? 1.08 : -0.53, side === 1 ? 1.09 : 0.4, side === 1 ? -3.3 : 7.5]}
      rotation-y={side === 1 ? -Math.PI / 2 : 0}
    >
      <primitive object={passenger.root} />
    </group>
  );
}
function Vehicle({ s }: { s: Service }) {
  const train = isTrain(s),
    air = s.mode === 'Passenger flight';
  const geo = useMemo(
    () =>
      train ? carriages(s.mode === 'Night sleeper') : air ? airliner() : s.mode === 'Island ferry' ? ferry() : null,
    [s],
  );
  const track = useMemo(() => (train ? tunnel(s.mode === 'Reef express') : null), [s, train]);
  const group = useRef<T.Group>(null),
    rails = useRef<T.Group>(null);
  useFrame(() => {
    const r = regionalRide.current;
    if (!r) return;
    const p = r.point;
    group.current!.position.set(p.x, p.y, p.z);
    group.current!.rotation.y = p.yaw;
    if (rails.current) rails.current.position.z = p.distance % 8;
  });
  return (
    <group ref={group}>
      {(train || air || s.mode === 'Island ferry') && <Landings service={s} />}
      {geo ? (
        <Batch geo={geo} />
      ) : (
        <group rotation-y={Math.PI / 2}>
          <VehicleModel kind="bus" color={s.mode === 'Electric bus' ? teal : '#da633b'} plateText={s.code} />
        </group>
      )}
      {track && (
        <>
          <group ref={rails}>
            <Batch geo={track} />
          </group>
          <Passenger side={1} />
          <Passenger side={-1} />
        </>
      )}
    </group>
  );
}
export function RegionalWorld() {
  const [service, show] = useState<Service>();
  useFrame((_, dt) => {
    advanceRegional(dt);
    const s = regionalRide.current?.run.s;
    if (service !== s) show(s);
  }, -1.2);
  return service ? <Vehicle key={service.code} s={service} /> : null;
}
function landing(s: Service) {
  const b = new Toys();
  if (s.mode === 'Passenger flight') {
    b.box('#304658', 0, -0.44, 0, 30, 0.76, 134);
    for (const h of [-1, 1]) {
      for (let i = -63; i <= 63; i += 7) {
        b.box(gold, h * 12.4, 0.02, i, 0.24, 0.12, 0.36);
        b.box(white, h * 7, 0.01, i, 0.1, 0.03, 6.99);
        b.box(white, 0, 0.01, i, 0.21, 0.03, 2.83);
      }
      b.box(navy, h * 11, -24, 0, 2.2, 47.8, 65);
      b.box(teal, h * 14.95, -0.11, 0, 0.15, 0.14, 134);
    }
    b.box(white, 20, 2.54, 0, 11, 5, 38);
    b.box('#43677e', 14.45, 2.81, 0, 0.14, 2.91, 37.7);
    for (let i = -18; i <= 18; i += 3) b.box(white, 14.3, 2.65, i, 0.21, 4.6, 0.12);
    b.box(teal, 18, 5.54, 0, 16, 0.48, 41);
  } else {
    const water = s.mode === 'Island ferry';
    b.box(water ? '#976642' : '#8ea7ba', 3.87, 0.14, 0, 4, 0.46, 29);
    b.box(gold, 2.25, 0.39, 0, 0.15, 0.04, 29);
    for (let k = -12; k <= 12; k += 4) {
      b.box(ink, 5.49, 1.83, k, 0.19, 4.76, 0.22);
      b.box(mint, 3.85, 3.98, k, 3.34, 0.07, 0.13);
    }
    b.box(navy, 3.85, 4.14, 0, 4.21, 0.2, 28);
    b.box(teal, 3.85, 4, 13.9, 4.23, 0.13, 0.13);
  }
  return b.packed();
}
function Landings({ service: s }: { service: Service }) {
  const geometry = useMemo(() => landing(s), [s]);
  const group = useRef<T.Group>(null);
  useFrame(() => {
    const r = regionalRide.current;
    if (!r) return;
    const p = r.point;
    const start = p.distance < p.length / 2;
    group.current!.visible = Math.min(p.distance, p.length - p.distance) < 180;
    group.current!.position.set(0, r.path(start ? 0 : 1).y - p.y, start ? p.distance : p.distance - p.length);
  });
  return (
    <group ref={group}>
      <Batch geo={geometry} />
    </group>
  );
}
function terminal() {
  const b = new Toys();
  for (const h of [-1, 1]) b.box(ink, h * 2.35, 3.98, 1, 0.09, 1.95, 0.12);

  for (const side of [-1, 1]) {
    b.box(ink, side * 3.34, 0.61, 0, 1.82, 1.22, 1.58);
    b.box(teal, side * 3.34, 1.22, 0, 1.9, 0.11, 1.62);
    b.box(navy, side * 3.34, 1.63, 0.17, 1.23, 0.86, 0.22);
    b.box(mint, side * 3.34, 1.65, 0.3, 0.94, 0.48, 0.025);
    b.box(gold, side * 3.34, 1.31, 0.61, 0.54, 0.07, 0.28);
    b.box(ink, side * 4.21, 1.66, -0.66, 0.15, 3.32, 0.15);
    b.box(ink, side * 3.41, 3.17, 0, 2.42, 0.18, 2.35);
    b.box(mint, side * 3.41, 3.05, 1.12, 2.41, 0.065, 0.05);
  }
  return b.packed();
}
function StationName({id}:{id:string}){
  const map=useMemo(()=>canvasTexture(1024,240,g=>{
    g.fillStyle='#081e32';
    g.fillRect(0,0,1024,240);
    g.fillStyle='#6ff5d4';
    g.beginPath();
    g.arc(112,120,79,0,Math.PI*2);
    g.fill();
    g.textAlign='center';
    g.fillStyle='#081e32';
    g.font='900 115px system-ui';
    g.fillText('M',112,160);
    g.textAlign='left';
    g.fillStyle='#f4faff';
    g.font='750 93px system-ui';
    g.fillText(site(id).name,226,118,760);
    const lines=[...new Map(connections(id).map(t=>[t.name,t.color])).entries()];
    g.font='650 39px system-ui';
    lines.forEach(([name,color],i)=>{
      const x=229+i*760/lines.length;
      g.fillStyle=color;
      g.fillRect(x,155,13,43);
      g.fillStyle='#e2eff8';
      g.fillText(name,x+28,190,760/lines.length-38);
    });
  }),[id]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <mesh position={[0,4.37,1.16]} userData={{interact:{label:'Metro tickets',reach:8,onUse:()=>window.dispatchEvent(new Event('metro-open'))}}}>
    <planeGeometry args={[5.6,1.31]}/><meshBasicMaterial map={map} toneMapped={false}/>
  </mesh>
}
function Times({ id }: { id: string }) {
  const tex = useMemo(() => canvasTexture(768, 180, () => {}), []);
  useEffect(() => {
    const paint = () => {
      const now = townTime();
      const rows = regional(id)
        .map((s) => departure(s, now))
        .sort((a, b) => a.depart - b.depart)
        .slice(0, 2);
      const ctx = tex.image.getContext('2d')!;
      ctx.fillStyle = '#06182a';
      ctx.fillRect(0, 0, 768, 180);
      ctx.fillStyle = '#7af4db';
      ctx.font = '700 29px system-ui';
      ctx.fillText('REGIONAL    /    NEXT DEPARTURES', 22, 38);
      rows.forEach((r, i) => {
        const y = 95 + i * 62;
        ctx.fillStyle = r.delay ? '#ffb15c' : '#fff2d2';
        ctx.font = '700 40px system-ui';
        ctx.fillText(r.s.code + '   ' + site(r.s.to).name, 22, y, 410);
        ctx.fillText(r.relief ? 'Relief' : r.delay ? 'Late' : r.s.gate, 456, y, 156);
        ctx.fillText(seconds(r.depart, now) + 's', 652, y, 104);
      });
      tex.needsUpdate = true;
    };
    paint();
    const timer = setInterval(paint, 1000);
    return () => {
      clearInterval(timer);
      tex.dispose();
    };
  }, [tex, id]);
  return (
    <mesh rotation-y={Math.PI} position={[0, 4.37, -1.16]} userData={{ interact: { label: 'Departures', reach: 8, onUse: open } }}>
      <planeGeometry args={[5.6, 1.31]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
export function Counter({ id }: { id: string }) {
  const geo = useMemo(terminal, []);
  const services = regional(id);
  const label = services.some((s) => s.mode === 'Passenger flight')
    ? 'AIR • BUS'
    : services.some(isTrain)
      ? 'RAIL'
      : services.some((s) => s.mode === 'Island ferry')
        ? 'PIER'
        : 'BUS';
  return (
    <>
      <Batch geo={geo} />
      <StationName id={id} />
      <Times id={id} />
      <Board title={label} sub="Tickets" at={[-3.41, 2.55, 0.78]} w={1.98} use={open} />
      <Board
        title="CARD +"
        sub="Recharge"
        at={[3.41, 2.55, 0.78]}
        w={1.98}
        use={() => window.dispatchEvent(new CustomEvent('metro-open', { detail: 'Card' }))}
      />
    </>
  );
}
function workshops() {
  const b = new Toys();
  for (const x of [-4, 0, 4]) {
    b.box('#273e52', x, 0.03, 0, 3.75, 0.16, 35);
    for (const h of [-1, 1]) b.box('#b0cdd5', x + h * 0.75, 0.15, 0, 0.12, 0.15, 35);
    for (let i = -16; i <= 16; i += 2) b.box('#75655d', x, 0.12, i, 2.6, 0.09, 0.24);
    if (x !== 0) {
      b.box(ink, x, 1, -6, 3, 1.5, 11);
      b.box(teal, x, 2.91, -6, 3, 0.87, 11);
      for (const h of [-1, 1])
        for (let j = -11; j <= -1; j += 2) b.box(white, x + h * 1.38, 2, j, 0.15, 1.39, 0.19);
    }
  }
  for (const h of [-1, 1]) b.box(navy, h * 6.2, 3, -8, 0.34, 6, 14);
  b.box(navy, 0, 5.91, -8, 13, 0.23, 14);
  b.box(gold, 0, 5.78, -0.94, 13, 0.1, 0.09);
  b.box('#52647a', 0, 0.22, 8, 19, 0.09, 4);
  for (const x of [-2.35, 2.35]) b.box(gold, x, 1, 6, 0.25, 1.8, 0.28);
  return b.packed();
}
export function Yard() {
  const geo = useMemo(workshops, []);
  const barrier = useRef<T.Group>(null),
    engine = useRef<T.Group>(null);
  useFrame(() => {
    const t = townTime() / 1000;
    const z = 4 + 12 * Math.sin(t * 0.28);
    engine.current!.position.z = z;
    barrier.current!.rotation.x = -Math.min(1, Math.max(0, (Math.abs(z - 8) - 5) / 3)) * 1.5;
  });
  return (
    <group>
      <Batch geo={geo} />
      <Board title="DEPOT 01" sub="Service & maintenance" w={6} at={[0, 4.63, -0.68]} use={open} />
      <group ref={engine}>
        <mesh position-y={1.26}>
          <boxGeometry args={[2.5, 2.1, 4.2]} />
          <meshBasicMaterial color="#ed9a34" />
        </mesh>
        <mesh position-y={2.6}>
          <boxGeometry args={[2.26, 0.74, 2.38]} />
          <meshBasicMaterial color={navy} />
        </mesh>
      </group>
      <group ref={barrier} position={[0, 1.66, 6]}>
        {[-1, 1].map((h) => (
          <group key={h} position-x={h * 2.35}>
            {Array.from({ length: 8 }, (_, i) => (
              <mesh key={i} position-z={0.24 + i * 0.48}>
                <boxGeometry args={[0.11, 0.14, 0.48]} />
                <meshBasicMaterial color={i % 2 ? white : '#f5543b'} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}
