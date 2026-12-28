type Point = { x: number; y: number; z: number };
// Game yaw zero looks north (-Z). Reject targets behind, above or below the player.
export function inReach(a: Point, yaw: number, b: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    distance = Math.hypot(dx, dz);
  return (
    distance <= 1.65 &&
    Math.abs(b.y - a.y) < 0.85 &&
    (distance < 0.86 || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > distance * 0.45)
  );
}

// Remove only the component heading into a neighbour. Preserve sideways and
// retreat motion, even if two simultaneous arrivals started in the same spot.
export function slidePast(p: Point, step: Point, other: Point, radius = 0.77) {
  if (Math.abs(p.y - other.y) > 0.85) return;
  const dx = p.x - other.x,
    dz = p.z - other.z,
    d = Math.hypot(dx, dz);
  if (d < 0.001 || d > radius + Math.hypot(step.x, step.z)) return;
  const inward = -(step.x * dx + step.z * dz) / d;
  const correction = inward - Math.max(0, d - radius);
  if (correction > 0) {
    step.x += (dx * correction) / d;
    step.z += (dz * correction) / d;
  }
}
