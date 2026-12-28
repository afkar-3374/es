import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { detail } from '../world/graphics';
import type { Obstacle } from '../world/roadClub';
import { terrain } from './island';

const wind = { time: { value: 0 }, gust: { value: 0 }, walker: { value: new T.Vector2() } };
export function updateWind(t: number) {
  wind.time.value = t;
  wind.gust.value = 0.35 + Math.min(1, world.wind / 32);
  wind.walker.value.set(world.player.x, world.player.z);
}
type Program = Parameters<T.MeshLambertMaterial['onBeforeCompile']>[0];
export function sway(shader: Program) {
  Object.assign(shader.uniforms, wind);
  shader.vertexShader =
    'uniform float gust,time;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 float leaf=smoothstep(.02,.18,color.g-color.r);
 transformed.xz+=leaf*gust*vec2(.18*sin(time*1.45+position.z*.29+position.y*.34),.09*cos(time+position.x*.28));`,
    );
}
function bend(shader: Program) {
  Object.assign(shader.uniforms, wind);
  shader.vertexShader =
    'uniform float gust,time;uniform vec2 walker;attribute float tip;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 vec2 d=position.xz-walker;
 float stepWeight=1.-smoothstep(.15,.92,length(d));
 transformed.xz+=tip*(vec2(.11,.05)*gust*sin(position.x*1.3+position.z+time*2.7)+d*stepWeight*.64);
 transformed.y-=tip*.15*stepWeight;`,
    );
}
export function Grass({ trees }: { trees: Obstacle[] }) {
  const mesh = useRef<T.Mesh>(null);
  const geo = useMemo(() => {
    const coords: number[] = [],
      tips: number[] = [];
    for (const tree of trees) {
      for (let i = 0; i < 48; i++) {
        const a = i * 2.4 + tree.x,
          r = 0.72 + (i % 12) * 0.24;
        const x = tree.x + Math.cos(a) * r,
          z = tree.z + Math.sin(a) * r,
          y = terrain(x, z);
        if (y < 0 || Math.abs(y - tree.y) > 1.6) continue;
        for (let j = 0; j < 3; j++) {
          const dx = 0.062 * Math.sin(j * 2 + a),
            dz = 0.062 * Math.cos(j * 2 + a);
          coords.push(
            x - dx,
            y - 0.055,
            z - dz,
            x + dx,
            y - 0.055,
            z + dz,
            x + 3 * dz,
            y + 0.21 + 0.045 * j,
            z - 3 * dx,
          );
          tips.push(0, 0, 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setAttribute('tip', new T.Float32BufferAttribute(tips, 1));
    g.computeVertexNormals();
    g.computeBoundingBox();
    return g;
  }, [trees]);
  useFrame(() => {
    if (mesh.current)
      mesh.current.visible = geo.boundingBox!.distanceToPoint(world.player) < [115, 70, 36][detail.pressure];
  });
  return (
    <mesh name="Meadow" ref={mesh} geometry={geo} raycast={() => {}}>
      <meshLambertMaterial color="#69a744" side={T.DoubleSide} onBeforeCompile={bend} />
    </mesh>
  );
}
