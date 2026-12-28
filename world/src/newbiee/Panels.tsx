import { useEffect, useState } from 'react';
import { action, alertTown, nameOf, townTime, useTown } from '../town/client';
import { bayTravel, me as avatar, net, onlinePlayers, peers } from '../net/net';
import { voice, useVoice, voiceGroup } from '../net/voice';
import { game, go, enterDeck, find } from './game';
import { acts, invite, social, stopPair } from './social';
import { today, stock } from './calendar.mjs';
import { decks } from './life';
import jobs from '../town/errands.json';
import { ox, oz } from './layout';
type Props = { close: () => void };
export function Daily({ close }: Props) {
  const { me } = useTown(),
    ms = townTime(),
    event = today(ms);
  const job = jobs.find((j) => j.id === event.job)!;
  const mins = Math.ceil((event.reset - ms) / 60000);
  const friend = onlinePlayers().filter((p) => me?.friends.includes(p.id));
  const daily = me?.errand?.day === event.day;
  useEffect(() => {
    if (social.partner && !friend.some((p) => p.id === social.partner)) social.partner = '';
  });

  return (
    <div className="daily">
      <b>
        {event.festival || 'Daily adventure'} · {Math.floor(mins / 60)}h {mins % 60}m
      </b>
      <p>
        {job.name} · {job.pay + event.bonus} coins {event.festival ? ' + festival glow & badge' : ''}
      </p>
      {me?.bayDay === event.day ? (
        <span>✓ Claimed today</span>
      ) : daily ? (
        <small>
          {me?.errand?.team
            ? 'Team bonus secured · +40'
            : 'Meet a friend on the same daily step. Both stand on the marker together for +40 each.'}
        </small>
      ) : (
        me &&
        !me.errand && (
          <button
            className="accent"
            disabled={game.ride || game.sitting}
            onClick={async () => {
              if (await action('errand', { command: 'start', daily: true, job: job.id })) {
                const p = job.steps[0];
                go(p.x - ox, p.z - oz);
                close();
              }
            }}
          >
            Start daily
          </button>
        )
      )}
      {daily && !me?.errand?.team && (
        <select
          aria-label="Cooperative partner"
          value={social.partner}
          onChange={(e) => (social.partner = e.target.value)}
        >
          <option value="">Solo</option>
          {friend.map((p) => (
            <option key={p.id} value={p.id}>
              Team up with {p.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
export function Boutique({ close }: Props) {
  const { me } = useTown();
  const own = me?.bayItems || [];
  const [look, set] = useState((me?.look ?? avatar.look) & 8191);
  const options: [string, number, string[]][] = [
    ['Face', 9, ['Round', 'Wide', 'Oval', 'Soft']],
    ['Skin', 3, ['Honey', 'Umber', 'Amber', 'Sienna']],
    ['Hair', 11, ['Crop', 'Long', 'Bun', 'Twins']],
    ['Accessory', 7, ['None', 'Cap', 'Glasses', 'Flower']],
    ['Hair colour', 5, ['Espresso', 'Chestnut', 'Black', 'Blonde']],
    ['Outfit', 0, ['Ocean', 'Mint', 'Iris', 'Gold', 'Cherry', 'Ink', 'Jacket', 'Sunset']],
  ];
  return (
    <>
      <details>
        <summary>Change appearance</summary>
        {options.map(([label, shift, names]) => (
          <label key={label} className="line">
            {label}
            <select
              aria-label={label}
              value={(look >> shift) & (names.length - 1)}
              onChange={(e) => set((look & ~((names.length - 1) << shift)) | (+e.target.value << shift))}
            >
              {names.map((n, i) => (
                <option
                  value={i}
                  disabled={i >= 6 && !own.includes(n) && i !== ((me?.look ?? avatar.look) & 7)}
                  key={n}
                >
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          className="accent"
          onClick={async () => {
            if (me && !(await action('boutique', { look }))) return;
            avatar.look = look;
            net.pulse();
            game.selfie = true;
            close();
          }}
        >
          Wear & see
        </button>
      </details>
      <details>
        <summary>Shop · outfits, vehicles & apartments</summary>
        {Object.entries(stock).map(([item, cost], i) => (
          <button
            key={item}
            disabled={!me || game.ride || game.sitting}
            onClick={async () => {
              if (!own.includes(item)) {
                await action('boutique', { item }, item + ' unlocked');
                return;
              }
              if (i < 2) {
                if (await action('boutique', { look: (look & ~7) | (i + 6) })) game.selfie = true;
              } else if (i < 4) {
                if (game.floor) return alertTown('Return to the street first');
                stopPair();
                bayTravel.vehicle = item;
                net.pulse();
              } else enterDeck(decks[i - 2]);
              close();
            }}
          >
            {item}
            <b>{own.includes(item) ? (i < 2 ? 'Wear' : i < 4 ? 'Drive' : 'Enter') : cost + ' coins'}</b>
          </button>
        ))}
      </details>
      {me?.badgesBay?.map((b) => (
        <small key={b}>🏅 {b.split(' · ')[0]}</small>
      ))}
    </>
  );
}
export function Friends({ close }: Props) {
  const { me, sentRequests, messages, groups } = useTown(),
    online = onlinePlayers();
  const [target, choose] = useState(''),
    [dm, write] = useState(''),
    [title, setTitle] = useState('');
  const { mic } = useVoice();
  const person = online.find((p) => p.id === target),
    id = person?.id || target;
  const peer = peers.get(id);
  const group = groups.find((g) => g.id === target);
  const member = me?.friends.includes(id);
  function talk(groupId: string) {
    if (mic === 'on') voice.silence();
    voiceGroup.id = groupId;
    voice.toggleMute();
  }
  return (
    <>
      <small>
        Nearby voice connects everyone with their mic on within 14 m. Group mode limits your mic to nearby group
        members.
      </small>
      <button onClick={() => (mic === 'on' ? voice.silence() : talk(''))}>
        {mic === 'on' ? 'Mute microphone' : 'Join nearby voice'}
        <b>{mic === 'on' ? groups.find((g) => g.id === voiceGroup.id)?.title || 'Nearby' : 'Off'}</b>
      </button>
      {me?.requests.map((to) => (
        <div className="line" key={to}>
          {nameOf(to)}
          <button onClick={() => action('friend', { to })}>Accept</button>
          <button onClick={() => action('decline', { to })}>Decline</button>
        </div>
      ))}
      {online.map((p) => (
        <button key={p.id} onClick={() => choose(p.id)}>
          {p.name}
          <b>{me?.friends.includes(p.id) ? 'Friend' : 'Interact'} ↗</b>
        </button>
      ))}
      {!online.length && <small>No one else is online yet.</small>}
      {me?.friends
        .filter((f) => !online.some((p) => p.id === f))
        .map((f) => (
          <button key={f} onClick={() => choose(f)}>
            {nameOf(f)} · Offline<b>Message</b>
          </button>
        ))}
      {person && (
        <div className="daily">
          <b>{person.name}</b>
          {me && !member && !id.startsWith('guest') && (
            <button onClick={() => action(sentRequests?.includes(id) ? 'cancelFriend' : 'friend', { to: id })}>
              {sentRequests?.includes(id) ? 'Cancel request' : 'Add friend'}
            </button>
          )}
          <button
            onClick={() => {
              close();
              void find(id);
            }}
          >
            Find now
          </button>
          <button
            disabled={!peer?.joinable}
            onClick={() => {
              stopPair();
              social.follow = id;
              close();
            }}
          >
            Follow on foot
          </button>
          <div className="pairs">
            {acts.map((act) => (
              <button
                key={act}
                onClick={() => {
                  invite(id, act);
                  close();
                }}
              >
                {act}
              </button>
            ))}
          </div>
          {member && (
            <button
              onClick={() => {
                social.partner = id;
                close();
                alertTown('Start the same daily and meet at a marker');
              }}
            >
              Choose for daily
            </button>
          )}
        </div>
      )}
      {online.length > 1 && (
        <button
          onClick={() => {
            for (const p of online) if (peers.has(p.id)) invite(p.id, 'Dance circle');
            close();
          }}
        >
          Invite nearby dancers
        </button>
      )}
      {me && (
        <details open={!!group}>
          <summary>Groups</summary>
          {groups.map((g) =>
            g.members.includes(me.id) ? (
              <button key={g.id} onClick={() => choose(g.id)}>
                {g.title} · {g.members.length}
              </button>
            ) : (
              <button key={g.id} onClick={() => action('joinGroup', { group: g.id })}>
                Join {g.title}
              </button>
            ),
          )}
          <form
            className="line"
            onSubmit={(e) => {
              e.preventDefault();
              void action('group', { title });
              setTitle('');
            }}
          >
            <input
              required
              placeholder="Group name"
              maxLength={32}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button>Create</button>
          </form>
          {group && group.members.includes(me.id) && (
            <>
              <button onClick={() => talk(group.id)}>Join {group.title} voice</button>
              {group.by === me.id &&
                me.friends
                  .filter((id) => !group.members.includes(id) && !group.invites.includes(id))
                  .map((to) => (
                    <button key={to} onClick={() => action('inviteGroup', { group: group.id, to })}>
                      Invite {nameOf(to)}
                    </button>
                  ))}
            </>
          )}
        </details>
      )}
      {me && (member || group?.members.includes(me.id)) && (
        <>
          <b>{group?.title || 'Private · ' + nameOf(id)}</b>
          <div className="history">
            {messages
              .filter((m) => (group ? m.group === id : !m.group && (m.from === id || m.to === id)))
              .slice(-12)
              .map((m) => (
                <p key={m.id}>
                  {nameOf(m.from)} · {m.body}
                </p>
              ))}
          </div>
          <form
            className="line"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await action('message', { body: dm, ...(group ? { group: id } : { to: id }) })) write('');
            }}
          >
            <input
              aria-label="Message"
              maxLength={350}
              required
              placeholder="Write a message"
              value={dm}
              onChange={(e) => write(e.target.value)}
            />
            <button>Send</button>
          </form>
        </>
      )}
      {!me && <small>Sign in for friends, groups and private messages.</small>}
    </>
  );
}
