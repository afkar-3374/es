import {framing} from "./Lens";
import { crossingLift } from '../town/RoadNetwork';
import * as T from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Toys } from './Toys';
import { ride } from '../world/ride';
import { cushion,enclosed } from '../world/seating';
import { peers } from '../net/net';
import { world } from '../world/state';
import { me } from '../net/net';
import { plots, scene, useTown } from './client';
import { ui } from '../world/interact';
import { useRapier } from '@react-three/rapier';
import { typing } from '../player/input';
import { terrain } from './island';

const tops = ['#1488e4', '#23916d', '#9d5ccb', '#f4b521', '#ff5b58', '#254d98', '#eb6088', '#55ccc4'];
const pants = ['#25345a', '#523435', '#303b67', '#fff3d9', '#253455', '#2b3752', '#ffbf48', '#794aba'];
const skip = () => {};
// Local +Z is forward. The mesh is split at the shoulders and hips for movement.
function sculpt(i: number) {
  // Appearance is a compact, server-validated set of part indices. Existing
  // eight outfit IDs remain visually compatible with older resident saves.
  const skin = ['#c87a4c', '#90482d', '#df925d', '#b26338'][(i >> 3) % 4],
    hair = ['#302138', '#703e2d', '#171b26', '#d5a248'][(i >> 5) % 4];
  const face = (i >> 9) & 3,
    hairStyle = (i >> 11) & 3;
  const eyes = new Toys(), mouth = new Toys(), body = new Toys(),
    leg = new Toys(),
    shin = new Toys(),
    arm = new Toys(), forearm=new Toys();
  const outfit = i & 7;
  const wrap=(i>>15)&3,beard=(i>>17)&3;
  const fabric=wrap===3?'#147680':'#fff5dc';
  const party=!!(i & (1<<20));
  const shirt = party?'#18234d':tops[outfit],
    hem = wrap?fabric:pants[outfit],
    cream = '#fff1cd';
  body.drum(shirt, 0, 0.93, 0, 0.25, 0.58, 0.93, 10);
  body.puff(shirt, 0, 1.16, 0, 0.28, 0.12, 0.22, true);
  if(party){
    body.drum('#ffbd46',0,.81,0,.255,.09,1,12);
    for(let n=-1;n<=1;n++)body.puff('#ffe176',n*.13,1.09,.23,.049,.054,.033);
    body.drum('#ffbc4b',0,1.98,0,.24,.38,.05,10);
    body.puff('#7afee4',0,2.19,0,.07);
  }
  body.drum(skin, 0, 1.26, 0, 0.117, 0.16);
  body.puff(skin, 0, 1.52, 0, [0.35, 0.39, 0.33, 0.37][face], [0.362, 0.33, 0.39, 0.35][face], 0.346, true);
  body.puff(skin,0,1.465,.34,.036,.032,.035,true);
  body.puff(hair, 0, 1.7, -0.074, [0.393, 0.42, 0.37, 0.39][face], 0.296, 0.379, true);
  for (const side of [-1, 1]) {
    body.puff(skin, side * 0.326, 1.5, 0, 0.067, 0.083, 0.065, true);
    body.puff(hair, side * 0.278, 1.655, 0.053, 0.09, 0.16, 0.14, true);
    body.puff('#cf805e',side*.355,1.495,.046,.029,.044,.018,true);
    eyes.puff('#fff7e7',side*.13,0,.291,.052,.068,.024,true);
    eyes.puff('#241c39', side * 0.126, 0, 0.302, 0.036, 0.061, 0.028, true);
    eyes.puff('#fffdf7', side * 0.12, .025, 0.322, 0.014);
    body.puff('#f87a69', side * 0.204, 1.442, 0.246, 0.041, 0.023, 0.02);
    mouth.bar('#7b353c', [side * .055, .022, .324], [0, 0, .323], .012);
    body.bar(hair,[side*.087,1.61,.321],[side*.165,1.601,.298],.012);
    body.bar(cream, [side * 0.116, 1.22, 0.18], [0, 1.117, 0.237], 0.024);
  }
  for (let j = 0; j < 5; j++) body.puff(hair, (j - 2) * 0.113, 1.743 + 0.056 * Math.sin(j), 0.225, 0.121, 0.109, 0.102, true);
  if (hairStyle === 1) {
    body.puff(hair, 0, 1.52, -0.35, 0.15, 0.31, 0.19, true);
    body.puff(hair, 0, 1.25, -0.4, 0.2, 0.3, 0.18, true);
  } else if (hairStyle === 2) {
    body.puff(hair, 0, 1.93, -0.2, 0.23, 0.21, 0.24, true);
    body.puff(hair, -0.34, 1.48, -0.12, 0.12, 0.35, 0.15, true);
    body.puff(hair, 0.34, 1.48, -0.12, 0.12, 0.35, 0.15, true);
  } else if (hairStyle === 3) {
    body.puff(hair, 0.33, 1.42, -0.12, 0.14, 0.48, 0.17, true);
    body.puff(hair, -0.33, 1.42, -0.12, 0.14, 0.48, 0.17, true);
  }
  if (!wrap && !(i>>19) && (outfit === 0 || outfit === 4)) {
    body.puff(hem, 0, 1.826, -0.02, 0.41, 0.223, 0.406, true);
    body.puff(shirt, 0, 1.788, 0.3, 0.34, 0.044, 0.308, true);
  }
  if (!wrap && (outfit === 2 || outfit >= 6)) {
    body.puff(hair, 0, 1.49, -0.234, 0.387, 0.51, 0.224, true);
    body.puff(shirt, 0.271, 1.786, 0.158, 0.11, 0.09, 0.078);
    body.drum(shirt, 0, 0.709, 0, 0.364, 0.423, 0.63, 12);
  }
  if (outfit === 3 || outfit === 6) body.drum(cream, 0, 0.555, 0, 0.3, 0.12, 0.94);
  if (outfit === 1 || outfit === 5) body.box(cream, 0, 0.926, 0.231, 0.239, 0.399, 0.056);
  if (((i >> 7) & 3) === 1) body.puff('#f6d447', 0, 1.9, 0, 0.39, 0.065, 0.39, true); // cap
  if (((i >> 7) & 3) === 2) {
    body.bar('#e6c170', [-0.31, 1.55, 0.24], [-0.13, 1.55, 0.32], 0.025);
    body.bar('#e6c170', [0.13, 1.55, 0.32], [0.31, 1.55, 0.24], 0.025); // glasses
  }
  if (((i >> 7) & 3) === 3) body.puff('#ff79b7', 0.31, 1.75, 0.12, 0.1, 0.1, 0.07, true); // flower clip
  if(i & (1<<19))for(let j=-3;j<=3;j++)body.puff(hair,j*.094,1.81+.018*j,.18,.13,.147,.145,true);
  if(beard){
    for(const side of [-1,1]){
      body.bar(hair,[0,1.478,.354],[side*.144,1.438,.322],.028,1.4);
      if(beard>1)body.bar(hair,[side*.271,1.482,.163],[side*.115,1.317,.243],.056,1.44);
    }
    if(beard>1)body.puff(hair,0,1.306,.216,.214,beard===3?.175:.091,.129,true);
  }
  if(wrap){
    body.drum(fabric,0,.665,0,.282,.19,.94);
    body.drum('#d5a135',0,.735,0,.277,.038);
    if(wrap===2){
      body.bar(fabric,[-.244,1.22,.137],[.178,.718,.195],.105);
      body.bar('#daae45',[-.212,1.26,.233],[.212,.76,.283],.024);
      body.box(fabric,-.224,.86,-.22,.21,.74,.1);
    }
  }
  const detail = (i >> 13) & 3;
  for (const side of [-1, 1]) {
    if (detail === 1) {
      body.puff(hem,side*.37,1.51,0,.085,.125,.115,true);
      body.puff('#61f6e0',side*.44,1.51,0,.025,.071,.071);
      body.bar(hem,[side*.384,1.52,0],[side*.33,1.88,0],.035);
      body.bar(hem,[side*.33,1.88,0],[0,2.012,0],.035);
    }
    if (detail === 2) {
      body.bar('#f3424b',[side*.19,1.23,.12],[0,1.15,.27],.059);
      body.bar('#f3424b',[side*.16,1.22,.08],[side*.24,.68,-.49],.082);
    }
    if (detail === 3) {
      body.bar(cream,[side*.22,1.16,.13],[0,.98,.25],.036);
      arm.drum(cream,0,-.192,0,.112,.05);
    }
  }
  if (detail===2) body.box('#f3424b',0,.76,-.48,.51,.17,.075);
  body.puff('#ffda4c', -0.126, 1.063, 0.205, 0.05, 0.062, 0.032);
  body.box(hem, 0, 0.994, -0.248, 0.388, 0.414, 0.22);
  body.box(shirt, 0, 0.948, -0.37, 0.308, 0.17, 0.034);
  body.box(cream, 0, 1.012, -0.39, 0.313, 0.022, 0.035);
  leg.bar(hem, [0,0,0], [0,-.31,0], .123,.91,10);
  shin.puff(hem,0,0,0,.11);
  shin.bar(hem,[0,0,0],[0,-.26,0],.11,.89,10);
  if(wrap){
    leg.drum(fabric,0,-.14,0,.158,.36,.96,10);
    shin.drum(fabric,0,-.105,0,.16,.283,.97,10);
    shin.drum('#d2a03e',0,-.226,0,.162,.037,1,10);
    if(wrap===3)for(let k=0;k<4;k++){
      leg.drum('#7accc2',0,-.065*k,0,.16,.012);
      leg.box('#7accc2',.032,-.145,.151,.015,.31,.012);
      shin.drum('#7accc2',0,-.06*k,0,.162,.013);
    }
  }
  shin.puff(cream, 0, -0.293, 0.044, 0.134, 0.119, 0.196, true);
  shin.box(shirt, 0, -0.331, 0.046, 0.236, 0.068, 0.32);
  arm.bar(shirt, [0, 0, 0], [0, -0.31, 0], 0.112, 0.89, 10);
  forearm.bar(skin, [0, 0, 0], [0, -0.209, 0.047], 0.087, 0.86, 10);
  forearm.puff(skin, 0, -0.20, 0.047, 0.096, 0.113, 0.096, true);
  const root = new T.Group(),
    material = new T.MeshLambertMaterial({ vertexColors: true });
  function part(g: T.BufferGeometry, x: number, y: number) {
    const m = new T.Mesh(g, material);
    m.castShadow = true;
    m.raycast = skip;
    m.position.set(x, y, 0);
    root.add(m);
    return m;
  }
  // Scale the head about its neck pivot, keeping expressions aligned.
  const torso=part(body.bake().translate(0,-.702,0),0,.702);
  const gaze = part(eyes.bake(),0,1.517-.702);
  const smile = part(mouth.bake(),0,1.407-.702);
  const pos=torso.geometry.attributes.position;
  for(let k=0;k<pos.count;k++){
    const y=pos.getY(k);
    if(y>.56)pos.setXYZ(k,pos.getX(k)*.86,.56+(y-.56)*.86,pos.getZ(k)*.86);
  }
  for(const feature of [gaze,smile]){
    feature.position.y=.56+(feature.position.y-.56)*.86;
    feature.scale.setScalar(.86);
  }
  const drops = new Toys();
  for (const side of [-1,1]) drops.puff('#68d9ff',side*.11,0,.276,.019,.038,.017,true);
  const tears=part(drops.bake(),0,gaze.position.y);
  tears.visible=false;
  torso.add(gaze,smile,tears);
  const blinkOffset = Math.random()*4;
  const a = arm.bake(), fore=forearm.bake(),
    l = leg.bake();
  const lower=shin.bake();
  const limbs = [-1,1].map(side=>{
    const thigh=part(l,.127*side,.702), calf=part(lower,0,-.31);
    thigh.add(calf);
    const sleeve=part(a,.295*side,.418);
    const elbow=part(fore,0,-.31);
    sleeve.add(elbow);
    torso.add(sleeve);
    return {side,arm:sleeve,leg:thigh,calf,elbow};
  });
  let phase = 0, previous="", age=0;
  return {
    root,
    dispose() {
      for(const geo of [torso.geometry,gaze.geometry,smile.geometry,tears.geometry,l,a,lower,fore]) geo.dispose();
      material.dispose();
    },
    pose(dt: number, speed: number, sit: boolean, gesture: string, mount = '', reaction?: { brace: number; tuck: number }) {
      if(sit) gesture='';
      const saddle=mount==='bike'||mount==='cycle';
      torso.rotation.x=saddle?(mount==='bike'?.68:.42):0;
      const t = performance.now() * 0.008;
      age=gesture===previous ? age+dt : 0;
      previous=gesture;
      const cry=gesture==='Cry', laugh=gesture==='Laugh', jab=gesture==='Punch', hit=gesture==='Recoil';
      const strike=Math.sin(Math.min(1,age/.54)*Math.PI)**2;
      const flinch=Math.sin(Math.min(1,age/.5)*Math.PI);
      tears.visible=cry;
      if(cry)tears.position.y=gaze.position.y-.038-(age*0.29)%.115;
      const dance = gesture === 'Dance';
      const sleeping = gesture === 'Sleep';
      const happy = laugh || dance || gesture==='Love' || gesture.startsWith('Wave') || gesture.startsWith('High');
      const blink = (t/8 + blinkOffset) % 4.3;
      gaze.scale.y = .86*(sleeping ? .13 : Math.min(happy ? .8 : 1, .14+Math.abs(blink-.09)*10));
      smile.scale.set(happy ? 1.17 : .86, happy ? 1.5 : .86, .86);
      torso.rotation.z = dance ? Math.sin(t)*.17 : happy ? -.07 : 0;
      torso.rotation.y = sit || sleeping ? 0 : dance ? .28*Math.cos(t) : Math.min(speed*.022,.115)*Math.sin(phase);
      if(laugh || cry){
        const shake=Math.sin(age*(cry?15:20));
        torso.rotation.x=cry?.23+.045*shake:-.12+.12*shake;
        torso.rotation.z=.06*Math.sin(age*5);
        gaze.scale.y=.19;
        smile.scale.y=cry?-1.22:2.3+.6*shake;
      }
      if(jab)torso.rotation.y=-.43*strike;
      if(hit)torso.rotation.x=-.42*flinch;
      if (reaction) {
        torso.rotation.x += .48 * reaction.tuck - .22 * reaction.brace;
        gaze.scale.y *= 1 - .8 * reaction.tuck;
      }
      phase += dt * Math.min(13, speed * 3.3);
      const movement = Math.sin(phase) * Math.min(speed * 0.34, 0.75);
      if (!sit && !sleeping && !gesture && !reaction) {
        const breath=Math.sin(t*.38);
        torso.rotation.x+=.014*breath+Math.min(.16,speed*.023);
        torso.rotation.z+=movement*.052;
        torso.scale.y=1+.006*breath;
      } else torso.scale.y=1;
      root.position.y = sleeping ? -0.72 : sit ? -.58 : Math.abs(movement) * 0.08 + 0.01 * Math.sin(t * 0.4);
      root.rotation.z = sleeping ? Math.PI / 2 : 0;
      for (const limb of limbs) {
        const { side, arm, leg, calf } = limb;
        leg.position.x=side*(saddle?.29:.127);
        calf.rotation.x=sit?(saddle?1.52:1.38):sleeping?0:Math.max(0,-side*movement)*.68;
        leg.rotation.x = sleeping ? side * 0.24 : sit ? (saddle?-.97:-1.48) : dance ? side * Math.sin(t) * 0.45 : gesture === 'Swim' ? side * Math.sin(t * 1.8) * 0.55 : side * movement;
        arm.rotation.x = sleeping ? -0.15 : sit ? (saddle?-1.65:mount?-1.19:-.65) : dance ? -0.42 : gesture === 'Swim' ? Math.sin(t * 1.8 + side) * 0.5 : movement * -side;
        arm.rotation.z = sleeping ? side * 1.8 : side * 0.11;
        limb.elbow.rotation.x=sit||sleeping||reaction?0:
          jab&&side===1?-.91*(1-strike):dance?-.53+.24*Math.sin(t+side):
          gesture?0:-.08-Math.min(.93,speed*.135)+side*.23*movement;
        arm.scale.y=mount==='bike'?1.28:mount==='cycle'?1.1:1;
        if(cry){arm.rotation.x=-2.45+.07*Math.sin(age*12);arm.rotation.z=-side*.36}
        if(laugh){arm.rotation.x=-.69+.11*Math.sin(age*20);arm.rotation.z=-side*.55}
        if(jab){
          arm.rotation.x=side===1?-.54-1.06*strike:-.93;
          arm.rotation.z=-side*.33;
          if(side===1)arm.scale.y=1+.23*strike;
        }
        if(hit){arm.rotation.z=side*(.18+.8*flinch);arm.rotation.x=-.45*flinch}
        if (reaction) {
          const { brace, tuck } = reaction;
          arm.rotation.x -= (1.48 + side * .35) * brace + tuck * .44;
          arm.rotation.z += side * (.48 + side * .22) * brace;
          leg.rotation.x -= (.58 + side * .54) * tuck;
          calf.rotation.x += (1.05 + side * .36) * tuck;
        }
        if (gesture === 'Eat' && side === 1) { arm.rotation.x = -2.35 + Math.sin(t * 2) * 0.12; arm.rotation.z = -0.35; }
        if(gesture==='Love'){arm.rotation.x=-1.32;arm.rotation.z=-side*.67}
        if (dance || gesture.startsWith('High')) arm.rotation.z = side * (2.38 + Math.sin(t) * 0.47);
        if (side === -1 && gesture.startsWith('Wave')) arm.rotation.z = -2.59 + Math.sin(t * 2) * 0.41;
        if (side === -1 && gesture.startsWith('Hand')) arm.rotation.x = -1.45 + 0.18 * Math.sin(t);
      }
    },
  };
}
export function useFigure(look: number) {
  const model = useMemo(() => sculpt(look), [look]);
  useEffect(() => () => model.dispose(), [model]);
  return model;
}
export function changeView() {
  scene.view = scene.view === 'first' ? 'follow' : 'first';
  ui.toast(scene.view === 'first' ? 'First person' : 'Follow camera');
}
export function LocalFigure() {
  const s = useTown(),
    model = useFigure((s.me?.look ?? me.look) | (s.me?.adventure?.party ? 1<<20 : 0));
  const boom=useRef(0);
  const ref = useRef<T.Group>(null),
    last = useRef(new T.Vector3());
  const { world: physics, rapier } = useRapier();
  const forward = useMemo(() => new T.Vector3(), []);
  const ray = useMemo(() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), [rapier]);
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (!typing(e) && e.code === 'KeyG' && !e.repeat && !scene.phone) changeView();
    }
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  useFrame(({ camera }, dt) => {
    const g = ref.current!,
      p = world.player,
      view = ui.get();
    const seat=world.seat, shared=peers.get(scene.driver)?.vehicle;
    if(seat?.service==="Regional"){g.visible=false;return}
    g.scale.setScalar(1);
    if(shared?.ridden || (seat && !seat.attraction)){
      const kind=shared?.ridden?shared.kind:seat?.transport?.kind;
      const bench=!kind&&!seat?.wheel;
      g.visible=kind ? !enclosed(kind) && (!!shared?.ridden||ride.view!=='seat') :
        bench ? !scene.room && !world.indoors && scene.view!=='first' : ride.wheelView!=='cabin';
      if(!g.visible)return;
      g.position.copy(world.avatar);
      g.rotation.y=(seat?.yaw??world.heading)+Math.PI;
      g.scale.setScalar(kind?cushion(kind,true)[3]:seat?.scale??1);
      model.pose(dt,0,true,'');
      if(bench && seat){
        const a=camera.rotation.y;
        camera.position.set(seat.eye.x+3*Math.sin(a),seat.eye.y+1.1,seat.eye.z+3*Math.cos(a));
        camera.lookAt(seat.eye);
      }
      return;
    }
    const selfie = scene.selfie && scene.phone;
    const follow = scene.view !== 'first';
    g.visible =
      !!(selfie || follow || framing()) &&
      !(
        scene.room ||
        world.indoors ||
        (world.freeCam && !framing()) ||
        world.riding ||
        world.seat ||
        scene.driver ||
        view.drink ||
        view.carrying ||
        world.dismountAt
      );
    const speed = last.current.distanceTo(p) / Math.max(dt, 0.001);
    last.current.copy(p);
    // Give even a tall apartment a clear establishing view. The first look
    // or step hands the camera back to the normal on-foot controls.
    if(world.diving&&world.swimming&&p.y<-1.5){g.visible=false;return}
    if (scene.preview && scene.framingHome && !world.dismountAt && !world.seat && !world.riding && !selfie) {
      const lot = plots[scene.preview - 1];
      const height = scene.previewStyle === 'Apartment' ? 13.5 :
        ['Mansion', 'Modern villa', 'Treehouse'].includes(scene.previewStyle) ? 7.4 : 5.2;
      const aspect = camera instanceof T.PerspectiveCamera ? camera.aspect : 1;
      const distance = Math.max(15, height * 1.55, scene.previewStyle === 'Treehouse' ? 18 : 0, 11 / aspect);
      camera.position.set(lot.x + 0.3 * distance, height * 0.63 + 3, lot.z + distance);
      camera.lookAt(lot.x, height * 0.46, lot.z + 1);
      g.visible = false;
      return;
    }
    if (!g.visible) return;
    const gesture = performance.now() < scene.until ? scene.gesture : '';
    const t = performance.now() * 0.008;
    model.pose(dt, speed, !!world.seat, world.swimming && terrain(world.player.x, world.player.z) < 0 ? 'Swim' : gesture);
    g.position.copy(p);
    if (!world.seat && !world.swimming) g.position.y += crossingLift(p.x, p.z);
    g.rotation.y = world.heading + Math.PI;
    if (gesture === 'Dance') {
      g.position.y += Math.abs(Math.sin(t)) * 0.19;
      g.rotation.y += Math.cos(t) * 0.6;
    }
    if(framing())return;
    if (selfie) {
      camera.position.set(p.x - Math.sin(world.heading) * 2, p.y + 1.71, p.z - Math.cos(world.heading) * 2);
      camera.lookAt(p.x, p.y + 1.11, p.z);
    } else {
      // Keep the reticle on the same nearby target as the first person camera.
      const pitch = camera.rotation.x;
      camera.rotation.x = T.MathUtils.clamp(pitch - 0.28, -1.25, 0.24);
      camera.getWorldDirection(forward).multiplyScalar(-4.45);
      forward.y += 0.65;
      const back = forward.length();
      Object.assign(ray.origin, camera.position);
      Object.assign(ray.dir, forward.normalize());
      // The eye starts inside the walker. Ignore its capsule while testing walls.
      let length = back;
      physics.intersectionsWithRay(ray, back + 0.18, true, (hit) => {
        if (hit.collider.handle !== world.walker?.handle && hit.timeOfImpact > 0.001) length = Math.min(length, hit.timeOfImpact - 0.18);
        return true;
      });
      // Retract immediately at a wall. Ease back out when it clears.
      if(length<boom.current||!boom.current)boom.current=length;
      else boom.current+=(length-boom.current)*(1-Math.exp(-dt*9));
      length=boom.current;
      if (length < 2.4) {
        camera.rotation.x = pitch;
        g.visible = false;
      } else camera.position.addScaledVector(forward, length);
    }
  });
  return (
    <group name="TownExplorer" ref={ref} visible={false}>
      <mesh raycast={skip} rotation-x={-Math.PI / 2} position-y={0.024} scale={[1,.68,1]}>
        <circleGeometry args={[0.46, 24]} />
        <meshBasicMaterial transparent opacity={0.22} color="#162236" depthWrite={false} />
      </mesh>
      <primitive object={model.root} />
    </group>
  );
}
