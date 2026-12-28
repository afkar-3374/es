import { scene as townScene } from '../town/client';
import { world } from './state'
import * as THREE from 'three';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { taps, ui, type Interactable } from './interact';
import { isTouch } from '../player/input';

/** Finds what you're aiming at or tapping, and uses it. */
export function Interactor() {
  const { camera, scene, gl } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const centre = useMemo(() => new THREE.Vector2(0, 0), []);
  const frame = useRef(0);
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { esScene: scene, esCamera: camera, esTHREE: THREE });
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { esPick: (x = 0, y = 0) => pick(new THREE.Vector2(x, y))?.label ?? null });

  const pick = useCallback((ndc: THREE.Vector2): Interactable | null => {
    if(world.freeCam)return null;
    if (townScene.preview && townScene.framingHome) return null;
    // The follow camera moves after the walker updates its eye position.
    // Refresh the transform before picking, since rendering happens later.
    camera.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const follow = !world.seat && Math.hypot(camera.position.x-world.player.x,camera.position.z-world.player.z)>1
    ray.far = follow?11.5:8;
    for (const hit of ray.intersectObjects(scene.children, true)) {
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.interact) o = o.parent;
      const item = o?.userData.interact as Interactable | undefined;
      if (item) {
       const reach=follow?Math.hypot(hit.point.x-world.player.x,hit.point.y-world.player.y-1.65,hit.point.z-world.player.z):hit.distance
       return reach <= (item.reach ?? 4.5) ? item : null
      }
      // the first solid thing in the way blocks the rest
      if ((hit.object as THREE.Mesh).isMesh && !(hit.object as THREE.Mesh).userData.seeThrough) {
        const m = (hit.object as THREE.Mesh).material as THREE.Material;
        if (!m.transparent) return null;
      }
    }
    return null;
  }, [camera, scene, ray]);

  // Touch picks must use the last rendered camera. Between frame callbacks
  // the player camera can temporarily be inside the local avatar.
  useEffect(()=>{
    const tap=(e:Event)=>{
      const {x,y}=(e as CustomEvent<{x:number;y:number}>).detail;
      const target=pick(new THREE.Vector2(x,y));
      if(!ui.get().riding || (world.seat?.metro&&target?.label==='Sit'))target?.onUse();
    };
    window.addEventListener('town-touch-use',tap);
    return ()=>window.removeEventListener('town-touch-use',tap);
  },[pick]);
  // Resolve unlocked vehicle clicks against the frame the player actually clicked,
  // before the canvas captures the mouse and the camera starts turning.
  useEffect(() => {
    if (isTouch) return;
    const canvas = gl.domElement;
    function click(e: MouseEvent) {
      const boarding = ui.get().boarding;
      if (!boarding || document.pointerLockElement) return;
      const rect = canvas.getBoundingClientRect();
      const target = pick(new THREE.Vector2(2 * (e.clientX - rect.left) / rect.width - 1, 1 - 2 * (e.clientY - rect.top) / rect.height));
      if (target !== boarding) return;
      e.stopPropagation();
      boarding.onUse();
    }
    canvas.addEventListener('click', click);
    return () => canvas.removeEventListener('click', click);
  }, [gl, pick]);

  useFrame(() => {
    if(world.freeCam){taps.length=0;return;}
    // desktop: show what's under the crosshair (a few times a second is enough)
    const riding = !!ui.get().riding;
    // a ray through the whole town is not free: ten times a second is plenty for a hint
    const now = performance.now();
    if (!isTouch && now - frame.current > 100) {
      frame.current = now;
      ui.setHover(riding || townScene.phone ? null : pick(centre)?.label ?? null);
    }
    while (taps.length) {
      const t = taps.shift()!;
      if (riding && !world.seat?.metro) continue;
      const target=pick(new THREE.Vector2(t.x,t.y));
      if(!riding || target?.label==='Sit')target?.onUse();
    }
  });
  return null;
}
