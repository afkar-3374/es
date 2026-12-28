import {Mount} from '../town/AnimalCare'
import {regionalRide} from '../town/regional';
import {tracks,berth} from '../town/railSpace';
import {carPose,carFor,dwell,run} from '../town/rail.mjs';
import {townTime} from '../town/client';
import { crossingLift } from '../town/RoadNetwork';
import { cushion,enclosed,cabinSeat } from './seating';
import {colour,personalSpace} from '../town/client'
import * as THREE from 'three';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import {useFigure} from '../town/Figure'
import { SPECS, VehicleModel, type VehicleKind } from './vehicleModels';
import { me, peers, useNet, type Peer } from '../net/net';
import { world } from './state';
import { voice } from '../net/voice';

/*
 * Everyone else in town: their person (walking, sitting or riding), a name tag with
 * what they last said, and their vehicle. Positions arrive a few times a second and
 * are smoothed here so people glide rather than jump.
 */

const BUBBLE_FOR = 7000; // ms
const SHOW_LABEL = 45; // metres
const SHOW_PERSON = 90;

/** What's drawn for one visitor, eased towards the last thing they told us. */
interface Shown {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  vyaw: number;
  init: boolean;
  vinit: boolean;
}

const shown = new Map<string, Shown>();

// The passenger and their camera follow the same interpolated vehicle the renderer uses.
export function passengerVehicle(id:string) {
  const v=peers.get(id)?.vehicle, s=shown.get(id);
  if(!v?.ridden || !s?.vinit) return v;
  return {...v,x:s.vx,y:s.vy,z:s.vz,yaw:s.vyaw};
}

const ease = (from: number, to: number, k: number) => from + (to - from) * k;
function easeAngle(from: number, to: number, k: number) {
  let d = to - from;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return from + d * k;
}

/** Shared per-frame smoothing (runs once, before the people and vehicles read it). */
function Smoother() {
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 9);
    for (const p of peers.values()) {
      let s = shown.get(p.id);
      if (!s) {
        s = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, vx: 0, vy: 0, vz: 0, vyaw: 0, init: true, vinit: false };
        shown.set(p.id, s);
      }
      // a big jump (they called a vehicle, or respawned): snap instead of sliding across town
      if (Math.hypot(p.x - s.x, p.z - s.z) > 25) Object.assign(s, { x: p.x, y: p.y, z: p.z });
      s.x = ease(s.x, p.x, k);
      s.y = ease(s.y, p.y, k);
      s.z = ease(s.z, p.z, k);
      s.yaw = easeAngle(s.yaw, p.yaw, k);
      const v = p.vehicle;
      if (v) {
        if (!s.vinit || Math.hypot(v.x - s.vx, v.z - s.vz) > 25) Object.assign(s, { vx: v.x, vy: v.y, vz: v.z, vyaw: v.yaw, vinit: true });
        s.vx = ease(s.vx, v.x, k);
        s.vy = ease(s.vy, v.y, k);
        s.vz = ease(s.vz, v.z, k);
        s.vyaw = easeAngle(s.vyaw, v.yaw, k);
      } else s.vinit = false;
    }
    for (const id of shown.keys()) if (!peers.has(id)) shown.delete(id);
  }, -1);
  return null;
}

