import { districts, go } from '../town/zityLayout';
import { changeView } from '../town/Figure';
import { inBay } from '../town/bayLayout';
import { useEffect, useState } from 'react';
import type { Conditions } from '../env/kasaragod';
import { music } from '../audio/music';
import { useNet } from '../net/net';
import { ui, useUi } from '../world/interact';
import { ride } from '../world/ride';
import { SPECS } from '../world/vehicleModels';
import { KINDS } from '../net/net';
import { isTouch, typing } from '../player/input';
import { goFullscreen } from './Landscape';
import { quality, useQuality } from '../world/quality';
import { useVoice, voice } from '../net/voice';
import { phone, scene, town } from '../town/client';
import { useCab } from '../world/cab';
import { useTown } from '../town/client';
import { world } from '../world/state';



import { game } from '../game/store';
import { sfx } from '../game/sfx';

function usePlace(){
 const [place,set]=useState('Zity Central')
 useEffect(()=>{
 const tick=()=>{
 const p=world.player
 if(scene.room)return set('Home')
 if(inBay(p.z,p.x))return set('Wonder Bay')
 const distance=(d:typeof districts[number])=>Math.hypot(p.x-d.x,p.z-d.z)
 set(districts.reduce((a,b)=>distance(a)<distance(b)?a:b).name)
 }
 tick();const t=setInterval(tick,800);return ()=>clearInterval(t)
 },[])
 return place
}
function Wallet(){
 const me=useTown().me
 return <button className="pill link" onClick={()=>phone(me?'Bank':'Explore')}>{me?'🪙 '+me.coins.toLocaleString('en-IN'):'⚡ Visitor'}</button>
}
/** Pick a vehicle; it turns up right in front of you. */
export function chooseVehicle() {
  if (ui.get().riding) return ui.toast('Get off first, then call another vehicle.');
  if (document.pointerLockElement) document.exitPointerLock();
  const resident = town().me;
  ui.showCard({
    emoji: '🔑',
    title: 'Your vehicle',
    text: resident ? 'Choose an owned vehicle to bring it here. Other vehicles open in Garage.' : 'Pick a vehicle, then use Board when it arrives beside you.',
    actions: KINDS.map((k) => ({ label: `${SPECS[k].emoji} ${SPECS[k].name}${resident && !resident.garage[k] ? " · Garage" : ""}`, run: () => ride.call(k) })),
  });
}

