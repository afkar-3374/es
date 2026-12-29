import { action, nameOf, townTime, useTown, type House } from './client';
import { day } from './city.mjs';
export function Utilities({ h }: { h: House }) {
  const p = useTown().me!;
  const additions = h.additions || [],
    owner = p.id === h.owner;
  const buy = (task: string, extra = {}) => action('city', { task, plot: h.plot, ...extra }, 'House updated');
  return (
    <details>
      <summary>Home improvements & utilities</summary>
      <p>
        {additions.join(' · ') || 'Standard furnishing'} · {h.secure ? 'Alarm armed' : 'Normal access'}
      </p>
      {h.partner && <p>Co-owner · {nameOf(h.partner)} · Can fund house upgrades</p>}
      {h.partner === p.id && h.level < 4 && (
        <button onClick={() => action('upgrade', { plot: h.plot })}>Upgrade together · {40 * h.level}</button>
      )}
      {owner && (
        <>
          <p>One day of water and power lights the garden and runs the fountain. No automatic deductions.</p>
          <button disabled={h.paid === day(townTime())} onClick={() => buy('utilities')}>
            {h.paid === day(townTime())
              ? 'Paid today'
              : 'Pay utilities · ' + (additions.includes('Solar panels') ? 2 : 6)}
          </button>
          {['Terrace', 'Alarm', 'Sofa', 'Solar panels', 'Aquarium']
            .filter((item) => !additions.includes(item))
            .map((item) => (
              <button key={item} onClick={() => buy('upgrade', { item })}>
                Install {item} · 60
              </button>
            ))}
          {additions.includes('Alarm') && (
            <button onClick={() => buy('lock')}>{h.secure ? 'Disarm alarm' : 'Arm · household only'}</button>
          )}
          {h.members
            ?.filter((id) => p.friends.includes(id))
            .map((to) => (
              <button key={to} onClick={() => buy('partner', { to })}>
                {h.partner === to ? 'Remove co-owner' : 'Make co-owner'} · {nameOf(to)}
              </button>
            ))}
        </>
      )}
    </details>
  );
}
