import { destinations } from './zityLayout';
import { inBay } from './bayLayout';
import atlas from './atlas.json';

// Keep transport routing tied to actual stops, even when showing a nearby venue.
export function placeName(p: { x: number; y: number; z: number }) {
  const distance = (d: { x: number; z: number }) => (p.x - d.x) ** 2 + (p.z - d.z) ** 2;
  const place = atlas.find(
    (d) => distance(d) < d.r ** 2 && Math.abs(p.y - d.y - (d.id === 'sky' ? 62 : 0)) < 12,
  );
  if (place) return place.name;
  if (inBay(p.z, p.x)) return 'Wonder Bay';
  return destinations.reduce((a, b) => (distance(a) < distance(b) ? a : b)).name;
}
