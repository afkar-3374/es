import {Health} from './Health'
import {road} from '../world/roadClub'
import {receiveMeet,currentRequests} from '../town/meet';
import { MapPin, Users, Coins, Zap, Smartphone, Mic } from 'lucide-react';
import { destinations as districts } from '../town/zityLayout';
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
    actions: [{label:'Road Club · EV, school & parking',run:()=>road.open()},...KINDS.map((k) => ({ label: `${SPECS[k].emoji} ${SPECS[k].name}${resident && !resident.garage[k] ? " · Garage" : ""}`, run: () => ride.call(k) }))],
  });
}

/** Town status, social alerts and phone launcher. */
export function Hud({ c }: { c: Conditions }) {
  const w = c.weather;
  const { status } = useNet();
  const v = useVoice();
  const [meet,showMeet]=useState(0);
  useEffect(()=>{
    function handle(e:Event){
      const {from,data}=(e as CustomEvent).detail;
      receiveMeet(from,data);showMeet(currentRequests().length);
    }
    const t=setInterval(()=>showMeet(currentRequests().length),1000);
    window.addEventListener('town-meet',handle);
    return ()=>{clearInterval(t);window.removeEventListener('town-meet',handle)};
  },[]);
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
        <div className="hud-line"><Health temperature={w.temperature}/><div className="hud-stats">
          <Wallet />
        </div>
        <button type="button" className={`pill link people ${status}`} onClick={() => phone('Friends', undefined, meet?'Players':requests ? 'Requests' : 'Players')}
          aria-label="Players online" title="Players online and nearby">
          <Users size={16}/>{meet?meet+' meet':requests ? ` ${requests} request${requests === 1 ? '' : 's'}` :
            status === 'online' ? `${here} online · Find` : status === 'offline' ? 'Offline' : 'Joining town…'}
        </button></div>
      </div>
      <div className="hud-right">
        <button type="button" className={'pill link mic '+v.mic} aria-pressed={v.mic==='on'}
          disabled={v.mic==='asking'||!town().id} aria-label={v.mic==='on'?'Mute microphone':'Enable microphone'}
          onClick={()=>{if(v.mic==='on')voice.silence();else if(v.mic==='blocked')phone('Friends',undefined,'Nearby');else voice.toggleMute()}}>
          <Mic size={18}/><span>{v.mic==='on'?'Mute':v.mic==='asking'?'…':v.mic==='blocked'?'Help':'Mic'}</span>
        </button>
        <button type="button" className="pill link es-launch" onClick={() => phone()} title="Open phone (P)" aria-label="Open phone">
          <Smartphone size={19} strokeWidth={2.5} /><span>Phone</span>
        </button>
      </div>
    </div>
  );
}
