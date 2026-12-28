import { net, peers, hooks, bayTravel } from '../net/net';
import { town, scene, alertTown, isMuted, townTime } from '../town/client';
import { world } from '../world/state';
import { ox, oz, walkable } from './layout';

export const acts = ['Hug', 'Handshake', 'Carry', 'Duet', 'Dance circle'];
type Offer = { id: string; act: string; until: number };
type Player = {
  x: number;
  z: number;
  yaw: number;
  jump: number;
  vy: number;
  ride: boolean;
  sitting: boolean;
  floor: number;
};
export const social = {
  follow: '',
  partner: '',
  offer: null as Offer | null,
  out: new Map<string, Offer>(),
  pair: null as (Offer & { leader: boolean }) | null,
};
function nearby(id: string) {
  const p = peers.get(id);
  return (
    !!p &&
    !p.mode &&
    !p.vehicleBay &&
    !bayTravel.vehicle &&
    !isMuted(id) &&
    !town().me?.space &&
    !world.seat &&
    !world.riding &&
    performance.now() - p.heard < 9000 &&
    Math.hypot(world.player.x - p.x, world.player.z - p.z, world.player.y - p.y) < 3.6
  );
}
export function stopPair(notify = true) {
  const pair = social.pair;
  if (pair) {
    if (notify) net.direct(pair.id, { kind: 'finish' });
    scene.until = 0;
    social.pair = null;
    net.pulse();
  }
  social.follow = '';
}
export function invite(id: string, act: string) {
  if (!nearby(id)) return alertTown('Stand together on foot with personal space off');
  const offer = { act, id, until: townTime() + 15000 };
  social.out.set(id, offer);
  net.pulse();
  net.direct(id, { kind: 'invite', act });
  alertTown('Invitation sent');
}
function start(id: string, act: string, leader: boolean) {
  if (!nearby(id) || (social.pair && social.pair.act !== 'Dance circle')) return;
  social.follow = '';
  social.pair = {
    id,
    act,
    leader,
    until: townTime() + (act === 'Carry' ? 30000 : act === 'Duet' || act === 'Dance circle' ? 15000 : 3500),
  };
}
export function respond(yes: boolean) {
  const o = social.offer;
  social.offer = null;
  if (!o || !yes || o.until < townTime() || !nearby(o.id)) return;
  start(o.id, o.act, false);
  net.direct(o.id, { kind: 'accept', act: o.act });
}
export function socialStart() {
  hooks.interaction = (id, d) => {
    const act = String(d.act);
    if (d.kind === 'finish' && social.pair?.id === id) return stopPair(false);
    if (!acts.includes(act) || isMuted(id) || town().me?.space) return;
    if (d.kind === 'invite' && !nearby(id)) return;
    if (d.kind === 'invite' && !social.pair && !social.offer)
      social.offer = { id, act, until: townTime() + 15000 };
    const offer = social.out.get(id);
    if (d.kind === 'accept' && offer?.act === act && offer.until >= townTime()) {
      social.out.delete(id);
      start(id, act, true);
    }
  };
}
export function accompany(g: Player, axis: { x: number; y: number }, ms: number) {
  if (social.offer && ms > social.offer.until) social.offer = null;
  const pair = social.pair;
  const id = pair?.id || social.follow;
  if (!id) return;
  const p = peers.get(id);
  if (
    !p ||
    g.ride ||
    g.sitting ||
    bayTravel.vehicle ||
    p.mode ||
    p.vehicleBay ||
    Math.abs(p.y - g.floor) > 2 ||
    performance.now() - p.heard > 9000 ||
    isMuted(id) ||
    town().me?.space ||
    (pair && ms > pair.until)
  )
    return stopPair();
  const dx = p.x - ox - g.x,
    dz = p.z - oz - g.z,
    d = Math.hypot(dx, dz);
  if (!pair) {
    if (axis.x || axis.y || d > 35 || !p.joinable) return stopPair();
    if (d > 2) {
      axis.x = dx / d;
      axis.y = dz / d;
      g.yaw = Math.atan2(-dx, -dz);
    }
    return;
  }
  if (d > 4) return stopPair();
  const carry = pair.act === 'Carry';
  if (!carry || !pair.leader) axis.x = axis.y = 0;
  if (carry && !pair.leader) {
    const x = p.x - ox + 0.32 * Math.sin(p.yaw),
      z = p.z - oz + 0.32 * Math.cos(p.yaw);
    if (!g.floor && !walkable(x, z)) return stopPair();
    g.x = x;
    g.z = z;
    g.yaw = p.yaw;
  } else if (!carry && pair.act !== 'Dance circle') {
    if (d > 0.01) world.heading = Math.atan2(-dx, -dz);
    if (!pair.leader && d > 0.01) {
      const r = pair.act === 'Hug' ? 0.54 : pair.act === 'Duet' ? 1.32 : 1.03;
      const x = p.x - ox - (dx * r) / d,
        z = p.z - oz - (dz * r) / d;
      if (g.floor || walkable(x, z)) {
        g.x = x;
        g.z = z;
      }
    }
  }
  scene.gesture = carry
    ? pair.leader
      ? 'Carry'
      : 'Lifted'
    : pair.act === 'Duet' || pair.act === 'Dance circle'
      ? 'Dance'
      : pair.act;
  scene.until = performance.now() + 350;
}
