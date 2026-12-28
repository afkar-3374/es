import { api, scene, plots, town, useTown, setOrigin, type Town } from './client';
import { ground,centralWalk } from './island';
import { move, roomArrival, ROOM_Y } from './travel';
import { districts } from './zityLayout';
const visitorKey = 'newbiee-spawn';
const quay={id:'aurora',name:'Aurora Quay',icon:'🌆',x:1476,z:1764,yaw:0,pitch:.35};
const homeFor = (s: Town, origin: string) => s.homes.find((h) => h.key && h.entry && origin === 'home:' + h.plot);
const canStart = (s: Town, origin: string) => !!homeFor(s, origin) || origin===quay.id || districts.some((d) => d.id === origin);
export function preferred(s: Town) {
  if (s.me) {
    if (s.me.start && canStart(s, s.me.start)) return s.me.start;
    const home = s.homes.find((h) => h.key && h.entry && h.owner === s.id) || s.homes.find((h) => h.key && h.entry);
    return home ? 'home:' + home.plot : 'aurora';
  }
  try {
    const guest = localStorage.getItem(visitorKey) || '';
    if (canStart(s, guest)) return guest;
  } catch {
    /* private browsing */
  }
  return 'aurora';
}

export async function startAt(origin: string) {
  const s = town();
  const room = homeFor(s, origin)?.plot ?? 0;
  const spot = room ? roomArrival(room) : origin===quay.id?quay:origin==="central"?centralWalk:districts.find((d) => d.id === origin);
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
        {[quay,...districts].map((d) => (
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
