import { useState, useEffect } from 'react';
import { residents, routine, relation, response, crowd, places } from './population';
import { localDay, memory, record, greeting } from './neighbours';
import { destinations } from './zityLayout';
import { quality } from '../world/quality';
import { world } from '../world/state';
import { scene } from './client';
import './neighbours.css';

export function Neighbours({ target }: { target?: string }) {
  const [chosen, select] = useState(target?.startsWith('neighbour:') ? Number(target.slice(10)) : -1);
  const [line, say] = useState('');
  const [clock, setClock] = useState(localDay);
  useEffect(() => {
    const timer = setInterval(() => setClock(localDay()), 5000);
    return () => clearInterval(timer);
  }, []);
  const d = destinations.reduce((near, v) =>
    Math.hypot(world.player.x - v.x, world.player.z - v.z) <
    Math.hypot(world.player.x - near.x, world.player.z - near.z)
      ? v
      : near,
  );
  const near = Math.hypot(d.x - world.player.x, d.z - world.player.z) < 80 && !scene.room;
  const nearby = near ? crowd(d.id, clock, quality.level === 0) : [];
  const r = residents[chosen];
  const friends = residents.filter((v) => memory(v.id).visits > 0);
  const score = friends.reduce((n, v) => n + memory(v.id).bond, 0);
  function open(id: number) {
    select(id);
    say('');
  }
  const reputation =
    score < 0
      ? 'Cautious welcome'
      : score >= 8
        ? 'Local favourite'
        : score >= 3
          ? 'Familiar face'
          : 'Just arrived';
  if (!r)
    return (
      <section className="neighbours">
        <small>
          {d.name} · {clock.festival ? 'Festival' : clock.weekend ? 'Weekend' : 'Today'} · {reputation}
        </small>
        <h3>In the neighbourhood</h3>
        {!nearby.length && (
          <p>
            {near
              ? 'Most people are home. Try the night market in Neon Downtown.'
              : 'Visit a town square to meet local residents.'}
          </p>
        )}
        {[...nearby, ...friends.filter((v) => !nearby.includes(v))].map((v) => (
          <button key={v.id} onClick={() => open(v.id)}>
            <strong>{v.name}</strong>
            <small>
              {v.job} · {routine(v, clock).activity} · {relation(memory(v.id))}
            </small>
          </button>
        ))}
      </section>
    );
  const m = memory(r.id),
    { activity, place } = routine(r, clock);
  const options = ['Hello', 'Plans', 'Family', 'Friends'];
  if (m.bond < 0) options.unshift('Apology');
  if (activity === 'Serving tea' && nearby.includes(r)) options.push('Tea');
  if (['Performing', 'Celebrating'].includes(activity) && nearby.includes(r)) options.push('Dance');
  function talk(topic: string) {
    say(response(r, m, activity, topic));
    record(r.id, topic);
    greeting.id = r.id;
    greeting.until = performance.now() + 3500;
    greeting.gesture =
      topic === 'Dance' ? 'Dance' : topic === 'Tea' ? 'Eat' : topic === 'Friends' ? 'Laugh' : 'Wave';
    if (topic === 'Tea' || topic === 'Dance') {
      scene.gesture = greeting.gesture;
      scene.until = greeting.until;
    }
  }
  return (
    <section className="neighbours">
      <button onClick={() => open(-1)}>← Neighbourhood</button>
      <h2>{r.name}</h2>
      <small>
        {r.job} · {r.trait} · {relation(m)}
      </small>
      <p>
        {activity} · {places.find((p) => p.id === place)?.name} · {r.mode}
      </p>
      <small>Home · {r.house}</small>
      <p className="chat-line" aria-live="polite">
        {line || response(r, m, activity, 'Hello')}
      </p>
      <div className="topics">
        {options.map((t) => (
          <button key={t} onClick={() => talk(t)}>
            {t === 'Tea' ? 'Share tea' : t === 'Dance' ? 'Dance together' : t}
          </button>
        ))}
      </div>
      <small>
        {m.visits} days in touch · {reputation} · Saved on this device
      </small>
      <button onClick={() => open(r.family)}>Family · {residents[r.family].name}</button>
      <button onClick={() => open(r.friend)}>Friend · {residents[r.friend].name}</button>
    </section>
  );
}
