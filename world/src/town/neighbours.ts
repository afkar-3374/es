import { town, townTime } from './client';
import { calendar, remember, unfamiliar, type Memory } from './population';

const time = new URLSearchParams(location.search).get('time');
let minute = -1;
let now: ReturnType<typeof calendar>;
export function localDay() {
  const ms = townTime();
  if (Math.floor(ms / 60000) !== minute) {
    minute = Math.floor(ms / 60000);
    now = calendar(ms, time);
  }
  return now;
}
const cache = new Map<string, Memory>();
const key = (id: number) => 'newbiee.neighbour.' + (town().me?.id ?? 'visitor') + '.' + id;
export function memory(id: number) {
  const k = key(id);
  if (!cache.has(k)) {
    let m = unfamiliar();
    try {
      const v = JSON.parse(localStorage.getItem(k) || 'null');
      if (
        v &&
        Number.isInteger(v.bond) &&
        Number.isInteger(v.last) &&
        Number.isInteger(v.visits) &&
        typeof v.topic === 'string'
      )
        m = v;
    } catch {}
    cache.set(k, m);
  }
  return cache.get(k)!;
}
export const greeting = { id: -1, until: 0, gesture: '' };
export function record(id: number, topic: string) {
  const m = remember(memory(id), localDay().day, topic);
  cache.set(key(id), m);
  try {
    localStorage.setItem(key(id), JSON.stringify(m));
  } catch {}
  return m;
}
