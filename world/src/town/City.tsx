import { Homes } from './Housing';
import { quay } from './StartPicker';
import { useEffect, useState } from 'react';
import { action, phone, useTown, townTime, scene, refresh } from './client';
import { world } from '../world/state';
import { travel, move, travelAllowed } from './travel';
import atlas from './atlas.json';
import { forecast, day, landmark, windowMs, type Place } from './city.mjs';
import './city.css';

const sections = ['Buildings', 'Explore', 'Forecast', 'Homes'];
const run = (task: string, extra = {}) => action('city', { task, ...extra }, 'Progress saved');
const open = (target: string) => phone('City', undefined, target);
const distance = (x: number, z: number) => Math.round(Math.hypot(world.player.x - x, world.player.z - z));
const clock = (time: number) =>
  new Date(time).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
const cityTime = () => Math.floor(townTime() / 1000);
function visitPlace(p: Place) {
  if (p.id !== 'sky') return travel(p.x, p.z + (p.kind === 'trail' ? 8 : 14), 0, undefined, 0, false, 0.14);
  if (!travelAllowed() || scene.room) return;
  phone('');
  scene.preview = 0;
  move(p.x, p.y + 62.35, p.z + 8);
}
function destination(p: Place) {
  if (p.app === 'Health') {
    phone('');
    window.dispatchEvent(new Event('zity-health'));
    return;
  }
  if (p.id === 'cinema') return phone('Play', undefined, 'Cinema');
  phone(p.app);
}
export function City({ target = 'Buildings' }: { target?: string }) {
  const s = useTown(),
    p = s.me,
    v = p?.portfolio,
    c = s.city;
  const [time, set] = useState(cityTime),
    [filter, search] = useState(''),
    [group, choose] = useState('');
  const now = time * 1000,
    e = forecast(now),
    step = c?.slot === e.slot ? c.stage : 0,
    site = landmark(target),
    trail = target === 'Explore' || site?.kind === 'trail';
  useEffect(() => {
    const timer = setInterval(() => set(cityTime()), 500);
    return () => clearInterval(timer);
  }, []);
  const groups = s.groups.filter((g) => g.members.includes(s.id));
  const team = (
    <label>
      Session
      <select value={group} onChange={(e) => choose(e.target.value)}>
        <option value="">Public · all residents</option>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            Club · {g.title}
          </option>
        ))}
      </select>
    </label>
  );
  const guest = (
    <div className="es-box">
      <b>Visitor preview</b>Sign in to save progress, earn coins or help rebuild.
      <button onClick={() => phone('ID')}>Resident sign in</button>
    </div>
  );
  const talk = (task: string, caption: string, extra = {}, disabled = false) => (
    <button disabled={!p || disabled} onClick={() => run(task, extra)}>
      {caption}
    </button>
  );
  function workplace(q: Place) {
    const working = v?.clock?.id === q.id,
      wait = working ? Math.max(0, Math.ceil((v!.clock!.at + 15000 - now) / 1000)) : 0;
    const near =
      !scene.room &&
      !world.riding &&
      Math.hypot(world.player.x - q.x, world.player.z - q.z - (q.kind === 'trail' ? 5 : 0)) <= 10 &&
      Math.abs(world.player.y - q.y - (q.id === 'sky' ? 62 : 0)) < 6;
    return (
      <>
        <button onClick={() => open(trail ? 'Explore' : 'Buildings')}>
          ← {trail ? 'Destinations' : 'Buildings'}
        </button>
        <div className="es-card" style={{ background: q.color }}>
          <small>
            {q.area} · {distance(q.x, q.z)} m
          </small>
          <h2>{q.name}</h2>
          {q.service || 'Field discovery'}
        </div>
        <button className="primary" disabled={q.id === 'sky' && !!scene.room} onClick={() => visitPlace(q)}>
          {q.id === 'sky' && scene.room ? 'Leave home to fly' : 'Travel to ' + q.name}
        </button>
        {q.id === 'sky' && <button onClick={() => travel(q.x, q.z + 8)}>Return to street</button>}
        {q.app && <button onClick={() => destination(q)}>Open {q.app}</button>}
        {q.id === 'festival' && (
          <>
            <button onClick={() => phone('Events')}>Festivals and concerts</button>
            {talk(
              'show',
              'Check in at the stage · 1 reputation',
              { site: q.id },
              !near || v?.show === day(now),
            )}
            <button
              onClick={() => {
                phone('');
                scene.gesture = 'Dance';
                scene.until = performance.now() + 12000;
              }}
            >
              Dance
            </button>
          </>
        )}
        {trail ? (
          talk(
            'explore',
            v?.seen.includes(q.id) ? 'Stamp collected' : 'Collect stamp in person',
            { site: q.id },
            !near || v?.seen.includes(q.id),
          )
        ) : (
          <>
            <p>
              Walk through the entrance. The lift is on the left and stairs are on the right. Check in at the
              counter, then finish after 15 seconds. One paid shift per minute.
            </p>
            {talk(
              working ? 'finish' : 'clock',
              working
                ? wait
                  ? 'Working · ' + wait + 's'
                  : 'Finish · collect pay'
                : v?.clock
                  ? 'Switch workplaces'
                  : 'Start shift',
              { site: q.id },
              !near || !!wait,
            )}
          </>
        )}
        {!near && <small>Walk within 10 m of the centre on foot.</small>}
        {!p && guest}
      </>
    );
  }
  return (
    <div className="city">
      <div className="city-tabs">
        {sections.map((tab) => (
          <button
            key={tab}
            aria-pressed={tab === (site ? (trail?'Explore':'Buildings') : target)}
            onClick={() => {
              search('');
              open(tab);
            }}
          >
            {tab}
          </button>
        ))}
      </div>
      {target==='Homes' ? (p ? <Homes plot={scene.room||s.homes.find(h=>h.key)?.plot||1}/> : guest) : site ? (
        workplace(site)
      ) : target === 'Buildings' || target === 'Explore' ? (
        <>
          <div className="es-card">
            <small>SPARKZZ ZITY · {trail ? (v?.seen.length || 0) + ' stamps' : '2 floors per venue'}</small>
            <h2>{trail ? 'Field trips' : 'Around town'}</h2>
            {v && (
              <small>
                Reputation {v.rep} · Shift pay {24 + Math.min(30, Math.floor(v.xp / 5) * 5)} coins
              </small>
            )}
            {v?.clock && (
              <button onClick={() => open(v.clock!.id)}>On shift · {landmark(v.clock.id).name}</button>
            )}
          </div>
          <button onClick={() => travel(quay.x, quay.z, 0, undefined, quay.yaw, false, quay.pitch)}>
            🌆 Aurora Quay · Waterfront &amp; metro
          </button>
          {trail && (
            <progress
              aria-label="Field trip stamps"
              max={atlas.filter((p) => p.kind === 'trail').length}
              value={v?.seen.length || 0}
            />
          )}
          <input
            aria-label="Find a place"
            value={filter}
            onChange={(e) => search(e.target.value)}
            placeholder="Search by place or district"
          />
          <div className="guide-list">{atlas
            .filter(
              (q) =>
                (q.kind === 'trail') === trail &&
                (q.name + ' ' + q.area).toLowerCase().includes(filter.toLowerCase()),
            )
            .sort((a, b) => distance(a.x, a.z) - distance(b.x, b.z))
            .map((q) => (
              <button className="city-row" key={q.id} onClick={() => open(q.id)}>
                <span style={{ borderColor: q.color }}>
                  {q.name}
                  <small>{q.area}</small>
                </span>
                <small>
                  {v?.seen.includes(q.id) ? '✓ ' : ''}
                  {distance(q.x, q.z)} m ›
                </small>
              </button>
            ))}</div>
          {trail && <button onClick={() => phone('Explore')}>Original districts, airport and islands</button>}
        </>
      ) : target === 'Forecast' ? (
        <>
          <div className="es-card">
            <small>SIMULATED INCIDENT · UNTIL {clock(e.until)} IST</small>
            <h2>{step === 2 ? 'Site restored' : e.kind}</h2>
            {e.site.name} · {distance(e.x, e.z)} m<p>{step === 2 ? 'Access restored' : e.outlook}</p>
          </div>
          <p>Meet at the yellow cones. Each shared repair step pays 35 coins and earns 2 reputation.</p>
          {p && team}
          <small>Steps completed · {group ? c?.clubScore[group] || 0 : c?.publicScore || 0}</small>
          <button className="primary" onClick={() => travel(e.x, e.z + 4)}>
            Travel to response point
          </button>
          {p &&
            step < 2 &&
            talk(
              'relief',
              step
                ? (c?.ready || 0) > now
                  ? 'Rebuilding · ' + Math.ceil((c!.ready - now) / 1000) + 's'
                  : e.second
                : e.first,
              { step, slot: e.slot, group },
              scene.room > 0 ||
                !!world.riding ||
                Math.hypot(e.x - world.player.x, e.z - world.player.z) > 5 ||
                (c?.ready || 0) > now,
            )}
          <h3>Coming up · IST</h3>
          {[1, 2, 3].map((i) => {
            const f = forecast(now + i * windowMs);
            return (
              <div className="es-box" key={i}>
                <b>
                  {clock(f.until - windowMs)} · {f.kind}
                </b>
                {f.site.name} · {f.outlook}
              </div>
            );
          })}
          {!p && guest}
        </>
      ) : null}
      <button onClick={() => refresh().catch(() => phone('City'))}>Refresh guide</button>
    </div>
  );
}
