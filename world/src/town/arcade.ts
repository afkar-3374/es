// A single bowling frame or three practice shots at the corner and side pockets.
export const pins = Array.from({ length: 10 }, (_, i) => {
  const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
  return { x: 120 + 19 * (i - (row * (row + 1)) / 2 - row / 2), y: 94 - row * 17 };
});
export const pockets = [18, 120, 222];
export function bowl(offset: number, remaining: number[]) {
  const fallen = new Set<number>();
  for (const n of remaining) {
    const p = pins[n];
    if (
      Math.abs(p.x - 120 - offset) < 18 ||
      remaining.some((m) => fallen.has(m) && pins[m].y > p.y && Math.hypot(pins[m].x - p.x, pins[m].y - p.y) < 21)
    )
      fallen.add(n);
  }
  return remaining.filter((i) => !fallen.has(i));
}
export function shot(round: number, aim: number) {
  const pocket = pockets[[0, 2, 1][round]];
  const x = 120 + (pocket - 120) / 2,
    y = 115;
  // Cue travels along a ray. At contact the object ball takes its normal component.
  const len = Math.hypot(aim, 198),
    dx = aim / len,
    dy = -198 / len;
  const along = (x - 120) * dx + (y - 214) * dy;
  const gap = (x - 120) * dy - (y - 214) * dx;
  const hit = Math.abs(gap) < 18;
  const travel = hit ? along - Math.sqrt(324 - gap * gap) : len;
  const cx = 120 + travel * dx,
    cy = 214 + travel * dy;
  const vx = (x - cx) / 18,
    vy = (y - cy) / 18;
  const distance = hit
    ? Math.min(
        vx > 0 ? (225 - x) / vx : vx < 0 ? (15 - x) / vx : Infinity,
        vy < 0 ? (16 - y) / vy : vy > 0 ? (222 - y) / vy : Infinity,
      )
    : 0;
  const ex = x + vx * distance,
    ey = y + vy * distance;
  return { x, y, cx, cy, ex, ey, pocket, hit, sunk: hit && Math.hypot(ex - pocket, ey - 16) < 13 };
}
