import {obstruction} from "../town/districtAlert";
import {suspension} from './graphics';
import {crashPose} from './health';
import {Mount} from '../town/AnimalCare'
import {road,loadDriver,save} from './roadClub'
import {driveRoad,crash} from './driveRoad'
import {RoadScene,Wear} from './RoadScene'
import {airborne,marine} from '../world/Expedition';
import {RearView} from './RearView';
import {shore, BAY_X, BAY_Z} from '../town/bayLayout'
import {action,town,scene,phone} from '../town/client'
import * as THREE from 'three';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CuboidCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import { SPECS, setVehicleLights, VehicleModel, type VehicleKind } from './vehicleModels';
import { ui, type Interactable } from './interact';
import { world } from './state';
import { floodDepth, ground as groundAt, dry, roadCameraY, terrain } from '../town/island';
import { me } from '../net/net';
import {useFigure} from '../town/Figure';
import { cushion,enclosed } from './seating';
import { isTouch } from '../player/input';
import { input } from '../player/input';
import { ride } from './ride';
import { engine, horn } from '../audio/sfx';

/*
 * The vehicle each visitor can call up and ride (the computer's traffic is in Traffic.tsx).
 * Steering changes heading directly. The camera follows the vehicle.
 */

/** Colours for visitors' own vehicles */
const navigable = (x:number,z:number) => Math.max(Math.abs(x),Math.abs(z)) < 1996 && groundAt(x,z) < -.75;
const PAINT = ['#e84393', '#2d6cdf', '#16a085', '#f39c12', '#c0392b', '#8e44ad', '#f5f6fa', '#2c3e50', '#d35400', '#27ae60'];

