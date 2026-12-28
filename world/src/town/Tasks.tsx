import { useState, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { world } from '../world/state';
import { net, findHidden, toggleFind } from '../net/net';
import { action, api, phone, useTown, scene, town, townTime, alertTown } from './client';
import { travel } from './travel';
import jobs from './errands.json';
import './tasks.css';

function active(me = town().me) {
  const progress = me?.errand;
  const job = jobs.find((j) => j.id === progress?.id);
  if (!progress || !job) return;
  const point = job.steps[progress.step];
  const move = 'move' in point ? point.move || '' : '';
  return { job, point, progress, move };
}
function range(p: { x: number; z: number }) {
  return Math.hypot(world.player.x - p.x, world.player.z - p.z, world.player.y);
}
function useClock(ms: number) {
  const [, update] = useState(0);
  useEffect(() => {
    const t = setInterval(() => update((i) => i + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}
export function TaskMarker() {
  const { me } = useTown(),
    current = active(me);
  const gem = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (gem.current) {
      gem.current.rotation.y = clock.elapsedTime * 1.8;
      gem.current.position.y = 2.55 + 0.18 * Math.sin(clock.elapsedTime * 3);
    }
  });
  if (!current) return null;
  const { point } = current;
  return (
    <group name="Task marker" position={[point.x, 0.13, point.z]}>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.55, 1.74, 48]} />
        <meshBasicMaterial color="#7bfff0" toneMapped={false} />
      </mesh>
      <group ref={gem}>
        <mesh>
          <octahedronGeometry args={[0.43]} />
          <meshBasicMaterial color="#ffda60" toneMapped={false} />
        </mesh>
        <mesh scale={1.17}>
          <octahedronGeometry args={[0.43]} />
          <meshBasicMaterial color="#fffceb" wireframe />
        </mesh>
      </group>
    </group>
  );
}
let busy = false;
async function complete(move = '') {
  const here = active();
  if (!here || busy || scene.room || world.riding || world.seat || here.move !== move || range(here.point) > 2.8)
    return;
  const { progress, job } = here;
  busy = true;
  try {
    await api('signal', net.locationPacket());
    await action(
      'errand',
      { command: 'step', job: job.id, step: progress.step },
      progress.step + 1 === job.steps.length
        ? '✓ ' + job.name + '  ·  +' + job.pay + ' coins'
        : '✓ Next marker unlocked',
    );
  } catch {
    alertTown('Reconnect to finish this task');
  } finally {
    busy = false;
  }
}
export function TaskTracker() {
  useClock(230);
  const current = active(useTown().me);
  useEffect(() => {
    const gesture = (e: Event) => void complete((e as CustomEvent).detail);
    window.addEventListener('newbiee-move', gesture);
    return () => window.removeEventListener('newbiee-move', gesture);
  }, []);
  if (scene.phone || scene.driver || world.freeCam || world.seat || world.riding) return null;
  if (!current)
    return (
      <button className="wild-launch tasks-launch" onClick={() => phone('Tasks')}>
        ⚡ Tasks
      </button>
    );
  const { job, point, move, progress } = current,
    d = range(point),
    close = d <= 2.8 && !scene.room;
  const angle = Math.atan2(point.x - world.player.x, world.player.z - point.z) + world.heading;
  return (
    <div className="route-hint">
      <button onClick={() => phone('Tasks')}>
        <b>
          {progress.step + 1}/{job.steps.length} · {point.label}
        </b>
        <small>
          {close ? (
            move ? (
              'Tap ' + move + ' below'
            ) : (
              'Inside the marker'
            )
          ) : (
            <>
              {' '}
              <span style={{ display: 'inline-block', transform: 'rotate(' + angle + 'rad)' }}>↑</span>{' '}
              {Math.ceil(d)} m · {job.pay} coins
            </>
          )}
        </small>
      </button>
      {close && !move && (
        <button className="route-go" onClick={() => void complete()}>
          Do task
        </button>
      )}
    </div>
  );
}
export function Tasks() {
  const { me } = useTown(),
    current = active(me);
  useClock(500);
  async function start(job: (typeof jobs)[number]) {
    if (!me) return;
    if (await action('errand', { job: job.id, command: 'start' })) {
      if (scene.room || range(job.steps[0]) > 26) await travel(job.steps[0].x, job.steps[0].z + 6);
      else phone('');
    }
  }
  return (
    <section className="task-list">
      <div className="es-card">
        <small>AURORA QUAY</small>
        <h2>{me ? me.coins + ' coins' : 'Explore as a visitor'}</h2>
        {me
          ? (me.completedTasks || 0) + ' tasks completed · Follow the gold markers.'
          : 'Sign in to earn coins. You can chat, explore and react as a visitor.'}
      </div>
      {!me && <button onClick={() => location.reload()}>Back to sign in</button>}
      {current ? (
        <>
          <h3>
            {current.job.icon} {current.job.name} · {current.job.pay} coins
          </h3>
          {current.job.steps.map((p, i) => (
            <p key={i}>
              {i < current.progress.step ? '✓' : i === current.progress.step ? '→' : '○'} {p.label}
            </p>
          ))}
          <button className="primary" onClick={() => phone('')}>
            Follow marker
          </button>
          {range(current.point) > 180 && (
            <button onClick={() => travel(1476, 1764, 0, undefined, 0, false, 0.35)}>Return to Aurora Quay</button>
          )}
          <button onClick={() => action('errand', { command: 'cancel' })}>Cancel task</button>
        </>
      ) : (
        jobs.map((job) => {
          const left = Math.ceil(((me?.cool?.['route_' + job.id] || 0) - townTime()) / 1000);
          return (
            <button key={job.id} disabled={!me || left > 0} onClick={() => start(job)}>
              <strong>
                {job.icon} {job.name}
              </strong>
              <small>{left > 0 ? 'Ready in ' + left + ' s' : '+' + job.pay + ' coins'}</small>
            </button>
          );
        })
      )}
      {me?.portfolio?.saved ? (
        <button onClick={() => action('city', { task: 'withdraw', amount: Math.min(10000, me.portfolio!.saved) })}>
          Return earlier savings to wallet
        </button>
      ) : null}
      <button
        aria-pressed={!findHidden && !me?.space}
        onClick={() => {
          if (me?.space) phone('Safety');
          else toggleFind();
        }}
      >
        Allow Find in public · {findHidden || me?.space ? 'Off' : 'On'}
      </button>
      <small>Nearby chat and voice reach 14 m. Find is disabled in homes and while riding.</small>
    </section>
  );
}
