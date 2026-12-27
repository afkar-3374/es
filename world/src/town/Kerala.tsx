import { useState } from 'react';
import { action, catalog, phone, useTown } from './client';
import { travel } from './travel';
import { go } from './zityLayout';
import { counter, heroSpot, dogSpot, near, pet, rescue } from './keralaState';
import { world } from '../world/state';
import { chooseWeather, weatherCity } from '../env/kasaragod';
import './kerala.css';

export function Kerala({ target }: { target?: string }) {
  const me = useTown().me;
  const [stage, set] = useState('menu'),
    [city, change] = useState(weatherCity());
  const [thanks, thank] = useState(false);
  const price = catalog.products.Chaya;
  const visiting = near(counter, 9);
  async function pay() {
    if (!visiting || stage !== 'confirm') return;
    set('pending');
    set((await action('buy', { item: 'Chaya' })) ? 'paid' : 'menu');
  }
  return (
    <div className="kl-guide">
      <div className="kl-cover">
        <small>SPARKZZ ZITY　 /　 കേരളം</small>
        <h2>Along the coast</h2>
        <p>{world.rain ? 'Rain on the boulevard · watch for standing water' : 'From the tea counter to the crater'}</p>
      </div>
      {target === 'hero' || near(heroSpot) ? (
        <section className="es-box">
          <b>Veyil · The solar guardian</b>
          {thanks ? (
            <p>നന്ദി! Thanks for checking on Kuttu. Let’s take a photo.</p>
          ) : (
            <p>
              {!rescue.started
                ? 'I lost sight of a little brown dog. Can you check Market Row?'
                : rescue.found
                  ? 'Kuttu is safe at the tea stall. Thanks for looking out for him!'
                  : 'Look for the red collar by the chaya stall. Give him a pat.'}
            </p>
          )}
          {thanks ? (
            <button onClick={() => phone('Camera')}>Take a hero postcard</button>
          ) : (
            <button
              onClick={() => {
                if (rescue.found) {
                  thank(true);
                  rescue.started = rescue.found = false;
                  return;
                }
                rescue.started = true;
                travel(counter.x, -9);
              }}
            >
              {rescue.found ? 'Finish rescue' : 'Find Kuttu'}
            </button>
          )}
        </section>
      ) : null}
      <section className="es-box">
        <small>MARKET ROW　 /　 ചായക്കട</small>
        <h3>Thanal Chaya</h3>
        {!visiting ? (
          <button className="primary" onClick={() => travel(counter.x, -9)}>
            Visit tea stall
          </button>
        ) : !me ? (
          <p>Sign in as a resident to spend Spark Coins.</p>
        ) : stage === 'paid' ? (
          <div role="status">
            ✓ Paid {price} coins · Chaya added to Market stock.
            <button onClick={() => phone('Market')}>Open Market</button>
          </div>
        ) : stage === 'menu' ? (
          <button className="primary" onClick={() => set('confirm')}>
            Scan stall code · Chaya ⚡ {price}
          </button>
        ) : (
          <div className="kl-slip">
            <b>Thanal Chaya ✓</b>
            <small>thanal@zity · Simulated UPI</small>
            <p>
              One chaya · {price} of {me.coins} Spark Coins
            </p>
            <small>Game currency only. No bank account or PIN.</small>
            <button className="primary" disabled={stage === 'pending' || me.coins < price} onClick={pay}>
              Pay {price} coins
            </button>
            <button disabled={stage === 'pending'} onClick={() => set('menu')}>
              Cancel
            </button>
          </div>
        )}
        {near(dogSpot) && <button onClick={pet}>Pet Kuttu</button>}
        <button onClick={() => travel(-1630, -148)}>Visit beach café</button>
        <button onClick={() => phone('Delivery')}>Order a rider delivery</button>
      </section>
      <section className="es-box">
        <b>Local adventures</b>
        <button onClick={()=>phone("Wildlife")}>Wildlife guide</button>
        <button onClick={() => travel(heroSpot.x, heroSpot.z + 4)}>
          {rescue.found ? 'Report back to Veyil' : 'Meet Veyil'}
        </button>
        <button onClick={() => phone('Explore', undefined, 'Zity Metro')}>Kochi line · Metro</button>
        <button onClick={() => travel(-320, 7)}>Monsoon crossing · Market road</button>
        <button onClick={() => go('peak')}>Ember Peak · Drive to the rim</button>
        <button onClick={() => go('fair')}>Lantern carnival</button>
        <button onClick={() => go('airport')}>Airport terminal</button>
        <button onClick={() => phone('ID')}>Kasavu &amp; grooming</button>
      </section>
      <section className="es-box">
        <label>
          Weather source
          <select
            value={city}
            onChange={(e) => {
              const value = e.target.value === 'Kochi' ? 'Kochi' : 'Kasaragod';
              chooseWeather(value);
              change(value);
            }}
          >
            <option>Kasaragod</option>
            <option>Kochi</option>
          </select>
        </label>
        <small>Open-Meteo · Refreshes every 10 minutes. Seasonal weather when offline.</small>
      </section>
    </div>
  );
}
