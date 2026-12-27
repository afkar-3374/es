import { useEffect, useState } from 'react';
import { action, alertTown, phone, refresh, scene, townTime, useTown, nameOf, type Resident } from './client';
import { go } from './zityLayout';
import { world } from '../world/state';
import { net } from '../net/net';
import { travel, travelAllowed, visit } from './travel';
import { expedition } from '../world/Expedition';
import { ride } from '../world/ride';
import { music } from '../audio/music';
import { habitats } from './wildlifeData';
import { venues } from './venues';
import './zityLife.css';

function PetClub({ p }: { p: Resident }) {
  const [name, set] = useState('Mango');
  const pets = p.pets || [];
  return (
    <>
      <section className="es-box">
        <b>Adoption centre · 30 coins</b>
        <label>
          Name for the next arrival
          <input value={name} onChange={(e) => set(e.target.value)} maxLength={16} />
        </label>
        <div className="es-row">
          {['cat', 'goat', 'hen', 'parrot'].map((kind) => (
            <button
              key={kind}
              disabled={!name.trim() || pets.length >= 6}
              onClick={() => action('petCare', { mode: 'adopt', kind, name }, 'Your companion will follow you outside')}
            >
              Adopt {kind}
            </button>
          ))}
        </div>
      </section>
      <small>
        Pets follow you outdoors on foot. Two healthy adopted adults of the same kind can have one baby each day. A
        checkup lasts 24 hours. Limit of six pets.
      </small>
      {pets.map((v, index) => {
        const care = (mode: string) => action('petCare', { mode, index, name }, 'Pet care updated');
        const due = townTime() - v.health >= 86400000;
        return (
          <section className="es-box" key={index}>
            <strong>
              {v.name} · {v.kind}
            </strong>
            <small>
              {due ? 'Checkup due' : 'Healthy'} · {townTime() - v.born < 3600000 ? 'Baby' : 'Adult'}
            </small>
            <div className="es-row">
              <button onClick={() => care(p.companion === index ? 'rest' : 'follow')}>
                {p.companion === index ? 'Rest at home' : 'Follow me'}
              </button>
              <button disabled={townTime() - v.health < 60000} onClick={() => care('checkup')}>
                Vet · 5
              </button>
              {!v.parents && (
                <button disabled={due || (v.next || 0) > townTime() || !name.trim()} onClick={() => care('breed')}>
                  Raise baby · 15
                </button>
              )}
            </div>
          </section>
        );
      })}
      <button onClick={() => go('valley')}>Visit Green Valley</button>
    </>
  );
}
function Family({ p }: { p: Resident }) {
  const bond = (kind: string, to: string, mode: string) => action('bond', { kind, to, mode }, 'Family updated');
  return (
    <>
      <small>
        Both friends must agree. Marriage requires two adult accounts. Relationships grant no house keys or wallet
        access.
      </small>
      {p.invitesLife?.map((i) => (
        <section key={i.kind + i.from} className="es-box">
          {nameOf(i.from)} · {i.kind} invitation
          <button onClick={() => bond(i.kind, i.from, 'accept')}>Accept {i.kind}</button>
          <button onClick={() => bond(i.kind, i.from, 'leave')}>Decline</button>
        </section>
      ))}
      {p.friends.map((id) => (
        <section key={id} className="es-box">
          <b>{nameOf(id)}</b>
          {p.spouse === id ? (
            <button onClick={() => bond('spouse', id, 'leave')}>End marriage</button>
          ) : p.family?.includes(id) ? (
            <button onClick={() => bond('family', id, 'leave')}>Leave family</button>
          ) : (
            <>
              <button onClick={() => bond('family', id, 'invite')}>Invite to family</button>
              {!p.spouse && <button onClick={() => bond('spouse', id, 'invite')}>Propose marriage</button>}
            </>
          )}
        </section>
      ))}
      {['Friends', 'Clubs', 'Messages', 'Feed'].map((app) => (
        <button key={app} onClick={() => phone(app)}>
          {app}
        </button>
      ))}
    </>
  );
}
function Trading({ p }: { p: Resident }) {
  const quotes = p.quotes || {};
  const cash = p.paper?.cash ?? 1000;
  const value = Object.entries(quotes).reduce((s, [ticker, price]) => s + price * (p.paper?.shares[ticker] || 0), cash);
  return (
    <>
      <section className="es-box">
        <b>Practice exchange</b>
        <small>Fictional shares · one minute quotes · no coin conversion</small>
        <strong>
          {value} total · {cash} demo credits available
        </strong>
        <button onClick={() => refresh().catch(() => alertTown('Refresh failed'))}>Refresh prices</button>
      </section>
      {Object.entries(quotes).map(([ticker, price]) => {
        const shares = p.paper?.shares[ticker] || 0;
        return (
          <section className="es-box" key={ticker}>
            <strong>
              {ticker} · {price}
            </strong>
            <small>{shares} shares held</small>
            <div className="es-row">
              {['buy', 'sell'].map((side) => (
                <button
                  key={side}
                  disabled={side === 'sell' ? !shares : cash < price}
                  onClick={() => action('paperTrade', { ticker, price, side }, 'Trade complete')}
                >
                  {side === 'buy' ? 'Buy' : 'Sell'} one
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <button onClick={() => phone('Jobs')}>Browse paid shifts</button>
      <button onClick={() => phone('Market')}>Run a business</button>
    </>
  );
}
function Home({ p }: { p: Resident }) {
  const h = useTown().homes.find((a) => a.owner === p.id);
  const booked = (p.stay || 0) > townTime();
  return (
    <>
      <section className="es-box">
        <b>Spark Stay · Misty Hills</b>
        {booked ? (
          <>
            <small>{Math.ceil((p.stay! - townTime()) / 60000)} minutes left</small>
            <button onClick={() => travel(venues.lodge.x, venues.lodge.z + 2)}>Visit suite</button>
            <button onClick={() => action('stay', { checkout: true }, 'Checked out')}>Check out early</button>
          </>
        ) : (
          <button onClick={() => action('stay', {}, 'Suite booked')}>Book one hour · 18 coins</button>
        )}
      </section>
      <button onClick={() => phone('Map')}>Find a plot and build</button>
      {h && (
        <section className="es-box">
          <strong>{h.title} · outdoor and indoor upgrades</strong>
          {Object.entries({ pool: 'Plunge pool', roof: 'Roof garden', tv: 'Cinema TV', kitchen: 'Juice maker' }).map(
            ([feature, title]) => {
              const installed = h.extras?.includes(feature);
              return (
                <button
                  key={feature}
                  disabled={installed}
                  onClick={() => action('renovate', { plot: h.plot, feature }, 'Installed')}
                >
                  {title} · {installed ? 'Installed' : '40 coins'}
                </button>
              );
            },
          )}
          <button onClick={() => visit(h.plot)}>Enter home</button>
          <button onClick={() => phone('Homes', h.plot)}>Home, crops and roommates</button>
        </section>
      )}
      <button onClick={() => phone('Garage')}>Personal garage</button>
    </>
  );
}
export function ZityLife({ start }: { start?: string }) {
  const [tab, pick] = useState(start || 'Explore');
  const { me: p } = useTown();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="zity-life">
      <div className="life-title">
        <small>SPARKZZ ZITY　/　{p ? p.coins + ' COINS' : 'VISITOR'}</small>
        <h2>Zity Life</h2>
      </div>
      <div className="life-tabs">
        {['Explore', 'Pets', 'Family', 'Home', 'Trade', 'Fleet', 'Stage'].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => pick(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Explore' ? (
        <>
          <section className="es-box">
            <strong>Field trips</strong>
            <button onClick={() => travel(venues.zoo.x, venues.zoo.z + 7)}>Visit Valley Zoo</button>
            <button onClick={() => phone('Safari')}>Start a wildlife safari</button>
            <button onClick={() => travel(habitats[3].x, habitats[3].z, 0, undefined, Math.PI / 2)}>
              Dolphin point · swim west to dive
            </button>
            <button
              disabled={!world.swimming}
              onClick={() => {
                world.diving = !world.diving;
                phone('');
              }}
            >
              {world.diving ? 'Surface' : 'Dive while swimming'}
            </button>
            {['Aquarium', 'Water slides', 'Lazy river', 'Sky spinner'].map((title) => (
              <button key={title} onClick={() => phone('Tickets', undefined, title)}>
                {title} · Wonder Bay
              </button>
            ))}
            <button onClick={() => phone('Play', undefined, 'Camping')}>Camping</button>
            <button onClick={() => phone('Play', undefined, 'Climbing')}>Climbing</button>
            <button onClick={() => go('hills')}>Trek in Misty Hills</button>
            <button onClick={() => phone('Daily trail')}>Daily trail</button>
          </section>
          <section className="es-box">
            <b>Sports City</b>
            {['Cricket', 'Football', 'Time trial'].map((g) => (
              <button key={g} onClick={() => phone('Play', undefined, g)}>
                {g}
              </button>
            ))}
            <button onClick={() => phone('Events')}>Multiplayer tournaments</button>
            <button onClick={() => phone('Camera')}>Selfies and clips</button>
          </section>
        </>
      ) : tab === 'Fleet' ? (
        <>
          <small>
            Use an open area for aircraft and deep water for boats. Residents can purchase in Garage. Visitors can try
            vehicles free.
          </small>
          {Object.entries(expedition).map(([k, v]) => (
            <button
              key={k}
              onClick={() => {
                if (!travelAllowed()) return;
                phone('');
                ride.call(k as keyof typeof expedition);
              }}
            >
              {v.emoji} {v.name}
            </button>
          ))}
          <button onClick={() => phone('Explore', undefined, 'Zity Metro')}>Zity Metro · rail network</button>
          <button onClick={() => go('airport')}>Airport and fuel station</button>
        </>
      ) : tab === 'Stage' ? (
        <>
          <button onClick={() => travel(venues.stage.x, venues.stage.z + 7)}>Visit Neon stage</button>
          <button
            onClick={() => {
              if (music.playing) music.stop();
              else music.start();
              tick((n) => n + 1);
            }}
          >
            {music.playing ? 'Stop music' : 'Play town music'}
          </button>
          <button
            onClick={() => {
              scene.gesture = 'Dance';
              scene.until = performance.now() + 10000;
              net.pulse();
              phone('');
            }}
          >
            Dance together
          </button>
          <button onClick={() => phone('Events')}>Host Onam, open mic or music festival</button>
          <button onClick={() => phone('Play', undefined, 'Cinema')}>Cinema</button>
        </>
      ) : !p ? (
        <p>Sign in as a resident to save your {tab.toLowerCase()} activities.</p>
      ) : tab === 'Pets' ? (
        <PetClub p={p} />
      ) : tab === 'Family' ? (
        <Family p={p} />
      ) : tab === 'Trade' ? (
        <Trading p={p} />
      ) : (
        <Home p={p} />
      )}
    </div>
  );
}

export function Safari() {
  const [step, next] = useState(0);
  const [found, mark] = useState<string[]>(() => {
    try {
      const a = JSON.parse(sessionStorage.getItem('zity-safari') || '[]');
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  });
  const stops = ['farm', 'wood', 'sea'].map((id) => habitats.find((h) => h.id === id)!);
  const h = stops[step];
  return (
    <div className="zity-life">
      <h2>Safari notebook</h2>
      {stops.map((s, i) => (
        <button key={s.id} aria-pressed={step === i} onClick={() => next(i)}>
          {found.includes(s.id) ? '✓ ' : ''}
          {s.title}
        </button>
      ))}
      <button onClick={() => travel(h.x, h.z, 0, undefined, h.yaw)}>Visit {h.title}</button>
      <button
        disabled={scene.room !== 0 || Math.hypot(world.player.x - h.x, world.player.z - h.z) > 34}
        onClick={() => {
          if (!found.includes(h.id)) {
            const ids = [...found, h.id];
            mark(ids);
            try {
              sessionStorage.setItem('zity-safari', JSON.stringify(ids));
            } catch {}
          }
          phone('Wildlife');
        }}
      >
        Stamp stop and watch wildlife
      </button>
      <small>{found.length} of 3 · Visit a stop and reopen Safari to stamp it.</small>
    </div>
  );
}
