import { useState } from 'react';
import { action, alertTown, formatId, nameOf, phone, scene, useTown } from './client';
import { net, peers, useNet } from '../net/net';
import { useVoice, voice } from '../net/voice';
import { world } from '../world/state';
import { dist, travel } from './travel';
import { share } from './Housing';
export function Links() {
  const s = useTown(),
    mic = useVoice();
  return (
    <>
      {(['calls', 'rides'] as const).flatMap((kind) =>
        s[kind]
          .filter((c) => c.until > Date.now())
          .map((c) => {
            const incoming = c.to === s.id,
              person = incoming ? c.from : c.to,
              ride = kind === 'rides';
            const active = ride ? peers.get(c.from)?.vehicle?.ridden : scene.call === person;
            return (
              <div className="es-box" key={c.id}>
                <b>
                  {ride ? 'Shared ride' : 'Voice call'} · {nameOf(person)}
                </b>
                {c.active ? (
                  ride ? (
                    incoming ? (
                      active ? (
                        'Riding together'
                      ) : (
                        'Waiting for the driver'
                      )
                    ) : (
                      'Start driving to pick up your passenger'
                    )
                  ) : (
                    <button disabled={!active} onClick={() => voice.toggleMute()}>
                      {mic.mic === 'on' ? 'Mute' : 'Turn on microphone'}
                    </button>
                  )
                ) : incoming ? (
                  <button
                    className="primary"
                    disabled={ride && !!(world.riding || scene.room)}
                    onClick={() => action('answer', { kind, id: c.id })}
                  >
                    {ride ? 'Accept passenger seat' : 'Accept call'}
                  </button>
                ) : (
                  'Waiting for a reply'
                )}
                <button
                  onClick={() => {
                    if (!ride && c.active) voice.silence();
                    action('end', { kind, id: c.id });
                  }}
                >
                  {c.active ? 'End' : incoming ? 'Decline' : 'Cancel'}
                </button>
              </div>
            );
          }),
      )}
    </>
  );
}
export function Friends() {
  const s = useTown(),
    p = s.me!,
    { roster } = useNet();
  const [q, search] = useState('');
  return (
    <>
      <Links />
      <div className="es-row">
        {['Wave 👋', 'High five 🙌', 'Handshake 🤝', 'Dance', 'Eat 🍎', 'Sleep 💤'].map((g) => (
          <button
            key={g}
            onClick={() => {
              scene.gesture = g.startsWith('Eat') ? 'Eat' : g.startsWith('Sleep') ? 'Sleep' : g;
              scene.until = performance.now() + 3800;
              net.pulse();
              phone('');
            }}
          >
            {g}
          </button>
        ))}
      </div>
      <h3>Meet neighbours</h3>
      <input type="search" value={q} onChange={(e) => search(e.target.value)} placeholder="Search name or resident ID" />
      {s.people.length === 1 && <p>You're the first resident. Invite someone to join.</p>}
      <button onClick={() => share('Meet me in Sparkzz Zity · ' + formatId(p.id), location.origin + '/')}>Share town invitation</button>
      {s.people
        .filter((o) => o.id !== p.id && (o.name + ' ' + formatId(o.id)).toLowerCase().includes(q.toLowerCase()))
        .sort(
          (a, b) => Number(p.requests.includes(b.id)) - Number(p.requests.includes(a.id)) || Number(peers.has(b.id)) - Number(peers.has(a.id)),
        )
        .slice(0, 40)
        .map((o) => {
          const to = o.id,
            live = roster.find((r) => r.id === to),
            home = s.homes.find((h) => h.owner === to);
          return (
            <div className="es-box" key={to}>
              <strong>
                {live ? '🟢 ' : ''}
                {o.name}
              </strong>
              <small>
                {formatId(o.id)} · {o.job} {o.founder ? '· ★ Founder' : ''}
              </small>
              <div className="es-row">
                {p.friends.includes(to) ? (
                  <>
                    <button onClick={() => phone('Messages', undefined, to)}>Write</button>
                    {live && <button onClick={() => action('call', { to })}>Call</button>}
                    {home && <button onClick={() => phone('Map', home.plot)}>Live nearby</button>}
                    {live && !scene.room && <button onClick={() => travel(live.x, live.z + 2)}>Meet</button>}
                  </>
                ) : (
                  <>
                    <button onClick={() => action('friend', { to }, p.requests.includes(to) ? 'Friends added' : 'Request sent')}>
                      {p.requests.includes(to) ? 'Accept friend' : 'Add friend'}
                    </button>
                    {p.requests.includes(to) && <button onClick={() => action('decline', { to })}>Decline</button>}
                  </>
                )}
                {live && !scene.room && world.vehicle?.ridden && dist(live) < 20 && (
                  <button onClick={() => action('ride', { to })}>Offer seat</button>
                )}
                <button onClick={() => phone('Safety', undefined, to)}>Safety</button>
              </div>
            </div>
          );
        })}
    </>
  );
}
export function Messages({ target }: { target?: string }) {
  const s = useTown(),
    p = s.me!;
  const [who, set] = useState(target || p.friends[0] || '');
  const groups = s.groups.filter((g) => g.members.includes(p.id)),
    group = groups.find((g) => g.id === who);
  const messages = s.messages.filter((m) => (group ? m.group === who : !m.group && (m.to === who || m.from === who) && who));
  const [body, write] = useState('');
  return (
    <>
      <h3>Inbox · സന്ദേശങ്ങൾ</h3>
      <select aria-label="Recipient" value={who} onChange={(e) => set(e.target.value)}>
        <option value="">Choose friend or club</option>
        {p.friends.map((k) => (
          <option value={k} key={k}>
            {nameOf(k)}
          </option>
        ))}
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.title}
          </option>
        ))}
      </select>
      {who ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await action('message', { body, ...(group ? { group: who } : { to: who }) })) write('');
          }}
        >
          <textarea maxLength={350} value={body} onChange={(e) => write(e.target.value)} required placeholder="Write a message…" />
          <button className="primary">Send</button>
        </form>
      ) : (
        <button onClick={() => phone('Friends')}>Find friends</button>
      )}
      {messages.map((m) => (
        <div className="es-box" key={m.id}>
          <small>
            {nameOf(m.from)} · {new Date(m.at).toLocaleString()}
          </small>
          {m.body}
        </div>
      ))}
    </>
  );
}
export function Clubs() {
  const s = useTown(),
    p = s.me!;
  const [title, setTitle] = useState('');
  return (
    <>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await action('group', { title })) setTitle('');
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={32} placeholder="Name a club or neighbourhood" />
        <button className="primary">Create private group</button>
      </form>
      {s.groups.map((g) => {
        const group = g.id;
        return (
          <div className="es-box" key={group}>
            <strong>{g.title}</strong>
            {g.members.includes(p.id) ? (
              <>
                <span>{g.members.map(nameOf).join(' · ')}</span>
                <button onClick={() => phone('Messages', undefined, group)}>Group chat</button>
                {g.by === p.id &&
                  p.friends
                    .filter((k) => !g.members.includes(k) && !g.invites.includes(k))
                    .map((to) => (
                      <button key={to} onClick={() => action('inviteGroup', { group, to })}>
                        Invite {nameOf(to)}
                      </button>
                    ))}
                <p>Community fund · ⚡ {g.fund} / 250</p>
                <progress value={g.fund} max={250} />
                <small>Garden 50 · Pitch 120 · Clubhouse 250</small>
                {g.fund < 250 && <button onClick={() => action('fund', { amount: 10, group })}>Contribute 10</button>}
                {g.projects.map((k) => (
                  <button key={k} onClick={() => phone(k === 'Garden' ? 'Homes' : k === 'Pitch' ? 'Play' : 'Messages', undefined, group)}>
                    ✓ {k}
                  </button>
                ))}
                <button onClick={() => action('leaveGroup', { group })}>Leave club</button>
              </>
            ) : (
              <div className="es-row">
                From {nameOf(g.by)}
                <button onClick={() => action('joinGroup', { group })}>Join</button>
                <button onClick={() => action('declineGroup', { group })}>Decline</button>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
export function Safety({ target }: { target?: string }) {
  const s = useTown(),
    p = s.me,
    { roster } = useNet();
  const [to, set] = useState(target || ''),
    [body, write] = useState('');
  return (
    <>
      <div className="es-box">
        Use a nickname and a fictional home. Keep your school, address and contact details private. Voice starts off. End a call at any time from
        Friends.
        <button
          onClick={() => {
            voice.silence();
            alertTown('Microphone off');
          }}
        >
          Turn off microphone
        </button>
        {p && (
          <button aria-pressed={p.space} onClick={() => action('space')}>
            Personal space · {p.space ? 'on' : 'off'}
          </button>
        )}
      </div>
      {p ? (
        <>
          <select value={to} onChange={(e) => set(e.target.value)} aria-label="Resident or visitor">
            <option value="">Choose a player</option>
            {s.people
              .filter((v) => v.id !== p.id)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} · {formatId(v.id)}
                </option>
              ))}
            {roster
              .filter((v) => v.id.startsWith('guest'))
              .map((v) => (
                <option key={v.id} value={v.id}>
                  Visitor · {v.name}
                </option>
              ))}
          </select>
          {to && (
            <div className="es-box">
              <textarea
                value={body}
                maxLength={300}
                onChange={(e) => write(e.target.value)}
                placeholder="Report a problem to the town operator"
              />
              <button
                disabled={!body.trim()}
                onClick={async () => {
                  if (await action('report', { to, body }, 'Report recorded for review')) write('');
                }}
              >
                Report
              </button>
              <div className="es-row">
                <button onClick={() => action('mute', { to })}>{p.mute.includes(to) ? 'Unmute' : 'Mute'}</button>
                <button
                  onClick={async () => {
                    if (await action('block', { to }, 'Player blocked')) set('');
                  }}
                >
                  Block
                </button>
              </div>
            </div>
          )}
          {p.block.map((to) => (
            <button key={to} onClick={() => action('unblock', { to })}>
              Unblock {formatId(to)}
            </button>
          ))}
        </>
      ) : (
        <>
          <p>Register for persistent blocking and reporting. Visitors can hide a player for this session.</p>
          {roster.map((v) => (
            <button key={v.id} onClick={() => net.hide(v.id)}>
              Hide {v.name}
            </button>
          ))}
        </>
      )}
    </>
  );
}
