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
  const across = Math.min(5.1, Math.max(2.14, (next.x - x) * t.s + (next.z - z) * t.c));
  next.x = x + along * t.c + across * t.s;
  next.z = z - along * t.s + across * t.c;
  next.y = t.y + height;
  return true;
}
export function berth(seat: number, reverse: boolean) {
  return {
    along: seat === 5 ? (reverse ? -6 : 6) : seat === 1 || seat === 3 ? -1.6 : 1.6,
    across: seat === 5 ? 0 : seat < 3 ? -0.94 : 0.94,
  };
}
