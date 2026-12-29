import sites from './island.json' with { type: 'json' };
export const districts = sites;
// Service routes keep the junction coordinates. Arrive on foot in the west plaza.
export const centralGate = {x:-16,z:15};
export const centralWalk = {x:centralGate.x,z:centralGate.z+6.8,yaw:0,pitch:0};

export const site = (id: string) => sites.find((d) => d.id === id)!;
export const limit = 2000,
  step = 20;
export const lakes = [
  [-610, 690, 210, 150],
  [260, -680, 240, 120],
];
// Free-travel destinations stay separate from the server's passport and fare IDs.
import offshore from './offshore.json' with {type:'json'};
export {offshore};
export const islands = [site('secret'), site('electro'), ...offshore];
export const bridge = { x: 840, start: 1350, end: 1660, half: 9 };
export const onBridge = (x: number, z: number) =>
  Math.abs(x - bridge.x) <= bridge.half && z >= bridge.start && z <= bridge.end;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function sample(x: number, z: number) {
  const coast = 1 - (x / 1680) ** 4 - (z / 1510) ** 4 + 0.044 * Math.sin(z / 98) * Math.sin(x / 154);
  let land = coast * 400;
  for (const [cx, cz, rx, rz] of lakes) land = Math.min(land, (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * rz);
  for (const d of islands) land = Math.max(land, 166 - Math.hypot(x - d.x, z - d.z));
  // The lagoon and its east footpath share the terrain grid with collisions.
  if(x>=1260 && x<=1700 && z>=1540 && z<=1940){
    const dx=x-1480,dz=z-1760;
    land=Math.max(land,Math.min(160-Math.abs(dx),dz+20,100-dz),
      Math.min(160-Math.abs(dx),-100-dz,dz+200),Math.min(20-Math.abs(dx-100),dz+120,20-dz));
    if(dz< -20 && dz> -100 && (dx<80||dx>120))land=-22;
  }
  if (land < 0) return Math.max(-12, land * 0.32);
  const hill = clamp((-z - 900) / 240) * clamp((land - 30) / 120);
  const summit = clamp((-z - 1320) / 120);
  return hill * (88 + summit * (54 + 35 * Math.sin(x / 86)));
}
// Shared triangulation for rendering, walking, vehicles and landing checks.
const stride = (2 * limit) / step + 1;
const heights = Float32Array.from({ length: stride ** 2 }, (_, i) =>
  sample((i % stride) * step - limit, Math.floor(i / stride) * step - limit),
);
export function terrain(x: number, z: number) {
  if (x>cone.x-200 && z<cone.z+200) {const r=Math.hypot(x-cone.x,z-cone.z);if(r<=200)return summitSurface(x-cone.x,z-cone.z,r);}
  if (!Number.isFinite(x + z) || Math.max(Math.abs(x), Math.abs(z)) >= limit) return -12;
  const a = (x + limit) / step,
    b = (z + limit) / step,
    i = Math.floor(a),
    j = Math.floor(b),
    u = a - i,
    v = b - j,
    k = i + j * stride;
  return u + v <= 1
    ? heights[k] * (1 - u - v) + heights[k + 1] * u + heights[k + stride] * v
    : heights[k + stride + 1] * (u + v - 1) + heights[k + 1] * (1 - v) + heights[k + stride] * (1 - u);
}
// Use the previous foot/wheel height to keep the two levels separate beneath the deck.
export function ground(x: number, z: number, previousY = Infinity) {
  if (onBridge(x, z)) return 0;
  const deck = flyover(x, z) || highwayLevel(x,z);
  return deck > 0 && previousY >= deck - 1 ? deck : terrain(x, z);
}
export const dry = (x: number, z: number) => ground(x, z) >= -0.01;
export const roads = [
  ['fort', 'beach', 'fair', 'harbour'],
  ['hills', 'forest', 'falls', 'adventure', 'airport'],
  ['airport', 'neon', 'sports', 'turbo'],
  ['fair', 'market', 'central', 'neon'],
  ['market', 'west', 'forest'],
  ['west', 'northwest'],
  ['fort', 'northwest', 'hills'],
  ['central', 'palm', 'valley', 'sports'],
  ['valley', 'turbo'],
  ['harbour', 'market'],
  ['valley', 'bridge', 'electro'],
];
export const roundaboutRoadRadius = 18.25;
export const roundabouts = new Set(['market', 'valley']);
// Kerb positions keep through traffic outside plazas, the fort and the wheel.
const stops: Record<string, { x: number; z: number }> = {
  central: { x: 0, z: 0 },
  hills: {x:-940,z:-1208},
  forest: {x:-320,z:-1188},
  falls: {x:340,z:-1228},
  adventure: {x:940,z:-1148},
  airport: {x:1340,z:-780},
  neon: {x:1260,z:-180},
  sports: {x:1320,z:420},
  turbo: {x:1110,z:1030},
  // Keep the island road entry east of the Electro Tower while preserving the district id.
  electro: {x:960,z:1790},
  harbour: {x:-1390,z:840},
  // Keep the road junction south of Wonder Bay's attraction footprint.
  valley: {x:560,z:656},
  palm: {x:0,z:635},
  market: { x: -640, z: 16 },
  fort: { x: -1480, z: -815 },
  // Keep the road junction south of Wonder Bay's attraction footprint.
  fair: { x: -1470, z: 330 },
  beach: { x: -1590, z: -320 },
  west: { x: -780, z: 0 },
  northwest: { x: -1420, z: -815 },
  bridge: { x: bridge.x, z: bridge.start },
};
export const node = (id: string) => stops[id] ?? site(id);
export const segments = roads.flatMap((path) => path.slice(1).map((b, i) => [path[i], b]));
export function route(from: string, to: string) {
  const queue = [{ id: from, cost: 0, path: [from] }],
    seen = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift()!;
    if (cur.id === to) return cur.path;
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    for (const pair of segments) {
      if (!pair.includes(cur.id)) continue;
      const next = pair[0] === cur.id ? pair[1] : pair[0];
      const a = node(cur.id),
        b = node(next);
      queue.push({ id: next, cost: cur.cost + Math.hypot(a.x - b.x, a.z - b.z), path: [...cur.path, next] });
    }
  }
  return [];
}

