import {health,aid} from '../world/health';
import {inReach} from './reach';
import {aisle,regionalRide} from '../town/regional';
import {railRide} from '../town/metroRide';
import { visitorRelease, town, scene, isMuted } from '../town/client';
import { connect } from '../town/transport';
import { useSyncExternalStore } from 'react';
import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import { CHANNEL, REALTIME_KEY, REALTIME_URL } from './config';
import { world } from '../world/state';
import type { VehicleKind } from '../world/vehicleModels';

/*
 * Players share a single town. The relay filters positions by room, distance and consent.
 * Distant players without a shared location only appear in the online count.
 * Chat goes over the same channel. Nothing is stored anywhere.
 */

// (new looks go on the end: everyone in town refers to a look by its place in this list)
export const LOOKS = ['rider', 'barista', 'receptionist', 'kurta', 'hoodie', 'jacket', 'salwar', 'dress'] as const;
// append only: other visitors' browsers match these by position in the list
export const KINDS: VehicleKind[] = ['bike', 'car', 'auto', 'cycle', 'heli','bus','boat','plane','yacht','jetski','jeep','truck','police','ambulance','fire'];

/** 0 walking, 1 sitting, 2 riding, 3 swimming */
export type Mode = 0 | 1 | 2 | 3;

export interface VehicleState {
  horse?:boolean;
  kind: VehicleKind;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  ridden: boolean;
}

export interface Peer {
  shared?:boolean;
  driver:string; service:string; departure:number; ticket:number; gesture:string; room:number; seatedScale:number; roll:number; walkAlong?:number; railFrom?:string; sos?:string;
  id: string;
  name: string;
  look: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: Mode;
  /** metres per second, from the last two updates (for the walk animation) */
  speed: number;
  vehicle: VehicleState | null;
  heard: number;
  bubble: { text: string; at: number } | null;
}

export interface ChatLine {
  id: number;
  from: string;
  name: string;
  text: string;
  mine: boolean;
  at: number;
}

export interface Profile {
  name: string;
  look: number;
  /** where in Kasaragod you start (a cab destination's name; none: the Electrosparkzz building) */
  start?: string;
}

const PROFILE_KEY = 'newbiee-world-profile';
const DEBUG = new URLSearchParams(location.search).has('debug');
const SEND_EVERY = 150; // ms
const HEARTBEAT = 2500;
const TIMEOUT = 10000;
export const MAX_CHAT = 160;

export const me = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), name: '', look: 0 };
const hidden = new Set<string>();
export const peers = new Map<string, Peer>();

/** Other parts (voice) hear about people coming and going, and about messages meant for them. */
export const hooks = {
  arrived: (_id: string) => {},
  left: (_id: string) => {},
  /** a message addressed to us over the town channel (voice call setup) */
  direct: (_from: string, _data: Record<string, unknown>) => {},
  /** the town game: someone's points, shown on the town board (live only, nothing stored) */
  score: (_id: string, _name: string, _points: number) => {},
  /** the town game: a trade offer or reply, sent to just one person */
  trade: (_from: string, _data: Record<string, unknown>) => {},
};

type Status = 'off' | 'connecting' | 'online' | 'offline';
let status = 'off' as Status;
let chat: ChatLine[] = [];
let roster: Peer[] = [];
// Remote presence is deliberately separate from drawable avatars and map coordinates.
const distant = new Map<string,{heard:number;room:number;name:string}>();
export function onlinePlayers(){
 const list=new Map<string,string>();
 const now=performance.now();
 for(const source of [peers,distant])for(const [id,p] of source){
   if(p.room===scene.room&&now-p.heard<TIMEOUT&&!hidden.has(id)&&!town().me?.block.includes(id))list.set(id,p.name);
 }
 return [...list].map(([id,name])=>({id,name}));
}
export const sharing = new Set<string>();
export const isOnline = (id:string) => peers.has(id) || distant.has(id);
export const onlineCount = () => peers.size + distant.size + 1;
let chatId = 0;
const listeners = new Set<() => void>();
const emit = () => {
  roster = [...peers.values()];
  listeners.forEach((l) => l());
};

/* ── Profile ─────────────────────────────────────────────────── */

export function loadProfile(): Profile {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null');
    if (saved && typeof saved.name === 'string') return { name: cleanName(saved.name) || randomName(), look: cleanLook(saved.look), start: typeof saved.start === 'string' ? saved.start : undefined };
  } catch {
    /* private window */
  }
  return { name: randomName(), look: Math.floor(Math.random() * LOOKS.length) };
}

function saveProfile(p: Profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
  } catch {
    /* fine */
  }
}

