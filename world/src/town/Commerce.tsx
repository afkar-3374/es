import { useState } from 'react';
import { catalog, action, phone, nameOf, useTown, scene } from './client';
import { here, travel, dist } from './travel';
import { ride } from '../world/ride';
import { SPECS, type VehicleKind } from '../world/vehicleModels';
import { world } from '../world/state';
import { Links } from './Social';
import { useNet } from '../net/net';
export function Garage({target}: {target?:string}) {
  const p = useTown().me!;
  const [kind, pick] = useState((target && Object.hasOwn(SPECS,target) ? target : p.parked) as VehicleKind);
  const car = p.garage[kind],
    price = catalog.vehicles[kind];
  return (
    <>
      <div className="es-card">
        <small>PERSONAL GARAGE</small>
        <h2>
          {SPECS[kind].emoji} {SPECS[kind].name}
        </h2>
        {car?.plate || '⚡ ' + price} · ⚡ {p.coins} available
        {car && <div>Fuel {car.fuel ?? 100}% · Condition {car.condition ?? 100}%</div>}
      </div>
      <div className="es-row">
        {(Object.keys(catalog.vehicles) as VehicleKind[]).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => pick(k)}>
            {SPECS[k].emoji} {k}
            {p.garage[k] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <form
        key={kind}
        onSubmit={async (e) => {
          e.preventDefault();
          const settings = Object.fromEntries(new FormData(e.currentTarget));
          await action('garage', { ...settings, kind }, 'Saved · call the vehicle to use your changes');
        }}
      >
        <label>
          Personal plate
          <input defaultValue={car?.plate || 'KL 14 ' + p.id.slice(-4)} name="plate" maxLength={12} required />
        </label>
        <label>
          Paint
          <input type="color" defaultValue={car?.paint || '#1f9491'} name="paint" />
        </label>
        <button disabled={!car && price > p.coins}>{car ? 'Save & park at home' : 'Buy for ⚡ ' + price}</button>
      </form>
      {car && (
        <>
          <div className="es-row">
            <button onClick={() => action('garage', { kind, service: 'fuel' }, 'Fuel tank filled · ⚡ 15')}>Refuel · ⚡ 15</button>
            <button onClick={() => action('garage', { kind, service: 'repair' }, 'Vehicle repaired · ⚡ 20')}>Repair · ⚡ 20</button>
          </div>
          <button className="primary" onClick={() => { phone(''); ride.call(kind); }}>Bring my {kind}</button>
        </>
      )}
      <p>Parked at home · {p.parked}. {kind === 'boat' ? 'Call from the water’s edge.' : 'Call outside in a clear space.'}</p>
    </>
  );
}
export function Bank() {
  const p = useTown().me!;
  return (
    <>
      <div className="es-card">
        <small>SPARK COINS</small>
        <h2>⚡ {p.coins}</h2>Game currency only · no cash value
      </div>
      <h3>Activity</h3>
      {p.ledger.map((v, i) => (
        <div className="es-box" key={i}>
          <b>
            {v.amount > 0 ? '+' : ''}
            {v.amount} · {v.note}
          </b>
          <small>{new Date(v.at).toLocaleString()}</small>
        </div>
      ))}
    </>
  );
}
export function Market() {
  const s = useTown(),
    p = s.me!;
  const [shop, set] = useState(p.shop),
    [design,decor]=useState(p.stall?.design||'Bakery'),
    [item, pick] = useState('Mango'),
    [price, cost] = useState(8),
    [to, send] = useState(p.friends[0] || '');
  return (
    <>
      <div className="es-box">
        <strong>My stock · ⚡ {p.coins}</strong>
        <div className="es-row">
          {Object.entries(p.items).map(([k, n]) => (
            <button key={k} aria-pressed={item === k} onClick={() => pick(k)}>
              {k} ×{n}
            </button>
          ))}
        </div>
        <small>Grow crops at home, fish or craft goods to sell. Listings stay open while you’re away.</small>
        <label>
          My shop
          <input maxLength={40} value={shop} onChange={(e) => set(e.target.value)} placeholder="Shop name" />
        </label>
        <button onClick={() => action('shop', { title: shop }, 'Shop saved')}>Save storefront</button>
        <label>Market Row interior<select value={design} onChange={e=>decor(e.target.value)}>
          {['Bakery','Boutique','Gallery'].map(k=><option key={k}>{k}</option>)}
        </select></label>
        {p.stall && <div className="es-card">
          <small>BUSINESS ACCOUNTS · {p.stall.design}</small>
          <h2>{p.stall.sales-p.stall.costs} net</h2>
          Sales {p.stall.sales} · Rent, supplies and payroll {p.stall.costs}
          <small>Lease ends {new Date(p.stall.until).toLocaleDateString()}</small>
        </div>}
        {p.stall&&p.stall.until>Date.now()?<>
          <button onClick={()=>action('furnish',{design},'Interior updated')}>Refurnish stall</button>
          <select aria-label="Wholesale stock" value={item} onChange={e=>pick(e.target.value)}>{Object.keys(catalog.products).map(k=><option key={k}>{k}</option>)}</select>
          <button onClick={()=>action('supply',{item})}>Source 3 × {item} · {3*catalog.products[item as keyof typeof catalog.products]}</button>
          <button onClick={()=>action('job',{role:'Shopkeeper',title:p.shop+' · counter shift',shift:true,price:12,...here()},'Shift listed · manage in Jobs')}>Hire for a shift · 12</button>
          <button onClick={()=>phone('Jobs')}>Staff and payroll</button>
        </>:<button disabled={!shop.trim()} onClick={()=>action('lease',{design,title:shop},'Stall rented')}>Rent for 7 days · 50</button>}
        {p.items[item] && (
          <>
            <label>
              List one {item} for Spark Coins
              <input type="number" min={1} value={price} max={10000} onChange={(e) => cost(+e.target.value)} />
            </label>
            <div className="es-row">
              <button className="primary" onClick={() => action('list', { item, price }, 'Listed · buyers can order while you are away')}>
                List for {price}
              </button>
              <button onClick={() => action('sell', { item })}>
                Sell now · {Math.max(1, Math.floor(catalog.products[item as keyof typeof catalog.products] * 0.7))}
              </button>
            </div>
            {!!p.friends.length && (
              <>
                <select value={to} aria-label="Gift recipient" onChange={(e) => send(e.target.value)}>
                  {p.friends.map((k) => (
                    <option value={k} key={k}>
                      {nameOf(k)}
                    </option>
                  ))}
                </select>
                <button onClick={() => action('gift', { item, to }, 'Gift sent')}>Gift {item}</button>
              </>
            )}
          </>
        )}
      </div>
      {s.deliveries.filter((d,i)=>!d.done||i<30).map(d=><div className="es-box" key={d.id}>
        <b>{d.item} · {d.done?'Delivered':'Dispatch pending'}</b>
        {!d.done?<button disabled={d.by===p.id&&Date.now()<d.at+15000} onClick={()=>action('deliver',{id:d.id})}>
          {d.by===p.id?'Collect after 15 seconds':'Dispatch order'}</button>:
          d.rating?<small>{d.rating} / 5</small>:d.by===p.id&&<div className="es-row">Rate service
            {[1,2,3,4,5].map(rating=><button key={rating} onClick={()=>action('rate',{id:d.id,rating})}>{rating} ★</button>)}</div>}
      </div>)}
      <h3>Resident shops</h3>
      {s.businesses.filter(b=>b.until>Date.now()).map(b=><button key={b.by} onClick={()=>travel(-730+b.slot%8*14,115+Math.floor(b.slot/8)*14)}>
        {b.title} · {b.design} · {b.count?(b.stars/b.count).toFixed(1)+' ★':'New'} · Visit
      </button>)}
      {!s.listings.length && <p>Open the first stall by listing an item.</p>}
      {s.listings.map((l) => (
        <div key={l.id} className="es-box">
          <strong>{s.people.find((o) => o.id === l.by)?.shop}</strong>
          <small>{nameOf(l.by)}</small>
          <button onClick={() => action('order', { id: l.id }, l.by === p.id ? 'Returned to stock' : 'Order collected')}>
            {l.by === p.id ? 'Withdraw' : 'Buy'} {l.item} · ⚡ {l.price}
          </button>
          {l.by!==p.id&&s.businesses.some(b=>b.by===l.by)&&<button onClick={()=>action('order',{id:l.id,delivery:true},'Order placed')}>Order delivery · {l.price}</button>}
        </div>
      ))}
      <h3>Kitchen & workshop</h3>
      <div className="es-row">
        {Object.entries(catalog.recipes).map(([item, raw]) => (
          <button key={item} disabled={!p.items[raw]} onClick={() => action('make', { item })}>
            {raw} → {item}
          </button>
        ))}
      </div>
      <h3>Spark Mart · open 24/7</h3>
      <div className="es-row">
        {Object.entries(catalog.products).map(([item, price]) => (
          <button key={item} onClick={() => action('buy', { item }, item + ' collected')}>
            {item} · {price}
          </button>
        ))}
      </div>
    </>
  );
}
export function Work({ taxi = false }: { taxi?: boolean }) {
  const s = useTown(),
    p = s.me,
    { roster } = useNet();
  const [role, set] = useState(taxi ? 'Taxi driver' : 'Courier');
  return (
    <>
      {!taxi&&p&&<div className="es-box">
        <strong>Town shifts · 12 coins</strong>
        {p.shift?<Shift shift={p.shift}/>:<>
          <small>Work solo. Follow the three steps in order. A new shift opens every 15 seconds.</small>
          <div className="es-grid">{Object.keys(catalog.shifts).map(role=>
            <button key={role} onClick={()=>action('shift',{role})}>{role}</button>)}</div>
        </>}
      </div>}
      {taxi && (
        <>
          <Links />
          <p>Post a pickup request. Your driver can bring a vehicle to your location, then offer a passenger seat in Friends.</p>
          {roster
            .filter((u) => dist(u) < 20 && s.people.some((o) => o.id === u.id))
            .map((u) => (
              <button key={u.id} disabled={!world.vehicle?.ridden} onClick={() => action('ride', { to: u.id })}>
                Offer seat · {u.name}
              </button>
            ))}
          <button onClick={() => phone('Map')}>Travel independently</button>
        </>
      )}
      {p && !scene.room ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = Object.fromEntries(new FormData(form));
            if (await action('job', { ...d, role, price: Number(d.price), ...here() }, 'Posted to the jobs board')) form.reset();
          }}
        >
          {!taxi && (
            <select aria-label="Job" value={role} onChange={(e) => set(e.target.value)}>
              {catalog.jobs.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
          <input required name="title" maxLength={90} placeholder={taxi ? 'Destination or route' : 'What do you need?'} />
          <label>
            Reward in Spark Coins
            <input required type="number" name="price" min={1} max={p.coins} defaultValue={5} />
          </label>
          <button className="primary">Post at my game location</button>
          <small>The reward is held until you pay the worker or cancel an unclaimed job.</small>
        </form>
      ) : (
        <p>Sign in and go outside to offer work.</p>
      )}
      <h3>{taxi ? 'Ride requests' : 'Local jobs'}</h3>
      {s.jobs
        .filter((j) => !taxi || j.role === 'Taxi driver')
        .map((j) => (
          <div className="es-box" key={j.id}>
            <b>
              {j.role} · ⚡ {j.price}
            </b>
            {j.title}
            <small>
              {nameOf(j.by)} {j.worker ? ' · ' + nameOf(j.worker) : ''}
            </small>
            <div className="es-row">
              <button onClick={() => travel(j.x, j.z + 1)}>Meet here</button>
              {p && (
                <button onClick={() => action('work', { id: j.id })}>
                  {j.by === p.id ? (j.worker ? 'Pay worker' : 'Cancel & refund') : j.worker ? 'Release job' : 'Accept'}
                </button>
              )}
            </div>
          </div>
        ))}
    </>
  );
}

function Shift({shift}:{shift:{id:string;role:keyof typeof catalog.shifts;step:number}}){
 const tasks=catalog.shifts[shift.role];
 return <>
  <div className="es-card"><small>{shift.role} · {shift.step+1} / 3</small><h2>{tasks[shift.step]}</h2></div>
  <div className="es-row">{[...tasks].sort().map(task=>
    <button key={task} onClick={()=>action('shift',{...shift,task},shift.step===2?'Shift complete · +12':'')}>{task}</button>)}</div>
  <button onClick={()=>action('shift',{...shift,leave:true})}>Leave shift</button>
 </>;
}
