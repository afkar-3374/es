import { aisle, walking, pace } from './regional';
import { net } from '../net/net';
import { floorHeight } from './railGeometry';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { ride } from '../world/ride';
import { ui } from '../world/interact';
import { action, phone, town, townTime, scene } from './client';
import { ground } from './island';
import { gatePosition } from './stationSites';
export { gatePosition } from './stationSites';
import { site, doorAt as trainDoor } from './rail.mjs';
import {
  carFor,
  carPose,
  dwell,
  run,
  boardingStatus,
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
  frameTime: 0,
  centre: new Vector3(),
  heading: 0,
  direction: 1,
  motion: 0,
  entryDoor: 4,
  chosen: 0,
  choosing: false,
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
  if (!town().me) {
    const legs = journey(from, to, railTime());
    if (!legs.length || driver) return false;
    guest = { driver: false, stops: [from, ...legs.map((l) => l.to)], links: legs.map((l) => l.id) };
    return true;
  }
  return action('railBook', { from, to, driver });
}
export function cancelBooking() {
  guest = undefined;
  if (town().me) void action('railBook', { cancel: true });
}
export const doorAt = () => trainDoor(world.player);
export async function chooseSeat(spot: number) {
  const pass = railRide.pass,
    leg = pass?.legs[0];
  if (
    !pass ||
    !leg ||
    pass.seat === 5 ||
    railRide.choosing ||
    !Number.isInteger(spot) ||
    spot < 0 ||
    spot > 10 ||
    railTime() >= leg.end
  )
    return;
  railRide.choosing = true;
  try {
    if (!railRide.visitor && !(await action('railSeat', { depart: leg.depart, spot }))) return;
    if (pass !== railRide.pass) return;
    railRide.chosen = spot;
    aisle.standing = !spot;
    if (spot) aisle.offset = aisle.target = (((spot - 1) % 5) - 2) * 1.13 * (trackById(leg.id).a === leg.from ? 1 : -1);
    window.dispatchEvent(new Event('metro-seat-change'));
    net.pulse();
  } finally {
    railRide.choosing = false;
  }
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
  return (
    (Math.hypot(p.x - d.x, p.z - d.z) < radius ||
      Math.hypot(p.x - site(id).x, p.z - site(id).z) < Math.min(radius, 6)) &&
    Math.abs(p.y - ground(d.x, d.z)) < 3
  );
}
export async function boardTrain() {
  const ticket = currentTicket(),
    at = platformAt(world.player);
  if (!at || !ticket || !atStation(at.id) || ticket.stops[0] !== at.id || ticket.links[0] !== at.t.id) return;
  if (railRide.boarding) return;
  const door = doorAt();
  if (!door) return ui.toast('Walk to a marked doorway first');
  const now = railTime();
  if (!boardingStatus(at.t, at.id, now).ready) {
    ui.toast('Wait for the green boarding light');
    phone('');
    return;
  }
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
  const facing = at.t.a === at.id ? 1 : -1;
  Object.assign(aisle, walking(), {
    standing: !ticket.driver,
    offset: door * facing,
    target: door * facing,
    turn: door * facing > 0 ? Math.PI : 0,
  });
  railRide.entryDoor = door;
  railRide.chosen = 0;
  railRide.boardedAt = railTime();
  railRide.visitor = visitor;
  railRide.exitAt = '';
  const dest = site(at.id);
  railRide.pass = pass;
  railRide.last = '';
  world.swimming = world.diving = false;
  ride.view = ticket.driver ? 'seat' : 'high';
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
    leg = pass.legs[0];
  if (!leg) return;
  if (now < leg.depart - 850) {
    railRide.exitAt = leg.from;
    leaveAt(leg, leg.from);
    return;
  }
  railRide.exitAt = leg.to;
  ui.toast('Getting off at ' + site(leg.to).name);
}
function leaveAt(leg: Leg, id: string) {
  if(leg.from==='central'&&id==='market'&&railTime()>=leg.end)window.dispatchEvent(new Event('adventure-arrival'));
  const seat = world.seat,
    pass = railRide.pass;
  if (!seat || !pass) return;
  const t = trackById(leg.id),
    u = id === t.a ? 0 : t.length;
  const exitDoor = railRide.entryDoor;
  seat.standAt.set(t.x + (u + exitDoor) * t.c + 3.55 * t.s, t.y + floorHeight, t.z - (u + exitDoor) * t.s + 3.55 * t.c);
  seat.arrival = { yaw: t.yaw + Math.atan2(exitDoor, -1.6), pitch: -0.06 };
  if (pass.seat === 5 && pass.stage === 2 && railTime() >= leg.end) void cabControl();
  else {
    const transfer = pass.legs.length > 1 && !railRide.exitAt && id === leg.to;
    if (!railRide.visitor) void action('railExit', { depart: pass.legs[0].depart, transfer });
    else if (transfer)
      guest = {
        driver: false,
        prepaid: true,
        links: pass.legs.slice(1).map((l) => l.id),
        stops: [id, ...pass.legs.slice(1).map((l) => l.to)],
      };
  }
  ui.toast('Platform · ' + site(id).name);
  world.standRequest = true;
  railRide.pass = null;
  railRide.link = '';
  railRide.exitAt = '';
}
export function advanceMetro(dt = 0) {
  // Sample once per frame so the driver, doors, riders and cameras stay registered.
  railRide.frameTime = railTime();
  const seat = world.seat,
    pass = railRide.pass;
  if (!seat || seat.service !== 'Zity Metro' || !pass) {
    railRide.pass = null;
    railRide.link = '';
    return;
  }
  const now = railRide.frameTime;
  const last = pass.legs[0];
  if (now >= last.end + 2250) {
    if (pass.seat === 5 && railRide.busy) return;
    leaveAt(last, last.to);
    return;
  }
  const leg = last;
  const exit = document.getElementById('metro-exit');
  if (exit) {
    const text =
      now < leg.depart - 850 ? 'Get off here' : (railRide.exitAt ? 'Stopping at ' : 'Get off at ') + site(leg.to).name;
    if (exit.textContent !== text) exit.textContent = text;
  }
  const track = trackById(leg.id),
    direction = leg.from === track.b ? -1 : 1;
  railRide.link = track.id;
  const time = now - leg.depart,
    driver = pass.seat === 5;
  const entered = railRide.boardedAt;
  const car = carFor(track, leg.from, leg.depart);
  const standing = aisle.standing && !driver;
  if (standing && time < run && now - entered > 950) pace(Math.min(dt, 0.1), 5);
  const { along, across } = driver
    ? berth(5, direction < 0)
    : standing
      ? { along: aisle.offset * direction, across: 0 }
      : berth(railRide.chosen + 5, false);
  const smooth = (n: number) => {
    const v = Math.max(0, Math.min(1, n));
    return v * v * (3 - 2 * v);
  };
  const walk = smooth((now - entered) / Math.max(250, Math.min(1050, leg.depart - entered - 800)));
  if (time < run && walk === 1) railRide.entryDoor = along < 0 ? -4 : 4;
  const door = railRide.entryDoor;
  const out = smooth((now - leg.end - 830) / 1400);
  const step = smooth(out * 2);
  const through = smooth(2 * out - 1);
  const { u, v, turn } = carPose(
    track,
    now,
    car,
    door + (along - door) * walk * (1 - step),
    4.36 * (1 - walk) + across * walk * (1 - step) + 3.55 * through,
  );
  const centre = carPose(track, now, car);
  railRide.centre.set(
    track.x + centre.u * track.c + centre.v * track.s,
    track.y,
    track.z - centre.u * track.s + centre.v * track.c,
  );
  railRide.heading = track.yaw + turn;
  railRide.direction = direction;
  railRide.motion = smooth(time / 4800) * smooth((run - time) / 4800);
  const seated = standing ? 0 : walk * (1 - step);
  seat.anchor!.set(
    track.x + u * track.c + v * track.s,
    track.y + 0.27 + 0.38 * seated,
    track.z - u * track.s + v * track.c,
  );
  seat.eye.copy(seat.anchor!).y += 1.57 - 0.48 * seated;
  seat.aisle = 0;
  const facing = standing
    ? (-direction * Math.PI) / 2 + aisle.turn
    : driver
      ? (-direction * Math.PI) / 2
      : across > 0
        ? 0
        : Math.PI;
  seat.yaw = track.yaw + turn + facing * walk * (1 - out) + Math.PI * out;
  seat.departure = leg.depart;
  seat.metro = walk < 1 || out > 0 ? undefined : track.id;
  seat.scale = 0.88;
  const dest = site(leg.to).name;
  const phase =
    time < -1000
      ? 'Boarding'
      : time < 0
        ? 'Doors closing'
        : time >= run
          ? pass.legs.length === 1 || !!railRide.exitAt
            ? 'Getting off'
            : 'Changing trains'
          : time < run - 4000
            ? 'Next · ' + dest
            : 'Arriving · ' + dest;
  if (phase !== railRide.last) {
    if (driver) ui.toast(track.name + ' · ' + phase);
    railRide.last = phase;
    if (railRide.voice && 'speechSynthesis' in window) {
      const call = new SpeechSynthesisUtterance(phase.replace(' · ', ', '));
      call.lang = 'en-IN';
      window.speechSynthesis.speak(call);
    }
  }
  const progress = document.getElementById('metro-progress');
  if (progress) progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, time / run)) + ')';
  const eta = document.getElementById('metro-eta');
  if (eta) {
    const text =
      time < 0
        ? 'Departs in ' + Math.ceil(-time / 1000) + 's'
        : time >= run
          ? 'Arrived'
          : time > run - 4000
            ? 'Arriving'
            : Math.ceil((run - time) / 1000) + 's';
    if (eta.textContent !== text) eta.textContent = text;
  }
  const label = document.getElementById('metro-status');
  if (label) {
    const seatName = (railRide.chosen <= 5 ? 'A' : 'B') + (((railRide.chosen - 1) % 5) + 1);
    const text = driver
      ? track.name + ' · ' + phase + ' · ' + Math.max(0, Math.ceil((time < 0 ? -time : run - time) / 1000)) + 's'
      : phase + (standing ? '' : ' · ' + seatName);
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
