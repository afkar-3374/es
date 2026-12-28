// Guide stops are reliable places to look. More groups form across the island.
export const habitats = [
  { id: 'garden', title: 'Central garden', area: 'Zity Central', x: -18, z: 34, yaw: 0, pitch: -0.1 },
  { id: 'farm', title: 'Orchard pasture', area: 'Green Valley', x: 586, z: 597, yaw: 0, pitch: -0.08 },
  { id: 'wood', title: 'Forest clearing', area: 'Emerald Forest', x: -303, z: -1244, yaw: 0, pitch: -0.05 },
  { id: 'sea', title: 'Dolphin point', area: 'Sunset Beach', x: -1678, z: -342, yaw: Math.PI / 2, pitch: -0.16 },
  { id: 'market', title: 'Tea stall', area: 'Market Row', x: -618, z: -9, yaw: 0, pitch: -0.08 },
] as const;
export type Habitat = (typeof habitats)[number];
export type Site = Habitat['id'];
export const species = {
  tiger: ['Tiger', 'Observe', 'Tiger notices you.'],
  lion: ['Lion', 'Observe', 'Lion notices you.'],
  leopard: ['Leopard', 'Observe', 'Leopard notices you.'],
  cheetah: ['Cheetah', 'Observe', 'Cheetah notices you.'],
  bear: ['Bear', 'Observe', 'Bear notices you.'],
  wolf: ['Wolf', 'Observe', 'Wolf notices you.'],
  fox: ['Fox', 'Observe', 'Fox notices you.'],
  boar: ['Wild boar', 'Observe', 'Wild boar notices you.'],
  snake: ['Snake', 'Observe', 'Snake notices you.'],
  monitor: ['Monitor lizard', 'Observe', 'Monitor lizard notices you.'],
  eagle: ['Eagle', 'Observe', 'Eagle notices you.'],
  vulture: ['Vulture', 'Observe', 'Vulture notices you.'],
  buffalo: ['Buffalo', 'Observe', 'Buffalo notices you.'],
  horse: ['Horse', 'Observe', 'Horse notices you.'],
  sheep: ['Sheep', 'Observe', 'Sheep notices you.'],
  pig: ['Pig', 'Observe', 'Pig notices you.'],
  duck: ['Duck', 'Observe', 'Duck notices you.'],
  rabbit: ['Rabbit', 'Observe', 'Rabbit notices you.'],
  monkey: ['Monkey', 'Observe', 'Monkey notices you.'],
  shark: ['Shark', 'Observe', 'Shark notices you.'],
  crocodile: ['Crocodile', 'Observe', 'Crocodile notices you.'],
  cow: ['Cow', 'Offer grass', 'Chews a mouthful of grass.'],
  goat: ['Goat', 'Offer leaves', 'Nibbles the tender leaves.'],
  hen: ['Hen', 'Scatter grain', 'Pecks at the scattered grain.'],
  cat: ['Cat', 'Offer a treat', 'Purrs and curls its tail.'],
  dog: ['Kuttu', 'Give a biscuit', 'Wags his tail for a biscuit.'],
  deer: ['Spotted deer', 'Watch quietly', 'Lifts its ears, then returns to grazing.'],
  elephant: ['Elephant', 'Watch the trunk', 'Raises its trunk to smell the breeze.'],
  parrot: ['Parakeet', 'Watch the flock', 'Banks into a low circle.'],
  pigeon: ['Pigeon', 'Watch takeoff', 'Circles above the garden.'],
  gull: ['Gull', 'Watch the glide', 'Skims the waves.'],
  hornbill: ['Hornbill', 'Watch the canopy', 'Flies across the clearing.'],
  owl: ['Owl', 'Watch the owl', 'Turns its head towards you.'],
  dolphin: ['Dolphin', 'Watch a leap', 'Breaks the surface in a high arc.'],
  fish: ['Reef fish', 'Watch the shoal', 'Silver fins break the surface.'],
  turtle: ['Sea turtle', 'Watch the turtle', 'Paddles up for air.'],
} as const;
export type Kind = keyof typeof species;
export type Animal = {
  site: Site | 'range';
  kind: Kind;
  x: number;
  z: number;
  r: number;
  scale: number;
  seed: number;
};
export const animals: Animal[] = [];
function add(site: Site, kind: Kind, x: number, z: number, r: number, scale = 1) {
  animals.push({ site, kind, x, z, r, scale, seed: animals.length + 1 });
}
add('farm', 'cow', 582.5, 589, 2.1);

