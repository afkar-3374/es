import errands from '../src/town/errands.json' with {type:'json'};
import {checkpoint} from '../src/town/city.mjs';
import {dayOf,inRange,plan} from '../src/town/adventure.mjs';
import {platformAt,doorAt} from '../src/town/rail.mjs';
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import sites from '../src/town/island.json' with { type: 'json' };
import stops from '../src/town/stops.json' with { type: 'json' };
import { allowed, check } from './town.mjs';
// Only the server assigns the sender. Separate indoor rooms, direct signalling
// and block lists are enforced here, before packets go to another browser.
export function relay(db, capacity = 64) {
  check(Number.isInteger(capacity) && capacity>0 && capacity<=256,'Invalid realtime capacity');
  const streams = new Map(),
    beds = new Map(),
    positions = new Map(),
    shares = new Map(),
    distant = new Map();
  function write(dest, event, payload) {
    const stream=streams.get(dest);
    if (!stream) return;
    if (stream.writableLength>262144) {
      stream.destroy();
      return;
    }
    stream.write('data: ' + JSON.stringify({ event, payload }) + '\n\n');
  }
  function permitted(from, to) {
    const a = db.data.people[from],
      b = db.data.people[to];
    return (
      from !== to &&
      streams.has(from) &&
      streams.has(to) &&
      !room(from) &&
      !room(to) &&
      a?.friends?.includes(to) &&
      b?.friends?.includes(from) &&
      !a.block.includes(to) &&
      !b.block.includes(from)
    );
  }
  function removeShare(key) {
    const entry = shares.get(key);
    if (!entry) return;
    const { from, to } = entry;
    clearTimeout(entry.timer);
    shares.delete(key);
    write(from, 'sharing', { i: to, on: false });
    write(to, 'hide', { i: from });
    distant.delete(key);
  }
  function clearShares(id) {
    for (const [key, v] of shares) if (v.from === id || v.to === id) removeShare(key);
  }
  function share(from, { to, on }) {
    check(typeof to === 'string' && typeof on === 'boolean' && /^[a-z0-9]{6,24}$/.test(to), 'Invalid resident');
    const key = from + ':' + to;
    if (!on) return removeShare(key);
    check(permitted(from, to), 'Both friends must be online and outside');
    if (shares.has(key)) return;
    const timer = setTimeout(() => removeShare(key), 300000);
    timer.unref();
    shares.set(key, { from, to, timer, until: Date.now() + 300000 });
    write(from, 'sharing', { i: to, on: true });
    const pos = positions.get(from);
    if (pos && Date.now() - pos.at < 10000) send(from, 's', pos.data);
  }
  function room(id) {
    const h = beds.get(id);
    if (!h) return 0;
    if (allowed(db.data, db.data.homes[h], id)) return h;
    beds.delete(id);
    return 0;
  }
  function inEarshot(id,dest){
    const p=positions.get(id),q=positions.get(dest);
    return !!p && !!q && room(id)===room(dest) && Date.now()-Math.min(p.at,q.at)<10000 &&
      Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<14;
  }
  function send(id, event, payload) {
    const a = db.data.people[id];
    for (const dest of streams.keys()) {
      const b = db.data.people[dest];
      if (id === dest || a?.block.includes(dest) || b?.block.includes(id)) continue;
      if (['t', 'd'].includes(event) && payload.t !== dest) continue;
      const privateCall =
        event === 'd' &&
        db.data.calls.some(
          (c) => c.active && c.until > Date.now() && [c.to, c.from].includes(id) && [c.to, c.from].includes(dest),
        );
      if (!privateCall && room(id) !== room(dest)) continue;
      if (['c', 'd', 't'].includes(event) && b?.mute.includes(id)) continue;
      if(db.previewWorld && event==='c' && !inEarshot(id,dest))continue;
      if (event === 's') {
        const key = id + ':' + dest,
          now = Date.now(),
          p = positions.get(id),
          q = positions.get(dest);
        const near = q && now - q.at < 10000 && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) <= 50;
        const shared = shares.get(key)?.until > now && permitted(id, dest);
        const riding = db.data.rides?.some((r) => r.from === id && r.to === dest && r.active && r.until > now);
        if (!streams.has(id)) {
          write(dest, 'presence', { i: id, n: payload.n, l: payload.l, online: false });
          continue;
        }
        if (!near && !shared && !riding) {
          // Keep presence alive without leaking coordinates, including parked vehicle data.
          if (!distant.has(key) || now - distant.get(key) > 2000) {
            write(dest, 'presence', { i: id, n: payload.n, l: payload.l, room: payload.room });
            distant.set(key, now);
          }
          continue;
        }
        distant.delete(key);
        write(dest, event, { ...payload, shared: !!shared });
      } else write(dest, event, payload);
    }
  }
  const leave = (id) => {
    clearShares(id);
    for (const key of distant.keys()) if (key.startsWith(id + ':') || key.endsWith(':' + id)) distant.delete(key);
    positions.delete(id);
    streams.delete(id);
    send(id, 'bye', { i: id });
    beds.delete(id);
  };
  return {
    canJoin: id=>streams.has(id)||streams.size<capacity,
    connected: id=>streams.has(id),
    stats: ()=>({online:streams.size, capacity}),
    join(id, res, plot = 0) {
      check(streams.has(id)||streams.size<capacity,'Town at capacity');
      check(!db.suspended?.(id),'Temporarily suspended');
      if (streams.has(id)) {
        const old = streams.get(id);
        leave(id);
        old.end();
      }
      if (plot && allowed(db.data, db.data.homes[plot], id)) beds.set(id, plot);
      streams.set(id, res);
      res.on('close', () => {
        if (streams.get(id) === res) leave(id);
      });
      res.write('data: {"event":"ready"}\n\n');
    },
    invalidate(reportsOnly=false) {
      for (const [key, v] of shares) if (!permitted(v.from, v.to)) removeShare(key);
      for (const [id, res] of streams) {
        if(db.suspended?.(id)){
          write(id,'revoked',{});
          leave(id);
          res.end();
          continue;
        }
        if(reportsOnly && !db.isStaff?.(id)) continue;
        room(id);
        write(id,'update',{rev:db.rev});
      }
    },
    drop(id) {
      const old = streams.get(id);
      leave(id);
      old?.end();
    },
    enter(id, plot) {
      check(!plot || allowed(db.data, db.data.homes[plot], id), 'Access denied');
      clearShares(id);
      positions.delete(id);
      send(id, 'bye', { i: id });
      beds.set(id, plot);
      send(id, 'hi', { i: id });
    },
    canTalk(id, dest, scope) {
      if (id === dest || !streams.has(id) || !streams.has(dest)) return false;
      const a = db.data.people[id],
        b = db.data.people[dest];
      if (a?.block.includes(dest) || b?.block.includes(id) || a?.mute.includes(dest) || b?.mute.includes(id)) return false;
      const now = Date.now();
      const call = db.data.calls.find(
        (c) => c.active && c.until > now && [c.to, c.from].some((k) => k === id || k === dest),
      );
      if (call) return scope === call.id && [call.from, call.to].includes(id) && [call.from, call.to].includes(dest);
      if (scope !== 'nearby' || room(id) !== room(dest)) return false;
      const p = positions.get(id),
        q = positions.get(dest);
      return !!p && !!q && now - Math.min(p.at, q.at) < 10000 && Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 14;
    },
    findPlayer(id,to){
      const a=db.data.people[id],b=db.data.people[to],p=positions.get(to)
      check(db.previewWorld&&typeof to==='string'&&id!==to&&streams.has(id)&&streams.has(to)&&
        !room(id)&&!room(to)&&!a?.block.includes(to)&&!b?.block.includes(id)&&!a?.mute.includes(to)&&!b?.mute.includes(id)&&
        !b?.space&&p?.data.joinable===true&&p.data.m===0&&Date.now()-p.at<9000,'Player is busy or has Find turned off')
      return {x:p.x,y:p.y,z:p.z}
    },
    atTask(id,a){
      const pos=positions.get(id),job=errands.find(j=>j.id===a.job)
      const target=Number.isInteger(a.step)&&job?.steps[a.step]
      return !!target && !!pos && !room(id)&&pos.data.m===0&&!pos.data.vehicleBay&&Date.now()-pos.at<5000&&
        Math.abs(pos.y)<2&&Math.hypot(pos.x-target.x,pos.z-target.z)<3&&
        (!target.move || pos.data.gesture===target.move)
    },
    atStamp(id, {site,plot,to}) {
      const d=site===undefined ? plots.find(p=>p.id===plot) : sites.find(p=>p.id===site);
      const pos=positions.get(id),now=Date.now();
      if(!d||!pos||room(id)||now-pos.at>=15000||Math.hypot(pos.x-d.x,pos.z-d.z)>60)return false;
      if(!to)return true;
      const other=positions.get(to);
      return !!other && !room(to) && now-other.at<10000 && Math.hypot(pos.x-other.x,pos.y-other.y,pos.z-other.z)<45;
    },
    atObjective(id,a){
      const now=Date.now(),pos=positions.get(id);
      if(!pos||room(id)||now-pos.at>10000||a.day!==dayOf(now)||!Number.isInteger(a.step))return false;
      const step=plan(a.day).steps[a.step];
      return !!step && inRange(step,pos,pos.data.m,pos.data.v?.[0]);
    },
    atMetro(id,ticket){
      const pos=positions.get(id);
      if(!ticket||!pos||room(id)||pos.data.m!==0||Date.now()-pos.at>10000)return false;
      const at=platformAt(pos);
      return !!doorAt(pos)&&at?.id===ticket.stops[0] && at.t.id===ticket.links[0];
    },
    atCity(id,a){
      const pos=positions.get(id),target=checkpoint(a,Date.now())
      if(!pos||!target||room(id)||Date.now()-pos.at>10000||pos.data.m!==0)return false
      const radius=a.task==='race'?3:a.task==='relief'?5:10
      return Math.abs(pos.y-target.y)<6 && Math.hypot(pos.x-target.x,pos.z-target.z)<=radius
    },
    atWork(id, site) {
      const pos = positions.get(id),
        d = sites.find((d) => d.id === site);
      return !!pos && !!d && !room(id) && Date.now() - pos.at < 15000 && Math.hypot(pos.x - d.x, pos.z - d.z) <= 60;
    },
    atStop(id, index) {
      const pos = positions.get(id),
        stop = stops[index];
      return (
        Number.isInteger(index) &&
        stop &&
        pos &&
        !room(id) &&
        Date.now() - pos.at < 15000 &&
        Math.hypot(pos.x - stop.x, pos.z - stop.z) < 38.1
      );
    },
    push(id, { event, payload }, solo = false) {
      check(!db.suspended?.(id),'Temporarily suspended');
      check(
        ['s', 'hi', 'bye', 'c', 'g', 'd', 't', 'share'].includes(event) &&
          payload &&
          typeof payload === 'object' &&
          !Array.isArray(payload),
      );
      if (event === 'share') return share(id, payload);
      if (event === 'bye') {
        clearShares(id);
        positions.delete(id);
      }
      const p = db.data.people[id];
      const data = { ...payload, i: id, f: id, n: p?.name || String(payload.n || 'Visitor').slice(0, 20) };
      if (p) data.l = p.look;
      if (event === 's') {
        check(
          Array.isArray(data.p) && data.p.length === 3 && data.p.every((n) => Number.isFinite(n) && Math.abs(n) < 90000),
        );
        if(db.previewWorld){
          data.glow=p?.glow
          if(!p?.bayItems?.includes(data.vehicleBay)||!['Scooter','Roadster'].includes(data.vehicleBay))delete data.vehicleBay
        }
        data.room = room(id);
        if (payload.room !== undefined && payload.room !== data.room) return;
        if (solo && positions.size >= capacity * 2) {
          for (const [key, last] of positions) {
            if (!streams.has(key) && Date.now() - last.at >= 15000) positions.delete(key);
          }
          check(positions.has(id) || positions.size < capacity * 2,'Location service busy. Try again soon.');
        }
        positions.set(id, { x: data.p[0], y: data.p[1], z: data.p[2], at: Date.now(), data });
      }
      if (!solo) send(id, event, data);
    },
  };
}
