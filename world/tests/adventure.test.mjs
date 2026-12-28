import test from 'node:test';
import assert from 'node:assert/strict';
import { act, empty, view } from '../server/town.mjs';
import { relay } from '../server/live.mjs';
import { DAY, dayOf, midnight, plan, upcoming, inRange } from '../src/town/adventure.mjs';
const jan = dayOf(midnight);
function setup() {
  const s = empty();
  const [a, b] = ['Maya', 'Mina'].map((name) =>
    act(s, '', { op: 'register', name, gender: 'private', age: 'adult', look: 0 }),
  );
  const doStep = (day, step, who = a, to) =>
    act(s, who, { op: 'adventure', day, step, to, coins: 999999 }, midnight + (day - jan) * DAY + step * 2000);
  const finish = (day) =>
    plan(day).steps.forEach((o, i) => {
      if (o.type === 'metro') s.people[a].adventure.arrived = day;
      doStep(day, i);
    });
  return { s, a, b, doStep, finish, p: s.people[a] };
}
test('midnight IST rotates a single shared adventure, Kerala events precede weekly templates', () => {
  assert.equal(dayOf(midnight - 1), jan - 1);
  assert.equal(plan(jan - 1).title, 'Operation Midnight');
  assert.equal(plan(jan).title, 'New Year');
  assert.equal(plan(jan - 4).title, 'Forest first aid');
  assert.ok(upcoming(jan).some((e) => e.title === 'Onam'));
  assert.ok(upcoming(jan).some((e) => e.title === 'Diwali'));
  for (let i = 0; i < 365; i++) assert.ok(plan(jan + i).steps.length >= 2);
});
test('midnight rewards cannot be replayed, duplicated at the encore, or chosen by the client', () => {
  const { s, a, p, doStep, finish } = setup();
  assert.throws(() => doStep(jan - 1, 1));
  assert.throws(() => act(s, a, { op: 'adventureStyle', day: jan }, midnight));
  finish(jan - 1);
  assert.equal(p.coins, 6000);
  assert.throws(() => doStep(jan - 1, 4));
  assert.throws(() => act(s, a, { op: 'adventure', day: jan - 1, step: 0 }, midnight));
  finish(jan);
  assert.equal(p.coins, 6300);
  assert.ok(p.titles.includes('Midnight 2027'));
  act(s, a, { op: 'adventureStyle', day: jan, paint: 'cycle' }, midnight);
  assert.equal(p.garage.cycle.paint, '#ffb52e');
  const missed = setup();
  missed.finish(jan);
  assert.equal(missed.p.coins, 6000);
});
test('friends must opt in at the same objective and progress together', () => {
  const { s, a, b, p, doStep } = setup();
  for (const [id, to] of [
    [a, b],
    [b, a],
  ])
    act(s, id, { op: 'friend', to });
  const enable = (id) => act(s, id, { op: 'adventureTeam', day: jan, enabled: true }, midnight);
  enable(a);
  assert.throws(() => doStep(jan, 0, a, b));
  enable(b);
  for (let i = 0; i < 3; i++) doStep(jan, i, a, b);
  assert.equal(s.people[b].coins, p.coins);
  assert.equal(p.coins, 6000);
  assert.throws(() => doStep(jan, 2, b, a));
  assert.ok(!view(s, b).people.find((q) => q.id === a).adventure);
});
test('milestones grant once per streak, lifetime title survives missed days', () => {
  const { p, finish } = setup();
  for (let i = 0; i < 100; i++) {
    finish(jan + i);
    assert.equal(p.adventure.prize, (i ? plan(jan + i).coins : 1000) + ({ 2: 100, 6: 300, 14: 750 }[i] || 0));
  }
  assert.equal(p.garage.jeep.plate, 'ZITY 30');
  assert.ok(p.titles.includes('Legendary Adventurer'));
  finish(jan + 101);
  assert.equal(p.adventure.streak, 1);
  assert.equal(p.adventure.count, 101);
});
test('location and mode gates reject missing positions, wrong modes and distant markers', () => {
  const { s, a } = setup(),
    live = relay({ data: s });
  const day = dayOf(Date.now()),
    step = plan(day).steps[0];
  assert.ok(!live.atObjective(a, { day, step: 0 }));
  assert.ok(!inRange({ ...step, type: 'dive' }, { ...step, y: 0 }, 3));
  assert.ok(inRange({ ...step, type: 'dive' }, { ...step, y: -2 }, 3));
  assert.ok(!inRange({ ...step, type: 'drive' }, step, 2, 'heli'));
  assert.ok(!inRange(step, { x: step.x + 9, z: step.z }, 0));
});

test('the metro task requires a real completed Central to Market Row leg after starting', () => {
  const { a, s, doStep, p } = setup(),
    day = jan - 2,
    now = midnight - 2 * DAY;
  const i = plan(day).steps.findIndex((o) => o.type === 'metro');
  assert.ok(i > 0);
  for (let n = 0; n < i; n++) doStep(day, n);
  assert.throws(() => doStep(day, i), /Ride the metro/);
  p.metro = { legs: [{ depart: now + 2000, end: now + 34000, from: 'central', to: 'market' }] };
  act(s, a, { op: 'railExit', depart: now + 2000 }, now + 10000);
  assert.throws(() => doStep(day, i), /Ride the metro/);
  p.metro = { legs: [{ depart: now + 2000, end: now + 34000, from: 'central', to: 'market' }] };
  act(s, a, { op: 'railExit', depart: now + 2000 }, now + 34001);
  act(s, a, { op: 'adventure', day, step: i }, now + 35000);
  assert.equal(p.adventure.step, i + 1);
});
test('only a recent live position satisfies a checkpoint, even for solo residents', () => {
  const { s, a } = setup(),
    live = relay({ data: s }),
    day = dayOf(Date.now()),
    target = plan(day).steps[0];
  const signal = (x, z) =>
    live.push(a, { event: 's', payload: { p: [x, 0, z], m: target.type === 'drive' ? 2 : 0, v: ['car'] } }, true);
  signal(target.x + 100, target.z);
  assert.equal(live.atObjective(a, { day, step: 0 }), false);
  signal(target.x, target.z);
  assert.equal(live.atObjective(a, { day, step: 0 }), true);
  assert.equal(live.atObjective(a, { day: day + 1, step: 0 }), false);
  live.drop(a);
  assert.ok(!live.atObjective(a, { day, step: 0 }));
});
