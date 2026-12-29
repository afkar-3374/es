import atlas from './atlas.json';
import {Grass,sway,updateWind} from "./Grass";
import {detail,streamRadius} from "../world/graphics";
import {isTouch} from "../player/input";
import {treesByCell,type Obstacle} from '../world/roadClub'
import {useEffect} from 'react'
import {venues} from './venues';
import { nearby } from './nearby';
import { SurfaceFinish } from './Surfaces';
import { useMemo, useRef, useState } from 'react';
import * as T from 'three';
import { useFrame } from '@react-three/fiber';
import { cone, bridge, districts, offshore, terrain, step, limit, segments, roadPath, localRoad, servicePaths } from './island';
import { world } from '../world/state';
import { Toys } from './Toys';
import { rainbow } from './fairground';
import { Sea } from './Water';
import { RoadNetwork } from './RoadNetwork';

// Keep a single continuous surface. All decoration is streamed separately.
function surface() {
  const positions: number[] = [],
    colors: number[] = [];
  const color = new T.Color();
  function triangle(x: number, z: number, s: number) {
    if(x>cone.x-235 && z<cone.z+235)return;
    const a = terrain(x, z),
      b = terrain(x, z + s),
      c = terrain(x + s, z);
    const h = (a + b + c) / 3;
    if (Math.max(a, b, c) < -1) return;
    const beach = x < -1540 && Math.abs(z + 320) < 140;
    color.set(h < 0 || beach ? '#ffdfaa' : h > 98 ? '#387c70' : h > 64 ? '#58b68c' : '#87d875');
    color.multiplyScalar(0.95 + 0.05 * Math.sin(x * 0.029 + z * 0.067));
    positions.push(x, a, z, x, b, z + s, x + s, c, z);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  for (let z = -limit; z < limit; z += step)
    for (let x = -limit; x < limit; x += step) {
      triangle(x, z, step);
      triangle(x + step, z + step, -step);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function crossing() {
  const b = new Toys(),
    { x, start, end, half } = bridge;
  b.box('#545977', x, -0.15, (start + end) / 2, 2 * half, 0.35, end - start);
  for (let z = start; z < end; z += 10) {

    const tint = rainbow[((z - start) / 10) % rainbow.length];
    for (const side of [-1, 1]) {
      b.box(tint, x + side * half, 0.59, z + 5, 0.4, 1.18, 10);
      b.box('#fefbf0', x + side * half, 1.21, z + 5, 0.44, 0.1, 10);
      if ((z - start) % 50 === 0) b.drum('#46526e', x + side * 7, -5, z, 1, 10);
    }
  }
  return b.bake();
}

const corridors = [...segments.map(([a, b]) => roadPath(a, b)), localRoad, ...servicePaths].flatMap((path) =>
  path.slice(1).map((p, i) => [path[i], p]),
);
function clear(x: number, z: number) {
  if(Math.abs(x-1480)<184&&z>1530)return false;
  if(atlas.some(p=>Math.abs(x-p.x)<p.r+3&&Math.abs(z-p.z)<p.r+3))return false;
  if(x>cone.x-220 && z<cone.z+220)return false;
  if(offshore.some(d=>Math.hypot(x-d.x,z-d.z)<135))return false;
  if (districts.some((d) => Math.hypot(x - d.x, z - d.z) < (d.id === 'central' ? 135 : d.id === 'palm' ? 115 : 80)))
    return false;
  return corridors.every(([a, b]) => {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const f = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a.x - f * dx, z - a.z - f * dz) > 20;
  });
}

function Grove({ cell }: { cell: string }) {
  const {geo,trees} = useMemo(() => {
    const trees:Obstacle[]=[]
    const [cx, cz] = cell.split(',').map(Number),
      b = new Toys();
    let seed = (cx * 101 + cz * 193 + 1103) | 0;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    for (let i = 0; i < 44; i++) {
      const x = (cx + random()) * 200,
        z = (cz + random()) * 200,
        y = terrain(x, z);
      if (y < 0 || !clear(x, z)) continue;
      const h = 4 + random() * 7;
      if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<.85))continue;
      if(Object.values(venues).some(v=>Math.hypot(v.x-x,v.z-z)<14))continue;
      trees.push({x,y,z});b.drum('#845239', x, y + h * 0.27 - 0.6, z, 0.38, h * 0.65 + 1.2, 0.7, 6);
      b.puff(y > 45 ? '#237164' : i % 2 ? '#39965f' : '#6ab646', x, y + h * 0.77, z, h * 0.33, h * 0.48, h * 0.33);
      b.puff('#88cb59', x + 0.7, y + h * 0.96, z, h * 0.23, h * 0.26, h * 0.23);
    }
    return {geo:b.bake(),trees};
  }, [cell]);
  useEffect(()=>{treesByCell.set(cell,trees);return ()=>{treesByCell.delete(cell)}},[cell,trees]);
  return (
    <>
    <mesh name={"Grove "+cell} geometry={geo} castShadow raycast={()=>{}}>
      <meshLambertMaterial vertexColors onBeforeCompile={sway}/>
    </mesh>
    <Grass trees={trees}/>
    </>
  );
}
export function Terrain() {
  const geo = useMemo(surface, []),
    deck = useMemo(crossing, []);
  const updateRange=useMemo(()=>nearby(geo,1020),[geo]);
  useFrame(()=>updateRange(world.player.x,world.player.z));
  const [cells, setCells] = useState<string[]>([]);
  const last = useRef(-1);
  useFrame(({ clock }) => {
    updateWind(clock.elapsedTime);
    if (clock.elapsedTime - last.current < 0.08) return;
    last.current = clock.elapsedTime;
    const p = world.player,
      cx = Math.floor(p.x / 200),
      cz = Math.floor(p.z / 200);
    const wanted: string[] = [];
    for (let r = 0; r <= streamRadius(detail.pressure,isTouch); r++)
      for (let x = cx - r; x <= cx + r; x++)
        for (let z = cz - r; z <= cz + r; z++)
          if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) === r && Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5)) < 10)
            wanted.push(x + ',' + z);
    const missing = wanted.filter((c) => !cells.includes(c));
    if (missing.length || cells.length !== wanted.length)
      setCells([...cells.filter((c) => wanted.includes(c)), ...missing.slice(0, 3)]);
  });
  return (
    <>
      <mesh name="Island surface" geometry={geo} receiveShadow raycast={() => {}}>
        <SurfaceFinish finish="land" />
      </mesh>
      <Sea />
      <mesh name="Rainbow Bridge" geometry={deck} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <RoadNetwork />
      {cells.map((cell) => (
        <Grove key={cell} cell={cell} />
      ))}
    </>
  );
}
