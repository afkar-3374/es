import { nearby } from './nearby';
import { useFrame } from '@react-three/fiber';
import { world } from '../world/state';
import { SurfaceFinish } from './Surfaces';
import { useMemo, useEffect, useRef } from 'react';
import { Signals, StreetLights, type RoadLamp, type SignalHead } from './RoadLighting';
import * as T from 'three';
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier';
import {
  bearing,
  corridors,
  highway,
  deckHeight,
  ground,
  localRoad,
  node,
  onBridge,
  roadPath,
  roundaboutCenter,
  roundaboutRoadRadius,
  roundabouts,
  segments,
  signalAxes,
  site,
  station,
  terrain,
  type RoadPoint,
} from './island';
import { Toys } from './Toys';

const concrete = '#b6c3c8',
  steel = '#46536b',
  cream = '#fff6dc',
  amber = '#ffb632';
const spines = [
  ['airport', 'neon', 'sports', 'turbo'],
  ['hills', 'forest', 'falls', 'adventure', 'airport'],
];
const isMajor = (a: string, b: string) => !!highway(a,b) || spines.some((ids) => ids.includes(a) && ids.includes(b));
type Arm = { point: RoadPoint; dir: RoadPoint; half: number };
const arms = new Map<string, Arm[]>();
for (const [a, b] of segments) {
  const path = roadPath(a, b);
  for (const [id, center, next] of [[a, path[0], path[1]], [b, path.at(-1)!, path.at(-2)!]] as const) {
    const dx = next.x - center.x, dz = next.z - center.z, length = Math.hypot(dx, dz) || 1;
    arms.set(id, [...(arms.get(id) ?? []), { point: center, dir: { x: dx / length, z: dz / length }, half: isMajor(a, b) ? (roundabouts.has(id) ? 4.45 : 8.5) : 4.75 }]);
  }
}
const junctions = [...arms.entries()].filter(([, approaches]) => approaches.length >= 3);

// Paint is raised above the physical ground to avoid z-fighting. Ease the
// rendered shoes and contact shadow onto that layer at pedestrian crossings.
export function crossingLift(x: number, z: number) {
  for (const [id, approaches] of junctions) {
    const { point } = approaches[0];
    const u = x - point.x, v = z - point.z;
    if (Math.abs(u) > 30 || Math.abs(v) > 30) continue;
    const ring = roundabouts.has(id);
    for (const { dir, half } of approaches) {
      const along = u * dir.x + v * dir.z;
      const side = Math.abs(u * dir.z - v * dir.x);
      const edge = Math.min(half + .55 - side, along - (ring ? 21 : 12), (ring ? 27 : 19.5) - along);
      if (edge > 0) return .18 * T.MathUtils.smoothstep(edge, 0, .65);
    }
  }
  return 0;
}

const circle = roundaboutCenter;
const signs: { x: number; y: number; z: number; yaw: number; title: string; sub: string; portal: boolean; mounted?: boolean }[] = [];
const structures = new Toys();
const barriers: {
  position: [number, number, number];
  rotation: [number, number, number];
  args: [number, number, number];
}[] = [];
const signalPosts: SignalHead[] = [];
const lamps: RoadLamp[] = [];
const luminous = new Toys();
function roadLamp(p: RoadPoint, y: number, covered=false) {
  lamps.push({x:p.x,y,z:p.z,covered});
}
const junctionIslands: RoadPoint[] = [];
function barrier(p: RoadPoint, y: number, w: number, h: number, d: number, yaw: number, roll = 0) {
  barriers.push({ position: [p.x, y, p.z], rotation: [0, yaw, roll], args: [w / 2, h / 2, d / 2] });
}
function sample(path: RoadPoint[]) {
  const points = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b.x - a.x,
      dz = b.z - a.z;
    const count = Math.ceil(Math.hypot(dx, dz) / 3);
    for (let j = 1; j <= count; j++) points.push({ x: a.x + (dx * j) / count, z: a.z + (dz * j) / count });
  }
  return points;
}
function trim(path: RoadPoint[], from: number, to: number) {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  const total = lengths.at(-1) ?? 0, lo = Math.min(from, total / 3), hi = Math.max(lo + 1, total - Math.min(to, total / 3));
  const at = (distance: number) => {
    let i = 1; while (i < lengths.length - 1 && lengths[i] < distance) i++;
    const span = lengths[i] - lengths[i - 1], t = span ? (distance - lengths[i - 1]) / span : 0;
    return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * t, z: path[i - 1].z + (path[i].z - path[i - 1].z) * t };
  };
  return [at(lo), ...path.filter((_, i) => lengths[i] > lo && lengths[i] < hi), at(hi)];
}
class Surface {
  p: number[] = [];
  c: number[] = [];
  indices: number[] = [];
  disk(center: RoadPoint, radius: number, color: string, lift: number) {
    const tint = new T.Color(color), y = ground(center.x, center.z) + lift, base = this.p.length / 3, count = 40;
    this.p.push(center.x, y, center.z); this.c.push(tint.r, tint.g, tint.b);
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count, x = center.x + radius * Math.cos(angle), z = center.z + radius * Math.sin(angle);
      this.p.push(x, ground(x, z) + lift, z); this.c.push(tint.r, tint.g, tint.b);
      const next = (i + 1) % count;
      this.indices.push(base, base + 1 + next, base + 1 + i);
    }
  }
  strip(path: RoadPoint[], offset: number | ((p: RoadPoint) => number), width: number | ((p: RoadPoint) => number), color: string, lift: number, lower = false, dashes = false) {
    const tint = new T.Color(color);
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(path.length - 1, i + 1)];
      const len = Math.hypot(b.x - a.x, b.z - a.z),
        k = this.p.length / 3;
      const center = typeof offset === 'number' ? offset : offset(path[i]);
      const half = (typeof width === 'number' ? width : width(path[i])) / 2;
      for (const d of [center + half, center - half]) {
        const x = path[i].x - ((b.z - a.z) * d) / len,
          z = path[i].z + ((b.x - a.x) * d) / len;
        const y = lower ? terrain(x, z) : ground(x, z);
        this.p.push(x, y + lift, z);
        this.c.push(tint.r, tint.g, tint.b);
      }
      if (i && (!dashes || i % 5 < 2)) this.indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  bake() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}
