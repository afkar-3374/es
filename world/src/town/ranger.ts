import type { Kind, Motion, Point } from './wildlifeData.ts';
export const newCare = () => ({
  pet: '' as Kind | '',
  fed: false,
  clean: false,
  training: 0,
  food: 5,
  herd: 0,
  young: 0,
  produce: 0,
  next: 0,
  saved: 0,
  released: '' as Kind | '',
  patient: '' as Kind | '',
  arrival: 0,
  treated: false,
  fence: false,
});
export type Care = ReturnType<typeof newCare>;
export const ranger = {
  data: newCare(),
  key: '',
  open: false,
  show: () => {},
  warning: '',
  until: 0,
  slow: 0,
  notice: 0,
  guard: null as Point | null,
};
export function sync(id = 'guest') {
  const key = 'zity-rangers-v1:' + id;
  if (key === ranger.key) return;
  ranger.key = key;
  ranger.data = newCare();
  try {
    Object.assign(ranger.data, JSON.parse(localStorage.getItem(key) || '{}'));
  } catch {}
}
export function persist() {
  try {
    localStorage.setItem(ranger.key, JSON.stringify(ranger.data));
    return true;
  } catch {
    return false;
  }
}
export function warn(text: string) {
  ranger.warning = text;
  ranger.until = Date.now() + 4800;
}
export function tend(
  c: Care,
  task: 'feed' | 'groom' | 'train' | 'breed' | 'collect' | 'treat' | 'release',
  now: number,
) {
  if (task === 'treat' || task === 'release') {
    if (!c.patient || now < c.arrival) return 'Wait for the ranger team';
    if (task === 'treat') {
      c.treated = true;
      return 'Treated at the veterinary hospital';
    }
    if (!c.treated) return 'Treat the patient first';
    c.saved++;
    c.released = c.patient;
    c.patient = '';
    c.treated = false;
    return 'Released into the sanctuary';
  }
  if (task === 'breed' || task === 'collect') {
    if (c.herd < 2 || now < c.next) return 'The herd needs rest';
    if (task === 'breed') {
      if (!c.food || c.young >= 3) return 'Check feed and pasture space';
      c.young++;
      c.food--;
    } else {
      c.produce += c.herd + c.young;
      c.food += 2;
    }
    c.next = now + 15000;
    return task === 'breed' ? 'A kid joins your herd' : 'Milk collected · +2 feed';
  }
  if (!c.pet) return 'Adopt a companion first';
  if (task === 'feed') {
    if (!c.food || c.fed) return 'Check feed supplies';
    c.food--;
    c.fed = true;
  }
  if (task === 'groom') c.clean = true;
  if (task === 'train') {
    if (!c.clean || !c.fed) return 'Feed and groom first';
    c.training = Math.min(3, c.training + 1);
    c.clean = c.fed = false;
    return 'Training complete · level ' + c.training;
  }
  return task === 'feed' ? 'Meal served' : 'Grooming complete';
}
export const hunters = new Set<Kind>([
  'tiger',
  'leopard',
  'lion',
  'wolf',
  'cheetah',
  'bear',
  'fox',
  'snake',
  'crocodile',
  'shark',
]);
export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function prey(m: Motion, others: Iterable<Motion>) {
  let best: Motion | undefined,
    range = 15;
  for (const other of others) {
    if (
      other.rescued ||
      other.hurt ||
      other.safe > 0 ||
      !(m.kind === 'shark'
        ? other.kind === 'fish'
        : ['deer', 'goat', 'sheep', 'hen', 'rabbit', 'pig', 'duck', 'cow'].includes(other.kind))
    )
      continue;
    const d = gap(m, other);
    if (d < range) {
      best = other;
      range = d;
    }
  }
  return best;
}
export function season(month: number) {
  return month >= 5 && month <= 9 ? 'Monsoon' : month >= 2 && month < 5 ? 'Dry season' : 'Cool season';
}