function randomName() {
  const names = ['Mango', 'Kingfisher', 'Monsoon', 'Coconut', 'Jasmine', 'Pepper', 'Cardamom', 'Lotus', 'Sparky', 'Tamarind'];
  return `${names[Math.floor(Math.random() * names.length)]} ${10 + Math.floor(Math.random() * 90)}`;
}

/* ── Checking what arrives (anyone can send anything) ────────── */

const cleanText = (s: unknown, max: number) =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '')
        .trim()
        .slice(0, max)
    : '';
const cleanName = (s: unknown) => cleanText(s, 20);
const cleanLook = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1048575 ? n : 0);
const num = (n: unknown, lim = 90000) => (typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < lim ? n : null);
const cleanId = (s: unknown) => (typeof s === 'string' && /^[a-z0-9]{6,24}$/.test(s) ? s : null);
const cleanColor = (s: unknown) => (typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? s : '');

/* ── Sending ─────────────────────────────────────────────────── */

let client: RealtimeClient | null = null;
let channel: Pick<RealtimeChannel,'send'>|ReturnType<typeof connect>|null=null;
let host:ReturnType<typeof connect>|undefined
let last = { x: 0, y: 0, z: 0, yaw: 0, mode: -1, vx: 0, vz: 0, vyaw: 0, vr: false, hasV: false, at: 0 };
let timer = 0;
let lastChat = 0;

const r2 = (n: number) => Math.round(n * 100) / 100;

function currentVehicle(){
 const seat=world.seat;
 if(!seat?.transit)return world.vehicle;
 if(seat.service==='Zity Metro'||seat.service==='Regional')return null;
 const {x,y,z}=seat.eye,t=seat.transport!;
 return {kind:t.kind,color:t.color,x,y:y-t.height,z,yaw:seat.yaw+Math.PI/2,speed:Date.now()<seat.departure!?0:t.speed,ridden:true};
}
let strikeTarget:string|undefined;
export let findHidden=false
try{findHidden=localStorage.getItem('newbiee.noFind')==='yes'}catch{}
export function toggleFind(){
 findHidden=!findHidden
 try{localStorage.setItem('newbiee.noFind',findHidden?'yes':'no')}catch{}
 net.pulse()
}
let nextRecoil=0;
let lastGesture='';
function snapshot() {
  const p = world.avatar;
  const v = currentVehicle();
  return {
    i: me.id,
    sos:health.sos||undefined, help:performance.now()<health.helpUntil?health.help:undefined,
    joinable:!scene.room&&!scene.preview&&!world.indoors&&!world.freeCam&&!town().me?.space && !findHidden,
    room:scene.room,
    n: me.name,
    party:town().me?.adventure?.party||undefined,l: me.look, strikeTarget, gesture:performance.now()<scene.until?scene.gesture:"",
    p: [r2(p.x), r2(p.y), r2(p.z)],
    h: r2(world.seat?.yaw??world.heading),
    railFrom:world.seat?.metro?railRide.pass?.legs[0].from:undefined,
    walkAlong:aisle.standing && (world.seat?.metro||regionalRide.current)?r2(aisle.offset):undefined,
    service:world.seat?.metro??regionalRide.current?.run.s.code??world.seat?.attraction?.service,driver:scene.driver||undefined, departure:world.seat?.metro||regionalRide.current?world.seat?.departure:world.seat?.attraction?.start,ticket:world.seat?.metro?(railRide.chosen?railRide.chosen+5:railRide.pass?.seat):world.seat?.attraction?.seat,
    scale:world.seat?.scale, roll:world.seat?.roll,
    m: scene.driver?1:world.riding ? 2 : world.seat ? 1 : world.swimming ? 3 : 0,
    v: v ? [v.kind, v.color, r2(v.x), r2(v.y), r2(v.z), r2(v.yaw), r2(v.speed), v.ridden ? 1 : 0, ...('horse' in v&&v.horse?[1]:[])] : 0,
  };
}

