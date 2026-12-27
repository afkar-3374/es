import { useEffect, useState } from 'react';
import { action, api, townTime, alertTown, formatId, nameOf, phone, scene, useTown } from './client';
import {cancelFind,currentRequests,findPlayer,respond,waitingFor} from './meet';
import { net, onlinePlayers, peers, isOnline, sharing, useNet } from '../net/net';
import { useVoice, voice } from '../net/voice';
import { world } from '../world/state';
import { dist, travel } from './travel';
import { districts,go } from './zityLayout';
import { share } from './Housing';
function VoiceCheck(){
  const {mic,relayed,suspended}=useVoice();
  const [[input,incoming],levels]=useState([0,0]);
  useEffect(()=>{
    if(mic!=='on') return;
    const timer=setInterval(()=>levels([voice.myLevel(),voice.outputLevel()]),150);
    return ()=>clearInterval(timer);
  },[mic]);
  if(mic!=='on') return <small>Voice connects directly or through the town server if needed.</small>;
  return <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8}}>
    <label>Mic <meter max={0.25} value={input}/></label>
    <label>Incoming <meter max={0.25} value={incoming}/></label>
    <button onClick={voice.testSpeaker}>{suspended?'Enable sound':'Test sound'}</button>
    {relayed>0 && <small>Via town relay</small>}
  </div>;
}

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
                    <>
                      <small role="status">{mic.mic === 'blocked' ? 'Allow microphone access in your browser.' :
                        mic.mic !== 'on' ? 'Private call · Both players must turn on their mics.' :
                        voice.connected(person) ? 'Connected · Private audio' : 'Waiting for your friend’s microphone or connection…'}</small>
                      <button className="primary" disabled={!active || mic.mic === 'asking'} onClick={() => voice.toggleMute()}>
                        {mic.mic === 'on' ? 'Mute' : 'Turn on microphone'}
                      </button>
                      <VoiceCheck/>
                    </>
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
export function Friends({ initial }: { initial?: string }) {
  const s = useTown(), p = s.me, { roster } = useNet(), mic = useVoice();
  const [tab, setTab] = useState(initial || (p?.requests.length ? 'Requests' : 'Nearby'));
  const [q, search] = useState('');
  const [limit, setLimit] = useState(30);
  const sent = s.sentRequests || [];
  const online = new Map(roster.filter(r => r.room === scene.room && !p?.block.includes(r.id)).map(r => [r.id, r]));
  const residents = new Map(s.people.map(o => [o.id, o]));
  const distance = (id: string) => {
    const v = online.get(id);
    return v ? Math.hypot(dist(v), v.y - world.player.y) : Infinity;
  };
  const nearby = [...online.keys()].filter(id => distance(id) <= 50).sort((a,b) => distance(a) - distance(b));
  const people=new Map(onlinePlayers().map(v=>[v.id,v.name]));
  const invites=currentRequests();
  const pending=waitingFor();
  useEffect(()=>()=>cancelFind(),[tab]);
  const lists: Record<string,string[]> = { Players: [...people.keys()], Nearby: nearby };
  if (p) {
    lists.Friends = [...p.friends];
    lists.Requests = [...p.requests, ...sent];
    lists.Town = s.people.filter(o => o.id !== p.id).map(o => o.id);
  }
  const section = lists[tab] ? tab : 'Nearby';
  const ids = lists[section].filter(id => {
    const label = residents.get(id)?.name || people.get(id) || '';
    return (label + ' ' + formatId(id)).toLowerCase().includes(q.trim().toLowerCase());
  });
  if (section !== 'Nearby' && section !== 'Requests') ids.sort((a,b) => Number(isOnline(b)) - Number(isOnline(a)));
  const calling = s.calls.some(c => c.until > Date.now());
  const empty: Record<string,string> = {
    Players: 'No other players here yet. Share your town invitation.',
    Nearby: 'Nobody within 50 m yet. Try Zity Central or invite a friend.',
    Friends: 'Add someone from Nearby or search Town by name or resident ID.',
    Requests: 'No pending friend requests.',
    Town: 'No other residents yet.',
  };
  return (
    <>
      <Links />
      {invites.map(({from})=><section className="es-box" key={from}><strong>{people.get(from)} wants to join you</strong>
      <small>Allow sends your current in-game spot once.</small>
      <div className="es-row"><button onClick={()=>respond(from,true)}>Allow once</button><button onClick={()=>respond(from,false)}>Decline</button></div></section>)}
      {section==='Players'&&<small>Find goes to nearby players or friends sharing a location. For others it asks first. Private homes stay separate.</small>}
      <div className="es-social-tabs">
        {Object.entries(lists).map(([name, list]) => (
          <button type="button" aria-pressed={section === name} key={name}
            onClick={() => { setTab(name); search(''); setLimit(30); }}>
            {name}<span>{list.length}</span>
          </button>
        ))}
      </div>
      {section==='Friends'&&<small>Players within 50 m can see your avatar. Share your in-game position with one friend for five minutes so they can meet you. Sharing ends when either of you enters a home or leaves.</small>}
      {section === 'Nearby' && !calling && (
        <div className="es-voice">
          <div><b>Nearby voice · 14 m</b>
            <small>{mic.mic === 'blocked' ? 'Allow microphone access in your browser.' :
              mic.talking ? `Connected to ${mic.talking} nearby` : 'Both players must turn on their mics.'}</small>
          </div>
          <button disabled={!s.id || mic.mic === 'asking'} onClick={() => voice.toggleMute()}>
            {mic.mic === 'on' ? 'Mic off' : mic.mic === 'asking' ? 'Waiting…' : 'Turn on mic'}
          </button>
        </div>
      )}
      {section === 'Nearby' && !calling && <VoiceCheck/>}
      {!p && <p>Visitors can talk nearby. Sign in as a resident to add friends, message and call.</p>}
      {(section === 'Town' || lists[section].length > 5 || q) &&
        <input type="search" value={q} onChange={e => { search(e.target.value); setLimit(30); }} placeholder="Search name or resident ID" />}
      {!ids.length && <p>{q ? 'No matches.' : empty[section]}</p>}
      {ids.slice(0,limit).map(to => {
        const live = online.get(to), person = residents.get(to);
        if (!person && !people.has(to)) return null;
        const home = s.homes.find(h => h.owner === to);
        const friend = p?.friends.includes(to), incoming = p?.requests.includes(to);
        const name = person?.name || people.get(to) || 'Visitor';
        return (
          <div className="es-box" key={to}>
            <div className="es-person">
              <span aria-hidden="true">{name.slice(0,1).toUpperCase()}</span>
              <div><strong>{name}</strong>
                <small>{person ? formatId(to) + ' · ' + person.job : 'Visitor'}{person?.featured ? ' · ★ ' + person.featured : person?.founder ? ' · ★ Founder' : ''}</small>
              </div>
              <b>{live ? Math.round(distance(to)) + ' m' : isOnline(to)?'Online':'Away'}</b>
            </div>
            <div className="es-row">
              {people.has(to)&&!scene.room&&!p?.mute.includes(to)&&<button className="primary" aria-label={'Find '+name} onClick={()=>findPlayer(to)}>{pending===to?'Cancel request':'Find'}</button>}
              {p && person && (friend ? (
                <>
                  <button className="primary" onClick={() => phone('Messages', undefined, to)}>Message</button>
                  {isOnline(to) && <button disabled={calling || p.mute.includes(to)} onClick={() => action('call', { to })}>Call</button>}
                  {isOnline(to) && !scene.room && <button aria-pressed={sharing.has(to)} onClick={async()=>{
                    try {
                      await api('signal',{event:'share',payload:{to,on:!sharing.has(to)}});
                    } catch(e){alertTown((e as Error).message)}
                  }}>{sharing.has(to)?'Stop sharing':'Share location · 5 min'}</button>}
                  {live?.shared && !scene.room && <button onClick={() => {
                    const peer=peers.get(to);
                    if(peer?.shared)void travel(peer.x,peer.z+2);
                  }}>Meet {name}</button>}
                  {home && <button onClick={() => phone('Map', home.plot)}>Live nearby</button>}
                </>
              ) : incoming ? (
                <>
                  <button className="primary" onClick={() => action('friend', { to }, 'You’re now friends')}>Accept friend</button>
                  <button onClick={() => action('decline', { to })}>Decline</button>
                </>
              ) : sent.includes(to) ? (
                <><small>Request sent</small><button onClick={() => action('cancelFriend', { to })}>Cancel request</button></>
              ) : <button className="primary" onClick={() => action('friend', { to }, 'Request sent')}>Add friend</button>)}
              {p && person && live && !scene.room && world.vehicle?.ridden && dist(live) < 20 &&
                <button onClick={() => action('ride', { to })}>Offer seat</button>}
              <button onClick={() => phone('Safety', undefined, to)}>Safety</button>
            </div>
          </div>
        );
      })}
      {ids.length > limit && <button onClick={() => setLimit(limit + 30)}>Show more</button>}
      <button onClick={() => share('Meet me in Sparkzz Zity' + (p ? ' · ' + formatId(p.id) : ''), location.origin + '/')}>Share town invitation</button>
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
      <select aria-label="Recipient" value={who} onChange={(e) => { set(e.target.value); write(''); }}>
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
      {who && !group && p.friends.includes(who) && isOnline(who) && !p.mute.includes(who) && !s.calls.some(c => c.until > Date.now()) &&
        <button onClick={() => action('call', { to: who })}>Call {nameOf(who)}</button>}
      {group || p.friends.includes(who) ? (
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
function ClubTrip({group,host,trip}:{group:string;host:boolean;trip?:{site:string;until:number;ready?:string[];route?:string[]}}){
 const {id}=useTown();
 const [extra,stops]=useState(['','']);
 const ready=trip?.ready?.includes(id);
 const route=trip?.route||[];
 const [destination,set]=useState('central');
 const active=trip&&trip.until>townTime()?districts.find(d=>d.id===trip.site):undefined;
 if(active)return <>
   <b>Club meetup · {active.name}</b>
   <small>Travel is optional. Invitation ends in {Math.ceil((trip!.until-townTime())/60000)} min.</small>
   <button className="primary" onClick={()=>go(active.id)}>Travel to {active.name}</button>
   <small>{route.map(k=>districts.find(d=>d.id===k)?.name).join(' → ')} · {trip!.ready?.length||0} ready</small>
   <button aria-pressed={!!ready} onClick={()=>action('partyReady',{group,until:trip!.until,ready:!ready})}>{ready?'Ready ✓ · Undo':'I’m ready'}</button>
   {host&&route.length>1&&<button onClick={()=>action('nextStop',{group,until:trip!.until})}>Next stop · {districts.find(d=>d.id===route[1])?.name}</button>}
   {host&&<button onClick={()=>action('clubTrip',{group,site:null})}>End meetup</button>}
 </>;
 if(!host)return null;
 return <>
   <label>Club destination<select value={destination} onChange={e=>{set(e.target.value);stops(["",""])}}>
   {districts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
   {extra.map((v,i)=>(!i||extra[0])&&<label key={i}>Stop {i+2}<select value={v} onChange={e=>stops(i?[extra[0],e.target.value]:[e.target.value,''])}>
     <option value="">Optional</option>{districts.filter(d=>d.id!==destination&&(!i||d.id!==extra[0])).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
   </select></label>)}
   <button onClick={()=>action('clubTrip',{group,site:destination,route:[destination,...extra.filter(Boolean)]})}>Invite club to meet · 10 min</button>
 </>;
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
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={32}
          placeholder="Name a club or neighbourhood"
        />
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
                <ClubTrip group={group} host={g.by === p.id} trip={g.trip} />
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
                {g.fund < 250 && (
                  <button onClick={() => action('fund', { amount: Math.min(10, 250 - g.fund), group })}>
                    Contribute {Math.min(10, 250 - g.fund)}
                  </button>
                )}
                {g.projects.map((k) => (
                  <button
                    key={k}
                    onClick={() => phone(k === 'Garden' ? 'Homes' : k === 'Pitch' ? 'Play' : 'Messages', undefined, group)}
                  >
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
const safetyId = (id: string) => (id.startsWith('guest') ? 'Visitor ' + id.slice(5) : formatId(id));
function DecisionForm({ caseId, lift = false, visitor = false }: { caseId: string; lift?: boolean; visitor?: boolean }) {
  const [note, write] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function decide(decision: string) {
    if (decision === 'suspend' && !confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    await action('review', { caseId, decision, note }, 'Decision recorded');
    setBusy(false);
  }
  const disabled = busy || note.trim().length < 3;
  return (
    <>
      <textarea
        aria-label="Private review note"
        placeholder="Private review note"
        maxLength={250}
        value={note}
        onChange={(e) => {
          write(e.target.value);
          setConfirm(false);
        }}
      />
      <div className="es-row">
        {lift ? (
          <button disabled={disabled} onClick={() => decide('lift')}>
            Lift restriction
          </button>
        ) : (
          <>
            <button disabled={disabled} onClick={() => decide('dismiss')}>
              Dismiss
            </button>
            <button disabled={disabled} onClick={() => decide('suspend')}>
              {confirm ? 'Confirm restriction' : visitor ? 'End visitor session' : 'Suspend for 24 hours'}
            </button>
          </>
        )}
      </div>
      {confirm && <button onClick={() => setConfirm(false)}>Cancel</button>}
    </>
  );
}

function ReviewDesk() {
  const { moderation: m, liveStats } = useTown();
  if (!m) return null;
  return (
    <details className="es-box" style={{ overflowWrap: 'anywhere' }}>
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Review desk · {m.count} open</summary>
      {m.economy&&<div className="es-card"><small>TOWN ECONOMY</small><h2>{m.economy.coins.toLocaleString()} Spark Coins</h2>
       {m.economy.residents} residents · {m.economy.homes} homes · {m.economy.listings} listings · {m.economy.jobs} open jobs</div>}
      {!m.count && <p>All reports reviewed.</p>}
      {liveStats && (
        <small>
          {liveStats.online} of {liveStats.capacity} live spaces in use at last update
        </small>
      )}
      {m.pending.map((r) => (
        <section key={r.id} className="es-card">
          <strong style={{ display: 'block', marginBottom: 6 }}>Reported · {safetyId(r.to)}</strong>
          <small>
            From {formatId(r.by)} · {new Date(r.at).toLocaleString()}
          </small>
          <p>{r.reason}</p>
          <DecisionForm caseId={r.id} visitor={r.to.startsWith('guest')} />
        </section>
      ))}
      {m.active.map((r) => (
        <section key={r.caseId} className="es-card">
          <strong>{safetyId(r.target)} · restricted</strong>
          <p>
            Until {new Date(r.until).toLocaleString()} · {r.note}
          </p>
          <DecisionForm caseId={r.caseId} lift />
        </section>
      ))}
      <details>
        <summary>Recent decisions</summary>
        {m.history.map((r) => (
          <p key={r.caseId + r.decision}>
            {formatId(r.actor)} · {r.decision} · {safetyId(r.target)}
            <br />
            {new Date(r.at).toLocaleString()} · {r.note}
          </p>
        ))}
      </details>
    </details>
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
      <ReviewDesk/>
      {!!s.myReports?.length && <details className="es-box"><summary>My reports · {s.myReports.length}</summary>
        {s.myReports.map(r=><p key={r.id}>{safetyId(r.to)} · {r.closed?'Reviewed':'In review'} · {new Date(r.at).toLocaleDateString()}</p>)}
      </details>}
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
              Unblock {safetyId(to)}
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
