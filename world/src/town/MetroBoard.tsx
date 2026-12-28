import { useState, useEffect } from 'react';
import { ArrowRight, TrainFront, Footprints } from 'lucide-react';
import { connections, journey, other, lines, dwell, boardingStatus, ticketRoute } from './rail.mjs';
import { trackById, platformAt } from './railSpace';
import { railRide, railTime, atStation, boardTrain, reserve, currentTicket, cancelBooking, doorAt } from './metroRide';
import { platform } from './MetroNetwork';
import { site, stations as districts } from './rail.mjs';
import { access } from './stationAccess';

import { scene, useTown } from './client';
import { world } from '../world/state';

export function MetroBoard({ back }: { back: () => void }) {
  const [now, tick] = useState(railTime);
  const [driver, set] = useState(false);
  const s = useTown();
  useEffect(() => {
    const timer = setInterval(() => tick(railTime()), 500);
    return () => clearInterval(timer);
  }, []);
  const ticket = currentTicket();
  const dist = (d: (typeof districts)[number]) => Math.hypot(d.x - world.player.x, d.z - world.player.z);
  const nearby = districts.reduce((a, b) => (dist(a) < dist(b) ? a : b));
  const [chosen, choose] = useState('');
  const here = platformAt(world.player),
    origin = site(ticket?.stops[0] || chosen || here?.id || nearby.id),
    id = origin.id;
  const blocked = !!(scene.room || world.seat || world.riding || scene.driver);
  const matched = here && ticket && ticket.links[0] === here.t.id && ticket.stops[0] === here.id;
  const routes = districts
    .map((d) => ({ d, legs: journey(id, d.id, now, 1700) }))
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
              : s.me
                ? '8 coins per journey · Transfers included'
                : 'Visitor pass · Free metro rides'}
        </span>
      </div>
      <div className="es-row">
        <button onClick={back}>All travel</button>
        {here && <button onClick={() => access(here.id, here.t, 'Lift', true)}>Exit to street</button>}
      </div>
      {ticket ? (
        <div className="rail-ticket">
          <small>
            {ticket.prepaid
              ? 'TRANSFER · PAID'
              : ticket.driver
                ? 'DRIVER SHIFT'
                : s.me
                  ? 'BOARDING PASS · 8 COINS AT BOARDING'
                  : 'VISITOR PASS · FREE RIDE'}
          </small>
          <strong>
            {origin.name} → {site(ticket.stops.at(-1)!).name}
          </strong>
          <small>{ticket.stops.map((i) => site(i).name).join(' › ')}</small>
          {matched ? (
            <button disabled={blocked || !doorAt() || !boardingStatus(here.t, id, now).ready} onClick={boardTrain}>
              {boardingStatus(here.t, id, now).ready && doorAt() ? 'Board train' : 'Wait at a marked door'} ·{' '}
              {seconds(ticketRoute(ticket, now)[0].depart)}s
            </button>
          ) : (
            <p>
              {atStation(id)
                ? 'Enter the ' + trackById(ticket.links[0]).name + ' platform below.'
                : 'Go to ' + origin.name + ' station. Follow the distance marker on foot.'}
            </p>
          )}
          <button onClick={() => cancelBooking()}>Cancel ticket</button>
        </div>
      ) : (
        <label>
          From
          <select aria-label="Departure station" value={id} onChange={(e) => choose(e.target.value)}>
            {districts.map((d) => (
              <option key={d.id} value={d.id} disabled={!connections(d.id).length}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {connections(id)
        .filter((l) => !ticket || ticket.links[0] === l.id)
        .map((l) => {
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
                disabled={blocked || !atStation(id) || here?.t.id === l.id}
                aria-label={'Enter ' + l.name + ' platform for ' + site(target).name}
                onClick={() => platform(id, trackById(l.id))}
              >
                <Footprints size={16} /> {here?.t.id === l.id ? 'Here' : 'Escalator'}
              </button>
              {here?.t.id !== l.id && (
                <button disabled={blocked || !atStation(id)} onClick={() => access(id, trackById(l.id), 'Lift')}>
                  Lift
                </button>
              )}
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
        <summary>
          Network · {lines.length} lines / {districts.length} stations
        </summary>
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
      {!ticket && !!routes.length && (
        <>
          <div className="es-row">
            <button aria-pressed={!driver} onClick={() => set(false)}>
              {s.me ? 'Ride · 8 coins' : 'Visitor ride · Free'}
            </button>
            <button disabled={!s.me} aria-pressed={driver} onClick={() => set(true)}>
              Driver shift · +35
            </button>
          </div>
          <p>
            {!s.me
              ? 'Choose a destination and board at the marked platform. Driver shifts require a resident account.'
              : driver
                ? 'Book one link, go to the platform and board. Dispatch during the stop, then brake in the last 7 seconds. Automatic backup takes over missed cues without pay.'
                : 'Book here, then go to your departure station. Board when the doors open. You can get off at any stop on the route.'}
          </p>
          <div className="es-grid">
            {routes.map(({ d, legs }) => (
              <button disabled={blocked} key={d.id} onClick={() => reserve(id, d.id, driver)}>
                <b>{d.name}</b>
                <small>
                  {trackById(legs[0].id).name} <ArrowRight size={12} /> {seconds(legs[0].depart)}s
                </small>
                <small>
                  {legs.length === 1 ? 'Direct' : legs.length === 2 ? '1 transfer' : legs.length - 1 + ' transfers'} ·{' '}
                  {seconds(legs.at(-1)!.end)}s total
                </small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
