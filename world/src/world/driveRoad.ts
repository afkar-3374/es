import { health, hurt } from './health';
import { peers } from '../net/net';
import { ui } from './interact';
import { world } from './state';
import {
  road,
  motor,
  save,
  advanceMotor,
  contact,
  treesByCell,
  hazards,
  pedestrianHits,
  impact,
  checkpoint,
  depots,
  type Obstacle,
} from './roadClub';
type Driver = { pos: Obstacle; speed: number; yaw: number; steer: number };
export function crash(s: Driver, label: string) {
  const speed = Math.abs(s.speed);
  const reverse = s.speed < 0;
  s.speed = 0;
  if (speed < 3 || road.lock > 0) return;
  const hit = impact(motor(), speed, road.belt);
  road.data.exam = -1;
  road.lock = hit.delay;
  road.slip = 0;
  road.shock = { elapsed: 0, pedestrian: label === 'Pedestrian', speed: label === 'Pedestrian' ? Math.min(speed, 12) : speed, side: s.steer < 0 ? -1 : 1, reverse };
  hurt(health, Math.max(0, speed - 4) * (road.belt ? 2 : 4), 'Crash');
  if (hit.bag && road.kind !== 'bike') road.bag = 1.5;
  if (speed >= 6) road.incident = { yaw: s.yaw, x: s.pos.x, y: s.pos.y, z: s.pos.z, at: Date.now() };
  ui.toast(
    label +
      ' · ' +
      hit.loss +
      '% damage' +
      (road.bag ? ' · Airbag deployed' : '') +
      (speed >= 6 ? ' · Help dispatched' : ''),
  );
  save();
}
export function driveRoad(s: Driver, dt: number, l: number, w: number) {
  const m = motor(),
    p = s.pos;
  road.lock = Math.max(0, road.lock - dt);
  if (road.shock && (road.shock.elapsed += dt) > 1.55) road.shock = null;
  road.bag = Math.max(0, road.bag - dt);
  if (!health.hp || health.open || road.lock || !m.fuel || m.damage >= 95 || m.heat >= 100) s.speed = 0;
  const limit = m.flat ? 5 : m.damage > 50 ? 9 : Infinity;
  s.speed = Math.min(limit, s.speed);
  const slip = advanceMotor(m, dt, s.speed, Math.max(world.wet, world.rain), s.steer, road.brake);
  road.slip += (slip - road.slip) * Math.min(1, dt * 5);
  if (m.flat) s.yaw += Math.sin(performance.now() * 0.009) * s.speed * 0.045 * dt;
  if (s.speed) {
    // Query only grove cells touching the vehicle, even at a cell boundary.
    const radius = l + w + 1;
    for (let x = Math.floor((p.x - radius) / 200); x <= Math.floor((p.x + radius) / 200); x++)
      for (let z = Math.floor((p.z - radius) / 200); z <= Math.floor((p.z + radius) / 200); z++) {
        const trees = treesByCell.get(x + ',' + z);
        if (trees?.some((o) => contact(p, o, s.yaw, l + 0.38, w + 0.38, s.speed))) crash(s, 'Tree');
      }
    for (const [o, label] of hazards) {
      const radius = label === 'Traffic' ? 1.45 : label === 'Garage' ? 1 : 0.37;
      if (contact(p, o, s.yaw, l + radius, w + Math.min(radius, 0.88), s.speed)) {
        if (Math.abs(s.speed) >= 3 && !road.lock) pedestrianHits.get(o)?.(Math.abs(s.speed), s.yaw + (s.speed < 0 ? Math.PI : 0));
        crash(s, label);
        break;
      }
    }
    for (const other of peers.values()) {
      const v = other.vehicle;
      if (v && !other.room && !other.driver && contact(p, v, s.yaw, l + 1.7, w + 0.8, s.speed)) {
        crash(s, 'Vehicle');
        break;
      }
    }
  }
  road.camera = Math.max(0, road.camera - dt);
  const fine = !road.camera && Math.abs(s.speed) > 40 / 3.6 && depots.some((d) => Math.hypot(p.x - d.x, p.z) < 12);
  if (fine) road.camera = 15;
  const note = checkpoint(road.data, Math.abs(s.speed) * dt, fine);
  if (note) ui.toast(note);
  road.saveIn -= dt;
  if (note || road.saveIn <= 0) {
    save();
    road.saveIn = 4;
  }
}
