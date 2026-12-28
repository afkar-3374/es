import {day} from './city.mjs';
import {townTime} from './client';
import {roomTrim} from './Decor';
import { useMedia } from './Media';
import { Toys } from './Toys';
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { Lamp } from '../world/Lamps';
import { world } from '../world/state';
import { canvasTexture } from '../world/materials';
import { ground as groundAt } from './island';
import { VehicleModel, type VehicleKind } from '../world/vehicleModels';
import { seatInteract } from '../world/seats';
import { useNet } from '../net/net';
import { action, phone, plots, scene, useTown, type House, type Plot } from './client';
import { dist, move, outside, roomArrival, ROOM_Y, visit } from './travel';
const poolLap=world.poolLap;
type Vec = [number, number, number];
const wood = '#804528',
  deep = '#16494b',
  brass = '#f1ae48',
  ivory = '#ffefce';
function Block({
  at,
  size,
  c,
  tilt = 0,
  use,
  label,
  lit = false,
}: {
  at: Vec;
  size: Vec;
  c: string;
  tilt?: number;
  use?: () => void;
  label?: string;
  lit?: boolean;
}) {
  return (
    <mesh position={at} rotation-z={tilt} receiveShadow castShadow userData={use ? { interact: { label, onUse: use, reach: 7 } } : {}}>
      <boxGeometry args={size} />
      {lit ? <meshBasicMaterial color={c} /> : <meshStandardMaterial color={c} />}
    </mesh>
  );
}
function Sign({ at, title, w = 3, action: onUse }: { at: Vec; title: string; w?: number; action?: () => void }) {
  const texture = useMemo(
    () =>
      canvasTexture(768, 144, (g) => {
        g.fillStyle = deep;
        g.fillRect(0, 0, 768, 144);
        g.strokeStyle = brass;
        g.lineWidth = 6;
        g.strokeRect(8, 8, 752, 128);
        g.font = 'bold 56px system-ui';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = ivory;
        g.fillText(title, 384, 72, 720);
      }),
    [title],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={at} userData={onUse ? { interact: { onUse, label: title, reach: 7 } } : {}}>
      <planeGeometry args={[w, (w * 144) / 768]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}
function Crown({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <Block at={[0, 1, 0]} size={[0.28, 2, 0.28]} c={wood} />
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos(i * 2) * 0.55, 2.1 + i * 0.46, Math.sin(i * 2) * 0.55]}>
          <dodecahedronGeometry args={[1.15]} />
          <meshStandardMaterial color={['#227b52', '#4c9d51', '#93bb51'][i]} />
        </mesh>
      ))}
    </group>
  );
}
// Bake the details for each address into a single mesh.
function Architecture({ style, lift, trim }: { style: string; lift: number; trim: string }) {
  const geometry = useMemo(() => {
    const b = new Toys();
    const white = '#fff7e1', glass = '#56bfc5', leaf = '#25834a';
    if (lift) {
      const count = Math.ceil(lift / 0.27);
      for (let i = 0; i < count; i++) {
        const h = lift * (count - i) / count;
        b.box(wood, 0, h / 2, 4.3 + i * 0.37, 2.1, h, 0.38);
      }
    }
    if (!['Apartment', 'Mansion', 'Modern villa'].includes(style)) {
      // Close the gable ends beneath the sloped tiles.
      for (let n = 0; n < 16; n++)
        b.box(ivory, 0, lift + 3.38 + n * 0.1, 0, 8 - 0.5 * n, 0.105, 6);
    }
    if (style === 'Kerala courtyard') {
      b.box(wood, 0, 3.46, 3.21, 8.8, 0.27, 2.6);
      for (let n = -18; n <= 18; n++)
        b.bar(n % 2 ? trim : '#db6940', [n * 0.245, 4, 2.9], [n * 0.245, 3.48, 4.76], 0.145);
      for (const x of [-3.7, -1.22, 1.22, 3.7]) {
        b.drum(wood, x, 1.83, 4.16, 0.14, 3.1);
        b.drum(brass, x, 2.98, 4.16, 0.23, 0.17);
      }
    } else if (style === 'Modern villa') {
      b.box(white, 0, 3.46, 4.55, 9, 0.25, 1.9);
      b.box(glass, 0, 4.04, 5.38, 8.65, 0.92, 0.08);
      b.box(white, 0, 4.56, 5.38, 8.7, 0.08, 0.12);
      for (let i = 0; i < 7; i++) b.box(wood, -3.95 + i * 0.27, 5.19, 4.3, 0.13, 3.2, 0.52);
      b.box(white, -1.35, 6.98, 2.9, 7, 0.23, 4.8);
    } else if (style === 'Beach house') {
      for (let i = -6; i <= 6; i++) b.box(i % 2 ? white : glass, i * 0.67, 4.1, 4.2, 0.67, 0.15, 2.25, 0, 0.21);
      for (const x of [-3, 3]) {
        b.box(white, x, 1.64, 4.1, 3.52, 0.15, 0.16);
        for (let j = -3; j <= 3; j++) b.box(white, x + j * 0.48, 1.34, 4.1, 0.1, 0.66, 0.1);
      }
    } else if (style === 'Farmhouse') {
      b.drum('#cf5a42', -6, 2.28, -2, 1.55, 4.56);
      b.drum('#445066', -6, 5.14, -2, 1.8, 1.17, 0.08);
      for (let i = 1; i < 5; i++) b.drum(white, -6, i, -2, 1.6, 0.15);
      for (const x of [-5, -6, -7]) for (let i = 0; i < 6; i++) {
        b.puff(leaf, x, 0.55, 2 + i * 0.8, 0.4);
        b.puff('#ff9333', x, 0.8, 2 + i * 0.8, 0.23);
      }
    } else if (style === 'Apartment') {
      for (let i = 1; i <= 3; i++) {
        for (const x of [-2.5, 2.5]) {
          b.box(i % 2 ? '#f87a50' : glass, x, i * 3.25 + 0.8, 4.3, 3.45, 1.1, 0.22);
          b.box(white, x, i * 3.25 + 1.38, 4.3, 3.54, 0.1, 0.31);
        }
      }
      b.box(trim, -2, 14.1, -1, 3.1, 1.45, 3);
    } else if (style === 'Treehouse') {
      for (const x of [-4, 4]) {
        b.drum(wood, x, 4.2, 0, 0.62, 8.4, 0.72);
        for (let j = -1; j <= 1; j++)
          b.puff(j ? leaf : '#6cb738', x + j, 8.7 - Math.abs(j), j * 1.7, 2.65, 2.06, 2.38);
      }
    } else if (style === 'Cottage') {
      b.box('#a55738', 2.63, 4.5, -0.5, 1, 3.2, 1);
      b.box(white, 2.63, 6.1, -0.5, 1.25, 0.22, 1.25);
      for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
        const x = side * (1.47 + i * 0.31);
        b.puff(leaf, x, 1, 3.58, 0.24);
        b.puff(i % 2 ? '#ff5276' : brass, x, 1.22, 3.58, 0.16);
      }
    } else if (style === 'Mansion') {
      for (const x of [-4, -1.36, 1.36, 4]) {
        b.drum(white, x, 3.45, 4.91, 0.31, 6.6);
        for (const y of [0.42, 6.38]) b.drum(brass, x, y, 4.91, 0.49, 0.26);
      }
      for (let n = 0; n < 16; n++)
        b.box(white, 0, 7 + n * 0.1, 4.6, 9.2 - n * 0.58, 0.105, 2);
      b.box(white, 0, 6.78, 4.6, 10, 0.49, 2.4);
      for (const side of [-1, 1]) b.box(trim, side * 2.35, 7.8, 4.6, 5.15, 0.35, 2.5, 0, 0, -side * 0.34);
    }
    return b.bake();
  }, [style, lift, trim]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshLambertMaterial vertexColors /></mesh>;
}
function Cottage({ lot, h }: { lot: Plot; h?: House }) {
  const { roster } = useNet();
  const [y, set] = useState(() => groundAt(lot.x, lot.z));
  useEffect(() => {
    const t = setInterval(() => set(groundAt(lot.x, lot.z)), 800);
    return () => clearInterval(t);
  }, [lot]);
  const style = h?.style || scene.previewStyle,
    flat = ['Modern villa', 'Apartment', 'Mansion'].includes(style);
  const levels = style === 'Apartment' ? 4 : style === 'Mansion' || style === 'Modern villa' ? 2 : 1;
  const lift = style === 'Treehouse' ? 2.4 : style === 'Beach house' ? 0.75 : 0;
  const trim = style === 'Beach house' ? '#4592a0' : flat ? deep : style === 'Cottage' ? '#4d6192' : style === 'Treehouse' ? '#397546' : '#a43f2d';
  const entrance = () => (h?.entry ? visit(lot.id) : phone(h ? 'Homes' : 'Map', lot.id));
  return (
    <group position={[lot.x, y, lot.z]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0, 1.7 * levels + lift / 2, 0]} args={[4, 1.7 * levels + lift / 2, 3.05]} />
      </RigidBody>
      <Architecture style={style} lift={lift} trim={trim} />
      <Block at={[0, -0.33, 0]} size={[9, 0.94, 7]} c="#b09675" />
      {lift > 0 &&
        [-3, 3].flatMap((x) => [-2, 2].map((z) => <Block key={x + ',' + z} at={[x, lift / 2, z]} size={[0.34, lift, 0.34]} c={wood} />))}
      {Array.from({ length: levels }, (_, i) => (
        <group key={i} position={[0, lift + 3.25 * i, 0]}>
          <Block at={[0, 1.72, 0]} size={[8, 3.25, 6]} c={h?.wall || ivory} use={entrance} label={h?.entry ? 'Enter home' : 'View address'} />
          <Block at={[0, 0.17, 0.45]} size={[8.7, 0.28, 7.3]} c={wood} />
          {[-3.7, 3.7].map((x) => (
            <group key={x} position={[x, 0, 3.77]}>
              <Block at={[0, 1.8, 0]} size={[0.21, 3.3, 0.22]} c={flat ? ivory : wood} />
              <Block at={[-x * 0.37, 1.74, -0.74]} size={[2.04, 1.45, 0.07]} c={deep} />
              {[-0.49, 0.49].map((o) => (
                <Block key={o} at={[-x * 0.37 + o, 1.74, -0.68]} size={[0.87, 1.28, 0.04]} lit={h?.light} c={h?.light ? '#ffc570' : '#447d89'} />
              ))}
              <Block at={[-x * 0.37, 0.93, -0.57]} size={[2.25, 0.14, 0.4]} c={trim} />
            </group>
          ))}
          {i===0?<><Block at={[0, 1.4, 3.08]} size={[1.42, 2.46, 0.15]} c={wood} use={entrance} label="Front door" />
          <Block at={[0.47, 1.45, 3.19]} size={[0.09, 0.21, 0.09]} c={brass} use={entrance} label="Front door" /></>:<Block at={[0,1.72,3.05]} size={[1.6,1.5,.1]} c="#4484a6"/>}
          {i > 0 && <Block at={[0, 1, 4]} size={[8.4, 0.14, 0.15]} c={trim} />}
        </group>
      ))}
      {flat ? (
        <Block at={[0, lift + levels * 3.25 + 0.23, 0.5]} size={[9, 0.36, 7.6]} c={trim} />
      ) : (
        [-1, 1].map((i) => <Block key={i} at={[2.29 * i, lift + 4.18, 0.3]} size={[5, 0.25, 8.2]} tilt={-i * 0.37} c={trim} />)
      )}
      {style === 'Farmhouse' && [-5, -6, -7].map((x) => <Block key={x} at={[x, 0.14, 4]} size={[0.78, 0.3, 5]} c="#8dad40" />)}
      {style === 'Mansion' && <Block at={[-6, 0.12, 3]} size={[3.2, 0.15, 6]} c="#4ec7d2" />}
      {style === 'Treehouse' && <Crown x={-3} y={3.9} z={-2} />}
      <Sign at={[0, lift + 2.97, 3.28]} title={(h?.founder ? '★ ' : '') + (h?.title || style)} w={3.2} action={entrance} />
      {lift>0 && Array.from({length:Math.ceil(lift/.2)},(_,i)=>{
        const h=lift*(i+1)/Math.ceil(lift/.2);
        return <Block key={'step'+i} at={[0,h/2,4.2+.32*(Math.ceil(lift/.2)-i-1)]} size={[1.95,h,.33]} c={wood} label="Front door" use={entrance}/>;
      })}
      <Block at={[0, 0.035, 6.25]} size={[2.6, 0.1, 5]} c="#dac397" />
      <Block at={[1.65, 0.85, 5.2]} size={[0.14, 1.7, 0.14]} c={wood} />
      <Sign
        at={[1.65, 1.5, 5.3]}
        w={1.7}
        title={'⌂ ' + lot.number + ' · ' + (h ? 'Ring' : 'Choose')}
        action={() => (h && !h.key ? action('ring', { plot: lot.id }, 'Doorbell sent') : phone('Map', lot.id))}
      />
      <Crown x={-5.5} y={0} z={-2} />
      {h?.entry&&h.extras?.includes('roof')&&<Sign at={[3,1.35,4.35]} title="Roof garden" action={()=>{if(!world.riding&&!world.seat)move(lot.x,y+lift+levels*3.25+2.08,lot.z+1)}}/>}
      {h?.extras?.includes('roof')&&<group position={[0,lift+levels*3.25+1.8,0]}>
        <Block at={[0,0,0]} size={[7,.25,4.7]} c={wood}/>
        <RigidBody type="fixed" colliders={false}><CuboidCollider args={[3.5,.125,2.35]}/></RigidBody>
        <Sign at={[0,1.2,2.1]} title="Return to garden" action={()=>move(lot.x,y+.1,lot.z+6)}/>
        {[-2,0,2].map(x=><group key={x} position={[x,0,-.65]}><Block at={[0,.23,0]} size={[1.68,.44,1.58]} c="#9c4e36"/><Crown x={0} y={.34} z={0}/></group>)}
      </group>}
      {h?.extras?.includes('pool')&&<group position={[.35,0,-5.62]}>
        <Block at={[0,.25,0]} size={[6,.5,3.9]} c="#ffedd2"/>
        <Block at={[0,.52,0]} size={[5.55,.1,3.55]} c="#21bccc" label="Swim a lap" use={()=>{if(h.entry&&!world.riding&&!world.seat){phone('');poolLap.start=performance.now();poolLap.x=lot.x+.35;poolLap.z=lot.z-5.62;poolLap.y=y}}}/>
      </group>}
      {h?.garden && (
        <group position={[-3, 0, 6]}>
          <Block at={[0, 0.16, 0]} size={[2.6, 0.32, 2]} c={wood} />
          <Crown x={0} y={0.1} z={0} />
          <Sign at={[0, 1.2, 1]} w={1.6} title={h.garden.crop} action={() => phone('Homes', lot.id)} />
        </group>
      )}
      {h && h.level > 1 && <Block at={[0, 3.38, 4.86]} size={[8.3, 0.18, 2.4]} c={trim} />}
      {h && h.level > 2 && <Crown x={6} y={0} z={-3} />}
      {h && h.level > 3 && <Lamp position={[0, 3, 5]} color="#ffb53a" intensity={10} />}
      {h && h.parked !== 'bus' && !roster.some((p) => p.id === h.owner && p.vehicle) && (
        <group position={[5.9, 0.15, 4]} rotation-y={Math.PI / 2}>
          <VehicleModel kind={h.parked as VehicleKind} color={h.vehicle.paint} plateText={h.vehicle.plate} />
        </group>
      )}
    </group>
  );
}
function Art({ id }: { id: string }) {
  const [texture, set] = useState<THREE.Texture>();
  const url = useMedia(id);
  useEffect(() => {
    if (!url) return;
    let mounted = true;
    const t = new THREE.TextureLoader().load(url, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      if (mounted) set(map);
    });
    return () => {
      mounted = false;
      t.dispose();
    };
  }, [url]);
  return texture ? (
    <mesh position={[0, 2.2, -5.88]}>
      <planeGeometry args={[2.8, 1.68]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  ) : null;
}
function HouseRoom({ h }: { h: House }) {
  const decor=useMemo(()=>roomTrim(h.style==='Apartment'),[h.style]);
  const fan = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (h.fan && fan.current) fan.current.rotation.y += dt * 6;
  });
  const fabric = h.fabric || deep,
    flip = h.layout === 1 || h.additions?.includes("Terrace") ? -1 : 1,
    plot = h.plot;
  const terrace=h.additions?.includes('Terrace'),paid=h.paid===day(townTime())
  const toggle = (which: string) => () => action('switch', { plot, which });
  return (
    <group position={[0, ROOM_Y, 0]}>
      {h.extras?.includes('tv')&&<Block at={[2.5,1.64,-5.65]} size={[3.1,1.8,.16]} c="#16436f" label="Watch cinema" use={()=>phone('Play',undefined,'Cinema')}/>}
      {h.extras?.includes('kitchen')&&<Block at={[-6.36,1.04,2.1]} size={[.65,1.64,.75]} c="#ec8233" label="Make juice · 1 mango" use={()=>action('make',{item:'Juice'},'Juice ready')}/>}
      <mesh name="Home joinery" geometry={decor} raycast={()=>{}}><meshLambertMaterial vertexColors/></mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider position={[0, -0.15, 0]} args={[7, 0.15, 6]} />
        {[-1, 1].map((i) => (
          <group key={i}>
            <CuboidCollider position={[i * 7, 2, 0]} args={[0.1, 2, 6]} />
            <CuboidCollider position={[0, 2, i * 6]} args={[7, 2, 0.1]} />
          </group>
        ))}
        <CuboidCollider position={[-2.95, 1.5, -4]} args={[0.1, 1.5, 1.9]} />
      </RigidBody>
      <Block at={[0, -0.12, 0]} size={[14, 0.24, 12]} c={h.floor || wood} />
      {terrace?<group name="Home terrace">
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider position={[-.9,4,0]} args={[6.1,.075,6]}/>
          <CuboidCollider position={[6.1,4,-4.88]} args={[.9,.075,1.12]}/>
          <CuboidCollider position={[6.1,4,5.12]} args={[.9,.075,.88]}/>
          {[-1,1].map(side=><group key={side}><CuboidCollider args={[7,.69,.11]} position={[0,4.69,side*6]}/><CuboidCollider args={[.11,.69,6]} position={[side*7,4.69,0]}/></group>)}
          {Array.from({length:16},(_,i)=><CuboidCollider key={i} args={[.87,.126,.25]} position={[6.1,.129+i*.254,4-i*.5]}/>)}
        </RigidBody>
        <Block at={[-.9,4,0]} size={[12.2,.15,12]} c={ivory}/>
        <Block at={[6.1,4,-4.88]} size={[1.8,.15,2.24]} c={ivory}/>
        <Block at={[6.1,4,5.12]} size={[1.8,.15,1.76]} c={ivory}/>
        {Array.from({length:16},(_,i)=><Block key={i} at={[6.1,.129+i*.254,4-i*.5]} size={[1.74,.25,.5]} c={i%2?wood:brass}/>)}
        {[-1,1].map(side=><group key={side}>
          <Block at={[side*7,4.65,0]} size={[.16,1.2,12]} c={h.wall}/>
          <Block at={[0,4.65,side*6]} size={[14,1.2,.16]} c={h.wall}/>
          <Crown x={-4} y={4.08} z={side*3}/>
          <Block at={[0,5.26,side*6]} size={[13.9,.07,.18]} c={paid?'#5effde':wood} lit={paid}/>
        </group>)}
        <Sign at={[-2,5.45,-3]} title="Lift to lounge" action={()=>move(-2,ROOM_Y+.16,3.6)}/>
        <Sign at={[-2,2,-3]} title="Lift to terrace" action={()=>move(-2,ROOM_Y+4.23,1.5)}/>
        <Block at={[0,4.28,0]} size={[2.6,.4,2.6]} c={deep}/>
        {paid&&<Block at={[0,4.94,0]} size={[.27,1.19,.27]} c="#60d3ff" lit/>}
      </group>:<Block at={[0,4,0]} size={[14,.15,12]} c={ivory}/>}
      {h.additions?.includes('Solar panels')&&<Block at={[-.5,4.2,-4.38]} size={[3,.15,1.6]} c="#164a8b"/>}
      {h.additions?.includes('Sofa')&&<><Block at={[-3.55,.34,4.94]} size={[3.1,.68,1]} c={fabric}/><Block at={[-3.55,.87,5.45]} size={[3.1,.96,.24]} c={fabric}/></>}
      {h.additions?.includes('Aquarium')&&<><Block at={[.42,1.3,-5.54]} size={[2.1,1.24,.55]} c="#2db7d5" lit/><Block at={[.27,1.22,-5.24]} size={[.45,.22,.14]} c={brass}/></>}
      {h.additions?.includes('Alarm')&&<Block at={[1.6,1.46,5.83]} size={[.2,.22,.14]} c={h.secure?'#ff6651':'#53ebca'} lit/>}
      {[-1, 1].map((i) => (
        <group key={i}>
          <Block at={[i * 7, 2, 0]} size={[0.16, 4, 12]} c={h.wall} />
          <Block at={[0, 2, i * 6]} size={[14, 4, 0.16]} c={h.wall} />
          <Lamp position={[i * 3, 3.2, 0]} color={ivory} intensity={h.light ? 23 : 2} distance={12} />
          <Block at={[i * 3, 3.8, 0]} size={[1.5, 0.16, 0.42]} c={h.light ? '#ffedbc' : wood} lit={h.light} />
        </group>
      ))}
      <Block at={[-2.95, 1.65, -4]} size={[0.15, 3.3, 3.8]} c={h.wall} />
      <Block at={[-4.9, 0.34, -3.8]} size={[2.65, 0.68, 3.6]} c={wood} />
      <Block at={[-4.9, 0.76, -3.8]} size={[2.72, 0.24, 3.5]} c={fabric} />
      <Block at={[-4.9, 0.95, -5]} size={[2, 0.21, 0.64]} c={ivory} />
      <Block at={[5, 0.6, -5.25]} size={[3.8, 1.2, 1.26]} c={deep} />
      <Block at={[5, 1.24, -5.25]} size={[4, 0.13, 1.4]} c={ivory} />
      <Block at={[4.1, 1.55, -5.24]} size={[0.6, 0.5, 0.6]} c={brass} use={() => phone('Market')} label="Kitchen · prepare food" />
      <Block at={[0, 0.04, 0]} size={[4.4, 0.06, 3.1]} c={fabric} />
      <Block at={[0, 0.43, -0.12]} size={[2.25, 0.76, 0.93]} c={wood} />
      <Block at={[0, 0.84, -0.12]} size={[2.45, 0.12, 1.1]} c={ivory} />
      <group position={[h.layout === 2 ? 1.4 : 0, 0, 0]}>
        <Block at={[0, 0.8, 2.45]} size={[3.5, 1.55, 0.28]} c={fabric} />
        {[-1, 0, 1].map((x) => (
          <mesh
            key={x}
            position={[x, 0.35, 1.94]}
            userData={{
              interact: seatInteract(
                'Sit together',
                new THREE.Vector3(x + (h.layout === 2 ? 1.4 : 0), ROOM_Y + 0.65, 1.9),
                0,
                new THREE.Vector3(0, ROOM_Y + 0.1, 3.45),
              ),
            }}
          >
            <boxGeometry args={[0.98, 0.7, 0.94]} />
            <meshStandardMaterial color={fabric} />
          </mesh>
        ))}
      </group>
      <Block at={[flip * 5, 0.57, 2.2]} size={[2.85, 0.95, 1.05]} c={wood} />
      <Block at={[flip * 5, 1.71, 2.13]} size={[2.17, 1.32, 0.18]} c={deep} use={() => phone('Play')} label="Play games" />
      <Sign at={[flip * 5, 1.7, 2.23]} w={1.86} title="▶ PLAY" action={() => phone('Play')} />
      {(['Reading','Window','Hall'] as const).map((slot,i)=>{
        const piece=h.corners?.[slot];
        if(!piece||piece==='Empty')return null;
        return <group key={slot} position={[[-5.94,5.94,-5.94][i],0,[-.7,-1,4.4][i]]}>
          {piece==='Bookcase'?<>
            <Block at={[0,1,0]} size={[1.25,2,.48]} c={wood}/>
            {[.42,1,1.58].map(y=><group key={y} position-y={y}>
              {[fabric,brass,ivory,deep,'#d64f56'].map((c,j)=><Block key={j} at={[(j-2)*.215,0,.27]} size={[.17,.43,.13]} c={c}/>)}
            </group>)}
          </>:piece==='Planter'?<>
            <Block at={[0,.32,0]} size={[.6,.64,.6]} c="#ba6244"/>
            <Crown x={0} y={.46} z={0}/>
          </>:piece==='Floor lamp'?<>
            <Block at={[0,.8,0]} size={[.09,1.6,.09]} c={brass}/>
            <Block at={[0,1.63,0]} size={[.65,.46,.65]} c={h.light?'#ffdf8a':ivory} lit={h.light}/>
            <Lamp position={[0,1.5,0]} color="#ffe198" intensity={h.light?6:0} distance={4}/>
          </>:<>
            <Block at={[0,.35,0]} size={[.55,.7,.55]} c={wood}/>
            <Block at={[0,.75,0]} size={[1.1,.1,.95]} c={fabric}/>
          </>}
        </group>
      })}
      {h.photo ? <Art id={h.photo} /> : <Sign at={[0, 2.25, -5.88]} title={h.title} w={4} />}
      <group ref={fan} position={[0, 3.54, 0]}>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation-y={(i * 2 * Math.PI) / 3}>
            <Block at={[0.62, 0, 0]} size={[1.2, 0.08, 0.26]} c={wood} />
          </group>
        ))}
      </group>
      {h.key &&
        ['light', 'fan', 'door'].map((k, i) => (
          <Block key={k} at={[2.45 + i * 0.34, 1.54, -5.82]} size={[0.24, 0.4, 0.14]} c={brass} label={'Switch ' + k} use={toggle(k)} />
        ))}
      <mesh visible={false} position={[0,1.45,5.65]} userData={{interact:{label:'Leave home',onUse:()=>outside(plot),reach:5}}}><boxGeometry args={[1.9,2.9,.18]}/></mesh>
      <Block at={[h.door ? 1.75 : 0, 1.4, 5.81]} size={[1.7, 2.8, 0.2]} c={wood} label="Leave home" use={() => outside(plot)} />
      <Sign at={[0, 1.4, -5.84]} title="Outside • പുറത്തേക്ക്" w={2.5} action={() => outside(plot)} />
    </group>
  );
}
export function Neighbourhood() {
  const s = useTown();
  const [state, set] = useState({ room: 0, preview: 0, style: '', near: '' });
  const tick = useRef(-1);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - tick.current < 0.3) return;
    tick.current = clock.elapsedTime;
    const near = s.homes
      .filter((h) => dist(plots[h.plot - 1]) < 105)
      .map((h) => h.plot)
      .join(',');
    if (state.room !== scene.room || scene.preview !== state.preview || state.near !== near || scene.previewStyle !== state.style)
      set({ room: scene.room, preview: scene.preview, style: scene.previewStyle, near });
    if (scene.room && world.player.y < ROOM_Y - 2 && !world.dismountAt) {
      const spot = roomArrival(scene.room);
      move(spot.x, ROOM_Y + 0.5, spot.z, spot.yaw);
    }
  });
  const room = s.homes.find((h) => h.plot === state.room && h.entry);
  if (room) return <HouseRoom h={room} />;
  return (
    <>
      {state.near
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <Cottage key={id} lot={plots[+id - 1]} h={s.homes.find((h) => h.plot === +id)} />
        ))}
      {state.preview && !s.homes.some((h) => h.plot === state.preview) && <Cottage lot={plots[state.preview - 1]} />}
      <group position={[11, 0, 11]}>
        <Block at={[0, 1, 0]} size={[0.13, 2, 0.13]} c={wood} />
        <Sign at={[0, 1.95, 0.12]} title="SPARKZZ ZITY" action={() => phone()} />
        <Sign at={[0, 1.28, 0.12]} title="Events & homes" w={2.4} action={() => phone('Events')} />
      </group>
    </>
  );
}