// Metres along and across the Central–Neon alignment, measured from midspan.
const east = node('neon');
export const span = Math.hypot(east.x, east.z);
export const bearing = Math.atan2(-east.z, east.x);
const ux = east.x / span,
  uz = east.z / span;
export function station(s: number, offset = 0) {
  return { x: east.x / 2 + ux * s - uz * offset, z: east.z / 2 + uz * s + ux * offset };
}
export function deckHeight(s: number) {
  const t = clamp((340 - Math.abs(s)) / 240);
  return 12 * t * t * (3 - 2 * t);
}
export function flyover(x: number, z: number) {
  return Math.abs(z * ux - x * uz) <= 8.5 ? deckHeight(x * ux + z * uz - span / 2) : 0;
}
export type RoadPoint = { x: number; z: number };
export function roadPath(from: string, to: string): RoadPoint[] {
  if (from === 'electro' && to === 'bridge') return roadPath(to, from).reverse();
  if (from === 'bridge' && to === 'electro') {
    // Stay on the Rainbow Bridge until it reaches Electro Island, then bend
    // east around the tower before meeting the offset district road stop.
    const start = node('bridge'), shore = { x: 840, z: 1660 }, end = node('electro');
    const path = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60, u = 1 - t;
      return {
        x: u * u * u * shore.x + 3 * u * u * t * shore.x + 3 * u * t * t * (end.x - 40) + t * t * t * end.x,
        z: u * u * u * shore.z + 3 * u * u * t * (shore.z + 85) + 3 * u * t * t * end.z + t * t * t * end.z,
      };
    });
    return [start, ...path];
  }
  if (roundabouts.has(from)) return roadPath(to, from).reverse();
  if (from === 'central' && to === 'market') {
    // Retain the central boulevard through the houses. Ease into the new
    // market alignment only after the last frontage.
    const start = node(from), end = node(to);
    return Array.from({ length: 81 }, (_, i) => {
      const t = i / 80, bend = clamp((t - .6) / .35);
      return { x: start.x + (end.x + roundaboutRoadRadius - start.x) * t,
        z: start.z + (end.z - start.z) * bend * bend * (3 - 2 * bend) };
    });
  }
  if (from === 'west' && to === 'market') {
    // Fan the western entrance away from the two coastal roads.
    const start = node(from),
      center = node(to);
    return Array.from({ length: 41 }, (_, i) => {
      const t = i / 40,
        angle = Math.atan2(start.z - center.z, start.x - center.x) + 0.25 * t * t * (3 - 2 * t);
      const r = Math.hypot(center.x - start.x, center.z - start.z) * (1 - t) + roundaboutRoadRadius * t;
      return { x: center.x + r * Math.cos(angle), z: center.z + r * Math.sin(angle) };
    });
  }
  if (roundabouts.has(to)) {
    const center = node(to), approach = node(from), length = Math.hypot(approach.x - center.x, approach.z - center.z);
    return [approach, { x: center.x + ((approach.x - center.x) * roundaboutRoadRadius) / length, z: center.z + ((approach.z - center.z) * roundaboutRoadRadius) / length }];
  }
  const a = node(from),
    b = node(to);
  if (from === 'forest' && to === 'west') return roadPath(to,from).reverse();
  if (from === 'west' && to === 'forest') {
    // Leave the residential blocks on the original tangent before the wooded climb.
    return [a,...Array.from({length:65},(_,i)=>{
      const t=i/64, u=.8+.2*t;
      return {x:a.x+(b.x-a.x)*u-87*Math.sin(Math.PI*t)**2, z:a.z+(b.z-a.z)*u};
    })];
  }
  if (from === 'hills' && to === 'northwest') return roadPath(to,from).reverse();
  if (from === 'northwest' && to === 'hills') {
    // Two sweeping bends with level approaches to the fort and the summit.
    return Array.from({length:121},(_,i)=>{
      const t=i/120, u=clamp((t-.21)/.79), sweep=Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)**2;
      return {x:a.x+(b.x-a.x)*t+58*sweep,z:a.z+(b.z-a.z)*t+48*sweep};
    });
  }
  if (from === 'airport' && to === 'adventure') return roadPath(to, from).reverse();
  if (from !== 'adventure' || to !== 'airport') return [a, b];
  // Wind through the eastern pass, easing to a straight approach at both stops.
  return Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    return {
      x: a.x + (b.x - a.x) * t + 65 * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t),
      z: a.z + (b.z - a.z) * t,
    };
  });
}
const localBase = Array.from({ length: 201 }, (_, i) => {
  const s = (i - 100) * 5;
  return station(s, -85 * Math.sin((s * Math.PI) / 500) * Math.cos((s * Math.PI) / 1000));
});
export const roundaboutCenter = localBase[60];
function cubic(a: RoadPoint, b: RoadPoint, c: RoadPoint, d: RoadPoint, t: number): RoadPoint {
  const u = 1 - t;
  return {
    x: u ** 3 * a.x + 3 * u ** 2 * t * b.x + 3 * u * t ** 2 * c.x + t ** 3 * d.x,
    z: u ** 3 * a.z + 3 * u ** 2 * t * b.z + 3 * u * t ** 2 * c.z + t ** 3 * d.z,
  };
}
const west = localBase[53], eastPoint = localBase[68], northWest = { x: roundaboutCenter.x - 20, z: roundaboutCenter.z + 23 }, northEast = { x: roundaboutCenter.x + 20, z: roundaboutCenter.z + 23 };
const roundaboutPass = [
  ...Array.from({ length: 6 }, (_, i) => cubic(west, { x: west.x + 11, z: west.z }, { x: northWest.x - 11, z: northWest.z }, northWest, i / 5)),
  ...Array.from({ length: 4 }, (_, i) => ({ x: northWest.x + ((northEast.x - northWest.x) * (i + 1)) / 5, z: northWest.z })),
  ...Array.from({ length: 6 }, (_, i) => cubic(northEast, { x: northEast.x + 11, z: northEast.z }, { x: eastPoint.x - 11, z: eastPoint.z }, eastPoint, (i + 1) / 6)),
];
export const localRoad = [...localBase.slice(0, 53), ...roundaboutPass, ...localBase.slice(69)];
// Pair only opposite approaches within 15 degrees of a straight line.
// Each arm can have one partner, even on skewed three-way intersections.
export function signalAxes(directions: RoadPoint[]) {
  const axes: number[] = [];
  let count = 0;
  for (let i = 0; i < directions.length; i++) {
    if (axes[i] !== undefined) continue;
    axes[i] = count++;
    const a = directions[i];
    const opposite = directions.findIndex((b, j) =>
      j > i && axes[j] === undefined && a.x*b.x + a.z*b.z < -Math.cos(Math.PI/12));
    if (opposite >= 0) axes[opposite] = axes[i];
  }
  return axes;
}
export function signalLamp(elapsed: number, phase: number, period: number) {
  const t = ((elapsed + phase) % period + period) % period;
  // Nine seconds green, two amber, then one second clear before the next axis.
  return t < 9 ? 0 : t < 11 ? 1 : 2;
}

