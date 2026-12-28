import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Euler } from 'three';
import { audio, sfx } from '../game/sfx';
import { hazards } from '../world/roadClub';
import { spatial } from '../world/graphics';
import { visibleAnimals } from './encounters';
import { world } from '../world/state';
import { site } from './island';
import { scene } from './client';

// Reuse the game's audio context. A filtered noise loop, one traffic voice
// and short calls keep node count independent of population.
function mix(c: AudioContext) {
  const master = c.createGain();
  master.connect(c.destination);
  function channel() {
    const gain = c.createGain(),
      pan = c.createStereoPanner();
    gain.gain.value = 0;
    gain.connect(pan).connect(master);
    return { gain, pan };
  }
  const water = channel(),
    street = channel(),
    engine = c.createOscillator();
  engine.type = 'triangle';
  engine.connect(street.gain);
  engine.start();
  const noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const surf = c.createBufferSource(),
    filter = c.createBiquadFilter();
  surf.buffer = noise;
  surf.loop = true;
  filter.frequency.value = 770;
  surf.connect(filter).connect(water.gain);
  surf.start();
  let next = 0;
  const mute = () => {
    master.gain.setTargetAtTime(0, c.currentTime, 0.025);
  };
  document.addEventListener('visibilitychange', mute);
  return {
    stop() {
      document.removeEventListener('visibilitychange', mute);
      engine.stop();
      surf.stop();
      master.disconnect();
    },
    update(x: number, z: number, yaw: number) {
      if (!sfx.enabled || document.hidden || world.indoors || scene.room) {
        mute();
        return;
      }
      const t = c.currentTime;
      master.gain.setTargetAtTime(1, t, 0.08);
      const falls = site('falls'),
        beach = site('beach');
      const cascade = spatial(falls.x - x, falls.z - 23 - z, yaw, 95);
      const waves = spatial(beach.x - 30 - x, beach.z - z, yaw, 125);
      const w = cascade.level > waves.level ? cascade : waves;
      water.gain.gain.setTargetAtTime(w.level * (0.29 + 0.048 * Math.sin(t * 1.7)), t, 0.32);
      water.pan.pan.setTargetAtTime(w.pan, t, 0.15);
      let level = 0,
        pan = 0;
      for (const [p, k] of hazards) {
        if (k !== 'Traffic') continue;
        const a = spatial(p.x - x, p.z - z, yaw, 34);
        if (a.level > level) {
          level = a.level;
          pan = a.pan;
        }
      }
      engine.frequency.setTargetAtTime(54 + level * 49, t, 0.18);
      street.gain.gain.setTargetAtTime(level * 0.043, t, 0.11);
      street.pan.pan.setTargetAtTime(pan, t, 0.1);
      if (t < next) return;
      next = t + 1;
      for (const m of visibleAnimals) {
        const pitch = (
          {
            parrot: 2250,
            gull: 1110,
            pigeon: 475,
            owl: 380,
            hornbill: 930,
            dog: 168,
            cat: 580,
            cow: 105,
            goat: 280,
          } as Record<string, number>
        )[m.kind];
        if (!pitch || m.rescued) continue;
        const a = spatial(m.x - x, m.z - z, yaw, 25);
        if (a.level < 0.01) continue;
        const voice = c.createOscillator(),
          call = channel();
        voice.type = pitch > 800 ? 'sine' : 'triangle';
        voice.frequency.setValueAtTime(pitch, t);
        voice.frequency.exponentialRampToValueAtTime(pitch * 1.31, t + 0.065);
        const duration = pitch > 800 ? 0.2 : 0.48;
        voice.frequency.exponentialRampToValueAtTime(pitch * 0.77, t + duration);
        call.pan.pan.value = a.pan;
        call.gain.gain.setValueAtTime(0, t);
        call.gain.gain.linearRampToValueAtTime(a.level * (pitch > 800 ? 0.024 : 0.057), t + 0.035);
        call.gain.gain.linearRampToValueAtTime(0, t + duration);
        voice.connect(call.gain);
        voice.onended = () => {
          call.pan.disconnect();
          call.gain.disconnect();
        };
        voice.start();
        voice.stop(t + duration);
        next = t + 3 + Math.random() * 5;
        break;
      }
    },
  };
}
export function Spatial() {
  const output = useRef<ReturnType<typeof mix> | null>(null),
    last = useRef(-1),
    angles = useRef(new Euler());
  useEffect(() => {
    const unlock = () => {
      if (!output.current) {
        const c = audio();
        if (c?.createStereoPanner) output.current = mix(c);
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      output.current?.stop();
      output.current = null;
    };
  }, []);
  useFrame(({ camera, clock }) => {
    if (!output.current || clock.elapsedTime - last.current < 0.11) return;
    last.current = clock.elapsedTime;
    output.current.update(
      camera.position.x,
      camera.position.z,
      angles.current.setFromQuaternion(camera.quaternion, 'YXZ').y,
    );
  });
  return null;
}
