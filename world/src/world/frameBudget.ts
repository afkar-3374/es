// Ignore a single loading hitch. Lower resolution after sustained pressure,
// then require longer stable headroom before restoring it.
export function frameBudget() {
  let elapsed = 0,
    frames = 0,
    healthy = 0,
    level = 0;
  return (dt: number, enabled: boolean, fast = false) => {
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
    if (fps < (fast ? 44 : 34)) level = Math.min(2, level + 1);
    else if (healthy >= 5) {
      level = Math.max(0, level - 1);
      healthy = 0;
    }
    return level;
  };
}

// Start with sharp edges on small screens. Keep a pixel ceiling on larger
// displays and downshift only when actual frame times warrant it.
export function renderScale(width: number, height: number, base: number, fast: boolean, pressure: number) {
  const limit = Math.sqrt((fast ? 960000 : 1100000) / Math.max(1, width * height));
  const sharp = Math.min(base, limit);
  const step = fast ? [1, 0.85, 0.7] : [1, 0.84, 0.68];
  return sharp * step[pressure];
}
