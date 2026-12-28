import { dayOf, plan } from '../src/town/adventure.mjs';
import { award } from './titles.mjs';

function book(p, day) {
  const b = (p.adventure ??= { days: [], streak: 0, count: 0 });
  if (b.day !== day) {
    b.day = day;
    b.step = 0;
    b.team = false;
  }
  return b;
}
export function adventure(p, friend, a, now, check, pay) {
  const day = dayOf(now),
    route = plan(day);
  check(a.day === day, 'A new adventure has started. Reopen Today.');
  const b = book(p, day);
  if (a.op === 'adventureTeam') {
    b.team = a.enabled === true;
    return;
  }
  if (a.op === 'adventureStyle') {
    check(b.edition, 'Unlock Operation Midnight first');
    if (a.paint) {
      const v = p.garage[a.paint];
      check(Object.hasOwn(p.garage, a.paint) && v, 'Choose an owned vehicle');
      v.paint = '#ffb52e';
    } else b.party = !b.party;
    return;
  }
  const objective = route.steps[a.step];
  check(
    Number.isInteger(a.step) && objective && b.step === a.step && b.last !== day,
    'That objective has already changed',
  );
  const participants = [p];
  if (a.to) {
    const q = friend();
    check(
      b.team && q.adventure?.day === day && q.adventure.team && q.adventure.step === a.step && q.adventure.last !== day,
      'Both friends must enable co-op at the same step',
    );
    participants.push(q);
  }
  for (const person of participants) {
    const log = person.adventure;
    if (objective.type === 'metro') check(log.arrived === day, 'Ride the metro from Central to Market Row first');
    check(!log.at || now - log.at >= 1200, 'Wait a moment before the next step');
  }
  for (const person of participants) {
    const log = person.adventure;
    log.at = now;
    if (++log.step !== route.steps.length) continue;
    log.streak = log.last === day - 1 ? log.streak + 1 : 1;
    log.last = day;
    log.count++;
    log.days.push(day);
    const bonus = { 3: 100, 7: 300, 15: 750 }[log.streak] || 0;
    let prize = route.coins;
    if (route.newYear && !log.edition) {
      prize = 1000;
      log.edition = true;
      award(person, 'Midnight 2027');
    }
    if (log.streak >= 30 && !log.champion) {
      log.champion = true;
      person.garage.jeep ??= { plate: 'ZITY 30', paint: '#29e1cd', fuel: 100, condition: 100 };
    }
    if (log.count >= 100) award(person, 'Legendary Adventurer');
    log.prize = prize + bonus;
    pay(person, log.prize, route.title + (bonus ? ' · streak +' + bonus : ''), now);
  }
}