// Keep chase cameras below the tunnel soffit, overhead signs and flyover girders.
// Ease the height limit away from the covered section so changing views never snaps.
export function roadCameraY(x: number, z: number, wanted: number, base: number) {
  const a = node('hills'),
    b = node('forest');
  const tunnel = Math.max(0, Math.abs(x - (a.x + b.x) / 2) - 100, Math.abs(z - (a.z + b.z) / 2) - 19);
  const s = Math.abs(x * ux + z * uz - span / 2),
    lateral = Math.abs(z * ux - x * uz);
  const gantry = Math.max(0, lateral - 10, Math.min(Math.abs(s - 276), Math.abs(s - 337), Math.abs(s - 479)) - 3);
  const overhead = base < 3 && s < 100 ? 9 + Math.max(0, lateral - 10) * 0.5 : Infinity;
  for (const c of corridors) {
    const endDistance = Math.min(c.along(x, z), c.length - c.along(x, z));
    const clearance = Math.max(0, Math.abs(endDistance - c.start + 76) - 3, Math.abs(c.across(x, z)) - 10);
    if (clearance < 18) wanted = Math.min(wanted, base + 4.85 + clearance * 0.5);
    if (c.raised && base < 2 && Math.abs(c.along(x, z) - c.length / 2) < 22)
      wanted = Math.min(wanted, 6 + Math.max(0, Math.abs(c.across(x, z)) - 10) * 0.55);
  }
  return Math.min(wanted, 95.5 + tunnel * 0.4, deckHeight(s) + 4.9 + gantry * 0.5, overhead);
}

