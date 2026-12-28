import { world } from '../world/state';
import { scene, alertTown } from './client';
import { activeAt, domestic, species, type Motion, type Kind } from './wildlifeData';
import { rescue } from './keralaState';

type Reaction = { start: number; until: number };
const responses = new WeakMap<Motion, Reaction>();
export const visibleAnimals = new Set<Motion>();
export function register(m: Motion) {
  visibleAnimals.add(m);
  return () => {
    visibleAnimals.delete(m);
  };
}
export function reaction(m: Motion) {
  const r = responses.get(m);
  return r && performance.now() < r.until ? r : undefined;
}
export function distance(m: Motion) {
  return Math.hypot(m.x - world.player.x, m.z - world.player.z);
}
export function sightings() {
  const closest = new Map<Kind, Motion>();
  if (scene.room || scene.preview) return closest;
  for (const m of visibleAnimals) {
    if(m.rescued)continue;
    const prior = closest.get(m.kind);
    if (distance(m) < 42 && (!prior || distance(m) < distance(prior))) closest.set(m.kind, m);
  }
  return closest;
}
export function inRange(m: Motion) {
  return (
    visibleAnimals.has(m) &&
    !scene.room &&
    !scene.preview &&
    !world.riding &&
    !world.seat &&
    distance(m) <= (domestic(m.kind) ? 14 : 42)
  );
}
export function encounter(m: Motion) {
  if (!inRange(m)) return alertTown('Move closer on foot.');
  const k = m.kind;
  if (reaction(m)) return alertTown('Give them a moment.');
  if (!activeAt(k, world.night > 0.55))
    return alertTown(k === 'owl' ? 'The owl flies at night.' : 'Resting until morning.');
  const start = performance.now();
  responses.set(m, { start, until: start + 7000 });
  if (k === 'dog') rescue.happyUntil = start + 7000;
  alertTown(species[k][0] + ' · ' + species[k][2]);
}
