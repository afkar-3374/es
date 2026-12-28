import {Utilities} from './Utilities';
import { RoomStudio } from './Life';
import { useState, useRef } from 'react';
import { action, alertTown, catalog, nameOf, address, phone, plots, scene, town, useTown, type House, type Plot } from './client';
import { dist, outside, visit } from './travel';

import { peers } from '../net/net';
export async function share(title: string, url: string) {
  try {
    if (navigator.share) await navigator.share({ title, text: title, url });
    else {
      await navigator.clipboard.writeText(title + ' ' + url);
      alertTown('Link copied');
    }
  } catch {
    alertTown('Sharing cancelled');
  }
}
export function PhotoInput({ onChange }: { onChange: (photo: string) => void }) {
  return (
    <input
      type="file"
      aria-label="Photo"
      accept="image/jpeg,image/png,image/webp"
      onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          if (file.size > 12000000) throw Error();
          const img = await createImageBitmap(file),
            c = document.createElement('canvas');
          const scale = Math.min(1, 400 / Math.max(img.width, img.height));
          c.width = img.width * scale;
          c.height = img.height * scale;
          c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
          img.close();
          const data = c.toDataURL('image/jpeg', 0.63);
          if (data.length > 65000) throw Error();
          onChange(data);
        } catch {
          alertTown('Choose a smaller JPEG, PNG or WebP');
        }
      }}
    />
  );
}
export function PropertyMap({ plot, choose }: { plot: number; choose: (id: number) => void }) {
  const s = useTown(),
    me = s.me,

    lot = plots[plot - 1] || plots[0];
  const [style, setStyle] = useState(() => scene.preview === lot.id && scene.previewStyle || catalog.styles[0]),
    [title, setTitle] = useState(''),
    [q, search] = useState(''),
    [filter, setFilter] = useState('All');
  const district = plots.filter((p) => p.number === 1);
  const owned = new Map(s.homes.map((h) => [h.plot, h]));
  const holds = new Map(s.holds.filter((r) => r.until > Date.now()).map((r) => [r.plot, r]));
  const h = owned.get(plot),
    hold = holds.get(plot);
  const status = (p: Plot) =>
    p.shop
      ? 'Commercial'
      : owned.has(p.id)
        ? me?.friends.includes(owned.get(p.id)!.owner)
          ? 'Friend'
          : 'Occupied'
        : holds.has(p.id)
          ? 'Reserved'
          : 'Available';
  const all = plots.filter(
    (p) => p.place === lot.place && (filter === 'All' || (filter === 'Saved' ? me?.fav.includes(p.id) : status(p) === filter)),
  );
  const inView = all.filter((p) => Math.abs(p.x - lot.x) < 290 && Math.abs(p.z - lot.z) < 180);
  const nearby = all.slice().sort((a, b) => Math.hypot(a.x - lot.x, a.z - lot.z) - Math.hypot(b.x - lot.x, b.z - lot.z));
  const saved = me?.fav.includes(plot);
  const sharePlot = () => share('Live near me in ' + lot.place, location.origin + '/newbiee/?plot=' + plot);
  return (
    <>
      <div className="es-row">
        <input placeholder="Find a locality…" aria-label="Locality" value={q} onChange={(e) => search(e.target.value)} />
        {district
          .filter((p) => p.place.toLowerCase().includes(q.toLowerCase()))
          .map((p) => (
            <button
              key={p.id}
              onClick={() => {
                choose(p.id);
                search('');
                setFilter('All');
              }}
              aria-pressed={lot.place === p.place}
            >
              {p.place}
            </button>
          ))}
      </div>
      <h3>
        {address(lot)} · {status(lot)}
      </h3>
      <div
        className="es-parcels"
        style={{backgroundColor:'#bbe7c6',backgroundImage:'linear-gradient(#fff8 1px,transparent 1px),linear-gradient(90deg,#fff8 1px,transparent 1px)',backgroundSize:'20% 20%'}}
      >
        {inView.map((p) => (
          <button
            key={p.id}
            className={status(p)}
            aria-label={address(p) + ' ' + status(p)}
            data-selected={p.id === lot.id}
            style={{ left: 50 + (p.x - lot.x) / 1.5 + '%', top: 50 + (p.z - lot.z) / 1.3 + '%' }}
            onClick={() => choose(p.id)}
          >
            {me?.fav.includes(p.id) ? '★' : ''}
          </button>
        ))}
        {s.events
          .filter((e) => Math.abs(e.x - lot.x) < 290 && Math.abs(e.z - lot.z) < 180)
          .map((e) => (
            <button
              key={e.id}
              style={{ left: 50 + (e.x - lot.x) / 1.5 + '%', top: 50 + (e.z - lot.z) / 1.3 + '%' }}
              title={e.title}
              onClick={() => phone('Events')}
            >
              🎉
            </button>
          ))}
      </div>
      <small>🟢 Free · 🔴 Taken · 🟡 Held · 🔵 Friend · 🟣 Shop · ★ Saved</small>
      <div className="es-row">
        <select aria-label="Show plots" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['All', 'Available', 'Occupied', 'Reserved', 'Friend', 'Commercial', 'Saved'].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select aria-label="Choose nearby plot" value={all.includes(lot) ? plot : ''} onChange={(e) => choose(+e.target.value)}>
          <option disabled value="">
            Nearby · {all.length}
          </option>
          {nearby.map((p) => (
            <option key={p.id} value={p.id}>
              {p.number} · {status(p)} · {Math.round(Math.hypot(p.x - lot.x, p.z - lot.z))} m
            </option>
          ))}
        </select>
      </div>
      <div className="es-box">
        {!h && !lot.shop && (
          <label>
            House design
            <select value={style} onChange={(e) => setStyle(e.target.value)}>
              {catalog.styles.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
        <div className="es-row">
          <button onClick={() => outside(plot, h || lot.shop ? undefined : style)}>{h || lot.shop ? 'Travel here' : 'Preview in 3D'}</button>
          {me && <button onClick={() => action('favourite', { plot })}>{saved ? '★ Saved' : '☆ Save'}</button>}
          {me && <button onClick={sharePlot}>Invite neighbours</button>}
        </div>
        {lot.shop ? (
          <button onClick={() => phone('Market')}>Open local market</button>
        ) : h ? (
          <button className="primary" onClick={() => phone('Homes', plot)}>
            {h.title} · {h.access}
          </button>
        ) : !me ? (
          <p>Register for a permanent free home.</p>
        ) : s.homes.some((x) => x.owner === me.id) ? (
          <button onClick={() => phone('Homes')}>Manage my home</button>
        ) : hold?.by === s.id ? (
          <>
            <b>{style} · Held for you · {Math.max(0, Math.ceil((hold.until - Date.now()) / 1000))} seconds</b>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={32} placeholder="Name your home · വീടിന്റെ പേര്" />
            <button
              className="primary"
              disabled={!title.trim()}
              onClick={async () => {
                if (await action('claim', { plot, style, title }, 'Your house key is ready')) phone('Homes', plot);
              }}
            >
              Claim free home
            </button>
          </>
        ) : (
          <button className="primary" disabled={!!hold} onClick={() => action('reserve', { plot }, 'Reserved for 5 minutes')}>
            Reserve free for 5 minutes
          </button>
        )}
      </div>
      {me && !scene.room && dist(lot) <= 60 && (
        <button
          disabled={me.stamps.includes(lot.place)}
          onClick={() =>
            action(
              'stamp',
              {
                plot,
                to: me.friends.find((k) => {
                  const f = peers.get(k);
                  return f && dist(f) < 45;
                }),
              },
              'Passport stamped',
            )
          }
        >
          Stamp {lot.place} · +10
        </button>
      )}
      {!!me?.fav.length && (
        <>
          <h3>Saved places</h3>
          <div className="es-row">
            {me.fav.map((id) => (
              <button key={id} onClick={() => choose(id)}>
                ★ {address(plots[id - 1])}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
function EditHome({ h }: { h: House }) {
  const [photo, set] = useState<string>();
  return (
    <details>
      <summary>Design & privacy</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          if (await action('decorate', { ...d, plot: h.plot, layout: Number(d.layout), photo }, 'Home saved')) set(undefined);
        }}
      >
        <label>
          Nameboard
          <input name="title" required maxLength={32} defaultValue={h.title} />
        </label>
        <label>
          Architecture
          <select name="style" defaultValue={h.style}>
            {catalog.styles.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Front door
          <select name="access" defaultValue={h.access}>
            {['private', 'friends', 'invitation', 'public'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <small>Private admits only key holders. Guest passes work in invitation mode. All residents can enter a public home.</small>
        <div className="es-row">
          {(['wall', 'floor', 'fabric'] as const).map((k) => (
            <label key={k}>
              {k}
              <input type="color" name={k} defaultValue={h[k]} />
            </label>
          ))}
        </div>
        <label>
          Furniture layout
          <select name="layout" defaultValue={h.layout}>
            <option value="0">Courtyard</option>
            <option value="1">West desk</option>
            <option value="2">Open lounge</option>
          </select>
        </label>
        <label>
          Framed artwork · visible to visitors
          <PhotoInput onChange={set} />
        </label>
        {photo && <img src={photo} alt="New framed art" />}
        <button type="button" onClick={() => set('')}>
          Remove artwork
        </button>
        <button className="primary">Save home</button>
      </form>
    </details>
  );
}
function Household({ h }: { h: House }) {
  const s = useTown(),
    p = s.me!,
    plot = h.plot;
  const [to, set] = useState(p.friends[0] || ''),
    rent = useRef<HTMLInputElement>(null);
  const owner = h.owner === p.id;
  return (
    <>
      <b>
        {h.title} · {address(plots[plot - 1])}
      </b>
      {h.key&&<Utilities h={h}/>}
      <span>
        {h.style} · {h.access} · {nameOf(h.owner)}
      </span>
      <div className="es-row">
        <button onClick={() => outside(plot)}>Go to gate</button>
        {h.entry && (
          <button className="primary" onClick={() => visit(plot)}>
            Enter
          </button>
        )}
        {!h.key && <button onClick={() => action('ring', { plot }, 'Doorbell sent')}>Ring</button>}
        <button onClick={() => phone('Map', plot)}>Map</button>
      </div>
      {h.invited && (
        <>
          <p>Invitation to live together · {h.invited.rent ? 'One-time room rent ⚡ ' + h.invited.rent : 'Free key'}</p>
          <div className="es-row">
            <button onClick={() => action('acceptHome', { plot }, 'House key added')}>Accept & move in</button>
            <button onClick={() => action('declineHome', { plot })}>Decline</button>
          </div>
        </>
      )}
      {h.key && (
        <>
          <button
            disabled={p.start === 'home:' + plot}
            onClick={() => action('start', { origin: 'home:' + plot }, 'You’ll wake up here next time')}
          >
            {p.start === 'home:' + plot ? '✓ Wake up here next time' : 'Set as starting home'}
          </button>
          <div className="es-row">
            {(['light', 'fan', 'door'] as const).map((k) => (
              <button key={k} aria-pressed={h[k]} onClick={() => action('switch', { plot, which: k })}>
                {k} {k === 'door' ? (h[k] ? 'open' : 'closed') : h[k] ? 'on' : 'off'}
              </button>
            ))}
          </div>
          <RoomStudio h={h}/>
          <b>House garden</b>
          {h.garden && !h.garden.watered && h.garden.ready>Date.now() &&
            <button onClick={()=>action('waterGarden',{plot},'Watered together')}>Water {h.garden.crop} · grow 30s faster</button>}
          {h.garden ? (
            <button disabled={h.garden.ready > Date.now()} onClick={() => action('harvest', { plot }, 'Harvest added to inventory')}>
              {h.garden.ready > Date.now() ? 'Growing · ' + Math.ceil((h.garden.ready - Date.now()) / 1000) + ' s' : 'Harvest'} {h.garden.crop}
            </button>
          ) : (
            <div className="es-row">
              {catalog.crops.map((crop) => (
                <button key={crop} onClick={() => action('plant', { plot, crop })}>
                  Plant {crop}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {owner ? (
        <>
          <EditHome h={h} />
          {h.level < 4 && (
            <button onClick={() => action('upgrade', { plot })}>
              Add {['', 'awning', 'garden tree', 'porch lamp'][h.level]} · ⚡ {h.level * 40}
            </button>
          )}
          <details>
            <summary>Roommates & guest passes · {(h.members?.length || 0) + 1}/8</summary>
            <p>Everyone must share a gender or all be 18+. Details are self-reported. Invite trusted friends only.</p>
            {p.friends.length ? (
              <>
                <select aria-label="Friend" value={to} onChange={(e) => set(e.target.value)}>
                  {p.friends.map((k) => (
                    <option key={k} value={k}>
                      {nameOf(k)}
                    </option>
                  ))}
                </select>
                <label>
                  Optional one-time rent in Spark Coins
                  <input type="number" min={0} max={500} ref={rent} defaultValue={0} />
                </label>
                <div className="es-row">
                  <button onClick={() => action('invite', { to, plot, rent: Number(rent.current?.value) }, 'Roommate invitation sent')}>
                    Offer key
                  </button>
                  <button onClick={() => action('invite', { to, plot, guest: true }, 'Guest pass sent · invitation mode enabled')}>
                    Guest pass
                  </button>
                </div>
              </>
            ) : (
              <button onClick={() => phone('Friends')}>Make friends first</button>
            )}
            {[...new Set([...(h.members || []), ...(h.guests || []), ...(h.invites?.map((v) => v.id) || [])])].map((k) => (
              <div className="es-row" key={k}>
                {nameOf(k)} · {h.members?.includes(k) ? 'Resident' : h.guests?.includes(k) ? 'Guest' : 'Invited'}
                <button onClick={() => action('revoke', { plot, to: k })}>Revoke</button>
              </div>
            ))}
          </details>
          <details>
            <summary>Visitor history</summary>
            {h.history?.map((v, i) => (
              <p key={i}>
                {nameOf(v.id)} · {new Date(v.at).toLocaleString()}
              </p>
            ))}
          </details>
        </>
      ) : (
        h.key && <button onClick={() => action('revoke', { plot, to: p.id })}>Return key</button>
      )}
    </>
  );
}
export function Homes({ plot }: { plot: number }) {
  const s = useTown();
  const houses = s.homes.filter((h) => h.key || h.invited || h.plot === plot || h.entry);
  return (
    <>
      <button className="primary" onClick={() => phone('Map', plot)}>
        Browse addresses
      </button>
      {houses.length === 0 && <p>Choose a locality and preview a free starter home.</p>}
      {houses
        .sort((a, b) => Number(b.plot === plot) - Number(a.plot === plot) || Number(b.key) - Number(a.key))
        .map((h) => (
          <div className="es-box" key={h.plot}>
            <Household h={h} />
          </div>
        ))}
      <h3>Mailbox</h3>
      {s.messages
        .filter((m) => m.to === town().id)
        .slice(0, 25)
        .map((m) => (
          <div className="es-box" key={m.id}>
            {nameOf(m.from)} · {m.body}
          </div>
        ))}
    </>
  );
}