// The same longitudinal and lateral coordinates drive the mesh, deck height,
// side barriers, service roads, signs and map. Distances are world metres.
export const corridors = [
  ['airport', 'neon', 'Airport'],
  ['neon', 'sports', 'Stadium'],
  ['sports', 'turbo', 'Motorway'],
  ['fair', 'market', 'Bay'],
  ['harbour', 'market', 'Harbour'],
  ['valley', 'sports', 'Valley'],
  ['hills', 'forest', 'Summit'],
  ['forest', 'falls', 'Cascade'],
].map(([from, to, name]) => {
  const [a, b] = roadPath(from, to);
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const dx = (b.x - a.x) / length,
    dz = (b.z - a.z) / length;
  const point = (s: number, d = 0) => ({ x: a.x + s * dx - d * dz, z: a.z + s * dz + d * dx });
  const raised = from !== 'hills' && from !== 'forest';
  const start = raised ? (from === 'sports' ? 184 : 174) : 140;
  const ramp = Math.min(155, length / 2 - start - 28);
  // Two lanes per direction merge down to one at roundabout entrances.
  function halfWidth(s: number) {
    const gap = Math.min(roundabouts.has(from) ? s : Infinity, roundabouts.has(to) ? length - s : Infinity);
    const t = clamp((gap - 20) / 64);
    return 4.45 + 4.05 * t * t * (3 - 2 * t);
  }
  function height(s: number) {
    if (!raised) return 0;
    const t = clamp((Math.min(s, length - s) - start) / ramp);
    return 8.5 * t * t * (3 - 2 * t);
  }
  function serviceOffset(s: number) {
    const t = clamp((Math.min(s, length - s) - start + 48) / 46);
    return 5 + 14 * t * t * (3 - 2 * t);
  }
  function service(side: number) {
    const count = Math.ceil((length - 2 * (start - 48)) / 4);
    return Array.from({ length: count + 1 }, (_, i) => {
      const s = start - 48 + ((length - 2 * (start - 48)) * i) / count;
      return point(s, side * serviceOffset(s));
    });
  }
  return {
    from,
    to,
    name,
    length,
    raised,
    start,
    height,
    point,
    halfWidth,
    serviceOffset,
    dx,
    dz,
    yaw: Math.atan2(-dz, dx),
    along: (x: number, z: number) => (x - a.x) * dx + (z - a.z) * dz,
    across: (x: number, z: number) => (z - a.z) * dx - (x - a.x) * dz,
    frontage: [service(-1), service(1)],
    underpass: raised ? [point(length / 2, -19), point(length / 2, 19)] : [],
  };
});
// Roof tests use the same road coordinates as the portals, not a district radius.
export function roadShelter(x:number, y:number, z:number) {
  for (const c of corridors) {
    const offset = Math.abs(c.along(x,z) - c.length/2);
    if (c.name === 'Summit' && offset < 95 && Math.abs(c.across(x,z)) < 12.25)
      return y < terrain(x,z)+9;
    if (c.raised && offset < 11 && Math.abs(c.across(x,z)) < 8.3 && y < 7.5) return true;
  }
  const deck = flyover(x,z);
  return deck > 2 && y < deck - .75;
}
export const servicePaths = corridors.flatMap((c) => (c.raised ? [...c.frontage, c.underpass] : c.frontage));
export const highway = (a: string, b: string) =>
  corridors.find((c) => (c.from === a && c.to === b) || (c.from === b && c.to === a));

