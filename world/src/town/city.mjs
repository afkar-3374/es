import atlas from './atlas.json' with { type: 'json' };
export const landmark = (id) => atlas.find((p) => p.id === id);
export const day = (now) => Math.floor((now + 19800000) / 86400000);
export const windowMs = 1200000;
const events = [
  ['Flood', 'pharmacy', 'Pump water', 'Reopen drains'],
  ['Landslide', 'lab', 'Secure slope', 'Clear boulders'],
  ['Cyclone', 'port', 'Secure cargo', 'Replace roofing'],
  ['Wildfire', 'farm', 'Quench flames', 'Replant orchard'],
  ['Earthquake', 'school', 'Inspect foundations', 'Brace walls'],
  ['Outage', 'mall', 'Test circuit', 'Restore power'],
  ['Fallen tree', 'campus', 'Cut branches', 'Clear path'],
  ['Road damage', 'fire', 'Mark diversion', 'Resurface street'],
];
const outlook = {
  Flood: 'Heavy rain · standing water',
  Cyclone: 'Storm · 65 km/h wind',
  Landslide: 'Heavy rain · reduced visibility',
  Wildfire: 'Flames near the orchard',
  Earthquake: 'Debris · access restricted',
  Outage: 'Local lights offline',
  'Fallen tree': 'Route obstructed',
  'Road damage': 'Street repairs',
};
export function forecast(now) {
  const slot = Math.floor(now / windowMs);
  const [kind, id, first, second] = events[slot % events.length];
  const site = landmark(id);
  return {
    slot,
    kind,
    outlook: outlook[kind],
    site,
    first,
    second,
    until: (slot + 1) * windowMs,
    x: site.x,
    z: site.z + 12,
    y: site.y,
  };
}
export const course = [
  [0, 10],
  [-12, -8],
  [12, -8],
  [0, 10],
];
export function checkpoint(a, now) {
  const place = landmark(a.site);
  if (a.task === 'relief') return forecast(now);
  if (a.task === 'race') {
    if (!Number.isInteger(a.gate) || a.gate < 0 || a.gate >= course.length) return null;
    const p = landmark('training'),
      gate = course[a.gate];
    return gate ? { x: p.x + gate[0], y: p.y, z: p.z + gate[1] } : null;
  }
  if (['clock', 'finish', 'explore', 'import', 'make', 'export', 'show'].includes(a.task) && place)
    return {
      x: place.x,
      y: place.y + (place.id === 'sky' ? 62 : 0),
      z: place.z + (place.kind === 'trail' ? 5 : 0),
    };
  return null;
}
export const physical = ['clock', 'finish', 'explore', 'import', 'make', 'export', 'show', 'relief', 'race'];
export function price(now, stock) {
  return Math.max(22, Math.round(46 + 8 * Math.sin(Math.floor(now / 3600000)) - Math.min(20, stock) * 0.8));
}
