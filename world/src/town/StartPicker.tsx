import { api, scene, plots, town, useTown, setOrigin, type Town } from './client';
import { ground,centralWalk,offshore } from './island';
import { move, roomArrival, ROOM_Y } from './travel';
import { districts } from './zityLayout';
export const quay={...offshore.find(s=>s.id==='aurora')!,x:1476,z:1764,pitch:.31};
const starts=[...districts,quay];
const visitorKey = 'sparkzz-zity-spawn';
const homeFor = (s: Town, origin: string) => s.homes.find((h) => h.key && h.entry && origin === 'home:' + h.plot);
const canStart = (s: Town, origin: string) => !!homeFor(s, origin) || starts.some((d) => d.id === origin);
export function preferred(s: Town) {
  if (s.me) {
    if (s.me.start && canStart(s, s.me.start)) return s.me.start;
    const home = s.homes.find((h) => h.key && h.entry && h.owner === s.id) || s.homes.find((h) => h.key && h.entry);
    return home ? 'home:' + home.plot : 'central';
  }
  try {
    const guest = localStorage.getItem(visitorKey) || '';
    if (canStart(s, guest)) return guest;
  } catch {
    /* private browsing */
  }
  return 'central';
}

export async function startAt(origin: string) {
  const s = town();
  const room = homeFor(s, origin)?.plot ?? 0;
  const spot = room ? roomArrival(room) : origin==="central"?centralWalk:starts.find((d) => d.id === origin);
  if (!spot) throw Error('Choose an available start');
  if (town().me) {
    if (town().me?.start !== origin) await setOrigin(origin);
    if (room) await api('enter', { plot: room });
  } else
    try {
      localStorage.setItem(visitorKey, origin);
    } catch {
      /* play without saving */
    }
  scene.room = room;
  scene.preview = 0;
  move(
    spot.x,
    room ? ROOM_Y + 0.28 : ground(spot.x, spot.z) + 0.25,
    spot.z,
    spot.yaw,
    'pitch' in spot ? Number(spot.pitch) : undefined,
  );
}

export function StartPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const s = useTown();
  return (
    <label className="fair-field">
      Start at
      <select value={value} aria-label="Starting point" onChange={(e) => onChange(e.target.value)}>
        {starts.map((d) => (
          <option key={d.id} value={d.id}>
            {d.icon} {d.name}
          </option>
        ))}

        {s.homes.some((h) => h.key && h.entry) && (
          <optgroup label="Wake up at home">
            {s.homes
              .filter((h) => h.key && h.entry)
              .map((h) => (
                <option key={h.plot} value={'home:' + h.plot}>
                  {h.title} · {plots[h.plot - 1].place}
                </option>
              ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}
