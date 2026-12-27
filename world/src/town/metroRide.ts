import { Vector3 } from 'three';
import { world } from '../world/state';
import { ride } from '../world/ride';
import { ui } from '../world/interact';
import { action, phone, town, townTime } from './client';
import { site, ground } from './island';
import { trainAt, dwell, run, type Pass } from './rail.mjs';
import { trackById, berth } from './railSpace';
export const railRide = { voice: false, pass: null as Pass | null, link: '', last: '', busy: false };
export const railTime = () => Math.floor(townTime());
export async function reserve(from: string, to: string, driver: boolean) {
  if (!(await action('metro', { from, to, driver }))) return;
  const pass = town().me?.metro;
  if (!pass) return;
  const dest = site(to);
  railRide.pass = pass;
  railRide.last = '';
  world.swimming = world.diving = false;
  ride.view = driver ? 'seat' : 'chase';
  world.seat = {
    transit: true,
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
export function advanceMetro() {
  const seat = world.seat,
    pass = railRide.pass;
  if (!seat || seat.service !== 'Zity Metro' || !pass) {
    railRide.pass = null;
    railRide.link = '';
    return;
  }
  const now = railTime(),
    leg = pass.legs.find((l) => l.end > now);
  if (!leg) {
    // Let the server finish validating a last-second brake before settling.
    if (pass.seat === 5 && railRide.busy) return;
    if (pass.seat === 5 && pass.stage === 2) void cabControl();
    ui.toast('Arrived · ' + site(pass.legs.at(-1)!.to).name);
    world.standRequest = true;
    railRide.pass = null;
    railRide.link = '';
    return;
  }
  const track = trackById(leg.id),
    direction = leg.from === track.b ? -1 : 1;
  railRide.link = track.id;
  const time = now - leg.depart,
    driver = pass.seat === 5;
  const waiting = time < -dwell + 1300;
  const { fraction } = trainAt(track, now);
  const { along, across } = berth(pass.seat, direction < 0);
  const u = waiting ? (direction === 1 ? 0 : track.length) + pass.seat - 3 : fraction * track.length + along;
  const v = waiting ? 3.6 : across;
  seat.anchor!.set(
    track.x + u * track.c + v * track.s,
    track.y + (waiting ? 0.52 : 0.65),
    track.z - u * track.s + v * track.c,
  );
  seat.eye.copy(seat.anchor!).y += 1.08;
  seat.aisle = -direction * across;
  seat.yaw = track.yaw + (waiting ? 0 : (-direction * Math.PI) / 2);
  seat.departure = leg.depart;
  seat.metro = waiting ? undefined : track.id;
  seat.scale = 0.88;
  const dest = site(leg.to).name;
  const phase = waiting
    ? 'Platform · ' + site(leg.from).name
    : time < -1000
      ? 'Boarding'
      : time < 0
        ? 'Doors closing'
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
      Math.ceil((time < 0 ? -time : run - time) / 1000) +
      's' +
      (driver ? '' : ' · Seat ' + pass.seat);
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