export function Vehicles() {
  useFrame(() => setVehicleLights(world.night));
  const [mine, setMine] = useState<{ horse:boolean;club:boolean; kind: VehicleKind; color: string; at: [number, number, number]; yaw: number; n: number } | null>(null);
  const { world: physics, rapier } = useRapier();

  // calling your vehicle: it appears just in front of you, side-on
  useEffect(() => {
    road.remove=()=>setMine(m=>m?.club?null:m); ride.call = (kind,club=false,horse=false,trail=false) => {
 if(scene.driver||scene.room||world.seat)return ui.toast('Call your vehicle outside, on foot.')
 const account=town().me
 if(horse){if(kind!=='cycle'||Math.hypot(world.player.x-586,world.player.z-597)>32)return}
 else if(club){const p=loadDriver(account?.id); if(kind!=="car"||!p.ev||p.caseAt)return}
 else if(account&&!account.garage[kind]){phone('Garage',undefined,kind);return}
      if (ui.get().riding) return ui.toast('Get off first, then call another vehicle.');
      const p = world.player;
      // The wheel gate opens onto a clear east-west lane between the fountain and the cabins.
      const atGate = p.x >= BAY_X+6 && p.x <= BAY_X+11 && Math.abs(p.z - BAY_Z + 4.35) < 1.35;
      const h = atGate ? Math.PI / 2 : world.heading;
      const fwd = { x: -Math.sin(h), z: -Math.cos(h) };
      const right = { x: Math.cos(h), z: -Math.sin(h) };
      const spec = SPECS[kind];
      // is there room for it here? (a box the size of the vehicle, a little off the ground)
      const free = (x: number, z: number) =>
        !physics.intersectionWithShape(
          { x, y: (marine(kind) ? -.66 : p.y) + spec.half[1] + 0.25, z },
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h + Math.PI / 2),
          new rapier.Cuboid(spec.half[0] + 0.15, spec.half[1] - 0.2, spec.half[2] + 0.15),
          undefined,
          undefined,
          undefined,
          undefined,
          // anything that doesn't move: fixed bodies, and the map's buildings (colliders without a body)
          (col) => !col.parent() || col.parent()!.bodyType() === rapier.RigidBodyType.Fixed
        );
      // beside you on the right, facing the way you look (so you can just ride off); else the left; else ahead
      const spots: [number, number][] = [
        [right.x * 2.3 + fwd.x * 0.8, right.z * 2.3 + fwd.z * 0.8],
        [-right.x * 2.3 + fwd.x * 0.8, -right.z * 2.3 + fwd.z * 0.8],
        [fwd.x * (spec.half[0] + 1.6), fwd.z * (spec.half[0] + 1.6)],
      ];
      // Tall screens have a narrow horizontal field of view. Prefer a visible
      // boarding point just ahead, retaining the side spots if the path is busy.
      if(isTouch && innerHeight>innerWidth) {
        const distance=spec.half[0]+1.55;
        spots.unshift([fwd.x*distance+right.x*.85, fwd.z*distance+right.z*.85]);
      }
      // a helicopter is bigger: try a ring of places around you, nearer ones first
      const ring: [number, number][] = [];
      if (airborne(kind)||kind==='bus'||marine(kind)) {
        for (const r of (marine(kind)?[3,4,7,10]:[4,7,10])) for (let i = 0; i < 12; i++) ring.push([Math.cos((i / 12) * Math.PI * 2) * r, Math.sin((i / 12) * Math.PI * 2) * r]);
      }
      const lane: [number, number][] = atGate ? [[Math.min(p.x, BAY_X+7.4) - p.x, BAY_Z - 6.2 - p.z]] : [];
      const candidates = lane.concat(airborne(kind)||kind==='bus'||marine(kind) ? ring : spots);
      const spot = candidates.find(([dx, dz]) => (marine(kind) ? navigable(p.x+dx,p.z+dz) : dry(p.x+dx,p.z+dz)) && free(p.x + dx, p.z + dz));
      if (!spot) return ui.toast(marine(kind) ? 'Walk to the shoreline or swim into deeper water.' : 'No room here. Step out somewhere more open and try again.');
      if(club){road.data.level=0;save()}
      const hash = [...me.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
      // vehicles face +x in their own space; your heading 0 looks towards −z
      setMine((m) => ({ horse,club,kind, color: trail&&account?.adventure?.champion&&kind==='jeep'?'#29e1cd':club?road.data.paint:account?.garage[kind]?.paint??PAINT[hash % PAINT.length], at: [p.x + spot[0], marine(kind) ? -0.66 : p.y, p.z + spot[1]], yaw: h + Math.PI / 2, n: (m?.n ?? 0) + 1 }));
      ui.toast(isTouch ? 'Tap Board beside your vehicle.' : 'Click your vehicle or press E to board.');
    };
  }, [physics, rapier]);

  return (
    <group>
      <RoadScene/>
      {mine && <MyVehicle horse={mine.horse} club={mine.club} key={mine.n} kind={mine.kind} color={mine.color} home={mine.at} yaw={mine.yaw} />}
    </group>
  );
}

/* ── Vehicles you can ride ──────────────────────────────────── */

