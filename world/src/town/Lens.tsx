import { useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { scene, phone } from './client';
import { ground } from './island';
import './lens.css';

const modes = ['Photo', 'Cinematic', 'Drone','Sky tour'] as const;
type Mode = (typeof modes)[number];
const view = { at: new Vector3(), yaw: 0, pitch: 0 };
let mode: Mode | null = null,
  bearing = 0,
  elevation = 0,
  range = 0;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const framing = () => world.freeCam === view;
function select(next: Mode | null) {
  if (!next) {
    if (framing()) world.freeCam = null;
  } else {
    world.freeCam = view;
    document.exitPointerLock?.();
    bearing = world.heading + (next === 'Photo' ? Math.PI : 0);
    range = next==='Sky tour'?42:next === 'Drone' ? 26 : next === 'Cinematic' ? 7 : 3.2;
    elevation = next === 'Drone' ? 0.82 : 0.14;
    if(next==='Sky tour'){bearing=0;elevation=.34}
  }
  mode = next;
  window.dispatchEvent(new Event('town-lens'));
}
export function LensMenu() {
  if (scene.room || world.indoors || world.riding || world.seat || scene.driver || world.freeCam || scene.preview)
    return null;
  return (
    <div className="lens-menu">
      <button
        onClick={() => {
          scene.view = scene.view === 'first' ? 'follow' : 'first';
          phone('');
        }}
      >
        {scene.view === 'first' ? 'Follow camera' : 'First person'}
      </button>
      {modes.filter(m=>m!=='Sky tour'|| Math.hypot(world.player.x-1480,world.player.z-1760)<165).map((m) => (
        <button
          key={m}
          onClick={() => {
            phone('');
            select(m);
          }}
        >
          {m} mode
        </button>
      ))}
    </div>
  );
}
export function LensRig() {
  useFrame(({ camera }, dt) => {
    if (!mode) return;
    if (!framing() || world.riding || world.seat || world.indoors || scene.room || scene.phone || scene.driver) {
      select(null);
      return;
    }
    if(mode==='Sky tour'){
      bearing+=Math.min(dt,.1)*.11
      view.at.set(1450+range*Math.sin(bearing),Math.max(22,16+elevation*29),1752+range*.82*Math.cos(bearing))
      view.yaw=Math.atan2(view.at.x-1480,view.at.z-1622)
      view.pitch=.099
      camera.position.copy(view.at)
      camera.rotation.set(view.pitch,view.yaw,0,'YXZ')
      return
    }
    const p = world.player;
    if (mode === 'Cinematic') bearing += Math.min(0.1, dt) * 0.22;
    const r = range * Math.cos(elevation);
    const x = p.x + r * Math.sin(bearing),
      z = p.z + r * Math.cos(bearing);
    view.at.set(x, Math.max(ground(x, z, p.y) + 0.55, p.y + 1.13 + range * Math.sin(elevation)), z);
    view.yaw = bearing;
    view.pitch = Math.atan2(p.y + 1.13 - view.at.y, r);
    camera.position.copy(view.at);
    camera.rotation.set(view.pitch, bearing, 0, 'YXZ');
  });
  return null;
}
export function LensControls() {
  const [current, set] = useState(mode);
  const [grid, toggle] = useState(true);
  useEffect(() => {
    const update = () => set(mode);
    const key = (e: KeyboardEvent) => {
      if (!mode) return;
      if (e.key === 'Escape') {
        select(null);
        e.stopImmediatePropagation();
      } else if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopImmediatePropagation();
    };
    window.addEventListener('town-lens', update);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('town-lens', update);
      window.removeEventListener('keydown', key, true);
      select(null);
    };
  }, []);
  if (!current) return null;
  function save() {
    const canvas = scene.capture?.();
    if (!canvas) return;
    const a = document.createElement('a');
    a.download = 'Zity-' + Date.now() + '.jpg';
    a.href = canvas.toDataURL('image/jpeg', 0.94);
    a.click();
  }
  const zoom = (k: number) => {
    range = clamp(range * k, 2, current === 'Drone'||current==='Sky tour' ? 78 : 14);
  };
  return (
    <section className="town-lens">
      <div
        className={grid ? 'finder thirds' : 'finder'}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            bearing -= e.movementX * 0.008;
            elevation = clamp(elevation + e.movementY * 0.007, -0.24, 1.49);
          }
        }}
        onWheel={(e) => zoom(e.deltaY > 0 ? 1.1 : 0.91)}
      />
      <span>{current} · Drag to orbit</span>
      <div className="lens-tools">
        <button aria-label="Zoom out" onClick={() => zoom(1.32)}>
          −
        </button>
        <button aria-label="Zoom in" onClick={() => zoom(0.76)}>
          +
        </button>
        <button aria-pressed={grid} onClick={() => toggle(!grid)}>
          Grid
        </button>
        <button onClick={save}>Save JPG</button>
        <button onClick={() => select(null)}>Exit</button>
      </div>
    </section>
  );
}
