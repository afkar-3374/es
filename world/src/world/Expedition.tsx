import { useMemo } from 'react';
import { Toys } from '../town/Toys';
import type { VehicleKind } from './vehicleModels';

export const marine = (k: string) => ['boat', 'yacht', 'jetski'].includes(k);
export const airborne = (k: string) => k === 'heli' || k === 'plane';
export const expedition = {
  plane: {
    name: 'Island plane',
    emoji: '🛩️',
    half: [3.1, 1, 3.4] as [number, number, number],
    eye: [1.85, 1.6, 0] as [number, number, number],
    top: 55,
    accel: 9,
    turn: 0.72,
  },
  jetski: {
    name: 'Jet ski',
    emoji: '🌊',
    half: [1.24, 0.54, 0.48] as [number, number, number],
    eye: [0.87, 1.39, 0] as [number, number, number],
    top: 23,
    accel: 6,
    turn: 1.65,
  },
  yacht: {
    name: 'Motor yacht',
    emoji: '🛥️',
    half: [3.6, 1.12, 1.29] as [number, number, number],
    eye: [1.65, 2.24, 0.41] as [number, number, number],
    top: 14,
    accel: 2,
    turn: 0.57,
  },
  jeep: {
    name: 'Trail 4×4',
    emoji: '🏞️',
    half: [2.1, 0.96, 0.98] as [number, number, number],
    eye: [1.8, 1.66, 0.38] as [number, number, number],
    top: 21,
    accel: 5,
    turn: 0.96,
  },
  truck: {
    name: 'Freight truck',
    emoji: '🚚',
    half: [3.2, 1.43, 1.07] as [number, number, number],
    eye: [3.25, 2.02, 0.4] as [number, number, number],
    top: 15,
    accel: 2,
    turn: 0.52,
  },
  police: {
    name: 'Police patrol',
    emoji: '🚓',
    half: [2.12, 0.85, 0.94] as [number, number, number],
    eye: [2.14, 1.43, 0.4] as [number, number, number],
    top: 24,
    accel: 5,
    turn: 1,
  },
  ambulance: {
    name: 'Ambulance',
    emoji: '🚑',
    half: [2.7, 1.2, 1.02] as [number, number, number],
    eye: [2.71, 1.93, 0.44] as [number, number, number],
    top: 20,
    accel: 4,
    turn: 0.73,
  },
  fire: {
    name: 'Fire engine',
    emoji: '🚒',
    half: [3.3, 1.36, 1.08] as [number, number, number],
    eye: [3.33, 2.1, 0.45] as [number, number, number],
    top: 17,
    accel: 3,
    turn: 0.61,
  },
};
function build(k: keyof typeof expedition, c: string) {
  const b = new Toys(),
    white = '#fffcdf',
    glass = '#23536b',
    black = '#1a2431',
    red = '#da3443',
    metal = '#bdcfd2';
  const [l, h, w] = expedition[k].half;
  if (k === 'plane') {
    b.puff(white, 0, 1, 0, 3.13, 0.65, 0.63, true);
    b.puff(glass, 0.84, 1.39, 0, 0.96, 0.54, 0.54, true);
    b.box(c, -2.42, 1.63, 0, 0.82, 1.38, 0.14, 0, 0, 0.25);
    b.box(c, -2.38, 1.1, 0, 0.8, 0.13, 2.7);
    b.box(c, 0.21, 1.08, 0, 1.28, 0.16, 6.8);
    b.bar(black, [2.94, 1, 0], [3.18, 1, 0], 0.2);
    for (const z of [-1, 1]) {
      b.box(white, 0.21, 1.09, z * 2.95, 1.29, 0.17, 0.26);
      b.bar(black, [-0.44, 0.19, z * 0.48], [-0.44, 0.19, z * 0.66], 0.19);
      b.bar(metal, [-0.44, 0.19, z * 0.55], [-0.44, 0.82, z * 0.34], 0.055);
    }
    b.bar(black, [1.65, 0.17, -0.07], [1.65, 0.17, 0.07], 0.17);
    b.bar(metal, [1.65, 0.17, 0], [1.65, 0.86, 0], 0.045);
  } else if (marine(k)) {
    b.puff(c, 0, 0.21, 0, l, 0.56, w, true);
    b.puff(white, 0, 0.43, 0, l, 0.4, w, true);
    if (k === 'yacht') {
      b.box(white, -0.6, 1, 0, 3.4, 0.68, 1.89);
      b.box(glass, -0.4, 1.63, 0, 2.7, 0.68, 1.7);
      b.box(white, -0.4, 2, 0, 3, 0.14, 2);
      b.bar(metal, [-1, 2, 0], [-1, 2.97, 0], 0.044);
      b.puff(white, -1, 2.94, 0, 0.26, 0.13, 0.26);
      for (const s of [-1, 1]) for (let i = -2; i <= 1; i++) b.puff(glass, i * 0.57, 1, s * 0.95, 0.17, 0.14, 0.035);
    } else {
      b.puff(black, -0.23, 0.79, 0, 0.66, 0.19, 0.23);
      b.bar(black, [0.44, 0.7, 0], [0.39, 1.2, 0], 0.059);
      b.bar(black, [0.39, 1.2, -0.3], [0.39, 1.2, 0.3], 0.04);
    }
  } else {
    const box = k === 'fire' || k === 'truck' || k === 'ambulance',
      paint = k === 'fire' ? red : k === 'ambulance' ? white : k === 'police' ? '#17345b' : c;
    const cab = box ? l - 0.79 : 0;
    b.box(paint, 0, 0.79, 0, 2 * l, 0.75, 1.9 * w);
    b.box(glass, cab, h + 0.52, 0, box ? 1.52 : 2.47, h * 1.48, 1.8 * w);
    b.box(paint, cab, 1.74 * h + 0.54, 0, box ? 1.59 : 2.6, 0.13, 1.87 * w);
    if (box) b.box(paint, -0.86, h + 0.5, 0, 2 * l - 1.8, 1.72 * h, 1.99 * w);
    for (const s of [-1, 1]) {
      for (const a of [-1, 1]) {
        const x = l * 0.65 * a;
        b.bar(black, [x, 0.43, s * (w - 0.3)], [x, 0.43, s * (w + 0.04)], 0.43, 1, 12);
        b.bar(metal, [x, 0.43, s * w], [x, 0.43, s * (w + 0.05)], 0.23, 1, 10);
        b.box(a === 1 ? '#ffea95' : red, a * l, 0.82, s * w * 0.65, 0.06, 0.21, 0.35);
      }
      b.box(box ? paint : white, cab, 0.99, s * w * 0.92, box ? 1.51 : 2.41, 0.38, 0.14);
      if (['ambulance', 'fire', 'police'].includes(k))
        b.box(s === 1 ? red : '#2788ff', cab, 1.74 * h + 0.72, s * 0.29, 0.34, 0.22, 0.56);
      if(k==='jeep' && c==='#29e1cd'){
        b.box('#0f263c',0,1.03,s*w,2.44,.25,.07)
        for(let i=-1;i<=1;i++)b.box('#ffca54',i*.26,1.03,s*(w+.05),.12,.26,.05,0,0,-.3)
        b.bar('#132a3d',[-1,2.36,s*.67],[1,2.36,s*.67],.065)
        b.box('#ffcf61',1.03,2.36,s*.53,.19,.16,.39)
      }
      if (k === 'ambulance') {
        b.box(red, -0.74, 1.67, s * w, 0.88, 0.26, 0.06);
        b.box(red, -0.74, 1.67, s * w, 0.26, 0.88, 0.06);
      }
      if (k === 'fire') b.box(metal, -0.83, 3.11, s * 0.39, 4.3, 0.1, 0.09);
      if (k === 'truck') for (let i = 0; i < 9; i++) b.box(metal, -2.9 + i * 0.51, 1.87, s * w, 0.055, 2, 0.06);
    }
    if (k === 'fire') for (let i = 0; i < 11; i++) b.box(metal, -2.8 + i * 0.4, 3.11, 0, 0.075, 0.07, 0.8);
  }
  return b.packed();
}
export function Expedition({ kind, color }: { kind: VehicleKind; color: string }) {
  const geometry = useMemo(() => build(kind as keyof typeof expedition, color), [kind, color]);
  return (
    <mesh geometry={geometry} castShadow>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}
