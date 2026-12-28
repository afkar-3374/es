import type { Resident, Calendar } from './population.ts';
import { DAY, IST } from './adventure.mjs';
import { plan, departure, services, type Service } from './timetable.ts';
import { carPose, carFor, journey, trackById } from './rail.mjs';
// Infer each journey from the clock. Distant trips need no mounted vehicle.
export function trip(r: Resident, c: Calendar) {
  if (r.mode === 'Walk' || c.weekend || c.festival) return;
  const returning = c.minutes >= 960;
  const start = returning ? 1010 + (r.id % 4) * 10 : 450 + (r.id % 5) * 6;
  if (c.minutes < start + 16 || c.minutes >= start + 25) return;
  const time = c.day * DAY - IST + (start + 17) * 60000;
  const from = returning ? r.work : r.home,
    to = returning ? r.home : r.work;
  if (r.mode === 'Metro') {
    const leg = journey(from, to, time)[0];
    if (!leg) return;
    const track = trackById(leg.id),
      car = carFor(track, from, leg.depart);
    return {
      r,
      depart: leg.depart - 7500,
      end: leg.end + 1500,
      service: leg.id,
      position: (ms: number) => {
        const across = ms < leg.depart ? Math.max(0, (leg.depart - ms - 4000) / 3500) * 3.4 : 0;
        const p = carPose(track, ms, car, -4, across);
        return {
          x: track.x + p.u * track.c + p.v * track.s,
          z: track.z - p.u * track.s + p.v * track.c,
          y: track.y + 0.28,
          yaw: track.yaw + p.turn + Math.PI,
        };
      },
    };
  }
  const bus = services.find((s) => s.from === from && s.to === to && s.mode.endsWith('bus'));
  const street: Service = bus ?? {
    from,
    to,
    code: 'Car',
    mode: 'Local bus',
    gate: '',
    period: 60000,
    offset: 0,
    duration: 60000,
  };
  const path = plan(street);
  const run =
    r.mode === 'Bus' ? departure(street, time) : { depart: time, end: time + (path(0).length / 12) * 1000 };
  return {
    r,
    depart: run.depart,
    end: run.end,
    service: street.code,
    position: (ms: number) => {
      const p = path((ms - run.depart) / (run.end - run.depart));
      return {
        x: p.x + Math.cos(p.yaw) * 2.1,
        z: p.z - Math.sin(p.yaw) * 2.1,
        y: p.y - 0.1,
        yaw: p.yaw + Math.PI / 2,
      };
    },
  };
}