add('farm', 'goat', 588, 591, 1.5);

add('farm', 'hen', 585, 593, 1.1);

add('wood', 'deer', -306, -1250, 1.8);
add('wood', 'deer', -309, -1254, 1.45, 0.77);
add('wood', 'elephant', -299, -1253, 2.7);
add('wood', 'hornbill', -304, -1256, 6);
add('wood', 'owl', -307, -1252, 5);
add('garden', 'cat', -18.8, 29, 1.5);
add('market', 'dog', -622, -10, 1);
add('sea', 'turtle', -1686, -344, 1.9);
add('farm', 'parrot', 581, 587, 4, 0.94);
add('market', 'parrot', -623, -6, 3, 0.9);
for (let i = 0; i < 3; i++) {
  add('garden', 'pigeon', -16.4 + i * 1.25, 28 + i * 0.4, 2.4, 0.85 + i * 0.08);

  add('sea', 'gull', -1691 - i * 2, -345 + i * 3, 6 + i);
  add('sea', 'dolphin', -1694 - i * 5, -342 + i * 3, 6, 1 - i * 0.07);
}
for (let i = 0; i < 3; i++) add('sea', 'fish', -1686 - i * 0.54, -340 + i * 0.56, 1.6, 0.78 + i * 0.065);

add('wood', 'tiger', -317, -1260, 4);
add('wood', 'lion', -311, -1260, 4);
add('wood', 'leopard', -305, -1260, 4);
add('wood', 'cheetah', -299, -1260, 4);
add('wood', 'bear', -293, -1260, 4);
add('wood', 'wolf', -317, -1265, 4);
add('wood', 'fox', -311, -1265, 4);
add('wood', 'boar', -305, -1265, 4);
add('wood', 'snake', -299, -1265, 4);
add('wood', 'monitor', -293, -1265, 4);
add('wood', 'eagle', -317, -1270, 4);
add('wood', 'vulture', -311, -1270, 4);
add('farm', 'buffalo', 580, 586, 4);
add('farm', 'horse', 583, 586, 4);
add('farm', 'sheep', 586, 586, 4);
add('farm', 'pig', 589, 586, 4);
add('farm', 'duck', 592, 586, 4);
add('garden', 'rabbit', -14, 31, 4);
add('garden', 'monkey', -22, 31, 4);
add('sea', 'shark', -1694, -349, 4);
add('sea', 'crocodile', -1676, -348, 4);
const flyingKinds = new Set<Kind>(['eagle', 'vulture', 'parrot', 'pigeon', 'gull', 'hornbill', 'owl']);
export const isBird = (k: Kind) => flyingKinds.has(k);
export const aquatic = (k: Kind) => k === 'shark' || k === 'dolphin' || k === 'fish' || k === 'turtle';
export const domestic = (k: Kind) =>
  ['buffalo', 'horse', 'sheep', 'pig', 'duck', 'cow', 'goat', 'hen', 'cat', 'dog'].includes(k);
export function nearbyHabitat(x: number, z: number, range: number) {
  return habitats.find((h) => Math.hypot(x - h.x, z - h.z) < range);
}
export const activeAt = (kind: Kind, night: boolean) =>
  kind === 'owl'
    ? night
    : !night || ['wolf', 'leopard', 'fox', 'tiger', 'snake'].includes(kind) || kind === 'cat' || kind === 'turtle';

