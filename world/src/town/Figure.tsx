import {framing} from "./Lens";
import { crossingLift } from '../town/RoadNetwork';
import * as T from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { sculpt } from '../newbiee/character';
const skip=()=>{};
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
