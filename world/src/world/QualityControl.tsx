import { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import {renderStats} from './Pacing';
import { useFrame, useThree } from '@react-three/fiber';
import { detail } from './graphics';
import { quality, LEVELS } from './quality';
import { frameBudget, renderScale } from './frameBudget';
import { world } from './state';

/** Keeps the frame rate up: watches it and moves the quality level (in auto mode). */
export function QualityControl() {
  return (
    <>

      <AdaptiveResolution />
      <ShadowPacer />
    </>
  );
}

function AdaptiveResolution() {
  const samples=useRef({elapsed:0,frames:0,good:0});
  const budget = useMemo(frameBudget, []);
  useFrame(({ size, viewport, setDpr, clock }, dt) => {
    if(renderStats.warm||renderStats.cool){detail.pressure=2;return}
    if (document.hidden||renderStats.cap<60) return;
    // A deliberate pause or idle cap is not evidence of GPU pressure.
    if (quality.mode==='auto' && clock.elapsedTime>3) {
      const s=samples.current;
      s.elapsed+=dt;s.frames++;
      if(s.elapsed>3){
        const fps=s.frames/s.elapsed;
        s.good=fps>57?s.good+1:0;
        if(fps<47)quality.step(-1);
        else if(s.good>=3){quality.step(1);s.good=0}
        s.frames=s.elapsed=0;
      }
    }
    const level = quality.level;
    const fast = quality.mode === 'fast';
    // Ignore startup shader compilation when judging sustained movement.
    const pressure = budget(dt, level === 0 && clock.elapsedTime > 2, fast);
    detail.pressure=pressure;
    const base = Math.min(LEVELS[level].dpr, window.devicePixelRatio || 1);
    const scale = level === 0 ? renderScale(size.width, size.height, base, fast, pressure) : base;
    if (Math.abs(viewport.dpr - scale) > 0.005) setDpr(scale);
  });
  return null;
}

/**
 * Shadows barely change from one frame to the next, so they're drawn every few frames (and
 * straight away once you've moved on, since the sun follows you). That's a big saving on
 * every device, and most of the time nobody can tell.
 */
function ShadowPacer() {
  const gl = useThree((s) => s.gl);
  const frame = useRef(0);
  const at = useRef(new THREE.Vector2(Infinity, Infinity));
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    const p = world.player;
    const moved = Math.abs(p.x - at.current.x) + Math.abs(p.z - at.current.y) > (quality.level === 0 ? 1.25 : 0.5);
    if (moved || ++frame.current >= (quality.level === 0 ? 6 : world.riding ? 1 : 2)) {
      frame.current = 0;
      at.current.set(p.x, p.z);
      gl.shadowMap.needsUpdate = true;
    }
  });
  return null;
}
