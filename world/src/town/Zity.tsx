import {Aurora} from './Aurora';
import {Expansion} from './Expansion';
import {Placement} from "./Placement";
import {Spatial} from "./Spatial";
import {Trails} from "./Trails";
import {Commutes} from './Commutes';
import { gatePosition } from './stationSites';
import {MetroNetwork} from './MetroNetwork';
import {LivingWorld} from './LivingWorld';
import {Wildlife} from './Wildlife';
import {KeralaWorld} from './KeralaWorld';
import {Coast} from './Coast';
import { Citizens, TrailTracker } from './Community';
import { DistrictFinish } from './Surfaces';
import { Fireworks } from './Fireworks';
import { useMemo, useRef, useState } from 'react';
import * as T from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier';
import { Lamp } from '../world/Lamps';
import { world } from '../world/state';
import { Falls } from './Water';
import { Attraction } from './Attractions';
import { ServiceStreet } from './Services';
import { Terrain } from './Terrain';
import { clearBoulevard, districts, ground, site } from './island';
import { Bay, Board } from './Bay';
import { Toys } from './Toys';
import { palm, milk, ink, gold, pink, teal, rainbow } from './fairground';
import { phone, plots, useTown } from './client';
import { VehicleModel } from '../world/vehicleModels';
import { trip, advance, fleet } from './transit';
import { go } from './zityLayout';
const stores = [
  { x: -22, title: 'SPARK MART', sub: 'Groceries • Resident shops', app: 'Market', color: pink },
  { x: 22, title: 'SPARK BANK', sub: 'Coins • Transactions', app: 'Bank', color: teal },
  { x: -39, title: 'SPARK MOTORS', sub: 'Bikes • Cars • Garage', app: 'Garage', color: '#4868d8' },
  { x: 39, title: 'ZITY HOMES', sub: 'Choose a free plot', app: 'Map', color: '#ff843d' },
  { x: 58, title: 'SPARK GO', sub: 'Driverless taxi • Bus', app: 'Explore', color: gold },
  { x: 77, title: 'WONDER BAY', sub: 'Sky Wheel • Arcade', app: 'Play', color: '#ab54d9' },
];
const towers = Array.from({ length: 15 }, (_, i) => ({
  x: (i % 2 ? 1 : -1) * (20 + 14 * (i % 7)),
  z: -51 - 17 * (i % 3),
  h: 13 + ((i * 13) % 30),
}));
type Box = [number, number, number, number, number, number];
// Every remaining arrival gets a readable destination silhouette, a walkable
// plaza and a landmark that points residents toward its activity.
const destinations: Record<string, { color: string; accent: string; activity: string }> = {
  valley: { color: '#72b95e', accent: '#e9c66e', activity: 'Orchards • Farm trail' },
  harbour: { color: '#238aa0', accent: '#ffca62', activity: 'Boats • Ocean trips' },
  hills: { color: '#668a8a', accent: '#d9f4e8', activity: 'Lookout • Mountain walk' },
  forest: { color: '#176b50', accent: '#8ed35c', activity: 'Forest trail • Hidden finds' },
  falls: { color: '#368ac0', accent: '#a9f5ff', activity: 'Waterfall • Riverside pools' },
  adventure: { color: '#d87843', accent: '#f7d16b', activity: 'Climbing • Outdoor challenges' },
  airport: { color: '#5172a8', accent: '#e5f2ff', activity: 'Terminal • Flight departures' },
  neon: { color: '#613caa', accent: '#ff64cf', activity: 'Night market • Neon promenade' },
  sports: { color: '#278767', accent: '#f2d45b', activity: 'Stadium • Sports and events' },
  turbo: { color: '#bc4e43', accent: '#f5f0d8', activity: 'Racing • Pit lane' },
  secret: { color: '#72528f', accent: '#e5a9ff', activity: 'Cave shrine • Island discovery' },
  electro: { color: '#247c91', accent: '#63f4e7', activity: 'Energy garden • Tech exhibits' },
};

// Palm Heights uses district-local offsets. Never bake the island-wide
// catalogue here or allocate a pair of sign textures for every distant lot.
const palmPlots = plots.filter(p=>!p.shop && p.place===site('palm').name);

