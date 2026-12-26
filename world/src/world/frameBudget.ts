// Ignore a single loading hitch. Lower resolution after sustained pressure,
// then require longer stable headroom before restoring it.
export function frameBudget() {
  let elapsed = 0,
    frames = 0,
    healthy = 0,
    level = 0;
  return (dt: number, enabled: boolean) => {
    if (!enabled) {
      elapsed = frames = healthy = level = 0;
      return level;
    }
    elapsed += Math.min(dt, 0.5);
    frames++;
    if (elapsed < 2) return level;
    const fps = frames / elapsed;
    elapsed = frames = 0;
    healthy = fps > 50 ? healthy + 1 : 0;
    if (fps < 34) level = Math.min(2, level + 1);
    else if (healthy >= 5) {
      level = Math.max(0, level - 1);
      healthy = 0;
    }
    return level;
  };
}