// A through vehicle stays on its deck. Below it only the transverse crossing
// is open. A car approaching from the verge cannot climb the embankment.
export function highwayLevel(x: number, z: number) {
  for (const c of corridors) {
    if (!c.raised || Math.abs(c.across(x, z)) > 8.65) continue;
    const h = c.height(c.along(x, z));
    if (h > 0) return h;
  }
  return 0;
}

// Follow the paved ring clockwise instead of cutting straight over its island.
// Quadratic turns keep the other junctions tangent to both connecting roads.
export function drivingPath(ids: string[]) {
  if (ids.length < 2) return [];
  const out = roadPath(ids[0], ids[1]);
  for (let i = 1; i < ids.length - 1; i++) {
    const center = node(ids[i]),
      next = roadPath(ids[i], ids[i + 1]);
    if (roundabouts.has(ids[i])) {
      const enter = out.at(-1)!,
        exit = next[0];
      const a = Math.atan2(enter.z - center.z, enter.x - center.x);
      const turn = (Math.atan2(exit.z - center.z, exit.x - center.x) - a + 2 * Math.PI) % (2 * Math.PI);
      const n = Math.ceil(turn * 10);
      for (let j = 0; j <= n; j++) {
        const angle = a + (turn * j) / n;
        out.push({ x: center.x + 13.5 * Math.cos(angle), z: center.z + 13.5 * Math.sin(angle) });
      }
      out.push(exit);
    } else {
      out.pop();
      const edge = (p: RoadPoint) => {
        const d = Math.hypot(p.x - center.x, p.z - center.z),
          f = Math.min(0.85, 10 / d);
        return { x: center.x + (p.x - center.x) * f, z: center.z + (p.z - center.z) * f };
      };
      const start = edge(out.at(-1)!),
        end = edge(next[1]);
      for (let j = 0; j <= 10; j++) {
        const t = j / 10,
          u = 1 - t;
        out.push({
          x: start.x * u * u + 2 * center.x * u * t + end.x * t * t,
          z: start.z * u * u + 2 * center.z * u * t + end.z * t * t,
        });
      }
    }
    out.push(...next.slice(1));
  }
  // Offset the centreline into the left lane. Average unit directions so
  // long straights do not dominate short segments at a turn.
  return out.map((p, i) => {
    const before = out[i - 1] ?? p, after = out[i + 1] ?? p;
    const incoming = Math.hypot(p.x - before.x, p.z - before.z) || 1;
    const outgoing = Math.hypot(after.x - p.x, after.z - p.z) || 1;
    const dx = (p.x - before.x) / incoming + (after.x - p.x) / outgoing;
    const dz = (p.z - before.z) / incoming + (after.z - p.z) / outgoing;
    const offset = 2.3 / (Math.hypot(dx, dz) || 1);
    return { x: p.x + dz * offset, z: p.z - dx * offset };
  });
}