function tick() {
  if (status !== 'online' || !channel) return;
  const now = performance.now();
  const p = world.avatar;
  const v = currentVehicle();
  const mode = world.swimming ? 3 : scene.driver?1:world.riding ? 2 : world.seat ? 1 : 0;
  const moved =
    Math.hypot(p.x - last.x, p.z - last.z) > 0.04 ||
    Math.abs(p.y - last.y) > 0.05 ||
    Math.abs(world.heading - last.yaw) > 0.04 ||
    mode !== last.mode ||
    !!v !== last.hasV ||
    (v && (Math.hypot(v.x - last.vx, v.z - last.vz) > 0.04 || Math.abs(v.yaw - last.vyaw) > 0.03 || v.ridden !== last.vr));
  const gesture=now<scene.until?scene.gesture:'';
  if (!moved && lastGesture===gesture && now - last.at < HEARTBEAT) return;
  lastGesture=gesture;
  last = { x: p.x, y: p.y, z: p.z, yaw: world.heading, mode, vx: v?.x ?? 0, vz: v?.z ?? 0, vyaw: v?.yaw ?? 0, vr: !!v?.ridden, hasV: !!v, at: now };
  channel.send({ type: 'broadcast', event: 's', payload: snapshot() });
  strikeTarget=undefined;
}

/* ── Receiving ───────────────────────────────────────────────── */

function onState(d: Record<string, unknown>) {
  const id = cleanId(d.i);
  if (!id || hidden.has(id)|| id === me.id) return;
  const room=Number(d.room)||0;
  if(room!==scene.room||town().me?.block.includes(id))return;
  const gesture=cleanText(d.gesture,14)
  const p = Array.isArray(d.p) ? d.p : [];
  const x = num(p[0]);
  const y = num(p[1], 4000);
  const z = num(p[2]);
  const yaw = num(d.h, 100);
  if (x === null || y === null || z === null || yaw === null) return;
  let vehicle: VehicleState | null = null;
  if (Array.isArray(d.v)) {
    const [k, c, vx, vy, vz, vyaw, sp, r] = d.v;
    if (KINDS.includes(k) && num(vx) !== null && num(vy, 4000) !== null && num(vz) !== null && num(vyaw, 100) !== null) {
      vehicle = { horse:k==='cycle'&&d.v[8]===1,kind: k, color: cleanColor(c), x: vx, y: vy, z: vz, yaw: vyaw, speed: num(sp, 100) ?? 0, ridden: r === 1 };
    }
  }
  const now = performance.now();
  const mode = (d.m === 1 || d.m === 2 || d.m === 3 ? d.m : 0) as Mode;
  const service=cleanText(d.service,32);
  const driver=cleanId(d.driver)??'';
  const departure=typeof d.departure==='number'&&Number.isSafeInteger(d.departure)?d.departure:0;
  const ticket=typeof d.ticket==='number'&&d.ticket>=1&&d.ticket<=15&&Number.isInteger(d.ticket)?d.ticket:0;
  const railFrom=cleanText(d.railFrom,32);
  const walkAlong=typeof d.walkAlong==='number' && Number.isFinite(d.walkAlong)&&Math.abs(d.walkAlong)<=9.5?d.walkAlong:undefined;
  const seatedScale=Math.max(.5,num(d.scale,1)??1),roll=num(d.roll,1.5)??0;
  const shared=d.shared===true;
  distant.delete(id);
  const known = peers.get(id);
  const sos=isMuted(id)?'':cleanText(d.sos,40);
  if(known && health.sos && d.help===health.sos && !isMuted(id) && !mode &&
    now-known.heard<4000 && Math.hypot(x-world.player.x,y-world.player.y,z-world.player.z)<4 &&
    Math.hypot(known.x-world.player.x,known.y-world.player.y,known.z-world.player.z)<4){
    aid(health,true);last.at=-Infinity;
    window.dispatchEvent(new Event('zity-assisted'));
  }
  if(known && d.strikeTarget===me.id && gesture==='Punch' && !mode && !known.mode &&
     now>=nextRecoil && now-known.heard<4000 && !isMuted(id) && !town().me?.space &&
     !world.riding && !world.seat && !world.swimming && !scene.driver && !world.freeCam &&
     inReach({x,y,z},yaw,world.player) && Math.hypot(known.x-world.player.x,known.z-world.player.z)<2.25 && Math.abs(known.y-world.player.y)<1){
    nextRecoil=now+1100;
    scene.gesture='Recoil';
    scene.until=now+520;
    last.at=-Infinity;
    tick();
  }
  const name = cleanName(d.n) || 'Guest';
  const look = cleanLook(d.l) | (d.party===true?1<<20:0);
  if (known) {
    const dt = Math.max((now - known.heard) / 1000, 0.05);
    known.speed = Math.min(Math.hypot(x - known.x, z - known.z) / dt, 12);
    const changed = known.shared!==shared || known.name !== name || known.look !== look||known.vehicle?.kind!==vehicle?.kind||known.vehicle?.color!==vehicle?.color||known.vehicle?.horse!==vehicle?.horse;
    Object.assign(known, { shared,room,driver,service,departure,ticket,seatedScale,roll,walkAlong,railFrom,sos,gesture,name, look, x, y, z, yaw, mode, vehicle, heard: now });
    if (changed) emit();
  } else {
    peers.set(id, { id,shared,room,driver,service,departure,ticket,seatedScale,roll,walkAlong,railFrom,sos,gesture,name, look, x, y, z, yaw, mode, speed: 0, vehicle, heard: now, bubble: null });
    // someone back after a short silence (a slow connection, a hidden tab) isn't new
    const away = lostAt.get(id);
    lostAt.delete(id);
    if (away === undefined || now - away > 120_000) addChat({ from: '', name: '', text: `${name} arrived in town 👋`, mine: false });
    emit();
    hooks.arrived(id);
  }
}

