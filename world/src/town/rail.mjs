// Every link is a bidirectional shuttle. Fixed server-time slots keep trains
// in sync without sending positions or relying on a particular rider's FPS.
export const dwell = 8000,
  run = 14000,
  slot = dwell + run;
export const lines = [
  ['Kochi', '#0eb8a4', 12, 'market central'],
  ['Coast', '#ff9152', -30, 'market fair beach fort hills forest'],
  ['Highland', '#9e87ff', -45, 'central falls adventure airport neon sports'],
  ['Garden', '#5cd8a1', -60, 'central palm valley turbo electro'],
  ['Port', '#54bfff', -75, 'palm harbour fair'],
];
export const links = lines.flatMap(([name, color, y, path]) => {
  const stops = path.split(' ');
  return stops.slice(1).map((b, i) => ({ id: stops[i] + '-' + b, a: stops[i], b, name, color, y, offset: i % 2 }));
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
      let n = Math.ceil((time - dwell) / slot);
      if ((n + link.offset) % 2 !== (station === link.a ? 0 : 1)) n++;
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
export function trainAt(link, now) {
  const n = Math.floor(now / slot),
    t = now - n * slot,
    reverse = (n + link.offset) % 2 === 1;
  const u = Math.max(0, (t - dwell) / run);
  // Accelerate for the first fifth, coast, then brake.
  const f = u < 0.2 ? 3.125 * u * u : u > 0.8 ? 1 - 3.125 * (1 - u) ** 2 : (u - 0.1) / 0.8;
  return { fraction: reverse ? 1 - f : f, reverse, door: Math.max(0, Math.min(1, t / 900, (dwell - t) / 900)), t };
}
