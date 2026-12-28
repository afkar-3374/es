import { floorHeight } from './railGeometry';
import { platformAt } from './rail.mjs';
export { tracks, trackById, platformAt, type Track } from './rail.mjs';
export function walkPlatform(
  next: { x: number; y: number; z: number },
  p: { x: number; y: number; z: number },
  height: number,
) {
  const platform = platformAt(p);
  if (!platform) return false;
  const { x, z, t } = platform;
  const along = Math.min(10.7, Math.max(-10.7, (next.x - x) * t.c - (next.z - z) * t.s));
  // Keep the capsule clear of bench fronts, kiosks and the back wall.
  const edge = Math.abs(along) > 4.65 ? 4.17 : 4.88;
  const across = Math.min(edge, Math.max(2.14, (next.x - x) * t.s + (next.z - z) * t.c));
  next.x = x + along * t.c + across * t.s;
  next.z = z - along * t.s + across * t.c;
  next.y = t.y + floorHeight + height;
  return true;
}
export function berth(seat: number, reverse: boolean) {
  if (seat >= 6 && seat <= 15) return { along: (((seat - 6) % 5) - 2) * 1.13, across: seat < 11 ? -0.97 : 0.97 };
  return {
    along: seat === 5 ? (reverse ? -6 : 6) : seat === 1 || seat === 3 ? -1.6 : 1.6,
    across: seat === 5 ? 0 : seat < 3 ? -0.94 : 0.94,
  };
}
