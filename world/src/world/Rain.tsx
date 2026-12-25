import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { roadShelter } from '../town/island';
import { world } from './state';
import { useQuality } from './quality';

const MAX_DROPS = 3000;

// Wrap a world-space rain field around the camera in all three axes. Moving
// through the field gives parallax even on a flyover or high on the plateau.
const vertex = `
uniform float time, wind;
attribute float tail;
varying float fade;
void main(){
  float speed = 14. + 7. * fract(position.z * 4.73);
  vec3 velocity = vec3(wind, -speed, wind * .26);
  vec3 span = vec3(38., 25., 38.);
  vec3 offset = mod(position + velocity*time - cameraPosition + span*.5, span) - span*.5;
  offset -= velocity * tail * .035;
  float d = length(offset);
  fade = smoothstep(.65, 2.5, d) * (1. - smoothstep(10., 18., d)) * (1. - tail*.8);
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + offset, 1.);
}`;
const fragment = `
varying float fade;
void main(){
  gl_FragColor = vec4(.68,.84,1.,fade*.58);
  #include <colorspace_fragment>
}`;

export function Rain({ intensity, wind }: { intensity: number; wind: number }) {
  const { level } = useQuality();
  const count = Math.round([1450, 2200, MAX_DROPS][level] * THREE.MathUtils.clamp(intensity,0,1));
  const geometry = useMemo(() => {
    const positions = new Float32Array(MAX_DROPS * 6);
    const tails = new Float32Array(MAX_DROPS * 2);
    for (let i=0; i<MAX_DROPS; i++) {
      const x = Math.random()*38, y = Math.random()*25, z = Math.random()*38;
      positions.set([x,y,z,x,y,z], i*6);
      tails[i*2+1] = 1;
    }
    return new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(positions,3))
      .setAttribute('tail', new THREE.BufferAttribute(tails,1));
  }, []);
  useEffect(() => { geometry.setDrawRange(0,count*2); }, [geometry,count]);
  const uniforms = useMemo(()=>({time:{value:0},wind:{value:0}}),[]);
  const lines = useRef<THREE.LineSegments>(null);
  useFrame(({clock,camera}) => {
    if (!lines.current) return;
    const {x,y,z} = camera.position;
    lines.current.visible = !world.indoors && !roadShelter(x,y,z);
    uniforms.time.value = clock.elapsedTime;
    uniforms.wind.value = Math.min(wind / 5, 10);
  });
  if (!count) return null;
  return (
    <lineSegments name="Wind rain" ref={lines} geometry={geometry} frustumCulled={false} raycast={()=>{}}>
      <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false} />
    </lineSegments>
  );
}
