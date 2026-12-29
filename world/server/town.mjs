import * as stableCity from './stableCity.mjs';
import errands from '../src/town/errands.json' with {type:'json'};
import {cityAction,cityView} from './city.mjs';
import {adventure} from './adventures.mjs';
import {dayOf} from '../src/town/adventure.mjs';
import { journey, dwell, run, ticketRoute, trackById, openAt } from '../src/town/rail.mjs';
import {living,quotes} from './living.mjs';
import { award, explore, sports } from './titles.mjs';
import { buyback, transferLimit, welcomeGrant } from '../src/town/economy.mjs';
import {career,orderFor} from './work.mjs';
import sites from '../src/town/island.json' with { type: 'json' };
import stops from '../src/town/stops.json' with { type: 'json' };
import catalog from '../src/town/catalog.json' with { type: 'json' };
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import { randomInt, randomUUID } from 'node:crypto';
export const empty = () => ({
  seq: 0,
  people: {},
  homes: {},
  holds: {},
  listings: [],
  jobs: [],
  groups: [],
  messages: [],
  events: [],
  posts: [],
  reports: [],
  games: [],
  calls: [],
  rides: [],
  invites: {},
});
export class Rule extends Error {}
export function check(ok, msg = 'Invalid request') {
  if (!ok) throw new Rule(msg);
}
const text = (s, n = 50) => {
  check(typeof s === 'string');
  const v = s.replace(/[\u0000-\u001f\u007f\u202a-\u202e]/g, '').trim();
  check(v.length > 0 && v.length <= n, 'Enter 1–' + n + ' characters');
  return v;
};
const pick = (v, list) => {
  check(list.includes(v), 'Choose an available option');
  return v;
};
const int = (n, max = 10000, min = 1) => {
  check(Number.isInteger(n) && n >= min && n <= max, 'Invalid amount');
  return n;
};
const color = (v) => {
  check(typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v), 'Invalid colour');
  return v;
};
const add = (a, v) => {
  if (!a.includes(v)) a.push(v);
};
const del = (a, v) => {
  const i = a.indexOf(v);
  if (i >= 0) a.splice(i, 1);
};
const log = (a, v, n = 100) => {
  a.unshift(v);
  a.length = Math.min(n, a.length);
};
const plot = (id) => plots[int(id, plots.length) - 1];
const find = (a, id) => {
  const item = a.find((v) => v.id === id);
  check(item, 'No longer available');
  return item;
};
const blocked = (p, q) => !!(p && q && (p.block.includes(q.id) || q.block.includes(p.id)));
function pay(p, amount, note, at, reference) {
  check(Number.isSafeInteger(p.coins + amount), 'Invalid balance');
  check(p.coins + amount >= 0, 'Not enough Spark Coins');
  p.coins += amount;
  if (p.coins >= 10000) award(p, 'Coin Collector');
  log(p.ledger, { amount, note, at, balance: p.coins, reference });
}
function stock(p, item, count) {
  pick(item, Object.keys(catalog.products));
  const qty = (p.items[item] || 0) + count;
  check(Number.isSafeInteger(qty) && qty >= 0, 'Item unavailable');
  if (qty) p.items[item] = qty;
  else delete p.items[item];
}
const guest = (k) => typeof k === 'string' && /^guest[a-f0-9]{12}$/.test(k);
function issue(s, a, now) {
  const name = text(a.name, 20),
    gender = pick(a.gender, ['male', 'female', 'another', 'private']),
    age = pick(a.age, ['under18', 'adult', 'private']);
  const number = ++s.seq,
    id = 'es' + String(number).padStart(6, '0');
  const p = (s.people[id] = {
    id,
    name,
    gender,
    age,
    look: int(a.look, 1048575, 0),
    joined: now,
    founder: number <= 1000,
    titles: number <= 1000 ? ['Founding Resident'] : [],
    featured: '',
    job: catalog.jobs[0],
    friends: [],
    requests: [],
    block: [],
    mute: [],
    fav: [],
    coins: 0,
    items: { Mango: 2, Chaya: 1 },
    ledger: [],
    garage: { cycle: { plate: 'ES ' + number, paint: '#62bba4' } },
    parked: 'cycle',
    shop: '',
    stamps: [],
    best: {},
    cool: {},
    welcome: false,
    space: false,
    tint: '#247e82',
  });
  pay(p, welcomeGrant, 'Sparkzz Zity · welcome grant', now);
  return id;
}
export function canShare(people) {
  return (
    people.every((p) => p.age === 'adult') ||
    (['male', 'female'].includes(people[0]?.gender) && people.every((p) => p.gender === people[0].gender))
  );
}
export function allowed(s, h, id) {
  if (!h || !s.people[id]) return false;
  const p = s.people[id],
    o = s.people[h.owner];
  if ([h.owner, ...h.members].some((k) => blocked(p, s.people[k]))) return false;
  return (
    h.owner === id ||
    h.members.includes(id) || (!h.secure && (
    h.access === 'public' ||
    (h.access === 'friends' && o.friends.includes(id)) ||
    (h.access === 'invitation' && h.guests.includes(id))))
  );
}
export function view(s, id, now = Date.now(), preview = false) {
  const p = s.people[id];
  const hidden = (k) => blocked(p, s.people[k]);
  const visible = (v) => !hidden(v.by);
  const involved = (v) => (v.from === id || v.to === id) && !hidden(v.from) && !hidden(v.to);
  const groups = s.groups
    .filter((g) => g.members.includes(id) || g.invites.includes(id))
    .map(g => g.members.includes(id)
      ? {...g, trip:g.trip?.until>now && !hidden(g.by) ? {...g.trip,ready:(g.trip.ready||[]).filter(k=>g.members.includes(k)&&!hidden(k))} : undefined}
      : {...g, trip:undefined, invites:[], members:[]});
  const homes = Object.values(s.homes).map((h) => {
    const owner = s.people[h.owner],
      key = h.owner === id || h.members.includes(id);
    const entry = allowed(s, h, id);
    const base = {
      plot: h.plot,
      owner: h.owner,
      style: h.style,
      wall: h.wall,
      title: hidden(h.owner) ? 'Home' : h.title,
      founder: owner.founder,
      access: h.access,
      entry,
      key,
      parked: owner.parked,
      vehicle: owner.garage[owner.parked],
      extras:h.extras,
      garden: h.garden,
      level: h.level,
      light: h.light,
      invited: h.invites.find((v) => v.id === id),
    };
    if (!entry) return base;
    const { floor, fabric, fan, door, photo, layout, members } = h;
    return {
      ...base,
      floor,
      fabric,
      fan,
      door,
      photo,
      layout,
      additions:h.additions,paid:h.paid,secure:h.secure,partner:h.members.includes(h.partner)?h.partner:undefined,
      corners:h.corners || {},
      members,
      ...(h.owner === id ? { invites: h.invites, guests: h.guests, history: h.history } : {}),
    };
  });
  return {
    now,city:(preview ? cityView : stableCity.cityView)(s,id,now),
    me: p ? {...p,quotes:quotes(now),career:career(p),shift:p.shift?{...p.shift,order:orderFor(p.shift)}:undefined} : null,
    sentRequests: p ? Object.values(s.people).filter(q => !hidden(q.id) && q.requests.includes(id)).map(q => q.id) : [],
    people: Object.values(s.people)
      .filter((q) => !hidden(q.id))
      .map(({ id, name, look, joined, founder, job, shop, tint, featured }) => ({ id, name, look, joined, founder, job, shop, tint, featured })),
    homes,
    holds: Object.values(s.holds).filter((h) => h.until > now),
    groups,
    messages: s.messages.filter(
      (m) => !hidden(m.from) && (m.group ? s.groups.some((g) => g.id === m.group && g.members.includes(id)) : involved(m)),
    ),
    events: s.events.filter((e) => visible(e) && e.at > now - 86400000).map(e => {
      const going = e.going.filter(k => !hidden(k));
      const scores = Object.fromEntries(going.filter(k => e.scores?.[k] !== undefined).map(k => [k, e.scores[k]]));
      return { ...e, going, scores };
    }),
    posts: s.posts.filter(visible),
    jobs: s.jobs.filter((v) => visible(v) && (!v.worker || v.by === id || v.worker === id)),
    businesses:Object.values(s.people).filter(q=>q.stall&&!hidden(q.id)).map(q=>({
      by:q.id,slot:q.stall.slot,title:q.shop,design:q.stall.design,until:q.stall.until,stars:q.stall.stars,count:q.stall.count
    })),
    pendingCollection:(s.deliveries||[]).some(d=>d.by===id&&!d.done&&hidden(d.seller)),
    deliveries:(s.deliveries||[]).filter(d=>[d.by,d.seller].includes(id)&&visible(d)&&!hidden(d.seller)),
    departures:(s.departures||[]).filter(d=>d.end>now).map(({service,start,end,seat})=>({service,start,end,seat})),
    listings: s.listings.filter(visible),
    games: s.games.filter(visible),
    calls: s.calls.filter((v) => involved(v) && v.until > now),
    rides: s.rides.filter((v) => involved(v) && v.until > now),
  };
}
// Run against a private draft. Only a successful action commits the draft.
// Missions reset on the India calendar. Only completed actions advance them.
function mission(p,now) {
  const day=Math.floor((now+19800000)/86400000);
  if(p.daily?.day!==day) p.daily={day, games:[], streak:p.daily?.day===day-1 && p.daily.claimed?p.daily.streak:0};
  return p.daily;
}
import {today,stock as bayStock} from '../src/newbiee/calendar.mjs'
export function act(s, id, a, now = Date.now(), preview = false) {
  if (a.op === 'register') return issue(s, a, now);
  const p = s.people[id];
  check(p, 'Please sign in again');
  const other = () => {
    const q = s.people[a.to];
    check(q?.id && q !== p && !blocked(p, q), 'Resident unavailable');
    return q;
  };
  const friend = () => {
    const q = other();
    check(p.friends.includes(q.id), 'Become friends first');
    return q;
  };
  const h = s.homes[a.plot],
    own = () => check(h && h.owner === id, 'Owner only');
  const key = () => check(h && (h.owner === id || h.members.includes(id)), 'House key needed');
  const homeOf = (k) => Object.values(s.homes).find((v) => v.owner === k);
  const bill = (n, note) => pay(p, n, note, now);
  const send = (to, body, group) => log(s.messages, { id: randomUUID(), from: id, to, body, group, at: now }, 5000);
  const cool = (k, ms) => {
    check(!p.cool[k] || p.cool[k] <= now, 'Please wait a little longer');
    p.cool[k] = now + ms;
  };
  const byMe = (v) => v.by === id;
  const row = () => ({ id: randomUUID(), by: id, at: now });
  const location = () => ({ x: int(a.x, 70000, -70000), z: int(a.z, 70000, -70000) });
  const group = () => {
    const g = find(s.groups, a.group);
    check(g.members.includes(id), 'Members only');
    return g;
  };
  const item = () => pick(a.item, Object.keys(catalog.products));
  switch (a.op) {
    case 'boutique': {
      check(preview)
      const owned=p.bayItems??=[]
      if(a.item){
        const item=pick(a.item,Object.keys(bayStock))
        check(!owned.includes(item),'Already owned')
        bill(-bayStock[item],item)
        owned.push(item)
      }
      if(a.look!==undefined){
        const look=int(a.look,8191,0)
        const premium=['Jacket','Sunset'][ (look&7)-6 ]
        check(!premium||owned.includes(premium)||(p.look&7)===(look&7),'Unlock this outfit first')
        p.look=look
      }
      break
    }
    case 'glow': {
      check(preview);
      const cost={Lagoon:35,Orchid:75,Sunrise:120};
      const style=pick(a.style,['Off','Festival',...Object.keys(cost)]);
      if(style==='Festival')check(p.glows?.includes(style))
      const unlocked=p.glows??=[];
      if(style!=='Off'&&!unlocked.includes(style)){
        bill(-cost[style],style+' glow');
        unlocked.push(style);
      }
      p.glow=style;
      break
    }
    case 'errand': {
      if(a.command==='cancel'){delete p.errand;break}
      const job=find(errands,a.job);
      if(a.command==='start'){
        check(!p.errand,'Finish or cancel the current task first');
        check((p.cool['route_'+job.id]||0)<=now,'Pick another task while this one resets');
        const event=today(now)
        if(a.daily)check(preview&&job.id===event.job&&p.bayDay!==event.day,'Daily already claimed or changed')
        p.errand={id:job.id,step:0,at:now,...(a.daily?{day:event.day}:{})};

        break
      }
      const route=p.errand;
      check(a.command==='step' && route?.id===job.id && a.step===route.step,'Task changed');
      const point=job.steps[route.step],prev=job.steps[route.step-1];
      if(prev)check(now-route.at>=Math.hypot(point.x-prev.x,point.z-prev.z)*100,'Walk to the next marker first');
      const event=today(now)
      if(a.to){
        const partner=friend()
        const theirs=partner.errand
        check(preview && route.day===event.day && theirs?.day===route.day && theirs.id===job.id && theirs.step===route.step,'Meet a friend on the same daily step')
        route.team=true
        theirs.team=true
      }
      route.at=now;
      if(++route.step===job.steps.length){
        bill(job.pay,job.name);
        if(preview&&route.day===event.day&&p.bayDay!==event.day){
          p.bayDay=event.day
          bill(event.bonus+(route.team?40:0),event.festival||'Daily adventure')
          if(event.festival){
            p.glows??=[]
            add(p.glows,'Festival')
            p.badgesBay??=[]
            add(p.badgesBay,event.festival+' · '+event.day)
          }
        }
        p.completedTasks=(p.completedTasks||0)+1;
        p.cool['route_'+job.id]=now+60000;
        delete p.errand;
      }
      break
    }
    case 'city':
      (preview ? cityAction : stableCity.cityAction)({a,p,s,id,now,bill,pay,own,h,group,friend,other,check,int,text,pick,cool});
      break;
    case 'paperTrade': case 'petCare': case 'bond': case 'renovate': case 'stay':
      living({a,p,id,now,h,own,other,friend,check,pick,text,bill,cool});
      break;
    case 'start': {
      const origin = text(a.origin, 32);
      if (origin.startsWith('home:')) {
        const home = s.homes[origin.slice(5)];
        check(home && (home.owner === id || home.members.includes(id)) && allowed(s, home, id), 'You need a current house key');
      } else
        check(
          origin==='aurora'||sites.some(d => d.id === origin),
          'Invalid starting point',
        );
      p.start = origin;
      break;
    }
    case 'featureTitle':
      check(a.title === '' || p.titles.includes(a.title), 'Earn this title first');
      p.featured = a.title;
      break;
    case 'profile':
      if(preview)check(a.look===p.look,'Use Style to change your outfit');
      p.name = text(a.name, 20);
      p.job = pick(a.job, catalog.jobs);
      p.look = int(a.look, 1048575, 0);
      p.tint = color(a.tint);
      break;
    case 'favourite':
      plot(a.plot);
      if (p.fav.includes(a.plot)) del(p.fav, a.plot);
      else add(p.fav, a.plot);
      break;
    case 'reserve':
    case 'claim': {
      const lot = plot(a.plot);
      check(!lot.shop && !h, 'Please choose a vacant home plot');
      check(!homeOf(id), 'You already own a home');
      const held = s.holds[a.plot];
      check(!held || held.until <= now || held.by === id, 'Another resident has reserved this plot');
      for (const [k, v] of Object.entries(s.holds)) if (v.by === id || v.until <= now) delete s.holds[k];
      if (a.op === 'reserve') {
        s.holds[a.plot] = { plot: a.plot, by: id, until: now + 300000 };
        break;
      }
      check(held?.by === id && held.until > now, 'Reserve this plot first');
      p.start = 'home:' + a.plot;
      award(p, 'Homeowner');
      s.homes[a.plot] = {
        plot: a.plot,
        owner: id,
        style: pick(a.style, catalog.styles),
        title: text(a.title, 32),
        wall: '#fff0cf',
        floor: '#aa6a42',
        fabric: '#06766f',
        light: true,
        fan: true,
        door: false,
        layout: 0,
        level: 1,
        access: 'private',
        members: [],
        invites: [],
        guests: [],
        garden: null,
        history: [],
      };
      break;
    }
    case 'roomCorner': {
      key();
      const slot=pick(a.slot,['Reading','Window','Hall']);
      const furniture=pick(a.furniture,['Empty','Bookcase','Planter','Floor lamp','Side table']);
      h.corners??={};
      h.corners[slot]=furniture;
      break;
    }
    case 'waterGarden':
      key();
      check(h.garden && h.garden.ready>now && !h.garden.watered,'Garden already watered or ready');
      h.garden.ready=Math.max(now,h.garden.ready-30000);
      h.garden.watered=true;
      break;
    case 'decorate':
      own();
      h.title = text(a.title, 32);
      h.wall = color(a.wall);
      h.floor = color(a.floor);
      h.fabric = color(a.fabric);
      h.style = pick(a.style, catalog.styles);
      h.layout = int(a.layout, 2, 0);
      h.access = pick(a.access, ['private', 'invitation', 'friends', 'public']);
      if (a.photo !== undefined) h.photo = a.photo ? image(a.photo) : '';
      break;
    case 'upgrade':
      check(h&&(h.owner===id||h.partner===id&&h.members.includes(id)),'Owner or co-owner only');
      check(h.level < 4, 'Fully upgraded');
      bill(-40 * h.level, 'House upgrade');
      h.level++;
      break;
    case 'switch':
      key();
      {
        const k = pick(a.which, ['fan', 'light', 'door']);
        h[k] = !h[k];
      }
      break;
    case 'invite': {
      own();
      const q = friend();
      check(!h.members.includes(q.id), 'Already lives here');
      if (a.guest) {
        add(h.guests, q.id);
        h.access = 'invitation';
      } else {
        check(canShare([p, ...h.members.map((k) => s.people[k]), q]), 'Sharing needs the same gender or everyone aged 18+');
        h.invites = h.invites.filter((v) => v.id !== q.id);
        h.invites.push({ id: q.id, rent: int(a.rent, 500, 0) });
      }
      send(q.id, (a.guest ? 'Guest pass' : 'Roommate invitation') + ' · ' + h.title);
      break;
    }
    case 'acceptHome':
    case 'declineHome': {
      check(h, 'No home');
      const invite = find(h.invites, id);
      if (a.op === 'acceptHome') {
        const household = [h.owner, ...h.members].map((k) => s.people[k]);
        check(household.every((q) => !blocked(q, p)) && p.friends.includes(h.owner), 'Invitation unavailable');
        check(canShare([...household, p]), 'Sharing needs the same gender or everyone aged 18+');
        check(h.members.length < 7, 'Household full');
        if (invite.rent) {
          bill(-invite.rent, 'Room rental · ' + h.title);
          pay(s.people[h.owner], invite.rent, 'Room rental', now);
        }
        add(h.members, id);
        del(h.guests, id);
        if (!homeOf(id)) p.start = 'home:' + a.plot;
      }
      del(h.invites, invite);
      break;
    }
    case 'revoke':
      check(h && a.to !== h.owner && (h.owner === id || a.to === id), 'Permission denied');
      if (s.people[a.to]?.start === 'home:' + a.plot) delete s.people[a.to].start;
      if(h.partner===a.to)delete h.partner;
      del(h.members, a.to);
      del(h.guests, a.to);
      h.invites = h.invites.filter((v) => v.id !== a.to);
      break;
    case 'visit':
      check(allowed(s, h, id), 'This home is locked');
      log(h.history, { id, at: now }, 40);
      break;
    case 'ring':
      check(h && h.owner !== id && !blocked(p, s.people[h.owner]));
      cool('bell', 30000);
      send(h.owner, '🔔 At your door · ' + h.title);
      break;
    case 'plant':
      key();
      check(!h.garden, 'Your garden is growing');
      h.garden = { crop: pick(a.crop, catalog.crops), ready: now + 120000 };
      break;
    case 'harvest':
      key();
      check(h.garden && h.garden.ready <= now, 'Garden still growing');
      stock(p, h.garden.crop, 3);
      h.garden = null;
      break;
    case 'friend': {
      const q = other();
      check(!p.friends.includes(q.id), 'Already friends');
      if (p.requests.includes(q.id)) {
        del(p.requests, q.id);
        add(p.friends, q.id);
        add(q.friends, id);
      } else add(q.requests, id);
      break;
    }
    case 'cancelFriend':
      del(other().requests, id);
      break;
    case 'decline':
      del(p.requests, a.to);
      break;
    case 'block': {
      if (guest(a.to)) {
        add(p.block, a.to);
        break;
      }
      const q = other();
      add(p.block, q.id);
      for (const [u, v] of [
        [p, q],
        [q, p],
      ]) {
        for (const job of s.jobs) if (job.by === u.id && job.worker === v.id) job.worker = '';
        if(u.spouse===v.id)delete u.spouse;
        if(u.family)del(u.family,v.id);
        if(u.invitesLife)u.invitesLife=u.invitesLife.filter(i=>i.from!==v.id);
        del(u.friends, v.id);
        del(u.requests, v.id);
        for (const house of Object.values(s.homes)) {
          if (house.owner === u.id) {
            del(house.members, v.id);
            del(house.guests, v.id);
            if(house.partner===v.id)delete house.partner;
            house.invites = house.invites.filter((i) => i.id !== v.id);
          }
          if (house.members.includes(id) && house.members.includes(q.id)) del(house.members, id);
        }
      }
      for (const k of ['rides', 'calls']) s[k] = s[k].filter((v) => ![id, q.id].includes(v.to) || ![id, q.id].includes(v.from));
      break;
    }
    case 'unblock':
      del(p.block, a.to);
      break;
    case 'mute': {
      const q = guest(a.to) ? { id: a.to } : other();
      if (p.mute.includes(q.id)) del(p.mute, q.id);
      else {
        add(p.mute, q.id);
        s.calls = s.calls.filter(c => ![id,q.id].includes(c.from) || ![id,q.id].includes(c.to));
      }
      break;
    }
    case 'space':
      p.space = !p.space;
      break;
    case 'report':
      cool('report', 3000);
      check(typeof a.to==='string' && a.to!==id && (guest(a.to) || s.people[a.to]?.id===a.to));
      check(!s.reports.some(r=>r.by===id && r.to===a.to && !r.review),'A report about this player is already open');
      s.reports.push({ ...row(), to: a.to, reason: text(a.body, 300) });
      break;
    case 'message':
      cool('dm', 500);
      if (a.group) send('', text(a.body, 350), group().id);
      else send(friend().id, text(a.body, 350));
      break;
    case 'group':
      check(s.groups.filter(byMe).length < 6);
      s.groups.push({ ...row(), title: text(a.title, 32), members: [id], invites: [], fund: 0, projects: [] });
      break;
    case 'inviteGroup': {
      const g = group(),
        q = friend();
      check(g.by === id && !g.members.includes(q.id));
      add(g.invites, q.id);
      send(q.id, 'Club invite · ' + g.title);
      break;
    }
    case 'joinGroup':
    case 'declineGroup': {
      const g = find(s.groups, a.group);
      check(g.invites.includes(id));
      del(g.invites, id);
      if (a.op === 'joinGroup') {
        check(g.members.every((k) => !blocked(p, s.people[k])));
        add(g.members, id);
      }
      break;
    }
    case 'partyReady': {
      const g=group();
      check(g.trip?.until>now && g.trip.until===a.until && !blocked(p,s.people[g.by]),'Meetup expired');
      g.trip.ready??=[];
      if(a.ready===true)add(g.trip.ready,id);
      else del(g.trip.ready,id);
      break;
    }
    case 'nextStop': {
      const g=group();
      check(g.by===id && g.trip?.until>now && g.trip.until===a.until && g.trip.route?.length>1,'Route unavailable');
      const route=g.trip.route.slice(1);
      g.trip={site:route[0],route,until:Math.max(now+600000,g.trip.until+1)};
      break;
    }
    case 'clubTrip': {
      const g=group();
      check(g.by===id,'Club host only');
      if(a.site===null)delete g.trip;
      else {
        const site=pick(a.site,sites.map(d=>d.id));
        g.trip={site,until:now+600000};
        if(a.route!==undefined){
          check(Array.isArray(a.route)&&a.route.length<=3 && a.route.length>0 && a.route[0]===site && new Set(a.route).size===a.route.length,'Choose different stops');
          g.trip.route=a.route.map(v=>pick(v,sites.map(d=>d.id)));
        }
      }
      break;
    }
    case 'leaveGroup': {
      const g = group();
      if(g.trip?.ready)del(g.trip.ready,id);
      del(g.members, id);
      if (g.by === id) {
        delete g.trip;
        if (g.members.length) g.by = g.members[0];
        else del(s.groups, g);
      }
      break;
    }
    case 'transfer': {
      const q = friend();
      check(q.friends.includes(id), 'Become friends first');
      const amount = int(a.amount, transferLimit);
      const reference = randomUUID();
      pay(p, -amount, 'Sent to ' + q.name + ' · ' + q.id, now, reference);
      pay(q, amount, 'Received from ' + p.name + ' · ' + p.id, now, reference);
      break;
    }
    case 'fund': {
      const g = group(),
        amount = int(a.amount);
      check(g.fund + amount <= 250, 'Contribution exceeds the remaining project cost');
      bill(-amount, g.title);
      g.fund += amount;
      for (const [target, name] of [
        [50, 'Garden'],
        [120, 'Pitch'],
        [250, 'Clubhouse'],
      ])
        if (g.fund >= target) add(g.projects, name);
      break;
    }
    case 'post':
      cool('post', 3000);
      log(s.posts, { ...row(), body: text(a.body, 280), photo: a.photo ? image(a.photo) : '' }, 80);
      break;
    case 'deletePost': {
      const post = find(s.posts, a.id);
      check(byMe(post));
      del(s.posts, post);
      break;
    }
    case 'event': {
      check(s.events.filter((e) => byMe(e) && e.at > now - 86400000).length < 10, 'Too many active events');
      const e = {
        ...row(),
        title: text(a.title, 60),
        type: pick(a.kind, catalog.festivals),
        at: a.at === 'now' ? now : int(a.at, now + 366 * 86400000, now - 60000),
        ...location(),
        going: [id],
      };
      s.events = s.events.filter((v) => v.at > now - 86400000);
      s.events.push(e);
      if (a.invite) {
        const time = new Date(e.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
        for (const k of p.friends) send(k, '📅 ' + e.title + ' · ' + time + ' IST · RSVP in Events');
      }
      break;
    }
    case 'rsvp': {
      const e = find(s.events, a.id);
      check(e.at > now - 86400000 && !blocked(p, s.people[e.by]));
      if (!byMe(e) && e.type.endsWith(' tournament'))
        check(now < e.at + catalog.tournamentMinutes * 60000, 'Tournament finished');
      if (byMe(e)) del(s.events, e);
      else if (e.going.includes(id)) del(e.going, id);
      else add(e.going, id);
      break;
    }
    case 'board': {
      const service=pick(a.service,Object.keys(catalog.attractions)),seat=int(a.seat,4);
      s.departures=(s.departures||[]).filter(d=>d.end>now);
      check(!s.departures.some(d=>d.by===id),'Wait for your current cycle to finish');
      const run=s.departures.find(d=>d.service===service&&d.start>now);
      const start=run?.start??now+12000;
      check(!s.departures.some(d=>d.service===service&&d.start===start&&d.seat===seat),'Choose a free seat');
      bill(-catalog.attractions[service],service);
      p.pass={service,seat,start,end:start+24000};
      s.departures.push({...p.pass,by:id});
      break;
    }
    case 'railBook': {
      if(a.cancel){delete p.railTicket;break}
      const driver=a.driver===true;
      const legs=journey(a.from,a.to,now);
      check(legs.length && (!driver||legs.length===1),'Choose a connected metro stop');
      p.railTicket={driver,stops:[a.from,...legs.map(l=>l.to)],links:legs.map(l=>l.id)};
      break;
    }
    case 'railExit': {
      const pass=p.metro,first=pass?.legs[0];
      if(first && first.depart===a.depart){
        if(a.transfer===true && pass.legs.length>1 && now>=first.end && now<first.end+20000){
          const rest=pass.legs.slice(1);
          p.railTicket={driver:false,prepaid:true,stops:[first.to,...rest.map(l=>l.to)],links:rest.map(l=>l.id)};
        }
        if(first.from==='central'&&first.to==='market'&&now>=first.end&&dayOf(first.end)===dayOf(now)&&p.adventure?.day===dayOf(now))p.adventure.arrived=dayOf(now);
        delete p.metro;
      }
      break;
    }
    case 'railSeat': {
      const pass=p.metro,leg=pass?.legs[0];
      check(leg&&pass.seat!==5&&leg.depart===a.depart&&now<leg.end,'Board a passenger train first');
      check(Number.isInteger(a.spot)&&a.spot>=0&&a.spot<=10,'Choose a bench seat');
      if(a.spot)for(const q of Object.values(s.people)){
        const other=q.metro?.legs[0];
        check(q===p||other?.id!==leg.id||other.from!==leg.from||other.depart!==leg.depart||q.metro.spot!==a.spot,'That seat is taken');
      }
      pass.spot=a.spot;
      break;
    }
    case 'metro': {
      const ticket=p.railTicket;
      check(ticket && ticket.stops[0]===a.from && ticket.links[0]===a.link,'Use the platform on your ticket');
      check(openAt(trackById(a.link),a.from,now),'Wait for open doors');
      const driver=ticket.driver,legs=ticketRoute(ticket,now);
      const occupied = new Set();
      for(const q of Object.values(s.people)){
        if(q===p || !q.metro)continue;
        // Transfers require another manual boarding and never reserve a future train.
        const current=q.metro.legs[0];
        if(current.id===legs[0].id && current.from===legs[0].from && current.depart===legs[0].depart)occupied.add(q.metro.seat);
      }
      const seat = (driver?[5]:[1,2,3,4]).find(n=>!occupied.has(n));
      check(seat,driver?'Cab already assigned':'Train full. Try the next departure.');
      cool('ticket',1500);
      if(!driver&&!ticket.prepaid)bill(-catalog.tickets['Zity Metro'],'Zity Metro');
      p.metro={legs,seat,stage:0};
      delete p.railTicket;
      break;
    }
    case 'cab': {
      const pass=p.metro, leg=pass?.legs[0];
      check(pass?.seat===5 && leg.depart===a.depart && pass.stage===a.stage,'Check your cab assignment');
      const t=now-leg.depart;
      if(pass.stage===0)check(t>=-dwell && t<0,'Dispatch while stopped');
      else if(pass.stage===1)check(t>=run/2 && t<run,'Brake on approach');
      else {
        check(pass.stage===2 && t>=run && t<run+30000,'Shift expired or incomplete');
        bill(35,'Metro driver · '+leg.from+' → '+leg.to);
      }
      pass.stage++;
      break;
    }
    case 'ticket': {
      const service = pick(a.service, Object.keys(catalog.tickets));
      check(service!=='Zity Metro','Use your booked metro platform');
      cool('ticket', 1500);
      bill(-catalog.tickets[service], service);
      break;
    }
    case 'lease': {
      check(!p.stall||p.stall.until<=now,'Already rented');
      const slot=Array.from({length:32},(_,i)=>i).find(i=>!Object.values(s.people).some(q=>q.stall?.until>now&&q.stall.slot===i));
      check(slot!==undefined,'Market full');
      bill(-50,'Market Row rent');
      p.shop=text(a.title,40);
      p.stall={stars:0,count:0,sales:0,costs:0,...p.stall,slot,design:pick(a.design,['Bakery','Boutique','Gallery']),until:now+604800000};
      award(p, 'Entrepreneur');
      p.stall.costs+=50;
      p.stall.rent=(p.stall.rent||0)+50;
      break;
    }
    case 'furnish':
      check(p.stall?.until>now,'Rent a stall first');
      p.stall.design=pick(a.design,['Bakery','Boutique','Gallery']);
      break;
    case 'supply':
      check(p.stall?.until>now,'Rent a stall first');
      stock(p,item(),3);
      bill(-catalog.products[a.item]*3,'Stock · '+a.item);
      p.stall.costs+=catalog.products[a.item]*3;
      p.stall.supplies=(p.stall.supplies||0)+catalog.products[a.item]*3;
      break;
    case 'collect': {
      const pending=(s.deliveries||[]).filter(d=>byMe(d)&&!d.done&&blocked(p,s.people[d.seller]));
      check(pending.length,'No pending items');
      for(const d of pending){stock(p,d.item,1);d.done=true}
      break;
    }
    case 'food': {
      const product = pick(a.item, catalog.food);
      s.deliveries ??= [];
      check(!s.deliveries.some(d=>byMe(d)&&!d.done),'Collect your previous delivery first');
      const price=catalog.products[product];
      bill(-price,'Town delivery · '+product);
      s.deliveries.unshift({...row(),seller:'town',item:product,price,done:false});
      break;
    }
    case 'deliver': {
      const d=find(s.deliveries||[],a.id);
      check(!d.done&&(d.seller===id||(byMe(d)&&now>=d.at+15000)),'Awaiting delivery');
      stock(s.people[d.by],d.item,1);
      d.done=true;
      break;
    }
    case 'rate': {
      const d=find(s.deliveries||[],a.id),stall=s.people[d.seller]?.stall;
      check(byMe(d)&&d.done&&!d.rating&&stall,'Completed orders only');
      d.rating=int(a.rating,5);
      stall.stars+=d.rating;
      stall.count++;
      break;
    }
    case 'shop':
      p.shop = text(a.title, 40);
      break;
    case 'checkout': {
      check(Array.isArray(a.lines) && a.lines.length>=1 && a.lines.length<=28,'Invalid basket');
      let total=0;
      const seen=new Set();
      for(const line of a.lines) {
        const item=pick(line?.item,Object.keys(catalog.products));
        check(!seen.has(item),'Duplicate product');
        seen.add(item);
        total+=int(line.qty,10)*catalog.products[item];
      }
      check(total===a.total,'Basket price changed');
      bill(-total,'Spark Mart · '+a.lines.map(l=>l.qty+' × '+l.item).join(', '));
      for(const line of a.lines) stock(p,line.item,line.qty);
      break;
    }
    case 'buy':
      stock(p, item(), 1);
      bill(-catalog.products[a.item], 'Bought · ' + a.item);
      break;
    case 'sell':
      stock(p, item(), -1);
      bill(buyback(a.item), 'Sold to town · ' + a.item);
      break;
    case 'make': {
      const raw = catalog.recipes[item()];
      check(raw);
      stock(p, raw, -1);
      stock(p, a.item, 1);
      if (catalog.food.includes(a.item)) award(p, 'Zity Chef');
      break;
    }
    case 'gift': {
      const q = friend();
      stock(p, item(), -1);
      stock(q, a.item, 1);
      send(q.id, '🎁 ' + a.item);
      break;
    }
    case 'list':
      check(p.shop, 'Name your shop first');
      stock(p, item(), -1);
      s.listings.push({ ...row(), item: a.item, price: int(a.price) });
      break;
    case 'order': {
      const l = find(s.listings, a.id),
        q = s.people[l.by];
      check(!blocked(p, q));
      if (!byMe(l)) {
        bill(-l.price, l.item + ' · ' + q.shop);
        pay(q, l.price, 'Sold ' + l.item + ' · ' + p.name, now);
        award(q, 'Entrepreneur');
        if(a.delivery)check(q.stall?.until>now,'Delivery unavailable. Choose pickup.');
        if(q.stall?.until>now){
          q.stall.sales+=l.price;
          s.deliveries??=[];
          s.deliveries.unshift({...row(),seller:q.id,item:l.item,price:l.price,done:!a.delivery});
          if(a.delivery){check(!s.deliveries.slice(1).some(d=>!d.done&&d.by===id),'Collect your previous delivery first');del(s.listings,l);break}
        }
      }
      stock(p, l.item, 1);
      del(s.listings, l);
      break;
    }
    case 'shift': {
      const role=pick(a.role,Object.keys(catalog.shifts));
      if(!a.id){
        check(!p.shift,'Finish or leave the current shift');
        cool('townShift',15000);
        p.shift={id:randomUUID(),role,step:0};
      }else{
        const shift=p.shift;
        check(shift&&a.id===shift.id&&role===shift.role,'Shift ended');
        if(a.leave){delete p.shift;break}
        const tasks=catalog.shifts[role];
        check(tasks[shift.step]===a.task,'Follow the work order');
        if(++shift.step===tasks.length){
          const {shifts,earned,pay:reward,roles}=career(p);
          bill(reward,'Town shift · '+role);
          p.career={shifts:shifts+1,earned:earned+reward,roles:{...roles,[role]:(roles[role]??0)+1}};
          if(role==='Fisher')stock(p,'Fish',1);
          if(role==='Farmer')stock(p,'Mango',1);
          delete p.shift;
        }
      }
      break;
    }
    case 'job': {
      const price = int(a.price);
      check(s.jobs.filter(byMe).length < 10, 'Too many open jobs');
      if(a.shift)check(p.stall?.until>now&&a.role==='Shopkeeper','Active shop required');
      bill(-price, 'Job escrow');
      s.jobs.push({ ...row(), shift:!!a.shift, title: text(a.title, 90), role: pick(a.role, catalog.jobs), price, ...location(), worker: '' });
      break;
    }
    case 'work': {
      const job = find(s.jobs, a.id);
      if (a.expectedWorker !== undefined) check(a.expectedWorker === job.worker, 'Job changed. Review it again.');
      if (byMe(job)) {
        const q = s.people[job.worker] || p;
        pay(q, job.price, job.worker ? 'Work · ' + job.title : 'Escrow refund', now);
        if(job.shift&&job.worker&&p.stall){
          p.stall.costs+=job.price;
          p.stall.payroll=(p.stall.payroll||0)+job.price;
        }
        del(s.jobs, job);
      } else if (job.worker === id) job.worker = '';
      else {
        check(!job.worker && !blocked(p, s.people[job.by]), 'Unavailable');
        job.worker = id;
        send(job.by, 'I accepted your job · ' + job.title);
      }
      break;
    }
    case 'garage': {
      const kind = pick(a.kind, Object.keys(catalog.vehicles));
      const existing = p.garage[kind];
      if (a.service === 'fuel' || a.service === 'repair') {
        check(existing, 'Buy this vehicle first');
        const cost = a.service === 'fuel' ? 15 : 20;
        bill(-cost, a.service === 'fuel' ? 'Fuel · ' + kind : 'Repair · ' + kind);
        if (a.service === 'fuel') existing.fuel = 100;
        else existing.condition = 100;
        break;
      }
      const plate = text(a.plate, 12).toUpperCase();
      if (!existing) bill(-catalog.vehicles[kind], 'Garage · ' + kind);
      p.garage[kind] = { plate, paint: color(a.paint), fuel: existing?.fuel ?? 100, condition: existing?.condition ?? 100 };
      p.parked = kind;
      break;
    }
    case 'vehicleDrive': {
      const kind = pick(a.kind, Object.keys(catalog.vehicles)), vehicle = p.garage[kind];
      check(vehicle, 'Buy this vehicle first');
      vehicle.fuel ??= 100;
      vehicle.condition ??= 100;
      check(vehicle.fuel >= 4, 'Out of fuel · refuel in Garage');
      check(vehicle.condition >= 5, 'Needs repair · visit Garage');
      vehicle.fuel = Math.max(0, vehicle.fuel - 4);
      vehicle.condition = Math.max(0, vehicle.condition - 1);
      break;
    }
    case 'call':
    case 'ride': {
      const q = a.op === 'call' ? friend() : other(),
        k = a.op + 's';
      if (k === 'calls') {
        check(!q.mute.includes(id) && !p.mute.includes(q.id), 'Call unavailable');
        check(!s.calls.some(c => c.until > now && [c.from,c.to].includes(q.id)), 'Friend is busy');
      }
      cool(k, 3000);
      s[k] = s[k].filter((v) => v.until > now);
      check(!s[k].some((v) => [v.from, v.to].includes(id)), 'Already pending');
      s[k].push({ id: randomUUID(), from: id, to: q.id, active: false, until: now + 60000 });
      break;
    }
    case 'answer':
    case 'end': {
      const arr = s[pick(a.kind, ['calls', 'rides'])],
        v = find(arr, a.id);
      check(v.to === id || v.from === id);
      if (a.op === 'end') del(arr, v);
      else {
        check(v.to === id && !v.active && v.until > now && !blocked(p, s.people[v.from]));
        check(!arr.some((w) => w.active && w.until > now && [w.from, w.to].some((k) => [v.from, v.to].includes(k))), 'Already busy');
        v.active = true;
        v.until = now + 1800000;
      }
      break;
    }
    case 'checkin': {
      const stop = stops[int(a.stop, stops.length - 1, 0)];
      p.tour ??= [];
      check(!p.tour.includes(stop.name), 'Already in your passport');
      p.tour.push(stop.name);
      bill(10, 'Kasaragod · ' + stop.name);
      break;
    }
    case 'stamp': {
      const name = a.site === undefined ? plot(a.plot).place : sites.find(d=>d.id===a.site)?.name;
      check(name, 'Unknown district');
      check(!p.stamps.includes(name), 'Already stamped');
      p.stamps.push(name);
      explore(p);
      bill(10, 'Passport · ' + name);
      if (a.to && friend().id && !p.welcome) {
        p.welcome = true;
        bill(20, 'First trip with a friend');
      }
      break;
    }
    case 'adventure':
    case 'adventureTeam':
    case 'adventureStyle':
      adventure(p,friend,a,now,check,pay);
      break;
    case 'dailyPrize': {
      const d=mission(p,now);
      check(!d.claimed && d.games.length>=2,'Score in two different games today');
      d.claimed=true;
      d.streak++;
      const prize=15+5*Math.min(7,d.streak);
      bill(prize,'Daily double · day '+d.streak);
      if(d.streak%7===0)stock(p,'Pearl',1);
      break;
    }
    case 'play': {
      const k = pick(a.kind, catalog.games),
        score = int(a.score, 1000, 0);
      cool('play', 12000);
      p.best[k] = Math.max(score, p.best[k] || 0);
      log(s.games, { ...row(), kind: k, score }, 150);
      for (const e of s.events) {
        if (e.type !== k + ' tournament' || !e.going.includes(id) || blocked(p, s.people[e.by])) continue;
        if (now < e.at || now >= e.at + catalog.tournamentMinutes * 60000) continue;
        e.scores ??= {};
        e.scores[id] = Math.max(score, e.scores[id] ?? 0);
      }
      if (score > 0) {
        add(mission(p,now).games,k);
        if (sports.has(k)) award(p, sports.get(k));
        if (k === 'Fishing') stock(p, randomInt(15) ? 'Fish' : 'Pearl', 1);
        else if (k === 'Treasure hunt') stock(p, randomInt(6) ? 'Shell' : 'Pearl', 1);
        else if(!preview)bill(3, k);
      }
      break;
    }
    default:
      throw new Rule('Unknown action');
  }
  return id;
}
function image(data) {
  check(typeof data === 'string' && data.length <= 65000 && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(data), 'Use a small JPEG');
  return data;
}
