import { Dispatch, type Desk } from './Dispatch';
import { localBoard, seconds } from './timetable';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, MoveUpRight, TrainFront, X } from 'lucide-react';
import { world } from '../world/state';
import { site, stations, landingAt, platformAt, trackById, journey } from './rail.mjs';
import { insideGate } from './stationSites';
import { access, type AccessMode } from './stationAccess';
import { town } from './client';
import { atStation, reserve, currentTicket, cancelBooking, railTime } from './metroRide';

export function StationMenu({ id, close, initial }: { initial: Desk; id: string; close: () => void }) {
  const [desk, select] = useState<Desk>(initial);
  const dialog = useRef<HTMLDialogElement>(null);

  const [now, tick] = useState(railTime);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [search, filter] = useState('');
  const here = platformAt(world.player);
  const ticket = currentTicket();
  useEffect(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    dialog.current!.showModal();
    const timer = setInterval(() => {
      if (!atStation(id)) close();
      else tick(railTime());
    }, 350);
    return () => clearInterval(timer);
  }, [id]);

  function modes(exit: boolean) {
    if (here && !landingAt(world.player))
      return exit ? <p>Walk to the centre exit opposite the platform sign</p> : null;
    const line = exit ? here!.t : trackById(ticket!.links[0]);
    return (
      <div className="station-modes">
        {(['Escalator', 'Lift'] as AccessMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => {
              access(id, line, mode, exit);
              close();
            }}
          >
            {mode === 'Lift' ? <ArrowUpDown size={17} /> : <MoveUpRight size={17} />}
            {exit ? 'Exit by ' : 'Take '}
            {mode.toLowerCase()}
          </button>
        ))}
      </div>
    );
  }
  async function choose(to: string, driver = false) {
    if (busy) return;
    setBusy(true);
    const ok = await reserve(id, to, driver);
    const pass = currentTicket();
    if (ok && pass && dialog.current?.open && pass.stops.at(-1) === to) close();
    else setError('Could not book this trip. Check your connection and try again.');
    setBusy(false);
  }
  const board = localBoard(id, now);
  const routes = stations
    .filter((s) => s.id !== id && s.name.toLowerCase().includes(search.trim().toLowerCase()))
    .map((s) => ({ s, legs: journey(id, s.id, now) }))
    .filter((r) => r.legs.length)
    .sort((a, b) => a.legs.length - b.legs.length || a.s.name.localeCompare(b.s.name));
  return (
    <dialog className="metro-kiosk" aria-label={site(id).name + ' metro'} ref={dialog} onCancel={close}>
      <header>
        <TrainFront size={24} />
        <div>
          <small>ZITY METRO</small>
          <strong>{site(id).name}</strong>
        </div>
        <button aria-label="Close station" onClick={close}>
          <X />
        </button>
      </header>
      {!ticket && !here && (
        <nav className="transit-nav">
          {(['Metro', 'Regional', 'Card', 'Jobs'] as const).map((v) => (
            <button
              disabled={busy}
              key={v}
              aria-pressed={desk === v}
              onClick={() => {
                select(v);
                setError('');
              }}
            >
              {v}
            </button>
          ))}
        </nav>
      )}
      {error && <p role="alert">{error}</p>}
      {desk !== 'Metro' && !ticket && !here ? (
        <Dispatch
          desk={desk}
          key={desk}
          id={id}
          close={close}
          select={select}
          drive={(to) => {
            if (!busy) void choose(to, true);
          }}
        />
      ) : (
        <>
          {here && modes(true)}
          {ticket ? (
            <>
              <p>
                {site(ticket.stops[0]).name} → {site(ticket.stops.at(-1)!).name}
              </p>
              {ticket.stops[0] === id &&
                (here?.t.id === ticket.links[0] ? (
                  <p>Walk to either marked train door</p>
                ) : here || insideGate(id, world.player) ? (
                  modes(false)
                ) : (
                  <p>Walk through the entrance to use the lift or escalator</p>
                ))}
              <button
                disabled={busy}
                onClick={() => {
                  cancelBooking();
                  filter('');
                  setError('');
                }}
              >
                Cancel ticket
              </button>
            </>
          ) : (
            <>
              <p>{town().me ? '8 coins on boarding' : 'Free visitor ride'} · Board at an open door</p>
              <div className="metro-live">
                {board.map((d) => (
                  <small key={d.to} style={{ borderLeft: '3px solid ' + d.color }}>
                    {d.gate} · {site(d.to).name} ·{' '}
                    {now >= d.arrive ? 'At platform' : 'Arrives in ' + seconds(d.arrive, now) + 's'} · Departs{' '}
                    {seconds(d.depart, now)}s
                  </small>
                ))}
              </div>
              <input
                aria-label="Search destinations"
                placeholder="Where to?"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
              <div className="station-stops">
                {!routes.length && <p>No matching station</p>}
                {routes.map(({ s, legs }) => {
                  const t = trackById(legs[0].id);
                  return (
                    <button key={s.id} disabled={busy} onClick={() => choose(s.id)}>
                      <i style={{ background: t.color }} />
                      <span>
                        {s.name}
                        <small>
                          {board.find((row) => row.to === legs[0].to)?.gate} · {t.name} ·{' '}
                          {legs.length === 1
                            ? 'Direct'
                            : legs.length - 1 + ' transfer' + (legs.length === 2 ? '' : 's')}
                        </small>
                      </span>
                      <b>›</b>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </dialog>
  );
}
