import stops from './stops.json';
import { findRoute, type Route } from '../world/cab';
import { phone, alertTown, scene, town, action } from './client';
import { travel, dist } from './travel';
import { inBay } from './bayLayout';
import { world } from '../world/state';
import { ui } from '../world/interact';
import { sfx } from '../game/sfx';

export { stops };
export type Stop = (typeof stops)[number];
export const guide = { target: null as Stop | null, road: null as Route | null, request: 0, nearest: 0 };
export function clearGuide() {
  guide.request++;
  guide.target = null;
  guide.road = null;
  guide.nearest = 0;
}
export const metres = (d: number) => (d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km');
export function nearby() {
  if (scene.room || inBay(world.player.z,world.player.x)) return;
  return stops.find((s) => dist(s) < 38);
}
export async function navigate(stop: Stop) {
  if (inBay(world.player.z,world.player.x) || scene.room) {
    alertTown('Start your road trip outside in Kasaragod.');
    return;
  }
  clearGuide();
  const request = guide.request;
  guide.target = stop;
  phone('');
  try {
    const road = await findRoute(world.player.x, world.player.z, stop.x, stop.z);
    if (request !== guide.request) return;
    guide.road = road;
    alertTown(road ? 'Follow the blue road on your map.' : 'Follow the compass to the stop.');
  } catch {
    if (guide.request === request) alertTown('Road data unavailable. Follow the compass.');
  }
}
export async function goStop(stop: Stop) {
  clearGuide();
  await travel(stop.x, stop.z, 0, undefined, stop.yaw);
}
export function activity(stop: Stop) {
  const game = stop.activity;
  if (game === 'Chaya') {
    ui.takeDrink({ kind: 'chai', emoji: '☕', sipsLeft: 4, from: 'cafe', name: 'Chaya' });
    phone('');
    return;
  }
  if (game === 'Photo walk') phone('Camera');
  else if (game === 'Market' || game === 'Events') phone(game);
  else phone('Play', undefined, game);
}
const key = 'es-kasaragod-passport';
let local: string[] = [];
try {
  const list = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(list)) local = list.filter((name) => stops.some((s) => s.name === name));
} catch {
  /* temporary visitor session */
}
export const passport = () => town().me?.tour ?? (town().me ? [] : local);
let busy = false;
export async function stamp(stop: Stop) {
  if (busy || nearby() !== stop || passport().includes(stop.name)) return;
  busy = true;
  try {
    if (town().me) {
      if (!(await action('checkin', { stop: stop.id }))) return;
    } else {
      local.push(stop.name);
      try {
        localStorage.setItem(key, JSON.stringify(local));
      } catch {
        /* memory only */
      }
    }
    sfx.sell();
    alertTown('★ ' + stop.name + ' • ' + passport().length + ' / ' + stops.length + ' stamps' + (town().me ? ' • +10 Spark Coins' : ''));
  } finally {
    busy = false;
  }
}
