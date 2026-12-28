import { useEffect, useState } from 'react';
import { action, phone, useTown, townTime, catalog, nameOf, scene, refresh } from './client';
import { world } from '../world/state';
import { travel, move, travelAllowed } from './travel';
import atlas from './atlas.json';
import { forecast, course, day, landmark, price, windowMs, type Place } from './city.mjs';
import './city.css';

const sections = ['Buildings', 'Explore', 'Forecast', 'League', 'Council', 'Finance', 'Trade'];
const run = (task: string, extra = {}) => action('city', { task, ...extra }, 'City record updated');
const open = (target: string) => phone('City', undefined, target);
const distance = (x: number, z: number) => Math.round(Math.hypot(world.player.x - x, world.player.z - z));
const clock = (time: number) =>
  new Date(time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const cityTime = () => Math.floor(townTime() / 1000);
function visitPlace(p: Place) {
  if (p.id !== 'sky') return travel(p.x, p.z + (p.kind === 'trail' ? 8 : 11));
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
    [group, choose] = useState(v?.race?.group || ''),
    [company, name] = useState('');
  const now = time * 1000,
    e = forecast(now),
    step = c?.slot === e.slot ? c.stage : 0,
    site = landmark(target),
    trail = target === 'Explore' || site?.kind === 'trail';
  useEffect(() => {
    const timer = setInterval(() => set(cityTime()), 500);
    return () => clearInterval(timer);
  }, []);
  const groups = s.groups.filter((g) => g.members.includes(s.id)),
    scope = groups.find((g) => g.id === group);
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
      <b>Visitor preview</b>Sign in to save progress, earn coins or join a team.
      <button onClick={() => phone('ID')}>Resident sign in</button>
    </div>
  );
  const route = (id: string) => (
    <button onClick={() => visitPlace(landmark(id))}>Travel to {landmark(id).name}</button>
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
      !scene.room && distance(q.x, q.z) < 10 && Math.abs(world.player.y - q.y - (q.id === 'sky' ? 62 : 0)) < 6;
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
        {q.id === 'training' && <button onClick={() => open('League')}>Race at the training grounds</button>}
        {q.id === 'festival' && (
          <>
            <button onClick={() => phone('Events')}>Festivals and concerts</button>
            {talk('show', 'Check in at the stage · 1 reputation', { site: q.id }, !near || v?.show === day(now))}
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
              !near || !!wait || v?.retired,
            )}
          </>
        )}
        {!near && <small>Walk within 10 m of the centre on foot.</small>}
        {['warehouse', 'port', 'factory'].includes(q.id) && (
          <button onClick={() => open('Trade')}>Open trade desk</button>
        )}
        {!p && guest}
      </>
    );
  }
  const gate = v?.race?.gate || 0,
    field = landmark('training'),
    [gx, gz] = course[gate];
  const gap = distance(field.x + gx, field.z + gz);
  const home = s.homes.find((h) => h.owner === s.id);
  const quote = price(now, c?.stock || 0);
  const firms = c?.companies || [];
  const work = (q: Place) => {
    const diff = distance(q.x, q.z);
    return (
      <div key={q.id} className="es-box">
        <b>
          {q.name} · {diff} m
        </b>
        {route(q.id)}
        {q.id === 'port' ? (
          talk('import', 'Import components · 12 coins', { site: q.id }, diff > 9)
        ) : q.id === 'factory' ? (
          talk('make', 'Assemble cargo · 1 component', { site: q.id }, diff > 9 || !v?.raw)
        ) : (
          <>
            {talk('export', 'Export cargo · ' + quote + ' coins', { site: q.id, quote }, diff > 9 || !v?.cargo)}
            {firms
              .filter((f) => !f.invited)
              .map((f) => (
                <div key={f.id}>
                  {talk(
                    'export',
                    'Ship for ' + f.name + ' · 18 wage, ' + (quote - 18) + ' company',
                    { site: q.id, quote, firm: f.id },
                    diff > 9 || !v?.cargo,
                  )}
                </div>
              ))}
          </>
        )}
      </div>
    );
  };
  return (
    <div className="city">
      <div className="city-tabs">
        {sections.map((tab) => (
          <button key={tab} aria-pressed={tab === target} onClick={() => open(tab)}>
            {tab}
          </button>
        ))}
      </div>
      {site ? (
        workplace(site)
      ) : target === 'Buildings' || target === 'Explore' ? (
        <>
          <div className="es-card">
            <small>CITY ATLAS · {trail ? (v?.seen.length || 0) + ' stamps' : '2 floors per venue'}</small>
            <h2>{trail ? 'Field trips' : 'Around town'}</h2>
            {v?.clock && <button onClick={() => open(v.clock!.id)}>On shift · {landmark(v.clock.id).name}</button>}
          </div>
          <button onClick={() => travel(1476, 1764, 0, undefined, 0, false, 0.35)}>
            🌆 Aurora Quay · Waterfront &amp; metro
          </button>
          <input
            aria-label="Find a place"
            value={filter}
            onChange={(e) => search(e.target.value)}
            placeholder="Search by place or district"
          />
          {atlas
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
            ))}
          {trail && <button onClick={() => phone('Explore')}>Original districts, airport and islands</button>}
        </>
      ) : target === 'Forecast' ? (
        <>
          <div className="es-card">
            <small>SIMULATED INCIDENT · UNTIL {clock(e.until)} IST</small>
            <h2>{step === 2 ? 'Site restored' : e.kind}</h2>
            {e.site.name} · {distance(e.x, e.z)} m
          </div>
          <p>
            Meet at the yellow cones. Everyone shares the repair. Each step pays 35 coins before tax and adds 2
            reputation.
          </p>
          {team}
          <button className="primary" onClick={() => travel(e.x, e.z + 4)}>
            Travel to response point
          </button>
          {step < 2 &&
            talk('relief', step ? e.second : e.first, { step, slot: e.slot, group }, distance(e.x, e.z) > 5)}
          <h3>Coming up · IST</h3>
          {[1, 2, 3].map((i) => {
            const f = forecast(now + i * windowMs);
            return (
              <div className="es-box" key={i}>
                <b>
                  {clock(f.until - windowMs)} · {f.kind}
                </b>
                {f.site.name}
              </div>
            );
          })}
          {!p && guest}
        </>
      ) : !p ? (
        guest
      ) : target === 'League' ? (
        <>
          <h2>City league</h2>
          {team}
          <p>
            Run from the start through gates 1 and 2 and back. Check in at each arch. Daily times reset at midnight
            IST. Club results are visible to members.
          </p>
          <button onClick={() => travel(field.x, field.z + 12)}>Visit the start</button>
          <div className="es-box">
            <b>
              {gate ? 'Next · ' + (gate === 3 ? 'Finish' : 'Gate ' + gate) : 'Start'} · {gap} m
            </b>
            {v?.race && (
              <small>
                {Math.max(0, Math.floor((now - v.race.at) / 1000))} s elapsed ·{' '}
                {gx < 0 ? 'West' : gx > 0 ? 'East' : 'Centre'} / {gz < 0 ? 'North' : 'South'}
              </small>
            )}
            {talk('race', gate ? 'Check in at gate' : 'Start race', { gate, group }, gap > 3)}
            {gate > 0 &&
              talk('race', 'Restart at start arch', { gate: 0, group }, distance(field.x, field.z + 10) > 3)}
          </div>
          <h3>
            {scope?.title || 'Public'} · {group ? c?.clubScore[group] || 0 : c?.publicScore || 0} points
          </h3>
          {c?.results
            .filter((r) => r.group === group)
            .map((r) => (
              <div className="es-box" key={r.id}>
                {nameOf(r.id)} · {(r.time / 1000).toFixed(2)} s
              </div>
            ))}
          <button onClick={() => phone('Clubs')}>Private clubs and trips</button>
          <button onClick={() => phone('Friends', undefined, 'Nearby')}>Voice, friends and shared rides</button>
        </>
      ) : target === 'Council' ? (
        <>
          <h2>City council</h2>
          <p>
            One ballot each day. The winner directs tomorrow’s garden fund. Ties go to the earliest resident ID.
          </p>
          <div className="es-card">
            Chair · {c?.leader ? nameOf(c.leader) : 'Open council'}
            <h2>{c?.treasury || 0} coins</h2>
            {c?.projects || 0} / 12 gardens on Festival Green
          </div>
          {talk('donate', 'Donate 10 coins')}
          {talk(
            'project',
            'Plant a garden · 50 public coins',
            {},
            (c?.treasury || 0) < 50 || (!!c?.leader && c.leader !== p.id),
          )}
          <button onClick={() => open('festival')}>Visit Festival Green</button>
          <h3>{c?.vote ? 'Vote recorded' : 'Vote for a resident'}</h3>
          {s.people
            .filter((r) => r.id !== p.id)
            .map((q) => (
              <button key={q.id} disabled={!!c?.vote} onClick={() => run('vote', { to: q.id })}>
                {q.name} · {c?.ballots[q.id] || 0} votes
              </button>
            ))}
          <h3>Reputation</h3>
          {c?.rank.map((r) => (
            <div key={r.id}>
              {nameOf(r.id)} · {r.rep}
            </div>
          ))}
        </>
      ) : target === 'Finance' ? (
        <>
          <div className="es-card">
            <small>SPARK BANK · GAME COINS</small>
            <h2>{v?.saved || 0} saved</h2>Debt · {v?.debt || 0} {v?.loan}
          </div>
          {talk('deposit', 'Save 100', { amount: 100 })}
          {talk('withdraw', 'Withdraw 100', { amount: 100 }, (v?.saved || 0) < 100)}
          {talk('interest', 'Collect daily interest', {}, (v?.saved || 0) < 100 || v?.interestDay === day(now))}
          <small>1 per 100 saved, up to 25 each day. Deposits restart the wait until midnight IST.</small>
          {v?.debt ? (
            <>
              {talk('repay', 'Pay instalment · ' + Math.min(v.debt, 25), { amount: Math.min(v.debt, 25) })}
              {talk('repay', 'Clear balance · ' + v.debt, { amount: v.debt })}
            </>
          ) : (
            <details>
              <summary>Finance a vehicle or home</summary>
              <p>10% fixed charge rounded up. One active loan. No automatic deductions.</p>
              {home &&
                home.level < 4 &&
                talk('loan', 'Upgrade home · owe ' + home.level * 44, { plot: home.plot, kind: 'home' })}
              {Object.entries(catalog.vehicles)
                .filter(([k, n]) => !p.garage[k] && n > 0)
                .map(([kind, n]) => (
                  <button key={kind} onClick={() => run('loan', { kind })}>
                    {kind} · owe {Math.ceil(n * 1.1)}
                  </button>
                ))}
            </details>
          )}
          <details>
            <summary>Insurance & maintenance</summary>
            <p>Cover one vehicle in good condition. One repair when condition falls to 70 or below.</p>
            {v?.insured
              ? talk('claim', 'Repair insured ' + v.insured)
              : Object.keys(p.garage).map((kind) => (
                  <button key={kind} onClick={() => run('insure', { kind })}>
                    Insure {kind} · 8
                  </button>
                ))}
            <button onClick={() => phone('Garage')}>Visit Garage</button>
          </details>
          <h3>
            Career · {v?.xp || 0} XP · Prestige {v?.prestige || 0}
          </h3>
          <p>
            Earn XP on shifts, discoveries, races and deliveries. Every 5 XP raises shift pay by 5 up to 54. Shift
            and freight tax is 5%, rounded down.
          </p>
          {talk('luxury', 'Gold roadster · replaces car paint · 750', {}, v?.luxury)}
          {v?.retired
            ? talk('prestige', 'Start next career · reset XP and keep assets')
            : talk(
                'retire',
                'Retire from city shifts · requires 15 XP and no debt',
                {},
                (v?.xp || 0) < 15 || !!v?.debt,
              )}
          <button onClick={() => phone('Bank')}>Ledger and transfers</button>
          <button onClick={() => phone('Zity Life')}>Investments and family</button>
        </>
      ) : (
        <>
          <div className="es-card">
            <small>TRADE · STOCK {c?.stock || 0}</small>
            <h2>{quote} per export</h2>
            {v?.raw || 0} components · {v?.cargo || 0} cargo
          </div>
          <p>
            Import at the port, assemble at the factory and ship from the warehouse. Walk inside before each step.
            Prices change with stock and hourly demand.
          </p>
          {['port', 'factory', 'warehouse'].map((id) => work(landmark(id)))}
          <h3>Companies</h3>
          {!firms.some((f) => f.id === s.id) && (
            <>
              <input
                maxLength={26}
                placeholder="Company name"
                value={company}
                onChange={(e) => name(e.target.value)}
              />
              {talk('found', 'Register · 100', { name: company }, !company.trim())}
            </>
          )}
          {firms.map((f) => {
            const owner = f.owners.includes(s.id),
              firm = f.id;
            return (
              <div className="es-box" key={firm}>
                <h3>{f.name}</h3>
                <small>
                  {f.fund} retained · Owners {f.owners.map(nameOf).join(', ')}
                </small>
                {f.invited ? (
                  <>
                    {talk('join', 'Accept · 18 per delivery', { firm })}
                    {talk('decline', 'Decline', { firm })}
                  </>
                ) : (
                  <>
                    {owner && (
                      <>
                        {talk('dividend', 'Split profits equally', { firm })}
                        {p.friends
                          .filter((k) => ![...f.owners, ...f.employees].includes(k))
                          .map((to) => (
                            <button key={to} onClick={() => run('hire', { firm, to })}>
                              Offer job to {nameOf(to)}
                            </button>
                          ))}
                      </>
                    )}
                    {f.employees.map((to) => (
                      <div key={to}>
                        {nameOf(to)}
                        {firm === s.id && talk('promote', 'Make permanent co-owner', { firm, to })}
                      </div>
                    ))}
                    {firm !== s.id && talk('quit', 'Leave company', { firm })}
                  </>
                )}
              </div>
            );
          })}
          <button onClick={() => phone('Market')}>Resident marketplace</button>
        </>
      )}
      <button onClick={() => refresh().catch(() => phone('City'))}>Refresh city</button>
    </div>
  );
}
