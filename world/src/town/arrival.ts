import { nearestRoad } from '../world/cab';
import { isWater, loadTile, tileKey, loadMeta } from '../world/map';

// Resolve a district pin to a dry roadside, checking map footprints in their local decimetre frame.
export async function roadside(px: number, pz: number) {
  const meta = await loadMeta();
  if (!meta || !Number.isFinite(px) || !Number.isFinite(pz)) return;
  const road = await nearestRoad(px, pz);
  if (!road) return;
  for (const step of [0, 4, -4, 8, -8, 12, -12, 18, -18, 25, -25, 35, -35])
    for (const offset of [3.2, -3.2, 1.4, -1.4, 0]) {
      const x = Math.round((road.x + road.dx * step + road.dz * offset) * 10) / 10;
      const z = Math.round((road.z + road.dz * step - road.dx * offset) * 10) / 10;
      const tile = await loadTile(tileKey(x, z));
      if (!tile || isWater(x, z)) continue;
      const blocked = tile.data.o.some(([cx, cz, hx, hz, a]) => {
        const dx = (x - tile.i * meta.tile) * 10 - cx,
          dz = (z - tile.j * meta.tile) * 10 - cz;
        return Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) < hx + 6 && Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) < hz + 6;
      });
      if (!blocked) return { x, z, yaw: Number(Math.atan2(x - px, z - pz).toFixed(4)) };
    }
}