function MyVehicle({ horse,club,kind, color, home, yaw }: { horse:boolean;club:boolean; kind: VehicleKind; color: string; home: [number, number, number]; yaw: number }) {
  const motorized=!marine(kind)&&!airborne(kind)&&kind!=="cycle";
  const spec = SPECS[kind];
  const group = useRef<THREE.Group>(null);
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<Collider | null>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const { world: physics, rapier } = useRapier();
  const { camera } = useThree();
  const st = useRef({
    pos: new THREE.Vector3(...home),
    yaw,
    speed: 0,
    fall: 0,
    riding: false,
    braking: false,
    steer: 0,

    lastRide: 0,
    /** helicopter only: height above the ground, and rotor speed (rad/s) */
    alt: 0,
    rotor: 0,
  });
  const [ray] = useState(() => new rapier.Ray({x:0,y:0,z:0},{x:1,y:0,z:0}));
  const [offset] = useState(() => new THREE.Vector3());
  const cockpit=useRef(false);
  const spring=useRef(suspension());
  const blink=useRef<THREE.Group>(null);
  const beam=useRef<THREE.SpotLight>(null);
  const brakeLight=useRef<THREE.Mesh>(null);
  const chaseSpan = useRef(0);
  function frameRide(look: number, dt: number) {
    const s = st.current;
    const air = airborne(kind);
    const high = ride.view === 'high';
    const [length, height] = spec.half;
    const back = (air ? 10 : 3.1 + length * 1.65) + Math.min(Math.abs(s.speed), 25) * .09;
    // Ease up over the roof during a crossing impact, retaining wall and tunnel clearance.
    const hit = road.shock;
    const reveal = !high && motorized && hit?.pedestrian && !hit.reverse
      ? THREE.MathUtils.smoothstep(hit.elapsed, 0, .32) * (1 - THREE.MathUtils.smoothstep(hit.elapsed, 1, 1.55))
      : 0;
    const lift = 3.6 * reveal + (air ? 4.6 : 1.6 + height * 1.85) + (high ? back * .88 : 0);
    const distance = back * (high ? 1.18 : 1);
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
    eye.set(s.pos.x, s.pos.y + spec.eye[1], s.pos.z);
    let close = ride.view === 'seat';
    if (!close) {
      offset.set(-cos * distance, lift - spec.eye[1], sin * distance);
      const span = offset.length();
      offset.normalize();
      Object.assign(ray.origin,eye);
      Object.assign(ray.dir,offset);
      let safe = span;
      physics.intersectionsWithRay(ray,span + .3,true,hit=>{
        if (hit.collider.handle !== collider.current?.handle && hit.collider.handle !== world.walker?.handle)
          safe = Math.min(safe, hit.timeOfImpact - .3);
        return true;
      });
      // Retract immediately near walls, ease out as the road clears.
      if (chaseSpan.current > 0) safe = Math.min(safe, THREE.MathUtils.damp(chaseSpan.current, safe, 8, dt));
      chaseSpan.current = safe;
      close = safe < (air ? 4.8 : length + 1.7);
      if (!close) {
        camera.position.copy(eye).addScaledVector(offset,safe);
        if(!air){
          const p=camera.position;
          p.y=roadCameraY(p.x,p.z,p.y,s.pos.y);
        }
        camera.rotation.set(-Math.atan2(camera.position.y-s.pos.y-height,distance+length*.65),look,0,'YXZ');
      }
    }
    cockpit.current=close;
    if (close) {
      // Offset beyond solid windscreens, keeping the road visible at every speed.
      const front = air ? 1.84 : kind === 'bus' ? 5.55 : kind === 'car' ? 1.02 : spec.eye[0];
      camera.position.set(eye.x + cos * front + sin * spec.eye[2],eye.y,eye.z - sin * front + cos * spec.eye[2]);
      camera.rotation.set(air ? -.29 : -.13,look,0,'YXZ');
    }
  }
  const wheels = useRef<{ o: THREE.Object3D; r: number }[]>([]);
  const rotors = useRef<{ o: THREE.Object3D; axis: 'x' | 'y' | 'z' }[]>([]);

  useEffect(() => {
    wheels.current = [];
    rotors.current = [];
    group.current?.traverse((o) => {
      if (o.userData.wheel) wheels.current.push({ o, r: o.userData.wheel });
      if (o.userData.rotor) rotors.current.push({ o, axis: o.userData.rotor === 'tail' ? 'z' : 'y' });
    });
    const c = physics.createCharacterController(0.03);
    c.enableAutostep(0.3, 0.2, true);
    c.enableSnapToGround(0.3);
    c.setMaxSlopeClimbAngle((35 * Math.PI) / 180);
    c.setSlideEnabled(true);
    controller.current = c;
    return () => {
      physics.removeCharacterController(c);
      world.vehicle = null;
    };
  }, [physics]);

  const getOff = () => {
    const s = st.current;
    if (!s.riding) return;
    if (airborne(kind) && s.alt > 0.3) return ui.toast('Land first, then step out.');
    if(motorized){save();road.brake=false;road.shock=null;road.bag=0}
    s.riding = false;
    s.speed = 0;
    s.lastRide = performance.now();
    engine.stop();
    // step off on the left side
    const left = new THREE.Vector3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)).multiplyScalar(spec.half[2] + 0.6);
    const exit = s.pos.clone().add(left);
    if (marine(kind)) {
      world.swimming = terrain(exit.x,exit.z) < 0;
      world.dismountAt = exit.setY(world.swimming ? -.66 : groundAt(exit.x,exit.z)+.1);
      world.riding = null;
      ui.ride(null);
      return;
    }
    if(!dry(exit.x,exit.z))exit.copy(s.pos).sub(left);
    if(!dry(exit.x,exit.z))exit.copy(s.pos);
    world.dismountAt = exit.setY(groundAt(exit.x,exit.z,s.pos.y)+0.1);
    world.riding = null;
    ui.ride(null);
  };

  // Distance to the body, not the centre. This also works at either end of a bus.
  function canBoard() {
    const s = st.current, p = world.player;
    if (s.riding || scene.driver || scene.room || scene.phone || world.seat || world.dismountAt || world.riding) return false;
    const dx = p.x - s.pos.x, dz = p.z - s.pos.z;
    const along = Math.abs(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw));
    const across = Math.abs(dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw));
    return Math.abs(p.y - s.pos.y) < 2 && Math.hypot(Math.max(0, along - spec.half[0]), Math.max(0, across - spec.half[2])) <= 3.4;
  }

  const interact: Interactable = useMemo(
    () => ({
      label: `Board ${horse?'horse':spec.name}`,
      reach: 3.4,
      onUse: async () => {
        const u = ui.get();
        if (u.riding || u.seated || !canBoard()) return;
        if (u.drink) return ui.toast('Finish your drink before you ride!');
        const s = st.current;
        if (!horse && !club && town().me && !(await action('vehicleDrive', { kind }))) return;
        if (document.pointerLockElement) document.exitPointerLock();
        world.swimming = false;
        if(motorized){loadDriver(town().me?.id);road.kind=club?'ev':kind;road.belt=kind!=="bike";road.brake=false;road.shock=null;road.bag=road.slip=road.lock=0}
        s.riding = true;
        s.braking = false;
        s.steer = 0;
        chaseSpan.current=0;
        ride.view = 'chase';
        ride.dismount = getOff;
        ride.honk = horse?()=>{}:() => horn(kind==='bike'||kind==='auto'||kind==='cycle'?kind:'car');
        engine.start(kind==='bike'||kind==='auto'||kind==='cycle'?kind:'car');
        ui.ride({ id: kind, name: horse?"Horse":spec.name, emoji: horse?"🐴":spec.emoji });
        ui.toast(horse?"Trot forward · Slow to stop · Dismount to walk":airborne(kind) ? (isTouch ? 'Hold Fly to climb. Hold Land to descend.' : 'W to fly · A/D to turn · Hold S to land') :
          (isTouch ? 'Stopped? Tap Brake again to reverse.' : 'Arrow keys or WASD · Press down again at rest to reverse.'));
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => () => {
    if (ui.get().boarding === interact) ui.setBoarding(null);
  }, [interact]);

  const fwd = useMemo(() => new THREE.Vector3(), []);
  const move = useMemo(() => new THREE.Vector3(), []);
  const eye = useMemo(() => new THREE.Vector3(), []);

  /** Helicopter: GO climbs to cruising height and flies forward, BRAKE slows and settles to the ground. */
  const flyHeli = (dt: number, g: THREE.Group, b: RapierRigidBody) => {
    const s = st.current;
    const CRUISE = kind==='plane'?72:45;
    if (s.riding) {
      const busy = road.menu || scene.phone || !!ui.get().card || !!ui.get().book;
      const throttle = busy ? 0 : THREE.MathUtils.clamp(input.forward + input.joystick.y, -1, 1);
      input.lookYaw = input.lookPitch = 0;
      s.steer = busy ? 0 : -THREE.MathUtils.clamp(input.right + input.joystick.x, -1, 1);
      s.yaw += s.steer * spec.turn * dt;
      s.speed = throttle > 0
        ? Math.min(spec.top, s.speed + spec.accel * dt)
        : Math.max(0, s.speed - (throttle < 0 ? 14 : 6) * dt);
      // altitude: GO climbs to cruising height, BRAKE sinks, otherwise it holds height
      const target = throttle > 0.05 ? (kind==='plane'&&s.speed<10?0:CRUISE) : throttle < -0.05 ? 0 : s.alt;
      const climb = THREE.MathUtils.clamp((target - s.alt) * 0.9, -5, 6);
      s.alt = Math.max(0, s.alt + climb * dt);
      engine.speed(Math.max(Math.abs(s.speed), 0.5 + s.alt * 0.05));
    } else {
      s.speed = 0;
      s.alt = Math.max(0, s.alt - 4 * dt);
    }
    // rotors wind up when you are at the controls, and wind down when parked
    const want = s.riding ? 42 : 0;
    s.rotor += (want - s.rotor) * Math.min(1, dt * 1.6);
    for (const r of rotors.current) {
      if (r.o.userData.rotor === 'tail') r.o.rotation.z += s.rotor * dt * 1.3;
      else r.o.rotation.y += s.rotor * dt;
    }

    fwd.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    const previous = { x:s.pos.x, z:s.pos.z };
    s.pos.x += fwd.x * s.speed * dt;
    s.pos.z += fwd.z * s.speed * dt;shore(s.pos,previous);
    const ground=groundAt(s.pos.x,s.pos.z);
    s.pos.y = ground + s.alt;
    b.setNextKinematicTranslation({ x: s.pos.x, y: s.pos.y + spec.half[1], z: s.pos.z });
    b.setNextKinematicRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw));

    // the body leans: nose down when going fast, banking into turns
    const off = s.steer;
    g.rotation.order = 'YXZ';
    g.rotation.set(-THREE.MathUtils.clamp(s.speed / spec.top, 0, 1) * 0.16, s.yaw, THREE.MathUtils.clamp(-off * 0.12, -0.25, 0.25) * Math.min(1, s.speed / 6));
    g.position.copy(s.pos);
    world.vehicle = { horse,kind, color, x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw, speed: s.speed, ridden: s.riding };

    if (s.riding) {
      const look = s.yaw - Math.PI / 2;
      frameRide(look,dt);
      world.riding = { eye: eye.clone(), yaw: s.yaw - Math.PI / 2 };
      world.heading = look;
      const speedo = document.getElementById('speedo');
      if (speedo) speedo.textContent = `${Math.round(Math.abs(s.speed) * 3.6)} km/h · ${Math.round(s.alt)} m`;
    }
  };

  function drive(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    const s = st.current;
    const g = group.current;
    const b = body.current;
    const c = controller.current;
    if (!g || !b || !c) return;
    // Publish the dismount once before skipping updates for a parked boat.
    if (marine(kind) && !s.riding && world.vehicle?.kind === kind && !world.vehicle.ridden) {
      ui.setBoarding(canBoard() ? interact : null);
      return;
    }
    if (!collider.current) collider.current = b.collider(0);
    ui.setBoarding(canBoard() ? interact : null);

    if (airborne(kind)) {
      flyHeli(dt, g, b);
      return;
    }

    if (marine(kind)) {
      if (s.riding) {
        const busy = road.menu || scene.phone || !!ui.get().card || !!ui.get().book;
        input.lookYaw = input.lookPitch = 0;
        const throttle = busy ? 0 : THREE.MathUtils.clamp(input.forward + input.joystick.y, -1, 1);
        const turn = busy ? 0 : THREE.MathUtils.clamp(input.right + input.joystick.x, -1, 1);
        if (throttle >= 0) s.braking = false;
        else if (s.speed > 0) s.braking = true;
        const stop = (rate: number) => Math.sign(s.speed) * Math.max(0, Math.abs(s.speed) - rate * dt);
        if (busy || s.braking) s.speed = stop(9);
        else if (throttle > 0) s.speed = Math.min(spec.top, s.speed + spec.accel * dt);
        else if (throttle < 0) s.speed = Math.max(-2.5, s.speed - 2 * dt);
        else s.speed = stop(3.5);
        s.steer = turn ? THREE.MathUtils.damp(s.steer, -turn, 4, dt) : 0;
        s.yaw += s.steer * spec.turn * THREE.MathUtils.clamp(s.speed / 2, -1, 1) * dt;
        engine.speed(s.speed);
      }
      fwd.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
      const nextX = s.pos.x + fwd.x * s.speed * dt;
      const nextZ = s.pos.z + fwd.z * s.speed * dt;
      if (navigable(nextX, nextZ)) { s.pos.x = nextX; s.pos.z = nextZ; }
      else s.speed = 0;
      s.pos.y = -0.66;
      b.setNextKinematicTranslation({ x: s.pos.x, y: s.pos.y + spec.half[1], z: s.pos.z });
      b.setNextKinematicRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw));
      g.position.copy(s.pos);
      for (const r of rotors.current) r.o.rotation.x += s.speed * dt * 5;
      g.rotation.set(0, s.yaw, s.riding ? -s.steer * 0.06 : 0, 'YXZ');
      world.vehicle = { horse,kind, color, x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw, speed: s.speed, ridden: s.riding };
      if (s.riding) {
        const look = s.yaw - Math.PI / 2;
        frameRide(look,dt);
        world.riding = { eye: eye.clone(), yaw: look };
        world.heading = look;
        const speedo = document.getElementById('speedo');
        if (speedo) speedo.textContent = `${Math.round(Math.abs(s.speed) * 3.6)} km/h`;
      }
      return;
    }

    if (s.riding) {
      const busy = road.menu || scene.phone || !!ui.get().card || !!ui.get().book;
      input.lookYaw = input.lookPitch = 0;
      const throttle = busy ? 0 : THREE.MathUtils.clamp(input.forward + input.joystick.y, -1, 1);
      const turn = busy ? 0 : THREE.MathUtils.clamp(input.right + input.joystick.x, -1, 1);
      // Holding brake stops the vehicle. A new press at rest selects reverse.
      if (throttle >= 0) s.braking = false;
      else if (s.speed > 0) s.braking = true;
      const stop = (rate: number) => Math.sign(s.speed) * Math.max(0, Math.abs(s.speed) - rate * dt);
      if(motorized&&road.brake){s.braking=true;s.speed=stop(27-9*world.wet)}
      else if (busy || s.braking) s.speed = stop(Math.max(12, Math.abs(s.speed) * 2));
      else if (throttle > 0) s.speed = Math.min(spec.top, s.speed + (s.speed < 0 ? 10 : spec.accel) * dt);
      else if (throttle < 0) s.speed = Math.max(-3.5, s.speed - 3 * dt);
      else s.speed = stop(Math.max(5, Math.abs(s.speed) * 1.3));

      // Short taps make small corrections. Releasing a key straightens the wheels immediately.
      // Standing water adds drag in either direction without stopping bicycles.
      if(obstruction(s.pos.x,s.pos.z))s.speed=THREE.MathUtils.clamp(s.speed,-1.5,1.5);
      const water=floodDepth(s.pos.x,s.pos.z,world.rain,world.wet);
      if(water>0)s.speed*=Math.exp(-water*dt*6);
      const speed = Math.abs(s.speed);
      // Preserve tight parking turns and reduce twitch at cruising speed.
      const rate = Math.max(.98, spec.turn) * (1 + .24/(1+speed)) / (1 + speed * .044);
      s.steer = turn ? THREE.MathUtils.damp(s.steer, -turn, 15 - Math.min(6,speed*.32), dt) : 0;
      s.yaw += s.steer * rate * THREE.MathUtils.clamp(s.speed / 1.4, -1, 1) * dt;
      if(motorized)driveRoad(s,dt,spec.half[0],spec.half[2]);
      engine.speed(s.speed);
    }

    fwd.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    s.fall = c.computedGrounded() ? -0.5 : s.fall - 9.81 * dt;
    move.copy(fwd).multiplyScalar(s.speed * dt);
    if(motorized&&s.riding){const skid=road.slip*s.speed*dt;move.x-=fwd.z*skid;move.z+=fwd.x*skid}
    move.y = s.fall * dt;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw);
    b.setNextKinematicRotation(q);
    c.computeColliderMovement(collider.current, move);
    const done = c.computedMovement();
    const t = b.translation();
    // bumped into something: lose the speed
    if (s.riding && Math.abs(s.speed) > 1 && done.x * move.x + done.z * move.z < move.x * move.x * 0.25 + move.z * move.z * 0.25) {if(motorized)crash(s,'Impact');else s.speed*=.4}
    const next = { x: t.x + done.x, y: t.y + done.y, z: t.z + done.z };
    // nothing below ground (a parked vehicle far away may have no ground loaded under it)
    shore(next,t);
    const floor = groundAt(next.x, next.z,s.pos.y) + spec.half[1];
    const previousFloor = groundAt(t.x,t.z,s.pos.y) + spec.half[1];
    // Keep tyres on downhill grades, but allow free fall at ledges.
    if (next.y < floor || (Math.abs(t.y - previousFloor) < .04 && previousFloor - floor < .65)) {
      next.y = floor;
      s.fall = 0;
    }
    b.setNextKinematicTranslation(next);
    s.pos.set(next.x, next.y - spec.half[1], next.z);

    g.position.copy(s.pos);
    const ahead = groundAt(next.x+fwd.x, next.z+fwd.z,s.pos.y);
    const behind = groundAt(next.x-fwd.x, next.z-fwd.z,s.pos.y);
    const shock=motorized&&s.riding?road.shock:null;
    const pose=shock&&crashPose(shock.elapsed,shock.speed,shock.side,shock.reverse,spec.half[1],spec.half[2]);
    const lean=spring.current(dt,s.speed,s.steer,motorized&&!horse&&s.riding&&!pose);
    if(blink.current){
      blink.current.visible=s.riding && Math.abs(s.steer)>.23 && performance.now()%740<370;
      blink.current.position.z=-Math.sign(s.steer)*spec.half[2]*.76;
    }
    if(beam.current){
      const lamp=beam.current;
      lamp.intensity=s.riding?world.night*260:0;
      if(!lamp.target.parent)g.add(lamp.target);
      lamp.target.position.set(13,-.42,0);
    }
    g.rotation.set(pose?.roll??lean.roll,s.yaw+(pose?.twist??0),(Math.abs(ahead-behind)<1 ? Math.atan2(ahead-behind,2) : 0)+(pose?.pitch??lean.pitch),'YXZ');
    if(pose){
      g.position.y+=pose.lift;
      g.position.addScaledVector(fwd,pose.recoil);
    }
    if(brakeLight.current) brakeLight.current.visible=s.riding && s.braking;
    const wheel=document.getElementById('cockpit-wheel');
    if(wheel) wheel.style.transform='rotate('+(-s.steer*78)+'deg)';
    for (const w of wheels.current) w.o.rotation.z -= (s.speed * dt) / w.r;
    world.vehicle = { horse,kind, color, x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw, speed: s.speed, ridden: s.riding };

    if (s.riding) {
      const look = s.yaw - Math.PI / 2;
      frameRide(look,dt);
      if(pose && shock){
        // Keep the horizon readable and the full roll in shot, even next to a wall.
        if(shock.speed>=15){
          const back=spec.half[0]+4.4;
          camera.position.copy(s.pos).addScaledVector(fwd,-back);
          camera.position.y+=3.8;
          camera.lookAt(s.pos.x,s.pos.y+spec.half[1]+.7,s.pos.z);
        }
        camera.position.y-=pose.pitch*.52;
        camera.rotateZ(pose.twist*.35);
      }
      world.riding = { eye: eye.clone(), yaw: s.yaw - Math.PI / 2 };
      world.heading = look;
      const speedo = document.getElementById('speedo');
      if (speedo) speedo.textContent = `${s.speed < 0 ? "R · " : ""}${Math.round(Math.abs(s.speed) * 3.6)} km/h`;
    }
  }
  useFrame((_,dt)=>drive(dt));

  // Run deterministic driving checks independently of GPU frame rate in debug sessions.
  useEffect(()=>{
    if (town().me || !new URLSearchParams(location.search).has('debug') || kind!=='car') return;
    const debug = window as Window & {esRoadTest?:unknown};
    debug.esRoadTest = {
      start(x:number,z:number,yaw:number,speed=0){
        const s=st.current;
        s.pos.set(x,groundAt(x,z),z);
        s.speed=speed;s.steer=s.fall=0;
        s.yaw=yaw;
        const b=body.current!;
        const pos={x,y:s.pos.y+spec.half[1],z};
        b.setTranslation(pos,true);
        b.setNextKinematicTranslation(pos);
        b.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),true);
        world.player.copy(s.pos);
      },
      tick(){
        drive(1/30);
        physics.step();
        world.player.copy(st.current.pos);
        return world.vehicle;
      }
    };
    return ()=>{delete debug.esRoadTest};
  },[physics,kind]);


  return (
    <>
      <RearView/>
      <group ref={group} position={home} rotation-y={yaw} userData={{ interact }}>
        {horse?<Mount/>:<VehicleModel kind={kind} color={color} plateText={club?'EV 012':town().me?.garage[kind]?.plate} />}
        {motorized&&!horse&&<>
          <group name="Turn signals" ref={blink} visible={false}>
            {[-1,1].map(side=><mesh key={side} position={[side*(spec.half[0]+(kind==="car"?.115:.03)),spec.half[1]*.79,0]}>
              <boxGeometry args={[.064,.105,spec.half[2]*.25]}/>
              <meshBasicMaterial color="#ffad12" toneMapped={false}/>
            </mesh>)}
          </group>
          <spotLight ref={beam} position={[spec.half[0],spec.half[1]*.85,0]} color="#fff5da" angle={.46} penumbra={.64} distance={36} intensity={0}/>
        </>}
        {motorized&&<Wear half={spec.half} active={()=>st.current.riding}/> }
        {!horse&&!marine(kind)&&!airborne(kind) &&
          <mesh name="Brake lamp" ref={brakeLight} visible={false} position={[-spec.half[0]-(kind==="car"?.115:.025),spec.half[1]*1.16,0]}>
            <boxGeometry args={[.055,.084,spec.half[2]*1.1]}/>
            <meshBasicMaterial color="#ff162a" toneMapped={false}/>
          </mesh>}
        {!enclosed(kind) && (
          <Suspense fallback={null}>
            <Rider kind={kind} shown={() => st.current.riding && !cockpit.current} />
          </Suspense>
        )}
        {/* a hidden box so the whole vehicle is easy to tap (a bicycle is mostly air); rays still hit hidden meshes */}
        <mesh position={[0, spec.half[1], 0]} visible={false}>
          <boxGeometry args={[spec.half[0] * 2, spec.half[1] * 2, spec.half[2] * 2 + 0.2]} />
        </mesh>
      </group>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[home[0], home[1] + spec.half[1], home[2]]} rotation={[0, yaw, 0]}>
        <CuboidCollider args={spec.half} />
      </RigidBody>
    </>
  );
}

/** Someone on a two- or three-wheeler (you, seen from behind; or traffic). */
export function Rider({ kind, shown, look = me.look }: { kind: VehicleKind; shown: () => boolean; look?: number }) {
  const model=useFigure(look)
  const [ox,oy,oz,scale]=cushion(kind)
  useFrame((_,dt)=>{model.root.visible=shown();model.pose(dt,0,true,'',kind)})
  return <group name="Driver seat" position={[ox,oy,oz]} scale={scale} rotation-y={Math.PI/2}><primitive object={model.root}/></group>
}
