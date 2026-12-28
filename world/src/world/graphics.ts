const clip = (v: number, max: number) => Math.max(-max, Math.min(max, v));
export function suspension() {
  let speed = 0,
    roll = 0,
    pitch = 0,
    velocity = 0;
  return (dt: number, next: number, turn: number, active: boolean) => {
    const h = Math.min(0.06, Math.max(0.001, dt));
    const target = active ? clip(((next - speed) / h) * 0.003, 0.052) : 0;
    speed = next;
    velocity += ((target - pitch) * 115 - velocity * 15) * h;
    pitch += velocity * h;
    roll += ((active ? clip(turn * next * 0.006, 0.073) : 0) - roll) * (1 - Math.exp(-7 * h));
    return { pitch, roll };
  };
}

export function legStretch(height: number, rise: number, angle: number, lift: number) {
  const reach = height * Math.cos(angle);
  return 1 + clip((height + lift - rise - reach) / Math.max(0.08, reach), 0.26);
}

export const detail = { pressure: 0 };
export function streamRadius(pressure: number, touch: boolean) {
  return (touch && pressure >= 1) || pressure >= 2 ? 1 : 2;
}

export function spatial(dx: number, dz: number, yaw: number, radius: number) {
  const r = Math.hypot(dx, dz);
  return {
    pan: clip((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, r), 1),
    level: Math.max(0, 1 - r / radius) ** 2,
  };
}

export type Placement = { name: string; x: number; y: number; z: number; r: number };
export function audit(items: Placement[], ground: (x: number, z: number, y: number) => number) {
  const issues: string[] = [];
  const buckets = new Map<string, Placement[]>();
  for (const a of items) {
    const diff = a.y - ground(a.x, a.z, a.y);
    if (Math.abs(diff) > 0.45)
      issues.push(a.name + (diff > 0 ? ' floating ' : ' buried ') + diff.toFixed(2) + 'm');
    const x = Math.floor(a.x / 8),
      z = Math.floor(a.z / 8);
    // Base footprints in this survey have radius <= 4m.
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = z - 1; j <= z + 1; j++) {
        const near = buckets.get(i + ',' + j);
        if (near)
          for (const b of near)
            if (Math.abs(a.y - b.y) < 1 && Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r)
              issues.push(a.name + ' overlaps ' + b.name);
      }
    const key = x + ',' + z;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(a);
  }
  return issues;
}
