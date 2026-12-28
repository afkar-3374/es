import { clearBoulevard, terrain, districts } from './island';
import lots from './zityPlots.json';
import stores from './services.json';
import { aquatic, isBird, groupAt, type Animal, type Kind, type Point } from './wildlifeData';
import { venues } from './venues';

const urban = (x: number, z: number) =>
  districts.some(
    (d) =>
      !['valley', 'forest', 'hills', 'falls', 'adventure', 'beach', 'harbour'].includes(d.id) &&
      Math.hypot(x - d.x, z - d.z) < 180,
  );
const blocks = new Map<number, Point[]>();
for (const p of [...lots, ...stores, ...Object.values(venues)]) {
  const i = Math.floor(p.x / 16),
    j = Math.floor(p.z / 16);
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const key = a * 512 + b;
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key)!.push(p);
    }
}
// Cache road and building clearances per metre, only as animals visit them.
const walkable = new Map<number, boolean>();
export function clear(kind: Kind, x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) >= 1990) return false;
  const y = terrain(x, z);
  if (aquatic(kind)) return y < -0.85;
  if (isBird(kind)) return kind === 'gull' || y >= 0;
  if (y < 0) return false;
  const key = Math.floor(x) * 5000 + Math.floor(z);
  let ok = walkable.get(key);
  if (ok === undefined) {
    ok =
      !blocks
        .get(Math.floor(x / 16) * 512 + Math.floor(z / 16))
        ?.some((p) => Math.abs(p.x - x) < 10 && Math.abs(p.z - z) < 10) &&
      clearBoulevard(x, z) &&
      Math.abs(terrain(x + 1, z) - y) < 0.58 &&
      Math.abs(terrain(x, z + 1) - y) < 0.58;
    if (walkable.size > 5000) walkable.clear();
    walkable.set(key, ok);
  }
  return ok;
}
export function validFor(a: Animal, x: number, z: number) {
  if (a.site === 'range') return clear(a.kind, x, z);
  if (aquatic(a.kind)) return terrain(x, z) < -0.8;
  if (a.kind === 'gull') return true;
  if (terrain(x, z) < 0) return false;
  if (a.site === 'garden' && (x>-10 || z<24.5)) return false;
  if (a.site === 'farm' && !isBird(a.kind)) {
    if (z < 584.25 || z > 596.4 || x < 578 || x > 594) return false;
    if (Math.abs(z - 592) < 1.12 && (Math.abs(x - 579) < 1.55 || Math.abs(x - 593) < 1.55)) return false;
  }
  return true;
}
type Cell = { group: Animal[]; epoch: number };
export function ranges() {
  const cells = new Map<number, Cell>();
  let current = new Set<Animal>();
  return (player: Point, time: number, night: boolean, budget: number) => {
    const i = Math.floor(player.x / 36),
      j = Math.floor(player.z / 36);
    const candidates: { group: Animal[]; score: number }[] = [];
    for (let a = i - 2; a <= i + 2; a++)
      for (let b = j - 2; b <= j + 2; b++) {
        const key = a * 512 + b;
        const epoch = Math.floor((time + (Math.abs(key * 13) % 300)) / 300);
        let cell = cells.get(key);
        const distance = Math.hypot((a + 0.5) * 36 - player.x, (b + 0.5) * 36 - player.z);
        if (distance > 69) continue;
        if (!cell || (cell.epoch !== epoch && distance > 48)) {
          cell = { group: groupAt(a, b, epoch, night, terrain, clear, urban), epoch };
          cells.set(key, cell);
        }
        if (cell.group.length)
          candidates.push({ group: cell.group, score: distance - (current.has(cell.group[0]) ? 14 : 0) });
      }
    if (cells.size > 160) for (const [k, c] of cells) if (!candidates.some((v) => v.group === c.group)) cells.delete(k);
    const selected: Animal[] = [];
    const seen = new Set<Kind>();
    for (const { group } of candidates.sort((a, b) => a.score - b.score)) {
      if (seen.has(group[0].kind) && seen.size < 3) continue;
      seen.add(group[0].kind);
      selected.push(...group.slice(0, budget - selected.length));
      if (selected.length >= budget) break;
    }
    current = new Set(selected);
    return selected;
  };
}
