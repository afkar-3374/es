import { Vector3, type Camera } from 'three';
import { world } from '../world/state';
import { ui } from '../world/interact';
import { ride } from '../world/ride';
import { input } from '../player/input';
import { town, townTime } from './client';
import { ground } from './island';
import { site } from './rail.mjs';
import { railRide, atStation, currentTicket } from './metroRide';
import { plan, isTrain, seconds, type Run } from './timetable';

const key = () => 'zity:travel:1:' + (town().me?.id || 'guest');
const memory = new Map<string, number>();
export function balance() {
  const id = key();
  if (memory.has(id)) return memory.get(id)!;
  try {
    const n = Number(localStorage.getItem(id) ?? 4);
    return Number.isInteger(n) && n >= 0 && n <= 12 ? n : 4;
  } catch {
    return 4;
  }
}
export function credit(change: number) {
  const n = Math.min(12, balance() + change);
  if (n < 0) return false;
  memory.set(key(), n);
  try {
    localStorage.setItem(key(), String(n));
  } catch {}
  return true;
}
export function announce(text: string) {
  ui.toast(text);
  if (railRide.voice && 'speechSynthesis' in window) {
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = 'en-IN';
    window.speechSynthesis.speak(msg);
  }
}
export function walking() {
  return { standing: false, offset: 0, target: 0, turn: 0 };
}
export const aisle = walking();
export function pace(dt: number, limit: number) {
  if (!aisle.standing) return;
  const cap = (value: number) => Math.max(-limit, Math.min(limit, value));
  if (input.forward) aisle.target = cap(aisle.offset + input.forward);
  const delta = Math.max(-dt * 3.7, Math.min(dt * 3.7, aisle.target - aisle.offset));
  aisle.offset = cap(aisle.offset + delta);
  if (delta) aisle.turn = delta < 0 ? Math.PI : 0;
}
function create(run: Run) {
  const path = plan(run.s);
  return { run, path, point: path(0), phase: '', rest: false, started: townTime(), until: run.end + 1400 };
}
export const regionalRide: { current: ReturnType<typeof create> | null } = { current: null };
export function boardRegional(run: Run) {
  if (
    !atStation(run.s.from) ||
    currentTicket() ||
    regionalRide.current ||
    world.seat ||
    run.depart <= townTime() ||
    !credit(-1)
  )
    return false;
  const d = site(run.s.to),
    journey = create(run);
  regionalRide.current = journey;
  Object.assign(aisle, walking());
  ride.view = isTrain(run.s) ? 'seat' : 'chase';
  const { x, y, z, yaw } = journey.point;
  world.seat = {
    transit: true,
    service: 'Regional',
    arrival: d,
    departure: run.depart,
    eye: new Vector3(x, y + 1.7, z),
    anchor: new Vector3(x, y, z),
    standAt: new Vector3(d.x, ground(d.x, d.z) + 0.1, d.z),
    yaw,
    requestExit: () => {
      if (regionalRide.current !== journey || !world.seat) return;
      if (townTime() < run.depart) {
        const a = site(run.s.from);
        world.seat.standAt.set(a.x, ground(a.x, a.z) + 0.1, a.z);
        world.seat.arrival = a;
        credit(1);
        world.standRequest = true;
        regionalRide.current = null;
        announce('Trip cancelled · Card refunded');
      } else announce('Next stop · ' + d.name);
    },
  };
  ui.setSeated(true);
  return true;
}
export function advanceRegional(dt: number) {
  const r = regionalRide.current,
    seat = world.seat;
  if (!r) return;
  if (!seat || seat.service !== 'Regional') {
    regionalRide.current = null;
    return;
  }
  const { run } = r,
    { s, depart, end } = run,
    now = townTime();
  const train = isTrain(s),
    dest = site(s.to).name;
  if (now >= r.until) {
    world.standRequest = true;
    regionalRide.current = null;
    announce('Welcome to ' + dest);
    return;
  }
  const phase =
    now < depart
      ? run.relief
        ? 'Breakdown · Replacement bus'
        : run.delay
          ? 'Delayed 5s'
          : 'Boarding'
      : now < end - 3500
        ? 'Next'
        : now < end
          ? 'Arriving'
          : 'Exit';
  if (r.phase !== phase) {
    r.phase = phase;
    announce(phase + ' · ' + dest);
  }
  const time = seconds(now < depart ? depart : end, now);
  const label = document.getElementById('regional-status');
  const text = s.code + ' · ' + phase + ' · ' + dest + ' · ' + time + 's';
  if (label && label.textContent !== text) label.textContent = text;
  const exit = document.getElementById('metro-exit');
  if (exit) exit.textContent = now < depart ? 'Cancel & refund' : 'Stop at ' + dest;
  const point = (r.point = r.path((now - depart) / s.duration));
  const { x, y, z, yaw } = point;
  if (train) pace(Math.min(dt, 0.1), 9.5);
  const offset = aisle.standing ? aisle.offset : 5.53;
  const cross = aisle.standing ? 0 : -0.96;
  const along = train ? offset : 0;
  const across = train ? cross : 0;
  seat.anchor!.set(
    x - along * Math.sin(yaw) + across * Math.cos(yaw),
    y + (train ? 0.38 : 1),
    z - along * Math.cos(yaw) - across * Math.sin(yaw),
  );
  seat.eye.copy(seat.anchor!);
  if (s.mode === 'Island ferry') seat.eye.y += 1.08;
  seat.eye.y += train ? (aisle.standing ? 1.52 : r.rest ? 0.63 : 1.16) : 0.78;
  seat.yaw = yaw + (aisle.standing ? aisle.turn : train ? (r.rest ? -1.52 : 1.16) : 0);
  if (train && !aisle.standing && !r.rest) {
    seat.eye.x += 0.52 * Math.cos(yaw);
    seat.eye.z -= 0.52 * Math.sin(yaw);
    seat.eye.y += 0.68;
  }
}
export function regionalCamera(camera: Camera) {
  const r = regionalRide.current,
    seat = world.seat;
  if (!r || seat?.service !== 'Regional') return false;
  const { x, y, z, yaw } = r.point;
  if (ride.view === 'seat' && r.run.s.mode === 'Passenger flight') {
    camera.position.set(x - Math.sin(yaw) * 10.5, y + 2.3, z - Math.cos(yaw) * 10.5);
    camera.rotation.set(-0.15, yaw, 0, 'YXZ');
  } else if (ride.view === 'seat') {
    camera.position.copy(seat.eye);
    camera.rotation.set(r.rest ? 0.24 : -0.075, seat.yaw, 0, 'YXZ');
  } else {
    const train = isTrain(r.run.s),
      air = r.run.s.mode === 'Passenger flight';
    const side = train ? 2.59 : r.run.s.mode === 'Island ferry' ? -7 : ride.view === 'high' ? 12 : 4;
    const back = train ? 12 : air ? 25 : 14;
    camera.position.set(
      x + Math.sin(yaw) * back + Math.cos(yaw) * side,
      y + (train ? 3.3 : ride.view === 'high' ? 16 : air || r.run.s.mode === 'Island ferry' ? 8 : 5),
      z + Math.cos(yaw) * back - Math.sin(yaw) * side,
    );
    camera.lookAt(x, y + 1.4, z);
  }
  return true;
}
