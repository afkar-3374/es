import { useEffect, useState } from 'react';
import { TrainFront } from 'lucide-react';
import { world } from '../world/state';
import { useTown, scene, phone } from './client';
import { platformAt, openAt, trackById, ticketRoute, dwell } from './rail.mjs';
import { boardTrain, atStation, railTime } from './metroRide';
import { isTouch } from '../player/input';
import { site } from './island';
export function RailPrompt() {
  const ticket = useTown().me?.railTicket;
  const [now, set] = useState(railTime);
  useEffect(() => {
    const timer = setInterval(() => set(railTime()), 250);
    return () => clearInterval(timer);
  }, []);
  const at = platformAt(world.player);
  if (scene.phone || scene.room || scene.driver || (!at && !ticket)) return null;
  const open = () => phone('Explore', undefined, 'Zity Metro');
  if (!ticket)
    return (
      <button className="rail-prompt" onClick={open}>
        <TrainFront size={17} />
        {site(at!.id).name} · Tickets & exit
      </button>
    );
  const from = ticket.stops[0],
    line = trackById(ticket.links[0]);
  const here = at?.id === from && at.t.id === line.id;
  const d = site(from),
    p = world.player;
  const dir = Math.round(((world.heading - Math.atan2(p.x - d.x - 3, p.z - d.z + 4)) * 4) / Math.PI);
  const delta = ticketRoute(ticket, now)[0].depart - now;
  const ready = here && openAt(line, from, now);
  const info = here
    ? ready
      ? (isTouch ? 'Board train · ' : 'Board train (E) · ') + Math.ceil(delta / 1000) + 's'
      : delta > dwell
        ? 'Train in ' + Math.ceil((delta - dwell) / 1000) + 's'
        : delta > dwell / 2
          ? 'Doors opening'
          : 'Doors closing'
    : atStation(from)
      ? 'Enter ' + line.name + ' platform'
      : at
        ? 'Exit to street'
        : '↑↗→↘↓↙←↖'[(dir + 8) % 8] + ' ' + Math.ceil(Math.hypot(p.x - d.x - 3, p.z - d.z + 4)) + ' m';
  return (
    <button className={'rail-prompt' + (ready ? ' ready' : '')} onClick={ready ? boardTrain : open}>
      <TrainFront size={18} />
      <span>
        {here ? line.name + ' → ' + site(ticket.stops.at(-1)!).name : d.name}
        <b>{info}</b>
      </span>
    </button>
  );
}
