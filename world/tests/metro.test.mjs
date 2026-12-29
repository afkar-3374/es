import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, act } from '../server/town.mjs';
import {
  journey,
  carFor,
  carPose,
  trainAt,
  links,
  platformAt,
  doorAt,
  tracks,
  slot,
  dwell,
  run,
} from '../src/town/rail.mjs';
import { stations as districts } from '../src/town/rail.mjs';
import { railPiers, nearestStreet, terrain, highway } from '../src/town/island.ts';
const now = slot * 80000000 + 4000;
const register = (s) => act(s, null, { op: 'register', name: 'Metro', age: 'adult', gender: 'private', look: 1 }, now);
const ride = { op: 'railBook', from: 'central', to: 'palm' };
function board(s, id) {
  const ticket = s.people[id].railTicket;
  act(s, id, { op: 'metro', from: ticket.stops[0], link: ticket.links[0] }, now);
}
test('all 22 stations connect by continuous timed links with full transfers', () => {
  const stops = districts.map((d) => d.id);
  for (const from of stops)
    for (const to of stops) {
      if (from === to) continue;
      const path = journey(from, to, now);
      assert.equal(path[0].from, from);
      assert.equal(path.at(-1).to, to);
      let earliest = now + 1700,
        at = from;
      for (const leg of path) {
        const l = links.find((t) => t.id === leg.id);
        assert.equal(leg.from, at);
        assert.ok(leg.depart >= earliest);
        const car = carFor(l, leg.from, leg.depart),
          start = trainAt(l, leg.depart, car),
          end = trainAt(l, leg.end, car);
        assert.equal(start.fraction, l.a === at ? 0 : 1);
        assert.equal(end.fraction, 1 - start.fraction);
        assert.equal(start.door, 0);
        assert.equal(trainAt(l, leg.depart - 2000).door, 1);
        assert.ok(Math.abs(trainAt(l, leg.depart + run / 2).fraction - 0.5) < 1e-6);
        earliest = leg.end + 1500;
        at = leg.to;
      }
    }
  assert.equal(stops.length, 22);
});
test('one fare covers transfers, four simultaneous riders get separate seats and a full train refuses payment', () => {
  const s = empty();
  for (let i = 1; i <= 5; i++) {
    const id = register(s),
      ticket = { ...ride, to: 'electro' };
    if (i === 5) {
      act(s, id, ticket, now);
      assert.throws(() => board(s, id), /full/);
      assert.equal(s.people[id].coins, 5000);
      continue;
    }
    act(s, id, ticket, now);
    board(s, id);
    assert.equal(s.people[id].metro.seat, i);
    assert.equal(s.people[id].coins, 4992);
    assert.ok(s.people[id].metro.legs.length > 1);
  }
});
test('driver has exclusive cab, cannot skip signals, collect early or duplicate pay', () => {
  const s = empty(),
    id = register(s),
    other = register(s);
  act(s, id, { ...ride, driver: true }, now);
  board(s, id);
  act(s, other, { ...ride, driver: true }, now);
  assert.throws(() => board(s, other), /assigned/);
  const { depart, end } = s.people[id].metro.legs[0];
  const press = (stage, time) => act(s, id, { op: 'cab', stage, depart }, time);
  assert.throws(() => press(0, depart - dwell - 1));
  assert.throws(() => press(1, depart));
  press(0, depart - 2000);
  assert.throws(() => press(1, depart + 2000));
  press(1, end - 5000);
  assert.throws(() => press(2, end - 1));
  press(2, end);
  assert.throws(() => press(2, end + 1));
  assert.equal(s.people[id].coins, 5035);
});
test('travel never opens a door between platforms or jumps at a turnaround', () => {
  for (const link of links)
    for (const offset of [0, slot]) {
      const start = slot * 80000000 + offset;
      const direction = trainAt(link, start).reverse ? -1 : 1;
      let previous = trainAt(link, start).fraction;
      for (let t = 0; t <= slot; t += 100) {
        const { door, fraction } = trainAt(link, start + t);
        assert.ok(fraction >= 0 && fraction <= 1);
        assert.ok((fraction - previous) * direction >= 0);
        assert.ok(Math.abs(fraction - previous) < 0.01);
        if (door > 0) assert.ok(fraction === 0 || fraction === 1);
        previous = fraction;
      }
    }
});
test('no fare or assignment for an invalid route or multi-leg cab', () => {
  const s = empty(),
    id = register(s);
  for (const to of ['central', 'invalid', null]) assert.throws(() => act(s, id, { ...ride, to }, now));
  assert.throws(() => act(s, id, { ...ride, to: 'turbo', driver: true }, now));
  assert.equal(s.people[id].coins, 5000);
  assert.equal(s.people[id].metro, undefined);
});

