import { world } from '../world/state';
import { scene, alertTown } from './client';
import { habitats, animals, species, domestic, activeAt, type Kind, type Site } from './wildlifeData';
import { rescue } from './keralaState';

type Reaction = { site: Site; start: number; until: number };
const reactions = new Map<Kind, Reaction>();
export function reaction(site: Site, k: Kind) {
  const r = reactions.get(k);
  return r?.site === site && performance.now() < r.until ? r : undefined;
}
export function inRange(site: Site, k: Kind) {
  if (scene.room || scene.preview || world.riding || world.seat) return false;
  const p = world.player,
    h = habitats.find((a) => a.id === site)!;
  if (!animals.some((a) => a.site === site && a.kind === k)) return false;
  if (!domestic(k)) return Math.hypot(h.x - p.x, h.z - p.z) < 34;
  return animals.some((a) => a.site === site && a.kind === k && Math.hypot(a.x - p.x, a.z - p.z) <= 10 + a.r);
}
export function encounter(site: Site, k: Kind) {
  if (!inRange(site, k)) return alertTown('Move closer on foot.');
  if (reaction(site, k)) return alertTown('Give them a moment.');
  if (!activeAt(k, world.night > 0.55))
    return alertTown(k === 'owl' ? 'The owl flies at night.' : 'Resting until morning.');
  const start = performance.now();
  reactions.set(k, { site, start, until: start + 7000 });
  if (k === 'dog') rescue.happyUntil = start + 7000;
  alertTown(species[k][0] + ' · ' + species[k][2]);
}
