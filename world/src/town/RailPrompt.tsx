import './metro.css';
import { access, usePassage } from './stationAccess';
import { insideGate } from './stationSites';
import { StationMenu } from './StationMenu';
import { useEffect, useState } from 'react';
import { TrainFront } from 'lucide-react';
import { world } from '../world/state';
import { useTown, scene, phone } from './client';
import { platformAt, boardingStatus, trackById, type Track } from './rail.mjs';
import { boardTrain, gatePosition, atStation, railTime, currentTicket, doorAt, railRide } from './metroRide';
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
  if (scene.phone || scene.room || scene.driver || world.seat || world.riding) return null;
  if (ride)
    return (
      <div className="rail-prompt station-passage" role="status">
        <TrainFront size={18} />
        {ride.exit ? 'Street exit' : ride.track.name + ' line'} · {ride.mode}
      </div>
    );
  if (menu) return <StationMenu initial={initial} id={menu} close={() => show('')} />;
  const open = () =>
    window.dispatchEvent(
      new CustomEvent('metro-open', {
        detail: Math.hypot(world.player.x - 1420, world.player.z + 804) < 9 ? 'Regional' : 'Metro',
      }),
    );
  const key = isTouch ? '' : ' (E)';
  function route(id: string, t: Track, exit: boolean) {
    const label = exit ? 'Exit by ' : 'Take ';
    return (
      <div className={'rail-prompt metro-choice' + (at ? ' on-platform' : '')}>
        <span>{exit ? site(id).name + ' · Street exit' : (at ? 'Change to ' : '') + t.name + ' line'}</span>
        <div>
          <button
            className="rail-prompt-action rail-board"
            aria-label={label + 'escalator'}
            onClick={() => access(id, t, 'Escalator', exit)}
          >
            ↗ Escalator{key}
          </button>
          <button aria-label={label + 'lift'} onClick={() => access(id, t, 'Lift', exit)}>
            ↕ Lift
          </button>
          <button aria-label="Station options" onClick={open}>
            •••
          </button>
        </div>
      </div>
    );
  }
  if (!ticket) {
    if (at) return route(at.id, at.t, true);
    if (!stations.some((d) => atStation(d.id))) return null;
    return (
      <button className="rail-prompt rail-board street-metro" onClick={open}>
        <TrainFront size={17} />
        Choose stop{key}
      </button>
    );
  }
  const from = ticket.stops[0],
    line = trackById(ticket.links[0]),
    p = world.player;
  if (!at) {
    if (insideGate(from, p) && atStation(from)) return route(from, line, false);
    const gate = gatePosition(from),
      dx = p.x - gate.x,
      dz = p.z - gate.z;
    const dir = Math.round(((world.heading - Math.atan2(dx, dz)) * 4) / Math.PI);
    return (
      <button className="rail-prompt" onClick={open}>
        <TrainFront size={18} />
        <span>
          {site(from).name}
          <b>
            {'↑↗→↘↓↙←↖'[(dir + 8) % 8]} Walk to entrance · {Math.ceil(Math.hypot(dx, dz))} m
          </b>
        </span>
      </button>
    );
  }
  if (at.id !== from) return route(at.id, at.t, true);
  if (at.t.id !== line.id) return route(from, line, false);
  const { ready, seconds, phase } = boardingStatus(line, from, now);
  const atDoor = !!doorAt(),
    board = atDoor && ready;
  const destination = site(ticket.stops[1]).name;
  const along = (p.x - at.x) * line.c - (p.z - at.z) * line.s;
  const across = (p.x - at.x) * line.s + (p.z - at.z) * line.c;
  const offset = (along < 0 ? -4 : 4) - along;
  const direction = Math.atan2(-offset, across - 3.1) + line.yaw;
  const arrow = '↑↗→↘↓↙←↖'[(8 + Math.round(((world.heading - direction) * 4) / Math.PI)) % 8];
  const message = railRide.boarding
    ? 'Boarding…'
    : !atDoor
      ? arrow + ' Walk to door · ' + Math.ceil(Math.hypot(offset, across - 3.1)) + ' m'
      : board
        ? 'Board train' + key
        : phase === 'Let riders exit'
          ? 'Let passengers off'
          : 'Board in ' + seconds + 's';
  return (
    <div className="rail-strip">
      <button
        className={'rail-prompt on-platform' + (board ? ' ready rail-board' : '')}
        disabled={!board || railRide.boarding}
        onClick={boardTrain}
      >
        <TrainFront size={19} />
        <span>
          {line.name} → {destination}
          <b>{message}</b>
        </span>
      </button>
      <button aria-label="Station options" onClick={open}>
        •••
      </button>
    </div>
  );
}
