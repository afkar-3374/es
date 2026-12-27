import { useState } from 'react';
import { visitorRelease, action, catalog, phone, scene, useTown } from './client';
import { districts, destinations, go } from './zityLayout';
import { book, fleet, nearest, serves, nextBus, type TransitMode } from './transit';

import { IslandMap } from './ZityMap';
export function Directory({ initial }: { initial?: string }) {
  const s = useTown();
  const [mode, set] = useState<'visit' | TransitMode>(initial && Object.hasOwn(fleet, initial) ? initial as TransitMode : 'visit');
  const stop = nearest();
  const away = scene.room;
  return (
    <>
      <div className="es-card" style={{ background: 'linear-gradient(125deg,#17675f,#19355c)' }}>
        <small>ELECTROSPARKZZ　/　ISLAND GUIDE</small>
        <h2>Sparkzz Zity</h2>
        {mode==="Zity Metro"&&<p>Kochi line · കൊച്ചി മെട്രോ<br/>Ride the elevated express between Zity Central and Market Row. Other trains follow the road network.</p>}
        {mode==='Coastal Express'&&<p><strong>Kerala coast · തീരദേശ ബസ്</strong><br/>
          {stop.name} · <span lang="ml">അടുത്ത സ്റ്റോപ്പ് തിരഞ്ഞെടുക്കൂ. യാത്രയ്ക്ക് ടിക്കറ്റ് എടുക്കണം.</span><br/>
          Choose your stop and get a ticket for the trip.</p>}
        {s.me
          ? s.me.coins.toLocaleString('en-IN') + ' coins available'
          : visitorRelease ? 'Visitor pass · All 18 districts are free to explore.' : 'New residents get 5,000 coins, a cycle and a free home.'}
      </div>
      {!visitorRelease && <div className="es-row">
        <button aria-pressed={mode === 'visit'} onClick={() => set('visit')}>
          Visit free
        </button>
        <button aria-pressed={mode === 'SparkGo'} onClick={() => set('SparkGo')}>
          🚕 SparkGo · 20
        </button>
        {(['Coastal Express','Zity Metro','Island Ferry','Zity Flight','Rental car'] as TransitMode[]).map((service) => <button key={service} aria-pressed={mode === service} onClick={() => set(service)}>{service === 'Coastal Express' ? '🚌' : service === 'Zity Metro' ? '🚇' : service === 'Island Ferry' ? '⛴️' : service === 'Zity Flight' ? '✈️' : '🚘'} {service} · {catalog.tickets[service]}</button>)}
      </div>}
      {mode === 'visit' ? (
        <p>{visitorRelease ? 'Choose a destination to travel instantly.' : '18 districts and 4 extra islands. Visit free or choose a mainland ride.'}</p>
      ) : (
        <p>
          {mode==='Coastal Express' && <strong>Every 15 seconds · Next bus in {Math.ceil((nextBus()-Date.now())/1000)} s. </strong>}
          {mode==='Island Ferry' && <strong>Ocean Harbour ↔ Secret Island · Pier transfers included. </strong>}
          {mode==='Rental car' && <strong>One-way rental with autopilot. </strong>}
          {mode==='Zity Flight' && <strong>Helicopter transfer. </strong>}
          {away
            ? 'Choose a connected mainland stop before booking.'
            : !s.me
              ? 'Sign in as a resident to buy tickets.'
              : 'Departing from ' +
                stop.name +
                '. Tap an available destination to pay ' +
                catalog.tickets[mode] +
                ' coins and board.'}
        </p>
      )}
      {mode === 'visit' && <button onClick={()=>phone('Passport')}>Open district passport</button>}
      {mode === 'visit' && (
        <details>
          <summary>Island map · 4 × 4 km</summary>
          <p>Gold marks controlled highways. Join at the dark circles. Follow the blue service roads to pass under a flyover or reach the next entrance.</p>
          <IslandMap choose={go} />
        </details>
      )}
      <div className="es-grid">
        {(mode==='visit'?[...destinations.slice(18),...districts]:districts).map((d) => (
          <button
            key={d.id}
            disabled={mode !== 'visit' && !!(away || !s.me || !serves(stop.id,d.id,mode))}
            onClick={() => (mode === 'visit' ? go(d.id) : book(d.id, mode))}
          >
            <span>{d.icon}</span>
            {d.name}
          </button>
        ))}
      </div>
      {visitorRelease ? <button onClick={()=>phone('Play')}>Play arcade games</button> : <>
      <h3>Open all hours</h3>
      <button onClick={()=>phone('Services')}>🏬 All 17 services</button>
      <div className="es-row">
        {[
          ['Market', '🛍️ Spark Mart'],
          ['Map', '🏡 Claim a home'],
          ['Bank', '🪙 Bank'],
          ['Garage', '🛵 Motors'],
          ['Taxi', '🚖 Player taxis'],
          ['Jobs', '💼 Work'],
        ].map(([app, label]) => (
          <button key={app} onClick={() => phone(app)}>
            {label}
          </button>
        ))}
      </div></>}
      {s.me && (
        <>
          <h3>Quick purchases</h3>
          <div className="es-row">
            {(['Chaya', 'Juice', 'Cap', 'Lantern'] as const).map((item) => (
              <button key={item} onClick={() => action('buy', { item }, item + ' added to your stock')}>
                {item} · {catalog.products[item]}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
