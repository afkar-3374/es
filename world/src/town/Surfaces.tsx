import * as T from 'three';
import { useFrame } from '@react-three/fiber';
import { ripples } from '../world/ripples';
import { corridors } from './island';
import { world } from '../world/state';

type Finish = 'land' | 'asphalt' | 'pavers';
const maps = new Map<Finish, T.CanvasTexture>();

// Small, linear greyscale detail maps modulate the original painted colours.
// Seeded grain keeps the pattern stable across district unloads and reloads.
function detail(finish: Finish) {
  const cached = maps.get(finish);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  let seed = 71;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const fill = (value: number) => { ctx.fillStyle = 'rgb(' + [value,value,value].join(',') + ')'; };
  const paving = finish === 'pavers';
  fill(paving ? 155 : 234);
  ctx.fillRect(0,0,256,256);
  if (paving) {
    for (let row=0; row<8; row++) for (let col=-1; col<4; col++) {
      const x = col*64 + (row%2)*32;
      fill(251);
      ctx.fillRect(x,row*32,63,31);
      fill(216 + random()*31);
      ctx.fillRect(x+1,row*32+1,62,30);
    }
  }
  const grass = finish === 'land';
  for (let i=0; i<(grass ? 1700 : 10500); i++) {
    const x = random()*256, y = random()*256;
    fill(random() > .5 ? 255 : grass ? 180 : 146);
    if (grass) {
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+2,y-4);
      ctx.lineTo(x+2,y-1);
      ctx.lineTo(x+5,y-3);
      ctx.lineTo(x+3,y);
      ctx.fill();
    } else ctx.fillRect(x,y,random()*2,.9);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 2;
  maps.set(finish,map);
  return map;
}

// Project in metres so adjoining strips meet without stretching. Keep vertical
// facades plain and give only the selected district lights a night emission.
const night = { value: 0 };
function project(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
    #include <uv_vertex>
    vMapUv = position.xz * 0.25;
  `);
}
function architecture(shader: T.WebGLProgramParametersWithUniforms) {
  project(shader);
  shader.uniforms.zityNight = night;
  shader.vertexShader = 'attribute float lamp; varying vec3 finishMask;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      finishMask = vec3(step(0.98,normal.y) * step(position.y,0.15), lamp,
        (1. - abs(normal.y)) * (1. - smoothstep(0., 9., position.y)));
    `);
  shader.fragmentShader = 'uniform float zityNight; varying vec3 finishMask;\n' +
    shader.fragmentShader.replace('#include <map_fragment>', `
      diffuseColor.rgb *= mix(vec3(1.),vec3(.64,.72,.84),finishMask.z);
      diffuseColor.rgb *= mix(vec3(1.),texture2D(map,vMapUv).rgb,finishMask.x);
    `).replace('#include <emissivemap_fragment>', `
      totalEmissiveRadiance += diffuseColor.rgb * finishMask.y * zityNight;
    `);
}

// Use the existing sky environment. No extra scene render or reflection camera.
const weather = { value: new T.Vector3() };
const summit = corridors.find(c => c.name === 'Summit')!;
const midpoint = summit.point(summit.length / 2);
const tunnelAxis = new T.Vector4(midpoint.x, midpoint.z, summit.dx, summit.dz);
function asphalt(shader: T.WebGLProgramParametersWithUniforms) {
  project(shader);
  shader.uniforms.roadWeather = weather;
  // Project each road point onto the tunnel axis so both portals remain dry
  // inside even when the camera is outside.
  shader.uniforms.tunnelAxis = { value: tunnelAxis };
  shader.vertexShader = 'uniform vec4 tunnelAxis; varying vec2 tunnelPoint;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec2 deltaXZ = (modelMatrix * vec4(position, 1.)).xz - tunnelAxis.xy;
      tunnelPoint = vec2(dot(deltaXZ, tunnelAxis.zw), dot(deltaXZ, vec2(-tunnelAxis.w, tunnelAxis.z)));
    `);
  shader.fragmentShader = 'varying vec2 tunnelPoint; uniform vec3 roadWeather;\n' + ripples +
    shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      if (roadWeather.x > .01) {
        vec2 p = vMapUv * 4.;
        float puddle = sin(p.x*1.33+sin(p.y)) + sin(p.y*.72+p.x*.46) + .38*cos(p.x*3.+p.y*2.);
        float wet = roadWeather.x * smoothstep(-1.4,.75,puddle);
        float rings = 0.;
        bool covered = abs(tunnelPoint.x) < 95. && abs(tunnelPoint.y) < 12.25;
        if (!covered && wet>.2 && roadWeather.y>0. && vViewPosition.z<30.)
          rings = impacts(p,roadWeather.z)*roadWeather.y*(1.-smoothstep(12.,30.,vViewPosition.z));
        roughnessFactor = mix(.93,.12,wet) + rings*.12;
        diffuseColor.rgb *= 1.-roadWeather.x*.22-wet*.23;
        totalEmissiveRadiance += rings*wet*vec3(.09,.12,.14);
      }
    `);
}
function Asphalt() {
  useFrame(({clock})=>{weather.value.set(world.wet,world.rain,clock.elapsedTime);});
  return <meshStandardMaterial vertexColors roughness={.93} map={detail('asphalt')} onBeforeCompile={asphalt}/>;
}

export function SurfaceFinish({finish}: {finish: Finish}) {
  if (finish === 'asphalt') return <Asphalt/>;
  return <meshLambertMaterial vertexColors map={detail(finish)} onBeforeCompile={project} />;
}
export function DistrictFinish() {
  useFrame(() => { night.value = world.night; });
  return <meshLambertMaterial vertexColors map={detail('pavers')} onBeforeCompile={architecture} />;
}
