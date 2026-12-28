function ease(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

// Seconds since contact. Rotate around the waist and lower the support height
// as the body turns sideways. Light contacts only cause a stagger.
export function reactionAt(speed: number, t: number) {
  const force = ease((speed - 4) / 7);
  const flight = 0.36 + 0.49 * force;
  const rise = ease((t - flight - 0.24 - 0.8 * force) / (0.56 + 0.74 * force));
  const turn = ease(t / flight);
  const bounce = Math.max(0, t - flight);
  const roll = (0.26 + force * 1.31) * (turn - 0.09 * Math.sin(18 * bounce) * Math.exp(-7 * bounce)) * (1 - rise);
  const height = 0.29 + 0.61 * Math.cos(roll) + force * 4.9 * t * Math.max(0, flight - t);
  return {
    distance: (0.48 + 3.2 * force) * (1 - Math.max(0, 1 - t / (flight + 0.24)) ** 2),
    height,
    roll,
    brace: ease(t / 0.12) * (1 - 0.65 * turn) * (1 - rise),
    tuck: (0.45 + 0.55 * force) * ease(t / 0.22) * (1 - rise * rise),
    recovered: rise === 1,
  };
}

export function approaching(x: number, z: number, yaw: number, speed: number) {
  const ahead = (x * Math.cos(yaw) - z * Math.sin(yaw)) * Math.sign(speed);
  return (
    Math.abs(speed) >= 3 &&
    ahead > 0 &&
    ahead < Math.min(12, 2 + Math.abs(speed) * 0.85) &&
    Math.abs(x * Math.sin(yaw) + z * Math.cos(yaw)) < 1.8
  );
}