test('remote booking is unpaid, tied to the origin and single use while doors are open', () => {
  const s = empty(),
    id = register(s);
  act(s, id, ride, now);
  const enter = { op: 'metro', from: 'central', link: 'central-palm' };
  assert.equal(s.people[id].coins, 5000);
  assert.equal(s.people[id].metro, undefined);
  assert.throws(() => act(s, id, { ...enter, from: 'palm' }, now));
  assert.throws(() => act(s, id, { ...enter, link: 'central-falls' }, now));
  assert.throws(() => act(s, id, enter, now + dwell));
  assert.throws(() => act(s, id, enter, now + slot - 5000));
  act(s, id, enter, now);
  assert.throws(() => act(s, id, enter, now + slot * 2));
  assert.equal(s.people[id].coins, 4992);
});
test('street, opposite platform and track are separate from each boarding area', () => {
  for (const t of tracks) {
    for (const id of [t.a, t.b]) {
      const u = id === t.a ? 0 : t.length;
      const p = { x: t.x + u * t.c + 4 * t.s, z: t.z - u * t.s + 4 * t.c, y: t.y };
      assert.equal(platformAt(p)?.id, id);
      assert.equal(platformAt(p)?.t.id, t.id);
      assert.equal(platformAt({ ...p, y: 0 }), undefined);
      assert.equal(platformAt({ ...p, x: t.x + u * t.c, z: t.z - u * t.s }), undefined);
    }
  }
});

import { relay } from '../server/live.mjs';
test('relay requires a walking resident on the booked origin platform, not the reverse or adjoining line', () => {
  const s = empty(),
    id = register(s),
    live = relay({ data: s });
  act(s, id, ride, now);
  const ticket = s.people[id].railTicket;
  const allowed = (p, m = 0) => {
    live.push(id, { event: 's', payload: { p, m } }, true);
    return live.atMetro(id, ticket);
  };
  assert.equal(allowed([0, 0, 16]), false);
  assert.equal(allowed([-4, 19, 619]), false);
  assert.equal(allowed([-24, 12, 4]), false);
  assert.equal(allowed([-4, 19, 46], 2), false);
  assert.equal(allowed([-4, 19, 46]), false);
  assert.equal(allowed([-3, 19, 50]), true);
  assert.equal(allowed([-3, 19, 42]), true);
});

test('every elevated line clears the terrain and keeps pier bases outside the road', () => {
  for (const t of tracks.filter((t) => t.y > 0)) {
    const supports = railPiers(t);
    assert.ok(supports[0].u <= 13 && t.length - supports.at(-1).u <= 13, t.id);
    let prev = 0;
    for (const row of supports) {
      assert.ok(row.u - prev < 80, t.id);
      prev = row.u;
      for (const foot of row.feet) {
        const x = t.x + row.u * t.c + foot.v * t.s,
          z = t.z - row.u * t.s + foot.v * t.c;
        const { street, distance } = nearestStreet({ x, z });
        assert.ok(distance >= (highway(street.a, street.b) ? 14 : 8.9), t.id);
        assert.ok(Math.abs(foot.bottom + t.y - terrain(x, z) + 0.12) < 0.01);
      }
    }
    assert.ok(t.length - prev < 80);
    for (let u = 0; u <= t.length; u += 5) assert.ok(t.y - terrain(t.x + u * t.c, t.z - u * t.s) > 10, t.id);
  }
});

