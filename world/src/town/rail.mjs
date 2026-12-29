// Two shuttles meet at a passing loop on each link. Fixed server-time slots keep trains
// in sync without sending positions or relying on a particular rider's FPS.
export const dwell = 14000,
  run = 32000,
  slot = dwell + run;
export const lines = [
  ['Aurora', '#7c58ff', 12, 'electro aurora'],
  ['Kochi', '#0eb8a4', 12, 'market central'],
  ['Coast', '#ff9152', 26, 'market fair beach fort hills forest'],
  ['Highland', '#9e87ff', 103, 'central falls adventure airport neon sports'],
  ['Garden', '#5cd8a1', 19, 'central palm valley turbo electro'],
  ['Port', '#54bfff', 42, 'palm harbour fair'],
  ['Lagoon', '#ffb34a', 32, 'lantern harbour secret orbit electro skyline sports'],
];
// Lift the hillside crossings above their highest terrain and stagger the
// decks where lines meet. Keep the coastal and garden viaducts lower.
const elevations = {
  'fort-hills': 101,
  'central-falls': 103,
  'adventure-airport': 102,
  'palm-valley': 32,
  'palm-harbour': 42,
  'market-fair': 26,
  'fair-beach': 34,
  'beach-fort': 24,
  'hills-forest': 111,
  'falls-adventure': 114,
  'airport-neon': 30,
  'neon-sports': 23,
  'valley-turbo': 24,
  'turbo-electro': 42,

  'harbour-fair': 45,
};
export const links = lines.flatMap(([name, color, y, path]) => {
  const stops = path.split(' ');
  return stops.slice(1).map((b, i) => ({
    id: stops[i] + '-' + b,
    a: stops[i],
    b,
    name,
    color,
    y: elevations[stops[i] + '-' + b] ?? y,
    offset: i % 2,
  }));
});
export const connections = (id) => links.filter((l) => l.a === id || l.b === id);
export const other = (l, id) => (l.a === id ? l.b : l.a);
export function journey(from, to, now, lead = 1700) {
  const queue = [{ station: from, time: now + lead, legs: [] }],
    seen = new Set();
  while (queue.length) {
    queue.sort((a, b) => a.time - b.time);
    const { station, time, legs } = queue.shift();
    if (station === to) return legs;
    if (seen.has(station)) continue;
    seen.add(station);
    for (const link of connections(station)) {
      const dest = other(link, station);
      const n = Math.ceil((time - dwell) / slot);
      const depart = n * slot + dwell,
        end = depart + run;
      queue.push({
        station: dest,
        time: end + 1500,
        legs: [...legs, { id: link.id, from: station, to: dest, depart, end }],
      });
    }
  }
  return [];
}
export function trainAt(link, now, car = 0) {
  const n = Math.floor(now / slot),
    t = now - n * slot,
    reverse = (n + link.offset + car) % 2 === 1;
  const u = Math.max(0, (t - dwell) / run);
  // Ramp velocity continuously, including at the ends of the cruise.
  const ramp = 0.22;
  const progress = (x) => (x / 2 - (ramp * Math.sin((Math.PI * x) / ramp)) / (2 * Math.PI)) / (1 - ramp);
  const f = u < ramp ? progress(u) : u > 1 - ramp ? 1 - progress(1 - u) : (u - ramp / 2) / (1 - ramp);
  const slide = Math.max(0, Math.min(1, t / 900, (dwell - t) / 900));
  return { fraction: reverse ? 1 - f : f, reverse, door: slide * slide * (3 - 2 * slide), t };
}

