import { countFinds } from './Finds';
import { Directory } from './Directory';
import { useEffect, useState } from 'react';
import { phone, scene, useTown } from './client';
import { nearby, passport, stamp, stops, activity, navigate, metres, goStop, guide, clearGuide, type Stop } from './tour';
import { dist, travel } from './travel';
import { inBay, square } from './bayLayout';
import { world } from '../world/state';
import { useMeta } from '../world/map';
import { ui } from '../world/interact';
import { game } from '../game/store';

// Approaches on the existing OSM roads, facing the junction in travel direction.
const roadTrips = [
  { name: 'NH 66 entry · Mogral', x: -190, z: -58.2, dx: -42, dz: 7 },
  { name: 'NH 66 exit · Mogral', x: -337, z: -35, dx: 63, dz: -22 },
  { name: 'Flyover approach', x: 5502, z: -832, dx: -97, dz: 2.3 },
  { name: 'Underpass below the flyover', x: 5333.5, z: -785, dx: 0.1, dz: -35 },
  { name: 'Zebra crossing', x: -8554, z: 1897, dx: 1, dz: -0.265 },
];
const trails = [
  { title: 'Fort trail', ids: [9, 1, 19] },
  { title: 'Sea to summit', ids: [2, 21, 22] },
  { title: 'Northern ride', ids: [0, 14, 15, 16] },
  { title: 'In town', ids: [3, 5, 12] },
  { title: 'Heritage walk', ids: [6, 7, 8, 20] },
];
const sortUnvisited = () => stops.find((s) => !passport().includes(s.name));
export function Discover({ target }: { target?: string }) {
  const [custom, open] = useState(false);
  const s = useTown(),
    map = useMeta()?.overview;
  const [stop, pick] = useState(stops[Number(target)] ?? guide.target ?? nearby() ?? sortUnvisited() ?? stops[0]);
  const [query, search] = useState(''),
    [theme, filter] = useState('All');
  const [, redraw] = useState(0);
  const seen = passport(),
    here = nearby() === stop,
    away = scene.room || inBay(world.player.z,world.player.x);
  const stamped = seen.includes(stop.name);
  const list = stops.filter(
    (v) =>
      v.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (theme === 'All' || v.theme === theme || (theme === 'Unvisited' && !seen.includes(v.name))),
  );
  const path = trails.find((t) => t.title === theme);
  const next = path?.ids.map((i) => stops[i]).find((v) => !seen.includes(v.name));
  const visible = path ? path.ids.map((i) => stops[i]) : list;
  function select(v: Stop) {
    pick(v);
    document.querySelector('.es-shell main')?.scrollTo({ top: 0, behavior: 'smooth' });
  }
  return (
    <>
      <div className="es-card passport">
        <small>കാസർഗോഡ് • KASARAGOD PASSPORT</small>
        <h2>
          {seen.length} / {stops.length} places
        </h2>
        <div>
          Today’s finds · {countFinds()} / {stops.length * 3}
        </div>
        <progress value={seen.length} max={stops.length} />
        <small>{s.me ? 'Earn 10 Spark Coins at each stop.' : 'Visitor stamps stay on this device.'}</small>
      </div>
      <details className="es-box">
        <summary style={{ cursor: 'pointer', fontWeight: 900 }}>🛣️ NH 66 and local roads</summary>
        <p>Start on foot, then use Menu → My vehicle. Keep left and follow the signs.</p>
        {roadTrips.map((r) => (
          <button
            key={r.name}
            onClick={() => {
              clearGuide();
              void travel(r.x, r.z, 0, undefined, Math.atan2(-r.dx, -r.dz), !r.name.startsWith('Underpass'));
            }}
          >
            {r.name}
          </button>
        ))}
      </details>
      <button className="open-picker" onClick={() => open(true)}>
        🧭 Search villages or drop a pin
      </button>
      {custom && <Directory />}
      {map && (
        <div className="district-map" style={{ aspectRatio: map.w + '/' + map.h }}>
          <img src="/map/overview.png" alt="Kasaragod district" />
          {stops.map((v) => (
            <button
              key={v.id}
              aria-label={v.name}
              title={v.name}
              aria-pressed={v === stop}
              data-complete={seen.includes(v.name)}
              onClick={() => pick(v)}
              style={{ left: ((v.x - map.x0) / (map.mpp * map.w)) * 100 + '%', top: ((v.z - map.z0) / (map.mpp * map.h)) * 100 + '%' }}
            >
              {v === stop ? v.icon : seen.includes(v.name) ? '✓' : ''}
            </button>
          ))}
        </div>
      )}
      <div className="es-box">
        <strong>
          {stop.icon} {stop.name}
        </strong>
        <small>
          {countFinds(stop)}/3 finds today • {stop.theme} •{' '}
          {here ? 'At the stamp point' : away ? 'Kasaragod' : metres(dist(stop)) + ' away'} {stamped ? ' • ✓ Stamped' : ''}
        </small>
        {here && countFinds(stop) === 3 && <button onClick={() => phone('Camera')}>Trail complete · Make a postcard</button>}
        {here ? (
          <>
            <div className="es-row">
              {!stamped && (
                <button
                  className="primary"
                  onClick={async () => {
                    await stamp(stop);
                    redraw((n) => n + 1);
                  }}
                >
                  Stamp passport
                </button>
              )}
              <button onClick={() => activity(stop)}>{stop.activity}</button>
              {stamped && (next || sortUnvisited()) && <button onClick={() => select(next || sortUnvisited()!)}>Next stop →</button>}
            </div>
            {stop.id !== 0 && <small>Roadside stop • {metres(Math.hypot(stop.pinX - stop.x, stop.pinZ - stop.z))} from the map pin</small>}
          </>
        ) : (
          <div className="es-row">
            <button className="primary" onClick={() => goStop(stop)}>
              Travel here
            </button>
            {!away && <button onClick={() => navigate(stop)}>Road directions</button>}
          </div>
        )}
      </div>
      <div className="es-row">
        <input
          value={query}
          placeholder="Search Kasaragod…"
          onChange={(e) => {
            filter('All');
            search(e.target.value);
          }}
          aria-label="Find a stop"
        />
        <select
          aria-label="Choose a trip"
          value={theme}
          onChange={(e) => {
            const theme = e.target.value;
            search('');
            filter(theme);
            const tour = trails.find((t) => t.title === theme);
            if (tour) pick(stops[tour.ids.find((i) => !seen.includes(stops[i].name)) ?? tour.ids[0]]);
          }}
        >
          {['All', 'Unvisited', 'Town', 'Outdoors', 'Heritage', ...trails.map((t) => t.title)].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {path && (
        <p>
          {path.ids.filter((i) => seen.includes(stops[i].name)).length} of {path.ids.length} stops on this trip
        </p>
      )}
      <div className="district-list">
        {visible.map((v) => (
          <button key={v.id} onClick={() => select(v)} aria-pressed={v === stop}>
            {v.icon} {v.name}
            <b>{seen.includes(v.name) ? '✓' : away ? '' : metres(dist(v))}</b>
          </button>
        ))}
      </div>
      {!visible.length && <p>{theme === 'Unvisited' ? 'You’ve collected every stamp!' : 'No matching places.'}</p>}
      <button onClick={() => travel(square.x, square.z)}>🎡 Extra trip • Spark Bay funfair</button>
    </>
  );
}
function towards(target: Stop) {
  const p = world.player;
  let x = target.x,
    z = target.z,
    remaining = metres(dist(target));
  const road = guide.road;
  if (road) {
    let best = Infinity;
    for (let i = 0; i < road.pts.length; i++) {
      const [px, pz] = road.pts[i],
        d = (p.x - px) ** 2 + (p.z - pz) ** 2;
      if (d < best) {
        guide.nearest = i;
        best = d;
      }
    }
    let k = guide.nearest;
    if (best < 625) while (k < road.pts.length - 1 && road.at[k] - road.at[guide.nearest] < 19) k++;
    [x, z] = road.pts[k];
    remaining = metres(road.total - road.at[guide.nearest] + Math.sqrt(best));
  }
  const angle = world.heading - Math.atan2(p.x - x, p.z - z);
  return (
    <>
      <b style={{ transform: 'rotate(' + angle + 'rad)' }}>↑</b> {target.name} • {remaining}
    </>
  );
}
export function Wayfinder() {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 240);
    return () => clearInterval(id);
  }, []);
  const here = nearby(),
    to = guide.target;
  useEffect(() => {
    if (to && to === here) clearGuide();
  }, [here, to]);
  if (scene.phone || ui.get().card || ui.get().book || game.modalOpen() || scene.room || inBay(world.player.z,world.player.x)) return null;
  if (to && to !== here)
    return (
      <div className="wayfinder">
        <button onClick={() => phone('Explore', undefined, String(to.id))}>{towards(to)}</button>
        <button aria-label="End directions" onClick={clearGuide}>
          ×
        </button>
      </div>
    );
  if (!here || world.riding || world.seat || world.indoors) return null;
  const done = passport().includes(here.name);
  return (
    <div className="wayfinder">
      <button
        onClick={() => {
          clearGuide();
          phone('Explore', undefined, String(here.id));
        }}
      >
        {here.icon} {here.name.split(' · ')[0]} · {countFinds(here)}/3 finds
      </button>
      <button
        onClick={() => {
          clearGuide();
          if (done) activity(here);
          else void stamp(here);
        }}
      >
        {done ? here.activity : '★ Stamp'}
      </button>
    </div>
  );
}
