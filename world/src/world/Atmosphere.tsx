import * as THREE from "three";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Sky, Stars } from "@react-three/drei";
import { skyDirection, type Conditions } from "../env/kasaragod";
import { music } from "../audio/music";
import { world } from "./state";
import { useQuality } from "./quality";
import { canvasTexture } from "./materials";

const lerp = THREE.MathUtils.lerp;
const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

/**
 * Sky, sun, moon, stars, clouds and fog for the current time and weather in Kasaragod.
 */
export function Atmosphere({ c }: { c: Conditions }) {
  const sunDir = useMemo(
    () => new THREE.Vector3(...skyDirection(c.sunAltitude, c.sunAzimuth)),
    [c.sunAltitude, c.sunAzimuth],
  );
  const moonDir = useMemo(
    () => new THREE.Vector3(...skyDirection(c.moonAltitude, c.moonAzimuth)),
    [c.moonAltitude, c.moonAzimuth],
  );
  const cloud = c.weather.cloudCover;
  const rainy = clamp01(c.weather.rain / 4);
  const foggy = c.weather.code === 45 || c.weather.code === 48 ? 1 : 0;
  const day = c.daylight;
  const sunLow = clamp01(1 - c.sunAltitude / 0.35); // warm light near sunrise/sunset

  // Light colours and strengths
  const sunColor = useMemo(
    () =>
      new THREE.Color("#fff1d9").lerp(
        new THREE.Color("#ff9053"),
        sunLow * 0.85,
      ),
    [sunLow],
  );
  const daylightMix = THREE.MathUtils.smoothstep(day, .12, .62);
  const sunIntensity = day * lerp(2.34, 1.36, cloud) * (1 - rainy * 0.26);
  const skyTint = useMemo(() => {
    const dayCol = new THREE.Color("#d5edff").lerp(
      new THREE.Color("#ccdfee"),
      cloud * 0.8,
    );
    const nightCol = new THREE.Color("#aabfff");
    return nightCol.lerp(dayCol, day);
  }, [day, cloud]);
  const groundTint = useMemo(
    () => new THREE.Color("#bc87a8").lerp(new THREE.Color("#ffd6bd"), day),
    [day],
  );
  const fogColor = useMemo(() => {
    const dusk = new THREE.Color("#ffa18d");
    const base = skyTint
      .clone()
      .lerp(new THREE.Color("#c9cfd6"), cloud * 0.5 * day);
    return base.lerp(dusk, sunLow * day * 0.65 * (1 - cloud))
      .lerp(new THREE.Color('#8744ad'), (1-day)*.85)
      .lerp(new THREE.Color('#56677f'), rainy * (.2 + .56 * day));
  }, [skyTint, cloud, day, sunLow, rainy]);

  const { scene } = useThree();
  useEffect(() => {
    // clear days see the hills a couple of kilometres off; rain and mist close in
    scene.fog = new THREE.FogExp2(
      fogColor,
      0.00145 + rainy * 0.006 + foggy * 0.012 + cloud * 0.0009,
    );
    scene.background = fogColor;
  }, [scene, fogColor, rainy, foggy, cloud]);

  // Shared live values for lamps, wet roads, swaying palms
  useEffect(() => {
    world.night = clamp01(1 - day * 1.4);
    world.wind = c.weather.wind;
    world.rain = c.weather.rain > 0.05 ? rainy : 0;
  }, [day, c.weather.wind, c.weather.rain, rainy]);
  useFrame((_, dt) => {
    const targetWet = c.weather.rain > 0.05 ? clamp01(0.45 + rainy) : 0;
    world.wet += (targetWet - world.wet) * Math.min(dt * 0.15, 1);
  });

  // The sun follows the visitor so shadows stay sharp nearby (over a smaller area on slow machines)
  const { settings } = useQuality();
  const sun = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    const b = settings.shadowBox;
    Object.assign(l.shadow.camera, { left: -b, right: b, top: b, bottom: -b });
    l.shadow.camera.updateProjectionMatrix();
    if (l.shadow.mapSize.x !== settings.shadowMap) {
      l.shadow.mapSize.set(settings.shadowMap, settings.shadowMap);
      l.shadow.map?.dispose();
      (l.shadow as { map: THREE.WebGLRenderTarget | null }).map = null;
    }
  }, [settings.shadowBox, settings.shadowMap]);
  // Reuse one shadow map after sunset. Snap the centre in light space
  // to whole texels so distant edges do not shimmer as the player walks.
  const key = useMemo(() => {
    const dir = moonDir.clone();
    dir.y = Math.max(dir.y, .52);
    dir.lerp(sunDir, daylightMix);
    dir.y = Math.max(dir.y, .32);
    dir.normalize();
    const right = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    const up = new THREE.Vector3().crossVectors(dir, right);
    return { dir, right, up };
  }, [daylightMix, moonDir, sunDir]);
  useFrame(() => {
    world.sunVector.copy(sunDir);
    const light = sun.current;
    if (!light) return;
    const center = light.target.position.copy(world.player);
    const step = settings.shadowBox * 2 / settings.shadowMap;
    for (const axis of [key.right, key.up]) {
      const d = center.dot(axis);
      center.addScaledVector(axis, Math.round(d / step) * step - d);
    }
    light.position.copy(center).addScaledVector(key.dir, 80);
    light.target.updateMatrixWorld();
  });

  const skySun: [number, number, number] = [
    sunDir.x * 100,
    sunDir.y * 100,
    sunDir.z * 100,
  ];
  const envKey = `${Math.round(c.sunAltitude * 40)}-${Math.round(cloud * 10)}-${Math.round(rainy * 5)}`;
  const moonUp = c.moonAltitude > 0 && day < 0.6;

  return (
    <>
      <FollowCamera>
        <PaintedSky day={day} dusk={sunLow*day} />
        <mesh position={sunDir.clone().multiplyScalar(980)} raycast={()=>{}}>
          <sphereGeometry args={[54,32,16]}/><meshBasicMaterial color="#fff699" fog={false}/>
        </mesh>
        {moonUp&&<mesh position={moonDir.clone().multiplyScalar(960)} raycast={()=>{}}>
          <sphereGeometry args={[37,24,12]}/><meshBasicMaterial color="#fffadb" fog={false}/>
        </mesh>}
        <Overcast
          amount={Math.max(cloud * 0.36, rainy * 0.87, foggy * 0.93)}
          color={fogColor}
        />
        <Lightning active={c.weather.code >= 95} />
        <Clouds
          cover={cloud * settings.clouds}
          day={day}
          wind={c.weather.wind}
        />
        {day < 0.35 && cloud < 0.85 && (
          <Stars
            radius={600}
            depth={80}
            count={2500}
            factor={6}
            saturation={0}
            fade
            speed={0.4}
          />
        )}
      </FollowCamera>

      {/* Reflections on glass, metal and wet roads come from the same sky */}
      <Environment
        key={envKey}
        resolution={64}
        frames={1}
        background={false}
        environmentIntensity={0.35 + day * 0.35}
      >
        <Sky
          distance={4000}
          sunPosition={skySun}
          turbidity={lerp(4, 16, cloud)}
          rayleigh={1}
          mieCoefficient={0.006}
          mieDirectionalG={0.85}
        />
        <mesh scale={900}>
          <sphereGeometry args={[1, 16, 8]} />
          <meshBasicMaterial
            color={skyTint}
            side={THREE.BackSide}
            transparent
            opacity={0.4 + (1 - day) * 0.55}
          />
        </mesh>
      </Environment>

      <hemisphereLight
        args={[
          skyTint,
          groundTint,
          lerp(1.5, 1.78, day) + cloud * 0.35 * day,
        ]}
      />
      <directionalLight
        ref={sun}
        color={new THREE.Color('#b8d6ff').lerp(sunColor, daylightMix)}
        intensity={lerp((moonUp ? 1.25 : 1.05) * (1 - cloud * .32), sunIntensity, daylightMix)}
        castShadow
        shadow-radius={2.3}

        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-bias={-0.0004}
        shadow-normalBias={0.042}
      />
      <directionalLight position={[-24, 18, -32]} color="#ffaf78" intensity={.42 + .5 * (1-day)} />

    </>
  );
}

