import {Daily} from './Life';
import { useState } from 'react';
import { peers } from '../net/net';
import { world } from '../world/state';
import { action, catalog, phone, scene, townTime, useTown } from './client';
import { dist } from './travel';
import { districts, go } from './zityLayout';
import './extras.css';

const guestKey = 'zity-visitor-stamps';
export function Passport() {
  const { me } = useTown();
  const [guest, setGuest] = useState<string[]>(() => {
    try {
      const names = JSON.parse(localStorage.getItem(guestKey) || '[]');
      return Array.isArray(names) ? names : [];
    } catch {
      return [];
    }
  });
  const stamps = me?.stamps || guest;
  const count = districts.filter((d) => stamps.includes(d.name)).length;
  const here = scene.room ? undefined : districts.find((d) => dist(d) <= 60);
  const friend = me?.friends.find((id) => {
    const q = peers.get(id);
    return q && Math.hypot(dist(q), q.y - world.player.y) < 45;
  });
  const [busy, setBusy] = useState(false);
  async function stamp() {
    if (!here || busy || stamps.includes(here.name)) return;
    if (me) {
      setBusy(true);
      await action('stamp', { site: here.id, to: friend }, 'Passport stamped · ' + here.name);
      setBusy(false);
    } else {
      const next = [...guest, here.name];
      setGuest(next);
      try {
        localStorage.setItem(guestKey, JSON.stringify(next));
      } catch {
        /* session only */
      }
    }
  }
  return (
    <>
      <Daily/>
      <div className="es-card passport-cover">
        <small>SPARKZZ ZITY · ISLAND PASSPORT</small>
        <h2>
          {count} / {districts.length} districts
        </h2>
        <progress aria-label="District progress" value={count} max={districts.length} />
        <small>
          {me
            ? 'Earn 10 coins for each new district.'
            : 'Visitor stamps stay in this browser. Sign in for coin rewards.'}
        </small>
      </div>
      {here && !stamps.includes(here.name) ? (
        <button className="primary" disabled={busy} onClick={stamp}>
          Stamp {here.name}
          {me ? ' · +10' : ''}
        </button>
      ) : (
        <strong>{here ? '✓ ' + here.name + ' stamped' : 'Visit a district centre to stamp your passport.'}</strong>
      )}
      <small className="app-guidance">
        Tap a district to travel free, then reopen Passport within 60 m of the centre.
      </small>
      <div className="es-grid passport-stamps">
        {districts.map((d) => (
          <button
            key={d.id}
            aria-label={'Visit ' + d.name}
            data-stamped={stamps.includes(d.name)}
            onClick={() => go(d.id)}
          >
            <span>{d.icon}</span>
            {d.name}
            <small>{stamps.includes(d.name) ? '✓ Stamped' : 'Visit'}</small>
          </button>
        ))}
      </div>
    </>
  );
}

export function Orders() {
  const s = useTown(),
    p = s.me!;
  const now = townTime();
  return (
    <>
      {s.pendingCollection && (
        <button onClick={() => action('collect', {}, 'Added to stock')}>Collect prepaid items</button>
      )}
      {s.deliveries
        .filter((d, i) => !d.done || i < 30)
        .map((d) => {
          const own = d.by === p.id,
            wait = own ? Math.max(0, Math.ceil((d.at + 15000 - now) / 1000)) : 0;
          return (
            <div className="es-box" key={d.id}>
              <b>
                {d.item} · {d.done ? 'Delivered' : own ? 'On the way' : 'Dispatch pending'}
              </b>
              <small>
                {d.seller === 'town'
                  ? 'Town kitchen'
                  : s.people.find((o) => o.id === d.seller)?.shop || 'Resident shop'}
                {d.price ? ' · ' + d.price + ' coins' : ''}
              </small>
              {!d.done ? (
                <button
                  className="primary"
                  disabled={wait > 0}
                  onClick={() => action('deliver', { id: d.id }, own ? 'Added to Market stock' : 'Delivered')}
                >
                  {own ? (wait ? 'Collect in ' + wait + ' s' : 'Collect ' + d.item) : 'Dispatch order'}
                </button>
              ) : d.rating ? (
                <small>{d.rating} / 5</small>
              ) : (
                own &&
                d.seller !== 'town' && (
                  <div className="es-row">
                    Rate service
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button key={rating} onClick={() => action('rate', { id: d.id, rating })}>
                        {rating} ★
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          );
        })}
    </>
  );
}
export function Delivery() {
  const s = useTown(),
    p = s.me!;
  const [busy, set] = useState(false);
  const pending = s.deliveries.some((d) => d.by === p.id && !d.done) || s.pendingCollection;
  const offers = s.listings.filter(
    (l) =>
      l.by !== p.id && catalog.food.includes(l.item) && s.businesses.some((b) => b.by === l.by && b.until > townTime()),
  );
  async function order(item: string, id?: string) {
    if (busy || pending) return;
    set(true);
    if (await action(id ? 'order' : 'food', id ? { id, delivery: true } : { item }, 'Order placed'))
      document.querySelector('.z-phone main')?.scrollTo(0, 0);
    set(false);
  }
  return (
    <>
      <div className="es-card delivery-cover">
        <small>SPARKZZ ZITY · DELIVERY</small>
        <h2>Town kitchen</h2>
        Open all day · Collect in 15 seconds
      </div>
      <small className="app-guidance">Collect one order at a time. Delivered items go to your Market stock.</small>
      {pending && <Orders />}
      {!pending && (
        <>
          {offers.length > 0 && (
            <>
              <h3>Resident kitchens</h3>
              {offers.map((l) => (
                <button key={l.id} disabled={busy || p.coins < l.price} onClick={() => order(l.item, l.id)}>
                  {s.people.find((o) => o.id === l.by)?.shop} · {l.item} · {l.price}
                </button>
              ))}
            </>
          )}
          <div className="es-grid delivery-menu">
            {catalog.food.map((name, i) => {
              const item = name as keyof typeof catalog.products,
                price = catalog.products[item];
              return (
                <button
                  key={name}
                  disabled={busy || price > p.coins}
                  onClick={() => order(item)}
                  aria-label={'Order ' + name + ' for ' + price}
                >
                  <span>{['🥪', '☕', '🧃', '🍿', '🥭', '🥥'][i]}</span>
                  {item}
                  <small>⚡ {price}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
      <button onClick={() => phone('Market')}>Open Market stock</button>
      {!pending && s.deliveries.length > 0 && (
        <>
          <h3>Orders</h3>
          <Orders />
        </>
      )}
    </>
  );
}
