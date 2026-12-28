import { useEffect, useState } from 'react';
import { net, peers } from '../net/net';
import { isTouch, typing } from '../player/input';
import { scene, town, useTown } from '../town/client';
import { usePassage } from '../town/stationAccess';
import { world } from '../world/state';
import { ui } from '../world/interact';
import { inReach } from '../net/reach';
import './quick.css';

const moves = ['Wave', 'Laugh', 'Cry', 'Dance', 'Punch', 'High five', 'Love'];
const icons = ['👋', '😂', '😢', '🕺', '🥊', '🙌', '💖'];
let nextPunch = 0;
function perform(move: string, requested?: string) {
  const now = performance.now();
  if (
    scene.phone ||
    scene.driver ||
    world.riding ||
    world.seat ||
    world.swimming ||
    world.freeCam ||
    document.querySelector('dialog[open],.chat.open')
  )
    return;
  if (move === 'Punch') {
    if (town().me?.space) return ui.toast('Personal Space is on');
    if (now < nextPunch) return;
    nextPunch = now + 850;
    const target = [...peers.values()]
      .filter(
        (p) =>
          (!requested || p.id === requested) &&
          !p.mode &&
          p.room === scene.room &&
          now - p.heard < 4000 &&
          !town().me?.mute.includes(p.id) &&
          !town().me?.block.includes(p.id) &&
          inReach(world.player, world.heading, p),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - world.player.x, a.z - world.player.z) -
          Math.hypot(b.x - world.player.x, b.z - world.player.z),
      )[0];
    net.strike(target?.id);
    if (target) ui.toast('Punch · ' + target.name);
    if (!target) ui.toast('Practice punch · Face a nearby player to spar');
  }
  scene.gesture = move;
  scene.until = now + (move === 'Punch' ? 650 : move === 'Dance' ? 4200 : 2500);
  net.pulse();
  if(move!=='Punch')net.say(icons[moves.indexOf(move)])
  window.dispatchEvent(new CustomEvent('newbiee-move',{detail:move}));
}
export function QuickActions() {
  useTown();
  const passage = usePassage();
  const [selected, set] = useState('');
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const action = moves[Number(e.code.replace('Digit', '')) - 1];
      if (action && !typing(e) && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) perform(action);
    }
    const tap = (e: Event) => perform('Punch', (e as CustomEvent<string>).detail);
    window.addEventListener('town-spar', tap);
    window.addEventListener('keydown', key);
    const timer = setInterval(() => set(performance.now() < scene.until ? scene.gesture : ''), 100);
    return () => {
      window.removeEventListener('town-spar', tap);
      clearInterval(timer);
      window.removeEventListener('keydown', key);
    };
  }, []);
  if (scene.phone || scene.driver || passage) return null;
  return (
    <div className="quick-moves" role="group" aria-label="Quick actions">
      {moves.map((name, i) => (
        <button
          key={name}
          aria-label={name}
          aria-pressed={name === selected}
          title={name + (isTouch ? '' : ' (' + (i + 1) + ')')}
          onClick={() => perform(name)}
        >
          <span aria-hidden>{icons[i]}</span>
          {name==='High five' && isTouch?'High 5':name}
          {!isTouch && <kbd>{i + 1}</kbd>}
        </button>
      ))}
    </div>
  );
}
