import { useState, useEffect } from 'react';
import { ArrowRight, TrainFront, Footprints } from 'lucide-react';
import { connections, journey, other, lines, dwell } from './rail.mjs';
import { trackById, platformAt } from './railSpace';
import { railRide, railTime } from './metroRide';
import { platform } from './MetroNetwork';
import { site, districts } from './island';
import { go } from './zityLayout';
import { book, nearest } from './transit';
import { scene, useTown } from './client';
import { world } from '../world/state';
import './metro.css';

export function MetroBoard({ back }: { back: () => void }) {
  const [now, tick] = useState(railTime);
  const [driver, set] = useState(false);
  const s = useTown();
  useEffect(() => {
    const timer = setInterval(() => tick(railTime()), 500);
    return () => clearInterval(timer);
  }, []);
  const here = platformAt(world.player),
    origin = here ? site(here.id) : nearest(),
    id = origin.id;
  const blocked = !!(scene.room || world.seat || world.riding || scene.driver);
  const routes = districts
    .map((d) => ({ d, legs: journey(id, d.id, now, driver ? dwell : 1700) }))
    .filter((r) => r.legs.length && (!driver || r.legs.length === 1))
    .sort((a, b) => a.legs.length - b.legs.length);
  const seconds = (ms: number) => Math.max(0, Math.ceil((ms - now) / 1000));
  return (
    <section className="metro-panel">
      <div className="metro-head">
        <div>
          <TrainFront size={18} /> ZITY METRO <strong>{s.me ? s.me.coins + ' coins' : 'Visitor'}</strong>
        </div>
        <h2>{origin.name}</h2>
        <span>
          {!connections(id).length
            ? 'No station here. Take the ferry to Ocean Harbour.'
            : blocked
              ? 'Leave your ride or home first.'
              : '8 coins per journey · Transfers included'}
        </span>
      </div>
      <div className="es-row">
        <button onClick={back}>All travel</button>
        {here && <button onClick={() => go(id)}>Exit to street</button>}
      </div>
      {connections(id).map((l) => {
        const target = other(l, id);
        const leg = journey(id, target, now, 0)[0];
        const start = leg.depart - dwell;
        return (
          <div className="metro-link" key={l.id} style={{ borderLeftColor: l.color }}>
            <div>
              <b>
                {l.name} · {l.y > 0 ? 'Elevated' : 'Underground'}
              </b>
              <small>
                {site(target).name} ·{' '}
                {start > now ? 'Due in ' + seconds(start) + 's' : 'Leaves in ' + seconds(leg.depart) + 's'}
              </small>
            </div>
            <button
              disabled={blocked}
              aria-label={'Enter ' + l.name + ' platform for ' + site(target).name}
              onClick={() => platform(id, trackById(l.id))}
            >
              <Footprints size={16} /> Platform
            </button>
          </div>
        );
      })}
      {'speechSynthesis' in window && (
        <label>
          <input
            type="checkbox"
            defaultChecked={railRide.voice}
            onChange={(e) => {
              railRide.voice = e.target.checked;
            }}
          />{' '}
          Spoken stop announcements
        </label>
      )}
      <details>
        <summary>Network · 5 lines / 17 stations</summary>
        {lines.map(([name, color, , stops]) => (
          <p key={name}>
            <b style={{ borderLeft: '4px solid ' + color, paddingLeft: 6 }}>{name}</b>　
            {stops
              .split(' ')
              .map((i) => site(i).name)
              .join(' → ')}
          </p>
        ))}
      </details>
      {!!routes.length && (
        <>
          <div className="es-row">
            <button aria-pressed={!driver} onClick={() => set(false)}>
              Ride · 8 coins
            </button>
            <button aria-pressed={driver} onClick={() => set(true)}>
              Driver shift · +35
            </button>
          </div>
          <p>
            {!s.me
              ? 'Sign in as a resident to ride or drive.'
              : driver
                ? 'Choose one link. Dispatch during the stop, then brake in the last 7 seconds. Automatic backup takes over missed cues without pay.'
                : 'Choose a destination to buy a seat. Friends can join the same departure. Platform changes are automatic.'}
          </p>
          <div className="es-grid">
            {routes.map(({ d, legs }) => (
              <button disabled={!s.me || blocked} key={d.id} onClick={() => book(d.id, 'Zity Metro', driver)}>
                <b>{d.name}</b>
                <small>
                  {trackById(legs[0].id).name} <ArrowRight size={12} /> {seconds(legs[0].depart)}s
                </small>
                <small>
                  {legs.length === 1 ? 'Direct' : legs.length - 1 + ' transfers'} · {seconds(legs.at(-1)!.end)}s total
                </small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
