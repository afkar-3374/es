import { isOnline, onlinePlayers } from '../net/net';
import { api, scene, town, alertTown } from './client';
import { travel } from './travel';
import { dry, limit, ground } from './island';
function allowed(id: string) {
  const p = town().me;
  return (
    !scene.room &&
    !scene.preview &&
    !p?.block.includes(id) &&
    !p?.mute.includes(id) &&
    isOnline(id) &&
    onlinePlayers().some((v) => v.id === id)
  );
}
function land(x: number, z: number) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.max(Math.abs(x), Math.abs(z)) > limit - 5) return;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      xx = x + 2.6 * Math.sin(angle),
      zz = z + 2.6 * Math.cos(angle);
    if (dry(xx, zz)) {
      void travel(xx, zz, 0, undefined, angle);
      return;
    }
  }
  alertTown('No dry landing here. Try again on shore.');
}
export async function findPlayer(id: string) {
  if (!allowed(id)) return alertTown('Player unavailable.');
  try {
    const p = await api('find', { to: id });
    if (!allowed(id)) return;
    if (Math.abs(ground(p.x, p.z) - p.y) > 2.5) return alertTown('Meet at street level first.');
    land(p.x, p.z);
  } catch (e) {
    alertTown((e as Error).message);
  }
}
