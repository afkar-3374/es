import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Camera, Check, MapPin, Minus, Plus, RotateCcw, Trophy } from 'lucide-react';
import { action, catalog, phone, scene, town, townTime, type Resident } from './client';
import { dist } from './travel';
import { go } from './zityLayout';
import { site } from './island';
import { world } from '../world/state';
import './jobs.css';

type Shift = NonNullable<Resident['shift']>;
type Role = Shift['role'];
const badges: Record<Role, string> = {
  'Police officer':'🚓',Doctor:'🩺',Firefighter:'🚒','Bus driver':'🚌','Truck driver':'🚛','Restaurant owner':'🥘','Real estate agent':'🔑',Veterinarian:'🐾',
  'Taxi driver': '🚕',
  Courier: '📦',
  'Café owner': '☕',
  Mechanic: '🔧',
  Farmer: '🌱',
  Fisher: '🎣',
  Photographer: '📷',
  'Event organiser': '🎪',
  Guide: '🧭',
  Builder: '🏗️',
  'Interior designer': '🛋️',
};
const bonus = (role: Role) => (role === 'Fisher' ? 'Fish' : role === 'Farmer' ? 'Mango' : '');
const roles = Object.keys(catalog.shifts) as Role[];
const place = (shift: Shift) => site(shift.order?.site ?? catalog.worksites[shift.role][shift.step]);
const atSite = (shift: Shift) => !scene.room && !world.dismountAt && dist(place(shift)) <= 60;
const top = () => document.querySelector('.z-phone main')?.scrollTo(0, 0);

export function JobShortcut({ shift }: { shift: Shift }) {
  const d = place(shift);
  return (
    <button className="job-return" onClick={() => phone('Jobs')}>
      <BriefcaseBusiness size={16} />{' '}
      {atSite(shift) ? 'Resume ' + shift.role : d.name + ' · ' + Math.round(dist(d)) + ' m'} <ArrowRight size={15} />
    </button>
  );
}

function Capture({ zoom, save }: { zoom: number; save: (url: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image] = useState(() => scene.capture?.());
  useEffect(() => {
    if (!image || !canvas.current) return;
    const out = canvas.current,
      ratio = 1 + zoom / 10;
    const w = image.width / ratio,
      h = image.height / ratio;
    out.width = image.width;
    out.height = image.height;
    out
      .getContext('2d')
      ?.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, out.width, out.height);
    save(out.toDataURL('image/jpeg', 0.87));
  }, [image, zoom, save]);
  return (
    <div className="job-photo">
      <canvas ref={canvas} />
      <Camera size={24} />
    </div>
  );
}

