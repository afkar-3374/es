import { useEffect, useState } from 'react';
import { visitorRelease, ready, api, formatId, useTown } from './client';
export function Access({ mode, setMode }: { mode: string; setMode: (m: string) => void }) {
  const { me, cloud, id } = useTown();
  const [waiting, setWaiting] = useState(true);
  useEffect(() => { ready.then(() => setWaiting(false)); }, []);
  if (me)
    return (
      <div className="es-access">
        Welcome back, {me.name} · {formatId(me.id)}{' '}
        <button
          type="button"
          onClick={async () => {
            await api('auth', { op: 'logout' });
            location.reload();
          }}
        >
          Sign out
        </button>
      </div>
    );
  if (!id && !visitorRelease) return <small className="es-access">{waiting ? 'Connecting to town… The first visit can take a minute.' : <>Accounts unavailable. <button type="button" onClick={() => location.reload()}>Retry</button></>}</small>;
  if (!id) return <small className="es-access">Free visitor access · Accounts and saved homes are unavailable</small>;
  return (
    <div className="es-access">
      <div className="es-tabs">
        <button type="button" aria-pressed={mode === 'Visitor'} onClick={() => setMode('Visitor')}>Visitor</button>
        <button type="button" aria-pressed={mode !== 'Visitor'} onClick={() => setMode('Sign in')}>Resident</button>
      </div>
      {mode !== 'Visitor' && (
        <>
          <div className="resident-access">
            <strong>{mode === 'Register' ? 'Create your account' : 'Resident sign in'}</strong>
            <button type="button" onClick={() => setMode(mode === 'Register' ? 'Sign in' : 'Register')}>
              {mode === 'Register' ? 'Back to sign in' : 'Create free account'}
            </button>
          </div>
          <div className="es-fields resident-login" key={mode}>
            <input
              name="user"
              aria-label={cloud ? 'Email' : 'Username'}
              autoCapitalize="none"
              spellCheck={false}
              placeholder={cloud ? 'Email' : 'Username'}
              autoComplete="username"
              required
              type={cloud ? 'email' : 'text'}
              minLength={3}
              maxLength={96}
            />
            <input
              type="password"
              name="password"
              aria-label="Password"
              autoComplete={mode === 'Register' ? 'new-password' : 'current-password'}
              required
              minLength={10}
              maxLength={128}
              placeholder="Password · 10+ characters"
            />
          </div>
          {(mode === 'Register' || cloud) && <HouseholdFields />}
        </>
      )}
    </div>
  );
}
function HouseholdFields() {
  const [show, set] = useState(false);
  return (
    <>
      <div className="es-fields">
        <select name="gender" aria-label="Gender" defaultValue="private">
          <option value="private">Gender private</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="another">Another gender</option>
        </select>
        <select name="age" aria-label="Age group" defaultValue="private" onChange={() => set(true)}>
          <option value="private">Age private</option>
          <option value="under18">Under 18</option>
          <option value="adult">18 or older</option>
        </select>
      </div>
      <small>
        Only used for sharing a home. Same gender or everyone 18+. {show ? 'These choices are final. ' : ''}Private fields may limit sharing. Use
        a nickname.
      </small>
    </>
  );
}