/** If a person's model can't load, show `fallback` instead of breaking the town. */
class PersonGuard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('[people] a look failed to load; showing the default', e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Peers() {
  const { roster } = useNet();
  return (
    <group>
      <Smoother />
      {roster.map((p) => (
        <group key={p.id}>
          {/* each person loads on their own (the town doesn't wait), and a look that fails shows the first one */}
          <Suspense fallback={null}>
            <PersonGuard fallback={<PeerPerson id={p.id} look={0} name={p.name} />}>
              <PeerPerson id={p.id} look={p.look} name={p.name} />
            </PersonGuard>
          </Suspense>
          {p.vehicle && <PeerVehicle key={`${p.vehicle.kind}${p.vehicle.color}`} id={p.id} kind={p.vehicle.kind} color={p.vehicle.color} />}
        </group>
      ))}
    </group>
  );
}



function PeerPerson({ id, look, name }: { id: string; look: number; name: string }) {
  const figure=useFigure(look)
  const model=figure.root
  const group = useRef<THREE.Group>(null);
  const label = useRef<THREE.Group>(null);
  const tag = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);

  const said = useRef('');
  const nameTag = useRef<HTMLDivElement>(null);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p: Peer | undefined = peers.get(id);
    const s = shown.get(id);
    const g = group.current;
    if (!p || !s || !g) return;
    const riding = p.mode === 2 && p.vehicle && s.vinit;
    let headY: number;
    g.scale.setScalar(p.mode===1?p.seatedScale:1);
    g.rotation.set(0,0,0,'YXZ');
    const seat=world.seat;
    const localDriver=p.driver===me.id;
    const driver=localDriver?world.vehicle:peers.get(p.driver)?.vehicle;
    const carrier=localDriver?undefined:shown.get(p.driver);
    const passenger=p.mode===1&&driver?.ridden;
    const sameRide=p.mode===1&&p.ticket&&seat?.attraction&&seat.car&&seat.attraction.start===p.departure&&seat.attraction.service===p.service;
    const rail=p.mode===1&&p.ticket&&tracks.find(t=>t.id===p.service);
    const clock=townTime();
    const walking=p.walkAlong!==undefined;
    const region=regionalRide.current;
    const together=region && (region.run.s.mode==="Night sleeper"||region.run.s.mode==="Reef express") && p.service===region.run.s.code && p.departure===region.run.depart;
    if(rail && clock>=p.departure-dwell && clock<p.departure+run){
      const reverse=p.railFrom===rail.b;
      const {along,across}=walking?{along:Math.max(-5,Math.min(5,p.walkAlong!))*(reverse?-1:1),across:0}:berth(p.ticket,reverse);
      const {u,v,turn}=carPose(rail,clock,carFor(rail,p.railFrom||rail.a,p.departure),along,across);
      g.position.set(rail.x+u*rail.c+v*rail.s,rail.y+(walking?.29:.65),rail.z-u*rail.s+v*rail.c);
      g.rotation.y=walking?p.yaw+Math.PI:rail.yaw+turn+(p.ticket===5?(reverse?-1:1)*Math.PI/2:across>0?Math.PI:0);
      headY=g.position.y+1.25;
    }else if(together && region){
      const point=region.point;
      const u=p.walkAlong??5.53,v=walking?0:-.96;
      g.position.set(point.x-u*Math.sin(point.yaw)+v*Math.cos(point.yaw),point.y+(walking?.38:.96),point.z-u*Math.cos(point.yaw)-v*Math.sin(point.yaw));
      g.rotation.y=p.yaw+Math.PI;headY=g.position.y+1.48;
    }else if(sameRide && seat?.car && seat.attraction) {
      const [x,y,z,scale]=cabinSeat(p.ticket,seat.attraction.service==='Speedboat');
      seat.car.localToWorld(g.position.set(x,y,z));
      g.quaternion.copy(seat.car.quaternion);
      g.rotateY(Math.PI);
      g.scale.setScalar(scale);
      headY=g.position.y+1.25;
    } else if(passenger && driver){
      const [x,y,z,scale]=cushion(driver.kind,true);
      const a=carrier?.vyaw??driver.yaw;
      g.position.set((carrier?.vx??driver.x)+x*Math.cos(a)+z*Math.sin(a),(carrier?.vy??driver.y)+y,
        (carrier?.vz??driver.z)-x*Math.sin(a)+z*Math.cos(a));
      g.rotation.y=a+Math.PI/2;
      g.scale.setScalar(scale);
      headY=g.position.y+1.25;
    } else if (riding) {
      const kind = p.vehicle!.kind;
      const [ox,oy,oz,scale]=cushion(kind);
      g.scale.setScalar(scale);
      g.position.set(s.vx+Math.cos(s.vyaw)*ox+Math.sin(s.vyaw)*oz,s.vy+oy,s.vz-Math.sin(s.vyaw)*ox+Math.cos(s.vyaw)*oz);
      g.rotation.y = s.vyaw + Math.PI / 2;
      headY = g.position.y + 1.4*scale;
    } else {
      g.position.set(s.x, s.y, s.z);
      if (!p.mode) g.position.y += crossingLift(s.x, s.z);
      g.rotation.y = s.yaw + Math.PI;
      if(p.mode===1) g.rotation.z=-p.roll;
      headY = s.y + (p.mode === 1 ? 1.4 : 1.85);
    }
    model.visible = !(riding && enclosed(p.vehicle!.kind)) && !(passenger&&driver&&enclosed(driver.kind)) &&
      !(sameRide&&seat?.attraction?.service==='Helicopter tour');

    const dist = Math.hypot(g.position.x - world.player.x, g.position.z - world.player.z);
    const overlapping = world.indoors && dist < 0.75;
    g.visible = dist < SHOW_PERSON && !overlapping && !personalSpace(id, dist);
 if(!p.mode&&p.gesture==='Dance'){g.rotation.y+=Math.sin(performance.now()*.008)*.6;g.position.y+=Math.abs(Math.sin(performance.now()*.008))*.21}
 if(nameTag.current){nameTag.current.style.background=colour(id);nameTag.current.textContent=p.gesture?name+' · '+p.gesture:name}

    if(g.visible)figure.pose(dt,performance.now()-p.heard<400?p.speed:0,!!riding||(p.mode===1&&!walking),p.mode===3?'Swim':p.gesture,riding?p.vehicle!.kind:'')
    // name tag and speech bubble
    if (label.current) {
      label.current.position.set(g.position.x, headY + 0.35, g.position.z);

    }
    const b = p.bubble && performance.now() - p.bubble.at < BUBBLE_FOR ? p.bubble.text : '';
    if (bubble.current && b !== said.current) {
      said.current = b;
      bubble.current.textContent = b;
      bubble.current.style.display = b ? '' : 'none';
    }
    // everyone in the call can be heard anywhere, so their name shows while they speak
    const speaking = voice.level(id) > 0.04;
    if (tag.current) tag.current.style.opacity = !overlapping && (dist < SHOW_LABEL || speaking) ? '1' : '0';
    if (label.current) label.current.visible = !overlapping && (dist < SHOW_LABEL || speaking);
    if (nameTag.current) nameTag.current.classList.toggle('speaking', speaking);
  });

  return (
    <>
      <group ref={group} name={"Player "+id}>
        <primitive object={model} />
        <mesh position-y={.86} userData={{interact:{label:'Spar with '+name,reach:2.15,onUse:()=>{
          if(group.current?.visible && !peers.get(id)?.mode)
            window.dispatchEvent(new CustomEvent('town-spar',{detail:id}));
        }}}} raycast={function(this:THREE.Mesh,ray,hits){
          if(group.current?.visible && peers.get(id)?.mode===0) THREE.Mesh.prototype.raycast.call(this,ray,hits);
        }}>
          <capsuleGeometry args={[.33,1.04,4,8]}/>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false}/>
        </mesh>
      </group>
      <group ref={label}>
        <Html center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div className="peer-label" ref={tag}>
            <div className="peer-bubble" ref={bubble} style={{ display: 'none' }} />
            <div className="peer-name" ref={nameTag}>
              {name}
            </div>
          </div>
        </Html>
      </group>
    </>
  );
}

