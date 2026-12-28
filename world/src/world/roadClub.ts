// Device-local driving progression. Never debit the resident's town wallet.
export const depots = [
  { x: 168, z: -15, name: 'Central' },
  { x: -345, z: -15, name: 'Market Road' },
];
export const nearest = (x: number, z: number) =>
  depots.map((d) => ({ ...d, distance: Math.hypot(x - d.x, z - d.z) })).sort((a, b) => a.distance - b.distance)[0];
export const fresh = () => ({ fuel: 100, damage: 0, heat: 0, flat: false, insured: false, claim: 0 });
export type Motor = ReturnType<typeof fresh>;
export const profile = () => ({
  points: 160,
  licence: false,
  exam: -1,
  ev: false,
  paint: '#06b6ae',
  depot: '',
  level: 0,
  caseAt: 0,
  motors: {} as Record<string, Motor>,
});
export type Profile = ReturnType<typeof profile>;
export const road = {
  key: '',
  data: profile(),
  kind: '',
  belt: true,
  brake: false,
  menu: false,
  slip: 0,
  shock: null as null | { elapsed: number; speed: number; side: number; reverse: boolean; pedestrian?: boolean },
  bag: 0,
  lock: 0,
  camera: 0,
  saveIn: 0,
  incident: null as null | { x: number; y: number; z: number; yaw: number; at: number },
  remove: () => {},
  open: () => {},
};
export function loadDriver(id = 'guest') {
  const key = 'zity-road-v1:' + id;
  if (key !== road.key) {
    road.key = key;
    road.data = profile();
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      if (v?.motors && Number.isFinite(v.points)) road.data = { ...profile(), ...v };
    } catch {}
    road.camera = 0;
    road.incident = null;
  }
  return road.data;
}
export function save() {
  try {
    localStorage.setItem(road.key, JSON.stringify(road.data));
  } catch {
    return false;
  }
  return true;
}
export function motor(k = road.kind) {
  return (road.data.motors[k] ??= fresh());
}
export function impact(m: Motor, speed: number, belt: boolean) {
  const hit = Math.abs(speed),
    loss = Math.min(100 - m.damage, Math.round(Math.max(0, hit - 2) * 3));
  m.damage += loss;
  m.flat ||= hit >= 12;
  if (m.insured) m.claim = Math.min(24, m.claim + Math.floor(loss * 0.35));
  return { bag: hit >= 10, roll: hit >= 15, delay: hit >= 10 ? (belt ? 1.6 : 3) : 0.45, loss };
}
export function advanceMotor(m: Motor, dt: number, speed: number, wet: number, steer: number, brake: boolean) {
  const v = Math.abs(speed);
  m.fuel = Math.max(0, m.fuel - v * dt * 0.012);
  m.heat = Math.min(100, Math.max(0, m.heat + dt * (v > 11 ? 1 + m.damage * 0.07 : -5)));
  const drift = Math.min(1, Math.max(0, (v - 6) / 10)) * (wet * 0.48 + (brake ? 0.56 : 0.05));
  return steer * drift;
}
export function checkpoint(p: Profile, meters: number, violation: boolean) {
  if (violation) {
    p.points = Math.max(0, p.points - 10);
    p.exam = -1;
    return 'Speed camera · −10 pts';
  }
  if (p.exam < 0) return;
  p.exam += meters;
  if (p.exam >= 150) {
    p.licence = true;
    p.exam = -1;
    p.points += 40;
    return 'Road licence earned · +40 pts';
  }
}
export type Obstacle = { x: number; y: number; z: number };
export const treesByCell = new Map<string, Obstacle[]>();
export const hazards = new Map<Obstacle, 'Traffic' | 'Animal' | 'Pedestrian' | 'Garage'>();
export const pedestrianHits = new Map<Obstacle, (speed: number, direction: number) => void>();
export function contact(p: Obstacle, o: Obstacle, yaw: number, length: number, width: number, speed: number) {
  const x = o.x - p.x,
    z = o.z - p.z;
  if (Math.abs(x) > length + width + 2 || Math.abs(z) > length + width + 2 || Math.abs(o.y - p.y) > 1.8) return false;
  const along = (x * Math.cos(yaw) - z * Math.sin(yaw)) * Math.sign(speed);
  return along > 0 && along <= length && Math.abs(x * Math.sin(yaw) + z * Math.cos(yaw)) < width;
}