// Choose the cheaper exit by road distance and guide drivers along their own
// level. The HUD still reports the straight-line distance to the destination.
export function highwayGuide(p: RoadPoint & { y: number }, goal: RoadPoint & { id: string }): RoadPoint {
  if(goal.id === 'secret')return goal;
  function remaining(id: string) {
    const ids = route(id, goal.id);
    if (!ids.length) return Infinity;
    return ids.slice(1).reduce((distance, next, i) => {
      const a = node(ids[i]),
        b = node(next);
      return distance + Math.hypot(a.x - b.x, a.z - b.z);
    }, 0);
  }
  for (const c of corridors) {
    const s = c.along(p.x, p.z),
      d = c.across(p.x, p.z);
    if (s < 34 || s > c.length - 34 || Math.abs(d) > 23) continue;
    if (c.raised && p.y < 3 && Math.abs(s - c.length / 2) < 5 && Math.abs(d) < 15) {
      return c.point(c.length / 2, c.across(goal.x, goal.z) >= 0 ? 19 : -19);
    }
    const local = Math.abs(d) > 8.5;
    if (local && Math.abs(Math.abs(d) - c.serviceOffset(s)) > 4.5) continue;
    const dir = s + remaining(c.from) < c.length - s + remaining(c.to) ? -1 : 1;
    const look = s + dir * (local ? 15 : 30);
    const lane = Math.sign(d)*Math.min(Math.abs(d),c.halfWidth(look)-1.8);
    return c.point(look, local ? Math.sign(d) * c.serviceOffset(look) : lane);
  }
  return streetGuide(p,goal,remaining);
}

