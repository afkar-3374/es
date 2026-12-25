import { Coast } from './Coast';
import { Access } from '../town/Account';
import { visitorRelease, refresh, ready as serverReady, signIn, town, useTown } from '../town/client';
import { useState } from 'react';

import { isTouch } from '../player/input';
import { loadProfile, LOOKS, type Profile } from '../net/net';
import { StartPicker, startAt, preferred } from '../town/StartPicker';

import type { Conditions } from '../env/kasaragod';

const LOOK_LABELS: Record<(typeof LOOKS)[number], string> = {
  rider: '👔 Shirt',
  kurta: '🕌 Kurta',
  hoodie: '🧢 Hoodie',
  jacket: '🧥 Jacket',
  receptionist: '💼 Smart',
  barista: '☕ Café',
  salwar: '🧕 Salwar',
  dress: '👗 Dress',
};
/** Men's looks first, then women's (the order on the card, not in the list) */
const CARD_ORDER: (typeof LOOKS)[number][] = ['rider', 'kurta', 'hoodie', 'jacket', 'receptionist', 'barista', 'salwar', 'dress'];

/** The welcome card: your name and look, loading progress, and the way in. */
export function Intro({ c, onEnter, ready }: { c: Conditions; ready: boolean; onEnter: (p: Profile) => void }) {
  const s = useTown(),
    { me } = s;
  const [mode, setMode] = useState('Visitor');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState(() => ({ ...loadProfile(), start: undefined as string | undefined }));
  const [choice, pick] = useState<string>();
  const selected = choice ?? preferred(s);
  return (
    <div className="bay-entry">
      <Coast />
      <div className="fair-side">
        <div className="fair-brand">
          <div className="fair-locale">ELECTROSPARKZZ</div>
          <h1><span>Sparkzz</span> Zity</h1>
          <p>{visitorRelease ? <>Explore 18 districts with friends.<br />Drive the coast and play the arcade.</> : <>Claim a home. Open a shop. Ride the coast.<br />New residents get 5,000 Spark Coins.</>}</p>
        </div>
        <form
          className="fair-pass"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready || busy) return;
            const form = new FormData(e.currentTarget);
            setBusy(true);
            setError('');
            try {
              await serverReady;
              if (!visitorRelease && !town().id && mode === 'Visitor') await refresh();
              const signingIn = !town().me && mode === 'Sign in';
              if (!town().me && mode !== 'Visitor')
                await signIn({
                  ...Object.fromEntries(form),
                  name: profile.name,
                  look: profile.look,
                  op: mode === 'Register' ? 'register' : 'login',
                });
              const resident = town().me;
              if (signingIn) {
                pick(undefined);
                setBusy(false);
                return;
              }
              const origin = choice ?? preferred(town());
              if (!new URLSearchParams(location.search).has('cam') || choice) await startAt(origin);
              onEnter(resident ? { name: resident.name, look: resident.look } : profile);
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          <div className="fair-pass-title">
            <strong>Start exploring</strong>
            <small>
              {c.weather.emoji} {c.clock} IST
            </small>
          </div>
          <Access
            mode={mode}
            setMode={(m) => {
              setMode(m);
              setError('');
            }}
          />
          {!me && mode !== 'Sign in' && (
            <label className="fair-field">
              <span>Your name in town</span>
              <input
                value={profile.name}
                maxLength={20}
                autoComplete="nickname"
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </label>
          )}
          {(me || mode !== 'Sign in') && <StartPicker value={selected} onChange={pick} />}
          {!me && mode !== 'Sign in' && (
            <details className="outfit">
              <summary>Change outfit · {LOOK_LABELS[LOOKS[profile.look]]}</summary>
              <div className="fair-looks" role="radiogroup" aria-label="How you look">
                {CARD_ORDER.map((l) => {
                  const i = LOOKS.indexOf(l);
                  return (
                    <button
                      key={l}
                      type="button"
                      role="radio"
                      aria-checked={profile.look === i}
                      className={profile.look === i ? 'on' : ''}
                      onClick={() => setProfile({ ...profile, look: i })}
                    >
                      {LOOK_LABELS[l]}
                    </button>
                  );
                })}
              </div>
            </details>
          )}
          {error && (
            <p role="alert" className="es-error">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="fair-enter"
            disabled={busy || !ready || (!me && mode !== 'Sign in' && !profile.name.trim())}
            aria-busy={!ready}
          >
            {ready ? (
              busy ? (
                'Getting ready…'
              ) : mode === 'Register' && !me ? (
                'Create account & enter →'
              ) : !me && mode === 'Sign in' ? (
                'Sign in & choose a start →'
              ) : selected === 'fair' ? (
                'Enter Wonder Bay  ➜'
              ) : selected.startsWith('home:') ? (
                'Wake up at home  ➜'
              ) : (
                'Enter Sparkzz Zity  ➜'
              )
            ) : (
              <>
                <span className="ring" aria-hidden="true" /> Getting the town ready
              </>
            )}
          </button>
          <div className="fair-hint">
            {isTouch ? 'Walk with the joystick • Tap a stall to play' : 'WASD to walk  •  Shift to run  •  P for phone'}
          </div>
        </form>
      </div>
      <aside className="coast-caption">
        <span>SPARKZZ ZITY　 •　 WEST COAST</span>
        <strong>Thunder Fort</strong>
        <button type="button" onClick={() => pick('fort')}>{selected === 'fort' ? '✓ Starting at Thunder Fort' : 'Start here ↗'}</button>
      </aside>
    </div>
  );
}
