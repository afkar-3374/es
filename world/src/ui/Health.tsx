import { useEffect, useRef, useState } from 'react';
import { HeartPulse, X } from 'lucide-react';
import { Vector3 } from 'three';
import { world } from '../world/state';
import { ride } from '../world/ride';
import {
  health as h,
  advanceHealth,
  aid,
  drills,
  drillSite,
  er,
  hurt,
  recover,
  response as r,
  type Drill,
} from '../world/health';
import { scene, town, isMuted } from '../town/client';
import { ground } from '../town/island';
import { net, peers } from '../net/net';
import { ui } from '../world/interact';
import { typing } from '../player/input';
import './health.css';

const canTravel = () => !scene.room && !scene.driver && !world.freeCam && !world.seat && !world.riding;
const distance = (site: { x: number; z: number }) =>
  Math.hypot(world.player.x - site.x, world.player.z - site.z, world.player.y - ground(site.x, site.z));
const hospital = () => distance(er) < 6 && canTravel();
function transfer(x: number, z: number) {
  world.swimming = world.diving = false;
  world.dismountAt = new Vector3(x, ground(x, z) + 0.1, z);
  world.arrivalYaw = 0;
  h.running = false;
}
function admit() {
  if (!canTravel()) return;
  transfer(er.x, er.z + 5);
  r.call = r.drill = null;
  recover(h);
  r.treatment = 5;
  ui.toast('Central Hospital · Nurse triage');
}
function signal() {
  h.sos ||= Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
  net.pulse();
}
function respond(kind: 'ambulance' | 'heli') {
  const { x, y, z } = world.player;
  r.call = { kind, x, y: Math.max(-0.65, y), z, yaw: world.heading, time: 0 };
  signal();
}
function drill(kind: Drill) {
  // Start searchers outside the rescue radius, on the same pedestrian verge.
  const search = kind === 'Missing person';
  transfer(drillSite.x - (search ? 16 + Math.random() * 8 : 0), drillSite.z + 6);
  if (search) world.arrivalYaw = -Math.PI / 2;
  r.drill = { kind, time: 0, safe: false, power: 3 };
}
const tasks = {
  Fire: 'Use extinguisher',
  Flood: 'Throw rescue line',
  Landslide: 'Clear rubble',
  'Missing person': 'Find hiker',
};
function update(dt: number, temperature: number) {
  const p = world.player;
  const safe = world.indoors || !!world.seat || !!world.riding || !!scene.driver;
  if (safe || world.freeCam) h.running = false;
  const underwater = world.diving && p.y < -0.8 && !safe;
  const temp =
    r.drill?.kind === 'Fire' && !r.drill.safe && distance(drillSite) < 5
      ? 44
      : temperature - p.y * 0.25 - (world.rain > 0.6 ? 6 : 0) - (world.swimming ? 10 : 0);
  if (!r.treatment && !world.freeCam) advanceHealth(h, dt, underwater, temp, safe);
  if (r.treatment) {
    r.treatment = Math.max(0, r.treatment - dt);
    if (!r.treatment) {
      recover(h);
      ui.toast('Doctor · Treatment complete');
    }
  }
  const d = r.drill;
  if (d) {
    d.time += dt;
    const range = distance(drillSite);
    if (range < 3 && !safe) {
      if (d.kind === 'Fire' && d.power) hurt(h, 6 * dt, 'Smoke');
      if (d.kind === 'Flood' && !d.safe) hurt(h, 3 * dt, 'Flood');
    }
    if (d.time > 180 || range > 125) {
      r.drill = null;
      ui.toast('Drill ended');
    }
  }
  if (!h.hp) {
    if (world.riding && world.vehicle?.kind !== 'heli' && world.vehicle?.kind !== 'plane') ride.dismount();
    if (!h.sos && !r.call) signal();
    if (h.down >= 20) {
      if (canTravel()) admit();
      else {
        recover(h);
        ui.toast('Paramedic · Recovered in place');
      }
      return;
    }
  }
  const call = r.call;
  if (call) {
    call.time += dt;
    if (Math.hypot(p.x - call.x, p.z - call.z) > 14 || !canTravel()) {
      r.call = null;
      h.sos = '';
      ui.toast('Left the pickup area');
    } else if (call.time >= 10) admit();
  }
}
function nearby() {
  return [...peers.values()].find(
    (p) =>
      p.sos &&
      p.room === scene.room &&
      !isMuted(p.id) &&
      performance.now() - p.heard < 4000 &&
      world.player.distanceTo(new Vector3(p.x, p.y, p.z)) < 3.8,
  );
}
export function Health({ temperature }: { temperature: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [, paint] = useState(0);
  const refresh = () => paint((n) => n + 1);
  const close = () => {
    h.open = false;
    ref.current?.close();
    refresh();
  };
  const open = () => {
    document.exitPointerLock?.();
    ref.current?.showModal();
    h.open = true;
    refresh();
  };
  useEffect(() => {
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.45, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        update(dt, temperature);
        refresh();
      }
    }, 250);
    function assisted() {
      r.call = null;
      world.diving = false;
      ui.toast('A nearby resident gave first aid');
      refresh();
    }
    function key(e: KeyboardEvent) {
      if (e.code === 'KeyJ' && !typing(e) && !scene.phone && !document.querySelector('dialog[open]')) open();
    }
    window.addEventListener('zity-assisted', assisted);
    window.addEventListener('zity-health', open);
    window.addEventListener('keydown', key);
    return () => {
      clearInterval(timer);
      window.removeEventListener('zity-assisted', assisted);
      window.removeEventListener('zity-health', open);
      window.removeEventListener('keydown', key);
    };
  }, [temperature]);
  const id = town().me?.id || 'guest';
  useEffect(() => {
    const key = 'zity-care:' + id;
    try {
      h.casual = localStorage.getItem(key) !== 'standard';
    } catch {}
    return () => {
      recover(h);
      h.open = false;
      r.call = r.drill = null;
      r.treatment = r.completed = 0;
    };
  }, [id]);
  const peer = nearby(),
    d = r.drill;
  const needs = [
    ['Health', h.hp],
    ['Stamina', h.energy],
    ['Food', h.food],
    ['Water', h.water],
    ['Sleep', h.sleep],
    ['Oxygen', h.air],
  ] as const;
  const critical = h.hp < 35 || h.air < 30;
  function status() {
    if (!h.hp) return 'Rescue in ' + Math.ceil(20 - h.down) + 's';
    if (r.treatment)
      return (r.treatment > 3 ? 'Nurse triage' : 'Doctor treating') + ' · ' + Math.ceil(r.treatment) + 's';
    if (r.call)
      return (r.call.kind === 'heli' ? 'Helicopter' : 'Ambulance') + ' · ' + Math.ceil(10 - r.call.time) + 's';
    if (peer) return 'SOS nearby';
    if (h.sos) return 'SOS sent';
    if (h.rest) return 'Resting · ' + Math.ceil(h.rest) + 's';
    if (h.air < 95) return 'Air ' + Math.ceil(h.air);
    if (Math.abs(h.exposure) > 60) return h.exposure > 0 ? 'Heat' : 'Cold';
    if (d) return (d.safe ? 'Hospital east' : d.kind) + ' · ' + Math.round(distance(d.safe ? er : drillSite)) + ' m';
    return h.cause || needs.slice(2, 5).find(([, n]) => n < 25)?.[0] || '';
  }
  const hint = status();
  const ready = canTravel() && !r.call && !r.treatment;
  return (
    <>
      <button
        className={'care-pill' + (critical ? ' danger' : '')}
        aria-label="Health and rescue"
        title="Health and rescue (J)"
        onClick={open}
      >
        <HeartPulse size={16} />
        {Math.ceil(h.hp)}
      </button>
      {hint && (
        <button className="care-hint" onClick={open}>
          {hint} ›
        </button>
      )}
      <dialog
        ref={ref}
        className="health-panel"
        onClose={() => {
          h.open = false;
        }}
        onClick={refresh}
      >
        <header>
          <HeartPulse />
          <strong>Health & rescue</strong>
          <button aria-label="Close health" onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="care-body">
          <div className="care-meters">
            {needs.map(([name, n]) => (
              <label key={name}>
                {name} <b>{Math.ceil(n)}</b>
                <meter value={n} max={100} low={25} high={55} optimum={100} />
              </label>
            ))}
          </div>
          <p>
            {hint || 'Stable'} ·{' '}
            {Math.abs(h.exposure) < 1
              ? 'Comfortable'
              : (h.exposure > 0 ? 'Heat ' : 'Cold ') + Math.round(Math.abs(h.exposure)) + '%'}
            {h.injured > 0 ? ' · Limited movement' : ''}
          </p>
          <div className="care-actions">
            <button disabled={!h.hp || h.hp === 100 || !!h.aid} onClick={() => aid(h)}>
              First aid {h.aid > 0 ? Math.ceil(h.aid) + 's' : ''}
            </button>
            <button
              disabled={!h.hp || !ready || world.swimming}
              onClick={() => {
                h.rest = h.rest ? 0 : 6;
                close();
              }}
            >
              {h.rest ? 'Wake' : 'Sleep'}
            </button>
            <button disabled={!h.hp} onClick={() => (h.food = 100)}>
              Eat snack
            </button>
            <button disabled={!h.hp} onClick={() => (h.water = 100)}>
              Drink water
            </button>
          </div>
          <h3>Emergency services</h3>
          {peer && canTravel() && !!h.hp && (
            <button
              className="aid"
              onClick={() => {
                h.help = peer.sos!;
                h.helpUntil = performance.now() + 2500;
                net.pulse();
                close();
              }}
            >
              Help {peer.name}
            </button>
          )}
          {hospital() && !r.treatment && (
            <button
              className="aid"
              onClick={() => {
                admit();
                close();
              }}
            >
              Check in at Emergency
            </button>
          )}
          {r.call ? (
            <button
              onClick={() => {
                r.call = null;
                h.sos = '';
              }}
            >
              Cancel pickup
            </button>
          ) : (
            <>
              <div className="care-actions">
                {(['ambulance', 'heli'] as const).map((k) => (
                  <button
                    key={k}
                    disabled={!ready || hospital() || (k === 'ambulance' && world.swimming)}
                    onClick={() => {
                      respond(k);
                      close();
                    }}
                  >
                    {k === 'heli' ? 'Rescue helicopter' : 'Ambulance'}
                  </button>
                ))}
              </div>
              <button
                disabled={!ready || !h.hp}
                onClick={() => {
                  if (h.sos) h.sos = '';
                  else signal();
                  close();
                }}
              >
                {h.sos ? 'Cancel SOS' : 'Signal nearby players'}
              </button>
            </>
          )}
          <p>
            {!canTravel()
              ? 'Step outside on foot for pickup.'
              : 'Stay nearby for pickup to Central Hospital. A player can help within 4 m.'}
          </p>
          <details open={!!d}>
            <summary>Rescue drills · {r.completed} completed</summary>
            {d ? (
              <>
                <p>
                  {d.safe
                    ? 'Escort the survivor east to Central Hospital.'
                    : d.kind === 'Missing person'
                      ? 'Search east along the grass. Approach the waving hiker within 3 m.'
                      : d.kind + ' · Approach the marked scene on foot.'}
                </p>
                <button
                  disabled={
                    !ready ||
                    !h.hp ||
                    (d.safe ? !hospital() : distance(drillSite) > (d.kind === 'Fire' || d.kind === 'Flood' ? 7 : 3.7))
                  }
                  onClick={() => {
                    if (d.safe) {
                      r.completed++;
                      r.drill = null;
                      ui.toast('Rescue complete');
                    } else if (--d.power <= 0 || d.kind !== 'Fire') d.safe = true;
                    close();
                  }}
                >
                  {d.safe ? 'Hand over to nurse' : tasks[d.kind] + (d.kind === 'Fire' ? ' · ' + d.power : '')}
                </button>
                <button onClick={() => (r.drill = null)}>End drill</button>
              </>
            ) : (
              <>
                <p>Travel to the training grounds next to Central Hospital.</p>
                <div className="care-actions">
                  {drills.map((kind) => (
                    <button
                      disabled={!ready || !h.hp}
                      key={kind}
                      onClick={() => {
                        drill(kind);
                        close();
                      }}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              </>
            )}
          </details>
          <label>
            <input
              type="checkbox"
              checked={h.casual}
              onChange={(e) => {
                h.casual = e.target.checked;
                try {
                  localStorage.setItem('zity-care:' + id, h.casual ? 'casual' : 'standard');
                } catch {}
              }}
            />{' '}
            Casual mode · slower needs and lighter injuries
          </label>
        </div>
      </dialog>
    </>
  );
}
