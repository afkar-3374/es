import './metro.css';
import { access, finish, usePassage } from './stationAccess';
import { StationMenu } from './StationMenu';
import { useEffect, useState } from 'react';
import { TrainFront } from 'lucide-react';
import { world } from '../world/state';
import { useTown, scene, phone } from './client';
import { platformAt, openAt, trackById, ticketRoute, dwell } from './rail.mjs';
import { boardTrain, gatePosition, atStation, railTime, currentTicket, queueTrain, railRide } from './metroRide';
import { isTouch } from '../player/input';
import { site, stations } from './rail.mjs';
export function RailPrompt() {
  useTown();
  const ticket = currentTicket();
  const ride = usePassage();
  const [initial, setInitial] = useState<'Card' | 'Metro' | 'Regional'>('Metro');
  const [menu, show] = useState('');
  useEffect(() => {
    const open = (e: Event) => {
      const target = (e as CustomEvent).detail;
      setInitial(target === 'Card' || target === 'Regional' ? target : 'Metro');
      const station = platformAt(world.player)?.id ?? stations.find((d) => atStation(d.id))?.id;
      if (station) show(station);
      else phone('Explore', undefined, 'Zity Metro');
    };
    window.addEventListener('metro-open', open);
    return () => window.removeEventListener('metro-open', open);
  }, []);
  const [now, set] = useState(railTime);
  useEffect(() => {
    const timer = setInterval(() => set(railTime()), 250);
    return () => clearInterval(timer);
  }, []);
  const at = platformAt(world.player);
  if (scene.phone || scene.room || scene.driver) return null;
  if (ride)
    return (
      <button className="rail-prompt rail-board station-passage" onClick={() => finish(ride)}>
        <span>
          {ride.mode} {ride.up ? '↑' : '↓'} · {ride.exit ? 'Street' : ride.track.name + ' platform'}
          <b>Skip {isTouch ? '' : '(E)'}</b>
        </span>
      </button>
    );
  if (menu) return <StationMenu initial={initial} id={menu} close={() => show('')} />;
  const open = () =>
    window.dispatchEvent(
      new CustomEvent('metro-open', {
        detail: Math.hypot(world.player.x - 1420, world.player.z + 804) < 9 ? 'Regional' : 'Metro',
      }),
    );
  if (!ticket) {
    const station = at ? site(at.id) : stations.find((d) => atStation(d.id));
    if (!station) return null;
    return (
      <button className="rail-prompt rail-board" onClick={open}>
        <TrainFront size={17} />
        {station.name} · {at ? 'Exit or travel' : 'Ride metro · Regional'}
        {!isTouch && ' (E)'}
      </button>
    );
  }
  const from = ticket.stops[0],
    line = trackById(ticket.links[0]);
  const here = at?.id === from && at.t.id === line.id;
  const d = site(from),
    gate = gatePosition(from),
    p = world.player;
  const dir = Math.round(((world.heading - Math.atan2(p.x - gate.x, p.z - gate.z)) * 4) / Math.PI);
  const delta = ticketRoute(ticket, now)[0].depart - now;
  const enter = !here && atStation(from);
  const ready = here && openAt(line, from, now) && delta >= 1300;
  const next = delta < 1300 ? ticketRoute(ticket, now + 1500)[0].depart - now : delta;
  const info = railRide.boarding
    ? 'Boarding…'
    : railRide.queued
      ? 'Auto-board · ' + Math.max(0, Math.ceil((next - dwell + 810) / 1000)) + 's · Options'
      : here
        ? ready
          ? (isTouch ? 'Board train · ' : 'Board train (E) · ') + Math.ceil(delta / 1000) + 's'
          : delta > dwell
            ? (isTouch ? 'Board next train · ' : 'Board next train (E) · ') +
              Math.ceil((delta - dwell) / 1000) +
              's'
            : delta > dwell / 2
              ? 'Doors opening'
              : 'Doors closing'
        : enter
          ? 'Enter ' + line.name + ' platform'
          : at
            ? 'Exit to street'
            : '↑↗→↘↓↙←↖'[(dir + 8) % 8] + ' ' + Math.ceil(Math.hypot(p.x - gate.x, p.z - gate.z)) + ' m';
  return (
    <button
      className={'rail-prompt' + (ready ? ' ready' : '') + (here || enter || at ? ' rail-board' : '')}
      disabled={railRide.boarding}
      onClick={
        railRide.queued
          ? () => {
              railRide.queued = false;
              open();
            }
          : ready
            ? boardTrain
            : here
              ? queueTrain
              : enter
                ? () => access(from, line, 'Escalator', false, true)
                : at
                  ? () => access(at.id, at.t, 'Lift', true)
                  : open
      }
    >
      <TrainFront size={18} />
      <span>
        {here ? line.name + ' → ' + site(ticket.stops.at(-1)!).name : d.name}
        <b>{info}</b>
      </span>
    </button>
  );
}
