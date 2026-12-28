import { useEffect, useRef, useState, useMemo } from 'react';
import { Compass, X, ArrowUp, Sparkles, Check, CalendarDays } from 'lucide-react';
import { useTown, townTime, scene, action, nameOf, api } from './client';
import { dayOf, iso, plan, upcoming, inRange, DAY, IST, midnight, type RecordBook } from './adventure.mjs';
import { world } from '../world/state';
import { net, peers } from '../net/net';
import { travel } from './travel';
import { typing } from '../player/input';
import { ride } from '../world/ride';
import './adventure.css';

export const quest = { tracking: false, step: 0, day: 0, open: false, burst: 0, birthday: false };
const clock = (ms: number) =>
  [3600, 60, 1]
    .map((n, i) => String(Math.floor(Math.max(ms, 0) / 1000 / n) % (i ? 60 : 100)).padStart(2, '0'))
    .join(':');
function saved(key: string) {
  try {
    return localStorage.getItem('newbiee.'+key) || '';
  } catch {
    return '';
  }
}
function store(key: string, value: string) {
  try {
    localStorage.setItem('newbiee.'+key, value);
  } catch {}
}
function practice(): RecordBook {
  try {
    const b = JSON.parse(saved('adventure-practice'));
    if (Array.isArray(b.days)) return b;
  } catch {}
  return { day: -1, step: 0, count: 0, days: [], streak: 0 };
}
export function Adventures() {
  const { me } = useTown();
  const dialog = useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState(townTime),
    [guest, setGuest] = useState(practice),
    [nav, setNav] = useState(true),
    [track, setTrack] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tab, page] = useState('Today');
  const [birthday, setBirthday] = useState(() => saved('adventure-birthday')),
    [arrival, setArrival] = useState(0);
  const day = dayOf(now),
    route = useMemo(() => plan(day), [day]),
    events = useMemo(() => upcoming(day), [day]);
  const b = me ? me.adventure : guest,
    step = b?.day === day ? b.step : 0,
    current = route.steps[step],
    done = b?.last === day;
  const party = route.newYear && Math.abs(now - midnight) < 120000;
  const birthdayToday = birthday === route.date.slice(5);
  const [found, find] = useState(() => saved('adventure-gift'));
  const birthdayGift = birthdayToday && found !== route.date;
  const atGift =
    !scene.room && !world.riding && !world.seat && Math.hypot(world.player.x + 26, world.player.z - 30) < 5;
  const [monthShift, shiftMonth] = useState(0);
  const [win, showWin] = useState('');
  const previous = useRef(done);
  const open = () => {
    if (scene.phone || document.querySelector('dialog[open]')) return;
    document.exitPointerLock?.();
    dialog.current?.showModal();
    quest.open = true;
    page('Today');
    setError('');
  };
  const close = () => {
    dialog.current?.close();
    quest.open = false;
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(townTime()), 300);
    function key(e: KeyboardEvent) {
      if (!typing(e) && e.code === 'KeyK' && !e.repeat) open();
    }
    const arrive = () => setArrival(dayOf(townTime()));
    window.addEventListener('keydown', key);
    window.addEventListener('adventure-arrival', arrive);
    window.addEventListener('adventure-open', open);
    return () => {
      clearInterval(timer);
      quest.open = false;
      quest.tracking = false;
      window.removeEventListener('keydown', key);
      window.removeEventListener('adventure-arrival', arrive);
      window.removeEventListener('adventure-open', open);
    };
  }, []);
  useEffect(() => {
    setTrack(false);
    setError('');
    page('Today');
  }, [day, me?.id]);
  useEffect(() => {
    if (done && !previous.current) {
      if (route.newYear) {
        scene.gesture = 'Dance';
        scene.until = performance.now() + 4500;
        net.pulse();
      }
      close();
      setTrack(false);
      quest.burst = townTime();
      showWin(me ? 'Adventure complete · +' + b?.prize + ' coins' : 'Practice complete');
    }
    previous.current = done;
  }, [done]);
  useEffect(() => {
    if (!win) return;
    const t = setTimeout(() => showWin(''), 5200);
    return () => clearTimeout(t);
  }, [win]);
  useEffect(() => {
    Object.assign(quest, { day, step, tracking: track && !done, birthday: birthdayGift });
  }, [day, step, track, done, birthdayGift]);
  const p = world.player,
    v = world.vehicle,
    mode = world.riding ? 2 : world.swimming ? 3 : world.seat || scene.driver ? 1 : 0;
  const near = current && !world.dismountAt && !scene.room && inRange(current, p, mode, v?.kind);
  const distance = current ? Math.round(Math.hypot(current.x - p.x, current.z - p.z)) : 0;
  const angle = current ? world.heading - Math.atan2(p.x - current.x, p.z - current.z) : 0;
  const progress = me ? b?.day === day && b.team : false;
  const mates =
    me?.friends.filter((id) => {
      const q = peers.get(id);
      return q && current && q.room === 0 && inRange(current, q, q.mode, q.vehicle?.kind);
    }) || [];
  const ready = near && (current.type !== 'metro' || (me ? b?.arrived === day : arrival === day));
  async function complete(to?: string) {
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      if (me) {
        await api('signal', net.locationPacket());
        if (!(await action('adventure', { day, step, to }))) {
          setError('Check your location and co-op settings, then try again.');
          return;
        }
      } else {
        const last = step + 1 === route.steps.length;
        const next = {
          ...guest,
          day,
          step: step + 1,
          ...(last
            ? {
                last: day,
                count: guest.count + 1,
                days: [...guest.days, day],
                streak: guest.last === day - 1 ? guest.streak + 1 : 1,
              }
            : {}),
        };
        store('adventure-practice', JSON.stringify(next));
        setGuest(next);
      }
      close();
      setTrack(true);
    } catch {
      setError('Reconnect and try again.');
    } finally {
      setBusy(false);
    }
  }
  const instructions =
    current?.type === 'dive'
      ? 'Swim out from the chart and dive via Zity Life.'
      : current?.type === 'boat'
        ? 'Board a boat at the south lake.'
        : current?.type === 'drive'
          ? 'Cross the marker while driving.'
          : current?.type === 'metro'
            ? 'Ride Central → Market Row. Exit to the street.'
            : 'Approach within 8 m on foot.';
  const remaining = (day + 1) * DAY - IST - now;
  const today = new Date(day * DAY);
  const first = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + monthShift, 1) / DAY;
  const month = new Date(first * DAY);
  const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const prize = route.newYear && !b?.edition ? 1000 : route.coins;
  return (
    <>
      {!scene.phone && !world.freeCam && !world.seat?.metro && (
        <button aria-label="Daily adventure" className={'today-launch' + (track ? ' tracking' : '')} onClick={open}>
          {done ? (
            <Check size={17} />
          ) : track && nav ? (
            <ArrowUp size={18} style={{ transform: 'rotate(' + angle + 'rad)' }} />
          ) : (
            <Compass size={17} />
          )}
          {track && current ? (
            <span>
              {ready ? current.label : current.place}
              <small>
                {step + 1}/{route.steps.length} · {ready ? 'Tap to act' : distance + ' m'}
              </small>
            </span>
          ) : done ? (
            'Done'
          ) : (
            'Daily'
          )}
        </button>
      )}
      {win && (
        <div className="adventure-win" role="status">
          ★ {win}
        </div>
      )}
      {party && (
        <div className="midnight-banner">
          {now < midnight ? '2027 · ' + clock(midnight - now) : 'Happy New Year · 2027'}
        </div>
      )}
      <dialog ref={dialog} className="adventure-panel" onClose={() => (quest.open = false)}>
        <header>
          <Sparkles size={19} /> Daily adventures{' '}
          <button aria-label="Close adventure" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <nav>
          {['Today', 'Calendar', 'Rewards'].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => page(t)}>
              {t}
            </button>
          ))}
        </nav>
        {tab === 'Today' ? (
          <>
            <section className="quest-hero">
              <small>
                {route.festival ? 'SPECIAL EVENT' : route.forecast.toUpperCase() + ' · ADVENTURE'} · {route.date}
              </small>
              <h2>{route.title}</h2>
              <strong>{done ? (me ? '+' + b?.prize + ' coins' : 'Practice complete') : prize + ' coins'}</strong>
              <span>
                {' '}
                {route.date === '2026-12-31' ? 'Midnight' : 'Next'} in {clock(remaining)} IST
              </span>
            </section>
            {birthdayToday && (
              <section>
                <h3>Happy birthday, {me?.name || 'explorer'}!</h3>
                {birthdayGift ? (
                  <>
                    <p>
                      Treasure clue · From Central’s metro gates, look southwest for a gold present by the photo stage.
                    </p>
                    <button
                      disabled={!atGift}
                      onClick={() => {
                        find(route.date);
                        store('adventure-gift', route.date);
                        quest.burst = townTime();
                        showWin('Happy birthday, ' + (me?.name || 'explorer') + '!');
                        scene.gesture = 'Dance';
                        scene.until = performance.now() + 4500;
                        net.pulse();
                        close();
                      }}
                    >
                      Open birthday surprise
                    </button>
                  </>
                ) : (
                  <p>Birthday treasure found ✓</p>
                )}
              </section>
            )}
            {!me && <p>Guest practice · Sign in before starting to earn coins.</p>}
            <ol>
              {route.steps.map((s, i) => (
                <li key={i} data-active={i === step}>
                  <b>{i < step ? '✓' : i + 1}</b>
                  <span>
                    {s.label}
                    <small>{s.place}</small>
                  </span>
                </li>
              ))}
            </ol>
            {done ? (
              <p>All done! Your next adventure starts at midnight IST.</p>
            ) : (
              <>
                <p>
                  {near && ready ? 'You’re in position.' : instructions} · {distance} m
                </p>
                {ready ? (
                  <button className="quest-primary" disabled={busy} onClick={() => complete()}>
                    {current.label}
                  </button>
                ) : (
                  <button
                    className="quest-primary"
                    onClick={() => {
                      setTrack(true);
                      close();
                    }}
                  >
                    Track objective
                  </button>
                )}
                {(current.type === 'walk' || (current.type === 'drive' && step === 0)) && distance > 45 && (
                  <button
                    disabled={!!world.riding || !!world.seat}
                    onClick={() => {
                      close();
                      setTrack(true);
                      void travel(current.x, current.z + 5);
                    }}
                  >
                    Travel nearby
                  </button>
                )}
                {track && (
                  <button
                    onClick={() => {
                      setTrack(false);
                      close();
                    }}
                  >
                    Stop tracking
                  </button>
                )}
                <label>
                  <input type="checkbox" checked={nav} onChange={() => setNav(!nav)} /> Direction arrow
                </label>
                {me && (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!progress}
                        onChange={() => action('adventureTeam', { day, enabled: !progress })}
                      />{' '}
                      Co-op with friends today
                    </label>
                    {progress && (
                      <>
                        <p>Both friends enable co-op and meet at the same step. Either can finish it for both.</p>
                        {ready &&
                          mates.map((id) => (
                            <button key={id} disabled={busy} onClick={() => complete(id)}>
                              Complete with {nameOf(id)}
                            </button>
                          ))}
                      </>
                    )}
                  </>
                )}
                {error && <p role="alert">{error}</p>}
              </>
            )}
            {route.newYear && (
              <button
                onClick={() => {
                  close();
                  void travel(-26, 35);
                }}
              >
                Visit photo stage · Zity Central
              </button>
            )}
          </>
        ) : tab === 'Calendar' ? (
          <>
            <h3>
              <button aria-label="Previous month" onClick={() => shiftMonth((x) => x - 1)}>
                ‹
              </button>
              <CalendarDays size={17} />{' '}
              {month.toLocaleString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
              <button aria-label="Next month" onClick={() => shiftMonth((x) => x + 1)}>
                ›
              </button>
            </h3>
            <div className="quest-month">
              {Array.from('SMTWTFS', (n, i) => (
                <b key={i}>{n}</b>
              ))}
              {Array.from({ length: days }, (_, i) => (
                <span
                  key={i}
                  style={{ gridColumnStart: i === 0 ? month.getUTCDay() + 1 : undefined }}
                  data-today={first + i === day}
                  data-done={b?.days.includes(first + i)}
                >
                  {i + 1}
                  {plan(first + i).festival ? '★' : ''}
                </span>
              ))}
            </div>
            <p>Green marks completed days. ★ Festival</p>
            <h3>Upcoming events</h3>
            {events.map((e) => (
              <p key={e.day}>
                {iso(e.day)} · {e.title}
              </p>
            ))}
            <label>
              Birthday month and day · this device only
              <input
                placeholder="MM-DD"
                maxLength={5}
                value={birthday}
                onChange={(e) => {
                  setBirthday(e.target.value);
                  store('adventure-birthday', e.target.value);
                }}
              />
            </label>
          </>
        ) : (
          <>
            <h2>
              {(b?.last ?? 0) >= day - 1 ? b?.streak : 0} day streak · {b?.count || 0} completed
            </h2>
            <p>3 consecutive days · +100 coins</p>
            <p>7 days · +300 coins</p>
            <p>15 days · +750 coins</p>
            <p>30 days · Trailblazer Jeep</p>
            <p>100 completions · Legendary Adventurer title</p>
            {b?.champion && (
              <button
                onClick={() => {
                  close();
                  ride.call('jeep', false, false, true);
                }}
              >
                Bring Trailblazer Jeep
              </button>
            )}
            <h3>Operation Midnight</h3>
            <p>
              31 Dec 2026 and 1 Jan 2027 · 1,000 coins once, Midnight 2027 badge, party outfit and gold paint. The
              encore pays 300 if you already earned the special.
            </p>
            {me && b?.edition && (
              <>
                <button onClick={() => action('adventureStyle', { day })}>
                  {b.party ? 'Remove' : 'Wear'} 2027 outfit
                </button>
                {Object.keys(me.garage).map((paint) => (
                  <button key={paint} onClick={() => action('adventureStyle', { day, paint })}>
                    Repaint {paint} gold
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