function addChat(line: Omit<ChatLine, 'id' | 'at'>) {
  chat = [...chat.slice(-39), { ...line, id: ++chatId, at: Date.now() }];
  listeners.forEach((l) => l());
}

function onChat(d: Record<string, unknown>) {
  const id = cleanId(d.i);
  const text = cleanText(d.t, MAX_CHAT);
  if (!id || hidden.has(id)|| id === me.id || isMuted(id)|| !text) return;
  const peer = peers.get(id);
  const name = peer?.name ?? (cleanName(d.n) || 'Guest');
  if (peer) peer.bubble = { text, at: performance.now() };
  addChat({ from: id, name, text, mine: false });
}

/** When people last went silent (dropped quietly), so their return isn't announced as an arrival. */
const lostAt = new Map<string, number>();

function drop(id: string, quietly = false) {
  const p = peers.get(id);
  if (!p) return;
  peers.delete(id);
  if (quietly) lostAt.set(id, performance.now());
  hooks.left(id);
  if (!quietly) addChat({ from: '', name: '', text: `${p.name} left`, mine: false });
  emit();
}

/* ── Public API ──────────────────────────────────────────────── */

export const net = {
  locationPacket:()=>({event:'s',payload:snapshot()}),
  /** Join the town under this name. */
  start(profile: Profile) {
    me.name = cleanName(profile.name) || randomName();
    me.look = cleanLook(profile.look);
    saveProfile({ name: me.name, look: me.look, start: profile.start });
    if (client||host) return;
    status = 'connecting';
    emit();
    if(town().id){
 me.id=town().id
 host=connect((event,d)=>{
 const from=cleanId(d.f??d.i)
 if(!from||from===me.id)return
 if(event==='sharing'){
   if(d.on)sharing.add(from);else sharing.delete(from);
   emit();
 }
 if(event==='presence'&&d.online===false)return;
 if(event==='presence'||event==='hide'){
   if(hidden.has(from)||town().me?.block.includes(from))return;
   const room=Number(d.room)||0;
   if(room!==scene.room)return;
   const first=!distant.has(from);
   distant.set(from,{heard:performance.now(),room,name:cleanName(d.n)||peers.get(from)?.name||distant.get(from)?.name||'Visitor'});
   if(peers.has(from))drop(from,true);
   else if(first)emit();
 }
 if(event==='bye'){
   sharing.delete(from);
   if(distant.delete(from))emit();
   drop(from);
 }
 if(event==='s')onState(d)
 if(event==='hi')last.at=0
 if(isMuted(from))return
 if(event==='c')onChat(d)
 if(event==='g')hooks.score(from,cleanName(d.n),Math.max(0,Number(d.p)||0))
 if(d.t===me.id&&d.d&&typeof d.d==='object'){
 if(event==='d'){
   const data=d.d as Record<string,unknown>;
   if(data.kind!=='meet-request'&&data.kind!=='meet-reply')hooks.direct(from,data);
 }
 if(event==='t')hooks.trade(from,d.d as Record<string,unknown>)
 }
 },(up)=>{status=up?'online':'connecting';last.at=0;
 if(!up){sharing.clear();distant.clear();for(const id of peers.keys())drop(id,true)}
 if(up)host?.send({event:'hi',payload:{}});emit()})
 channel=host
 }else if(!visitorRelease){
   status='offline';emit();return;
 }else{
 const realtime = client = new RealtimeClient(REALTIME_URL, { params: { apikey: REALTIME_KEY, eventsPerSecond: 20 } });
    const broadcast=channel = realtime.channel(CHANNEL, { config: { broadcast: { self: false, ack: false } } });
    broadcast
      .on('broadcast', { event: 's' }, ({ payload }) => onState(payload ?? {}))
      .on('broadcast', { event: 'c' }, ({ payload }) => onChat(payload ?? {}))
      .on('broadcast', { event: 'd' }, ({ payload }) => {
        const from = cleanId(payload?.f);
        if (from && from !== me.id && payload?.t === me.id && payload.d && typeof payload.d === 'object') hooks.direct(from, payload.d);
      })
      .on('broadcast', { event: 'g' }, ({ payload }) => {
        const id = cleanId(payload?.i);
        if (id && id !== me.id) hooks.score(id, String(payload?.n ?? '').slice(0, 20), Math.max(0, Math.floor(Number(payload?.p) || 0)));
      })
      .on('broadcast', { event: 't' }, ({ payload }) => {
        const from = cleanId(payload?.f);
        if (from && from !== me.id && payload?.t === me.id && payload.d && typeof payload.d === 'object') hooks.trade(from, payload.d);
      })
      .on('broadcast', { event: 'hi' }, () => {
        // someone new: tell them about us soon (spread out so we don't all answer at once)
        setTimeout(() => (last.at = 0), Math.random() * 600);
      })
      .on('broadcast', { event: 'bye' }, ({ payload }) => {
        const id = cleanId(payload?.i);
        if (id) drop(id);
      })
      .subscribe((s, err) => {
        if (DEBUG) console.warn('[town]', s, err?.message ?? '');
        if (s === 'SUBSCRIBED') {
          const first = status !== 'online' && chat.length === 0;
          status = 'online';
          last.at = 0;
          channel?.send({ type: 'broadcast', event: 'hi', payload: { i: me.id } });
          if (first) addChat({ from: '', name: '', text: `Welcome to town, ${me.name}! Say hi 👋`, mine: false });
        } else if (s === 'TIMED_OUT') {
          // a slow start (the town is still warming up): the client keeps trying
          status = 'connecting';
        } else if (s === 'CHANNEL_ERROR' || s === 'CLOSED') {
          status = 'offline';
        }
        emit();
      });
    }
    timer = window.setInterval(() => {
      if(town().me){me.name=town().me!.name;me.look=town().me!.look}
      tick();
      // forget people we haven't heard from in a while
      const now = performance.now();
      for(const [id,p] of distant)if(now-p.heard>TIMEOUT||p.room!==scene.room||town().me?.block.includes(id)){
        distant.delete(id);emit();
      }
      for (const p of peers.values()) if (now - p.heard > TIMEOUT||p.room!==scene.room||town().me?.block.includes(p.id)) drop(p.id, true);
    }, SEND_EVERY);
    const bye = () => channel?.send({ type: 'broadcast', event: 'bye', payload: { i: me.id } });
    window.addEventListener('pagehide', bye);
  },

  say(text: string) {
    const t = cleanText(text, MAX_CHAT);
    if (!t) return false;
    const now = performance.now();
    if (now - lastChat < 900) return false;
    lastChat = now;
    channel?.send({ type: 'broadcast', event: 'c', payload: { i: me.id, n: me.name, t } });
    world.bubble = { text: t, at: now };
    addChat({ from: me.id, name: me.name, text: t, mine: true });
    return true;
  },

  /** Send something to one person (everyone receives it; only they act on it). */
  direct(to: string, data: Record<string, unknown>) {
    if (status !== 'online') return false;
    channel?.send({ type: 'broadcast', event: 'd', payload: { f: me.id, t: to, d: data } });
    return true;
  },

  /** Tell the town your points (for the town board). */
  score(points: number) {
    if (status !== 'online') return false;
    channel?.send({ type: 'broadcast', event: 'g', payload: { i: me.id, n: me.name, p: Math.floor(points) } });
    return true;
  },

  /** A trade message to one person. */
  trade(to: string, data: Record<string, unknown>) {
    if (status !== 'online') return false;
    channel?.send({ type: 'broadcast', event: 't', payload: { f: me.id, t: to, d: data } });
    return true;
  },

  /** Who we are on the town channel (for the trade and the board). */
  me: () => ({ id: me.id, name: me.name }),

  hide(id:string){hidden.add(id);distant.delete(id);sharing.delete(id);drop(id,true);chat=chat.filter(m=>m.from!==id);emit()},
  strike(id?:string){strikeTarget=id},
  pulse(){last.at=-Infinity;tick();strikeTarget=undefined},
  stop() {
    window.clearInterval(timer);host?.close();
  },
};

export function useNet() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshotState()
  );
}

let cached: { status: Status; chat: ChatLine[]; roster: Peer[] } = { status, chat, roster };
function snapshotState() {
  if (cached.status !== status || cached.chat !== chat || cached.roster !== roster) cached = { status, chat, roster };
  return cached;
}