function build(id: string) {
  const b = new Toys(),
    walls: Box[] = [];
  const solid = (c: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    b.box(c, x, y, z, w, h, d);
    walls.push([x, y, z, w / 2, h / 2, d / 2]);
  };
  if (id === 'central' || id === 'market') {
    // Boulevard, pavements and the crossing at the central plaza.
    b.box('#ffdfac', 0, 0, -10, 180, 0.035, 49);
    b.box('#f7b58e', 0, 0.02, -10, 30, 0.025, 48);



    const [ax, az] = anchors[id],
      origin = site(id);
    const clear = (x: number, z: number) => clearBoulevard(origin.x - ax + x, origin.z - az + z);
    for (const s of [-1, 1]) {
      for (let i = 1; i < 9; i++) {
        const x = s * i * 12;
        if (clear(x, 8)) palm(b, x, 8, 6 + (i % 3));
        if (!clear(x + 2, 6)) continue;
        b.drum(ink, x + 2, 0.0 + 2.25, 6, 0.085, 4.5);
        b.drum(gold, x + 2, 4.5, 6, 0.43, 0.21);
        b.puff('#fffbd1', x + 2, 4.92, 6, 0.41, 0.51, 0.41, true);
      }
      for (let i = 0; i < 10; i++) {
        const x = s * (70 + (i % 2) * 6),
          z = 17 + i * 9;
        if (clear(x, z)) palm(b, x, z, 6 + (i % 4));
      }
    }
  }
  if (id === 'market') {
    for (const { x, color } of stores) {
      solid(color, x, 3.9, -18, 14, 7.8, 10);
      b.box(ink, x, 4, -12.96, 13, 0.9 + 6, 0.2);
      b.box(milk, x, 8, -18, 14.8, 0.6, 10.7);
      b.box(color, x, 8.52, -18, 13.8, 0.64, 9.7);
      for (let i = -6; i <= 6; i++) {
        b.box(i % 2 ? color : milk, x + i, 4.2, -12, 1, 0.25, 2.55, 0, 0.26);
        b.puff(i % 2 ? color : milk, x + i, 3.86, -10.8, 0.6, 0.36, 0.17);
      }
      for (let i = -2; i <= 2; i++) {
        b.box(i === 0 ? '#233b5c' : '#54c1d9', x + 2.43 * i, 1.93, -12.8, 2.27, 3.55, 0.14);
        b.box('#c5fff4', x + 2.43 * i, 2.95, -12.7, 2.2, 0.12, 0.05);
        b.box(gold, x + 2.43 * i, 1.23, -12.69, 0.15, 0.61, 0.07);
      }
      for (const s of [-1, 1]) {
        b.drum('#e86550', x + s * 6.3, 0.58, -11, 0.78, 1.16, 1.2);
        b.puff('#37b57b', x + s * 6.3, 1.55, -11, 1, 1.4, 1);
      }
    }
  }
  if (id === 'central') {
    // Planters and alternating terrazzo tiles frame the central crossing.
    for (const s of [-1, 1]) {
      for (let j = 0; s < 0 && j < 13; j++) {
        for (const edge of [-1, 1]) b.box(j % 2 ? milk : '#ff9573', s * (7 + j * 2), 0.067, edge * 5.38, 1.95, 0.07, 0.44);
      }
      for (const z of [10, 16, 22]) {
        const x = s * 8;
        b.drum('#cf6548', x, 0.32, z, 1.6, 0.64, 1.13, 12);
        b.drum(milk, x, 0.7, z, 1.85, 0.18, 1, 12);
        b.puff('#177c61', x, 1, z, 1.67, 0.83, 1.67, true);
        for (let i = 0; i < 9; i++) {
          const a = i * 0.698;
          b.puff(i % 2 ? gold : pink, x + Math.sin(a) * 1.15, 1.55, z + Math.cos(a) * 1.15, 0.27);
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        b.drum('#f3c485', s * 11 + Math.cos(a) * 2.6, 0.28, -16 + Math.sin(a) * 2.6, 0.33, 0.58);
      }
      b.drum(milk, s * 11, 0.25, -16, 2.5, 0.55);
      b.drum('#32c5d5', s * 11, 0.58, -16, 2.25, 0.18);
      palm(b, s * 11, -16, 7.3);
    }
    // Tiered art deco beacon and a lightning bolt silhouetted against the sky.
    for (let i = 0; i < 4; i++) {
      const w = 16 - i * 3;
      solid(i % 2 ? '#137d9d' : '#185180', 0, 5 + i * 9, -30, w, 10, w);
      for (let j = 0; j < 4; j++) b.box(j === 3 ? gold : '#58e3e7', 0, 3 + i * 9 + j * 2, -30, w + 0.25, 0.64, w + 0.25);
    }
    for (const s of [-1, 1]) {
      for (let j = 1; j <= 3; j++) b.box('#46b7cb', s * j * 2.45, 3.9, -21.92, 0.37, 7.7, 0.26);
      b.box('#128894', s * 0.95, 1.26, -21.81, 1.75, 2.48, 0.23);
      b.box(gold, s * 0.19, 1.21, -21.6, 0.08, 0.76, 0.11);
    }
    b.drum(gold, 0, 38, -30, 6, 1, 1, 24);
    b.drum('#2dd6dc', 0, 40, -30, 4.8, 3, 1, 24);
    b.drum(milk, 0, 42, -30, 5.3, 1, 1, 24);
    for (const { x, z, h } of towers) {
      solid(['#7968c0', '#255680', '#4484b5', '#a8528a'][h % 4], x, h / 2, z, 11, h, 11);
      for (let j = 2; j < h; j += 3) {
        b.box('#243f62', x, j, z, 11.15, 1.54, 11.15);
        // The windows sit against opaque walls. Generate only their visible
        // front faces and seed each apartment's warm or cool glazing by address.
        for (let k = -2; k <= 2; k++) {
          const seed=Math.imul(x*739+z*179+j*31+k,2654435761)>>>0;
          const c=seed%4===0?'#ffcb78':seed%3===0?'#3688aa':'#4cb0c4';
          const left=x+k*2-.705,right=left+1.41,front=z+5.7;
          b.quad(c,[left,j-.62,front],[right,j-.62,front],[right,j+.62,front],[left,j+.62,front]);
        }
      }
      const trim = x%3 ? '#58e3e7' : '#ff64cf';
      for(const side of [-1,1]) b.box(trim, x+side*5.54,h/2,z+5.63,.21,h,.23);
      b.box(trim, x, h, z, 12, 0.54, 12);
      b.box('#242955',x,h+1.27,z,9,2,9);
      b.box(trim,x,h+2.35,z,9.4,.18,9.4);
      if(h>30)b.drum('#ffcb78',x,h+4,z,.18,4,.12);
    }
  }
  if (id === 'fort') {
    // Enterable fort courtyard and four crenellated bastions.
    for (const s of [-1, 1]) {
      solid('#c7533d', -82 + s * 12, 3, -31, 2, 6, 31);
      solid('#e47b46', -82 + s * 8, 3, -16, 9, 6, 2);
      for (const z of [-16, -46]) {
        const x = -82 + s * 12;
        walls.push([x, 5, z, 3, 5, 3]);
        b.drum('#ac503c', x, 5, z, 3.6, 10, 1, 12);
        for (let i = 0; i < 12; i++)
          b.box(
            '#e88a56',
            x + 3.15 * Math.sin((i * Math.PI) / 6),
            10.6,
            z + 3.15 * Math.cos((i * Math.PI) / 6),
            1.1,
            1.3,
            1.1,
            (i * Math.PI) / 6,
          );
        b.drum(gold, x, 9.6, z, 3.88, 0.55);
        b.drum(ink, x, 12, z, 0.09, 5);
        b.box(pink, x + 1.3, 13.5, z, 2.6, 1.5, 0.08);
      }
    }
    solid('#b55539', -82, 3, -46, 24, 6, 2);
    b.box('#da7844', -82, 7, -16, 19, 2, 2);
    b.drum('#f5bc77', -82, 0.08, -31, 8, 0.16);
  }
  if (id === 'beach') {
    for (let i = 0; i < 12; i++) {
      const x = 92 + 6 * Math.sin(i * 3),
        z = (i - 5.5) * 7;
      if (Math.abs(z + 6) < 6) continue;
      if (i % 3 === 0) palm(b, x + 9, z, 7);
      b.drum(milk, x, 1.58, z, 0.08, 3.16);
      b.drum(rainbow[i % 6], x, 3.34, z, 2.6, 1, 0.04, 12);
      b.drum(milk, x, 3.6, z, 1.37, 0.53, 0.04, 12);
      b.box(rainbow[i % 6], x + 1, 0.04, z, 1.35, 0.09, 3);
    }
  }
  const destination = destinations[id];
  if (destination) {
    const { color, accent } = destination;
    // A broad arrival square, two clear paths and repeated planted edges make
    // each landmark usable at walking scale instead of a distant prop.
    b.box(color, 0, 0.035, 0, 42, 0.07, 34);
    b.box('#f4dca6', 0, 0.08, 0, 4, 0.035, 34);
    for (const side of [-1, 1]) b.box('#f4dca6', side * 11.5, 0.08, 0, 19, 0.035, 3);
    for (const side of [-1, 1]) {
      b.box('#d6b987', side * 14, 0.09, 0, 1.2, 0.12, 30);
      for (const z of [-12, 0, 12]) {
        b.drum('#9e6041', side * 17, 0.4, z, 1.1, 0.8, 1.1);
        b.puff(id === 'hills' || id === 'forest' ? '#39834f' : '#559b61', side * 17, 1.2, z, 1.2, 1.3, 1.2, true);
      }
    }
    // Match solid scenery to its footprint, leaving the landing and paths open.
    for(const side of [-1,1]){
      for(const z of [-12,0,12])walls.push([side*17,.72,z,1.1,.72,1.1]);
      walls.push([side*6,.7,-6,1,.7,1]);
      walls.push([side*10,3,-10,.32,3,.32]);
    }
    // Toys.drum takes a top-to-base radius ratio, not a second radius.
    // Destination silhouettes vary in height, shape and rhythm by district.
    if (id === 'hills') {
      for (let i = 0; i < 7; i++)
        b.drum(i % 2 ? '#789b91' : '#597c7b', -30 + i * 10, 10 + (i % 3) * 3, -49, 12, 20 + (i % 3) * 6, 0.09, 5);
      for (const x of [-5, 5]) b.drum('#755839', x, 1.5, -27, 0.55, 3);
      for(const x of [-5,5])walls.push([x,1.5,-27,.55,1.5,.55]);
      b.drum(accent, 0, 3.4, -27, 8, 0.8, 1, 8);
    } else if (id === 'forest') {
      for (let i = 0; i < 13; i++) {
        const x = -34 + (i % 7) * 11,
          z = -42 - Math.floor(i / 7) * 14;
        walls.push([x,5,z,1.32,5,1.32]);
        b.drum('#684b38', x, 5, z, 1.4, 10);
        b.drum(i % 2 ? '#277348' : '#328654', x, 12, z, 6, 13, 0.04, 7);
      }
      b.drum(accent, 0, 1.3, -24, 4, 2.6, 1, 8);
    } else if (id === 'falls') {
      walls.push([0,7,-37,30,7,6]);
      for(const side of [-1,1])walls.push([side*22,4,-26,9,4,6]);
    } else if (id === 'airport') {
      solid('#dce7ec', 0, 5, -40, 46, 10, 18);
      b.box(accent, 0, 10.3, -40, 50, 0.7, 22);
      for (let i = -4; i <= 4; i++) b.box('#83d5eb', i * 4.5, 5, -30.7, 3.5, 5, 0.18);
      // Terminal fins, covered drop-off, runway edge lights and control tower.
      for(let j=-5;j<=5;j++){
        b.box('#eff5f6',j*4,4.7,-30.41,.19,9.4,.4);
        b.box('#ffcb78',j*4,3.6,-27,.24,.09,6);
        b.box('#58e3e7',j*5,.21,-60.6,.52,.1,.23);
      }
      for(const s of [-1,1]){
        b.box('#1d486a',s*2,1.7,-30.2,3.85,3.4,.3);
        b.box('#ffcb78',s*.24,1.6,-30,.07,.7,.07);
        solid('#d8eff2',s*10,1.8,-25,.4,3.6,.4);
      }
      b.box('#23788c',0,3.83,-27.5,42,.37,7);
      b.box('#58e3e7',0,3.88,-23.96,42,.12,.15);
      solid('#eee2cb',29,10,-40,4,20,4);
      b.drum('#19446b',29,21,-40,4,4,1.28,8);
      b.drum('#ffcb78',29,23,-40,5.4,.33,1,8);
      b.drum('#eff4f7',29,26,-40,.14,6);
      b.puff('#ff64cf',29,29,-40,.4);
      b.box('#536a86', 0, 0.1, -67, 70, 0.1, 13);
    } else if (id === 'neon') {
      for (let i = -3; i <= 3; i++) {
        const h = 18 + ((i * i * 7) % 22);
        const rim=i%2?'#58e3e7':'#ff64cf';
        b.box(rim,i*8,h,-43,6.36,.45,7.36);
        b.drum('#26264e',i*8,h+1.6,-43,2.9,3,.77,10);
        b.drum(rim,i*8,h+3.2,-43,2.35,.25,1,10);
        for(const sign of [-1,1])b.box(rim,i*8+sign*2.88,h/2,-39.35,.18,h,.18);
        solid(i % 2 ? '#344b83' : '#49316f', i * 8, h / 2, -43, 6, h, 7);
        for (let y = 3; y < h; y += 4) b.box(accent, i * 8, y, -39.4, 3.5, 1.1, 0.15);
      }
      for (const x of [-8, 8]) b.drum(color, x, 2.3, -24, 0.45, 4.6);
      b.drum(accent, 0, 5, -24, 11, 0.8, 1, 8);
    } else if (id === 'sports') {
      b.drum('#347a61', 0, 1.5, -42, 28, 3, 22 / 28, 24);
      for (const side of [-1, 1]) {
        solid('#e8e4d0', side * 18, 6, -42, 3, 12, 25);
        for (let y = 2; y < 12; y += 2) b.box(accent, side * 18, y, -42, 3.2, 0.35, 25);
      }
      b.drum('#194a54', 0, 5.8, -42, 1.2, 5.6);
      b.drum(accent, 0, 9, -42, 7, 0.8, 1, 16);
    } else if (id === 'turbo') {
      for (let i = 0; i < 3; i++) {
        b.box('#333d50', 0, 0.07, -35 + i * 8, 52, 0.14, 5);
        for (let x = -23; x < 24; x += 5) b.box(accent, x, 0.156, -35 + i * 8, 0.18, 0.03, 2);
      }
      solid(color, 0, 5, -54, 30, 10, 12);
      b.box(accent, 0, 10.2, -54, 32, 0.7, 14);
    } else if (id === 'harbour') {
      b.box('#6d9298', 0, 0.12, -41, 50, 0.25, 18);
      b.box('#a97d58', 0, 0.3, -28, 42, 0.5, 8);
      for (const x of [-15, 0, 15]) {
        solid('#e9ede2', x, 2.75, -40, 10, 5, 5);
        b.box(accent, x, 5.55, -40, 11, 0.8, 6);
      }
      walls.push([0,10,-52,1.9,10,1.9]);
      b.drum('#d8e9df', 0, 10, -52, 2, 20, 0.75, 8);
    } else if (id === 'adventure') {
      for (const x of [-17, 0, 17]) {
        walls.push([x,8,-42,1.25,8,1.25]);
        b.drum('#73503c', x, 8, -42, 1.2, 16, 1.2);
        b.box(accent, x, 16, -42, 8, 0.8, 1);
      }
      b.box('#e9b94f', 0, 12, -42, 35, 0.3, 1.4);
      b.drum(color, 0, 2, -25, 10, 4, 0.8, 8);
    } else if (id === 'valley') {
      for (let i = 0; i < 8; i++) {
        const x = -30 + (i % 4) * 20,
          z = i === 1 ? -47 : -39 - Math.floor(i / 4) * 16;
        walls.push([x,3,z,.75,3,.75]);
        b.drum('#754b3a', x, 3, z, 0.8, 6, 0.8);
        b.puff('#55a34e', x, 7, z, 5, 5, 5, true);
        for (let a = 0; a < 5; a++) b.puff(accent, x - 3 + a * 1.5, 5, z - 2, 0.35);
      }
      b.box('#d4a965', 0, 0.2, -25, 24, 0.4, 8);
    } else if (id === 'secret') {
      b.drum('#514568', 0, 5, -42, 26, 10, 0.65, 12);
      b.drum('#171c35', 0, 4.5, -24, 8, 9, 0.65, 12);
      b.drum(accent, 0, 2, -14, 2, 4, 0.12, 6);
      for (let i = 0; i < 8; i++) b.puff(accent, Math.sin(i) * 10, 1.2, -40 + Math.cos(i) * 8, 0.4);
    } else {
      b.drum('#356677', 0, 2, -40, 24, 4, 19 / 24, 12);
      b.box(accent, 0, 8, -40, 8, 12, 8);
      b.drum('#9df8e9', 0, 15, -40, 7, 2, 1, 8);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        b.box(color, Math.cos(a) * 15, 3, -40 + Math.sin(a) * 12, 2, 6, 2);
      }
    }
  }
  if (id === 'palm') {
    b.box('#515572', 0, 0.03, 49, 126, 0.02, 8);
    for (let i = -15; i <= 15; i++) b.box(milk, 4 * i, 0.05, 49, 2, 0.01, 0.15);
    // Palm Heights arrival court. Keep the central path and each driveway clear.
    b.box('#fac58e', 0, 0.065, 54.8, 112, 0.04, 3.5);
    for (const side of [-1, 1]) {
      const x = side * 5;
      b.box(teal, x, 2.68, 57, 0.76, 5.36, 1);
      for (const y of [0.5, 4.3, 5.2]) b.box(gold, x, y, 57, 1.08, 0.32, 1.25);
      b.puff(milk, x, 6.82, 57, 0.54);
      for (let j = 0; j < 5; j++) {
        const px = side * (8 + 11.5 * j);
        palm(b, px, 56.8, 6 + (j % 3));
        b.drum('#da6941', px, 0.39, 56.8, 1.38, 0.78, 1.2);
        b.drum(milk, px, 0.76, 56.8, 1.71, 0.17);
        for (let k = 0; k < 10; k++) {
          const a = (k * Math.PI) / 5;
          b.puff('#178a64', px + Math.cos(a), 1, 56.8 + Math.sin(a), 0.64, 0.43, 0.64);
          b.puff(k % 2 ? pink : gold, px + Math.cos(a), 1.42, 56.8 + Math.sin(a), 0.22);
        }
      }
    }
    b.box(ink, 0, 5.3, 57, 11.8, 2.14, 0.72);
    b.box(gold, 0, 6.43, 57, 12.3, 0.21, 1.05);
    for (const lot of palmPlots) {
      const x = lot.x,
        z = lot.z - 600;
      for (const side of [-1, 1]) {
        b.box('#439965', x + side * 10, 0.41, z, 0.75, 0.82, 16);
        b.box('#76b740', x + side * 10, 0.84, z, 0.8, 0.19, 16);
        b.box('#fde1ae', x + side * 6.7, 0.49, z - 8, 7, 0.2, 0.25);
        for (let n = 0; n < 6; n++) b.box(milk, x + side * (3.5 + 1.25 * n), 0.54, z - 8, 0.22, 1.05, 0.25);
      }
      for (let i = 0; i < 5; i++) b.box('#f6d59a', x, 0.045, z - 8 + i, 2.3, 0.05, 0.84);

      b.box('#70c681', x, 0.006, z, 21, 0.044, 20);
      b.box('#ffe6ad', x, 0.04, z + 9, 22.94, 0.04, 2);
    }
  }
  // Cylindrical bases must not swallow the player or the follow camera.
  const bases: Record<string,number[][]>={
    hills:Array.from({length:7},(_,i)=>[-30+i*10,-49,11,16]),
    forest:[[0,-24,4,2.6]],falls:[[0,-23,12,1]],
    neon:[[-8,-24,.45,4.6],[8,-24,.45,4.6]],
    sports:[[0,-42,27,3]],adventure:[[0,-25,9.8,4]],
    secret:[[0,-42,25,10],[0,-24,7.7,9],[0,-14,1.5,4]],
    electro:[[0,-40,23.5,4]],
    central:[-1,1].flatMap(side=>[10,16,22].map(z=>[side*8,z,1.72,1.5])),
  };
  return { geo: b.packed({
    '#ffcb78': 1.35, '#58e3e7': .72, '#fffbd1': 1.6, '#c5fff4': .8,
    '#54c1d9': .36, '#ff64cf': .8, '#63f4e7': .9,
  }), walls, bases:bases[id]??[] };
}
function Cab() {
  const [service,show]=useState<keyof typeof fleet>();
  const model=service&&fleet[service];
  const ref = useRef<T.Group>(null);
  useFrame((_, dt) => {
    advance(dt);
    if(service!==trip.active?.service)show(trip.active?.service as keyof typeof fleet|undefined);
    const g = ref.current!;
    g.visible = !!trip.active;
    if (!trip.active) return;
    g.position.copy(trip.active.eye);
    const t=trip.active.transport!;
    g.position.y-=t.height;
    g.rotation.y=trip.active.yaw+Math.PI/2;
    const wait=Math.ceil((trip.active.departure!-Date.now())/1000);
    const departure=document.getElementById('departure');
    const label=wait>0?' · Leaves in '+wait+' s':'';
    if(departure && departure.textContent!==label)departure.textContent=label;
    for(const child of g.children){
      child.visible=child.name===trip.active.service;
      if(child.visible&&t.kind==='heli')child.traverse(o=>{
        if(o.userData.rotor==='tail')o.rotation.z+=dt*48;
        else if(o.userData.rotor)o.rotation.y+=dt*36;
      });
    }
  }, -0.2);
  return (
    <group ref={ref} visible={false}>
      {model&&<group name={service} key={service}>
        <VehicleModel kind={model.kind} color={model.color}/>
      </group>}
    </group>
  );
}
const anchors: Record<string, [number, number]> = {
  central: [0, 16],
  market: [-22, -8],
  fort: [-82, -8],
  beach: [112, -6],
  palm: [0, 49],
};
function District({ id }: { id: string }) {
  const d = site(id);
  const [x, z] = anchors[id] ?? [0, 0];
  const { geo, walls, bases } = useMemo(() => build(id), [id]);
  const s = useTown();
  const bolt = useMemo(
    () =>
      new T.Shape([
        new T.Vector2(1.6, 4),
        new T.Vector2(-2.4, -0.5),
        new T.Vector2(-0.35, -0.5),
        new T.Vector2(-1.7, -4),
        new T.Vector2(2.5, 0.55),
        new T.Vector2(0.35, 0.55),
      ]),
    [],
  );
  return (
    <group name={'District ' + id} rotation-y={id==='electro'?d.yaw:0} position={[d.x - x, ground(d.x, d.z), d.z - z]}>
      {id==='falls' && <Falls/>}
      {id==='airport'&&<Board at={[0,4.9,-23.9]} title="DEPARTURES" sub="പുറപ്പെടൽ • Passenger flights" w={7} use={()=>window.dispatchEvent(new CustomEvent('metro-open',{detail:'Regional'}))}/>}
      {!anchors[id] && <Landing id={id} />}
      <mesh geometry={geo} raycast={() => {}} castShadow receiveShadow>
        <DistrictFinish />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {bases.map(([x,z,r,h],i)=><CylinderCollider key={'base'+i} args={[h/2,r]} position={[x,h/2,z]}/>)}
        {walls.map(([x, y, z, w, h, d], i) => (
          <CuboidCollider key={i} args={[w, h, d]} position={[x, y, z]} />
        ))}
      </RigidBody>
      {id === 'central' && (
        <>
          <mesh position={[0, 11, -21]}>
            <extrudeGeometry args={[bolt, { depth: 0.35, bevelThickness: 0.15, bevelSize: 0.14, bevelSegments: 2 }]} />
            <meshBasicMaterial color="#ffdb42" />
          </mesh>
          <Board at={[0, 4.4, -21.4]} title="SPARKZZ ZITY" sub="Central • City guide" w={14} use={() => phone('Explore')} />
        </>
      )}
      {id === 'market' &&
        stores.map((d) => (
          <group key={d.title}>
            <Board at={[d.x, 6, -12.7]} title={d.title} sub={d.sub} w={10} use={() => phone(d.app)} />
            <mesh
              visible={false}
              position={[d.x, 2, -11.3]}
              userData={{ interact: { label: d.title, reach: 7, onUse: () => phone(d.app) } }}
            >
              <boxGeometry args={[13, 4, 2]} />
            </mesh>
          </group>
        ))}
      {id === 'fort' && (
        <>
          <Board at={[-82, 7, -14.9]} title="THUNDER FORT" sub="West coast" w={9} use={() => phone('Explore')} />
          <Board at={[-82, 1.8, -31]} title="WONDER BAY" sub="Tap to visit the fair" use={() => go('fair')} />
        </>
      )}
      {id === 'palm' && (
        <>
          <Board
            flip
            at={[0, 5.3, 56.61]}
            title="PALM HEIGHTS"
            sub="Residential gardens • Find a home"
            w={7.5}
            use={() => phone('Map')}
          />
          {palmPlots
            .filter((l) => !s.homes.some((h) => h.plot === l.id))
            .map((l) => (
              <group key={l.id}>
                {[-1, 1].map((side) => (
                  <mesh key={side} position={[l.x + (side < 0 ? -5.8 : 6.6), 0.75, l.z - 600 + (side < 0 ? -7.6 : 7.4)]}>
                    <boxGeometry args={[0.22, 1.5, 0.22]} />
                    <meshLambertMaterial color="#965431" />
                  </mesh>
                ))}
                <Board
                  flip
                  at={[l.x - 5.8, 1.75, l.z - 607.6]}
                  w={4}
                  title={l.place.toUpperCase()}
                  sub={'Free home • ' + l.number}
                  use={() => phone('Map', l.id)}
                />
                <Board
                  at={[l.x + 6.6, 1.75, l.z - 592.6]}
                  w={3.7}
                  title={l.place.toUpperCase()}
                  sub={'Free home • ' + l.number}
                  use={() => phone('Map', l.id)}
                />
              </group>
            ))}
        </>
      )}
      {id === 'central' &&
        [-1, 1].map((s) => (
          <group key={s}>
            <Lamp position={[s * 10, 4, 7]} color="#ffdf91" intensity={56} distance={13} />
            <Lamp position={[s * 4, 4, -16]} color="#7cf3fa" intensity={75} distance={15} />
          </group>
        ))}
    </group>
  );
}
function Landing({ id }: { id: string }) {
  const d = site(id);
  const geo = useMemo(() => {
    const b = new Toys();
    // A single guide on the verge leaves the central sightline open.
    for (const x of [-8.5, -4.5]) {
      b.drum(ink, x, 1.22, -9, 0.15, 2.44);
      b.drum(gold, x, 1.42, -9, 0.24, 0.2);
    }
    for (const s of [-1, 1]) {
      palm(b, 10 * s, -10, 7);
      // Reserve the whole entrance, including the ticket machines and approach.
      const gate = gatePosition(id);
      if (Math.abs(d.x + 6 * s - gate.x) < 6 && Math.abs(d.z - 6 - gate.z) < 7) continue;
      b.drum(teal, 6 * s, 0.46, -6, 1, 0.9);
      b.puff('#47945c', 6 * s, 1.28, -6, 1.2);
    }
    return b.packed();
  }, [id, d]);
  return (
    <>
      <mesh geometry={geo}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <Board
        at={[-6.5, 2.6, -8.8]}
        title={d.name.toUpperCase()}
        sub={destinations[id].activity}
        w={7}
        use={() => phone('Explore')}
      />
    </>
  );
}
export function Zity({ entered }: { entered: boolean }) {
  const [active, setActive] = useState('central');
  useFrame(() => {
    const p = world.dismountAt ?? world.player;
    const loaded = active.split(',');
    const ids = districts
      .filter((d) => Math.hypot(d.x - p.x, d.z - p.z) < (loaded.includes(d.id) ? 390 : 330))
      .map((d) => d.id)
      .join(',');
    if (ids !== active) setActive(ids);
  });
  return (
    <>
      <Terrain />
      {entered&&<Aurora/>}
      {entered && <><Citizens active={active}/><Commutes/><TrailTracker/><Expansion/><Trails/><Spatial/><Placement/><KeralaWorld/><MetroNetwork active={active}/><Wildlife/><LivingWorld/><Coast/></>}
      <Fireworks />
      <Attraction/>
      <ServiceStreet active={active}/>
      {active
        .split(',')
        .filter(Boolean)
        .map((id) =>
          id === 'fair' ? (
            <group name="District fair" key={id}>
              <Bay entered={entered} />
            </group>
          ) : (
            <District key={id} id={id} />
          ),
        )}
      <Cab />
    </>
  );
}
