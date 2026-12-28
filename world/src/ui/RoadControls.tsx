import { useEffect, useRef, useState } from 'react';
import { road, motor, loadDriver, save, nearest } from '../world/roadClub';
import { town } from '../town/client';
import { world } from '../world/state';
import { ride } from '../world/ride';
import { ui } from '../world/interact';
import './road.css';

export function RoadControls({ driving }: { driving: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, set] = useState(false),
    [, draw] = useState(0),
    [note, say] = useState('');
  function close() {
    dialog.current?.close();
    road.menu = false;
    set(false);
  }
  useEffect(() => {
    road.open = () => {
      loadDriver(town().me?.id);
      if (document.pointerLockElement) document.exitPointerLock();
      road.menu = true;
      road.brake = false;
      say('');
      set(true);
      dialog.current?.showModal();
    };
    return () => {
      road.menu = false;
      road.open = () => {};
    };
  }, []);
  useEffect(() => {
    if (!open && !driving) return;
    const timer = setInterval(() => draw((n) => n + 1), 400);
    const release = () => {
      road.brake = false;
    };
    window.addEventListener('blur', release);
    return () => {
      clearInterval(timer);
      release();
      window.removeEventListener('blur', release);
    };
  }, [open, driving]);
  const p = road.data,
    v = world.vehicle,
    m = motor(driving ? road.kind : 'ev'),
    ev = road.kind === 'ev';
  const pos = driving && v ? v : world.player,
    d = nearest(pos.x, pos.z),
    near = d.distance < 24;
  const wait = Math.max(0, Math.ceil((p.caseAt - Date.now()) / 1000));
  const status = !m.fuel
    ? 'Empty'
    : m.damage >= 95
      ? 'Broken'
      : m.heat > 80
        ? 'Hot'
        : m.flat
          ? 'Flat tyre'
          : (ev ? 'EV ' : 'Fuel ') + Math.ceil(m.fuel) + '%';
  function update(msg: string) {
    say(save() ? msg : 'Storage unavailable · this session only');
    draw((n) => n + 1);
  }
  function service() {
    const cost = near ? 0 : Math.min(12, p.points);
    p.points -= cost;
    m.damage = m.heat = 0;
    m.flat = false;
    m.fuel = near ? 100 : Math.max(25, m.fuel);
    update(near ? 'Full service complete' : 'Roadside repair complete · ' + cost + ' pts');
  }
  return (
    <>
      {driving && (
        <div className="road-strip">
          <button onClick={() => road.open()} aria-label="Road Club">
            {status} · {p.exam >= 0 ? Math.ceil(150 - p.exam) + ' m' : near ? 'Service' : 'Garage'}
          </button>
          {road.kind !== 'bike' && (
            <button
              aria-pressed={road.belt}
              onClick={() => {
                road.belt = !road.belt;
                draw((n) => n + 1);
              }}
            >
              Belt {road.belt ? '✓' : 'off'}
            </button>
          )}
          <button
            className="road-stop"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              road.brake = true;
            }}
            onLostPointerCapture={() => (road.brake = false)}
            onPointerUp={() => (road.brake = false)}
            onPointerCancel={() => (road.brake = false)}
            onKeyDown={(e) => {
              if (e.key === ' ') road.brake = true;
            }}
            onKeyUp={() => (road.brake = false)}
          >
            E-brake
          </button>
        </div>
      )}
      <dialog ref={dialog} className="road-panel" onClose={close} aria-label="Road Club">
        {open && (
          <>
            <header>
              <strong>Road Club</strong>
              <b>{p.points} pts</b>
              <button onClick={close}>Close</button>
            </header>
            <p>
              {d.name} · {Math.round(d.distance)} m · {Math.round(d.x - pos.x) > 0 ? 'East' : 'West'}{' '}
              {Math.abs(Math.round(d.x - pos.x))} m · {d.z > pos.z ? 'South' : 'North'}{' '}
              {Math.round(Math.abs(d.z - pos.z))} m
            </p>
            <output aria-live="polite">{note}</output>
            {driving ? (
              <section>
                <h3>
                  {ev ? 'Electric car' : v?.kind} · {status}
                </h3>
                <p>
                  Damage {m.damage}% · Heat {Math.round(m.heat)}% · {m.flat ? 'Puncture' : 'Tyres OK'}
                </p>
                {road.incident && (
                  <p>
                    Lane closed ·{' '}
                    {Date.now() - road.incident.at < 7000
                      ? 'Emergency crews arriving'
                      : 'Police inspecting · Ambulance and tow on site'}
                  </p>
                )}
                <button onClick={service}>
                  {near ? (ev ? 'Charge & repair' : 'Refuel & repair') : 'Roadside help · up to 12 pts'}
                </button>
                {!m.insured ? (
                  <button
                    disabled={p.points < 20 || m.damage > 0}
                    onClick={() => {
                      p.points -= 20;
                      m.insured = true;
                      update('Covered for future impacts');
                    }}
                  >
                    Insure · 20 pts
                  </button>
                ) : (
                  <button
                    disabled={!m.claim}
                    onClick={() => {
                      p.points += m.claim;
                      m.claim = 0;
                      m.insured = false;
                      update('Compensation paid · renew cover after repairs');
                    }}
                  >
                    Claim {m.claim} pts
                  </button>
                )}
                {ev &&
                  near &&
                  [1, 2].map((i) => (
                    <button
                      key={i}
                      onClick={() => {
                        ride.dismount();
                        road.remove();
                        p.depot = d.name;
                        p.level = i;
                        save();
                        close();
                        ui.toast('EV parked on level ' + i);
                      }}
                    >
                      Park · L{i}
                    </button>
                  ))}
              </section>
            ) : (
              <section>
                <h3>Electric car {p.level ? '· ' + p.depot + ' L' + p.level : ''}</h3>
                {!p.ev ? (
                  <button
                    disabled={p.points < 80}
                    onClick={() => {
                      p.points -= 80;
                      p.ev = true;
                      update('Car registered · choose your paint');
                    }}
                  >
                    Buy EV · 80 pts
                  </button>
                ) : p.caseAt ? (
                  <>
                    <p>
                      Police tracing EV 012 · {wait ? wait + ' s' : 'Two camera matches · identify your plate'}
                    </p>
                    <button
                      disabled={!!wait}
                      onClick={() => {
                        p.caseAt = p.level = 0;
                        update('Plate verified · car recovered');
                      }}
                    >
                      EV 012 · Recover
                    </button>
                    <button disabled={!!wait} onClick={() => say('Plate mismatch · check the registration')}>
                      EV 021
                    </button>
                  </>
                ) : (
                  <>
                    {['#06b6ae', '#fa6347', '#51409b', '#ffd053'].map((c) => (
                      <button
                        key={c}
                        aria-label={'Paint ' + c}
                        style={{ background: c, color: '#fff' }}
                        onClick={() => {
                          p.paint = c;
                          update('Paint saved for next call');
                        }}
                      >
                        {c === p.paint ? '✓' : '○'}
                      </button>
                    ))}
                    <div />
                    <button
                      onClick={() => {
                        close();
                        ride.call('car', true);
                      }}
                    >
                      {p.level ? 'Retrieve' : 'Call'} EV
                    </button>
                    <button
                      onClick={() => {
                        road.remove();
                        p.ev = false;
                        p.level = 0;
                        delete p.motors.ev;
                        p.points += 55;
                        update('EV sold · +55 pts');
                      }}
                    >
                      Sell · 55 pts
                    </button>
                    <button
                      onClick={() => {
                        road.remove();
                        p.caseAt = Date.now() + 15000;
                        update('Theft drill · police checking camera records');
                      }}
                    >
                      Run theft drill
                    </button>
                  </>
                )}
                <p>Drive to a depot to park on level 1 or 2. Retrieve from Vehicles → Road Club.</p>
              </section>
            )}
            <section>
              <h3>Driving school · {p.licence ? 'Licensed' : p.exam >= 0 ? 'Exam in progress' : 'Learner'}</h3>
              {!p.licence && p.exam < 0 ? (
                <>
                  <p>A pedestrian enters the crossing. What should you do?</p>
                  <button
                    onClick={() => {
                      p.exam = 0;
                      update('Correct · drive 150 m without impacts or fines');
                    }}
                  >
                    Stop and wait
                  </button>
                  <button onClick={() => say('Yield until everyone has crossed. Try again.')}>
                    Sound horn and pass
                  </button>
                </>
              ) : (
                <p>
                  {p.licence ? 'Road licence issued' : Math.floor(p.exam) + ' / 150 m · avoid impacts and fines'}
                </p>
              )}
              <p>Camera limit 40 km/h · fine 10 pts. Hold E-brake for a quick stop. Wet turns can skid.</p>
            </section>
            <small>Saved on this device · separate from town money</small>
          </>
        )}
      </dialog>
    </>
  );
}
