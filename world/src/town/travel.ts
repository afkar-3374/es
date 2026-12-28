import { roadHeight } from '../world/highway';
import { square } from './bayLayout';
import * as THREE from 'three';
import { action, alertTown, api, catalog, phone, plots, scene, town } from './client';
import { world } from '../world/state';
import { ground as groundAt, dry, centralWalk } from './island';
import { ui } from '../world/interact';
import { net, peers } from '../net/net';
import { voice } from '../net/voice';
export const ROOM_Y = 1600;
export { square };
export const here = () => ({ x: Math.round(world.player.x), z: Math.round(world.player.z) });
export const dist = (site: { x: number; z: number }) => Math.hypot(site.x - world.player.x, site.z - world.player.z);
export function travelAllowed() {
  if (world.riding || ui.get().riding || scene.driver || world.seat?.attraction || world.seat?.transit) {
    alertTown('Leave your ride first');
    return false;
  }
  return true;
}
export function move(x: number, y: number, z: number, yaw = 0, pitch = -0.04) {
  world.freeCam = null;
  world.swimming = false;
  world.diving=false;world.poolLap.start=0;
  if (world.seat) {
    world.seat = null;
    ui.setSeated(false);
  }
  world.dismountAt = new THREE.Vector3(x, y, z);
  world.arrivalYaw = yaw;
  world.arrivalPitch = pitch;
  net.pulse();
}
export async function travel(x: number, z: number, preview = 0, style = catalog.styles[0], yaw = 0, onRoad = false, pitch = -0.04) {
  if (!travelAllowed()) return;
  try {
    if (!dry(x,z)) throw Error('Outside Zity');
    if (scene.room) await api('enter', { plot: 0 });
    scene.room = 0;
    scene.preview = preview;
    scene.framingHome = !!preview;
    scene.previewStyle = style;
    move(x, (onRoad ? roadHeight(x, z) : groundAt(x, z)) + 0.35, z, yaw, pitch);
    phone('');
  } catch {
    alertTown('Could not load this address');
  }
}
// Stable slots separate simultaneous household arrivals. Prefer unoccupied floor
// space when a visitor or a returning resident finds their usual slot taken.
export function roomArrival(id: number) {
  const s = town(), h = s.homes.find(home => home.plot === id);
  const household = h ? [h.owner, ...(h.members ?? [])] : [];
  const slots = [-3.6, 3.6, -0.8, 0.8, -5.3, 5.3, -2.2, 2.2];
  const index = household.indexOf(s.id);
  const start = (index < 0 ? household.length : index) % slots.length;
  const people = [...peers.values()].filter(p => p.room === id);
  const z = 4.35;
  const x = [...slots.slice(start), ...slots.slice(0, start)].find(x =>
    people.every(p => Math.hypot(x - p.x, z - p.z) > 1.2)) ?? slots[start];
  return { x, z, yaw: Math.atan2(x, z) };
}
export async function visit(id: number) {
  if (!travelAllowed()) return;
  const h = town().homes.find((h) => h.plot === id);
  if (!h?.entry) {
    phone('Homes', id);
    return;
  }
  if (!(await action('visit', { plot: id }))) return;
  try {
    await api('enter', { plot: id });
    scene.room = id;
    scene.preview = 0;
    const spot = roomArrival(id);
    move(spot.x, ROOM_Y + 0.22, spot.z, spot.yaw);
    phone('');
  } catch (e) {
    alertTown((e as Error).message);
  }
}
export function outside(id: number, style?: string) {
  const lot = plots[id - 1];
  if (!lot) return;
  const z = lot.z + 10;
  return travel(lot.x, z, style ? id : 0, style, 0, false, 0.27);
}
export function socialTick() {
  const s = town(),
    now = Date.now();
  if (scene.preview && s.homes.some(h => h.plot === scene.preview)) {
    scene.preview = 0;
    scene.framingHome = false;
  }
  const call = s.calls.find((c) => c.active && c.until > now);
  const partner = call ? (call.from === s.id ? call.to : call.from) : '';
  if (partner !== scene.call) {
    voice.silence();
    scene.call = partner;
  }
  const ride = s.rides.find((c) => c.active && c.until > now && c.to === s.id);
  const driving = ride && peers.get(ride.from)?.vehicle?.ridden;
  if (scene.driver && (!driving || !ride)) {
    scene.driver = '';
    const x=world.player.x+2,z=world.player.z;
    world.swimming=!dry(x,z);
    move(x,world.swimming?-.66:groundAt(x,z)+.1,z);
    if (ride) void action('end', { id: ride.id, kind: 'rides' });
  }
  if (driving && !scene.room && !world.riding) scene.driver = ride.from;
  if (scene.room && !s.homes.some((h) => h.plot === scene.room && h.entry)) {
    scene.room = 0;
    void travel(centralWalk.x,centralWalk.z);
  }
}