import sites from './island.json' with { type: 'json' };
import offshore from './offshore.json' with { type: 'json' };
export const stations = [...sites, ...offshore];
export const site = (id) => stations.find((d) => d.id === id);
// Leave the promenade towers, stadium and volcano clear of terminal platforms.
const setbacks = { skyline: 105, lantern: 100, orbit: 88, secret: 82, sports: 80, neon: 76 };
export const tracks = links.map((link) => {
  const a = site(link.a),
    b = site(link.b),
    high = link.name === 'Kochi';
  const yaw = high ? 0 : Math.atan2(a.z - b.z, b.x - a.x),
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const start = setbacks[a.id] ?? 30,
    end = link.id === 'central-falls' ? 54 : (setbacks[b.id] ?? 30);
  const length = high ? 576 : Math.hypot(b.x - a.x, b.z - a.z) - start - end;
  const x = high ? -600 : a.x + start * c,
    z = high ? 0 : a.z - start * s;
  return { ...link, x, z, yaw, c, s, length };
});

export const trackById = (id) => tracks.find((t) => t.id === id);
export const platforms = tracks.flatMap((t) =>
  [t.a, t.b].map((id) => {
    const u = id === t.a ? 0 : t.length;
    return { t, id, u, x: t.x + u * t.c, z: t.z - u * t.s };
  }),
);
export function platformAt(p) {
  if (p.y > -20 && p.y < 11) return;
  return platforms.find(
    ({ t, x, z }) =>
      Math.abs(p.y - t.y) < 0.6 &&
      Math.abs((p.x - x) * t.c - (p.z - z) * t.s) < 12 &&
      Math.abs((p.x - x) * t.s + (p.z - z) * t.c - 4) < 2.6,
  );
}

// A consist keeps its identity across the turnaround, including during alighting.
export function carFor(link, from, depart) {
  return trainAt(link, depart).reverse === (from === link.b) ? 0 : 1;
}
export function loopOffset(distance) {
  const t = Math.min(1, Math.max(0, (80 - Math.abs(distance)) / 60));
  return -4.8 * t * t * (3 - 2 * t);
}
export function carPose(track, now, car, along = 0, across = 0) {
  const state = trainAt(track, now, car);
  const centre = state.fraction * track.length;
  const d = centre - track.length / 2;
  const turn = car ? Math.atan2(loopOffset(d - 2) - loopOffset(d + 2), 4) : 0;
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return { ...state, turn, u: centre + along * c + across * s, v: (car ? loopOffset(d) : 0) - along * s + across * c };
}
export const openAt = (link, id, now) => boardingStatus(link, id, now).ready;
export function ticketRoute(ticket, now) {
  let time = now;
  return ticket.stops.slice(1).map((to, i) => {
    const l = links.find((t) => t.id === ticket.links[i]);
    const from = ticket.stops[i];
    const n = Math.ceil((time - dwell) / slot);
    const depart = n * slot + dwell,
      end = depart + run;
    time = end + 1500;
    return { id: l.id, from, to, depart, end };
  });
}

// Give exiting passengers the centre of the doorway before allowing manual boarding.
export const exitWindow = 3350;
export function boardingStatus(track, id, now) {
  const state = trainAt(track, now);
  const elapsed = state.t < dwell ? state.t : state.t - slot;
  const remaining = dwell - elapsed;
  const next = remaining < 1300 ? slot - elapsed : -elapsed;
  const seconds = Math.max(0, Math.ceil((next + exitWindow) / 1000));
  const phase =
    elapsed < 0 ? 'Arriving' : remaining < 1300 ? 'Closing' : elapsed < exitWindow ? 'Let riders exit' : 'Board now';
  return { phase, seconds, ready: (track.a === id || track.b === id) && phase === 'Board now', remaining };
}

export function doorAt(p) {
  const at = platformAt(p);
  if (!at) return 0;
  const dx = p.x - at.x,
    dz = p.z - at.z;
  const along = dx * at.t.c - dz * at.t.s;
  return Math.abs(Math.abs(along) - 4) < 1.05 && dx * at.t.s + dz * at.t.c < 4.75 ? Math.sign(along) * 4 : 0;
}

export function landingAt(p) {
  const at = platformAt(p);
  if (!at) return false;
  const dx = p.x - at.x,
    dz = p.z - at.z;
  return Math.abs(dx * at.t.c - dz * at.t.s) < 1.75 && dx * at.t.s + dz * at.t.c > 3.15;
}
