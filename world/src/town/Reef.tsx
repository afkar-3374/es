import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { world } from '../world/state';
import { terrain } from './island';
import { Toys } from './Toys';

function shelf() {
  const b = new Toys();
  for (let i = 0; i < 60; i++) {
    const x = -1699 - ((i * 37) % 31),
      z = -342 + 14 * Math.sin(i * 19.1),
      y = terrain(x, z);
    const coral = ['#ffaa43', '#de5293', '#ed7756', '#3fc7a3'][i % 4];
    b.puff('#36677b', x, y, z, 1.1, 0.55, 0.94);
    for (const side of [-1, 1]) {
      b.bar(coral, [x, y + 0.28, z], [x + side * 0.4, y + 1.13, z], 0.098, 0.68);
      b.bar(coral, [x + side * 0.25, y + 0.83, z], [x + side * 0.66, y + 1.06, z + 0.32], 0.067, 0.6);
      b.puff(coral, x + side * 0.4, y + 1.13, z, 0.11);
    }
  }
  return b.packed();
}
export function Reef() {
  const dome = useRef<T.Mesh>(null),
    shoal = useRef<T.Group>(null),
    reef = useRef<T.Mesh>(null);
  const geo = useMemo(shelf, []);
  const fish = useMemo(() => {
    const b = new Toys();
    for (let i = 0; i < 15; i++) {
      const x = Math.cos(i * 1.8) * 2,
        y = Math.sin(i * 2.1) * 0.79,
        z = Math.cos(i * 7.2) * 3;
      b.puff(i % 2 ? '#ffd14c' : '#6aedfc', x, y, z, 0.1, 0.2, 0.33);
      b.puff('#ff8c41', x, y, z - 0.34, 0.07, 0.21, 0.13);
      for (const side of [-1, 1]) b.puff('#192040', x + side * 0.087, y + 0.03, z + 0.145, 0.032);
    }
    return b.packed();
  }, []);
  useFrame(({ camera, clock }) => {
    const wet = world.diving && world.swimming && camera.position.y < -0.79;
    dome.current!.visible = wet;
    const near = wet && Math.hypot(camera.position.x + 1713, camera.position.z + 342) < 34;
    reef.current!.visible = shoal.current!.visible = near;
    if (!wet) return;
    dome.current!.position.copy(camera.position);
    const t = clock.elapsedTime * 0.41;
    shoal.current!.position.set(-1711 + Math.cos(t) * 3, -3.78 + 0.6 * Math.cos(t * 2), -342 + Math.sin(t) * 5);
    shoal.current!.rotation.y = -t;
  });
  return (
    <>
      <mesh ref={dome} visible={false} raycast={() => {}}>
        <sphereGeometry args={[24, 32, 16]} />
        <shaderMaterial
          side={T.BackSide}
          vertexShader="varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying vec3 v;void main(){float h=smoothstep(-.4,.92,normalize(v).y);gl_FragColor=vec4(mix(vec3(.02,.17,.29),vec3(.23,.83,.82),h),1.);}"
        />
      </mesh>
      <mesh visible={false} ref={reef} geometry={geo} raycast={() => {}}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <group visible={false} ref={shoal}>
        <mesh geometry={fish} raycast={() => {}}>
          <meshLambertMaterial vertexColors />
        </mesh>
      </group>
    </>
  );
}
