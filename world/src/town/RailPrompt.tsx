import './metro.css';
import { stepInto, usePassage } from './stationAccess';
import { insideGate } from './stationSites';
import { StationMenu } from './StationMenu';
import { useEffect, useState } from 'react';
import { TrainFront } from 'lucide-react';
import { world } from '../world/state';
import { useTown, scene, phone } from './client';
import { platformAt, landingAt, boardingStatus, connections, trackById, other } from './rail.mjs';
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
  if (scene.phone || scene.room || scene.driver) return null;
  if (ride)
    return (
      <button
        className="rail-prompt rail-board station-passage"
        disabled={ride.stage === 'moving' || ride.stage === 'leaving'}
        onClick={() => stepInto(ride)}
      >
        <span>
          {ride.mode} {ride.up ? '↑' : '↓'} · {ride.exit ? 'Street' : ride.track.name + ' platform'}
          <b>
            {ride.stage === 'enter'
              ? ride.mode === 'Lift'
                ? 'Enter lift'
                : 'Step onto escalator'
              : ride.stage === 'leave'
                ? ride.mode === 'Lift'
                  ? 'Leave lift'
                  : 'Step off'
                : 'In transit…'}
            {!isTouch && ['leave', 'enter'].includes(ride.stage) && ' (E)'}
          </b>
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
      <button
        className={at ? 'rail-prompt rail-board on-platform' : 'rail-prompt rail-board street-metro'}
        onClick={open}
      >
        <TrainFront size={17} />
        {at
          ? station.name + (landingAt(world.player) ? ' · Exit or travel' : ' · Walk to centre exit')
          : 'Metro & travel'}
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
  const { phase, seconds, ready: boarding, remaining } = boardingStatus(line, from, now);
  const enter = !here && atStation(from) && (!!at || insideGate(from, p));
  const ready = here && boarding && !!doorAt();
  const number = connections(from).findIndex((link) => link.id === line.id) + 1;
  const info = railRide.boarding
    ? 'Boarding…'
    : here
      ? ready
        ? 'Board train' + (isTouch ? '' : ' (E)') + ' · ' + Math.ceil(remaining / 1000) + 's'
        : !doorAt()
          ? 'Walk to either marked door ← →'
          : phase + ' · ' + seconds + 's'
      : at && !landingAt(p)
        ? 'Walk to centre exit'
        : enter
          ? 'Lift or escalator' + (isTouch ? '' : ' (E)')
          : at
            ? 'Exit to street'
            : '↑↗→↘↓↙←↖'[(dir + 8) % 8] + ' Entrance · ' + Math.ceil(Math.hypot(p.x - gate.x, p.z - gate.z)) + ' m';
  return (
    <button
      className={
        'rail-prompt' +
        (at ? ' on-platform' : '') +
        (ready ? ' ready' : '') +
        (here || enter || at ? ' rail-board' : '')
      }
      disabled={railRide.boarding}
      onClick={ready ? boardTrain : open}
    >
      <TrainFront size={18} />
      <span>
        {here ? 'P' + number + ' · ' + line.name + ' → ' + site(other(line, from)).name : d.name}
        <b>{info}</b>
      </span>
    </button>
  );
}
