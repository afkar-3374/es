import { day, forecast, landmark } from '../src/town/city.mjs';

export function cityView(s, id, now) {
  const c = s.city,
    slot = forecast(now).slot;
  const groups = s.groups.filter((g) => g.members.includes(id));
  return {
    slot,
    stage: c?.slot === slot ? c.stage : 0,
    ready: c?.slot === slot && c.stage === 1 ? c.started + 5000 : 0,
    clubScore: Object.fromEntries(groups.map((g) => [g.id, c?.clubScore[g.id] || 0])),
    publicScore: c?.publicScore || 0,
  };
}

export function cityAction({ a, p, s, now, bill, own, h, group, friend, check, pick, cool }) {
  const c = (s.city ??= { slot: -1, stage: 0, clubScore: {}, publicScore: 0 }),
    v = (p.portfolio ??= { xp: 0, rep: 0, seen: [] }),
    today = day(now);
  const ev = forecast(now);
  if (c.slot !== ev.slot) {
    c.stage = 0;
    c.slot = ev.slot;
  }
  const site = landmark(a.site);
  const gain = (xp = 1) => {
    v.xp += xp;
    v.rep += xp;
  };
  switch (a.task) {
    case 'upgrade': {
      own();
      const item = pick(a.item, ['Alarm', 'Sofa', 'Solar panels', 'Terrace', 'Aquarium']);
      check(!h.additions?.includes(item), 'Already installed');
      bill(-60, 'Install ' + item);
      (h.additions ??= []).push(item);
      if (item === 'Alarm') {
        h.secure = true;
      }
      break;
    }
    case 'lock':
      own();
      check(h.additions?.includes('Alarm'));
      h.secure = !h.secure;
      break;
    case 'utilities': {
      own();
      check(h.paid !== today, 'Already paid today');
      bill(h.additions?.includes('Solar panels') ? -2 : -6, 'Water and electricity');
      h.paid = today;
      break;
    }
    case 'partner': {
      own();
      const q = friend();
      check(h.members.includes(q.id), 'Choose a household member');
      h.partner = h.partner === q.id ? null : q.id;
      break;
    }
    case 'clock':
      check(site?.service, 'Choose a workplace');
      v.clock = { id: site.id, at: now };
      break;
    case 'finish': {
      check(
        site?.service && v.clock?.id === site.id && now - v.clock.at >= 15000,
        'Complete a 15 second shift first',
      );
      cool('cityShift', 60000);
      const salary = 24 + Math.min(30, Math.floor(v.xp / 5) * 5);
      bill(salary, site.service);
      delete v.clock;
      gain();
      break;
    }
    case 'explore':
      check(site?.kind === 'trail' && !v.seen.includes(site.id), 'Already discovered');
      v.seen.push(site.id);
      gain();
      break;
    case 'relief': {
      check(a.slot === ev.slot && a.step === c.stage && c.stage < 2, 'Incident has changed');
      if (c.stage === 1) check(now - c.started >= 5000, 'Wait for the site to settle');
      const g = a.group ? group() : null;
      c.stage++;
      c.started = now;
      bill(35, 'Recovery · ' + ev.kind);
      gain(2);
      if (g) {
        c.clubScore[g.id] = (c.clubScore[g.id] || 0) + 1;
      } else c.publicScore++;
      break;
    }
    case 'show':
      check(site?.id === 'festival' && v.show !== today, 'Already checked in today');
      v.show = today;
      gain();
      break;
    default:
      check(false, 'Unknown city activity');
  }
}
