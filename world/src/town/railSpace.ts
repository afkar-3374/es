import { site } from './island';
import { links } from './rail.mjs';
export const tracks = links.map((link) => {
  const a = site(link.a),
    b = site(link.b),
    high = link.y > 0;
  const yaw = high ? 0 : Math.atan2(a.z - b.z, b.x - a.x),
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const length = high ? 576 : Math.hypot(b.x - a.x, b.z - a.z) - 60;
  const x = high ? -600 : a.x + 30 * c,
    z = high ? 0 : a.z - 30 * s;
  return { ...link, x, z, yaw, c, s, length };
});
export type Track = (typeof tracks)[number];
export const trackById = (id: string) => tracks.find((t) => t.id === id)!;
export const platforms = tracks.flatMap((t) =>
  [t.a, t.b].map((id) => {
    const u = id === t.a ? 0 : t.length;
    return { t, id, u, x: t.x + u * t.c, z: t.z - u * t.s };
  }),
);
export function platformAt(p: { x: number; y: number; z: number }) {
  if (p.y > -20 && Math.abs(p.y - 12) > 0.6) return;
  return platforms.find(
    ({ t, x, z }) =>
      Math.abs(p.y - t.y) < 0.6 &&
      Math.abs((p.x - x) * t.c - (p.z - z) * t.s) < 12 &&
      Math.abs((p.x - x) * t.s + (p.z - z) * t.c - 4) < 2.6,
  );
}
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
