import * as T from 'three';
import { stations, solids, type Pair } from './layout.ts';
export const stops = ['Sunset Pier', 'Orchid Gardens', 'Moon Stage', 'Beacon Walk'];
const points: Pair[] = [
  stations[0],
  [-46, 52],
  [-62, 19],
  [-85, 6],
  stations[1],
  [-91, -50],
  [-42, -62],
  [0, -65],
  stations[2],
  [79, -49],
  [99, -15],
  stations[3],
  [93, 58],
  [62, 64],
  [15, 62],
];
const path = new T.CatmullRomCurve3(
  points.map(([x, z]) => new T.Vector3(x, 10, z)),
  true,
);
path.arcLengthDivisions = points.length * 64;
const lengths = path.getLengths();
export const total = path.getLength();
export const sample = (u: number) => path.getPointAt(((u % 1) + 1) % 1);
const times = stations.map((s) => lengths[points.indexOf(s) * 64] / total).concat(1);
const span = 24000,
  wait = 8000;
export function schedule(ms: number) {
  const id = Math.floor(ms / span) % 4,
    age = ms % span,
    parked = age < wait;
  const p = Math.max(0, (age - wait) / (span - wait));
  const u = times[id] + (times[id + 1] - times[id]) * p * p * (3 - 2 * p);
  return { id, u, parked, left: Math.ceil(((parked ? wait : span) - age) / 1000), next: (id + 1) % 4 };
}

export const piers = new Set<number>();
for (let j = 0; j < 320; j += 14) {
  const a = sample(j / 320);
  if (stations.some(([x, z]) => Math.hypot(x - a.x, z - a.z) <= 8)) continue;
  if (solids.some(([x, z, w, d]) => Math.abs(x - a.x) < w + 1 && Math.abs(z - a.z) < d + 1)) continue;
  piers.add(j);
  solids.push([a.x, a.z, 1, 1]);
}
for (const [x, z] of stations) for (const s of [-1, 1]) solids.push([x + s * 3, z, 0.4, 1.75]);