export type Point = { x: number; z: number };
export type Check = (kind: Kind, x: number, z: number) => boolean;
export function randomStream(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const temper: Record<Kind, [speed: number, comfort: number, space: number]> = {
  tiger: [1.42, 2, 0.7],
  lion: [1.65, 2, 0.7],
  leopard: [2.3, 2, 0.7],
  cheetah: [2.65, 2, 0.7],
  bear: [0.97, 2, 0.7],
  wolf: [1.42, 2, 0.7],
  fox: [1.65, 2, 0.7],
  boar: [2.3, 2, 0.7],
  snake: [2.65, 2, 0.7],
  monitor: [0.97, 2, 0.7],
  eagle: [1.42, 2, 0.7],
  vulture: [1.65, 2, 0.7],
  buffalo: [1.42, 2, 0.7],
  horse: [1.65, 2, 0.7],
  sheep: [2.3, 2, 0.7],
  pig: [2.65, 2, 0.7],
  duck: [0.97, 2, 0.7],
  rabbit: [1.42, 2, 0.7],
  monkey: [1.65, 2, 0.7],
  shark: [1.42, 2, 0.7],
  crocodile: [1.65, 2, 0.7],
  cow: [0.93, 1.65, 1.2],
  goat: [1.18, 1.8, 0.78],
  hen: [0.82, 2, 0.4],
  cat: [1.25, 1.75, 0.48],
  dog: [1.3, 1, 0.62],
  deer: [1.4, 5, 1],
  elephant: [1.12, 3, 1.85],
  parrot: [4.2, 3, 0.65],
  pigeon: [3.6, 3, 0.51],
  gull: [5.2, 3, 1],
  hornbill: [4.8, 4, 0.93],
  owl: [4.1, 4, 0.85],
  dolphin: [4.7, 3, 1.36],
  turtle: [0.81, 2, 0.68],
  fish: [1.95, 2, 0.28],
};
const tau = Math.PI * 2;
export type Activity =
  | 'pursuing'
  | 'drinking'
  | 'hiding'
  | 'climbing'
  | 'migrating'
  | 'guarding'
  | 'injured'
  | 'exploring'
  | 'foraging'
  | 'listening'
  | 'resting'
  | 'escaping'
  | 'feeding'
  | 'watching'
  | 'following'
  | 'gliding'
  | 'swimming';
export function createMotion(a: Animal, epoch = 0) {
  const random = randomStream(Math.imul(a.seed, 5737) ^ epoch);
  return {
    x: a.x,
    z: a.z,
    yaw: random() * tau,
    speed: 0,
    goalX: a.x,
    goalZ: a.z,
    random,
    kind: a.kind,
    seed: a.seed,
    phase: random() * tau,
    pace: 0.8 + random() * 0.42,
    activity: 'exploring' as Activity,
    remaining: 0,
    look: 0,
    attention: 0,
    breath: random() * tau,
    flap: random() * tau,
    tilt: 0,
    flight: 0,
    grounded: a.kind === 'pigeon',
    alarm: 0,
    leap: 0,
    nextLeap: random() * 7,
    zoom: 0,
    scared: false,
    hunger: (a.seed % 7) * 0.12,
    thirst: (a.seed % 5) * 0.18,
    fatigue: 0,
    hurt: false,
    rescued: false,
    young: a.scale < 0.85,
    rest: 0,
    need: 'resting' as Activity,
    safe: 0,
    think: 0,
    climb: 0,
    order: null as null | { activity: Activity; x: number; z: number; speed: number },
  };
}
export type Motion = ReturnType<typeof createMotion>;
const unit = (x: number) => Math.min(1, Math.max(0, x));
export function advance(
  m: Motion,
  a: Animal,
  dt: number,
  awake: boolean,
  player: Point,
  neighbors: Iterable<Motion>,
  valid: Check,
  react = false,
  vehicle = false,
  pet = false,
) {
  const k = a.kind,
    fly = isBird(k),
    swim = aquatic(k),
    rng = m.random;
  const [pace, comfort, size] = temper[k];
  const px = m.x - player.x,
    pz = m.z - player.z,
    dist = Math.hypot(px, pz);
  m.remaining -= dt;
  m.attention -= dt;
  m.nextLeap -= dt;

  if (m.attention <= 0) {
    m.look = (rng() - 0.5) * 1.45;
    m.attention = 0.6 + rng() * 2.7;
  }
  const baseX = pet ? player.x : a.x,
    baseZ = pet ? player.z : a.z;
  // An alarm can spread one hop. Relayed alarms decay instead of feeding back forever.
  m.alarm = Math.max(0, m.alarm - dt);
  const direct = dist < comfort * (vehicle ? 2.4 : 1);
  if (!pet && !react && (k === 'deer' || k === 'pigeon')) {
    if (direct) m.alarm = 2;
    else
      for (const n of neighbors)
        if (n !== m && n.kind === k && n.alarm > 1.65 && Math.hypot(n.x - m.x, n.z - m.z) < (fly ? 5 : 10)) {
          m.alarm = 1.45;
          break;
        }
  }
  const danger = !m.order && !pet && !react && (direct || m.alarm > 0);
  const startled = danger && !m.scared;
  m.scared = danger;
  const watching = react && !fly && !swim;
  const chase = pet && dist > 2.8;
  if (!awake && !chase && !danger && !watching && !react) {
    m.activity = 'resting';
    m.remaining = 0;
  } else if (watching) {
    m.activity = domestic(k) ? 'feeding' : 'watching';
    m.remaining = 0;
  } else if (chase) {
    m.activity = 'following';
    m.goalX = player.x + (px / dist) * 1.34;
    m.goalZ = player.z + (pz / dist) * 1.34;
    m.remaining = 0;
  } else if (m.remaining <= 0 || startled || (react && fly && (m.grounded || m.activity === 'foraging'))) {
    m.grounded = k === 'pigeon' && !danger && !react && rng() < 0.73;
    const pause = !swim && !danger && !react && m.activity === 'exploring' && rng() < (fly ? 0.38 : 0.68);
    if (pause) {
      m.activity = rng() < 0.67 ? 'foraging' : 'listening';
      m.remaining = 0.85 + rng() * (k === 'cow' ? 6 : 3.4);
    } else {
      m.activity = danger
        ? 'escaping'
        : swim
          ? 'swimming'
          : fly && !m.grounded && rng() < 0.4
            ? 'gliding'
            : 'exploring';
      m.remaining = danger ? 1.7 + rng() : 1.7 + rng() * 4.5;
      m.zoom = 0.5 + rng() * 0.68;
      if (m.grounded) m.zoom *= 0.19;
      for (let i = 0; i < 10; i++) {
        const angle =
          danger && i < 5
            ? Math.atan2(px, pz) + (rng() - 0.5) * 1.4
            : i < 3
              ? m.yaw + (rng() - 0.5) * 2.4
              : rng() * tau;
        const length = Math.min(a.r * (0.35 + rng()), pace * m.remaining * m.zoom * (danger ? 2 : 1));
        let x = m.x + Math.sin(angle) * length,
          z = m.z + Math.cos(angle) * length;
        if (Math.hypot(x - baseX, z - baseZ) > a.r) {
          if (i < 7) continue;
          x = baseX + Math.sin(angle) * a.r * 0.65;
          z = baseZ + Math.cos(angle) * a.r * 0.65;
        }
        if (!valid(k, x, z) || !valid(k, (x + m.x) / 2, (z + m.z) / 2)) continue;
        m.goalX = x;
        m.goalZ = z;
        break;
      }
    }
  }
  if (m.order && !pet && !react) {
    m.activity = m.order.activity;
    m.goalX = m.order.x;
    m.goalZ = m.order.z;
    m.zoom = m.order.speed;
  }
  const moving =
    m.order && !pet && !react
      ? m.order.speed > 0
      : m.activity === 'exploring' ||
        m.activity === 'following' ||
        m.activity === 'escaping' ||
        m.activity === 'gliding' ||
        m.activity === 'swimming';
  let dx = m.goalX - m.x,
    dz = m.goalZ - m.z;
  const gap = Math.hypot(dx, dz);
  if (moving && gap < 0.35) m.remaining = 0;
  dx /= Math.max(0.01, gap);
  dz /= Math.max(0.01, gap);
  let avoidX = 0,
    avoidZ = 0;
  for (const n of neighbors) {
    if (n === m || isBird(n.kind) !== fly || aquatic(n.kind) !== swim) continue;
    const x = n.x - m.x,
      z = n.z - m.z,
      d = Math.hypot(x, z);
    if (d < 0.001 || d > 13) continue;
    const space = size + temper[n.kind][2];
    if (d < space * 1.35) {
      const f = (3 * (1 - d / (space * 1.35))) / d;
      avoidX -= x * f;
      avoidZ -= z * f;
    } else if (n.kind === k && moving && !danger) {
      // Flocks match the heading of close neighbours and regroup when separated.
      const strength = m.grounded ? 0.08 : fly || swim ? 0.54 : 0.22;
      dx += strength * (Math.sin(n.yaw) + x / 7);
      dz += strength * (Math.cos(n.yaw) + z / 7);
    }
  }
  if (danger) {
    dx += (px * 3) / Math.max(0.1, dist);
    dz += (pz * 3) / Math.max(0.1, dist);
  }
  dx += avoidX;
  dz += avoidZ;
  const alert = watching || (m.activity === 'listening' && dist < 6);
  const angle = alert ? Math.atan2(-px, -pz) : moving ? Math.atan2(dx, dz) : m.yaw;
  const turn = Math.atan2(Math.sin(angle - m.yaw), Math.cos(angle - m.yaw));
  const steer = Math.min(1, dt * (k === 'elephant' ? 2.5 : danger ? 8 : 4.2));
  m.yaw += turn * steer;
  m.tilt += (Math.max(-0.6, Math.min(0.6, turn)) - m.tilt) * Math.min(1, dt * 4);
  const target = moving
    ? pace *
      m.pace *
      (chase ? Math.min(4, dist * 0.62) : danger || m.activity === 'escaping' ? 2.15 : m.zoom) *
      unit(gap * 1.45) *
      unit(1.25 - Math.abs(turn) * 0.6)
    : 0;
  m.speed += (target - m.speed) * (1 - Math.exp(-dt * (danger ? 9 : 4.2)));
  const nx = m.x + Math.sin(m.yaw) * m.speed * dt,
    nz = m.z + Math.cos(m.yaw) * m.speed * dt;
  if (m.speed > 0.005 && (pet || Math.hypot(nx - baseX, nz - baseZ) <= a.r) && valid(k, nx, nz)) {
    m.x = nx;
    m.z = nz;
  } else if (m.speed > 0.005) {
    m.speed = 0;
    m.remaining = 0;
  }
  m.phase += dt * (1.1 * m.pace + m.speed);
  m.breath += dt * (1.9 * m.pace + 0.22 * m.speed);
  m.flap += dt * ((k === 'gull' ? 5 : k === 'owl' ? 7 : 11) * m.pace + m.speed * 0.5);
  if (fly) {
    const airborne = react || (moving && (!m.grounded || danger || !!m.order));
    const altitude = airborne ? 1 : 0;
    m.flight += (altitude - m.flight) * (1 - Math.exp(-dt * (danger ? 7 : airborne ? 2.6 : 3.2)));
  }
  if (m.leap > 0) m.leap = Math.max(0, m.leap - dt * (k === 'dolphin' ? 0.74 : 1.8));
  else if (swim && awake && (m.nextLeap <= 0 || (react && m.nextLeap > 2))) {
    m.leap = 1;
    m.nextLeap = react ? 1.8 : 3 + rng() * 8;
  }
  return m;
}

// A district influences the odds, never the exact guest list. Sample whole
// cells, so turning the camera or walking a few metres cannot reroll a group.
type Area = 'shore' | 'city' | 'meadow' | 'woods' | 'ocean' | 'lake';
const pools: Record<Area, Kind[]> = {
  city: ['monkey', 'rabbit', 'cat', 'pigeon', 'parrot', 'hen', 'pigeon', 'cat'],
  meadow: [
    'buffalo',
    'horse',
    'sheep',
    'pig',
    'duck',
    'rabbit',
    'fox',
    'snake',
    'monitor',
    'cheetah',
    'lion',
    'boar',
    'goat',
    'hen',
    'cow',
    'parrot',
    'cat',
    'deer',
    'hornbill',
    'pigeon',
  ],
  woods: [
    'tiger',
    'leopard',
    'bear',
    'wolf',
    'monkey',
    'vulture',
    'eagle',
    'boar',
    'rabbit',
    'deer',
    'hornbill',
    'elephant',
    'parrot',
    'goat',
    'deer',
    'owl',
  ],
  shore: ['crocodile', 'monitor', 'gull', 'cat', 'pigeon', 'parrot', 'gull', 'goat'],
  ocean: ['shark', 'gull', 'dolphin', 'fish', 'fish', 'turtle', 'gull'],
  lake: ['fish', 'gull', 'fish', 'turtle'],
};
export function groupAt(
  i: number,
  j: number,
  epoch: number,
  night: boolean,
  height: (x: number, z: number) => number,
  clear: Check,
  urban: (x: number, z: number) => boolean,
) {
  const key = (i + 128) * 256 + (j + 128),
    rng = randomStream(Math.imul(key, 124013) ^ Math.imul(epoch, 3307));
  const x = (i + 0.16 + rng() * 0.68) * 36,
    z = (j + 0.16 + rng() * 0.68) * 36;
  if (Math.max(Math.abs(x), Math.abs(z)) > 1975) return [];
  const water = height(x, z) < 0;
  const coast = Math.abs(x) > 1530 || Math.abs(z) > 1380;
  const area: Area = water
    ? coast
      ? 'ocean'
      : 'lake'
    : coast
      ? 'shore'
      : urban(x, z)
        ? 'city'
        : z < -875
          ? 'woods'
          : 'meadow';
  const options = pools[area];
  const kind: Kind =
    night && !water && rng() < 0.58 ? (area === 'city' ? 'cat' : 'owl') : options[Math.floor(rng() * options.length)];
  const group: Animal[] = [];
  const count =
    kind === 'elephant' || kind === 'cat' || kind === 'owl' || kind === 'turtle'
      ? 1
      : 1 + Math.floor(rng() * (kind === 'fish' || isBird(kind) ? 4 : 3));
  for (let n = 0; n < count; n++) {
    for (let retry = 0; retry < 6; retry++) {
      const px = x + (rng() - 0.5) * 10,
        pz = z + (rng() - 0.5) * 10;
      if (!clear(kind, px, pz) || group.some((a) => Math.hypot(a.x - px, a.z - pz) < 1.8)) continue;
      group.push({
        site: 'range',
        kind,
        x: px,
        z: pz,
        scale: 0.7 + rng() * 0.41,
        seed: 1000 + key * 8 + n,
        r: isBird(kind) ? 35 : aquatic(kind) ? 25 : 16 + rng() * 10,
      });
      break;
    }
  }
  return group;
}

// The quest dog and the key safari sightings remain discoverable. A different
// mix of visiting animals joins them each time this area streams back in.
const guests: Record<Site, Kind[]> = {
  farm: ['goat', 'hen', 'deer', 'parrot', 'pigeon', 'cat', 'hornbill'],
  garden: ['parrot', 'hen', 'cat', 'pigeon', 'gull'],
  market: ['pigeon', 'hen', 'cat', 'parrot', 'gull'],
  wood: ['deer', 'parrot', 'goat', 'hornbill', 'pigeon'],
  sea: ['turtle', 'gull', 'fish'],
};
export function visitors(site: Site, seed: number, compact = false) {
  const rng = randomStream(seed),
    h = habitats.find((h) => h.id === site)!;
  // Rotate large visitors instead of mounting every predator at once.
  const rotating = animals.filter((a) => a.site === 'wood' && a.z <= -1260);
  const first = Math.floor(rng() * rotating.length);
  const flock: Animal[] = animals
    .filter(
      (a) =>
        a.site === site &&
        a.kind !== 'dog' &&
        (!rotating.includes(a) || (rotating.indexOf(a) + first) % rotating.length < 4),
    )
    .map((a) => ({
      ...a,
      r: isBird(a.kind)
        ? 18
        : aquatic(a.kind)
          ? a.kind === 'dolphin'
            ? 12
            : 6
          : a.kind === 'elephant'
            ? 8
            : a.kind === 'cat'
              ? 6
              : 5,
    }));
  const count = 1 + Math.floor(rng() * (site === 'sea' ? 2 : 4));
  const pool = [...guests[site]];
  for (let i = 0; i < count; i++) {
    const kind = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const x = site === 'sea' ? -1694 - rng() * 6 : h.x + (rng() - 0.5) * 11;
    const z =
      site === 'sea'
        ? h.z + (rng() - 0.5) * 15
        : h.z - (site === 'market' ? 1 : 5) - rng() * (site === 'market' ? 1.8 : 4);
    if (flock.some((a) => Math.hypot(x - a.x, z - a.z) < 1.6)) continue;
    flock.push({
      kind,
      site,
      x,
      z,
      scale: 0.66 + rng() * 0.42,
      r: isBird(kind) ? 22 : site === 'market' ? 2.5 : site === 'sea' ? 9 : 5,
      seed: 120 + i,
    });
  }
  if (compact) {
    // One draw for habitat scenery (none at sea). Keep the guide animals
    // and rotate the rest, including guest species, within the fast preset.
    const limit = site === 'sea' ? 13 : 9;
    const essentials = new Set(['cow','goat','hen','elephant','owl','hornbill','cat','dolphin','deer','turtle','fish','gull']);
    while (flock.length > limit) {
      const choices = flock.filter((a, i) => !essentials.has(a.kind) || flock.findIndex(b => b.kind === a.kind) !== i);
      if (!choices.length) break;
      flock.splice(flock.indexOf(choices[Math.floor(rng() * choices.length)]), 1);
    }
  }
  return flock;
}
