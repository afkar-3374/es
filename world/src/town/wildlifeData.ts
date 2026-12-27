// Locations are outside the road and housing footprints. Each animal has a
// small home range. The same clock drives idle routes in different browsers.
export const habitats = [
  { id: 'garden', title: 'Central garden', area: 'Zity Central', x: 0, z: 31, yaw: 0, pitch: -0.1 },
  { id: 'farm', title: 'Orchard pasture', area: 'Green Valley', x: 586, z: 597, yaw: 0, pitch: -0.08 },
  { id: 'wood', title: 'Forest clearing', area: 'Emerald Forest', x: -303, z: -1244, yaw: 0, pitch: -0.05 },
  { id: 'sea', title: 'Dolphin point', area: 'Sunset Beach', x: -1678, z: -342, yaw: Math.PI / 2, pitch: -0.16 },
  { id: 'market', title: 'Tea stall', area: 'Market Row', x: -618, z: -9, yaw: 0, pitch: -0.08 },
] as const;
export type Habitat = (typeof habitats)[number];
export type Site = Habitat['id'];
export const species = {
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
export type Animal = { site: Site; kind: Kind; x: number; z: number; r: number; scale: number; seed: number };
export const animals: Animal[] = [];
function add(site: Site, kind: Kind, x: number, z: number, r: number, scale = 1) {
  animals.push({ site, kind, x, z, r, scale, seed: animals.length + 1 });
}
add('farm', 'cow', 582.5, 589, 2.1);
add('farm', 'cow', 587, 586, 1.45, 0.72);
add('farm', 'goat', 588, 591, 1.5);
add('farm', 'goat', 591.5, 589, 1.4, 0.77);
add('farm', 'hen', 585, 593, 1.1);
add('farm', 'hen', 583, 592, 0.75, 0.66);
add('wood', 'deer', -306, -1250, 1.8);
add('wood', 'deer', -309, -1254, 1.45, 0.77);
add('wood', 'elephant', -299, -1253, 2.7);
add('wood', 'hornbill', -304, -1256, 6);
add('wood', 'owl', -307, -1252, 5);
add('garden', 'cat', -0.8, 26, 1.5);
add('market', 'dog', -622, -10, 1);
add('sea', 'turtle', -1686, -344, 1.9);
for (let i = 0; i < 3; i++) {
  add('garden', 'pigeon', 1.6 + i * 1.25, 25 + i * 0.4, 2.4, 0.85 + i * 0.08);
  add('farm', 'parrot', 581 + i * 4, 587, 4 + i, 0.94);
  add('market', 'parrot', -623 + i * 4, -6, 3, 0.9);
  add('sea', 'gull', -1691 - i * 2, -345 + i * 3, 6 + i);
  add('sea', 'dolphin', -1694 - i * 5, -342 + i * 3, 6, 1 - i * 0.07);
}
for (let i = 0; i < 6; i++) add('sea', 'fish', -1686 - i * 0.54, -340 + i * 0.56, 1.6, 0.78 + i * 0.065);

export const isBird = (k: Kind) => ['parrot', 'pigeon', 'gull', 'hornbill', 'owl'].includes(k);
export const aquatic = (k: Kind) => k === 'dolphin' || k === 'fish' || k === 'turtle';
export const domestic = (k: Kind) => ['cow', 'goat', 'hen', 'cat', 'dog'].includes(k);
export function nearbyHabitat(x: number, z: number, range: number) {
  return habitats.find((h) => Math.hypot(x - h.x, z - h.z) < range);
}
export const activeAt = (kind: Kind, night: boolean) =>
  kind === 'owl' ? night : !night || kind === 'cat' || kind === 'turtle';
export function path(a: Animal, time: number, night: boolean) {
  const { kind: k, seed: s, r } = a;
  const flying = isBird(k),
    swimming = aquatic(k);
  const speed = swimming ? (k === 'dolphin' ? 0.48 : k === 'turtle' ? 0.24 : 0.74) : flying ? 0.61 : 0.34;
  const u = time * speed + s * 2.4;
  // The sinusoidal phase derivative slows grazers to a stop between steps.
  const phase = flying || swimming ? u : u + 0.93 * Math.sin(u);
  const stride = activeAt(k, night) ? 1 : 0;
  const radius = r * stride;
  const dx = Math.cos(phase) * radius,
    dz = Math.sin(phase) * radius * 0.56;
  return {
    x: a.x + dx,
    z: a.z + dz,
    yaw: Math.atan2(-Math.sin(phase), 0.56 * Math.cos(phase)),
    speed: stride * speed * r * (flying || swimming ? 1 : 1 + 0.93 * Math.cos(u)),
    phase,
  };
}
