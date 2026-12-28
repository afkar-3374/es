import { useEffect, useRef } from 'react';
import { Trophy, LockKeyhole, Check } from 'lucide-react';
import { action, alertTown, type Resident } from './client';
import districts from './island.json';
import titles from './titles.json';
import './titles.css';

export function useTitleNotice(p: Resident | null) {
  const last = useRef(p);
  useEffect(() => {
    const previous = last.current;
    last.current = p;
    if (!p || previous?.id !== p.id) return;
    const earned = p.titles?.filter((name) => !previous.titles?.includes(name));
    if (earned?.length) alertTown('★ Title earned · ' + earned.join(' + '));
  }, [p]);
}

export function Titles({ p }: { p: Resident }) {
  const earned = p.titles ?? [];
  const stamps = districts.filter((d) => p.stamps.includes(d.name)).length;
  const total = titles.length - (p.founder ? 0 : 1);
  return (
    <details className="z-titles">
      <summary>
        <Trophy size={18} /> My titles{' '}
        <b>
          {earned.length} / {total}
        </b>
      </summary>
      <p>Feature one earned title on your ID and in Friends. Your collection stays private.</p>
      {titles.map(([name, hint]) => {
        const unlocked = earned.includes(name);
        const featured = p.featured === name;
        return (
          <div key={name} className="z-title" data-earned={unlocked}>
            {unlocked ? <Check size={17} /> : <LockKeyhole size={15} />}
            <div>
              <strong>{name}</strong>
              <small>{hint}</small>
              {!unlocked && name === 'Founding Resident' && <small>Closed · Excluded from your total</small>}
              {!unlocked && name === 'Zity Explorer' && <small>{stamps} / 6 stamps</small>}
              {!unlocked && name === 'Zity Legend' && (
                <small>
                  {stamps} / 18 stamps · {earned.filter(n=>!['Founding Resident','Midnight 2027','Legendary Adventurer'].includes(n)).length} / 8 gameplay titles
                </small>
              )}
              {unlocked && (
                <button
                  type="button"
                  aria-pressed={featured}
                  aria-label={(featured ? 'Remove ' : 'Feature ') + name}
                  onClick={() => action('featureTitle', { title: featured ? '' : name })}
                >
                  {featured ? 'Featured · Remove' : 'Feature on ID'}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </details>
  );
}
