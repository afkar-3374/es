import { useState, useEffect, useRef, type FormEvent } from 'react';
import { action, api, catalog, colour, formatId, initialPlot, link, nameOf, phone, plots, scene, useTown, type Resident } from './client';
import { socialTick, travel, square, outside } from './travel';
import { net, useNet } from '../net/net';
import { typing } from '../player/input';
import { ui } from '../world/interact';
import { voice } from '../net/voice';
import { apps, Pages } from './Pages';
export const looks = ['Shirt', 'Café', 'Smart', 'Kurta', 'Hoodie', 'Jacket', 'Salwar', 'Dress'];
function Identity({ p }: { p: Resident }) {
  const s = useTown(),
    house = s.homes.find((h) => h.owner === p.id);
  const [look, setLook] = useState(p.look);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await action('profile', { ...Object.fromEntries(new FormData(e.currentTarget)), look }, 'Resident card saved');
    net.pulse();
  }
  return (
    <>
      <div className="es-card" style={{ background: 'linear-gradient(125deg,' + colour(p.id) + ',#102734)' }}>
        <small>
          {p.founder ? '★ FOUNDING RESIDENT' : 'SPARKZZ ZITY • RESIDENT'} · {formatId(p.id)}
        </small>
        <h2>{p.name}</h2>
        <div>
          {p.job} · Level {1 + Math.floor((p.stamps.length + (p.tour?.length || 0) + Object.keys(p.best).length) / 3)}
        </div>
        <div>{house ? house.title + ' · ' + plots[house.plot - 1].place : 'Choose your free home'}</div>
        <small>Joined {new Date(p.joined).toLocaleDateString('en-IN')}</small>
      </div>
      <form onSubmit={submit}>
        <label>
          Public nickname
          <input required maxLength={20} name="name" defaultValue={p.name} />
        </label>
        <label>
          Occupation
          <select name="job" defaultValue={p.job}>
            {catalog.jobs.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Name tag colour
          <input type="color" name="tint" defaultValue={p.tint} />
        </label>
      <label>Clothes<select aria-label="Clothes" value={look & 7} onChange={(e) => setLook((look & ~7) | +e.target.value)}>{looks.map((v, i) => <option key={v} value={i}>{v}</option>)}</select></label>
      <label>Skin tone<select aria-label="Skin tone" value={(look >> 3) & 3} onChange={(e) => setLook((look & ~(3 << 3)) | (+e.target.value << 3))}>{['Warm brown','Deep brown','Golden','Copper'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
      <label>Hair colour<select aria-label="Hair colour" value={(look >> 5) & 3} onChange={(e) => setLook((look & ~(3 << 5)) | (+e.target.value << 5))}>{['Indigo','Chestnut','Black','Golden'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
      <label>Face shape<select aria-label="Face shape" value={(look >> 9) & 3} onChange={(e) => setLook((look & ~(3 << 9)) | (+e.target.value << 9))}>{['Soft','Round','Narrow','Wide'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
      <label>Hair style<select aria-label="Hair style" value={(look >> 11) & 3} onChange={(e) => setLook((look & ~(3 << 11)) | (+e.target.value << 11))}>{['Fringe','Ponytail','Buns','Long'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
      <label>Accessory<select aria-label="Accessory" value={(look >> 7) & 3} onChange={(e) => setLook((look & ~(3 << 7)) | (+e.target.value << 7))}>{['None','Cap','Glasses','Flower clip'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
        <button className="primary">Save character</button>
      </form>
      <button
        onClick={async () => {
          voice.silence();
          net.stop();
          await api('auth', { op: 'logout' });
          location.reload();
        }}
      >
        Sign out
      </button>
    </>
  );
}
export function TownPhone() {
  const s = useTown(),
    p = s.me,
    { roster } = useNet();
  const [target, select] = useState<string>();
  const [app, set] = useState('');
  const [plot, setPlot] = useState(plots[initialPlot - 1]?.id || 1);
  const [note, notify] = useState('');
  const [, tick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      socialTick();
      tick((n) => n + 1);
    }, 1000);
    let timer = 0;
    function open(e: Event) {
      const d = (e as CustomEvent).detail;
      if (d.plot && plots[d.plot - 1]) setPlot(d.plot);
      if (d.app && document.pointerLockElement) document.exitPointerLock();
      select(d.target);
      scene.phone = !!d.app;
      set(d.app);
    }
    function say(e: Event) {
      const msg = (e as CustomEvent).detail;
      if (scene.phone) {
        notify(msg);
        clearTimeout(timer);
        timer = window.setTimeout(() => notify(''), 4000);
      } else ui.toast(msg);
    }
    function press(e: KeyboardEvent) {
      if (scene.phone) {
        if (e.code === 'Escape') {
          e.preventDefault();
          phone('');
        }
        e.stopImmediatePropagation();
        return;
      }
      if (!typing(e) && !ui.get().book && !ui.get().card && ['KeyP', 'KeyC'].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        phone(e.code === 'KeyC' ? 'Explore' : 'Town');
      }
    }
    window.addEventListener('town-phone', open);
    window.addEventListener('town-note', say);
    window.addEventListener('keydown', press, true);
    if (location.search.includes('plot=') || link) phone('Map');
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
      scene.phone = false;
      window.removeEventListener('town-phone', open);
      window.removeEventListener('town-note', say);
      window.removeEventListener('keydown', press, true);
    };
  }, []);
  const latest = s.messages.find(m => !m.group && m.to === s.id && p?.friends.includes(m.from) && !p.mute.includes(m.from));
  const seen = useRef(latest?.id);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!latest || latest.id === seen.current) return;
    seen.current = latest.id;
    setNotice(latest.from);
    const timeout = window.setTimeout(() => setNotice(''), 12000);
    return () => clearTimeout(timeout);
  }, [latest?.id]);
  const pending = s.rides.find((c) => !c.active && c.to === s.id && c.until > Date.now());
  const call = s.calls.find(c => c.until > Date.now());
  const callLabel = call && (call.active ? 'Private call' : call.to === s.id ? 'Incoming call' : 'Calling') +
    ' · ' + nameOf(call.to === s.id ? call.from : call.to);
  const messageNotice = !call && !pending && notice && latest?.from === notice && app !== 'Messages' && (
    <button className={app ? 'primary' : 'es-float'} onClick={() => {
      setNotice('');
      phone('Messages', undefined, notice);
    }}>Message from {nameOf(notice)}</button>
  );
  if (!app)
    return (
      <>
        {messageNotice}
        {(call || pending) && (
          <button className="es-float" onClick={() => phone('Friends')}>
            {callLabel || 'Seat invitation'}
          </button>
        )}
        {scene.room ? (
          <button className="es-leave" onClick={() => outside(scene.room)}>
            Leave home
          </button>
        ) : scene.preview ? (
          <button className="es-leave" onClick={() => phone('Map', scene.preview)}>
            Choose this plot
          </button>
        ) : null}
      </>
    );
  return (
    <div
      className="es-shade"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) phone('');
      }}
    >
      <section role="dialog" aria-label="Town phone" className="es-shell">
        <header>
          <button onClick={() => phone()}>{app === 'Town' ? '⌂' : '‹'}</button>
          <b>{app === 'Town' ? 'Sparkzz Zity' : app}</b>
          <small>{p ? '⚡ ' + p.coins : 'Visitor'}</small>
          <button aria-label="Close phone" onClick={() => phone('')}>
            ×
          </button>
        </header>
        {messageNotice}
        {call && app !== 'Friends' && <button className="primary" onClick={() => phone('Friends')}>{callLabel}</button>}
        <main key={app}>
          {app === 'Town' ? (
            <>
              <div className="es-card">
                <small>SPARKZZ ZITY • {roster.length + 1} ONLINE</small>
                <h2>{p?.name || 'Welcome, visitor'}</h2>
                <div>
                  {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })} ·{' '}
                  {p ? formatId(p.id) : 'Explore freely'}
                </div>
              </div>
              <div className="es-grid">
                {Object.entries(apps).map(([name, icon]) => (
                  <button key={name} onClick={() => phone(name)}>
                    <span>{icon}</span>
                    {name}{name === 'Friends' && p?.requests.length ? ' (' + p.requests.length + ')' : ''}
                  </button>
                ))}
              </div>
              <div className="es-row">
                <button onClick={() => travel(square.x, square.z)}>Wonder Bay</button>
                <button onClick={() => travel(0, 16.4)}>Zity Central</button>
                <button
                  onClick={() => {
                    const popular = roster.reduce(
                      (best, v) => {
                        const count = roster.filter((q) => Math.hypot(q.x - v.x, q.z - v.z) < 50).length;
                        return count > best.count ? { x: v.x, z: v.z + 2, count } : best;
                      },
                      { x: 0, z: 16.4, count: 0 },
                    );
                    if (!scene.room) travel(popular.x, popular.z);
                    else outside(scene.room);
                  }}
                >
                  Join the crowd
                </button>
              </div>
            </>
          ) : !p && !['Friends', 'Explore', 'Map', 'Camera', 'Play', 'Events', 'Taxi', 'Feed', 'Safety'].includes(app) ? (
            <>
              <h2>Become a resident</h2>
              <p>Save a character, claim a free home and meet your neighbours.</p>
              <button className="primary" onClick={() => location.reload()}>
                Back to registration
              </button>
            </>
          ) : app === 'ID' && p ? (
            <Identity p={p} />
          ) : (
            <Pages target={target} app={app} plot={plot} choose={setPlot} />
          )}
        </main>
        {note && (
          <div role="status" className="es-note">
            {note}
          </div>
        )}
        <footer>
          <button onClick={() => phone('Map', plot)}>Map</button>
          <button onClick={() => phone()}>⌂</button>
          <button onClick={() => phone('ID')}>My ID</button>
        </footer>
      </section>
    </div>
  );
}