// Project against the same polylines used to draw the road, including bends.
const streets = segments.map(([a, b]) => {
  const path = roadPath(a, b),
    distances = [0];
  for (let i = 1; i < path.length; i++)
    distances.push(distances[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  return { a, b, path, distances, length: distances.at(-1)! };
});
export function nearestStreet(p: RoadPoint) {
  let distance = Infinity,
    along = 0,
    street = streets[0];
  for (const link of streets) {
    for (let i = 1; i < link.path.length; i++) {
      const u = link.path[i - 1],
        v = link.path[i],
        dx = v.x - u.x,
        dz = v.z - u.z;
      const t = clamp(((p.x - u.x) * dx + (p.z - u.z) * dz) / (dx * dx + dz * dz));
      const gap = (p.x - u.x - t * dx) ** 2 + (p.z - u.z - t * dz) ** 2;
      if (gap >= distance) continue;
      distance = gap;
      along = link.distances[i - 1] + t * (link.distances[i] - link.distances[i - 1]);
      street = link;
    }
  }
  return { street, along, distance: Math.sqrt(distance) };
}

export function clearBoulevard(x: number, z: number) {
  for (const id of roundabouts) {
    const c = node(id);
    if (Math.hypot(c.x - x, c.z - z) < 21) return false;
  }
  const { street, distance } = nearestStreet({ x, z });
  return distance > (highway(street.a, street.b) ? 12 : 7);
}

function streetGuide(p: RoadPoint, goal: RoadPoint & { id: string }, remaining: (id: string) => number) {
  // Take the signed exit after circulating clockwise, never across the garden.
  for (const id of roundabouts) {
    const c = node(id),
      r = Math.hypot(p.x - c.x, p.z - c.z);
    if (r > 24) continue;
    const next = route(id, goal.id)[1];
    if (!next && id !== goal.id) return goal;
    const exit = next ? roadPath(id, next)[0] : goal;
    const a = Math.atan2(p.z - c.z, p.x - c.x),
      b = Math.atan2(exit.z - c.z, exit.x - c.x);
    const turn = (b - a + 2 * Math.PI) % (2 * Math.PI);
    if (turn < 0.24 || turn > 2 * Math.PI - 0.15) {
      if (!next) return goal;
      return { x: c.x + 35 * Math.cos(b), z: c.z + 35 * Math.sin(b) };
    }
    const angle = a + Math.min(turn, 0.52);
    return { x: c.x + 14 * Math.cos(angle), z: c.z + 14 * Math.sin(angle) };
  }
  const { street, along, distance } = nearestStreet(p);
  if (distance > 9) return goal;
  const { a, b, length, path, distances } = street;
  const forward = along + remaining(a) > length - along + remaining(b);
  const end = forward ? b : a;
  const ahead = along + (forward ? 20 : -20);
  if (ahead < 0 || ahead > length) {
    if (roundabouts.has(end)) return forward ? path.at(-1)! : path[0];
    const next = route(end, goal.id)[1];
    if (!next) return goal;
    const [u, v] = roadPath(end, next),
      dx = v.x - u.x,
      dz = v.z - u.z;
    const scale = 14 / Math.hypot(dx, dz);
    return { x: u.x + dx * scale, z: u.z + dz * scale };
  }
  let i = 1;
  while (distances[i] < ahead) i++;
  const f = (ahead - distances[i - 1]) / (distances[i] - distances[i - 1]);
  return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * f, z: path[i - 1].z + (path[i].z - path[i - 1].z) * f };
}

// A free excursion outside the fare and passport lists. The rim and apron
// are level. The road winds twice around the cone at a gentle climbing grade.
export const cone={x:1740,z:-1680};
export const peak={id:'peak',name:'Ember Peak',icon:'🌋',x:cone.x,z:cone.z+166,yaw:-Math.PI/2};
export const summitHeight=(r:number)=>r<16?42+r*.25:r<=34?46:r<160?(160-r)*46/126:r<=180?0:Math.max(-12,(180-r)*-.6);
// Fill under the outside lane to make a flat road bed. Blend it back
// into the hillside over a seven metre shoulder, including at both ends.
function roadSurface(r:number,offset:number){
 const base=summitHeight(r);
 if(offset<=-5||offset>=12)return base;
 const deck=summitHeight(r-offset-5);
 return deck+(base-deck)*clamp((offset-5)/7);
}
function summitSurface(dx:number,dz:number,r:number){
 const turns=Math.atan2(dx,dz)/(2*Math.PI);
 const turn=turns+Math.round((166-r)/72-turns);
 if(turn<0||turn>2)return summitHeight(r);
 return roadSurface(r,r-166+72*turn);
}
export function summitRoad(t:number,offset=0){
 const a=t*Math.PI*4,r=166-144*t+offset;
 return {x:cone.x+r*Math.sin(a),z:cone.z+r*Math.cos(a),y:roadSurface(r,offset)};
}
export function floodDepth(x:number,z:number,rain:number,wet:number){
 if(Math.abs(x+320)>45||Math.abs(z)>5)return 0;
 const basin=Math.max(0,1-((x+320)/45)**2-(z/5)**2);
 return basin*Math.max(0,wet-.6)*Math.min(1,rain*2)*.45;
}

// Sample both shoulders in track coordinates. The carriageway bends under
// the straight Market viaduct, so a fixed lateral offset can land in traffic.
export function railPiers(t: { x: number; z: number; length: number; c: number; s: number; y: number }) {
  const results: { u: number; feet: { v: number; bottom: number }[] }[] = [];
  const count = Math.ceil(t.length / (t.y === 12 ? 19.2 : 36));
  for (let j = 0; j <= count; j++) {
    // At skew road crossings, move a terminal bearing along the deck
    // until both feet clear the road, keeping it under the platform.
    const limit = j === 0 || j === count ? 13 : 0;
    for (let shift = 0; shift <= limit; shift++) {
      const u = (t.length * j) / count + (j === count ? -shift : shift);
      const foot = (v: number) => {
        const x = t.x + t.c * u + t.s * v,
          z = t.z - t.s * u + t.c * v;
        const { street, distance } = nearestStreet({ x, z });
        if (distance < (highway(street.a, street.b) ? 14 : 8.9)) return;
        for (const id of roundabouts) {
          const n = node(id);
          if (Math.hypot(n.x - x, n.z - z) < 23) return;
        }
        return { v, bottom: terrain(x, z) - t.y - 0.12 };
      };
      const center = foot(0);
      if (center) {
        results.push({ u, feet: [center] });
        break;
      }
      const feet = [];
      for (const side of [-1, 1]) {
        for (let i = 9; i <= 24; i += 1.5) {
          const f = foot(side * i);
          if (f) {
            feet.push(f);
            break;
          }
        }
      }
      if (feet.length === 2) {
        results.push({ u, feet });
        break;
      }
    }
  }
  return results;
}
