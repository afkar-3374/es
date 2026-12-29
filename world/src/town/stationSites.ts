import { centralGate } from './island.ts';
import { site } from './rail.mjs';

// Offsets from district landmarks, not the road junction used by taxis.
// All doors face south. Keep the main north-south and east-west paths clear.
const offsets: Record<string, [number, number]> = {
  market: [14, -3],
  palm: [-17, 14],
  fort: [-22, 0],
  beach: [10, -8],
  fair: [-7, 22],
  harbour: [7, -7],
  airport: [7, -7],
  valley: [7, -7],
  forest: [-7, 6],
  falls: [7, 6],
  adventure: [7, -7],
  hills: [7, -7],
  neon: [7, 6],
  sports: [7, -7],
  turbo: [-7, 6],
  secret: [7, 6],
  electro: [7, -7],
  skyline: [-13, 6],
  aurora: [14,6],
  orbit: [13, 6],
  lantern: [-13, 6],
};
export function gatePosition(id: string) {
  if (id === 'central') return centralGate;
  const d = site(id),
    [dx, dz] = offsets[id];
  return { x: d.x + dx, z: d.z + dz };
}
export function gateExit(id: string) {
  const d = gatePosition(id);
  return { x: d.x, z: d.z + 5.4, yaw: 0 };
}
export function insideGate(id: string, p: { x: number; z: number }) {
  const d = gatePosition(id);
  return Math.abs(p.x - d.x) < 1.32 && Math.abs(p.z - d.z) < 2.15;
}
