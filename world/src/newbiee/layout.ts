// The network keeps the original errand coordinates so in-progress jobs survive.
export const ox = 1480,
  oz = 1700;
export type Pair = [number, number];
export const plazas = [
  { name: 'Sunset Pier', x: -4, z: 57, yaw: 0 },
  { name: 'Orchid Gardens', x: -96, z: 6, yaw: -Math.PI / 2 },
  { name: 'Moon Stage', x: 0, z: -47, yaw: 0 },
  { name: 'Beacon Walk', x: 100, z: 8, yaw: Math.PI / 2 },
];
export const stations = [
  [-20, 62],
  [-101, -14],
  [34, -61],
  [101, 30],
] as Pair[];
export const towers: number[][] = [];
for (let side of [-1, 1]) {
  for (let i = -5; i <= 5; i++) {
    const k = i + 5 + (side + 1) * 6;
    const h = side === -1 ? [26, 47, 32, 53, 38, 86, 40, 62, 29, 43, 28][i + 5] : 22 + ((k * 19) % 38);
    towers.push([i * 21, side * 94, h, 8.6, k]);
  }
  for (let i = -3; i <= 3; i++)
    towers.push([side * 136, i * 23, 19 + (((i + 5) * 11) % 33), 9, 23 + i + (side + 1) * 4]);
}
export const kiosks: [number, number, string][] = [
  [22, 61, 'CLOUD TEA'],
  [54, 61, 'SOL STUDIO'],
  [-60, 61, 'PIER MARKET'],
  [-44, -61, 'SOUND LAB'],
  [44, -61, 'ARCADE'],
  [70, -61, 'MOON POST'],
  [-103, 25, 'BLOOM'],
  [105, -25, 'SUNDAE'],
];
export const palms: Pair[] = [];
for (const s of [-1, 1]) {
  for (const x of [-78, -63, -37, -24, -13, 7, 23, 41, 62, 78]) palms.push([x, s * 42]);
  for (const z of [-31, -15, 16, 30]) palms.push([s * 85, z]);
  for (let i = -5; i <= 5; i++) palms.push([i * 21 + 4, s * 80]);
  for (let i = -3; i <= 3; i++) palms.push([s * 124, i * 22]);
}
export const benches: Pair[] = [
  [-33, 43],
  [14, 43],
  [50, 43],
  [-56, -43],
  [-13, -43],
  [61, -43],
  [-99, -25],
  [96, 15],
];
export const solids: number[][] = [
  ...[21, -42, 63, -84].map((x) => [x, 83, 6.8, 2.4]),
  ...towers.map(([x, z, , r]) => [x, z, r, r]),
  ...kiosks.map(([x, z]) => (Math.abs(x) > 90 ? [x, z, 3, 5] : [x, z, 5, 3])),
  ...palms.map(([x, z]) => [x, z, 0.88, 0.88]),
  ...benches.map(([x, z]) => [x, z, 1.7, 0.5]),
  [89, -55, 3, 3],
  [-52, 53, 3.5, 3.5],
  [-95, 1, 4, 2],
  [-95, 14, 4, 2],
  [-95, -27, 4, 2],
  ...[32, 52, 72].map((x) => [x, 49, 0.32, 0.32]),
];
export function walkable(x: number, z: number, r = 0.38) {
  if (x >= 145 - r && x < 165 - r && Math.abs(z) < 53 - r)
    return Math.abs(x - 155) > 1.9 || Math.abs(z - Math.round(z / 14) * 14) > 1.8;
  if (!Number.isFinite(x + z) || Math.abs(x) > 145 - r || Math.abs(z) > 104 - r) return false;
  if (Math.abs(x) < 82 + r && Math.abs(z) < 40 + r) return false;
  return !solids.some(([a, b, w, d]) => Math.abs(x - a) < w + r && Math.abs(z - b) < d + r);
}
export function landing(x: number, z: number) {
  for (const radius of [1.45, 2.6, 4.5])
    for (let i = 0; i < 12; i++) {
      const yaw = (i * Math.PI) / 6,
        a = x + radius * Math.sin(yaw),
        b = z + radius * Math.cos(yaw);
      // Frame both avatars side by side while keeping a greeting or punch within reach.
      if (walkable(a, b)) return { x: a, z: b, yaw: yaw - 0.85 };
    }
}
