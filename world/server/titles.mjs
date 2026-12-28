import districts from '../src/town/island.json' with { type: 'json' };
import titles from '../src/town/titles.json' with { type: 'json' };

const gameplay = titles.map(([name]) => name).filter((name) => !['Founding Resident', 'Zity Legend', 'Midnight 2027', 'Legendary Adventurer'].includes(name));

export function award(p, name) {
  p.titles ??= [];
  if (!p.titles.includes(name)) p.titles.push(name);
  if (
    !p.titles.includes('Zity Legend') &&
    gameplay.every((key) => p.titles.includes(key)) &&
    districts.every((d) => p.stamps.includes(d.name))
  ) {
    p.titles.push('Zity Legend');
  }
}

export function explore(p) {
  if (districts.filter((d) => p.stamps.includes(d.name)).length >= 6) award(p, 'Zity Explorer');
}

export const sports = new Map([
  ['Time trial', 'Circuit Star'],
  ['Fishing', 'Master Angler'],
  ['Photo walk', 'Shutterbug'],
]);

// Restore only milestones supported by retained evidence in pre-title saves.
export function restoreTitles(s) {
  const owners = new Set(Object.values(s.homes).map((h) => h.owner));
  for (const p of Object.values(s.people)) {
    if (p.titles) continue;
    p.titles = [];
    if (p.founder) award(p, 'Founding Resident');
    if (
      p.stall ||
      p.ledger.some((row) => row.amount > 0 && row.note?.startsWith('Sold ') && !row.note.startsWith('Sold to town'))
    )
      award(p, 'Entrepreneur');
    if (p.coins >= 10000 || p.ledger.some((row) => row.balance >= 10000)) award(p, 'Coin Collector');
    if (owners.has(p.id)) award(p, 'Homeowner');
    for (const [kind, title] of sports) if (p.best[kind] > 0) award(p, title);
    explore(p);
  }
}
