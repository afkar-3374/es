import { dry, site } from './island';
export const wheelGate = site('fair');
export const BAY_X = wheelGate.x - 10,
  BAY_Z = wheelGate.z + 4.5;
export const square = { x: BAY_X, z: BAY_Z + 19 };
export const inBay = (z: number, x: number) => Math.hypot(x - BAY_X, z - BAY_Z) < 85;
type Point = { x: number; z: number };
export function shore(next: Point, prev: Point, allowWater = false) {
  if (allowWater) return;
  if (dry(next.x, next.z)) return;
  if (dry(next.x, prev.z)) next.z = prev.z;
  else if (dry(prev.x, next.z)) next.x = prev.x;
  else {
    next.x = prev.x;
    next.z = prev.z;
  }
}
export const booths = [
  { x: -10, z: 5, title: 'ARCADE', sub: 'Cricket • Football', color: '#ff4665', app: 'Play' },
  { x: 10, z: 5, title: 'CHAYA', sub: 'ചായക്കട', color: '#ff9247', app: 'Market' },
  { x: -17, z: -6, title: 'HOMES', sub: 'വീട്', color: '#039c99', app: 'Map' },
  { x: 23, z: -5, title: 'POSTCARDS', sub: 'Wonder Bay', color: '#b063dc', app: 'Camera' },
  { x: -6, z: -15, title: 'CENTRAL', sub: 'Sparkzz Zity', color: '#2279d9', app: 'District' },
  { x: -28, z: 9, title: 'FISHING', sub: 'Catch a pearl', color: '#3e90eb', app: 'Fishing' },
  { x: 22, z: 14, title: 'CLUBHOUSE', sub: 'What’s on?', color: '#ea488f', app: 'Events' },
];
export const trail = [
  [0, 13],
  [-5, 10],
  [-13, 10],
  [-21, 6],
  [-23, -4],
  [-16, -14],
  [-8, -9],
  [4, -4],
  [13, -4],
  [18, 3],
  [15, 11],
  [6, 15],
];
