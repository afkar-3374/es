import { useSyncExternalStore } from 'react';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { scene, phone } from './client';
import { move, travelAllowed } from './travel';
import { ground } from './island';
import { gateExit, insideGate } from './stationSites';
import { ui } from '../world/interact';
import { atStation, railRide } from './metroRide';
import { platformAt, landingAt, site, type Track } from './rail.mjs';
import { floorHeight } from './railGeometry';

export type AccessMode = 'Lift' | 'Escalator';
export type Passage = {
  mode: AccessMode;
  id: string;
  track: Track;
  up: boolean;
  exit: boolean;
  stage: 'enter' | 'moving' | 'leave' | 'leaving';
  start: number;
  duration: number;
  camera: NonNullable<typeof world.freeCam>;
};
let active: Passage | null = null;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const usePassage = () => useSyncExternalStore(subscribe, () => active);
export function access(id: string, track: Track, mode: AccessMode, exit = false) {
  if (active || railRide.boarding || !travelAllowed() || !atStation(id) || ![track.a, track.b].includes(id)) return;
  const here = platformAt(world.player);
  if (exit ? here?.t.id !== track.id : here?.t.id === track.id) return;
  if (here && !landingAt(world.player)) {
    phone('');
    ui.toast('Walk to the centre exit opposite the platform sign');
    return;
  }
  if (!here && !insideGate(id, world.player)) {
    phone('');
    ui.toast('Walk inside the marked entrance first');
    return;
  }
  const street = site(id);
  const level = ground(street.x, street.z);
  const camera = { at: new Vector3(), yaw: 0, pitch: 0 };
  active = {
    id,
    track,
    mode,
    exit,
    stage: 'enter',
    camera,
    start: performance.now(),
    duration: mode === 'Lift' ? 3400 : 4000,
    up: (exit ? level : track.y) > (here?.t.y ?? level),
  };
  phone('');

  listeners.forEach((fn) => fn());
}
export function finish(ride: Passage, cancel = false) {
  if (ride !== active) return;
  active = null;
  if (world.freeCam === ride.camera) world.freeCam = null;
  listeners.forEach((fn) => fn());
  const { id, track: t, exit } = ride;
  if (cancel || scene.room || !atStation(id)) return;
  if (exit) {
    const d = gateExit(id);
    move(d.x, ground(d.x, d.z) + 0.2, d.z, Math.PI);
  } else {
    const u = id === t.a ? 0 : t.length;
    move(t.x + u * t.c + 4.65 * t.s, t.y + floorHeight, t.z - u * t.s + 4.65 * t.c, t.yaw, -0.08);
  }
}

export function stepInto(ride: Passage) {
  if (active !== ride || !['enter', 'leave'].includes(ride.stage)) return;
  ride.stage = ride.stage === 'enter' ? 'moving' : 'leaving';
  ride.start = performance.now();
}
