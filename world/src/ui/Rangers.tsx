import { useEffect, useRef, useState } from 'react';
import { world } from '../world/state';
import { ride } from '../world/ride';
import { phone, town, scene, plots } from '../town/client';
import { travel } from '../town/travel';
import { habitats, species, type Kind } from '../town/wildlifeData';
import { distance, visibleAnimals, sightings } from '../town/encounters';
import { ranger, persist, sync, tend, season, gap } from '../town/ranger';
import './rangers.css';
export function Rangers({ visible }: { visible: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, select] = useState('Explore'),
    [msg, set] = useState(''),
    [, refresh] = useState(0);
  const [warning, warn] = useState('');
  function close() {
    ranger.open = false;
    ref.current?.close();
  }
  useEffect(() => {
    ranger.show = () => {
      sync(town().me?.id);
      document.exitPointerLock?.();
      ranger.open = true;
      ref.current?.showModal();
      select('Explore');
      set('');
      refresh((n) => n + 1);
    };
    let owner = '';
    function tick() {
      const me = town().me;
      sync(me?.id);
      if (owner !== ranger.key || (!ranger.guard && me)) {
        owner = ranger.key;
        const home = me && town().homes.find((h) => h.owner === me.id);
        ranger.guard = home ? (plots.find((p) => p.id === home.plot) ?? null) : null;
      }
      warn(ranger.until > Date.now() ? ranger.warning : '');
      if (ranger.open) refresh((n) => n + 1);
    }
    tick();
    const id = setInterval(tick, 500);
    return () => {
      clearInterval(id);
      ranger.open = false;
      ranger.show = () => {};
    };
  }, []);
  const c = ranger.data,
    now = Date.now(),
    p = world.player;
  const farm = gap(p, habitats[1]) < 32,
    wood = gap(p, habitats[2]) < 46;
  const injured = [...visibleAnimals].find((m) => !m.rescued && m.hurt && distance(m) < 42);
  function update(note: string) {
    set(persist() ? note : 'Device storage unavailable');
    refresh((n) => n + 1);
  }
  const task = (name: Parameters<typeof tend>[1]) => update(tend(c, name, now));
  const go = (i: number) => {
    const h = habitats[i];
    close();
    travel(h.x, h.z, 0, undefined, h.yaw, false, h.pitch);
  };
  const button = (label: string, run: () => void, disabled = false) => (
    <button disabled={disabled} onClick={run}>
      {label}
    </button>
  );
  return (
    <>
      {visible && !scene.phone && !scene.preview && (
        <div className="wild-launch world-links">
        <button className="explore-world" aria-label="Explore world" onClick={()=>phone('City',undefined,scene.room?'Homes':'Buildings')}>
          <span aria-hidden="true">🧭</span> Explore
        </button>
        {!scene.room && (
        <button className="wild-guide" onClick={() => ranger.show()} aria-label="Wildlife">
          🐾 Wildlife{warning && <span className="animal-notice" role="status">{warning}</span>}
        </button>)}
        </div>
      )}
      <dialog ref={ref} onClose={close} className="wild-panel" aria-label="Wildlife station">
        <header>
          <strong>Wildlife station</strong>
          {button('Close', close)}
        </header>
        <nav>
          {['Explore', 'Pets', 'Farm', 'Rescue'].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                select(t);
                set('');
              }}
            >
              {t}
            </button>
          ))}
        </nav>
        {ranger.open && (
          <>
            <output aria-live="polite">{msg}</output>
            {tab === 'Explore' && (
              <>
                <h3>
                  {season(new Date().getMonth())} · {world.night > 0.55 ? 'Night' : 'Day'}
                </h3>
                {injured && button('Injured ' + injured.kind + ' · Get help', () => select('Rescue'))}
                <div className="wild-routes">
                  {habitats.map((h, i) => (
                    <button key={h.id} onClick={() => go(i)}>
                      {h.title}
                      <small>
                        {h.area} · {Math.round(gap(h, p))} m
                      </small>
                    </button>
                  ))}
                </div>
                <h3>Nearby · 42 m</h3>
                {[...sightings()].map(([k, m]) => (
                  <div className="wild-row" key={k}>
                    <b>{species[k][0]}</b>
                    <span>
                      {m.hurt ? 'injured' : m.activity} · {Math.round(distance(m))} m
                    </span>
                  </div>
                ))}
                {button('Elephant crossing', () => {
                  close();
                  travel(226, 8);
                })}
              </>
            )}
            {tab === 'Pets' && (
              <>
                <h3>{c.pet ? species[c.pet][0] + ' · Training ' + c.training + '/3' : 'Adopt a companion'}</h3>
                {c.pet ? (
                  <>
                    <p>
                      {c.fed ? 'Fed' : 'Needs food'} · {c.clean ? 'Groomed' : 'Needs grooming'} · {c.food} feed
                    </p>
                    {button('Feed', () => task('feed'), c.fed)}
                    {button('Groom', () => task('groom'), c.clean)}
                    {button('Train', () => task('train'), c.training >= 3)}
                    <p>
                      {c.pet === 'dog'
                        ? 'A trained dog protects you and your home.'
                        : c.pet === 'fish'
                          ? 'See your aquarium beside the Central garden pond.'
                          : 'Your companion follows you outdoors.'}
                    </p>
                    {button('Return to shelter', () => {
                      c.pet = '';
                      c.training = 0;
                      c.clean = c.fed = false;
                      update('Companion returned to the shelter');
                    })}
                  </>
                ) : (
                  (['dog', 'cat', 'rabbit', 'parrot', 'pigeon', 'fish'] as Kind[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => {
                        c.pet = k;
                        update('Adopted · ' + k);
                      }}
                    >
                      Adopt {k}
                    </button>
                  ))
                )}
                {button(
                  'Refill feed',
                  () => {
                    c.food = 5;
                    update('Supplies ready');
                  },
                  c.food >= 5,
                )}
                <p>Companion and farm progress save on this device.</p>
              </>
            )}
            {tab === 'Farm' && (
              <>
                <h3>Orchard pasture</h3>
                <p>
                  {c.herd} goats · {c.young} {c.young === 1 ? 'kid' : 'kids'} · {c.produce} milk · {c.food} feed
                </p>
                {!farm ? (
                  button('Visit pasture', () => go(1))
                ) : (
                  <>
                    {button('Saddle horse', () => {
                      close();
                      ride.call('cycle', false, true);
                    })}
                    {!c.herd ? (
                      button('Start goat herd', () => {
                        c.herd = 2;
                        update('Two goats joined the pasture');
                      })
                    ) : (
                      <>
                        {button('Breed goats', () => task('breed'), now < c.next || c.young >= 3)}
                        {button('Collect milk', () => task('collect'), now < c.next)}
                        {now < c.next && <p>Resting · {Math.ceil((c.next - now) / 1000)} s</p>}
                      </>
                    )}
                  </>
                )}
                <p>Visit the pasture to ride a horse or raise goats. Collecting milk also replenishes feed.</p>
                {c.fence &&
                  button('Repair crossing fence', () => {
                    c.fence = false;
                    update('Rails restored');
                  })}
              </>
            )}
            {tab === 'Rescue' && (
              <>
                <h3>Ranger team · {c.saved} released</h3>
                {c.patient ? (
                  <>
                    <p>
                      {species[c.patient][0]} ·{' '}
                      {now < c.arrival
                        ? 'Rescue team arriving in ' + Math.ceil((c.arrival - now) / 1000) + ' s'
                        : c.treated
                          ? 'Ready for sanctuary'
                          : 'At the veterinary hospital'}
                    </p>
                    {c.treated
                      ? wood
                        ? button('Release animal', () => task('release'))
                        : button('Visit protected forest', () => go(2))
                      : farm
                        ? button('Treat patient', () => task('treat'), now < c.arrival)
                        : button('Visit vet hospital', () => go(1))}
                  </>
                ) : (
                  <>
                    <p>
                      {injured
                        ? 'Nearby patient · ' + injured.kind
                        : c.saved
                          ? 'No local patients. Watch for wildlife warnings.'
                          : 'A ranger has reported an injured rabbit at the Central garden.'}
                    </p>
                    {(injured || !c.saved) &&
                      (injured || gap(p, habitats[0]) < 25
                        ? button('Dispatch rangers', () => {
                            c.patient = injured?.kind || 'rabbit';
                            if (injured) {
                              injured.hurt = false;
                              injured.safe = 60;
                              injured.rescued = true;
                            }
                            c.arrival = Date.now() + 6000;
                            update('Rangers dispatched');
                          })
                        : button('Visit Central garden', () => go(0)))}
                  </>
                )}
                <p>
                  Emerald Forest is a protected sanctuary. Keep your distance and watch for territorial animals.
                </p>
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
