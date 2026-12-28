import {health,hurt,mobility} from '../world/health';
import {peers} from '../net/net';
import {slidePast} from '../net/reach';
import {town} from '../town/client';
import {ranger} from '../town/ranger'
import {regionalCamera} from '../town/regional';
import {railRide} from '../town/metroRide';
import {approachExit} from '../town/stationAccess';
import {walkPlatform} from '../town/railSpace';
import { passengerVehicle } from '../world/Peers';
import { cushion } from '../world/seating';
import { ride } from '../world/ride';
import { BAY_X, BAY_Z } from '../town/bayLayout';
import {shore,inBay} from '../town/bayLayout'
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import type { Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat';
import {scene} from '../town/client';
import { input, typing } from './input';
import { world } from '../world/state';
import { ground as groundAt, roadCameraY, terrain } from '../town/island';
import { ui } from '../world/interact';
import { game } from '../game/store';

const HALF_HEIGHT = 0.55;
const RADIUS = 0.3;
const EYE = 0.8; // above the capsule centre → eyes ≈ 1.65 m above the ground
const WALK = 1.45; // m/s, an easy stroll
const RUN = 3.6;
const GRAVITY = -9.81;

/** You, in first person: walk, look around, climb steps, bump into walls. */
export function Player({ start = [0, 1.2, 16.5] as [number, number, number], startYaw = 0, startPitch = -0.05 }) {
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<Collider | null>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const { world: physics } = useRapier();
  const { camera } = useThree();

  const yaw = useRef(startYaw);
  const pitch = useRef(startPitch);
  const fall = useRef(0);
  const jumpBuffer = useRef(0);
  const bob = useRef(0);
  const seated = useRef<typeof world.seat>(null);
  const speedNow = useRef(0);

  useEffect(() => {
    const c = physics.createCharacterController(0.02);
    c.enableAutostep(0.35, 0.2, true);
    c.enableSnapToGround(0.35);
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    c.setSlideEnabled(true);
    controller.current = c;
    return () => {
      physics.removeCharacterController(c);
      controller.current = null;
    };
  }, [physics]);

  useEffect(() => {
    const swim = (e: KeyboardEvent) => {
      if (e.code !== 'KeyF' || e.repeat || typing(e) || scene.phone || world.seat || world.riding) return;
      const h = terrain(world.player.x, world.player.z);
      if (world.swimming) {
        if(h<0)return ui.toast('Swim back to shore before leaving swim mode');
        world.swimming = false;
        ui.toast('Swim mode off');
      } else if (h < 8) {
        world.swimming = true;
        ui.toast('Swim mode · Move into the water · Return to shore to exit');
      } else ui.toast('Walk closer to the shoreline to swim');
    };
    window.addEventListener('keydown', swim);
    return () => window.removeEventListener('keydown', swim);
  }, []);

  const move = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const b = body.current;
    const c = controller.current;
    if (!b || !c) return;
    if (!collider.current) world.walker = collider.current = b.collider(0);

    // while a book is open, you stand still and the world waits
    const busy = health.open || !!document.querySelector(".adventure-panel[open]") || !!document.querySelector(".metro-kiosk[open]") || ranger.open || scene.phone || ui.get().book !== null || ui.get().card !== null || game.modalOpen();
    if (busy) {
      input.lookYaw = 0;
      input.lookPitch = 0;
    }

    // previews (?debug): a free camera anywhere
    if (world.freeCam) {
      camera.position.copy(world.freeCam.at);
      camera.rotation.set(world.freeCam.pitch, world.freeCam.yaw, 0, 'YXZ');
      return;
    }

    const car=scene.driver?passengerVehicle(scene.driver):undefined
    if(car?.ridden){
      world.diving=false;world.swimming=false
      const [x,y,z]=cushion(car.kind,true), c=Math.cos(car.yaw),s=Math.sin(car.yaw)
      world.avatar.set(car.x+c*x+s*z,car.y+y,car.z-s*x+c*z)
      world.player.copy(world.avatar)
      world.heading=car.yaw-Math.PI/2
      b.setNextKinematicTranslation({x:0,y:-40,z:0})
      const back=car.kind==='bus'?12:6
      camera.position.set(car.x-back*Math.cos(car.yaw),car.y+back*.55,car.z+back*Math.sin(car.yaw))
      camera.lookAt(car.x,car.y+1.2,car.z)
      return
    }
    // riding a vehicle: the vehicle moves the camera; park the walker out of the way
    if (world.riding) {
      b.setNextKinematicTranslation({ x: 0, y: -40, z: 0 });
      world.player.set(world.riding.eye.x, world.riding.eye.y - 1.4, world.riding.eye.z);world.avatar.copy(world.player);
      return;
    }
    if (world.dismountAt) {
      const d = world.dismountAt;
      b.setTranslation({ x: d.x, y: d.y + HALF_HEIGHT + RADIUS + 0.1, z: d.z }, true);
      world.player.copy(d);world.avatar.copy(d);world.dismountAt = null;
      fall.current = 0;
      yaw.current = world.arrivalYaw??Math.atan2(-(camera.getWorldDirection(new THREE.Vector3()).x), -(camera.getWorldDirection(new THREE.Vector3()).z));
      world.arrivalYaw = null;
      pitch.current = world.arrivalPitch;
      world.arrivalPitch = -0.04;
      return;
    }

    const lap=world.poolLap;
    if(lap.start){
      const elapsed=(performance.now()-lap.start)/1000;
      if(scene.room||world.seat||elapsed>=6||Math.hypot(lap.x-world.player.x,lap.z-world.player.z)>9){
        lap.start=0;
      }else{
        const a=elapsed*Math.PI/3;
        world.player.set(lap.x+2*Math.sin(a),lap.y+.12,lap.z+.98*Math.cos(a));
        world.avatar.copy(world.player);
        world.heading=a-Math.PI/2;
        scene.gesture='Swim';scene.until=performance.now()+120;
        const {x,y,z}=world.player;
        b.setNextKinematicTranslation({x,y:y+HALF_HEIGHT+RADIUS,z});
        camera.position.set(lap.x,lap.y+3,lap.z+1.9);
        camera.lookAt(world.player);
        return;
      }
    }
    // look
    if (input.lookYaw || input.lookPitch || input.forward || input.right || input.joystick.x || input.joystick.y)
      scene.framingHome = false;
    yaw.current += input.lookYaw;
    pitch.current = THREE.MathUtils.clamp(pitch.current + input.lookPitch, -1.35, 1.35);
    input.lookYaw = 0;
    input.lookPitch = 0;

    // walk relative to where you're facing
    const f = busy ? 0 : input.forward + input.joystick.y;
    const r = busy ? 0 : input.right + input.joystick.x;

    // sitting in a chair: look around freely; any step stands you up
    if (world.seat) {
      if (seated.current !== world.seat) {
        seated.current = world.seat;
        yaw.current = world.seat.service==='Zity Metro'?0:world.seat.yaw;
        pitch.current = world.seat.wheel ? -0.21 : -0.05;
      }
      world.heading = yaw.current;
      const {anchor,eye,transport,yaw:seatYaw}=world.seat;
      if(anchor) world.avatar.copy(anchor);
      else if(transport){
        const [x,y,z,scale]=cushion(transport.kind,true), a=seatYaw+Math.PI/2;
        world.seat.scale=scale;
        world.avatar.set(eye.x+x*Math.cos(a)+z*Math.sin(a),eye.y-transport.height+y,eye.z-x*Math.sin(a)+z*Math.cos(a));
      }else world.avatar.set(eye.x,eye.y-.72,eye.z);
      if(world.seat.attraction) world.heading=seatYaw;
      if ((!world.seat.transit && !world.seat.attraction && Math.hypot(f, r) > 0.3) || world.standRequest) {
        world.standRequest = false;
        const s = world.seat.standAt;
        if (world.seat.transit || world.seat.attraction) {
          world.player.copy(s);
          yaw.current = world.seat.arrival?.yaw ?? yaw.current;
          pitch.current = world.seat.arrival?.pitch ?? -0.04;
        }
        b.setTranslation({ x: s.x, y: s.y + HALF_HEIGHT + RADIUS + 0.05, z: s.z }, true);
        world.seat = null;
        seated.current = null;
        ui.setSeated(false);
      } else {
        world.player.copy(world.avatar);
        if(world.seat.attraction)return;
        if(world.seat.transit){
          if(regionalCamera(camera))return;
          const {eye,yaw:angle}=world.seat
          if(world.seat.service==='Zity Metro'){
            const {centre,heading,direction,motion}=railRide;
            camera.position.copy(eye);
            if(world.seat.metro && ride.view==='chase'){
              // A trackside view from the open side, clear of the station roof.
              const c=Math.cos(heading),s=Math.sin(heading);
              const portrait=camera instanceof THREE.PerspectiveCamera && camera.aspect<1;
              const side=portrait?16:9.6;
              const behind=direction*(portrait?18:9+motion);
              camera.position.set(centre.x+behind*c-side*s,centre.y+6.6-motion*2.2,centre.z-behind*s-side*c);
              camera.lookAt(centre.x+direction*c*.8,centre.y+1.5,centre.z-direction*s*.8);
            }else if(world.seat.metro && ride.view==='high'){
              // Wide side window, forward of the central mullion.
              const c=Math.cos(heading),s=Math.sin(heading);
              camera.position.set(centre.x+direction*1.56*c-.82*s,centre.y+2.1,centre.z-direction*1.56*s-.82*c);
              camera.rotation.set(THREE.MathUtils.clamp(pitch.current-.065,-.55,.5),heading-direction*.36+THREE.MathUtils.clamp(yaw.current,-.9,.9),0,'YXZ');
            }else{
              camera.rotation.set(pitch.current,angle+yaw.current,0,'YXZ');
            }
            world.heading=camera.rotation.y;
            return;
          }
          const transport=world.seat.transport!,base=eye.y-transport.height;
          const bus=transport.kind==='bus', high=ride.view==='high'
          const back=ride.view==='seat'?(bus?-5.6:transport.kind==='heli'?-1.9:-1.2):bus?13:7
          camera.position.set(eye.x+Math.sin(angle)*back,ride.view==='seat'?eye.y:base+(high?14:bus?6:3.6),eye.z+Math.cos(angle)*back)
          const p=camera.position;
          if(transport.kind==='car'||bus)p.y=roadCameraY(p.x,p.z,p.y,base);
          camera.rotation.set(ride.view==='seat'?-.14:-Math.atan2(p.y-base-1,back+1),angle,0,'YXZ')
          world.heading=angle
          return
        }
        if (world.seat.wheel && ride.wheelView !== 'cabin') {
          const eye = world.seat.eye;
          if (ride.wheelView === 'wheel') {
            camera.position.set(BAY_X-5, 12, BAY_Z + 12);
            camera.lookAt(BAY_X+11, 10, BAY_Z - 11);
          } else {
            camera.position.set(eye.x+2.4, eye.y+1.1, eye.z+4.8);
            camera.lookAt(eye);
          }
          world.heading = Math.atan2(-camera.getWorldDirection(forward).x, -forward.z);
          return;
        }
        camera.position.copy(world.seat.eye);
        camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ');
        return;
      }
    }
    const len = Math.min(Math.hypot(f, r), 1);
    const target = len > 0.01 ? (world.swimming ? 0.92 : input.run || len > 0.92 ? (input.run ? RUN : WALK * 1.25) : WALK) * len : 0;
    health.running=target>WALK || (world.swimming && target>0);
    speedNow.current += (target*mobility(health)*(ranger.slow>Date.now()?.45:1)*(inBay(world.player.z,world.player.x)?1.64:1) - speedNow.current) * (1-Math.exp(-dt*6.4)); // ease in/out like a real step
    forward.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
    right.set(Math.cos(yaw.current), 0, -Math.sin(yaw.current));
    move.set(0, 0, 0);
    if (len > 0.01) move.addScaledVector(forward, f / Math.max(len, 1)).addScaledVector(right, r / Math.max(len, 1)).normalize();
    move.multiplyScalar(speedNow.current * dt);
    const exitYaw=approachExit(move,Math.min(rawDt,.16),busy || len>.1);
    if(exitYaw!==undefined)yaw.current=exitYaw;

    const p = b.translation();
    const footY = p.y - HALF_HEIGHT - RADIUS;
    const terrainFloor = groundAt(p.x, p.z, footY);
    const grounded = c.computedGrounded() || footY <= terrainFloor + 0.08;
    let jumping = false;
    if (!mobility(health)) input.jump=false;
    if (input.jump) {
      jumpBuffer.current = 0.18;
      input.jump = false;
    }
    jumpBuffer.current = Math.max(0, jumpBuffer.current - dt);
    if (grounded && jumpBuffer.current > 0 && !world.swimming) {
      fall.current = 4.7;
      jumpBuffer.current = 0;
      jumping = true;
    }
    const wet = world.swimming && terrain(world.player.x, world.player.z) < 0;
    if(grounded&&!wet&&fall.current < -10)hurt(health,(-fall.current-10)*4,'Fall');
    fall.current = wet ? 0 : jumping ? 4.7 : grounded ? -0.5 : fall.current + GRAVITY * dt;
    move.y = wet ? 0 : fall.current * dt;

    if(len>0 && !world.swimming){
      const now=performance.now();
      for(const other of peers.values()){
        if(other.mode || other.room!==scene.room || now-other.heard>4200)continue;
        slidePast(world.player,move,other,town().me?.space?1.65:.77);
      }
    }
    c.computeColliderMovement(collider.current, move);
    const done = c.computedMovement();
    const next = { x: p.x + done.x, y: p.y + done.y, z: p.z + done.z };
    // nothing is below ground: never sink into it (also holds you up before a tile's ground loads)
    const station=walkPlatform(next,world.player,HALF_HEIGHT+RADIUS);
    if(!station){
      shore(next,p,world.swimming);
      const inWater = world.swimming && terrain(next.x, next.z) < 0;
      if(!world.swimming)world.diving=false;
      const swimY=world.diving?Math.min(-.66,Math.max(-5,terrain(next.x,next.z)+.45)):-.66;
      const floor = (inWater ? swimY : groundAt(next.x, next.z,p.y-HALF_HEIGHT-RADIUS)) + HALF_HEIGHT + RADIUS;
      if (inWater) {
        next.y = floor;
        fall.current = 0;
      } else if (next.y < floor) {
        if(fall.current < -10)hurt(health,(-fall.current-10)*4,'Fall');
        next.y = floor;
        fall.current = 0;
      }
      if (jumping) next.y = Math.max(next.y, p.y + 0.12);
    }else{fall.current=0;world.swimming=false}
    b.setNextKinematicTranslation(next);

    // share where you are; indoors means no rain on you
    world.player.set(next.x, next.y - HALF_HEIGHT - RADIUS, next.z);
    world.indoors = !!scene.room || station;
    world.heading = yaw.current;
    world.avatar.copy(world.player);

    // camera at eye height with a soft walking bob
    bob.current += speedNow.current * dt * 5.2;
    const bobY = Math.sin(bob.current * 2) * 0.025 * Math.min(speedNow.current / WALK, 1.5);
    const bobX = Math.cos(bob.current) * 0.015 * Math.min(speedNow.current / WALK, 1.5);
    camera.position.set(next.x + right.x * bobX, next.y + EYE + bobY, next.z + right.z * bobX);
    camera.rotation.set(pitch.current, yaw.current, 0, 'YXZ');
  }, -0.1);

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={start} enabledRotations={[false, false, false]}>
      <CapsuleCollider args={[HALF_HEIGHT, RADIUS]} />
    </RigidBody>
  );
}
