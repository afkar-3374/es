import {useDistrictConditions} from "./town/Expansion";
import {LensControls,LensRig} from "./town/Lens";
import {AdventureWorld} from './town/AdventureWorld';
import {Adventures} from './town/Adventures';
import {Emergency} from './world/Emergency';
import { Pacing } from './world/Pacing';
import { Zity } from './town/Zity';
import { LocalFigure } from './town/Figure';




import { TownPhone } from './town/Phone';
import { Neighbourhood } from './town/Neighbourhood';
import { scene } from './town/client';
import './town/style.css';
import * as THREE from 'three';
import { Component, type PropsWithChildren, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { QualityControl } from './world/QualityControl';
import { useQuality } from './world/quality';
import { LampPool } from './world/Lamps';

import { Physics } from '@react-three/rapier';
import { useConditions } from './env/useConditions';
import { Atmosphere } from './world/Atmosphere';
import { Rain } from './world/Rain';
import { ground as groundAt,centralWalk } from './town/island';
import { Peers } from './world/Peers';
import { Chat } from './ui/Chat';
import { Minimap } from './town/ZityMap';
import { goFullscreen, keepFullscreen, trackKeyboard } from './ui/Landscape';
import { net, peers, type Profile } from './net/net';
import { voice } from './net/voice';
import { Held } from './world/Held';
import { Vehicles } from './world/Vehicles';
import { music } from './audio/music';
import { Interactor } from './world/Interactor';
import { requestUse } from './world/interact';
import { Player } from './player/Player';


import { offer } from './game/trade';
import { Hud } from './ui/Hud';
import { Intro } from './ui/Intro';
import { TouchControls } from './ui/TouchControls';
import { Overlay } from './ui/Overlay';
import { BookReader } from './ui/BookReader';
import { useUiValue } from './world/interact';
import { world } from './world/state';
import { input, isTouch } from './player/input';
import { ride } from './world/ride';

/** Lock the mouse to the world for looking around (browsers may refuse; that's fine). */
function lockPointer() {
  try {
    const result = document.querySelector('canvas')?.requestPointerLock?.() as unknown as Promise<void> | undefined;
    result?.catch?.(() => {});
  } catch {
    /* not allowed here */
  }
}

// Start in Zity Central.
// For previews: ?cam=x,z,yaw starts the visitor somewhere else
const cam = new URLSearchParams(location.search).get('cam')?.split(',').map(Number);
const START: [number, number, number] = cam && cam.length >= 2 ? [cam[0], 1.2 + (cam[3] || 0), cam[1]] : [centralWalk.x+(Math.random() - 0.5) * 2, 1.2, centralWalk.z];
const START_YAW = cam && cam.length >= 3 ? cam[2] : 0;
const START_PITCH = cam && cam.length >= 5 ? cam[4] : 0.095;

// For profiling: ?off=vehicles,cafe,corner,library,held turns parts off
const OFF = new Set((new URLSearchParams(location.search).get('off') ?? '').split(','));

const DEBUG = new URLSearchParams(location.search).has('debug');
// For previews: ?debug exposes a way to press "use" from the console
if (new URLSearchParams(location.search).has('debug'))
  Object.assign(window, {
    esUse: requestUse,
    esWorld: world,
    esSay: net.say,
    esRide: ride,
    esInput: input,
    esPeers: peers,
    esGround: groundAt,

    esOffer: offer,
    esNet: net,
  });

world.player.set(START[0], 0, START[2]);
world.avatar.copy(world.player);

function CameraControl({ entered, ready }: {entered:boolean;ready:()=>void}) {
  const first = useRef(true);
  useFrame(({ camera, clock, size, gl, scene: root }) => {
    if (isTouch && camera instanceof THREE.PerspectiveCamera) {
      // Keep streets and turns visible on tall screens without changing landscape.
      const fov=70+Math.min(16,Math.max(0,1-size.width/size.height)*30);
      if(camera.fov!==fov){
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
    }
    if (!entered && !cam) {
      const wide = size.width / size.height > 1.12;
      camera.position.set(-10 + Math.sin(clock.elapsedTime * 0.12) * 1.3, wide ? 4.5 : 6, 17);
      camera.lookAt(wide ? -8 : 0, wide ? 5.75 : 1.7, 0);
    }
    if (first.current) {
      first.current = false;
      ready();
    }
    if (!scene.capture)
      scene.capture = () => {
        gl.render(root, camera);
        const image = document.createElement('canvas');
        const k = Math.min(1, 1200 / Math.max(gl.domElement.width, gl.domElement.height));
        image.width = k * gl.domElement.width;
        image.height = k * gl.domElement.height;
        image.getContext('2d')!.drawImage(gl.domElement, 0, 0, image.width, image.height);
        return image;
      };
  });
  return null;
}
class GraphicsUnavailable extends Error {}

function townRenderer(canvas: HTMLCanvasElement | OffscreenCanvas, antialias: boolean, powerPreference: WebGLPowerPreference) {
  // Reuse the real canvas so testing support doesn't consume a second GPU context.
  for (const options of [{ antialias, powerPreference }, { antialias: false, powerPreference: 'default' as const }]) {
    try {
      const context = canvas.getContext('webgl2', { ...options, alpha: true });
      if (context && !context.isContextLost()) {
        return new THREE.WebGLRenderer({ canvas, context, alpha: true, ...options });
      }
    } catch (error) {
      if (!(error instanceof Error) || !/webgl context/i.test(error.message)) throw error;
    }
  }
  throw new GraphicsUnavailable('WebGL 2 unavailable');
}

class GraphicsBoundary extends Component<PropsWithChildren> {
  state = { unavailable: false };

  static getDerivedStateFromError(error: unknown) {
    if (!(error instanceof GraphicsUnavailable)) throw error;
    return { unavailable: true };
  }

  render() {
    if (!this.state.unavailable) return this.props.children;
    return (
      <main style={{ position: 'fixed', inset: 0, overflow: 'auto', background: '#0d1424', color: '#fff', fontFamily: 'Nunito, sans-serif', pointerEvents: 'auto' }}>
        <section role="alert" style={{ maxWidth: 440, margin: '12vh auto', padding: 24 }}>
          <strong style={{ color: '#78e7ca' }}>Sparkzz Zity</strong>
          <h1 style={{ lineHeight: 1.15 }}>The 3D town couldn't start</h1>
          <p>This browser couldn't start WebGL 2. Close other 3D tabs and try again. If that doesn't help, open this link in an updated browser with graphics acceleration enabled.</p>
          <button type="button" onClick={() => window.location.reload()} style={{ cursor: 'pointer', padding: '12px 20px', border: 0, borderRadius: 12, background: '#78e7ca', color: '#0d1424', fontWeight: 800 }}>Try again</button>
          <p><a style={{ color: '#fff' }} href="https://electrosparkzz.in/">Visit Electrosparkzz</a></p>
        </section>
      </main>
    );
  }
}

export default function App() {
  return <GraphicsBoundary><Town /></GraphicsBoundary>;
}

function Town() {

  const [ready, setReady] = useState(false);
  const c = useDistrictConditions(useConditions());
  const [entered, setEntered] = useState(false);
  const book = useUiValue((s) => s.book);
  const gfx = useQuality();
  // the sound of rain follows the weather (once you've entered, so audio is allowed)
  useEffect(() => {
    if (entered) music.setRain(c.weather.rain > 0.05 ? Math.min(0.3 + c.weather.rain / 4, 1) : 0);
  }, [entered, c.weather.rain]);
  useEffect(trackKeyboard, []);
  useEffect(() => (entered ? keepFullscreen() : undefined), [entered]);

  const enter = useCallback((profile: Profile) => {
    setEntered(true);
    net.start(profile);
    voice.start();
    goFullscreen();
    music.setRain(world.rain);
    if (!isTouch) lockPointer();
  }, []);

  return (
    <>
      <Canvas
        frameloop="never"
        shadows="percentage"
        dpr={Math.min(gfx.settings.dpr, window.devicePixelRatio || 1)}
        // phones: the pixel density already softens edges, and multisampling costs a lot per frame
        gl={canvas => townRenderer(canvas, !isTouch && gfx.level > 0, gfx.mode === 'pretty' ? 'high-performance' : 'low-power')}
        camera={{ fov: 70, near: 0.1, far: 7000, position: [0, 1.85, 16.5] }}
        onCreated={({ gl }) => {
          scene.gl = gl.domElement;
          if (DEBUG) Object.assign(window, { esGl: gl });
          gl.toneMapping = THREE.NoToneMapping;
          gl.toneMappingExposure = 0.95;
        }}
        onClick={() => {
          if (!entered || isTouch || world.riding) return;
          if (!document.pointerLockElement) lockPointer();
          else requestUse(0, 0);
        }}
      >
        <Pacing entered={entered}/>
        <QualityControl />
        <Suspense fallback={null}>
          <Atmosphere c={c} />
          <LampPool />
          {/* Kinematic walkers and vehicles submit one target per frame. Avoid replaying the same target after slow frames. */}
          <Physics timeStep="vary" interpolate={false} gravity={[0, -9.81, 0]}>
            <Zity entered={entered} />
            {entered && <Neighbourhood />}
            {!OFF.has('vehicles') && <Vehicles />}
            {entered && <Peers />}{entered && <Emergency/>}{entered && <AdventureWorld/>}
            <Player start={START} startYaw={START_YAW} startPitch={START_PITCH} />
            {entered && <LocalFigure />}
          </Physics>
          <CameraControl entered={entered} ready={() => setReady(true)} />
          <Interactor />
          {entered && <LensRig/>}
          {!OFF.has('held') && <Held />}
          <Preload all />
          <Rain intensity={c.weather.rain > 0.05 ? Math.min(0.25 + c.weather.rain / 5, 1) : 0} wind={c.weather.wind} />
        </Suspense>
      </Canvas>

      {entered && isTouch && !book && <TouchControls />}
      {entered && <TownPhone />}
      {entered && <Hud c={c} />}
      {entered && <LensControls/>}

      {entered && <Overlay />}{entered && <Adventures/>}

      {entered && <Chat />}
      {entered && <Minimap />}
      <BookReader />
      {!entered && <Intro ready={ready} c={c} onEnter={enter} />}
    </>
  );
}
