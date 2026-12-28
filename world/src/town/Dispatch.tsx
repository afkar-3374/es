import { useState, useEffect } from 'react';
import { site } from './rail.mjs';
import { balance, credit, boardRegional, announce, aisle, regionalRide } from './regional';
import { regional, departure, localBoard, seconds, isTrain, type Run } from './timetable';
import { town, townTime } from './client';
import { chooseSeat, railRide } from './metroRide';
import { ride } from '../world/ride';

export type Desk = 'Metro' | 'Regional' | 'Card' | 'Jobs';
export function Dispatch({
  id,
  desk,
  close,
  drive,
  select,
}: {
  id: string;
  desk: Desk;
  close: () => void;
  drive: (to: string) => void;
  select: (d: Desk) => void;
}) {
  const [now, tick] = useState(townTime);
  const [msg, note] = useState('');
  const [duty, start] = useState<'Conductor' | 'Station manager'>();
  const [assignment, set] = useState<Run>();
  const [count, score] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(townTime()), 500);
    return () => clearInterval(t);
  }, []);
  const board = regional(id).map((s) => departure(s, now));
  function job(role: 'Conductor' | 'Station manager') {
    start(role);
    score(0);
    note('');
    set(board[0]);
  }
  function check(answer: string) {
    if (!assignment) return;
    const correct = duty === 'Conductor' ? assignment.s.to : assignment.s.gate;
    if (answer !== correct) {
      note('Check the departure board and try again.');
      return;
    }
    if (count === 2) {
      const old = balance();
      credit(2);
      start(undefined);
      set(undefined);
      note('Shift complete · +' + (balance() - old) + ' regional rides (card limit 12)');
      return;
    }
    set(board[(count + 1) % board.length]);
    score(count + 1);
    note('Correct · next passenger');
  }
  const rows = board.map((r) => (
    <button
      key={r.s.code}
      disabled={desk === 'Jobs'}
      onClick={() => {
        if (balance() < 1) {
          select('Card');
          return;
        }
        if (boardRegional(r)) close();
        else note('Departure changed. Choose the next service.');
      }}
    >
      <i style={{ background: r.relief ? '#ff9655' : isTrain(r.s) ? '#cc9cff' : '#56e0bc' }} />
      <span>
        {site(r.s.to).name}
        <small>
          {r.s.code} · {r.s.mode} · {r.s.gate}
        </small>
        <small>
          {r.relief
            ? 'Breakdown · replacement bus'
            : r.delay
              ? 'Delayed 5s'
              : r.s.mode === 'Reef express'
                ? 'Nonstop · undersea'
                : r.s.mode === 'Night sleeper'
                  ? 'Two coaches · berths'
                  : 'On time'}{' '}
          · Arrives in {seconds(r.end, now)}s
        </small>
      </span>
      <b>{seconds(r.depart, now)}s</b>
    </button>
  ));
  return (
    <div className="dispatch">
      {msg && <p role="status">{msg}</p>}
      {desk === 'Card' ? (
        <>
          <div className="travel-card">
            <small>SPARKZZ ZITY　/　TRAVEL CARD</small>
            <strong>{balance()} rides</strong>
            <small>Regional services · Saved on this device</small>
          </div>
          <p>Each regional ride uses one credit. Recharge for free up to 12. Metro fares are separate.</p>
          <button
            disabled={balance() >= 12}
            onClick={() => {
              credit(4);
              tick(townTime());
              note('Card recharged');
            }}
          >
            Recharge 4 rides
          </button>
          <button className="station-go" onClick={() => select('Regional')}>
            See departures
          </button>
        </>
      ) : desk === 'Jobs' ? (
        <>
          {!duty ? (
            <>
              <p>Complete three tasks to earn two regional rides.</p>
              <button onClick={() => job('Conductor')}>Conductor · Check tickets</button>
              <button onClick={() => job('Station manager')}>Station manager · Assign gates</button>
              <p>
                Metro driver · 35 coins for a successful dispatch and braking shift.{' '}
                {town().me ? 'Choose your train.' : 'Sign in to drive.'}
              </p>
              {localBoard(id, now).map((r) => (
                <button key={r.to} disabled={!town().me} onClick={() => drive(r.to)}>
                  Drive to {site(r.to).name} · {r.gate}
                </button>
              ))}
            </>
          ) : (
            assignment && (
              <>
                <p>
                  {duty} · {count + 1}/3 · {assignment.s.code}
                </p>
                <strong>
                  {duty === 'Conductor'
                    ? 'Where is this ticket valid?'
                    : 'Which gate serves ' + site(assignment.s.to).name + '?'}
                </strong>
                <div className="dispatch-options">
                  {[
                    ...new Set(
                      duty === 'Conductor'
                        ? [
                            assignment.s.to,
                            ...['central', 'airport', 'palm', 'fort']
                              .filter((v) => v !== id && v !== assignment.s.to)
                              .slice(0, 2),
                          ]
                        : [assignment.s.gate, 'Bay 1', 'Gate A', 'Rail 2'],
                    ),
                  ]
                    .sort()
                    .map((v) => (
                      <button key={v} onClick={() => check(v)}>
                        {duty === 'Conductor' ? site(v).name : v}
                      </button>
                    ))}
                </div>
                <small>Departure board</small>
                <div className="station-stops">{rows}</div>
              </>
            )
          )}
        </>
      ) : (
        <>
          <p>Tap to board · 1 ride · {balance()} left</p>
          <button
            aria-pressed={railRide.voice}
            onClick={() => {
              railRide.voice = !railRide.voice;
              tick(townTime());
              if (railRide.voice) announce('Announcements on');
            }}
          >
            Spoken announcements · {railRide.voice ? 'On' : 'Off'}
          </button>
          <div className="station-stops">{rows}</div>
        </>
      )}
    </div>
  );
}
export function CoachControls() {
  const [seats, showSeats] = useState(false);
  const [, refresh] = useState(0);
  useEffect(() => {
    window.addEventListener('metro-seat-change', update);
    return () => window.removeEventListener('metro-seat-change', update);
  }, []);
  const r = regionalRide.current;
  if (r ? !isTrain(r.run.s) : railRide.pass?.seat === 5) return null;
  function update() {
    refresh((n) => n + 1);
  }
  function walk(dir: number) {
    aisle.target = Math.max(r ? -9.5 : -5, Math.min(r ? 9.5 : 5, aisle.target + dir * 1.75));
    aisle.turn = dir < 0 ? Math.PI : 0;
    update();
  }
  return (
    <>
      {!r ? (
        <>
          <button onClick={() => showSeats(!seats)}>Seats</button>
          {!aisle.standing && <button onClick={() => void chooseSeat(0)}>Stand</button>}
          {seats && (
            <div className="metro-seats">
              {Array.from({ length: 10 }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={railRide.chosen === i + 1}
                  onClick={() => {
                    showSeats(false);
                    void chooseSeat(i + 1);
                  }}
                >
                  {i < 5 ? 'A' : 'B'}
                  {1 + (i % 5)}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <button
          onClick={() => {
            aisle.standing = !aisle.standing;
            aisle.offset = aisle.target = 5.53;
            aisle.turn = 0;
            r.rest = false;
            ride.view = 'seat';
            update();
          }}
        >
          {aisle.standing ? 'Sit' : 'Stand'}
        </button>
      )}
      {aisle.standing ? (
        <>
          <button aria-label="Walk back" onClick={() => walk(-1)}>
            ←
          </button>
          <button aria-label="Walk forward" onClick={() => walk(1)}>
            →
          </button>
        </>
      ) : (
        r?.run.s.mode === 'Night sleeper' && (
          <button
            onClick={() => {
              r.rest = !r.rest;
              ride.view = 'seat';
              update();
            }}
          >
            {r.rest ? 'Wake' : 'Sleep'}
          </button>
        )
      )}
    </>
  );
}
