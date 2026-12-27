import { world } from '../world/state';
import { alertTown, scene } from './client';
export const counter = { x: -618, z: -17 },
  dogSpot = { x: -622, z: -10 },
  heroSpot = { x: -3, z: 10 };
export const rescue = { started: false, found: false, happyUntil: 0 };
export function near(p: { x: number; z: number }, range = 6) {
  return !scene.room && Math.hypot(world.player.x - p.x, world.player.z - p.z) < range;
}
export function pet() {
  if (!near(dogSpot)) return alertTown('Find Kuttu beside the chaya stall.');
  rescue.happyUntil = performance.now() + 6500;
  if (rescue.started) rescue.found = true;
  alertTown(rescue.found ? 'Kuttu is safe! Tell Veyil at Central.' : 'Kuttu wags his tail!');
}
