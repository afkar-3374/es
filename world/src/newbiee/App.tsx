import { useEffect, useState, useRef } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Coins,
  MessageCircle,
  Mic,
  MicOff,
  MapPin,
  Users,
  TrainFront,
  X,
  Sparkles,
  ListChecks,
  Settings2,
  ChevronUp,
} from 'lucide-react';
import { loadProfile, net, onlinePlayers, useNet, findHidden, toggleFind, peers } from '../net/net';
import { voice, useVoice } from '../net/voice';
import { api, ready, refresh, action, signIn, town, useTown, townTime, alertTown } from '../town/client';
import { mount, game, go, join, react, reactions, emoji, prompt, use, route, complete, find, glows } from './game';
import { ox, oz, plazas, stations } from './layout';
import jobs from '../town/errands.json';
import './style.css';
import { listen, concert } from './concert';
import { Camera, Heart } from 'lucide-react';
import { Boutique, Friends, Daily } from './Panels';
import { social, stopPair, respond } from './social';
import { decks } from './life';
import { exitDeck, enterDeck } from './game';
import { bayTravel } from '../net/net';

type Panel = 'Friends' | 'Tasks' | 'Find' | 'Visit' | 'Style' | 'Settings' | 'Chat' | '';
function Welcome({ enter }: { enter: () => void }) {
  const { me, id, cloud } = useTown();
  const [mode, setMode] = useState('Guest'),
    [profile] = useState(loadProfile),
    [name, setName] = useState(profile.name);
  const [waiting, setWaiting] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    ready.then(() => setWaiting(false));
  }, []);
  const register = mode === 'Register';
  return (
    <div className="welcome">
      <div className="brand">
        <span>✦</span> SPARKZZ ZITY
      </div>
      <section className="entry">
        <div className="kicker">
          <i /> MULTIPLAYER　 /　 SUNSET BAY
        </div>
        <h1>
          Newbiee<span>.</span>
        </h1>
        <p>
          Meet at the pier. Ride the skyline.
          <br />
          Earn coins together.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            setBusy(true);
            setError('');
            try {
              if (!id) await refresh();
              if (!me && mode !== 'Guest')
                await signIn({
                  ...fields,
                  op: register ? 'register' : 'login',
                  look: profile.look,
                  name: name.trim(),
                  age: 'private',
                  gender: 'private',
                });
              const user = town().me;
              join(user ? { name: user.name, look: user.look } : { name: name.trim(), look: profile.look });
              enter();
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {!me ? (
            <>
              <nav>
                {['Guest', 'Sign in', 'Register'].map((m) => (
                  <button
                    type="button"
                    aria-pressed={mode === m}
                    key={m}
                    onClick={() => {
                      setMode(m);
                      setError('');
                    }}
                  >
                    {m}
                  </button>
                ))}
              </nav>
              {mode !== 'Sign in' && (
                <label>
                  Display name
                  <input
                    aria-label="Display name"
                    required
                    maxLength={20}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              )}
              {mode !== 'Guest' && (
                <>
                  <input
                    required
                    name="user"
                    aria-label="Username"
                    placeholder={cloud ? 'Email' : 'Town username'}
                    autoComplete="username"
                  />
                  <input
                    required
                    name="password"
                    type="password"
                    placeholder="Password · 10+ characters"
                    minLength={10}
                    autoComplete={register ? 'new-password' : 'current-password'}
                  />
                </>
              )}
            </>
          ) : (
            <div className="line">
              Welcome, {me.name}
              <button type="button" onClick={() => api('auth', { op: 'logout' }).then(() => location.reload())}>
                Sign out
              </button>
            </div>
          )}
          {error && <div role="alert">{error}</div>}
          <button className="accent" disabled={busy || waiting || (!me && mode !== 'Sign in' && !name.trim())}>
            {waiting
              ? 'Connecting…'
              : busy
                ? 'Joining…'
                : me
                  ? 'Enter the city'
                  : mode === 'Guest'
                    ? 'Play as guest'
                    : register
                      ? 'Create account & play'
                      : 'Sign in & play'}{' '}
            <ArrowRight />
          </button>
          <small>
            {mode === 'Guest' && !me ? 'Sign in to earn coins. ' : 'Shared Town login. Separate progress. '}Find
            lets players join you in public.
          </small>
        </form>
      </section>
      <a className="back" href="/">
        Original Town ↗
      </a>
    </div>
  );
}
function Stick() {
  const knob = useRef<HTMLDivElement>(null);
  return (
    <div
      className="stick"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const r = e.currentTarget.getBoundingClientRect(),
          x = e.clientX - r.left - r.width / 2,
          z = e.clientY - r.top - r.height / 2;
        const m = Math.max(32, Math.hypot(x, z));
        game.jx = x / m;
        game.jz = z / m;
        knob.current!.style.transform = 'translate(' + game.jx * 32 + 'px,' + game.jz * 32 + 'px)';
      }}
      onLostPointerCapture={() => {
        game.jx = game.jz = 0;
        knob.current!.style.transform = '';
      }}
    >
      <div ref={knob} />
    </div>
  );
}
function Play() {
  const { me } = useTown(),
    { chat, status } = useNet(),
    { mic, talking } = useVoice();
  const [panel, show] = useState<Panel>(''),
    [msg, setMsg] = useState(''),
    [, redraw] = useState(0);
  function open(v: Panel) {
    game.modal = !!v;
    game.jx = game.jz = 0;
    show(v);
  }
  useEffect(() => {
    const timer = setInterval(() => redraw((x) => x + 1), 180);
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') open('');
      if (game.modal || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['KeyT', 'Enter'].includes(e.code)) {
        e.preventDefault();
        open('Chat');
      }
      if (e.code === 'KeyQ') open('Tasks');
    }
    addEventListener('keydown', key);
    return () => {
      clearInterval(timer);
      removeEventListener('keydown', key);
    };
  }, []);
  const people = onlinePlayers(),
    task = route(),
    context = prompt(),
    onFoot = !game.ride && !game.sitting && !bayTravel.vehicle;
  const current = plazas.reduce((best, p) =>
    Math.hypot(p.x - game.x, p.z - game.z) < Math.hypot(best.x - game.x, best.z - game.z) ? p : best,
  );
  const near = people.filter((u) => {
    const p = peers.get(u.id);
    return p && Math.hypot(p.x - ox - game.x, p.z - oz - game.z, p.y - game.floor - game.jump) < 14;
  });
  function visit(id: string) {
    open('');
    void find(id);
  }
  const settings = (
    <>
      <button
        onClick={() => {
          toggleFind();
          redraw((x) => x + 1);
        }}
      >
        Allow Find in public<b>{findHidden || me?.space ? 'Off' : 'On'}</b>
      </button>
      {me && (
        <button onClick={() => action('space')}>
          Personal space<b>{me.space ? 'On' : 'Off'}</b>
        </button>
      )}
      <small>
        Personal space stops sparring and Find. Chat and voice reach 14 metres. Both players must turn on their
        microphones.
      </small>
    </>
  );
  return (
    <>
      <header>
        <div className="stack">
          <button aria-label="Visit" onClick={() => open('Visit')}>
            <MapPin />
            {game.ride
              ? 'Skyline Loop'
              : game.floor
                ? decks.find((d) => d.y === game.floor)?.name
                : game.x > 145
                  ? 'Coral Beach'
                  : current.name}
          </button>
          <button className="gold" onClick={() => open('Tasks')} aria-label="Tasks">
            <ListChecks />
            Tasks <em />
            <Coins />
            {me ? me.coins : 'Guest'}
          </button>
        </div>
        <div className="stack right">
          <div className="line">
            <button aria-label="Find" onClick={() => (people.length === 1 ? visit(people[0].id) : open('Find'))}>
              <Users />
              Find <b>{people.length}</b>
            </button>
            <button
              aria-label="Microphone"
              className={mic === 'on' ? 'on' : ''}
              onClick={() => voice.toggleMute()}
            >
              {mic === 'on' ? <Mic /> : <MicOff />}
              {talking || ''}
            </button>
            <button aria-label="Settings" onClick={() => open('Settings')}>
              <Settings2 />
            </button>
          </div>
          <div className="line">
            <button aria-label="Friends" onClick={() => open('Friends')}>
              <Heart />
              {me?.requests.length || ''}
            </button>
            <button aria-label="Style" onClick={() => open('Style')}>
              <Sparkles />
              Style
            </button>
          </div>
          <div className="line">
            {game.floor > 0 && <button onClick={exitDeck}>Leave</button>}
            {game.ride ? (
              <button onClick={() => (game.cabin = !game.cabin)}>{game.cabin ? 'Outside' : 'Cabin'}</button>
            ) : (
              <button aria-label="Camera" onClick={() => (game.selfie = !game.selfie)}>
                <Camera />
              </button>
            )}
          </div>
          {game.selfie && !game.ride && (
            <button className="accent" onClick={() => (game.photo = true)}>
              Save photo
            </button>
          )}
        </div>
      </header>
      {social.offer ? (
        <div className="consent">
          <b>
            {peers.get(social.offer.id)?.name} · {social.offer.act}?
          </b>
          <button className="accent" onClick={() => respond(true)}>
            Accept
          </button>
          <button onClick={() => respond(false)}>No</button>
        </div>
      ) : social.follow || social.pair ? (
        <button className="consent" onClick={() => stopPair()}>
          Stop {social.pair?.act || 'following'}
        </button>
      ) : null}
      {task && onFoot && !game.floor && (
        <div className="guide">
          <button onClick={() => open('Tasks')}>
            <ArrowUp style={{ transform: 'rotate(' + task.angle + 'rad)' }} />
            <span>
              {task.p.label}
              <small>
                {task.progress.step + 1}/3 · {Math.ceil(task.d)} m{' '}
                {task.d <= 2.82 && task.move ? ' · Tap ' + task.move : ''}
              </small>
            </span>
          </button>
          {task.d <= 2.82 && !task.move && (
            <button className="accent" onClick={() => complete()}>
              Do task
            </button>
          )}
        </div>
      )}
      {context && (
        <button className="use" onClick={use}>
          <TrainFront />
          {context}
        </button>
      )}
      {!game.floor && !game.ride && Math.hypot(game.x, game.z + 55) < 30 && (
        <button className="concert" onClick={listen}>
          {concert.listening ? 'Mute stage' : '♫ Listen live'}
        </button>
      )}
      <aside>
        {chat
          .filter((l) => Date.now() - l.at < 8000)
          .slice(-2)
          .map((l) => (
            <div key={l.id}>
              <b>{l.name}</b> {l.text}
            </div>
          ))}
      </aside>
      <Stick />
      {onFoot && !social.pair && (
        <div className="moves">
          {reactions.map((r, i) => (
            <button key={r} aria-label={r} title={r + ' · ' + (i + 1)} onClick={() => react(i)}>
              <span>{emoji[i]}</span>
              {r === 'High five' ? 'High 5' : r}
            </button>
          ))}
        </div>
      )}
      <button className="chat" aria-label="Chat" onClick={() => open('Chat')}>
        <MessageCircle />
        Nearby · {near.length}
      </button>
      {onFoot && (
        <button
          className="jump"
          aria-label="Jump"
          onClick={() => {
            if (!game.jump) game.vy = 5.3;
          }}
        >
          <ChevronUp />
        </button>
      )}
      {panel && (
        <div
          className="veil"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) open('');
          }}
        >
          <section role="dialog" aria-label={panel} className="sheet">
            <div className="line">
              <h2>{panel === 'Chat' ? 'Nearby chat' : panel}</h2>
              <button aria-label="Close" onClick={() => open('')}>
                <X />
              </button>
            </div>
            {panel === 'Friends' && <Friends close={() => open('')} />}
            {panel === 'Tasks' && (
              <>
                <div className="account">
                  <Coins />
                  {me
                    ? me.coins + ' coins · ' + (me.completedTasks || 0) + ' finished'
                    : 'Visitors can explore. Sign in to earn coins.'}
                </div>
                {!me && (
                  <button className="accent" onClick={() => location.reload()}>
                    Back to sign in
                  </button>
                )}
                <Daily close={() => open('')} />
                {task ? (
                  <>
                    <h3>
                      {task.job.icon} {task.job.name}
                    </h3>
                    {task.job.steps.map((s, i) => (
                      <div key={i}>
                        {i < task.progress.step ? '✓' : i === task.progress.step ? '➜' : '○'} {s.label}
                      </div>
                    ))}
                    <button className="accent" onClick={() => open('')}>
                      Follow the gold marker
                    </button>
                    <button onClick={() => action('errand', { command: 'cancel' })}>Cancel task</button>
                  </>
                ) : (
                  jobs.map((job) => {
                    const left = Math.ceil(((me?.cool?.['route_' + job.id] || 0) - townTime()) / 1000);
                    return (
                      <button
                        key={job.id}
                        disabled={!me || !onFoot || left > 0}
                        onClick={async () => {
                          if (await action('errand', { job: job.id, command: 'start' })) {
                            const p = job.steps[0],
                              x = p.x - ox,
                              z = p.z - oz;
                            if (Math.hypot(x - game.x, z - game.z) > 26) {
                              for (const [dx, dz] of [
                                [0, 5],
                                [0, -5],
                                [5, 0],
                                [-5, 0],
                              ])
                                if (walkable(x + dx, z + dz)) {
                                  go(x + dx, z + dz, Math.atan2(dx, dz));
                                  break;
                                }
                            }
                            open('');
                          }
                        }}
                      >
                        <span>
                          {job.icon}　{job.name}
                        </span>
                        <b>{left > 0 ? left + ' s' : '+' + job.pay}</b>
                      </button>
                    );
                  })
                )}
                <small>
                  {!onFoot
                    ? 'Stand up or leave the train to start.'
                    : 'Starting a distant task takes you near its first marker.'}
                </small>
              </>
            )}
            {panel === 'Visit' && (
              <>
                <b>{game.weather} · Sunset Bay</b>
                <small>
                  Moon Stage hosts a light show every 90 seconds. Take the free train or visit a destination.
                </small>
                <button
                  className="accent"
                  disabled={!onFoot}
                  onClick={() => {
                    const d = ([x, z]: number[]) => Math.hypot(game.x - x, game.z - z);
                    const [x, z] = stations.reduce((a, b) => (d(a) < d(b) ? a : b));
                    go(x, z, z < 0 ? Math.PI : 0);
                    open('');
                  }}
                >
                  <TrainFront />
                  Nearest station
                </button>
                {decks
                  .filter((v, i) => i < 2 || me?.bayItems?.includes(v.name))
                  .map((v) => (
                    <button
                      key={v.name}
                      disabled={!onFoot}
                      onClick={() => {
                        enterDeck(v);
                        open('');
                      }}
                    >
                      {v.name}
                      <ArrowRight />
                    </button>
                  ))}
                <button
                  disabled={!onFoot}
                  onClick={() => {
                    go(150, 7, -Math.PI / 2);
                    open('');
                  }}
                >
                  Coral Beach
                  <ArrowRight />
                </button>
                {plazas.map((p) => (
                  <button
                    key={p.name}
                    disabled={!onFoot}
                    onClick={() => {
                      go(p.x, p.z, p.yaw);
                      open('');
                    }}
                  >
                    <span>{p.name}</span>
                    <ArrowRight />
                  </button>
                ))}
              </>
            )}
            {panel === 'Style' && (
              <>
                <Boutique close={() => open('')} />
                <small>Wear a glow around the city</small>
                {['Off', ...Object.keys(glows)]
                  .filter((s) => s !== 'Festival' || me?.glows?.includes(s))
                  .map((style, i) => (
                    <button
                      key={style}
                      disabled={!me || (me.glow || 'Off') === style}
                      onClick={() => action('glow', { style }, 'Glow updated')}
                    >
                      <span style={{ color: glows[style] }}>◉　{style}</span>
                      <b>
                        {(me?.glow || 'Off') === style
                          ? 'Wearing'
                          : !i || me?.glows?.includes(style)
                            ? 'Wear'
                            : [0, 35, 75, 120][i] + ' coins'}
                      </b>
                    </button>
                  ))}
                {!me && <small>Sign in to save your style.</small>}
              </>
            )}
            {panel === 'Settings' && (
              <>
                {settings}
                <button onClick={() => open('Find')}>
                  People and safety
                  <Users />
                </button>
                <small>
                  Walk with WASD or the stick. Drag to look around. Shift runs, E interacts, Q opens Tasks, T opens
                  chat, and 1–7 trigger reactions.
                </small>
                <button onClick={() => location.reload()}>Leave city</button>
              </>
            )}
            {panel === 'Find' && (
              <>
                <small>
                  {status === 'online' ? 'Choose someone to join them instantly on foot.' : 'Connecting…'}
                </small>
                {!people.length && <p>You’re here first. Invite someone to join you.</p>}
                {people.map((p) => (
                  <div key={p.id} className="person">
                    <button disabled={!onFoot} onClick={() => visit(p.id)}>
                      {p.name}
                      <b>Find ↗</b>
                    </button>
                    <button onClick={() => (me ? action('block', { to: p.id }) : net.hide(p.id))}>
                      {me ? 'Block' : 'Hide'}
                    </button>
                  </div>
                ))}
                {me?.block.map((id) => (
                  <button key={id} onClick={() => action('unblock', { to: id })}>
                    Unblock {id}
                  </button>
                ))}
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(location.origin + '/newbiee/');
                      alertTown('Invite link copied');
                    } catch {
                      alertTown(location.origin + '/newbiee/');
                    }
                  }}
                >
                  Copy invite link
                </button>
                {settings}
              </>
            )}
            {panel === 'Chat' && (
              <>
                <small>
                  {near.length} within 14 m · {status}
                </small>
                <div className="history">
                  {chat.slice(-12).map((l) => (
                    <p key={l.id}>
                      <b>{l.name}</b> {l.text}
                    </p>
                  ))}
                </div>
                <form
                  className="line"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (net.say(msg)) {
                      setMsg('');
                      open('');
                    }
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Nearby message"
                    maxLength={160}
                    placeholder="Say hello…"
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                  />
                  <button className="accent">Send</button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
import { walkable } from './layout';
export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    labels = useRef<HTMLDivElement>(null);
  const [playing, play] = useState(false),
    [notice, note] = useState(''),
    [error, fail] = useState(false);
  useEffect(() => {
    let timer = 0;
    const handler = (e: Event) => {
      note((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => note(''), 3300);
    };
    window.addEventListener('town-note', handler);
    let dispose: (() => void) | undefined;
    try {
      dispose = mount(canvas.current!, labels.current!);
    } catch (e) {
      console.error(e);
      fail(true);
    }
    if (location.search.includes('debug')) Object.assign(window, { bay: game, bayGo: go });
    return () => {
      dispose?.();
      window.removeEventListener('town-note', handler);
      clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <canvas ref={canvas} />
      <div ref={labels} className="tags" />
      {error ? (
        <div className="veil">
          <p>WebGL 2 is required. Enable hardware acceleration and reload.</p>
        </div>
      ) : playing ? (
        <Play />
      ) : (
        <Welcome enter={() => play(true)} />
      )}
      {notice && <output>{notice}</output>}
    </>
  );
}