function Timing({
  target,
  label,
  busy,
  submit,
}: {
  target: number;
  label: string;
  busy: boolean;
  submit: (n: number[]) => void;
}) {
  const dot = useRef<HTMLSpanElement>(null),
    value = useRef(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    function tick() {
      value.current = 10 - Math.abs(10 - (((performance.now() - start) / (slow ? 480 : 210)) % 20));
      if (dot.current) dot.current.style.left = value.current * 10 + '%';
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [slow]);
  return (
    <>
      <div className="job-timing">
        <i style={{ left: (target - 1.25) * 10 + '%' }} />
        <span ref={dot} />
      </div>
      <button className="primary" disabled={busy} onClick={() => submit([value.current])}>
        {label}
      </button>
      <button aria-pressed={slow} onClick={() => setSlow(!slow)}>
        Slow mode
      </button>
    </>
  );
}

function Task({ shift, complete }: { shift: Shift; complete: (photo: string) => void }) {
  const [picked, setPicked] = useState<number[]>([]),
    [dial, adjust] = useState(0),
    [image, save] = useState('');
  const [error, warn] = useState(''),
    [busy, lock] = useState(false);
  const { role, step, id, order } = shift,
    title = catalog.shifts[role][step],
    d = place(shift);
  if (!order) return <p>Reopen Jobs after the town server updates.</p>;
  const { kind, labels, target, hint } = order;
  const onSite = atSite(shift);
  async function submit(answer: number[]) {
    if (busy) return;
    const ok =
      kind === 'timing'
        ? Math.abs(answer[0] - target[0]) <= 1.25
        : answer.length === target.length && target.every((v, i) => v === answer[i]);
    if (!ok) {
      warn(kind === 'timing' ? 'Just missed. Try again or switch to slow mode.' : 'Check the brief and try again.');
      return;
    }
    if (kind === 'photo' && !image) return warn('Reopen Jobs to load the view.');
    lock(true);
    const success = await action('shift', { role, id, step, task: title, answer });
    if (success) {
      top();
      if (step === 2) complete(image);
    }
    lock(false);
  }
  function choose(n: number) {
    if (busy) return;
    warn('');
    if (kind === 'find') {
      if (!target.includes(n)) {
        warn('Try a different tile.');
        return;
      }
      if (picked.includes(n)) return;
    } else if (n !== target[picked.length]) {
      warn('Check the next symbol.');
      return;
    }
    const next = [...picked, n];
    if (kind === 'find') next.sort((a, b) => a - b);
    setPicked(next);
  }
  return (
    <section className="job-task">
      <div className="job-brief">
        <small>
          {badges[role]} {role} · Step {step + 1} of 3
        </small>
        <h2>{title}</h2>
        <div className="job-track">
          {[0, 1, 2].map((n) => (
            <i key={n} className={n <= step ? 'lit' : ''} />
          ))}
        </div>
        <span>
          <MapPin size={15} />
          {d.name} · {onSite ? 'On site' : Math.round(dist(d)) + ' m'}
        </span>
      </div>
      {!onSite ? (
        <>
          <p>Go to {d.name} and tap the job shortcut. You can drive there or travel for free.</p>
          <button className="primary" onClick={() => go(d.id)}>
            Travel free · {d.name}
          </button>
        </>
      ) : (
        <>
          <b>{hint}</b>
          {kind === 'find' && (
            <div className="job-tiles">
              {Array.from({ length: 12 }, (_, n) => (
                <button key={n} aria-pressed={picked.includes(n)} disabled={busy} onClick={() => choose(n)}>
                  {picked.includes(n) ? <Check size={20} /> : labels[target.includes(n) ? 0 : 1]}
                </button>
              ))}
            </div>
          )}
          {kind === 'sequence' && (
            <>
              <div className="job-code">
                {target.map((n, i) => (
                  <span key={i} className={i < picked.length ? 'done' : ''}>
                    {labels[n]}
                  </span>
                ))}
              </div>
              <div className="job-input">
                {labels.map((label, i) => (
                  <button key={i} disabled={busy || picked.length === target.length} onClick={() => choose(i)}>
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          {(kind === 'find' || kind === 'sequence') && (
            <div className="job-input">
              <button
                aria-label="Reset task"
                disabled={busy}
                onClick={() => {
                  setPicked([]);
                  warn('');
                }}
              >
                <RotateCcw size={17} />
              </button>
              <button
                className="primary"
                disabled={busy || picked.length !== target.length}
                onClick={() => submit(picked)}
              >
                {title} · {picked.length}/{target.length}
              </button>
            </div>
          )}
          {(kind === 'dial' || kind === 'photo') && (
            <>
              {kind === 'photo' && <Capture zoom={dial} save={save} />}
              <div className="job-dial">
                <button
                  aria-label="Decrease"
                  disabled={busy || !dial}
                  onClick={() => {
                    adjust(dial - 1);
                    warn('');
                  }}
                >
                  <Minus />
                </button>
                <div>
                  {labels[0]} · Target {target[0]}
                  <output>{dial}</output>
                </div>
                <button
                  aria-label="Increase"
                  disabled={busy || dial === 10}
                  onClick={() => {
                    adjust(dial + 1);
                    warn('');
                  }}
                >
                  <Plus />
                </button>
              </div>
              <button className="primary" disabled={busy} onClick={() => submit([dial])}>
                {title}
              </button>
            </>
          )}
          {kind === 'timing' && <Timing target={target[0]} label={labels[0]} busy={busy} submit={submit} />}
          {error && (
            <small className="es-error" role="status">
              {error}
            </small>
          )}
        </>
      )}
      <button disabled={busy} onClick={() => action('shift', { role, id, leave: true }, 'Shift ended without pay')}>
        Leave shift
      </button>
    </section>
  );
}

export function Shifts({ resident: p }: { resident: Resident }) {
  const [receipt, setReceipt] = useState<{ role: Role; amount: number; image: string; promotion: boolean }>();
  const [busy, lock] = useState(false);
  const [wait, count] = useState(0);
  const c = p.career;
  useEffect(() => {
    const until = p.cool?.townShift ?? 0;
    function tick() {
      count(Math.max(0, Math.ceil((until - townTime()) / 1000)));
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [p.cool?.townShift]);
  if (!c) return <p>Updating Jobs. Reopen the phone in a moment.</p>;
  const shift = p.shift;
  if (shift)
    return (
      <Task
        key={shift.id + shift.step}
        shift={shift}
        complete={(image) =>
          setReceipt({
            role: shift.role,
            amount: c.pay,
            image,
            promotion: (town().me?.career?.level ?? 0) > c.level,
          })
        }
      />
    );
  return (
    <section className="job-task">
      {receipt && (
        <div className="job-receipt" role="status">
          <Trophy />
          <strong>
            {receipt.role} · +{receipt.amount} coins
          </strong>
          {receipt.promotion && <b>Promoted to {c.rank}!</b>}
          {bonus(receipt.role) && (
            <button onClick={() => phone('Market', undefined, bonus(receipt.role))}>
              +1 {bonus(receipt.role)} · Open market
            </button>
          )}
          {receipt.image && (
            <a href={receipt.image} download="Sparkzz-Zity.jpg">
              Save shift photo
            </a>
          )}
          <button onClick={() => phone('Bank')}>View bank history</button>
        </div>
      )}
      <div className="job-brief">
        <small>CAREER · LEVEL {c.level}</small>
        <h2>
          {c.rank} · {c.pay} coins per shift
        </h2>
        <span>
          {c.shifts} completed · {c.earned} coins earned
        </span>
        <small>{c.level === 5 ? 'Top rank reached' : 3 - (c.shifts % 3) + ' more for promotion'}</small>
      </div>
      <small>Work solo with free equipment and travel. Choose a shift to start.</small>
      {wait > 0 && <b role="status">Next shift in {wait} s</b>}
      <div className="job-list">
        {roles.map((role) => (
          <button
            key={role}
            aria-label={role}
            disabled={busy || wait > 0}
            onClick={async () => {
              lock(true);
              if (await action('shift', { role })) {
                setReceipt(undefined);
                top();
              }
              lock(false);
            }}
          >
            <span>{badges[role]}</span>
            <strong>{role}</strong>
            <small>
              {site(catalog.worksites[role][0]).name}
              {bonus(role) ? ' · +1 ' + bonus(role) : ''}
            </small>
            {!!c.roles[role] && <small>{c.roles[role]} completed</small>}
          </button>
        ))}
      </div>
    </section>
  );
}
