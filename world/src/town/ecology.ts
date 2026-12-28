import { world } from '../world/state';
import { gap, hunters, prey, ranger, season, warn, persist } from './ranger';
import { aquatic, isBird, species, type Motion, type Animal, type Activity, type Point } from './wildlifeData';
import { visibleAnimals } from './encounters';
import { hazards } from '../world/roadClub';
const herd = ['buffalo', 'cow', 'elephant', 'goat', 'deer', 'sheep'];
export function think(m: Motion, a: Animal, dt: number, awake: boolean) {
  m.safe = Math.max(0, m.safe - dt);
  m.think -= dt;
  if (m.think > 0) return;
  m.think = 0.32;
  const p = world.player,
    k = m.kind,
    c = ranger.data,
    dist = gap(m, p),
    now = Date.now();
  const order = (activity: Activity, to: Point = m, speed = 0) => {
    m.order = { activity, x: to.x, z: to.z, speed };
  };
  const climb = () => order('climbing', a, gap(m, a) > 0.48 ? 1.8 : 0);
  const flee = (o: Point) => order('escaping', { x: m.x + (m.x - o.x) * 3, z: m.z + (m.z - o.z) * 3 }, 2);
  m.order = null;
  if (m.hurt) return order('injured');
  if (world.vehicle?.ridden && gap(m, world.vehicle) < 9 && !isBird(k) && !aquatic(k)) return flee(world.vehicle);
  if (!isBird(k) && !aquatic(k))
    for (const [o, type] of hazards) if (type === 'Traffic' && gap(m, o) < 8) return flee(o);
  if (!awake) return;
  if (a.site === 'wood' && dist < 32 && ranger.notice < now) {
    warn('Protected forest · keep your distance');
    ranger.notice = now + 25000;
  }
  const current = season(new Date(now).getMonth());
  m.hunger += 0.004;
  m.thirst += current === 'Dry season' ? 0.011 : 0.006;
  m.fatigue += m.speed * 0.002;
  if (hunters.has(k) && !m.safe) {
    const target = prey(m, visibleAnimals);
    const resident = dist < 8 && !world.riding && !world.seat && !ranger.open && (k !== 'shark' || world.swimming);
    const victim = target && (!resident || gap(m, target) < dist) ? target : resident ? p : null;
    if (victim && gap(a, victim) < a.r + 1) {
      if (
        c.pet === 'dog' &&
        c.training > 0 &&
        (gap(victim, p) < 5 || (ranger.guard && gap(victim, ranger.guard) < 12))
      ) {
        warn('Your dog chased off a ' + k);
        m.safe = 9;
        return flee(victim);
      }
      if (victim === p && ranger.until < now) {
        warn(species[k][0] + ' nearby · leave its territory');
        ranger.notice = now + 6000;
      }
      if (gap(m, victim) < 1.7) {
        m.safe = 12;
        m.hunger = 0;
        if (victim === p) {
          warn('Wildlife encounter · slowed for 3 seconds');
          ranger.slow = now + 3000;
        } else if (target) {
          target.hurt = true;
          warn('Injured ' + target.kind + ' · call Wildlife Rescue');
        }
        return flee(victim);
      }
      return order('pursuing', victim, 2.15);
    }
  }
  if (!hunters.has(k)) {
    for (const other of visibleAnimals)
      if (hunters.has(other.kind) && !other.safe && gap(m, other) < 7 && aquatic(k) === aquatic(other.kind)) {
        if (herd.includes(k) && a.scale >= 0.9) {
          for (const young of visibleAnimals)
            if (young.kind === k && young !== m && young.young && gap(young, m) < 8) {
              young.safe = 4;
              if (gap(other, m) < 3) other.safe = 8;
              return order('guarding', other, 1.6);
            }
        }
        if (k === 'monkey') return climb();
        return flee(other);
      }
  }
  if (k === 'monkey' && dist < 2.8 && !m.safe && c.food > 0) {
    c.food--;
    persist();
    m.safe = 15;
    warn('Monkey stole one feed portion');
    return climb();
  }
  if (k === 'monkey' && m.safe > 10) return climb();
  if (k === 'monkey' && dist < 9 && c.food && !m.safe) return order('pursuing', p, 1.8);
  if (m.fatigue > 1) {
    m.need = 'resting';
    m.fatigue = -0.2;
    m.rest = now + 5000;
  }
  if (now < m.rest) return order(m.need);
  if (world.rain > 0.68 && !aquatic(k))
    return k === 'monkey' ? climb() : order('hiding', a, gap(m, a) > 1 ? 1.6 : 0);
  if (m.thirst > 1 && !aquatic(k)) {
    if (gap(m, a) > 1) return order('drinking', a, 1.25);
    m.need = 'drinking';
    m.thirst = 0;
    m.rest = now + 2000;
    return order('drinking');
  }
  if (m.hunger > 1) {
    m.need = 'foraging';
    m.hunger = 0;
    m.rest = now + 2800;
    return order('foraging');
  }
  if ((k === 'elephant' || isBird(k) || k === 'deer') && a.r >= 8) {
    const phase = Math.floor(now / 30000) + (a.seed % 2);
    const dir = (phase % 2 ? 1 : -1) * (current === 'Monsoon' ? -1 : 1);
    if (now % 30000 < 11500) return order('migrating', { x: a.x + dir * a.r * 0.76, z: a.z }, 1.42);
  }
}