function network() {
  const road = new Surface(),
    walk = new Surface(),
    cycle = new Surface(),
    paint = new Surface(),
    lower = new Surface(),
    junctionPavement = new Surface(),
    roundaboutRoad = new Surface();
  for (const [a, b] of segments) {
    const controlled = highway(a,b);
    const pts = sample(roadPath(a, b)),
      major = isMajor(a, b),
      roundStart = roundabouts.has(a), roundEnd = roundabouts.has(b),
      markingPath = trim(pts, roundStart ? 8 : (arms.get(a)?.length ?? 0) >= 3 ? 18 : 8, roundEnd ? 8 : (arms.get(b)?.length ?? 0) >= 3 ? 18 : 8),
      roadPathPoints = pts;
    const half = major ? 8.5 : 4.75;
    const edge = (p: RoadPoint) => (controlled ? controlled.halfWidth(controlled.along(p.x, p.z)) : half);
    road.strip(roadPathPoints, 0, (p) => edge(p) * 2, '#364155', 0.095);
    paint.strip(markingPath, 0, major ? 0.85 : 0.16, major ? '#f1be54' : '#fff2b7', 0.132, false, !major);
    for (const side of [-1, 1]) {
      paint.strip(markingPath, (p) => side * (edge(p) - 0.23), 0.15, cream, 0.125);
      if (major) {
        paint.strip(
          markingPath.filter((p) => edge(p) > 7.7),
          side * 4.4,
          0.16,
          cream,
          0.13,
          false,
          true,
        );
        if (!controlled) cycle.strip(markingPath, side * 9.45, 1.8, '#258d8a', 0.105);
        if (!controlled) paint.strip(markingPath, side * 10.3, 0.13, cream, 0.14);
      }
      if (!controlled && b !== 'electro')
        walk.strip(markingPath, side * (half + (major ? 3.35 : 1.52)), 3, '#cebda2', 0.115);
    }
    if (major)
      for (let i = 6; i < markingPath.length - 7; i++) {
        const a = markingPath[i],
          b = markingPath[i + 1],
          dx = b.x - a.x,
          dz = b.z - a.z;
        const start = ground(a.x, a.z),
          end = ground(b.x, b.z);
        structures.box(
          i % 4 < 2 ? steel : amber,
          (a.x + b.x) / 2,
          (start + end) / 2 + 0.17,
          (a.z + b.z) / 2,
          Math.hypot(dx, dz, end - start) + 0.025,
          0.18,
          0.64,
          Math.atan2(-dz, dx),
          0,
          Math.atan2(end - start, Math.hypot(dx, dz)),
        );
      }
    // Alternate sides along local streets. Keep poles off the walking path,
    // clear of merges, junctions, and the separate elevated deck.
    if (!controlled && b !== 'electro') {
      let gap=0, side=1;
      for(let i=1;i<markingPath.length-1;i++){
        const p=markingPath[i], prev=markingPath[i-1];
        const dx=p.x-prev.x,dz=p.z-prev.z,len=Math.hypot(dx,dz);
        gap+=len;
        if(gap<38 || !len)continue;
        gap=0;
        side=-side;
        if(onBridge(p.x,p.z) || ground(p.x,p.z)-terrain(p.x,p.z)>.05)continue;
        const at=(d:number)=>({x:p.x-side*d*dz/len,z:p.z+side*d*dx/len});
        const pole=at(half+(major?5.15:3.3)), head=at(half-.55);
        const y=terrain(pole.x,pole.z), top=Math.max(y,ground(p.x,p.z))+6.9;
        structures.bar(steel,[pole.x,y,pole.z],[pole.x,top-.6,pole.z],.12,.7);
        structures.bar(steel,[pole.x,top-.6,pole.z],[head.x,top,head.z],.095);
        structures.box(steel,head.x,top,head.z,1.35,.23,.67,Math.atan2(-dz,dx));
        luminous.box('#fff1ba',head.x,top-.15,head.z,1.21,.09,.57,Math.atan2(-dz,dx));
        roadLamp(head,top-.32);
      }
    }
    // Follow the actual outside edge of each bend, including on steep grades.
    if (['northwest:hills', 'west:forest', 'adventure:airport', 'falls:adventure'].includes(a + ':' + b)) {
      for (const side of [-1, 1]) {
        const verge = markingPath.map((p, i) => {
          const before = markingPath[Math.max(0, i - 1)],
            after = markingPath[Math.min(markingPath.length - 1, i + 1)];
          const dx = after.x - before.x,
            dz = after.z - before.z,
            k = (side * (half + (major ? 4.7 : 3.1))) / Math.hypot(dx, dz);
          const x = p.x - k * dz,
            z = p.z + k * dx;
          return { x, z, y: terrain(x, z) };
        });
        for (let i = 3; i < verge.length - 4; i += 3) {
          const p = verge[i],
            q = verge[i + 3];
          if (Math.max(p.y, q.y) < 0.1) continue;
          const dx = q.x - p.x,
            dz = q.z - p.z,
            dy = q.y - p.y;
          const yaw = Math.atan2(-dz, dx),
            slope = Math.atan2(dy, Math.hypot(dx, dz));
          const length = Math.hypot(dx, dz, dy) + 0.15;
          const center = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 },
            y = (p.y + q.y) / 2;
          structures.box(steel, p.x, p.y + 0.5, p.z, 0.16, 1, 0.16);
          structures.box(i % 6 ? cream : amber, p.x, p.y + 1.08, p.z, 0.27, 0.25, 0.27);
          structures.box('#acbcc5', center.x, y + 0.77, center.z, length, 0.35, 0.19, yaw, 0, slope);
          barrier(center, y + 0.49, length, 1, 0.25, yaw, slope);
          // Only the outside of a bend carries chevrons. Both faces
          // point toward the inside of the same curve.
          const prev = verge[i - 3];
          const bend =
            ((p.x - prev.x) * dz - (p.z - prev.z) * dx) / (Math.hypot(p.x - prev.x, p.z - prev.z) * Math.hypot(dx, dz));
          if (i % 12 === 0 && side * bend < -0.008) {
            structures.box('#323d48', p.x, p.y + 1.92, p.z, 0.16, 1.18, 1.28, yaw);
            for (const j of [-1, 1])
              structures.box(amber, p.x, p.y + 1.92 + j * 0.21, p.z, 0.21, 0.22, 0.83, yaw, -side * j * 0.56);
          }
        }
      }
    }
    // Foot links from relocated stops to district plazas.
    const distance = pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.z - pts[i].z), 0);
    for (const reverse of [false, true]) {
      const path = reverse ? [...pts].reverse() : pts;
      const i = Math.min(15, Math.floor(path.length * 0.22)),
        p = path[i],
        next = path[i + 1];
      const yaw = Math.atan2(p.x - next.x, p.z - next.z);
      const x = p.x + Math.cos(yaw) * (half + (major ? 4.5 : 2.8)),
        z = p.z - Math.sin(yaw) * (half + (major ? 4.5 : 2.8));
      const dest = reverse ? a : b;
      const title =
        site(dest)?.name ??
        { west: 'West Junction', northwest: 'Fort Junction', bridge: 'Rainbow Bridge' }[dest] ??
        dest;
      signs.push({
        x,
        y: onBridge(x, z) ? 0 : terrain(x, z),
        z,
        yaw,
        title,
        sub: '↑  ' + Math.round((distance * (1 - i / (path.length - 1))) / 10) * 10 + ' m',
        portal: false,
      });
    }
  }
  const arrow = (p: RoadPoint, dx: number, dz: number) => {
    const at = (u: number, v: number) => ({ x: p.x + u * dx - v * dz, z: p.z + u * dz + v * dx });
    paint.strip([at(-2, 0), at(1.75, 0)], 0, 0.34, cream, 0.186);
    for (const side of [-1, 1]) paint.strip([at(0.4, side * 0.88), at(1.8, 0)], 0, 0.34, cream, 0.186);
  };
  // Separate the local and through routes. Only the signed tapers connect them.
  for (const c of corridors) {
    const { point, length, yaw, start, height } = c;
    const base = terrain(point(length / 2).x, point(length / 2).z);
    const mid = length / 2;
    const line = (s: number, end: number, d: number) => [point(s, d), point(end, d)];
    // The two carriageways share a row of double-arm median lamps.
    for (let d = mid; d <= length - start; d += 44) {
      for (const s of d === mid ? [mid] : [d, length - d]) {
        if (c.name === 'Summit' && Math.abs(s - mid) < 104) continue;
        const pole = point(s),
          y = base + height(s);
        structures.box(steel, pole.x, y + 4, pole.z, 0.16, 8, 0.16);
        structures.box(amber, pole.x, y + 0.75, pole.z, 0.32, 1, 0.32);
        for (const side of [-1, 1]) {
          const head = point(s, side * 3.35);
          structures.bar(steel, [pole.x, y + 7.2, pole.z], [head.x, y + 8.45, head.z], 0.1);
          structures.box('#273b50', head.x, y + 8.42, head.z, 0.65, 0.22, 1.65, yaw);
          roadLamp(head,y+8.08);
          luminous.box('#fff5bc', head.x, y + 8.28, head.z, 0.58, 0.1, 1.52, yaw);
        }
      }
    }
    for (const [index, path] of c.frontage.entries()) {
      const side = index ? 1 : -1;
      lower.strip(path, 0, 8, '#586574', 0.12, true);
      paint.strip(path.slice(4, -4), 0, 0.14, cream, 0.154, true, true);
      for (const edge of [-1, 1]) paint.strip(path.slice(6, -6), edge * 3.78, 0.15, cream, 0.152, true);
      walk.strip(line(start, length - start, side * 24.5), 0, 2.8, '#d3bea0', 0.11, true);
      if (c.raised) {
        junctionPavement.disk(point(mid, 19 * side), 6, '#586574', 0.158);
        for (const dir of [-1, 1]) {
          const stop = mid + dir * 8;
          paint.strip([point(stop, side * 15.5), point(stop, side * 22.5)], 0, 0.42, cream, 0.19, true);
        }
      }
      for (const dir of [-1, 1]) {
        const s = dir === 1 ? start : length - start;
        const p = point(s - dir * 76);
        if (side === -dir) {
          arrow(point(s - dir * 63, side * 2.45), c.dx * dir, c.dz * dir);
          arrow(point(s - dir * 55, side * 6.2), c.dx * dir - c.dz * side * 0.34, c.dz * dir + c.dx * side * 0.34);
        }
        if (side === -dir)
          signs.push({
            ...p,
            y: base,
            yaw: yaw - (dir * Math.PI) / 2,
            title: '↑  ' + site(dir === 1 ? c.to : c.from).name,
            sub: '↖ Service road     ' + c.name + (c.raised ? ' Flyover' : ' Highway'),
            portal: true,
          });
        // Hatched splitter with reflective bollards where the lanes divide.
        const tip = s - dir * 31;
        const shoulder = [point(tip, side * 8), point(s, side * 11.6)];
        lower.strip(shoulder, 0, 6.6, '#40495b', 0.117, true);
        for (let j = 0; j < 8; j++) {
          const d = tip + dir * (4 + j * 3.4);
          const width = Math.min(6.3, Math.max(0.4, c.serviceOffset(d) - 12.5));
          paint.strip([point(d, side * 8.45), point(d + dir * 2, side * (8.45 + width))], 0, 0.38, cream, 0.184, true);
        }
        const gate = point(s + dir * 14, side * 14);
        signs.push({
          ...gate,
          y: base,
          yaw: yaw + (dir * Math.PI) / 2,
          title: 'Merge ahead',
          sub: 'Local exit  •  40 m',
          portal: false,
        });
        for (let i = 0; i < 6; i++) {
          const stud = point(s - dir * (4 + i * 4), side * (9.6 - i * 0.25));
          structures.box(amber, stud.x, base + 0.32, stud.z, 0.23, 0.63, 0.23, yaw);
        }
      }
      // Light the split, and mark the off-ramp with repeated amber reflectors.
      for (let d = start + 10; d < length - start; d += 48) {
        if (Math.abs(d - mid) < 16 || (c.name === 'Summit' && Math.abs(d - mid) < 104)) continue;
        const pole = point(d, side * 13),
          light = point(d, side * 15.5);
        structures.box(steel, pole.x, base + 3.1, pole.z, 0.14, 6.2, 0.14);
        structures.bar(steel, [pole.x, base + 6, pole.z], [light.x, base + 6.65, light.z], 0.09);
        roadLamp(light,base+6.32);
        luminous.box('#fff1ac', light.x, base + 6.55, light.z, 0.56, 0.18, 1.5, yaw);
        structures.box(amber, pole.x, base + 0.7, pole.z, 0.26, 1.4, 0.26);
      }
      // Solid verge rails end at the merges. Short approach rails separate
      // town traffic from the express lanes up to the same merge windows.
      const rail = (lo: number, hi: number, deck: boolean) => {
        const count = Math.ceil((hi - lo) / 10);
        for (let i = 0; i < count; i++) {
          const a = lo + ((hi - lo) * i) / count,
            b = lo + ((hi - lo) * (i + 1)) / count,
            s = (a + b) / 2;
          const h1 = height(a),
            h2 = height(b),
            h = (h1 + h2) / 2;
          const d1 = side * (c.halfWidth(a) - 0.22),
            d2 = side * (c.halfWidth(b) - 0.22);
          const p = point(s, (d1 + d2) / 2),
            span = Math.hypot(b - a, d2 - d1);
          const railYaw = yaw - Math.atan2(d2 - d1, b - a);
          const len = Math.hypot(span, h2 - h1) + 0.045;
          const slope = Math.atan2(h2 - h1, span);
          structures.box(concrete, p.x, base + h + 0.48, p.z, len, 0.94, 0.45, railYaw, 0, slope);
          structures.box(i % 2 ? amber : cream, p.x, base + h + 0.99, p.z, len, 0.12, 0.48, railYaw, 0, slope);
          barrier(p, base + h + 0.51, len, 1.12, 0.45, railYaw, slope);
          if (deck && Math.abs(s - mid) > 24 && h > 0.2) {
            structures.box('#66798b', p.x, base + h / 2 - 0.15, p.z, b - a + 0.06, h, 0.38, yaw);
            barrier(p, base + h / 2 - 0.12, b - a + 0.1, h, 0.42, yaw);
          }
        }
      };
      rail(32, start - 58, false);
      rail(start - 15, length - start + 15, c.raised);
      rail(length - start + 58, length - 32, false);
    }
    if (c.raised) {
      lower.strip(c.underpass, 0, 9, '#586574', 0.119, true);
      paint.strip(c.underpass, 0, 0.14, cream, 0.146, true);
      for (const side of [-1, 1]) {
        paint.strip(c.underpass, side * 4.24, 0.16, cream, 0.148, true);
        // Track the opening below the girder with a cyan band and yellow corner markers.
        const path=point(mid+side*7.75);
        structures.box('#b4c7ce',path.x,base+.07,path.z,6.25,.16,29.6,yaw);
        const kerb=point(mid+side*4.72);
        structures.box('#e2e3ce',kerb.x,base+.14,kerb.z,.28,.17,29.6,yaw);
        const mouth=point(mid,side*8.36);
        luminous.box('#74edf2',mouth.x,base+7.95,mouth.z,22,.19,.12,yaw);
        for(const wall of [-1,1]) {
          const q=point(mid+wall*10.96,side*7.98);
          luminous.box(amber,q.x,base+3.6,q.z,.15,6.8,.32,yaw);
        }
        const pier = point(mid + side * 12);
        structures.box(concrete, pier.x, base + 3.75, pier.z, 2, 7.5, 16.4, yaw);
        barrier(pier, base + 3.75, 2, 7.5, 16.4, yaw);
        for (const lateral of [-1, 1]) {
          const p = point(mid + side * 12, lateral * 8.22);
          for (let k = 0; k < 6; k++)
            structures.box(k % 2 ? steel : amber, p.x, base + 0.45 + k * 0.42, p.z, 2.05, 0.43, 0.25, yaw);
        }
      }
      const count = Math.ceil((length - 2 * start) / 5);
      for (let i = 0; i < count; i++) {
        const a = start + ((length - 2 * start) * i) / count,
          b = start + ((length - 2 * start) * (i + 1)) / count;
        const p = point((a + b) / 2),
          delta = height(b) - height(a);
        structures.box(
          '#8093a6',
          p.x,
          base + (height(a) + height(b)) / 2 - 0.5,
          p.z,
          Math.hypot(b - a, delta) + 0.04,
          1,
          16.65,
          yaw,
          0,
          Math.atan2(delta, b - a),
        );
      }
      for (const d of [-6, 0, 6]) {
        const lamp = point(mid, d);
        roadLamp(lamp,base+7.1,true);
        luminous.box('#caffff', lamp.x, base + 7.42, lamp.z, 4, 0.18, 0.5, yaw);
      }
    }
  }
  // Two-arm bends also need an apron. A shared end point alone leaves a
  // triangular hole between the outer corners of the two road ribbons.
  for (const [id, ends] of arms) {
    if (ends.length !== 2) continue;
    const p = node(id),
      radius = Math.max(...ends.map((e) => e.half)) + 2;
    junctionPavement.disk(p, radius, '#364155', 0.108);
    for (const side of [-1, 1]) {
      const edge = (arm: Arm, d: number, k: number) => ({
        x: p.x + arm.dir.x * d - arm.dir.z * k,
        z: p.z + arm.dir.z * d + arm.dir.x * k,
      });
      const a = edge(ends[0], 8, side * (ends[0].half - 0.23)),
        b = edge(ends[1], 8, -side * (ends[1].half - 0.23));
      const u = edge(ends[0], 0, side * (ends[0].half - 0.23)),
        v = edge(ends[1], 0, -side * (ends[1].half - 0.23));
      const arc = Array.from({ length: 17 }, (_, j) => {
        const t = j / 16,
          q = 1 - t;
        return {
          x: a.x * q ** 3 + 3 * u.x * q * q * t + 3 * v.x * q * t * t + b.x * t ** 3,
          z: a.z * q ** 3 + 3 * u.z * q * q * t + 3 * v.z * q * t * t + b.z * t ** 3,
        };
      });
      paint.strip(arc, 0, 0.16, cream, 0.146);
    }
  }
  for(const id of ['hills','forest','falls','adventure','airport','neon','sports','turbo','harbour','valley','palm','electro']){
    walk.strip(sample([node(id),site(id)]),0,3.4,'#e9cf98',.082);
  }
  const path = sample(localRoad);
  lower.strip(path, 0, 9.5, '#40495b', 0.073, true);
  paint.strip(path.slice(30,-30), 0, 0.18, cream, 0.108, true, true);
  for (const side of [-1, 1]) paint.strip(path.slice(40,-40), side * 4.48, 0.16, cream, 0.107, true);
  const ring = Array.from({ length: 97 }, (_, i) => ({
    x: circle.x + 17 * Math.cos((i * Math.PI) / 48),
    z: circle.z + 17 * Math.sin((i * Math.PI) / 48),
  }));
  lower.strip(ring, 0, 11, '#40495b', 0.145, true);
  paint.strip(ring, 0, 0.14, cream, 0.172, true, true);
  structures.drum(cream, circle.x, 0.18, circle.z, 11.6, 0.36, 1, 48);
  structures.drum('#73b955', circle.x, 0.39, circle.z, 11, 0.15, 1, 48);
  for (let i = 0; i < 12; i++)
    structures.puff(
      i % 2 ? '#257e67' : '#54a853',
      circle.x + 9 * Math.cos((i * Math.PI) / 6),
      0.7,
      circle.z + 9 * Math.sin((i * Math.PI) / 6),
      1.6,
      1,
      1.6,
    );
  // Join every three-way-or-larger road meeting with one continuous paved
  // apron, stop bars, zebra crossings, and a signal on each approach.
  for (const [id, approaches] of junctions) {
    const center = node(id), isRoundabout = roundabouts.has(id),
      // Wide diagonal carriageways extend beyond a small circular apron and
      // expose sidewalk triangles at the join. Cover their full corner sweep.
      radius = isRoundabout ? 13.5 : Math.max(11, ...approaches.map((arm) => arm.half * Math.SQRT2 + 1));
    if (isRoundabout) {
      const ring = Array.from({ length: 97 }, (_, i) => ({
        x: center.x + radius * Math.cos((i * Math.PI) / 48),
        z: center.z + radius * Math.sin((i * Math.PI) / 48),
      }));
      roundaboutRoad.strip(ring, 0, 9.5, '#364155', 0.105);
      paint.strip(ring, -4.45, 0.16, cream, 0.145);
      paint.strip(ring, 4.45, 0.16, cream, 0.145);
      structures.drum('#d9c18f', center.x, 0.18, center.z, 8.2, 0.34, 1, 48);
      structures.drum('#58a75a', center.x, 0.4, center.z, 7.7, 0.2, 1, 48);
      for (let i = 0; i < 8; i++)
        structures.puff(
          i % 2 ? '#287e57' : '#50a64f',
          center.x + 5.6 * Math.cos((i * Math.PI) / 4),
          1.15,
          center.z + 5.6 * Math.sin((i * Math.PI) / 4),
          1.35,
          1.1,
          1.35,
        );
      junctionIslands.push(center);
      // Painted arrows follow the circulating lane clockwise.
      for (let i = 0; i < 4; i++) {
        const angle = ((i + 0.5) * Math.PI) / 2,
          dx = Math.cos(angle),
          dz = Math.sin(angle);
        arrow({ x: center.x + dx * radius, z: center.z + dz * radius }, -dz, dx);
      }
    } else {
      junctionPavement.disk(center, radius, '#364155', 0.108);
      // Keep-clear box inside the crossing lines.
      const size = 6.8;
      const at = (x: number, z: number) => ({ x: center.x + x, z: center.z + z });
      const mark = (a: RoadPoint, b: RoadPoint) => paint.strip([a, b], 0, 0.24, '#ffca52', 0.17);
      for (const side of [-1, 1]) {
        mark(at(-size, side * size), at(size, side * size));
        mark(at(side * size, -size), at(side * size, size));
        for (let i = -3; i <= 3; i++) {
          const d = (i * size) / 2;
          mark(
            at(-size + Math.max(d, 0), side * (size + Math.min(d, 0))),
            at(size + Math.min(d, 0), side * (-size + Math.max(d, 0))),
          );
        }
      }
    }
    const axes = signalAxes(approaches.map(arm=>arm.dir));
    const period = (Math.max(...axes)+1)*12;
    for (const [armIndex,arm] of approaches.entries()) {
      const { x: dx, z: dz } = arm.dir, nx = -dz, nz = dx, half = arm.half;
      const crossStrip = (distance: number, width: number, color: string, halfSpan = half - 0.6) => {
        const x = center.x + dx * distance, z = center.z + dz * distance;
        paint.strip([{ x: x - nx * halfSpan, z: z - nz * halfSpan }, { x: x + nx * halfSpan, z: z + nz * halfSpan }], 0, width, color, 0.17);
      };
      const walkSpan = half - 0.12;
      const arrowAt=isRoundabout?31:25;
      arrow({x:center.x+dx*arrowAt+nx*2.35,z:center.z+dz*arrowAt+nz*2.35},-dx,-dz);
      if (isRoundabout) {
        // The graph spoke ends at the ring edge. Continue its pavement far
        // enough to carry the entry stop bar and full zebra crossing.
        roundaboutRoad.strip([
          { x: center.x + dx * (roundaboutRoadRadius - 0.2), z: center.z + dz * (roundaboutRoadRadius - 0.2) },
          { x: center.x + dx * 26, z: center.z + dz * 26 },
        ], 0, half * 2, '#364155', 0.106);
        crossStrip(26, 0.5, cream);
        for (let i = 0; i < 3; i++) crossStrip(22.5 + i * 1.0, 0.42, cream, walkSpan);
      } else {
        const at=(d:number,offset:number)=>({x:center.x+dx*d+nx*offset,z:center.z+dz*d+nz*offset});
        // Raised amber centre studs on the approach to each crossing.
        for(const distance of [19.5,22.5,25.5,28.5]){
          const q=at(distance,0);
          luminous.box('#ffcc63',q.x,ground(q.x,q.z)+.205,q.z,.17,.045,.22,Math.atan2(dx,dz));
        }
        // Stop only the incoming left-hand lanes. Leave a gap before the zebra.
        paint.strip([at(18.6,.22),at(18.6,half-.24)],0,.57,cream,.176);
        for(let i=0;i<5;i++) crossStrip(13.6+i*.9,.5,cream,walkSpan);
        const yaw=Math.atan2(dx,dz),axisIndex=axes[armIndex];
        const post=at(11.8,half+1.55),base=ground(post.x,post.z);
        const head=at(11.8,half*.52),y=base+6.3;
        structures.drum(steel,post.x,base+3.57,post.z,.15,7.14,.75,8);
        for(let i=0;i<5;i++)structures.drum(i%2?amber:steel,post.x,base+.23+i*.34,post.z,.23,.34,1,8);
        structures.bar(steel,[post.x,base+7.1,post.z],[head.x,base+7.1,head.z],.12);
        structures.bar(steel,[post.x,base+5.68,post.z],[head.x,base+7.1,head.z],.066);
        for(const [lateral,h] of [[half*.52,y],[half+1.55,base+4.05]]) {
          const board=at(11.98,lateral),lens=at(12.26,lateral);
          structures.box(amber,board.x,h,board.z,1.06,2.22,.38,yaw);
          const face=at(12.19,lateral);
          structures.box('#142536',face.x,h,face.z,.93,2.08,.13,yaw);
          signalPosts.push({...lens,y:h,yaw,phase:(period-axisIndex*12)%period,period});
        }
        const lamp=at(11.8,half*.52);
        luminous.box('#ffedb1',lamp.x,base+7.28,lamp.z,1.6,.14,.48,yaw);
        roadLamp(lamp,base+7.42);
      }
    }
  }
  for (const id of ['central', 'sports', 'valley', 'market', 'beach', 'neon']) {
    const p = node(id),
      x = p.x + (id === 'central' ? -35 : id === 'market' ? 32 : id === 'sports' || id === 'neon' ? 24 : -23),
      z = p.z + (id === 'valley' ? -14 : 14);
    structures.box('#d8c6a9',x,.09,z,10,.18,4);
    structures.box('#127b79', x, 2.9, z, 7, 0.25, 2.8);
    structures.box('#85bbc2', x, 1.5, z+1, 6.9, 2.6, .12);
    for (const side of [-1, 1]) structures.box(concrete, x + side * 3, 1.45, z + 1, 0.19, 2.9, 0.19);
    structures.box(amber, x, 0.52, z, 5, 0.24, 0.7);
    signs.push({ x: x + 4, y: 0, z, yaw: Math.PI, title: 'BUS  •  SparkGo', sub: site(id).name, portal: false });
  }
  return {
    'Road carriageways': road.bake(),
    'Ground level underpass': lower.bake(),
    'Road markings': paint.bake(),
    'Junction aprons': junctionPavement.bake(),
    'Roundabout carriageways': roundaboutRoad.bake(),
    'Protected cycleways': cycle.bake(),
    Footpaths: walk.bake(),
  };
}
const surfaces = network();
function flyoverStructure() {
  const b = new Toys();
  // A continuous girder, parapets and reflectors follow the grade at five metre intervals.
  for (let s = -340; s < 340; s += 5) {
    if (s % 10 === 0)
      for (const side of [-1, 1]) {
        barrier(
          station(s + 5, side * 8),
          deckHeight(s + 5) + 0.65,
          10.1,
          1.3,
          0.52,
          bearing,
          Math.atan2(deckHeight(s + 10) - deckHeight(s), 10),
        );
      }
    const y1 = deckHeight(s),
      y2 = deckHeight(s + 5),
      y = (y1 + y2) / 2,
      roll = Math.atan2(y2 - y1, 5);
    const box = (c: string, d: number, h: number, w: number, t: number) => {
      const p = station(s + 2.5, d);
      b.box(c, p.x, y + h, p.z, 5.08, t, w, bearing, 0, roll);
    };
    box(concrete, 0, -0.36, 16.3, 0.76);
    for (const side of [-1, 1]) {
      box(steel, side * 5.8, -1.12, 1.25, 1);
      box(concrete, side * 8, 0.62, 0.52, 1.18);
      box(amber, side * 8, 0.99, 0.55, 0.19);
      box(cream, side * 8, 1.24, 0.59, 0.12);
      if (s % 20 === 0) {
        const p = station(s + 2.5, side * 8);
        b.box(amber, p.x, y + 1.42, p.z, 0.24, 0.28, 0.64, bearing);
      }
    }
  }
  // Edge lights follow the ramp grade. No extra supports in the driving lanes.
  for(let s=-320;s<=320;s+=32){
    for(const side of [-1,1]){
      const pole=station(s,side*8),head=station(s,side*5.2),y=deckHeight(s);
      b.bar(steel,[pole.x,y+1.2,pole.z],[pole.x,y+7.4,pole.z],.125,.72);
      b.bar(steel,[pole.x,y+7.35,pole.z],[head.x,y+8,head.z],.1);
      luminous.box('#ffeab2',head.x,y+7.9,head.z,1.55,.2,.68,bearing);
      roadLamp(head,y+7.7);
      const guide=station(s,side*7.71);
      luminous.box('#61ecff',guide.x,y+.68,guide.z,1.5,.17,.12,bearing);
    }
  }
  for (let s = -252; s <= 252; s += 56) {
    const h = deckHeight(s) - 1.57,
      p = station(s);
    b.box(concrete, p.x, h - 0.55, p.z, 3.4, 1.15, 15.6, bearing);
    for (const side of [-1, 1]) {
      const q = station(s, side * 4.6);
      barrier(q, h / 2, 2.8, h, 3.1, bearing);
      b.box('#8293a5', q.x, h / 2 - 0.5, q.z, 2.8, h - 1, 3.1, bearing);
      b.box(concrete, q.x, 0.48, q.z, 4.2, 0.96, 4.6, bearing);
      for (let i = 0; i < 3; i++) b.box(i % 2 ? steel : amber, q.x, 1.07 + i * 0.24, q.z, 2.86, 0.24, 3.16, bearing);
    }
  }
  for(const d of [-6,0,6]){
    const beam=station(0,d);
    luminous.box('#caffff',beam.x,10.24,beam.z,6,.16,.66,bearing);
    roadLamp(beam,10,true);
  }
  for (const side of [-1, 1]) {
    const end = side === 1 ? 'Neon Downtown' : 'Zity Central';
    const yaw = bearing - (side * Math.PI) / 2;
    for (const [s, title, sub] of [
      [-479, 'East Flyover  ↑', 'Local exit  ↗  •  Underpass'],
      [-337, end, '↑  Flyover entry'],
      [276, end, '↓  Exit ramp  •  65 m'],
    ] as const) {
      const p = station(s * side);
      signs.push({ ...p, y: deckHeight(s), yaw, title, sub, portal: true });
    }
    for (let s = 264; s < 312; s += 4) {
      const p = station(s * side),
        h = deckHeight(s) - 0.63;
      b.box('#92a0ab', p.x, h / 2, p.z, 4.1, h, 15.7, bearing);
    }
  }
  return b.bake();
}
const deck = flyoverStructure();
function tunnel() {
  const a = node('hills'),
    b = node('forest'),
    t = new Toys();
  const yaw = Math.atan2(a.z - b.z, b.x - a.x);
  const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,base=terrain(cx,cz);
  const local=(x:number,z:number)=>({x:cx+x*Math.cos(yaw)+z*Math.sin(yaw),z:cz-x*Math.sin(yaw)+z*Math.cos(yaw)});
  const strip=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const p=local(x,z);
    luminous.box(color,p.x,base+y,p.z,w,h,d,yaw);
  };
  t.box('#4d6072', 0, 10, 0, 190, 2, 28);
  for (const side of [-1, 1]) {
    barrier({ x: cx + Math.sin(yaw) * side * 13, z: cz + Math.cos(yaw) * side * 13 }, base+4.5, 190, 9, 1.5, yaw);
    t.box('#78899a', 0, 4.5, side * 13, 190, 9, 1.5);
    t.box(amber, 0, 1.15, side * 12.2, 190, 0.35, 0.15);
    t.box(concrete, side * 95, 10, 0, 3, 3, 31);
    for (const edge of [-1, 1]) t.box(concrete, side * 95, 4.5, edge * 13.9, 3, 9, 3);
    // Ribbed lining, recessed lights and reflective edge strips.
    for(let i=-90;i<=90;i+=12){
      t.box('#415367',i,4.42,side*12.09,.46,8.84,.29);
      t.box('#35485e',i,8.8,side*6,.48,.34,12);
      strip('#daffff',i,8.52,side*5.9,5.4,.16,.66);
      roadLamp(local(i,side*5.9),base+8.24,true);
      strip('#ffc456',i,1.65,side*11.87,1.36,.2,.12);
    }
    t.box('#3c536a',0,7.55,side*11.36,190,3.8,.4,0,-side*.64);
    strip('#65e5fa',0,5.98,side*11.92,190,.14,.14);
    strip('#61e5ff',side*96.56,8.69,0,.15,.22,25);
    for(const edge of [-1,1]){
      strip('#61e5ff',side*96.56,4.4,edge*12.46,.15,8.6,.22);
      for(let k=0;k<8;k++)t.box(k%2?amber:steel,side*96.57,.4+k*.75,edge*13.88,.2,.76,2.58);
    }
    const entry=local(side*96.8,0);
    signs.push({...entry,y:base+2.97,yaw:yaw+side*Math.PI/2,title:'MISTY HILLS',sub:'Tunnel  •  190 m',portal:true,mounted:true});
    for (let i = -88; i <= 88; i += 16) t.puff('#54776e', i, 5, side * 36, 17, 13, 9);
  }
  for (let i = -74; i <= 74; i += 17) t.puff('#578c62', i, 18, 0, 22, 8, 21);
  const geo=t.packed();
  // Bake the recessed fixtures' falloff onto the ribbed tunnel lining once.
  const {position,color}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=Math.abs(position.getZ(i));
    if(y>9||z>12.4)continue;
    const dx=x-Math.max(-90,Math.min(90,Math.round((x+90)/12)*12-90));
    const light=.52+.68*Math.exp(-.027*(dx*dx+(y-8.52)**2+(z-5.9)**2));
    color.setXYZ(i,Math.min(1,color.getX(i)*light),Math.min(1,color.getY(i)*light),Math.min(1,color.getZ(i)*light*1.08));
  }
  return { geo, yaw, cx,cz,base };
}
const hillside = tunnel(),
  fixtures = structures.finish(),
  emitters = luminous.finish();
