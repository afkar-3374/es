import type { VehicleKind } from './vehicleModels';

// Vehicle space faces +X. Positions are cushion surfaces, never standing feet.
type Cushion = [forward: number, height: number, lateral: number, scale: number];
const seats: Record<VehicleKind, [Cushion, Cushion]> = {
  plane:[[.68,.82,.29,.6],[.68,.82,-.29,.6]],
  yacht:[[0,1.42,.4,.73],[0,1.42,-.4,.73]],
  jetski:[[-.16,.96,0,.8],[-.75,.9,0,.69]],
  jeep:[[0,1,.4,.68],[0,1,-.4,.68]],
  truck:[[2.21,1.31,.41,.72],[2.21,1.31,-.41,.72]],
  police:[[0,.85,.4,.61],[0,.85,-.4,.61]],
  ambulance:[[1.86,1.2,.4,.68],[1.86,1.2,-.4,.68]],
  fire:[[2.4,1.3,.41,.73],[2.4,1.3,-.41,.73]],
  bike: [
    [-0.22, 0.91, 0, 0.83],
    [-0.72, 1.01, 0, 0.76],
  ],
  cycle: [
    [-0.2, 0.995, 0, 0.88],
    [-0.66, 0.84, 0, 0.74],
  ],
  auto: [
    [0.25, 0.87, 0, 0.56],
    [-0.53, 0.88, 0, 0.55],
  ],
  boat: [
    [-0.42, 0.87, 0.32, 0.68],
    [-0.42, 0.87, -0.32, 0.68],
  ],
  car: [
    [-0.05, 0.695, 0.36, 0.52],
    [-0.05, 0.695, -0.36, 0.52],
  ],
  bus: [
    [4.55, 1.42, 0.7, 0.89],
    [3.1, 1.42, -0.7, 0.89],
  ],
  heli: [
    [0.83, 0.8, 0.35, 0.7],
    [0.83, 0.8, -0.35, 0.7],
  ],
};
export function cushion(kind: VehicleKind, passenger = false) {
  return seats[kind][passenger ? 1 : 0];
}
export function enclosed(kind: VehicleKind) {
  return !['auto','bike','cycle','boat','jetski'].includes(kind);
}
export function cabinSeat(n: number, boat: boolean): Cushion {
  return boat
    ? [n % 2 ? -0.32 : 0.32, 0.87, n > 2 ? 0.42 : -0.36, 0.67]
    : [n % 2 ? -0.48 : 0.48, 0.72, n > 2 ? 0.56 : -0.56, 0.79];
}
