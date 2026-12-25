import test from 'node:test';
import assert from 'node:assert/strict';
import { act, view, empty } from '../server/town.mjs';

function residents() {
  const s = empty();
  const now = 1800000000000;
  const [a, b, c] = ['Maya', 'Anu', 'Jaya'].map((name) =>
    act(
      s,
      '',
      {
        op: 'register',
        name,
        gender: 'private',
        age: 'adult',
        look: 0,
      },
      now,
    ),
  );
  const run = (id, op, data = {}, dt = 0) => act(s, id, { op, ...data }, now + dt);
  run(a, 'friend', { to: b });
  run(b, 'friend', { to: a });
  return { s, a, b, c, run, now };
}

test('5.3 · friend invitations, withdrawal, cancellation, expiration and blocked visibility', () => {
  const { s, a, b, c, run, now } = residents();
  for (const kind of [
    'Party',
    'Birthday',
    'Onam',
    'Eid',
    'Vishu',
    'Christmas',
    'Market',
    'Vehicle exhibition',
    'Fireworks',
  ]) {
    run(a, 'event', { kind, title: kind, x: 12, z: 3, at: 'now', invite: true });
    const { id, at } = s.events[0];
    assert.equal(at, now);
    assert.match(view(s, b, now).messages[0].body, /IST · RSVP/);
    assert.equal(view(s, c, now).messages.length, 0);
    run(b, 'rsvp', { id });
    assert.deepEqual(s.events[0].going, [a, b]);
    run(b, 'rsvp', { id });
    assert.deepEqual(s.events[0].going, [a]);
    assert.equal(view(s, b, now + 86400000).events.length, 0);
    assert.throws(() => run(b, 'rsvp', { id }, 86400000));
    run(a, 'rsvp', { id });
    assert.equal(s.events.length, 0);
  }
  run(a, 'event', { kind: 'Party', title: 'Friday', x: 1, z: 1, at: now + 5000 });
  run(b, 'block', { to: a });
  assert.equal(view(s, b, now).events.length, 0);
  assert.throws(() => run(b, 'rsvp', { id: s.events[0].id }));
});

for (const sport of ['Cricket', 'Football'])
  test('5.3 · ' + sport + ' tournament ranks only enrolled best scores in its hour', () => {
    const { s, a, b, c, run, now } = residents();
    run(a, 'event', { kind: sport + ' tournament', title: 'Cup', x: 0, z: 0, at: now + 20000 });
    const { id } = s.events[0];
    run(b, 'rsvp', { id });
    const play = (player, score, dt, kind = sport) => run(player, 'play', { score, kind }, dt);
    play(b, 999, 0);
    play(c, 998, 20000);
    play(a, 997, 20000, 'Bowling');
    play(b, 600, 20000);
    play(b, 400, 40000);
    play(a, 800, 42000);
    play(b, 900, 3620000);
    assert.deepEqual(view(s, a, now + 3620000).events[0].scores, { [a]: 800, [b]: 600 });
    assert.throws(() => run(c, 'rsvp', { id }, 3620000));
    run(c, 'block', { to: b }, 3620000);
    assert.deepEqual(view(s, c, now + 3620000).events[0].scores, { [a]: 800 });
  });

test('5.3 · club fund unlocks each project once and rejects overpayment', () => {
  const { s, a, b, c, run } = residents();
  run(a, 'group', { title: 'Sunset' });
  const g = s.groups[0],
    group = g.id;
  run(a, 'inviteGroup', { group, to: b });
  run(b, 'joinGroup', { group });
  const fund = (id, amount) => run(id, 'fund', { group, amount });
  assert.throws(() => fund(c, 50));
  fund(a, 49);
  assert.deepEqual(g.projects, []);
  fund(b, 1);
  assert.deepEqual(g.projects, ['Garden']);
  fund(a, 70);
  assert.deepEqual(g.projects, ['Garden', 'Pitch']);
  fund(b, 130);
  assert.deepEqual(g.projects, ['Garden', 'Pitch', 'Clubhouse']);
  const balance = s.people[b].coins;
  assert.throws(() => fund(b, 1));
  assert.equal(s.people[b].coins, balance);
});
