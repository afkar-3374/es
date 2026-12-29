import './guide.css';
import {Closet} from './Community';
import { Titles, useTitleNotice } from './Titles';
import { JobShortcut } from './Jobs';
import { useState, useEffect, useRef, type FormEvent } from 'react';
import { action, api, catalog, colour, formatId, initialPlot, nameOf, phone, plots, scene, useTown, type Resident } from './client';
import { socialTick, outside } from './travel';
import { net } from '../net/net';
import { typing } from '../player/input';
import { ui } from '../world/interact';
import { voice } from '../net/voice';
import { lazy, Suspense } from 'react';
const Pages = lazy(async () => ({default:(await import('./Pages')).Pages}));
import { Launcher, PhoneSettings } from './Launcher';
import { ChevronLeft, Home, Map, ContactRound, X } from 'lucide-react';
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
          {p.featured ? '★ ' + p.featured : p.founder ? '★ FOUNDING RESIDENT' : 'SPARKZZ ZITY • RESIDENT'} · {formatId(p.id)}
        </small>
        <h2>{p.name}</h2>
        <div>
          {p.job} · Level {1 + Math.floor((p.stamps.length + (p.tour?.length || 0) + Object.keys(p.best).length) / 3)}
        </div>
        <div>{house ? house.title + ' · ' + plots[house.plot - 1].place : 'Choose your free home'}</div>
        {p.career&&<div>{p.career.rank} · {p.career.shifts} town shifts · {p.career.earned} coins earned</div>}
        <small>Joined {new Date(p.joined).toLocaleDateString('en-IN')}</small>
      </div>
      <Titles p={p} />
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
        <label>Style detail
          <select value={(look >> 13) & 3} onChange={e => setLook((look & ~(3 << 13)) | (Number(e.target.value) << 13))}>
            {['Classic','Headphones','Red scarf','Varsity stripes'].map((name,id)=><option key={name} value={id}>{name}</option>)}
          </select>
        </label>
        <label>Kerala clothing<select value={(look>>15)&3} onChange={e=>setLook((look&~(3<<15))|(+e.target.value<<15))}>
          {['Everyday','Kasavu mundu','Kasavu sari','Checked lungi'].map((n,i)=><option key={n} value={i}>{n}</option>)}
        </select></label>
        <label>Facial hair<select value={(look>>17)&3} onChange={e=>setLook((look&~(3<<17))|(+e.target.value<<17))}>
          {['Clean shaven','Moustache','Short beard','Full beard'].map((n,i)=><option key={n} value={i}>{n}</option>)}
        </select></label>
        <label>Hair finish<select value={(look>>19)&1} onChange={e=>setLook((look&~(1<<19))|(+e.target.value<<19))}>
          <option value="0">Classic</option><option value="1">Swept curls</option>
        </select></label>
        <Closet id={p.id} look={look} apply={setLook}/>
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
    p = s.me;
  useTitleNotice(p);
  const [target, select] = useState<string>();
  const [app, set] = useState('');
  const [page, change] = useState('Home');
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
      if (!d.app || d.app === 'Town') {
        window.clearTimeout(timer);
        notify('');
      }
      if (d.plot && plots[d.plot - 1]) setPlot(d.plot);
      if (d.app && document.pointerLockElement) document.exitPointerLock();
      if (!scene.phone) change('Home');
      if (d.app === 'Play' || (d.app === 'Town' && d.target === 'Games')) change('Games');
      if (d.app === 'Play' && !d.target) {
        set('Town');
        scene.phone = true;
        select(undefined);
        return;
      }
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
    if (location.search.includes('plot=')) phone('Map');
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
  if (app === 'City') return (
    <div className="es-shade guide-shade" onPointerDown={e=>{if(e.target===e.currentTarget)phone('')}}>
      <section className="es-shell guide" role="dialog" aria-modal="true" aria-label="Explore Sparkzz Zity">
        <header>
          <b>Explore Sparkzz Zity</b>
          <small>{p?'⚡ '+p.coins.toLocaleString():'Visitor'}</small>
          <button aria-label="Close guide" onClick={()=>phone('')}><X size={20}/></button>
        </header>
        <main key={target||'Buildings'}>
          <Suspense fallback={<p role="status">Opening guide…</p>}>
            <Pages target={target} app={app} plot={plot} choose={setPlot}/>
          </Suspense>
        </main>
        {note&&<div role="status" className="es-note">{note}</div>}
      </section>
    </div>
  );
  if (!app)
    return (
      <>
        {messageNotice}
        {p?.shift&&!messageNotice&&!call&&!pending&&<JobShortcut shift={p.shift}/>}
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
      <section role="dialog" aria-label="Town phone" className={'es-shell z-phone' + (app === 'Town' ? ' z-home' : '')}>
        {app !== 'Town' && <header>
          <button aria-label="Back to apps" onClick={() => phone()}><ChevronLeft/></button>
          <b>{app === 'Play' ? target : app === 'Tickets' ? 'Rides' : app === 'Map' ? 'Plots' : app}</b>
          <small>{p ? '⚡ ' + p.coins : 'Visitor'}</small>
          <button aria-label="Close phone" onClick={() => phone('')}><X size={20}/></button>
        </header>}
        {messageNotice}
        {call && app !== 'Friends' && <button className="primary" onClick={() => phone('Friends')}>{callLabel}</button>}
        <main key={app + (target || '')}>
          {app === 'Town' ? (
            <Launcher page={page} change={change} close={()=>phone('')} />
          ) : app === 'Settings' ? (
            <PhoneSettings />
          ) : !p && !['Safari','Zity Life','Wildlife','Kerala','Locals', 'Daily trail', 'Tickets', 'Friends', 'Explore', 'Map', 'Camera', 'Play', 'Passport', 'Events', 'Taxi', 'Feed', 'Safety'].includes(app) ? (
            <>
              <h2>Become a resident</h2>
              <p>Save a character, claim a free home and meet your neighbours.</p>
              <button className="primary" onClick={() => location.reload()}>
                Return to sign in
              </button>
            </>
          ) : app === 'ID' && p ? (
            <Identity p={p} />
          ) : (
            <Suspense fallback={<p role="status">Opening {app}…</p>}><Pages target={target} app={app} plot={plot} choose={setPlot} /></Suspense>
          )}
        </main>
        {note && (
          <div role="status" className="es-note">
            {note}
          </div>
        )}
        {app !== 'Town' && <footer>
          <button onClick={() => phone('Map', plot)}><Map size={17}/> Map</button>
          <button aria-label="Home screen" onClick={() => {change('Home');phone()}}><Home size={20}/></button>
          <button onClick={() => phone('ID')}><ContactRound size={17}/> My ID</button>
        </footer>}
      </section>
    </div>
  );
}