function PeerVehicle({ id, kind, color }: { id: string; kind: VehicleKind; color: string }) {
  const spec = SPECS[kind];
  const group = useRef<THREE.Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const wheels = useRef<{ o: THREE.Object3D; r: number }[]>([]);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useEffect(() => {
    wheels.current = [];
    group.current?.traverse((o) => o.userData.wheel && wheels.current.push({ o, r: o.userData.wheel }));
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = peers.get(id);
    const s = shown.get(id);
    const g = group.current;
    if (!p?.vehicle || !s?.vinit || !g) return;
    g.position.set(s.vx, s.vy, s.vz);
    g.rotation.y = s.vyaw;
    g.visible = Math.hypot(s.vx - world.player.x, s.vz - world.player.z) < 140;
    for (const w of wheels.current) w.o.rotation.z -= (p.vehicle.speed * dt) / w.r;
    q.setFromAxisAngle(up, s.vyaw);
    body.current?.setNextKinematicTranslation({ x: s.vx, y: s.vy + spec.half[1], z: s.vz });
    body.current?.setNextKinematicRotation(q);
  });

  return (
    <>
      <group ref={group}>
         {peers.get(id)?.vehicle?.horse?<Mount speed={()=>peers.get(id)?.vehicle?.speed||0}/>:<VehicleModel kind={kind} color={color || '#f5f6fa'} />}
      </group>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, -80, 0]}>
        <CuboidCollider args={spec.half} />
      </RigidBody>
    </>
  );
}