/** Kasaragod's live time and weather, who's in town, your vehicle, and the classic site. */
export function Hud({ c }: { c: Conditions }) {
  const w = c.weather;
  const [on, setOn] = useState(music.playing);
  const { roster, status } = useNet();
  const { riding, card, book } = useUi();
  const gfx = useQuality();
  const v = useVoice();
  const inCab = useCab().status !== 'idle';
  const [menu, setMenu] = useState(false);
  const [sound, setSoundState] = useState(sfx.enabled);
  const setSound = (on: boolean) => {
    sfx.setEnabled(on);
    setSoundState(on);
  };
  // the menu closes when you go back to the town
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.('.hud-menu, .menu-btn')) setMenu(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [menu]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || ui.get().card || ui.get().book || game.modalOpen()) return;
      if(e.code==='KeyB' && !scene.phone)phone('Market');
      if (e.code === 'KeyV' && !ui.get().riding && !ui.get().seated && !scene.driver) chooseVehicle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const here = roster.length + 1;
  const requests = useTown().me?.requests.length || 0;
  const place = usePlace();

  return (
    <div className="hud">
      <div className="hud-left">
        <div
          className="pill"
          title={w.live ? 'Island weather' : 'Live weather unavailable: typical weather for the season'}
        >
          <span>📍 {place}</span>
          <b>{c.clock}</b>
          <span>
            {w.emoji} {w.temperature}° · {w.label}
          </span>
        </div>
        <div className="hud-stats">
          <Wallet />
        </div>
        <button type="button" className={`pill link people ${status}`} onClick={() => phone('Friends', undefined, requests ? 'Requests' : 'Nearby')}
          title="Nearby players and friend requests">
          {requests ? `🤝 ${requests} request${requests === 1 ? '' : 's'}` :
            status === 'online' ? `👥 ${here} here · Nearby` : status === 'offline' ? 'Offline' : 'Joining town…'}
        </button>
      </div>
      <div className="hud-right">
        <button type="button" className="pill link explore-town" onClick={() => phone('Explore')} title="Explore Sparkzz Zity">
          ⚡ Zity
        </button>
        <button type="button" className="pill link fair-play" onClick={() => phone('Play')} title="Games and rides">
          ★ Play
        </button>
        <button type="button" className="pill link es-launch" onClick={() => phone()} title="Town phone (P)">
          📱<span className="lbl"> Phone</span>
        </button>
        <button
          type="button"
          className={`pill link mic ${v.mic}`}
          aria-pressed={v.mic === 'on'}
          title={
            v.mic === 'blocked'
              ? 'Your browser blocked the microphone: allow it in the address bar, then tap here'
              : `Opt in to nearby voice (14 m) or a connected friend call${v.talking ? ` · in voice with ${v.talking}` : ''}`
          }
          onClick={() => (town().id ? voice.toggleMute() : ui.toast('Voice requires the town server'))}
        >
          {v.mic === 'on' ? '🎙️' : v.mic === 'muted' ? '🔇' : '🎙️'}
          <span className="lbl">
            {v.mic === 'on' ? ' Mute' : v.mic === 'muted' ? ' Unmute' : v.mic === 'asking' ? ' …' : ' Turn on mic'}
          </span>
        </button>
        <button
          type="button"
          className={`pill link menu-btn${menu ? ' on' : ''}`}
          aria-expanded={menu}
          aria-label="Menu"
          title="Menu"
          onClick={() => setMenu(!menu)}
        >
          ☰
        </button>
        {menu && (
          <div className="hud-menu" role="menu">
            <p className="hud-menu-title">Quick actions</p>{' '}
            {!card && !book && (
              <button
                type="button"
                className="hud-menu-item"
                onClick={() => {
                  setMenu(false);
                  phone('Market');
                }}
                title="Stock and shops"
              >
                🛍️<span> Market</span>
              </button>
            )}
            {!riding && !card && !book && !inCab && (
              <>
                <button
                  type="button"
                  className="hud-menu-item"
                  onClick={() => {
                    setMenu(false);
                    phone('Explore');
                  }}
                  title="Ride with SparkGo"
                >
                  🚕<span> Cab</span>
                </button>
                <button
                  type="button"
                  className="hud-menu-item"
                  onClick={() => {
                    setMenu(false);
                    chooseVehicle();
                  }}
                  title="Call your own vehicle (V)"
                >
                  🏍️<span> My vehicle</span>
                </button>
              </>
            )}
            <button
              type="button"
              className="hud-menu-item"
              onClick={() => {
                setMenu(false);
                phone('Feed');
              }}
            >
              Zity Feed
            </button>
            <p className="hud-menu-title">Settings</p>
            <button className="hud-menu-item" type="button" onClick={changeView}>
              Switch camera · G
            </button>
            <div className="hud-menu-row">
              <span>⚙️ Graphics</span>
              <div className="seg" role="radiogroup" aria-label="Graphics">
                {(['fast', 'auto', 'pretty'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={gfx.mode === m}
                    className={gfx.mode === m ? 'on' : ''}
                    onClick={() => quality.setMode(m)}
                  >
                    {m === 'fast' ? 'Fast' : m === 'auto' ? 'Auto' : 'Pretty'}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="hud-menu-item"
              aria-pressed={on}
              onClick={() => {
                if (music.playing) music.stop();
                else music.start();
                setOn(music.playing);
              }}
            >
              <span>🎵 Music</span>
              <b>{on ? 'On' : 'Off'}</b>
            </button>
            <button
              type="button"
              className="hud-menu-item"
              onClick={() => {
                phone('Feed');
                setMenu(false);
              }}
            >
              <span>📰 Town board</span>
              <b>Open</b>
            </button>
            <button type="button" className="hud-menu-item" aria-pressed={sound} onClick={() => setSound(!sound)}>
              <span>🔔 Game sounds</span>
              <b>{sound ? 'On' : 'Off'}</b>
            </button>
            <button
              type="button"
              className="hud-menu-item"
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : goFullscreen())}
            >
              <span>⛶ Full screen</span>
              <b>{document.fullscreenElement ? 'On' : 'Off'}</b>
            </button>
            <p className="hud-menu-title">Go to</p>
            <div className="hud-menu-row">
              <span>📍 Place</span>
              <select
                className="jump"
                value=""
                aria-label="Go to a place"
                onChange={(e) => {
                  if (e.target.value) go(e.target.value);
                  setMenu(false);
                }}
              >
                <option value="">Choose…</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.icon} {d.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="hud-menu-title">How to play</p>
            <ul className="hud-menu-keys">
              {isTouch ? (
                <>
                  <li>🕹️ Left thumb walks · drag the right side to look</li>
                  <li>⬆ Jump · 🏊 Swim near the shoreline</li>
                  <li>👆 Tap people and things to use them</li>
                  <li>🛍️ Tap Zity for shops, homes and transport.</li>
                  <li>🚗 Riding: hold Go and tap ← or → to steer. Press Brake again at rest to reverse.</li>
                </>
              ) : (
                <>
                  <li>⌨️ W A S D walk · mouse looks · Shift runs</li>
                  <li>Space jumps · F starts/stops swimming near shore</li>
                  <li>🖱️ Click things to use them · Esc frees the mouse</li>
                  <li>🚗 Riding: WASD or arrows · Press brake again at rest to reverse · V view · H horn</li>
                  <li>🚕 C cab · V vehicle · M map · Enter chat</li>
                  <li>🛍️ B opens your shop and stock.</li>
                </>
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
