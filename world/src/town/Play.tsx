import {LensMenu} from "./Lens";
import {Clip} from './Clip';
import {Album} from './Album';
import {show} from './show';
import {go} from './zityLayout';
import {Daily} from './Life';
import { Cinema, Lanes, Outdoors } from './Activities';
import { Postcard } from './Media';

import { useEffect, useRef, useState } from 'react';
import { action, alertTown, catalog, nameOf, phone, scene, town, townTime, useTown } from './client';
import { nearest } from './transit';
import { dry } from './island';
import { peers } from '../net/net';
import { world } from '../world/state';
import { travel, here, dist, travelAllowed } from './travel';
import { BAY_X, BAY_Z, inBay } from './bayLayout';
import { beginTrail, hunt } from './Bay';
import { sfx } from '../game/sfx';

export const games = [
  ['Cricket', '🏏', 'Swing'],
  ['Football', '⚽', 'Shoot'],
  ['Volleyball', '🏐', 'Spike'],
  ['Fishing', '🎣', 'Reel in'],
  ['Circuit puzzle', '💡', 'Connect'],
  ['Treasure hunt', '💎', 'Explore'],
  ['Time trial', '🏁', 'Race'],
  ['Photo walk', '📷', 'Capture'],
  ['Bowling', '🎳', 'Roll'],
  ['Billiards', '🎱', 'Shoot'],
  ['Camping', '⛺', 'Pitch'],
  ['Climbing', '🧗', 'Climb'],
  ['Cinema', '🎬', 'Watch'],
  ['Swimming', '🌊', 'Swim'],
  ['Gardening', '🌱', 'Plant'],
];
function save(kind: string, score: number) {
  if (score) sfx.sell();
  if (town().me) void action('play', { kind, score }, 'Score saved • ' + score);
}
function Timing({ game }: { game: string[] }) {
  const [kind, icon, verb] = game;
  const [shots, setShots] = useState<number[]>([]);
  const pointer = useRef<HTMLSpanElement>(null);
  const position = useRef(0),
    round = shots.length;
  const done = round === 5,
    total = shots.reduce((a, b) => a + b, 0);
  const center = 24 + ((round * 23 + kind.length * 3) % 54);
  const reach = 17 - round * 1.6;
  useEffect(() => {
    if (done) return;
    const start = performance.now();
    let frame = 0;
    const animate = (ts: number) => {
      const phase = Math.max(0, ts - start) * (0.0025 + round * 0.00047);
      position.current = 50 - 46 * Math.cos(phase);
      if (pointer.current) pointer.current.style.left = position.current + '%';
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [round, done]);
  function hit() {
    if (done) {
      setShots([]);
      return;
    }
    const score = Math.max(0, Math.round(200 * (1 - Math.abs(position.current - center) / reach)));
    setShots([...shots, score]);
    if (score) sfx.pick();
    else sfx.hurt();
    if (round === 4) save(kind, total + score);
  }
  return (
    <div className="es-box">
      <strong>
        {icon} {kind} · {total} / 1000
      </strong>
      {done ? (
        <p>
          {total > 500 ? 'Brilliant timing!' : total > 0 ? 'Nice one!' : 'Give it another go.'}{' '}
          {kind === 'Fishing' && total > 0 && town().me ? 'Check your market stock for your catch.' : ''}
        </p>
      ) : (
        <>
          <div>Round {round + 1} of 5 · Hit the centre of the green zone.</div>
          <div className="arcade-line">
            <i style={{ left: center - reach + '%', width: 2 * reach + '%' }} />
            <span ref={pointer}>{kind === 'Cricket' ? '🔴' : kind === 'Fishing' ? '🐟' : icon}</span>
          </div>
        </>
      )}
      <button className="primary" onClick={hit}>
        {done ? 'Play again' : verb}
      </button>
      <small aria-live="polite">{shots.map((v) => (v ? '+' + v : 'Miss')).join('  ·  ')}</small>
    </div>
  );
}
const shuffle = () =>
  Array.from({ length: 9 }, (_, i) => i)
    .map((i) => ({ i, r: Math.random() }))
    .sort((a, b) => a.r - b.r)
    .map((v) => v.i);
function Circuit() {
  const [order, setOrder] = useState(shuffle);
  const [step, next] = useState(0),
    [start, reset] = useState(0),
    [miss, penalty] = useState(0),
    [score, finish] = useState(0);
  return (
    <div className="es-box">
      <strong>Light all nine switches</strong>
      <p>Tap the numbers in order. Each mistake costs 60 points.</p>
      <div className="arcade-board">
        {order.map((i) => (
          <button
            disabled={i < step}
            key={i}
            onClick={() => {
              if (i !== step) {
                penalty(miss + 1);
                sfx.hurt();
                return;
              }
              if (step === 0) reset(performance.now());
              next(step + 1);
              sfx.pick();
              if (step === 8) {
                const n = Math.max(1, 1000 - Math.round((performance.now() - start) / 30) - miss * 60);
                finish(n);
                save('Circuit puzzle', n);
              }
            }}
          >
            {i < step ? '💡' : i + 1}
          </button>
        ))}
      </div>
      {score ? (
        <button
          className="primary"
          onClick={() => {
            finish(0);
            next(0);
            penalty(0);
            setOrder(shuffle());
          }}
        >
          {score} points • Restart
        </button>
      ) : (
        <b>
          Next switch {step + 1} · {miss} misses
        </b>
      )}
    </div>
  );
}
export function Play({ target }: { target?: string }) {
  const s = useTown(),
    kind = games.some((g) => g[0] === target) ? target! : 'Cricket';
  const i = games.findIndex((g) => g[0] === kind);
  const home = s.homes.find((h) => h.key);
  const scored = catalog.games.includes(kind);
  const scores = s.games
    .filter((v) => v.kind === kind)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return (
    <>
      <div className="es-game-bar">
        <strong>{games[i]?.[1]} Arcade</strong>
        <button onClick={() => phone('Town', undefined, 'Games')}>All games</button>
      </div>
      {kind === 'Bowling' || kind === 'Billiards' ? (
        <Lanes key={kind} kind={kind} save={save} />
      ) : kind === 'Camping' || kind === 'Climbing' ? (
        <Outdoors key={kind} kind={kind} save={save} />
      ) : kind === 'Cinema' ? (
        <Cinema />
      ) : kind === 'Swimming' ? (
        <section className="es-box">
          <strong>Sunset Beach</strong>
          <p>At the shore, tap Swim or press F. Move forward into the sea. Swim back to land to exit.</p>
          <button className="primary" onClick={() => travel(-1679, -320, 0, undefined, Math.PI / 2)}>
            Go to shoreline
          </button>
        </section>
      ) : kind === 'Gardening' ? (
        <section className="es-box">
          <strong>House garden</strong>
          <p>Grow a crop in your home garden for two minutes. Harvest three items to sell or share.</p>
          {s.me ? (
            <button className="primary" onClick={() => phone(home ? 'Homes' : 'Map', home?.plot)}>
              {home ? 'Open garden' : 'Choose a free home'}
            </button>
          ) : (
            <p>Sign in as a resident to grow crops.</p>
          )}
        </section>
      ) : i >= 0 && i < 4 ? (
        <Timing game={games[i]} key={kind} />
      ) : i === 4 ? (
        <Circuit />
      ) : i === 7 ? (
        <div className="es-box">
          <p>Capture three different views, at least 15 m apart.</p>
          <button onClick={() => phone('Camera')}>Start photo walk</button>
        </div>
      ) : (
        <div className="es-box">
          <p>
            {kind === 'Time trial' ? 'Bring a bike or run the loop as fast as you can.' : 'Find all 12 sparkling crystals.'}{' '}
            Your timer starts at the first crystal. The next one is marked on the map.
          </p>
          <button
            className="primary"
            onClick={() => {
              if (travelAllowed()) beginTrail(kind);
            }}
          >
            {hunt.active ? 'Restart' : 'Start'} {kind}
          </button>
          {hunt.best[kind] > 0 && <small>Session best · {hunt.best[kind].toFixed(1)} seconds</small>}
        </div>
      )}
      {scored && (
        <>
          <Daily/>
          <h3>Top scores · {kind}</h3>
          {scores.map((v, index) => (
            <div className="es-box" key={v.id}>
              {index + 1} · {nameOf(v.by)} · {v.score}
            </div>
          ))}
          {scores.length === 0 && <p>Set the first score!</p>}
          <small>
            {s.me
              ? 'Scores and rewards save once every 12 seconds. Your best is ' + (s.me.best[kind] || 0) + '.'
              : 'Play as a visitor or register to save scores and earn rewards.'}
          </small>
        </>
      )}
    </>
  );
}
function daily() {
  return catalog.week[new Date(Date.now() + 19800000).getUTCDay()];
}
const when = (at: number) =>
  new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST';
function EventExtras({ event: e, now }: { now: number; event: ReturnType<typeof town>['events'][number] }) {
  const s = useTown();
  function meet(watch = false) {
    // Different RSVP slots also separate people who arrive before peers sync.
    const slot = Math.max(0, e.going.indexOf(s.id));
    const pitch = watch ? 0.76 : -0.04;
    const others = [...peers.values()].filter(p => !p.room);
    for (let i = 0; i < 25; i++) {
      const n = (slot + i) % 25;
      const x = e.x + [0, 2, -2, 4, -4][n % 5];
      const z = e.z + [0, 2, -2, 4, -4][Math.floor(n / 5)];
      if (dry(x, z) && others.every(p => Math.hypot(x - p.x, z - p.z) >= 1.5))
        return travel(x, z, 0, undefined, 0, false, pitch);
    }
    return travel(e.x, e.z, 0, undefined, 0, false, pitch);
  }
  const elapsed = (now - e.at) / 60000;
  const tournament = e.type.endsWith(' tournament');
  const finished = tournament && elapsed >= catalog.tournamentMinutes;
  const game = e.type.replace(/ tournament$/, '');
  const scores = Object.entries(e.scores ?? {}).sort((a, b) => b[1] - a[1]);
  return <>
    {catalog.fireworkShows.includes(e.type) && <small>
      {elapsed < 0 ? 'Fireworks for 15 min at opening' : elapsed < catalog.fireworkMinutes
        ? 'Fireworks live · Look up around the venue' : 'Fireworks ended'}
    </small>}
    {catalog.fireworkShows.includes(e.type) && elapsed >= 0 && elapsed < catalog.fireworkMinutes &&
      <button onClick={() => meet(true)}>Watch fireworks</button>}
    {tournament && <>
      <small>{finished ? 'Final standings' : elapsed < 0 ? 'One hour · Best score after RSVP' : 'Live · '+Math.ceil(catalog.tournamentMinutes-elapsed)+' min left · Best score after RSVP'}</small>
      {scores.map(([id, score],i) => <span key={id}>#{i+1} · {nameOf(id)} · {score}</span>)}
      {finished && !scores.length && <small>No scores recorded</small>}
      {!finished && elapsed >= 0 && e.going.includes(s.id) &&
        <button onClick={() => phone('Play', undefined, game)}>Play {game}</button>}
    </>}
    {e.type === 'Market' && <button onClick={() => phone('Market')}>Browse market</button>}
    {e.type === 'Vehicle exhibition' && <button onClick={() => phone('Garage')}>Open garage</button>}
    <div className="es-row">
      <button onClick={() => meet()}>Meet here</button>
      {s.me && (!finished || e.by === s.id) &&
        <button onClick={() => action('rsvp', { id: e.id })}>
          {e.by === s.id ? 'Cancel event' : e.going.includes(s.id) ? 'Withdraw' : 'RSVP'}
        </button>}
    </div>
  </>;
}
export function Events() {
  const [immediate, setImmediate] = useState(false);
  const [now, setNow] = useState(townTime);
  useEffect(() => {
    const timer = setInterval(() => setNow(townTime()), 1000);
    return () => clearInterval(timer);
  }, []);
  const s = useTown();
  const sky=show(now);
  return (
    <>
      <div className="es-card"><small>ZITY CENTRAL · FIREWORKS</small>
        <h2>{sky.title}</h2>{sky.active?'Live now · Look up!':'Next show in '+Math.ceil((sky.next-now)/60000)+' min'}
        <button onClick={()=>go('central')}>Visit Zity Central</button>
      </div>
      <div className="es-card">
        <small>TODAY • COMMUNITY THEME</small>
        <h2>{daily()}</h2>Bring your friends to the open stage.
      </div>
      <button onClick={() => travel(BAY_X, BAY_Z + 37)}>Go to Spark Stage</button>
      {s.me && !scene.room ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = Object.fromEntries(new FormData(form));
            const at = immediate ? 'now' : new Date(d.at + '+05:30').getTime();
            if (await action('event', { ...d, at, ...here() }, 'Gathering posted')) {
              form.reset();
              setImmediate(false);
            }
          }}
        >
          <strong>Host a gathering here</strong>
          <input name="title" placeholder="Event name" maxLength={60} required />
          <select name="kind" aria-label="Type">
            {catalog.festivals.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <label>
            Start time in India
            <input type="datetime-local" name="at" disabled={immediate} required />
          </label>
          <label className="es-row">
            <input style={{ width: 18 }} type="checkbox" checked={immediate} onChange={ev => setImmediate(ev.currentTarget.checked)} /> Start now
          </label>
          <label className="es-row">
            <input style={{ width: 18 }} type="checkbox" name="invite" /> Invite my friends
          </label>
          <button className="primary">Post public invitation</button>
        </form>
      ) : (
        <p>{scene.room ? 'Step outside to host a gathering.' : 'Register to host events and RSVP.'}</p>
      )}
      <h3>Community calendar</h3>
      {!s.events.length && <p>No public gatherings scheduled yet.</p>}
      {[...s.events]
        .sort((a, b) => a.at - b.at)
        .map((e) => (
          <div key={e.id} className="es-box">
            <small>
              {e.type} • {when(e.at)}
            </small>
            <strong>{e.title}</strong>Hosted by {nameOf(e.by)} · {e.going.length} going
            <EventExtras event={e} now={now} />
          </div>
        ))}
    </>
  );
}
let shots: { x: number; z: number }[] = [];
function snap(wide:boolean) {
  const picture = scene.capture?.();
  if (!picture) return '';
  const card = document.createElement('canvas');
  card.width = picture.width;
  const h=wide?Math.min(picture.height,Math.round(picture.width*9/16)):picture.height;
  card.height = h + 70;
  const ctx = card.getContext('2d')!;
  ctx.fillStyle = '#fff7df';
  ctx.fillRect(0, 0, card.width, card.height);
  if(wide)ctx.filter='contrast(108%) saturate(118%)';
  ctx.drawImage(picture,0,(picture.height-h)/2,picture.width,h,8,8,picture.width-16,h-8);
  ctx.filter='none';
  ctx.fillStyle = '#202957';
  ctx.font = 'bold 29px system-ui';
  ctx.fillText(
    '★ SPARKZZ ZITY    /    ' + (inBay(world.player.z, world.player.x) ? 'Wonder Bay' : nearest().name),
    18,
    h + 44,
    card.width - 36,
  );
  sfx.pick();
  if (!scene.room && shots.every((v) => dist(v) >= 15)) {
    shots.push(here());
    if (shots.length === 3) {
      save('Photo walk', 1000);
      shots = [];
      alertTown('Photo walk complete!');
    }
  }
  return card.toDataURL('image/jpeg', 0.91);
}
export function Camera() {
  const [card,set]=useState('');
  const [wide,frame]=useState(false);
  const [delay,count]=useState(0);
  function take(){
    try{set(snap(wide))}catch{alertTown('Photo unavailable in this view')}
  }
  useEffect(()=>{
    if(!delay)return;
    const t=setTimeout(()=>{if(delay===1)take();count(delay-1)},1000);
    return ()=>clearTimeout(t);
  },[delay,wide]);
  const [selfie, toggle] = useState(false);
  useEffect(() => {
    scene.selfie = selfie;
    return () => {
      scene.selfie = false;
    };
  }, [selfie]);
  const s = useTown();
  return (
    <>
      <h2>Postcard studio</h2>
      <LensMenu/>
      <Clip/>
      {!scene.room && !world.seat && !world.riding && !world.indoors && (
        <button aria-pressed={selfie} onClick={() => toggle(!selfie)}>
          Selfie {selfie ? 'on' : 'off'}
        </button>
      )}
      <p>Frame your view in town. Each new photo walk stop needs to be 15 m from the others. {shots.length} / 3</p>
      <div className="es-row">
        <button aria-pressed={wide} disabled={!!delay} onClick={()=>frame(!wide)}>Cinema crop {wide?'on':'off'}</button>
        <button onClick={()=>count(delay?0:3)}>{delay?'Cancel · '+delay:'3s timer'}</button>
        <button className="primary" disabled={!!delay} onClick={take}>📷 Take postcard</button>
        <button onClick={() => phone('')}>Reframe</button>
      </div>
      {s.me&&<Album key={s.id} id={s.id} card={card} open={set}/>}
      {card && (
        <div className="es-box">
          <img src={card} alt="Your Sparkzz Zity postcard" />
          <a href={card} download="ES-town.jpg">
            Save postcard
          </a>
          {s.me && <Composer photo={card} />}
        </div>
      )}
    </>
  );
}
function Composer({ photo }: { photo?: string }) {
  const [body, set] = useState(''),
    [sending, setSending] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (sending) return;
        setSending(true);
        try {
          let jpg = '';
          if (photo) {
            const img = new Image();
            img.src = photo;
            await img.decode();
            const thumb = document.createElement('canvas');
            const scale = Math.min(1, 420 / Math.max(img.width, img.height));
            thumb.width = img.width * scale;
            thumb.height = img.height * scale;
            thumb.getContext('2d')!.drawImage(img, 0, 0, thumb.width, thumb.height);
            jpg = thumb.toDataURL('image/jpeg', 0.64);
          }
          if (await action('post', { body, photo: jpg }, 'Shared with town')) {
            set('');
            phone('Feed');
          }
        } catch {
          alertTown('Unable to prepare this picture');
        } finally {
          setSending(false);
        }
      }}
    >
      <textarea
        placeholder={photo ? 'Write a caption…' : 'What’s new in town?'}
        value={body}
        maxLength={280}
        required
        onChange={(e) => set(e.target.value)}
      />
      <button disabled={sending} className="primary">
        Post to public feed
      </button>
    </form>
  );
}
export function Feed() {
  const s = useTown();
  return (
    <>
      <h2>Town feed</h2>
      <button onClick={() => phone('Camera')}>Make a postcard</button>
      {s.me && <Composer />}
      {!s.posts.length && <p>Post a photo or share news with the town.</p>}
      {s.posts.map((e) => (
        <article className="es-box" key={e.id}>
          <b>{nameOf(e.by)}</b>
          <small>{when(e.at)}</small>
          {e.photo && <Postcard id={e.photo} />}
          {e.body}
          {e.by === s.id ? (
            <button onClick={() => action('deletePost', { id: e.id })}>Remove</button>
          ) : (
            <button onClick={() => phone('Safety', undefined, e.by)}>Safety</button>
          )}
        </article>
      ))}
    </>
  );
}
