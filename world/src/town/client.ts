import { useSyncExternalStore } from 'react';
import plots from './zityPlots.json';
import catalog from './catalog.json';
export { plots, catalog };
export type Plot = (typeof plots)[number];
export type Vehicle = { plate: string; paint: string; fuel?: number; condition?: number };
type Person = { featured?: string; id: string; name: string; job: string; look: number; joined: number; founder: boolean; shop: string; tint: string };
export type Pass={service:string;seat:number;start:number;end:number};
export type Resident = Person & {
  bayItems?:string[];bayDay?:number;badgesBay?:string[];errand?:{id:string;step:number;at:number;day?:number;team?:boolean};
  completedTasks?:number;
  glow?:string; glows?:string[];
  portfolio?:import('./city.mjs').Portfolio;
  adventure?:import('./adventure.mjs').RecordBook;
  railTicket?:import('./rail.mjs').Booking;
  metro?:import('./rail.mjs').Pass;
  quotes?: Record<string,number>;
  paper?: {cash:number; shares:Record<string,number>};
  pets?: {name:string; kind:'cat'|'goat'|'hen'|'parrot'; born:number; health:number; next?:number;parents?:boolean}[];
  companion?:number;
  spouse?:string; family?:string[]; stay?:number;
  invitesLife?:{kind:'spouse'|'family';from:string}[];
  titles?: string[];
  pass?:Pass;
  start?: string;
  friends: string[];
  requests: string[];
  block: string[];
  mute: string[];
  space: boolean;
  fav: number[];
  garage: Record<string, Vehicle>;
  parked: string;
  career?:{level:number;rank:string;pay:number;shifts:number;earned:number;roles:Record<string,number>};
  cool?:{townShift?:number;[key:string]:number|undefined};
  shift?:{id:string;role:keyof typeof catalog.shifts;step:number;order?:{site:string;kind:'find'|'sequence'|'timing'|'dial'|'photo';labels:string[];target:number[];hint:string}};
  stall?:{rent?:number;payroll?:number;supplies?:number;sales:number;costs:number;until:number;design:string};
  coins: number;
  ledger: { reference?:string; balance?:number; note: string; amount: number; at: number }[];
  items: Record<string, number>;
  daily?:{day:number;games:string[];claimed?:boolean;streak:number};
  stamps: string[];
  tour?: string[];
  best: Record<string, number>;
};
export type House = {
  plot: number;
  owner: string;
  style: string;
  title: string;
  wall: string;
  founder: boolean;
  access: string;
  entry: boolean;
  key: boolean;
  parked: string;
  vehicle: Vehicle;
  additions?:string[];paid?:number;secure?:boolean;partner?:string;
  extras?:string[];
  garden: { crop: string; watered?:boolean; ready: number } | null;
  level: number;
  light: boolean;
  invited?: { rent: number };
  floor?: string;
  fabric?: string;
  fan?: boolean;
  door?: boolean;
  photo?: string;
  corners?:Record<string,string>;
  layout?: number;
  members?: string[];
  invites?: { id: string; rent: number }[];
  guests?: string[];
  history?: { id: string; at: number }[];
};
type Row = { id: string; by: string; at: number };
type Pair = { from: string; to: string; id: string; active: boolean; until: number };
type Decision = {caseId:string;actor:string;target:string;at:number;decision:string;note:string};
export type Town = {
  city?:import('./city.mjs').City;
  myReports?: {id:string;at:number;to:string;closed:boolean}[];
  liveStats?: {online:number;capacity:number};
  moderation?: {
    economy?: {coins:number;residents:number;homes:number;listings:number;jobs:number};
    pending:{id:string;at:number;by:string;to:string;reason:string}[];
    count:number;active:(Decision & {until:number})[];history:Decision[];
  };
  rev: number;
  pendingCollection?:boolean;
  receiptsEnabled?:boolean;
  cloud: boolean;
  id: string;
  now: number;
  me: Resident | null;
  sentRequests?: string[];
  people: Person[];
  homes: House[];
  holds: { plot: number; by: string; until: number }[];
  groups: (Row & { title: string; members: string[]; trip?:{site:string;until:number;ready?:string[];route?:string[]}; invites: string[]; fund: number; projects: string[] })[];
  messages: { from: string; to: string; body: string; group?: string; id: string; at: number }[];
  events: (Row & { title: string; type: string; going: string[]; scores?: Record<string, number>; x: number; z: number })[];
  posts: (Row & { body: string; photo: string })[];
  jobs: (Row & { role: string; title: string; price: number; x: number; z: number; worker: string })[];
  departures:Pass[];
  businesses:{by:string;slot:number;title:string;design:string;until:number;stars:number;count:number}[];
  deliveries:(Row & {seller:string;item:string;price?:number;done:boolean;rating?:number})[];
  listings: (Row & { item: string; price: number })[];
  games: (Row & { kind: string; score: number })[];
  calls: Pair[];
  rides: Pair[];
};
export const empty: Town = {
  rev: 0,
  cloud: false,
  id: '',
  now: Date.now(),
  me: null,
  people: [],
  homes: [],
  holds: [],
  groups: [],
  messages: [],
  events: [],
  posts: [],
  jobs: [],
  departures:[],businesses:[],deliveries:[],
  listings: [],
  games: [],
  calls: [],
  rides: [],
};
let data = empty;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const town = () => data;
export const useTown = () => useSyncExternalStore(subscribe, town, town);
export const formatId = (id: string) => 'ES-' + id.slice(2);
export const address = (plot: Plot) => plot.place + ' · ' + String(plot.number).padStart(3, '0');
export const nameOf = (id: string) => data.people.find((p) => p.id === id)?.name || formatId(id);
export const initialPlot = Number(new URLSearchParams(location.search).get('plot')) || 1;
export const scene = {
  room: 0,
  view: 'follow' as 'auto' | 'first' | 'follow',
  selfie: false,
  preview: 0,
  phone: false,
  gesture: '',
  until: 0,
  driver: '',
  call: '',
  outfit: '',
  gl: null as HTMLCanvasElement | null,
  previewStyle: '',
  framingHome: false,
  capture: null as null | (() => HTMLCanvasElement),
};
export function phone(app = 'Town', plot?: number, target?: string) {
  window.dispatchEvent(new CustomEvent('town-phone', { detail: { app, plot, target } }));
}
export function alertTown(message: string) {
  window.dispatchEvent(new CustomEvent('town-note', { detail: message }));
}
export const visitorRelease = import.meta.env.VITE_VISITOR_RELEASE === 'true';
export const apiOrigin = (import.meta.env.VITE_TOWN_API || '') + '/newbiee';
const key = 'sparkzz-session';
export function sessionHeaders(): Record<string,string> {
  const token = apiOrigin && localStorage.getItem(key);
  return token ? { Authorization: 'Bearer ' + token } : {};
}
export async function api(path: string, body?: object) {
  if (visitorRelease) throw Error('Resident services are unavailable in the visitor release.');
  const response = await fetch(apiOrigin + '/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...sessionHeaders(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(path === "state" ? 90000 : 25000),
  });
  if (!response.headers.get('Content-Type')?.includes('application/json'))
    throw Error('Resident server unavailable. Please retry shortly.');
  const result = await response.json();
  if (!response.ok || result.error) throw Error(result.error || 'Connection failed');
  const token = response.headers.get('X-Town-Session');
  if (apiOrigin && token) {
    if (token === 'logout') localStorage.removeItem(key);
    else if (/^[a-f0-9]{64}$/.test(token)) localStorage.setItem(key,token);
  }
  return result;
}
let receivedAt = performance.now();
export const townTime = () => data.now + (performance.now() - receivedAt);
function replace(next: Town) {
  if (next.id === data.id && next.rev < data.rev) return;
  receivedAt = performance.now();
  data = next;
  listeners.forEach((fn) => fn());
}
export async function refresh() {
  const next = await api('state');
  if (data.id && next.id !== data.id) {
    location.reload();
    return;
  }
  replace(next);
}
export async function setOrigin(origin: string) {
  replace(await api('action', { op: 'start', origin }));
}
export async function signIn(body: object) {
  replace(await api('auth', body));
  history.replaceState(null, '', location.pathname + location.search);
}
export const ready = visitorRelease ? Promise.resolve() : refresh().catch(() => {});
const transactions = new Set([
  'boutique','glow','errand','city','adventure','adventureTeam','adventureStyle','railBook','railExit','metro','cab','petCare','renovate','paperTrade','stay','bond',
  'food', 'transfer', 'buy', 'sell', 'order', 'make', 'supply', 'list', 'gift', 'deliver', 'collect', 'lease',
  'job', 'work', 'garage', 'board', 'ticket', 'fund', 'acceptHome', 'upgrade', 'harvest', 'play', 'stamp', 'checkin', 'shift',
]);
const pending = new Set<string>();
export const requestKey = () => 'r' + data.rev + '_' + Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
export async function action(op: string, body: object = {}, note = '') {
  const payment = transactions.has(op);
  const key = payment ? JSON.stringify([data.id, op, body]) : '';
  if (key && pending.has(key)) return false;
  if (key) pending.add(key);
  try {
    const payload = payment ? { requestId: requestKey(), ...body, op } : { ...body, op };
    const resident = data.id;
    const result = await api('action', payload).catch(error => {
      // Only retry transport failures when this server can recognise a replay.
      if (!payment || !data.receiptsEnabled || data.id !== resident ||
          !(error instanceof TypeError || error?.name === 'TimeoutError')) throw error;
      return api('action', payload);
    });
    replace(result);
    if (note) alertTown(note);
    return true;
  } catch (e) {
    alertTown((e as Error).message);
    return false;
  } finally {
    if (key) pending.delete(key);
  }
}
export const colour = (id: string) => data.people.find((p) => p.id === id)?.tint || '#17696a';
export function isMuted(id: string) {
  return data.me?.mute.includes(id) || data.me?.block.includes(id);
}
export const personalSpace = (id: string, d: number) => data.me?.space && d < 1.6 && id !== scene.driver;