function Sign({ x, y, z, yaw, title, sub, portal, mounted }: (typeof signs)[number]) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 144;
    const q = c.getContext('2d')!;
    q.fillStyle = portal ? '#12496a' : '#116459';
    q.fillRect(0, 0, 512, 144);
    q.strokeStyle = cream;
    q.lineWidth = 5;
    q.strokeRect(5, 5, 502, 134);
    q.textAlign = 'center';
    q.font = 'bold 48px system-ui';
    q.fillStyle = cream;
    q.fillText(title, 256, 64, 475);
    q.font = 'bold 36px system-ui';
    q.fillStyle = '#ffde79';
    q.fillText(sub, 256, 117, 470);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }, [title, sub, portal]);
  useEffect(() => () => texture.dispose(), [texture]);
  const h = portal ? 7.1 : 3.5,
    w = portal ? 12 : 5;
  return (
    <group position={[x, y, z]} rotation-y={yaw}>
      {!mounted && (portal ? [-9, 9] : [0]).map((d) => (
        <mesh key={d} position={[d, h / 2, 0]}>
          <boxGeometry args={[portal ? 0.43 : 0.16, h, portal ? 0.43 : 0.16]} />
          <meshStandardMaterial color={steel} />
        </mesh>
      ))}
      {portal && !mounted && (
        <mesh position={[0, h, 0]}>
          <boxGeometry args={[18.4, 0.54, 0.44]} />
          <meshStandardMaterial color={steel} />
        </mesh>
      )}
      <mesh position={[0, h, 0.32]}>
        <boxGeometry args={[w, w * 0.28125, 0.18]} />
        <meshStandardMaterial color={steel} />
      </mesh>
      <mesh position={[0, h, 0.42]}>
        <planeGeometry args={[w, w * 0.28125]} />
        <meshBasicMaterial map={texture} />
      </mesh>
    </group>
  );
}
function Parking() {
  return (
    <group name="district parking bays">
      <mesh position={[1366, 0.12, 477]} rotation-y={-0.08}>
        <boxGeometry args={[62, 0.14, 32]} />
        <meshStandardMaterial color="#343b49" />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[1341 + i * 7, 0.21, 477]} rotation-y={-0.08}>
          <boxGeometry args={[0.16, 0.025, 25]} />
          <meshBasicMaterial color="#f1e3b9" />
        </mesh>
      ))}
      <mesh position={[623, 0.12, 609]}>
        <boxGeometry args={[44, 0.14, 25]} />
        <meshStandardMaterial color="#343b49" />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={'p' + i} position={[606 + i * 7, 0.21, 609]}>
          <boxGeometry args={[0.16, 0.025, 20]} />
          <meshBasicMaterial color="#f1e3b9" />
        </mesh>
      ))}
    </group>
  );
}
const roadBatches = [
  nearby(fixtures,420), nearby(deck,630), nearby(emitters,420),
  ...Object.entries(surfaces).map(([name,geo])=>nearby(geo,name==='Road markings'?440:760))
];
export function RoadNetwork() {
  const strips=useRef<T.MeshBasicMaterial>(null);
  useFrame(()=>{
    const p=world.dismountAt ?? world.player;
    if(strips.current)strips.current.color.setScalar(.74+world.night*.84);
    for(const update of roadBatches)update(p.x,p.z);
  });
  return (
    <group name="Sparkzz Zity road network">
      {Object.entries(surfaces).map(([name, g]) => (
        <mesh key={name} name={name} geometry={g} receiveShadow>
          {name === 'Road markings' ? (
            <meshLambertMaterial vertexColors emissive="#56524a" polygonOffset polygonOffsetFactor={-1} />
          ) : (
            <SurfaceFinish finish={name === 'Footpaths' ? 'pavers' : 'asphalt'} />
          )}
        </mesh>
      ))}
      <mesh geometry={fixtures} name="Sparkzz east roundabout" receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={deck} name="East flyover piers and guardrails" castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh
        geometry={hillside.geo}
        name="Misty Hills drive-through tunnel"
        position={[hillside.cx,hillside.base,hillside.cz]}
        rotation-y={hillside.yaw}
        castShadow
      >
        <meshLambertMaterial vertexColors />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        {barriers.map((barrier, i) => (
          <CuboidCollider key={i} {...barrier} />
        ))}
        {[-1,1].map(side=><CuboidCollider key={side} position={[840+side*9,.61,1505]} args={[.2,.61,155]}/>)}
        <CylinderCollider position={[circle.x, 0.55, circle.z]} args={[0.55, 11.6]} />
        {junctionIslands.map((p, i) => <CylinderCollider key={'junction-island-' + i} position={[p.x, 0.55, p.z]} args={[0.55, 7.7]} />)}
      </RigidBody>
      <Parking />
      <Signals heads={signalPosts}/>
      <StreetLights sites={lamps}/>
      <mesh name="Road light strips" geometry={emitters} raycast={()=>{}}>
        <meshBasicMaterial ref={strips} vertexColors toneMapped={false}/>
      </mesh>
      {signs.map((sign, i) => (
        <Sign key={i} {...sign} />
      ))}
    </group>
  );
}
