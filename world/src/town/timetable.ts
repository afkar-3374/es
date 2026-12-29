import { connections, other, site, ticketRoute, trackById, dwell } from './rail.mjs';
import { drivingPath, route, ground } from './island.ts';
export type Mode =
  | 'Local bus'
  | 'Electric bus'
  | 'Passenger flight'
  | 'Island ferry'
  | 'Reef express'
  | 'Night sleeper';
export type Service = {
  mode: Mode;
  from: string;
  to: string;
  code: string;
  gate: string;
  period: number;
  duration: number;
  offset: number;
};
export const services: Service[] = [];
function connect(mode: Mode, path: string, code: string, gate: string, period: number, duration: number) {
  const stops = path.split(' ');
  for (let i = 1; i < stops.length; i++) {
    for (const reverse of [0, 1]) {
      services.push({
        mode,
        from: stops[i - 1 + reverse],
        to: stops[i - reverse],
        code: code + i + (reverse ? 'B' : 'A'),
        gate,
        period: period * 1000,
        duration: duration * 1000,
        offset: services.length * 3700,
      });
    }
  }
}
connect(
  'Local bus',
  'harbour fair beach fort hills forest falls adventure airport neon sports turbo',
  'B',
  'Bay 1',
  22,
  22,
);
connect('Local bus', 'market central palm valley turbo', 'L', 'Bay 2', 20, 21);
connect('Electric bus', 'harbour market central neon sports valley electro', 'E', 'Bay 3', 25, 27);
connect('Passenger flight', 'central airport harbour', 'Z', 'Gate A', 38, 32);
connect('Passenger flight', 'airport skyline', 'A', 'Gate B', 42, 36);
connect('Island ferry', 'harbour secret', 'F', 'Pier 1', 28, 31);
connect('Reef express', 'lantern secret electro', 'X', 'Rail 1', 30, 25);
connect('Reef express', 'harbour orbit skyline', 'R', 'Rail 1', 32, 24);
connect('Night sleeper', 'fort central airport', 'N', 'Rail 2', 40, 39);
connect('Island ferry', 'aurora electro', 'Q', 'Pier 2', 28, 34);
export const regional = (id: string) => services.filter((s) => s.from === id);
export const isTrain = (s: Service) => s.mode === 'Night sleeper' || s.mode === 'Reef express';
export function departure(s: Service, now: number) {
  // Stable trip IDs, including through the delay window. A failed bus is covered on the same route.
  let n = Math.floor((now - s.offset) / s.period);
  while (true) {
    const scheduled = n * s.period + s.offset;
    const relief = s.mode.endsWith('bus') && n % 6 === 0;
    const delay = relief ? 7000 : n % 5 === 0 ? 5000 : 0;
    const depart = scheduled + delay;
    if (depart > now + 1000) return { s, depart, end: depart + s.duration, delay, relief, scheduled };
    n++;
  }
}
export type Run = ReturnType<typeof departure>;
export function localBoard(id: string, now: number) {
  return connections(id)
    .map((l, i) => {
      const to = other(l, id);
      const leg = ticketRoute({ stops: [id, to], links: [l.id], driver: false }, now + 1300)[0];
      return {
        name: l.name,
        to,
        gate: 'P' + (i + 1),
        arrive: leg.depart - dwell,
        depart: leg.depart,
        end: leg.end,
        color: trackById(l.id).color,
      };
    })
    .sort((a, b) => a.depart - b.depart);
}
export const seconds = (t: number, now: number) => Math.max(0, Math.ceil((t - now) / 1000));
export function itinerary(s: Service) {
  const a = site(s.from),
    b = site(s.to);
  if (s.mode.endsWith('bus')) return drivingPath(route(s.from, s.to));
  if (s.mode === 'Island ferry') {
    if(s.code.startsWith('Q')){const course=[{x:1480,z:1940},{x:840,z:1950}];return s.from==='aurora'?course:course.reverse()}
    const line = [
      { x: -1660, z: 840 },
      { x: -1660, z: 1750 },
      { x: -1216, z: 1750 },
    ];
    return s.from === 'secret' ? line.reverse() : line;
  }
  return [a, b];
}
export function plan(s: Service) {
  const points = itinerary(s);
  let length = 0;
  const segments = points
    .slice(1)
    .map((end, i) => {
      const start = points[i],
        dx = end.x - start.x,
        dz = end.z - start.z,
        d = Math.hypot(dx, dz);
      length += d;
      return { start, dx, dz, d, end: length, yaw: Math.atan2(-dx, -dz) };
    })
    .filter((q) => q.d > 0.001);
  return (fraction: number) => {
    const f = Math.max(0, Math.min(1, fraction));
    const distance = length * f * f * (3 - 2 * f);
    const q = segments.find((q) => q.end >= distance) ?? segments.at(-1)!;
    const k = 1 - (q.end - distance) / q.d;
    const x = q.start.x + k * q.dx,
      z = q.start.z + k * q.dz;
    const y =
      s.mode === 'Island ferry'
        ? -0.65
        : s.mode === 'Passenger flight'
          ? 48 + Math.sin(f * Math.PI) * 175
          : isTrain(s)
            ? s.mode === 'Reef express'
              ? -92
              : -112
            : ground(x, z) + 0.12;
    return { x, y, z, yaw: q.yaw, distance, length };
  };
}
