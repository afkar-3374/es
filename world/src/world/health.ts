// Local simulation. Health never debits a resident's wallet.
export const freshHealth = () => ({
  hp: 100,
  energy: 100,
  food: 100,
  water: 100,
  sleep: 100,
  air: 100,
  exposure: 0,
  casual: true,
  cause: '',
  injured: 0,
  aid: 0,
  rest: 0,
  winded: false,
  down: 0,
  sos: '',
  help: '',
  helpUntil: 0,
  open: false,
  running: false,
});
export type Health = ReturnType<typeof freshHealth>;
export const health = freshHealth();
export function hurt(h: Health, amount: number, cause: string) {
  if (amount <= 0 || !h.hp) return;
  h.hp = Math.max(0, h.hp - amount * (h.casual ? 0.45 : 1));
  h.cause = cause;
  if (amount >= 10) h.injured = Math.max(h.injured, Math.min(18, amount * 0.6));
  if (!h.hp) h.rest = 0;
}
export function recover(h: Health) {
  const casual = h.casual,
    open = h.open;
  Object.assign(h, freshHealth(), { casual, open });
}
export function aid(h: Health, assisted = false) {
  if (!assisted && (!h.hp || h.aid > 0 || h.hp >= 100)) return false;
  h.hp = Math.min(100, h.hp + (assisted ? 50 : 25));
  h.down = h.injured = 0;
  h.sos = '';
  h.aid = 30;
  h.cause = '';
  return true;
}
export function mobility(h: Health) {
  return !h.hp || h.rest || h.open ? 0 : (h.injured > 0 ? 0.62 : 1) * (h.winded ? 0.55 : 1);
}
export function advanceHealth(h: Health, dt: number, submerged: boolean, temp: number, sheltered: boolean) {
  const rate = h.casual ? 0.5 : 1;
  h.aid = Math.max(0, h.aid - dt);
  h.injured = Math.max(0, h.injured - dt);
  if (!h.hp) {
    h.down += dt;
    return;
  }
  if (h.rest > 0) {
    h.rest = Math.max(0, h.rest - dt);
    h.sleep = Math.min(100, h.sleep + 18 * dt);
    h.hp = Math.min(100, h.hp + 2 * dt);
  } else h.sleep = Math.max(0, h.sleep - 0.045 * dt * rate);
  h.food = Math.max(0, h.food - (h.running ? 0.16 : 0.065) * dt * rate);
  h.water = Math.max(0, h.water - (h.running ? 0.26 : 0.1) * dt * rate);
  h.energy = Math.min(100, Math.max(0, h.energy + dt * (h.running && !h.winded ? -5 * rate : h.sleep ? 6 : 1)));
  if (!h.energy) h.winded = true;
  if (h.energy >= 35) h.winded = false;
  h.air = Math.min(100, Math.max(0, h.air + dt * (submerged ? -5 * rate : 25)));
  const change =
    sheltered || (temp >= 10 && temp <= 34)
      ? -Math.sign(h.exposure) * Math.min(Math.abs(h.exposure), dt * 6)
      : (temp > 34 ? 1 : -1) * rate * dt;
  h.exposure = Math.max(-100, Math.min(100, h.exposure + change));
  if (!h.air) hurt(h, 12 * dt, 'Drowning');
  else if (Math.abs(h.exposure) >= 99) hurt(h, dt, temp > 34 ? 'Heat' : 'Cold');
  else if (!h.food || !h.water || !h.sleep) hurt(h, 0.7 * dt, 'Exhaustion');
}
export const er = { x: 147, z: -15 };
export const drillSite = { x: 135, z: -15 };
export const drills = ['Fire', 'Flood', 'Landslide', 'Missing person'] as const;
export type Drill = (typeof drills)[number];
export const response = {
  call: null as null | { x: number; y: number; z: number; yaw: number; kind: 'ambulance' | 'heli'; time: number },
  treatment: 0,
  drill: null as null | { kind: Drill; time: number; power: number; safe: boolean },
  completed: 0,
};
export function crashPose(t: number, speed: number, side: number, reverse: boolean, h: number, w: number) {
  const strength = Math.min(1, speed / 15),
    u = Math.min(1, t / (speed >= 15 ? 1.5 : speed >= 10 ? 1.25 : 0.45));
  const wave = Math.sin(Math.PI * u),
    decay = Math.exp(-4 * u) * (1 - u);
  const roll =
    speed >= 15 ? side * 2 * Math.PI * u * u * (3 - 2 * u) : side * strength * 0.35 * Math.sin(u * 9) * decay;
  const pitch = (reverse ? 1 : -1) * strength * 0.48 * Math.sin(u * 12) * decay;
  const lift =
    Math.abs(Math.sin(roll)) * w + (1 - Math.cos(roll)) * h + strength * wave * wave * (speed >= 15 ? 0.48 : 0.08);
  return {
    roll,
    pitch,
    lift,
    recoil: (reverse ? 1 : -1) * strength * Math.sin(u * 8) * decay * 0.9,
    twist: side * strength * wave * decay * 0.65,
  };
}
