import stops from '../src/town/stops.json' with { type: 'json' };
import { allowed, check } from './town.mjs';
// Only the server assigns the sender. Separate indoor rooms, direct signalling
// and block lists are enforced here, before packets go to another browser.
export function relay(db) {
  const streams = new Map(),
    beds = new Map(),
    positions = new Map();
  function room(id) {
    const h = beds.get(id);
    if (!h) return 0;
    if (allowed(db.data, db.data.homes[h], id)) return h;
    beds.delete(id);
    return 0;
  }
  function send(id, event, payload) {
    const a = db.data.people[id];
    for (const [dest, s] of streams) {
      const b = db.data.people[dest];
      if (id === dest || a?.block.includes(dest) || b?.block.includes(id)) continue;
      if (['t', 'd'].includes(event) && payload.t !== dest) continue;
      const privateCall =
        event === 'd' &&
        db.data.calls.some((c) => c.active && c.until > Date.now() && [c.to, c.from].includes(id) && [c.to, c.from].includes(dest));
      if (!privateCall && room(id) !== room(dest)) continue;
      if (['c', 'd', 't'].includes(event) && b?.mute.includes(id)) continue;
      s.write('data: ' + JSON.stringify({ event, payload }) + '\n\n');
    }
  }
  const leave = (id) => {
    positions.delete(id);
    streams.delete(id);
    send(id, 'bye', { i: id });
    beds.delete(id);
  };
  return {
    join(id, res) {
      streams.get(id)?.end();
      streams.set(id, res);
      res.on('close', () => {
        if (streams.get(id) === res) leave(id);
      });
      res.write('data: {"event":"ready"}\n\n');
    },
    invalidate() {
      for (const [id, res] of streams) {
        room(id);
        res.write('data: {"event":"update"}\n\n');
      }
    },
    drop(id) {
      streams.get(id)?.end();
      leave(id);
    },
    enter(id, plot) {
      check(!plot || allowed(db.data, db.data.homes[plot], id), 'Access denied');
      positions.delete(id);
      send(id, 'bye', { i: id });
      beds.set(id, plot);
      send(id, 'hi', { i: id });
    },
    atStop(id, index) {
      const pos = positions.get(id),
        stop = stops[index];
      return (
        Number.isInteger(index) && stop && pos && !room(id) && Date.now() - pos.at < 15000 && Math.hypot(pos.x - stop.x, pos.z - stop.z) < 38.1
      );
    },
    push(id, { event, payload }) {
      check(['s', 'hi', 'bye', 'c', 'g', 'd', 't'].includes(event) && payload && typeof payload === 'object' && !Array.isArray(payload));
      const p = db.data.people[id];
      const data = { ...payload, i: id, f: id, n: p?.name || String(payload.n || 'Visitor').slice(0, 20) };
      if (p) data.l = p.look;
      if (event === 's') {
        check(Array.isArray(data.p) && data.p.length === 3 && data.p.every((n) => Number.isFinite(n) && Math.abs(n) < 90000));
        data.room = room(id);
        positions.set(id, { x: data.p[0], z: data.p[2], at: Date.now() });
      }
      send(id, event, data);
    },
  };
}
