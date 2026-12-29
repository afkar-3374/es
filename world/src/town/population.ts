import { dayOf, IST, DAY, plan } from './adventure.mjs';
import { stations, connections, other } from './rail.mjs';
import { segments } from './island.ts';
import { trip } from './travelToWork.ts';
import { services } from './timetable.ts';

const names = [
  'Amina',
  'Vinu',
  'Meera',
  'Rafi',
  'Laya',
  'Manu',
  'Anu',
  'Kiran',
  'Sara',
  'Deepak',
  'Riya',
  'Zoya',
  'Nikhil',
  'Isha',
  'Farah',
  'Jithin',
  'Maya',
  'Dev',
  'Neha',
  'Ali',
  'Irfan',
  'Lina',
  'Sona',
  'Amal',
  'Priya',
  'Jai',
  'Leela',
  'Rehan',
  'Arun',
  'Bina',
  'Fathima',
];
const surnames = [
  'Roy',
  'Nair',
  'Das',
  'Thomas',
  'Shah',
  'Rao',
  'Khan',
  'Paul',
  'Joseph',
  'Menon',
  'Mathew',
  'Babu',
  'Dev',
  'Kumar',
  'George',
  'Sen',
  'Cruz',
  'Varma',
  'Rajan',
  'Ali',
  'Bose',
  'Davis',
];
const jobs = [
  'Town guide',
  'Tea vendor',
  'Dancer',
  'Student',
  'Teacher',
  'Cook',
  'Engineer',
  'Photographer',
  'Nurse',
  'Shopkeeper',
];
const traits = ['curious', 'cheerful', 'quiet', 'outgoing', 'thoughtful'];
export const places = [...stations.filter(s=>s.id!=='aurora'), { id: 'peak', name: 'Ember Peak' }];
const modes = ['Metro', 'Bus', 'Car'] as const;
export const residents = places.flatMap((place, i) =>
  jobs.map((job, slot) => {
    const id = i * jobs.length + slot;
    const bus = services.find((s) => s.from === place.id && s.mode.endsWith('bus'));
    const line = connections(place.id)[0];
    const road = segments.find(([a, b]) => (a === place.id || b === place.id) && a !== 'bridge' && b !== 'bridge');
    const mode =
      slot === 4 && line ? modes[0] : slot === 5 && bus ? modes[1] : slot === 6 && road ? modes[2] : 'Walk';
    const work =
      mode === 'Metro'
        ? other(line, place.id)
        : mode === 'Bus'
          ? bus!.to
          : mode === 'Car'
            ? road!.find((id) => id !== place.id)!
            : place.id;
    const family = (i + Math.floor(slot / 2) * 5) % surnames.length;
    const first = names[(family * 7 + slot * 3) % names.length];
    return {
      id,
      slot,
      job,
      mode,
      home: place.id,
      work,
      look: (id * 1731 + 3) % 32768,
      name: slot === 0 && i < 6 ? names[i] : first + ' ' + surnames[family],
      house: place.name + ' · ' + (Math.floor(slot / 2) + 1) + ' Garden Lane',
      family: id ^ 1,
      friend: i * 10 + ((slot + 5) % 10),
      trait: traits[(slot * 3 + i) % traits.length],
    };
  }),
);
export type Resident = (typeof residents)[number];
export function calendar(ms: number, override?: string | null) {
  const day = dayOf(ms),
    weekday = (day + 4) % 7;
  const [hour, minute] = override?.split(':').map(Number) ?? [];
  const minutes = Number.isFinite(hour) ? hour * 60 + (minute || 0) : Math.floor(((ms + IST) % DAY) / 60000);
  return { day, minutes, weekend: weekday === 0 || weekday === 6, festival: plan(day).festival };
}
export type Calendar = ReturnType<typeof calendar>;
export function routine(r: Resident, c: Calendar) {
  const { minutes: m, weekend, festival } = c;
  const local = (activity: string, place = r.home) => ({ activity, place });
  if (festival && (m >= 1020 || m < 60)) return local('Celebrating');
  if (m < 360 || m >= 1320) {
    if (
      (m >= 1320 || m < 90) &&
      ['central', 'fair', 'neon', 'beach'].includes(r.home) &&
      [1, 2, 7].includes(r.slot)
    )
      return local(r.slot === 2 ? 'Performing' : r.slot === 1 ? 'Serving tea' : 'Night market');
    return local('Sleeping');
  }
  if (r.slot === 0) return local('Guiding');
  if (r.slot === 1) return local(m >= 720 && m < 765 ? 'Lunch' : 'Serving tea');
  if (r.slot === 2) return local(m > 990 || weekend ? 'Performing' : 'Rehearsing');
  if (r.slot === 7) return local(m >= 720 && m < 810 ? 'Lunch' : 'Sightseeing');
  if (weekend || festival)
    return local(
      m < 510 ? 'Breakfast' : m < 720 ? 'Shopping' : m < 825 ? 'Lunch' : m < 1080 ? 'Sightseeing' : 'Dinner',
    );
  const arrived = (start: number) => {
    if (m < start + 16) return false;
    if (m >= start + 25) return true;
    const j = trip(r, c);
    return !!j && c.day * DAY - IST + (m + 1) * 60000 > j.end;
  };
  const start = 450 + (r.id % 5) * 6,
    finish = r.slot === 3 ? 930 : 1010 + (r.id % 4) * 10;
  if (m < start) return local('Breakfast');
  if (m < start + 45)
    return r.mode === 'Walk'
      ? local(r.slot === 3 ? 'Walking to school' : 'Walking to work')
      : local('Commuting', arrived(start) ? r.work : r.home);
  if (m < finish) return local(m >= 720 && m < 795 ? 'Lunch' : r.slot === 3 ? 'At school' : 'Working', r.work);
  if (m < finish + 45)
    return local(r.mode === 'Walk' ? 'Walking home' : 'Returning', arrived(finish) ? r.home : r.work);
  return local(m < 1110 ? 'Shopping' : m < 1230 ? 'Dinner' : 'Visiting friends');
}
export function crowd(place: string, c: Calendar, fast: boolean) {
  const busy =
    c.festival || c.weekend || (c.minutes >= 450 && c.minutes < 540) || (c.minutes >= 990 && c.minutes < 1110);
  const limit = (fast ? 4 : 6) + (busy ? 2 : 0);
  const group = residents
    .filter((r) => r.home === place || r.work === place)
    .filter((r) => {
      const { activity, place: here } = routine(r, c);
      return place === here && !['Sleeping', 'At school'].includes(activity);
    });
  const score = (r: Resident) => {
    const a = routine(r, c).activity;
    if (['Commuting', 'Returning'].includes(a)) return -10;
    if (r.slot === 0) return -9;
    if (['Performing', 'Serving tea'].includes(a)) return -8;
    return ((r.id + c.day + Math.floor(c.minutes / 30)) % 10) + (a === 'Working' ? 6 : 0);
  };
  return group.sort((a, b) => score(a) - score(b)).slice(0, limit);
}
export type Memory = { bond: number; last: number; topic: string; visits: number };
export const unfamiliar = (): Memory => ({ bond: 0, last: -1, topic: '', visits: 0 });
export function remember(previous: Memory, day: number, topic: string): Memory {
  const good = topic !== 'Scared';
  const delta = good
    ? previous.last === day
      ? 0
      : 1
    : previous.topic === 'Scared' && previous.last === day
      ? 0
      : -1;
  return {
    bond: Math.max(-3, Math.min(6, previous.bond + delta)),
    last: day,
    topic,
    visits: previous.visits + Number(day !== previous.last),
  };
}
export function relation(m: Memory) {
  return m.bond < 0
    ? 'Wary'
    : m.bond >= 5
      ? 'Close friend'
      : m.bond >= 3
        ? 'Friend'
        : m.bond > 0
          ? 'Acquaintance'
          : 'New face';
}
export function response(r: Resident, m: Memory, activity: string, topic: string) {
  const friend = residents[r.friend].name,
    family = residents[r.family].name;
  switch (topic) {
    case 'Family':
      return 'I share a home with ' + family + '. We try to have dinner together.';
    case 'Friends':
      return friend + ' is my best friend. We meet after work near the square.';
    case 'Plans':
      return (
        activity +
        ' right now. ' +
        (r.work === r.home
          ? 'I stay close to home.'
          : 'My usual ride is by ' +
            r.mode.toLowerCase() +
            ' to ' +
            places.find((p) => p.id === r.work)?.name +
            '.')
      );
    case 'Apology':
      return 'Thanks for saying that. Give me a little space today.';
    case 'Tea':
      return 'Here’s a cup of cardamom tea. Careful, it’s hot!';
    case 'Dance':
      return 'Follow my steps. Ready? One, two, turn!';
    default:
      return m.bond < 0
        ? 'Please keep your distance.'
        : m.topic
          ? 'Good to see you again. I remember our last chat about ' + m.topic.toLowerCase() + '.'
          : {
              curious: 'What brought you to this part of town?',
              cheerful: 'Hello! You picked a great day to visit.',
              quiet: 'Hi. I like the quieter corners of town.',
              outgoing: 'Come meet my friend ' + friend + '!',
              thoughtful: 'Have you had time for a break today?',
            }[r.trait] || 'Hello!';
  }
}