test('every station access point lands on its own platform and boards in both directions', () => {
  for (const t of tracks) {
    for (const from of [t.a, t.b]) {
      const u = from === t.a ? 0 : t.length;
      const position = { x: t.x + u * t.c + 4.3 * t.s, y: t.y + 0.27, z: t.z - u * t.s + 4.3 * t.c };
      const at = platformAt(position);
      assert.equal(at?.id, from);
      assert.equal(at?.t.id, t.id);
      const s = empty(),
        id = register(s);
      const to = from === t.a ? t.b : t.a;
      const time = now + ((from === t.a ? 0 : 1) === t.offset ? 0 : slot);
      act(s, id, { op: 'railBook', from, to }, time);
      assert.equal(s.people[id].railTicket.links[0], t.id);
      act(s, id, { op: 'metro', from, link: t.id }, time);
      assert.equal(s.people[id].metro.legs[0].to, to);
      assert.equal(s.people[id].coins, 4992);
    }
  }
});

import { gatePosition, gateExit, insideGate } from '../src/town/stationSites.ts';
import { slidePast } from '../src/net/reach.ts';
test('station thresholds and pedestrian exits stay clear of traffic', () => {
  for (const { id } of districts) {
    const g = gatePosition(id);
    assert.ok(insideGate(id, g) && !insideGate(id, gateExit(id)));
    for (const p of [g, gateExit(id)]) {
      const { street, distance } = nearestStreet(p);
      assert.ok(distance > (highway(street.a, street.b) ? 11 : 7), id + ' ' + distance);
    }
  }
});
test('choose, release and reclaim bench seats and board a transfer manually for one fare', () => {
  const s = empty(),
    a = register(s),
    b = register(s);
  for (const id of [a, b]) {
    act(s, id, { ...ride, to: 'electro' }, now);
    board(s, id);
  }
  const [first, next] = s.people[a].metro.legs;
  const choose = (id, spot) => act(s, id, { op: 'railSeat', depart: first.depart, spot }, now + 500);
  choose(a, 10);
  assert.throws(() => choose(b, 10), /taken/);
  assert.throws(() => choose(a, 11), /bench/);
  choose(a, 0);
  choose(b, 10);
  act(s, a, { op: 'railExit', depart: first.depart, transfer: true }, first.end + 2300);
  assert.equal(s.people[a].metro, undefined);
  assert.equal(s.people[a].railTicket.prepaid, true);
  act(s, a, { op: 'metro', from: next.from, link: next.id }, next.depart - 4000);
  assert.equal(s.people[a].coins, 4992);
  assert.equal(s.people[a].metro.legs[0].from, next.from);
});
test('player contact blocks overlap but permits walking sideways or away', () => {
  const p = { x: 0, y: 0, z: 0 },
    q = { x: 0, y: 0, z: 1 },
    step = { x: 0.1, y: 0, z: 0.5 };
  slidePast(p, step, q);
  assert.equal(step.x, 0.1);
  assert.ok(Math.abs(step.z - 0.23) < 1e-6);
  step.z = -1;
  slidePast(p, step, q);
  assert.equal(step.z, -1);
});

test('both access routes end at an actual doorway on each booked platform', () => {
  for (const t of tracks)
    for (const id of [t.a, t.b])
      for (const door of [-4, 4]) {
        const u = (id === t.a ? 0 : t.length) + door;
        const p = { x: t.x + u * t.c + 4.36 * t.s, y: t.y + 0.27, z: t.z - u * t.s + 4.36 * t.c };
        assert.equal(platformAt(p)?.id, id);
        assert.equal(platformAt(p)?.t.id, t.id);
        assert.equal(doorAt(p), door);
      }
});

test('paired services stop at opposite platforms and pass on separate rails', () => {
  for (const t of tracks) {
    for (let time = 0; time < slot * 2; time += 25) {
      const a = carPose(t, time, 0),
        b = carPose(t, time, 1);
      if (Math.abs(a.u - b.u) < 16) assert.ok(Math.abs(a.v - b.v) > 4, t.id);
      if (a.door > 0) {
        assert.equal(b.door, a.door);
        assert.equal(Math.abs(a.u - b.u), t.length);
        assert.equal(Math.abs(a.v) + Math.abs(b.v), 0);
      }
    }
  }
});
test('opposite departures have independent seat reservations', () => {
  const s = empty();
  for (const [from, to] of [
    ['central', 'palm'],
    ['palm', 'central'],
  ]) {
    const id = register(s);
    act(s, id, { op: 'railBook', from, to }, now);
    board(s, id);
    const pass = s.people[id].metro;
    assert.equal(pass.seat, 1);
    act(s, id, { op: 'railSeat', depart: pass.legs[0].depart, spot: 3 }, now);
  }
});
