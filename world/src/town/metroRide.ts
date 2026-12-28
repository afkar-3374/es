import { aisle, walking, pace } from './regional';
import { net } from '../net/net';
import { floorHeight } from './railGeometry';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { ride } from '../world/ride';
import { ui } from '../world/interact';
import { action, phone, town, townTime, scene } from './client';
import { ground } from './island';
import { site } from './rail.mjs';
import {
  trainAt,
  dwell,
  run,
  openAt,
  platformAt,
  journey,
  ticketRoute,
  type Booking,
  type Pass,
  type Leg,
} from './rail.mjs';
import { trackById, berth } from './railSpace';
let guest: Booking | undefined;
export const currentTicket = () => (town().me ? town().me?.railTicket : guest);
export const railRide = {
  queued: false,
  auto: false,
  syncedAfter: 0,
  boardedAt: 0,
  boarding: false,
  visitor: false,
  exitAt: '',
  voice: false,
  pass: null as Pass | null,
  link: '',
  last: '',
  busy: false,
};
export const railTime = () => Math.floor(townTime());
export async function reserve(from: string, to: string, driver: boolean) {
  railRide.queued = false;
  if (!town().me) {
    const legs = journey(from, to, railTime());
    if (!legs.length || driver) return false;
    guest = { driver: false, stops: [from, ...legs.map((l) => l.to)], links: legs.map((l) => l.id) };
    return true;
  }
  return action('railBook', { from, to, driver });
}
export function cancelBooking() {
  railRide.queued = false;
  guest = undefined;
  if (town().me) void action('railBook', { cancel: true });
}
export function queueTrain() {
  if (!currentTicket()) return;
  railRide.queued = !railRide.queued;
  phone('');
  ui.toast(railRide.queued ? 'Boarding automatically when the doors open' : 'Automatic boarding cancelled');
}
export function gatePosition(id: string) {
  const d = site(id);
  return { x: d.x + (['skyline', 'orbit', 'lantern'].includes(id) ? 1.6 : 3), z: d.z - (id === 'palm' ? 0 : 4) };
}
export function atStation(id: string, radius = 8) {
  const p = world.player,
    here = platformAt(p),
    d = gatePosition(id);
  if (scene.room || scene.driver || world.riding || world.seat || world.dismountAt || world.swimming) return false;
  if (here) return here.id === id;
  if (
    id === 'airport' &&
    Math.hypot(p.x - site(id).x, p.z - site(id).z + 24) < radius &&
    Math.abs(p.y - ground(p.x, p.z)) < 3
  )
    return true;
  const lift = id === 'market' ? [-600, 8] : id === 'central' ? [-24, 13.5] : null;
  if (lift && Math.abs(p.y) < 3 && Math.hypot(p.x - lift[0], p.z - lift[1]) < Math.min(radius, 7)) return true;
  return Math.hypot(p.x - d.x, p.z - d.z) < radius && Math.abs(p.y - ground(d.x, d.z)) < 3;
}
export async function boardTrain() {
  const ticket = currentTicket(),
    at = platformAt(world.player);
  if (!at || !ticket || !atStation(at.id) || ticket.stops[0] !== at.id || ticket.links[0] !== at.t.id) return;
  if (railRide.boarding) return;
  const now = railTime();
  if (!openAt(at.t, at.id, now) || ticketRoute(ticket, now)[0].depart - now < 1300) {
    railRide.queued = true;
    phone('');
    return;
  }
  railRide.queued = false;
  const visitor = !town().me;
  let pass: Pass | undefined;
  if (visitor) {
    pass = { legs: ticketRoute(ticket, now), seat: 3, stage: 0 };
    guest = undefined;
  } else {
    railRide.boarding = true;
    try {
      if (!(await action('metro', { from: at.id, link: at.t.id }))) return;
      pass = town().me?.metro;
    } finally {
      railRide.boarding = false;
    }
  }
  if (!pass) return;
  Object.assign(aisle, walking());
  railRide.boardedAt = railTime();
  railRide.visitor = visitor;
  const driver = ticket.driver;
  railRide.exitAt = '';
  const dest = site(at.id);
  railRide.pass = pass;
  railRide.last = '';
  world.swimming = world.diving = false;
  ride.view = driver ? 'seat' : 'chase';
  world.seat = {
    transit: true,
    requestExit,
    service: 'Zity Metro',
    eye: new Vector3(),
    anchor: new Vector3(),
    yaw: 0,
    arrival: dest,
    standAt: new Vector3(dest.x, ground(dest.x, dest.z) + 0.1, dest.z),
    transport: { kind: 'bus', height: 1.55, color: '#13b5b3', speed: 0 },
  };
  advanceMetro();
  ui.setSeated(true);
  phone('');
}
export async function cabControl() {
  const pass = railRide.pass;
  if (!pass || pass.seat !== 5 || railRide.busy) return;
  railRide.busy = true;
  const stage = pass.stage;
  try {
    if (
      await action(
        'cab',
        { depart: pass.legs[0].depart, stage },
        ['Dispatch confirmed', 'Brakes applied', 'Driver pay · +35 coins'][stage],
      )
    )
      pass.stage = stage + 1;
  } finally {
    railRide.busy = false;
  }
}
function requestExit() {
  const pass = railRide.pass;
  if (!pass) return;
  const now = railTime(),
    leg = pass.legs.find((l) => l.end > now);
  if (!leg) return;
  if (now < leg.depart - 850) {
    leaveAt(leg, leg.from);
    return;
  }
  railRide.exitAt = leg.to;
  ui.toast('Getting off at ' + site(leg.to).name);
}
function leaveAt(leg: Leg, id: string) {
  const seat = world.seat,
    pass = railRide.pass;
  if (!seat || !pass) return;
  const t = trackById(leg.id),
    u = id === t.a ? 0 : t.length;
  seat.standAt.set(t.x + u * t.c + 4 * t.s, t.y + floorHeight, t.z - u * t.s + 4 * t.c);
  seat.arrival = { yaw: t.yaw + (u ? 0.46 : -0.46), pitch: -0.045 };
  if (pass.seat === 5 && pass.stage === 2 && railTime() >= leg.end) void cabControl();
  else if (!railRide.visitor) void action('railExit', { depart: pass.legs[0].depart });
  ui.toast('Platform · ' + site(id).name);
  world.standRequest = true;
  railRide.pass = null;
  railRide.link = '';
  railRide.exitAt = '';
}
export function advanceMetro(dt = 0) {
  if (railRide.auto && !world.dismountAt) {
    railRide.auto = false;
    // The server checks the position sent by the live relay before billing.
    net.pulse();
    railRide.syncedAfter = railTime() + (town().me ? 850 : 0);
    railRide.queued = true;
  }
  if (railRide.queued && !railRide.boarding) {
    const at = platformAt(world.player),
      ticket = currentTicket();
    if (!ticket || !at || at.id !== ticket.stops[0] || at.t.id !== ticket.links[0] || !atStation(at.id))
      railRide.queued = false;
    else if (
      railTime() >= railRide.syncedAfter &&
      openAt(at.t, at.id, railTime()) &&
      ticketRoute(ticket, railTime())[0].depart - railTime() >= 1300
    )
      void boardTrain();
  }
  const seat = world.seat,
    pass = railRide.pass;
  if (!seat || seat.service !== 'Zity Metro' || !pass) {
    railRide.pass = null;
    railRide.link = '';
    return;
  }
  const now = railTime();
  const last = pass.legs.find((l) => l.to === railRide.exitAt) ?? pass.legs.at(-1)!;
  if (now >= last.end + 2250) {
    if (pass.seat === 5 && railRide.busy) return;
    leaveAt(last, last.to);
    return;
  }
  const leg = pass.legs.find((l) => l.end + 2250 > now)!;
  const exit = document.getElementById('metro-exit');
  if (exit) {
    const text =
      now < leg.depart - 850
        ? 'Get off here'
        : (railRide.exitAt ? 'Stopping at ' : 'Get off at ') + site(leg.to).name;
    if (exit.textContent !== text) exit.textContent = text;
  }
  const track = trackById(leg.id),
    direction = leg.from === track.b ? -1 : 1;
  railRide.link = track.id;
  const time = now - leg.depart,
    driver = pass.seat === 5;
  const entered = leg === pass.legs[0] ? railRide.boardedAt : leg.depart - dwell + 3200;
  const waiting = now < entered;
  const { fraction } = trainAt(track, now);
  let { along, across } = berth(pass.seat, direction < 0);
  const standing = aisle.standing && !driver && now >= entered + 1450;
  if (standing) {
    pace(Math.min(dt, 0.1), 5);
    along = aisle.offset * direction;
    across = 0;
  }
  // Cross the threshold at the door, then move down the aisle to the assigned seat.
  const duration = Math.min(1450, leg.depart - entered - 890);
  const walk = duration > 0 ? Math.min(1, Math.max(0, (now - entered) / duration)) : 1;
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const through = smooth(Math.min(1, walk * 2));
  const settle = smooth(Math.max(0, walk * 2 - 1));
  const door = (along < 0 ? -1 : 1) * 4;
  let u =
    (waiting ? (direction === 1 ? 0 : track.length) : fraction * track.length) + door + (along - door) * settle;
  let v = 3.45 * (1 - through) + across * settle;
  // Disembark through an open doorway before changing platforms.
  const out = Math.min(1, Math.max(0, (now - leg.end - 850) / 1400));
  if (out) {
    const aisleStep = smooth(Math.min(1, out * 2));
    u += (door - along) * aisleStep;
    v = across * (1 - aisleStep) + 3.45 * smooth(Math.max(0, out * 2 - 1));
  }
  seat.anchor!.set(
    track.x + u * track.c + v * track.s,
    track.y + 0.27 + 0.38 * settle,
    track.z - u * track.s + v * track.c,
  );
  seat.eye.copy(seat.anchor!).y += standing ? 1.21 : 1.58 - 0.5 * settle;
  seat.aisle = -direction * across;
  seat.yaw = track.yaw - ((direction * Math.PI) / 2) * settle;
  if (standing) seat.yaw += aisle.turn;
  if (out) {
    seat.yaw += (track.yaw - direction * Math.PI - seat.yaw) * smooth(out);
    seat.eye.y += 0.14 * out;
  }
  seat.departure = leg.depart;
  seat.metro = walk < 1 || out > 0 ? undefined : track.id;
  seat.scale = 0.88;
  const dest = site(leg.to).name;
  const phase = waiting
    ? 'Platform · ' + site(leg.from).name
    : time < -1000
      ? 'Boarding'
      : time < 0
        ? 'Doors closing'
        : time >= run
          ? last === leg
            ? 'Getting off'
            : 'Changing trains'
          : time < run - 4000
            ? 'Next · ' + dest
            : 'Arriving · ' + dest;
  if (phase !== railRide.last) {
    ui.toast(track.name + ' · ' + phase);
    railRide.last = phase;
    if (railRide.voice && 'speechSynthesis' in window) {
      const call = new SpeechSynthesisUtterance(phase.replace(' · ', ', '));
      call.lang = 'en-IN';
      window.speechSynthesis.speak(call);
    }
  }
  const label = document.getElementById('metro-status');
  if (label) {
    const text =
      track.name +
      ' · ' +
      phase +
      ' · ' +
      Math.max(0, Math.ceil((time < 0 ? -time : run - time) / 1000)) +
      's' +
      (driver ? '' : standing ? ' · Standing' : ' · Seat ' + pass.seat);
    if (label.textContent !== text) label.textContent = text;
  }
  const button = document.getElementById('metro-cab') as HTMLButtonElement | null;
  if (button) {
    const active =
      (pass.stage === 0 && time >= -dwell && time < 0) || (pass.stage === 1 && time >= run / 2 && time < run);
    button.disabled = !active || railRide.busy;
    const prompt =
      pass.stage === 2
        ? 'Brake set'
        : active
          ? pass.stage
            ? 'Brake'
            : 'Dispatch'
          : pass.stage === 0 && time >= 0
            ? 'Auto · missed dispatch'
            : pass.stage
              ? 'Brake in ' + Math.ceil((run / 2 - time) / 1000) + 's'
              : 'Await train';
    if (button.textContent !== prompt) button.textContent = prompt;
  }
}
