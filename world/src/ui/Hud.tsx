import { MapPin, Users, Coins, Zap, Smartphone, Mic } from 'lucide-react';
import { districts } from '../town/zityLayout';
import { inBay } from '../town/bayLayout';
import { useEffect, useState } from 'react';
import type { Conditions } from '../env/kasaragod';
import { onlineCount, useNet } from '../net/net';
import { ui } from '../world/interact';
import { ride } from '../world/ride';
import { SPECS } from '../world/vehicleModels';
import { KINDS } from '../net/net';
import { typing } from '../player/input';
import { useVoice, voice } from '../net/voice';
import { phone, scene, town, useTown } from '../town/client';
import { world } from '../world/state';

import { game } from '../game/store';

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
 return <button className="pill link balance" onClick={()=>phone(me?'Bank':'Explore')}>{me?<><Coins size={16}/>{me.coins.toLocaleString('en-IN')}</>:<><Zap size={16}/>Visitor</>}</button>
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

/** Town status, social alerts and phone launcher. */
export function Hud({ c }: { c: Conditions }) {
  const w = c.weather;
  const { status } = useNet();
  const v = useVoice();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || ui.get().card || ui.get().book || game.modalOpen()) return;
      if(e.code==='KeyB' && !scene.phone)phone('Market');
      if (e.code === 'KeyV' && !ui.get().riding && !ui.get().seated && !scene.driver) chooseVehicle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const here = onlineCount();
  const requests = useTown().me?.requests.length || 0;
  const place = usePlace();

  return (
    <div className="hud">
      <div className="hud-left">
        <div
          className="pill location"
          title={w.live ? 'Island weather' : 'Live weather unavailable: typical weather for the season'}
        >
          <span><MapPin size={16}/>{place}</span>
          <b>{c.clock}</b>
          <span>
            {w.emoji} {w.temperature}° · {w.label}
          </span>
        </div>
        <div className="hud-line"><div className="hud-stats">
          <Wallet />
        </div>
        <button type="button" className={`pill link people ${status}`} onClick={() => phone('Friends', undefined, requests ? 'Requests' : 'Nearby')}
          title="Nearby players and friend requests">
          <Users size={16}/>{requests ? ` ${requests} request${requests === 1 ? '' : 's'}` :
            status === 'online' ? `${here} here · Nearby` : status === 'offline' ? 'Offline' : 'Joining town…'}
        </button></div>
      </div>
      <div className="hud-right">
        {v.mic === 'on' && (
          <button type="button" className="pill link mic on" aria-pressed="true" aria-label="Mute microphone" onClick={() => voice.silence()}>
            <Mic size={18} /><span>Mute</span>
          </button>
        )}
        <button type="button" className="pill link es-launch" onClick={() => phone()} title="Open phone (P)" aria-label="Open phone">
          <Smartphone size={19} strokeWidth={2.5} /><span>Phone</span>
        </button>
      </div>
    </div>
  );
}