/** A grey dome that hides the blue sky when it's overcast or raining. */
function Overcast({ amount, color }: { amount: number; color: THREE.Color }) {
  if (amount < 0.02) return null;
  return (
    <mesh scale={1500} renderOrder={-1}>
      <sphereGeometry args={[1, 24, 12]} />
      <meshBasicMaterial
        color={color}
        side={THREE.BackSide}
        transparent
        opacity={amount}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}

/** The sky, clouds and stars go wherever you go (Kasaragod is wider than the sky dome). */
function FollowCamera({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) =>
    group.current?.position.set(camera.position.x, 0, camera.position.z),
  );
  return <group ref={group}>{children}</group>;
}

/** Soft cloud billboards drifting with the wind. */
function Clouds({
  cover,
  day,
  wind,
}: {
  cover: number;
  day: number;
  wind: number;
}) {
  const count = Math.round(cover * 46);
  const texture = useMemo(
    () =>
      canvasTexture(256, 128, (g) => {
        g.clearRect(0, 0, 256, 128);
        for (let i = 0; i < 14; i++) {
          const x = 40 + Math.random() * 176;
          const y = 50 + Math.random() * 40;
          const r = 22 + Math.random() * 34;
          const grad = g.createRadialGradient(x, y, 0, x, y, r);
          grad.addColorStop(0, "rgba(255,255,255,0.9)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = grad;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }),
    [],
  );
  const clouds = useMemo(
    () =>
      Array.from({ length: 46 }, () => {
        const a = Math.random() * Math.PI * 2;
        const d = 220 + Math.random() * 520;
        return {
          x: Math.cos(a) * d,
          z: Math.sin(a) * d,
          y: 140 + Math.random() * 120,
          s: 120 + Math.random() * 160,
        };
      }),
    [],
  );
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (group.current)
      group.current.position.x =
        (group.current.position.x + dt * wind * 0.08) % 400;
  });
  const shade = new THREE.Color("#ffffff").lerp(
    new THREE.Color("#2a3140"),
    1 - day,
  );
  return (
    <group ref={group}>
      {clouds.slice(0, count).map((cl, i) => (
        <sprite
          key={i}
          position={[cl.x, cl.y, cl.z]}
          scale={[cl.s, cl.s * 0.45, 1]}
        >
          <spriteMaterial
            map={texture}
            color={shade}
            transparent
            opacity={0.55 + cover * 0.4}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      ))}
    </group>
  );
}

/** Thunderstorms: the odd flash of lightning. */
function Lightning({ active }: { active: boolean }) {
  const light = useRef<THREE.AmbientLight>(null);
  const bolt = useRef<THREE.LineSegments>(null);
  const next = useRef(0);
  const struck = useRef(-10);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)'), []);
  const shape = useMemo(() => {
    const points: number[] = [];
    let x = 0;
    for (let i=0; i<16; i++) {
      const end = x + 19*Math.sin(i*13.8);
      const y = 239-i*14;
      points.push(x,y,0, end,y-14,0);
      if (i===4 || i===9) points.push(x,y,0,x-32,y-19,0,x-32,y-19,0,x-51,y-52,0);
      x=end;
    }
    return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  },[]);
  useFrame(({clock})=>{
    if (!light.current || !bolt.current) return;
    const t=clock.elapsedTime;
    if (!active || document.hidden) {
      light.current.intensity=0;
      bolt.current.visible=false;
      next.current=t+4;
      return;
    }
    if (!next.current) next.current=t+4;
    if (t>=next.current) {
      struck.current=t;
      next.current=t+9+Math.random()*10;
      const angle=Math.random()*Math.PI*2, distance=380+Math.random()*300;
      bolt.current.position.set(Math.sin(angle)*distance,0,Math.cos(angle)*distance);
      bolt.current.rotation.y=angle;
      music.thunder(distance/343);
    }
    const age=t-struck.current;
    bolt.current.visible=!reduced.matches && age<.36;
    light.current.intensity=reduced.matches ? 0 : 1.22*Math.exp(-age*4.);
  });
  return <>
    <lineSegments name="Storm bolt" ref={bolt} geometry={shape} visible={false} raycast={()=>{}}>
      <lineBasicMaterial fog={false} color="#edf5ff" transparent opacity={.83} depthWrite={false}/>
    </lineSegments>
    <ambientLight ref={light} name="Storm light" color="#dfe7ff" intensity={0}/>
  </>;
}

function PaintedSky({day,dusk}:{day:number;dusk:number}){
 const uniforms=useMemo(()=>({day:{value:day},dusk:{value:dusk},time:{value:0}}),[])
 useFrame(({clock})=>{uniforms.day.value=day;uniforms.dusk.value=dusk;uniforms.time.value=clock.elapsedTime})
 return <mesh renderOrder={-2} raycast={()=>{}}>
 <sphereGeometry args={[3500,48,32]}/>
 <shaderMaterial uniforms={uniforms} side={THREE.BackSide} depthWrite={false}
 vertexShader={`varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
 fragmentShader={`varying vec3 v;
 uniform float day,dusk,time;
 void main(){
 vec3 d=normalize(v);
 float h=max(0.,d.y),a=atan(d.x,-d.z);
 vec3 edge=mix(vec3(1.,.22,.09),vec3(1.,.55,.27),day);
 vec3 band=mix(vec3(.52,.033,.28),vec3(.94,.19,.45),day);
 vec3 dome=mix(vec3(.055,.012,.26),vec3(.13,.14,.78),day);
 vec3 sky=mix(edge,band,smoothstep(0.,.23,h));
 sky=mix(sky,dome,smoothstep(.12,.56,h));
 sky=mix(sky,dome*.23,smoothstep(.49,1.,h));
 float k=a+time*.006;
 float f=sin(9.*k)*.026+cos(21.*k)*.018+cos(57.*k)*.006;
 float p=h-.19-.065*sin(k*4.)-f;
 float cloud=smoothstep(-.012,.002,p)*(1.-smoothstep(.013,.022,p+f*.8));
 sky=mix(sky,vec3(1.,.38,.24),cloud*.54);
 sky+=vec3(1.,.42,.23)*(.8+dusk)*pow(max(0.,dot(d,normalize(vec3(.45,.15,-1.)))),42.);
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`}/></mesh>
}
