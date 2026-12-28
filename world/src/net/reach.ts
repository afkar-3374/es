type Point = { x: number; y: number; z: number };
// Game yaw zero looks north (-Z). Reject targets behind, above or below the player.
export function inReach(a: Point, yaw: number, b: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    distance = Math.hypot(dx, dz);
  return (
    distance <= 1.65 &&
    Math.abs(b.y - a.y) < 0.85 &&
    (distance < 0.2 || -dx * Math.sin(yaw) - dz * Math.cos(yaw) > distance * 0.62)
  );
}
