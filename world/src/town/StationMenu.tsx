import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, MoveUpRight, TrainFront, X } from 'lucide-react';
import { world } from '../world/state';
import { site, stations, platformAt, trackById, journey, type Booking } from './rail.mjs';
import { access, type AccessMode } from './stationAccess';
import { town } from './client';
import { atStation, reserve, currentTicket, cancelBooking, railRide, railTime } from './metroRide';

export function StationMenu({ id, close }: { id: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<AccessMode>('Escalator');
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
    }, 350);
    return () => clearInterval(timer);
  }, [id]);
  const now = railTime();
  function enter(pass: Booking) {
    if (pass.stops[0] !== id || !atStation(id)) return;
    const t = trackById(pass.links[0]);
    if (here?.t.id === t.id) railRide.queued = true;
    else access(id, t, mode, false, true);
    close();
  }
  async function choose(to: string) {
    if (busy) return;
    setBusy(true);
    const ok = await reserve(id, to, false);
    const pass = currentTicket();
    if (ok && pass && dialog.current?.open && pass.stops.at(-1) === to) enter(pass);
    else setError('Could not book this trip. Check your connection and try again.');
    setBusy(false);
  }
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
      <div className="station-modes">
        <button aria-pressed={mode === 'Escalator'} onClick={() => setMode('Escalator')}>
          <MoveUpRight size={17} /> Escalator
        </button>
        <button aria-pressed={mode === 'Lift'} onClick={() => setMode('Lift')}>
          <ArrowUpDown size={17} /> Lift
        </button>
      </div>
      {here && (
        <button
          className="station-go"
          disabled={busy}
          onClick={() => {
            access(id, here.t, mode, true);
            close();
          }}
        >
          Exit to street
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {ticket ? (
        <>
          <p>
            {site(ticket.stops[0]).name} → {site(ticket.stops.at(-1)!).name}
          </p>
          {ticket.stops[0] === id && (
            <button className="station-go" onClick={() => enter(ticket)}>
              Continue to train
            </button>
          )}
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
          <p>{town().me ? '8 coins on boarding' : 'Free visitor ride'} · Boards automatically</p>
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
                      {t.name} ·{' '}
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
    </dialog>
  );
}
