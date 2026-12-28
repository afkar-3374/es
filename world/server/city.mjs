import { day, forecast, landmark, price, course } from '../src/town/city.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };

const blank = () => ({ saved: 0, debt: 0, xp: 0, prestige: 0, rep: 0, raw: 0, cargo: 0, seen: [] });
const civic = () => ({
  slot: -1,
  stage: 0,
  stock: 0,
  treasury: 0,
  projects: 0,
  ballots: {},
  results: [],
  companies: [],
  clubScore: {},
  publicScore: 0,
});
const visible = (a, b) => b && (!a || (!a.block.includes(b.id) && !b.block.includes(a.id)));
function tally(c, show) {
  const out = {};
  for (const [voter, candidate] of Object.entries(c.ballots))
    if (show(voter) && show(candidate)) out[candidate] = (out[candidate] || 0) + 1;
  return out;
}
export function cityView(s, id, now) {
  const p = s.people[id],
    c = s.city || civic(),
    today = day(now),
    show = (k) => visible(p, s.people[k]);
  const results =
    c.day === today
      ? c.results.filter(
          (r) => show(r.id) && (!r.group || s.groups.some((g) => g.id === r.group && g.members.includes(id))),
        )
      : [];
  return {
    slot: forecast(now).slot,
    stage: c.slot === forecast(now).slot ? c.stage : 0,
    treasury: c.treasury,
    projects: c.projects,
    stock: c.stock,
    ballots: c.day === today ? tally(c, show) : {},
    vote: c.day === today && show(c.ballots[id]) ? c.ballots[id] : undefined,
    leader: show(c.leader) ? c.leader : undefined,
    results,
    rank: Object.values(s.people)
      .filter((q) => q.portfolio?.rep && show(q.id))
      .map((q) => ({ id: q.id, rep: q.portfolio.rep }))
      .sort((a, b) => b.rep - a.rep)
      .slice(0, 12),
    clubScore: Object.fromEntries(
      s.groups.filter((g) => g.members.includes(id)).map((g) => [g.id, c.clubScore[g.id] || 0]),
    ),
    publicScore: c.publicScore,
    companies: c.companies
      .filter((f) => show(f.id) && (f.owners.includes(id) || f.employees.includes(id) || f.invites.includes(id)))
      .map((f) => ({
        id: f.id,
        name: f.name,
        owners: f.owners.filter(show),
        employees: f.employees.filter(show),
        fund: f.fund,
        invited: f.invites.includes(id),
      })),
  };
}
export function cityAction({
  a,
  p,
  s,
  id,
  now,
  bill,
  pay,
  own,
  h,
  group,
  friend,
  other,
  check,
  int,
  text,
  pick,
  cool,
}) {
  const c = (s.city ??= civic()),
    v = (p.portfolio ??= blank()),
    today = day(now);
  if (c.day !== today) {
    const votes = Object.entries(tally(c, (k) => !!s.people[k])).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    if (votes.length) c.leader = votes[0][0];
    c.day = today;
    c.ballots = {};
    c.results = [];
  }
  const ev = forecast(now);
  if (c.slot !== ev.slot) {
    c.stage = 0;
    c.slot = ev.slot;
  }
  const site = landmark(a.site),
    firm = c.companies.find((f) => f.id === a.firm);
  const gain = (xp = 1) => {
    v.xp += xp;
    v.rep += xp;
  };
  const credit = (n, note) => {
    const tax = Math.floor(n * 0.05);
    bill(n - tax, note + ' · tax ' + tax);
    c.treasury += tax;
  };
  const manager = () =>
    check(firm && visible(p, s.people[firm.id]) && firm.owners.includes(id), 'Company owners only');
  switch (a.task) {
    case 'upgrade': {
      own();
      const item = pick(a.item, ['Alarm', 'Sofa', 'Solar panels', 'Terrace', 'Aquarium']);
      check(!h.additions?.includes(item), 'Already installed');
      bill(-60, 'Install ' + item);
      (h.additions ??= []).push(item);
      if (item === 'Alarm') {
        h.secure = true;
        h.access = 'private';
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
      check(site?.service && !v.retired, 'Choose a workplace');
      v.clock = { id: site.id, at: now };
      break;
    case 'finish': {
      check(
        site?.service && v.clock?.id === site.id && now - v.clock.at >= 15000 && !v.retired,
        'Complete a 15 second shift first',
      );
      cool('cityShift', 60000);
      const salary = 24 + Math.min(30, Math.floor(v.xp / 5) * 5);
      credit(salary, site.service);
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
      c.stage++;
      c.started = now;
      credit(35, 'Recovery · ' + ev.kind);
      gain(2);
      if (a.group) {
        const g = group();
        c.clubScore[g.id] = (c.clubScore[g.id] || 0) + 1;
      } else c.publicScore++;
      break;
    }
    case 'race': {
      const scope = a.group ? group().id : '';
      if (a.gate === 0) {
        v.race = { gate: 1, at: now, group: scope };
        break;
      }
      const race = v.race;
      check(
        race &&
          race.gate === a.gate &&
          race.group === scope &&
          now - race.at >= a.gate * 2000 &&
          now - race.at < 300000,
        'Run the gates in order within five minutes',
      );
      if (++race.gate === course.length) {
        const time = now - race.at;
        const old = c.results.find((r) => r.id === id && r.group === scope);
        if (!old || old.time > time) {
          c.results = c.results.filter((r) => r !== old);
          c.results.push({ id, time, group: scope });
          c.results.sort((a, b) => a.time - b.time);
          if (!old) {
            gain();
            if (scope) c.clubScore[scope] = (c.clubScore[scope] || 0) + 1;
            else c.publicScore++;
          }
        }
        delete v.race;
      }
      break;
    }
    case 'show':
      check(site?.id === 'festival' && v.show !== today, 'Already checked in today');
      v.show = today;
      gain();
      break;
    case 'vote': {
      const q = other();
      check(!c.ballots[id], 'One vote per day');
      c.ballots[id] = q.id;
      break;
    }
    case 'donate':
      bill(-10, 'City project');
      c.treasury += 10;
      break;
    case 'project':
      check(c.treasury >= 50 && (!c.leader || c.leader === id), 'Needs 50 coins and council approval');
      check(c.projects < 12, 'All gardens complete');
      c.treasury -= 50;
      c.projects++;
      break;
    case 'deposit':
    case 'withdraw': {
      const n = int(a.amount, 10000) * (a.task === 'deposit' ? 1 : -1);
      check(v.saved + n >= 0 && Number.isSafeInteger(v.saved + n), 'Check savings');
      bill(-n, n > 0 ? 'Savings deposit' : 'Savings withdrawal');
      v.saved += n;
      if (n > 0) v.interestDay = today;
      break;
    }
    case 'interest': {
      check(v.saved >= 100 && today > v.interestDay, 'Save at least 100 coins until tomorrow');
      bill(Math.min(25, Math.floor(v.saved / 100)), 'Savings interest');
      v.interestDay = today;
      break;
    }
    case 'loan': {
      check(!v.debt, 'Repay the existing loan first');
      if (a.kind === 'home') {
        own();
        check(h.level < 4);
        h.level++;
        v.debt = Math.ceil((h.level - 1) * 44);
        v.loan = 'Home improvement';
      } else {
        const kind = pick(a.kind, Object.keys(catalog.vehicles)),
          cost = catalog.vehicles[kind];
        check(cost > 0 && !p.garage[kind], 'Vehicle unavailable');
        p.garage[kind] = { paint: '#0b9eae', plate: 'Z ' + id.slice(-5), condition: 100, fuel: 100 };
        v.debt = Math.ceil(cost * 1.1);
        v.loan = kind;
      }
      break;
    }
    case 'repay': {
      const n = int(a.amount, v.debt);
      bill(-n, 'Loan repayment');
      v.debt -= n;
      if (!v.debt) delete v.loan;
      break;
    }
    case 'insure': {
      const kind = pick(a.kind, Object.keys(catalog.vehicles));
      check(p.garage[kind]?.condition >= 80 && !v.insured, 'Insure one maintained vehicle at a time');
      bill(-8, 'Garage insurance');
      v.insured = kind;
      break;
    }
    case 'claim': {
      const car = p.garage[v.insured];
      check(car && car.condition <= 70, 'Condition must be 70 or lower');
      car.condition = 100;
      delete v.insured;
      break;
    }
    case 'import':
      check(site?.id === 'port' && v.raw < 10, 'Import at the port, max 10');
      bill(-12, 'Component import');
      v.raw++;
      c.stock = Math.max(0, c.stock - 1);
      break;
    case 'make':
      check(site?.id === 'factory' && v.raw > 0 && v.cargo < 10, 'Take components to Assembly Works');
      v.raw--;
      v.cargo++;
      break;
    case 'export': {
      check(!a.firm || firm, 'Company unavailable');
      check(site?.id === 'warehouse' && v.cargo > 0, 'Deliver assembled goods to Freight Warehouse');
      const total = price(now, c.stock);
      check(total === a.quote, 'Price changed. Check the new quote');
      v.cargo--;
      c.stock = Math.min(25, c.stock + 1);
      if (firm) {
        check(
          visible(p, s.people[firm.id]) && (firm.employees.includes(id) || firm.owners.includes(id)),
          'Not on staff',
        );
        firm.fund += total - 18;
        credit(18, 'Company delivery');
      } else credit(total, 'Freight export');
      gain();
      break;
    }
    case 'found':
      check(!c.companies.some((f) => f.id === id), 'One company per founder');
      bill(-100, 'Company registration');
      c.companies.push({ id, name: text(a.name, 26), fund: 0, employees: [], owners: [id], invites: [] });
      break;
    case 'hire': {
      manager();
      const q = friend();
      check(
        !firm.owners.includes(q.id) &&
          !firm.employees.includes(q.id) &&
          !firm.invites.includes(q.id) &&
          firm.invites.length < 12,
      );
      firm.invites.push(q.id);
      break;
    }
    case 'join':
    case 'decline': {
      check(firm?.invites.includes(id) && visible(p, s.people[firm.id]));
      firm.invites = firm.invites.filter((k) => k !== id);
      if (a.task === 'join') {
        check(firm.employees.length < 12);
        firm.employees.push(id);
      }
      break;
    }
    case 'promote':
      manager();
      check(firm.id === id && firm.employees.includes(a.to) && visible(p, s.people[a.to]));
      firm.employees = firm.employees.filter((k) => k !== a.to);
      firm.owners.push(a.to);
      break;
    case 'quit':
      check(firm && firm.id !== id);
      firm.employees = firm.employees.filter((k) => k !== id);
      firm.owners = firm.owners.filter((k) => k !== id);
      break;
    case 'dividend': {
      manager();
      const owners = firm.owners.map((k) => s.people[k]);
      check(owners.every((q) => visible(p, q)));
      const share = Math.floor(firm.fund / owners.length);
      check(share > 0, 'No profits available');
      for (const q of owners) pay(q, share, 'Company dividend', now);
      firm.fund -= share * owners.length;
      break;
    }
    case 'luxury':
      check(!v.luxury);
      bill(-750, 'Collector edition · gold roadster');
      v.luxury = true;
      p.garage.car = { ...(p.garage.car || { plate: 'GOLD', condition: 100, fuel: 100 }), paint: '#ffba28' };
      break;
    case 'retire':
      check(!v.retired && v.xp >= 15 && !v.debt, 'Earn 15 XP and clear loans');
      v.retired = true;
      delete v.clock;
      break;
    case 'prestige':
      check(v.retired);
      v.prestige++;
      v.xp = 0;
      v.retired = false;
      break;
    default:
      check(false, 'Unknown city action');
  }
}
