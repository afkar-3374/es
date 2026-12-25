import overlay from './highways.json';
import { groundAt, loadedTile, tileKey } from './map';
type Profile = [number, number, number, number[]];
export const profiles = overlay.roads as unknown as Record<string, Profile>;

// Only road arrivals opt into this lookup. Walking beneath a bridge stays at ground level.
export function roadHeight(x: number, z: number) {
  const tile = loadedTile(tileKey(x, z));
  let height = groundAt(x, z),
    best = Infinity;
  if (!tile) return height;
  tile.data.b.forEach((r, index) => {
    const levels = profiles[tile.key + ':' + index]?.[3];
    if (!levels?.length) return;
    let k = 0;
    for (let j = 5; j < r.length; j += 2) {
      const ax = r[j - 2] / 10 + tile.i * 1000,
        az = r[j - 1] / 10 + tile.j * 1000;
      const dx = r[j] / 10 + tile.i * 1000 - ax,
        dz = r[j + 1] / 10 + tile.j * 1000 - az;
      const n = Math.ceil(Math.hypot(dx, dz) / 6);
      if (!n) continue;
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - ax - f * dx, z - az - f * dz);
      if (d < best && d < r[1] / 2) {
        const i = Math.min(n - 1, Math.floor(f * n)),
          t = f * n - i;
        const y = levels[k + i] * (1 - t) + levels[k + i + 1] * t;
        if (Number.isFinite(y)) {
          height = Math.max(groundAt(x, z), y);
          best = d;
        }
      }
      k += n;
    }
  });
  return height;
}
