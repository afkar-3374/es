import {QuickActions} from './QuickActions';
import {Rangers} from "./Rangers"
import {RoadControls} from "./RoadControls"
import {CoachControls} from '../town/Dispatch';
import {RailPrompt} from '../town/RailPrompt';
import {site,trackById} from '../town/rail.mjs';
import {cabControl,railRide} from '../town/metroRide';
import './controls.css';
import { Camera, Video, LogOut, Megaphone, Music2, ArrowUpRight } from 'lucide-react';
import { souvenir } from '../town/Attractions';
import { districts, highwayGuide } from '../town/island';
import { world } from '../world/state';
import { scene } from '../town/client';
import { useEffect, useState } from 'react';
import { ui, useUi } from '../world/interact';
import { isTouch, typing } from '../player/input';
import { music } from '../audio/music';
import { standUp } from '../world/seats';
import { game, useGameValue } from '../game/store';
import { ride } from '../world/ride';

/** Crosshair, hints, the info card, what you're holding, sitting and riding controls. */
function Navigation() {
  const [target,select]=useState('');
  const destination=districts.find(d=>d.id===target);
  const [guide,update]=useState('');
  useEffect(()=>{
    if(!destination)return;
    function refresh(){
      if(!destination || document.hidden || scene.phone)return;
      const dx=destination.x-world.player.x,dz=destination.z-world.player.z;
      const distance=Math.round(Math.hypot(dx,dz));
      const aim=highwayGuide(world.player,destination);
      world.navigation=distance<12?null:{id:destination.id,x:aim.x,z:aim.z};
      const direction=Math.round((world.heading-Math.atan2(world.player.x-aim.x,world.player.z-aim.z))*4/Math.PI);
      update(distance<12?'Arrived':'↑↗→↘↓↙←↖'[(direction+8)%8]+' '+(distance>=1000?(distance/1000).toFixed(1)+' km':distance+' m'));
    }
    refresh();
    const timer=setInterval(refresh,250);
    return ()=>{clearInterval(timer);world.navigation=null};
  },[destination]);
  return <label className="drive-nav"><select aria-label="GPS destination" value={target} onChange={e=>select(e.target.value)}>
    <option value="">GPS</option>{districts.map(d=><option value={d.id} key={d.id}>{d.name}</option>)}
  </select>{destination && <output>{guide}</output>}</label>;
}
function NextStop(){
 const pass=railRide.pass,leg=pass?.legs[0];
 if(!leg||!pass)return null;
 const t=trackById(leg.id);
 return <aside className="metro-next" style={{borderLeftColor:t.color}}>
  <div><small>{t.name} line · Next station</small><b id="metro-eta"/></div>
  <strong>{site(leg.to).name}</strong>
  {pass.legs.length>1&&!railRide.exitAt&&<small>Change here for {site(pass.legs.at(-1)!.to).name}</small>}
  <div className="metro-meter"><i id="metro-progress" style={{background:t.color}}/></div>
 </aside>
}
export function Overlay() {
  const { boarding: vehicle, wheel, hover, card, book, seated, drink, carrying, toast, riding } = useUi();
  const boarding = vehicle ?? wheel;
  const [, redraw] = useState(0);
  const shopOpen = useGameValue((s) => s.shop !== null || s.bag || s.board);
  const busy = !!card || !!book || shopOpen;

  // Close the card with Esc / Enter; free the mouse while it's open
  useEffect(() => {
    if (!card) return;
    if (document.pointerLockElement) document.exitPointerLock();
    const onKey = (e: KeyboardEvent) => {
      if (['Escape', 'Enter'].includes(e.code)) ui.showCard(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card]);

  // Keys: Q sip · R read the book you carry · E get off / stand up · H horn
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ui.get().card || ui.get().book || game.modalOpen() || typing(e)) return;
      if (e.code === 'KeyQ') ui.sip();
      if (e.code === 'KeyR' && ui.get().carrying) ui.readCarried();
      if (e.code === 'KeyE' && !e.repeat && !scene.phone) {
        const metro = document.querySelector<HTMLButtonElement>('button.rail-board');
        if (ui.get().riding) ride.dismount();
        else if (ui.get().seated) standUp();
        else if (metro) metro.click();
        else (ui.get().boarding ?? ui.get().wheel)?.onUse();
      }
      if (e.code === 'KeyH' && ui.get().riding) ride.honk();
      if (e.code === 'KeyV' && !scene.phone && !e.repeat && (ui.get().riding || world.seat?.wheel || world.seat?.attraction || world.seat?.transit)) {
        ride.toggleView(!!world.seat?.wheel);
        redraw(n => n + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const k = (key: string) => (isTouch ? '' : ` (${key})`);

  return (
    <>
      {!busy&&!seated&&!riding&&<QuickActions/>}
      <Rangers visible={!busy&&!riding&&!seated}/>
      <RoadControls driving={!busy&&!!riding&&["car","auto","bike","jeep","truck","police","ambulance","fire","bus"].includes(riding.id)}/>
      {!busy&&!seated&&!riding&&<RailPrompt/>}
      {!isTouch && !busy && !seated && !riding && <div className={`crosshair${hover ? ' on' : ''}`} />}
      {boarding && !busy && !riding && !seated && (
        <button type="button" className="board-vehicle" onClick={boarding.onUse}>
          <ArrowUpRight size={19}/>{boarding.label}{k('E')}
        </button>
      )}
      {hover && hover !== boarding?.label && !busy && <p className="hover-hint">{isTouch ? 'Tap' : 'Click'} · {hover}</p>}

      {/* what's in your hands */}
      {!busy && (drink || carrying) && (
        <div className="hands">
          {drink && (
            <button type="button" onClick={() => ui.sip()}>
              {drink.emoji} Sip{k('Q')} <small>{'●'.repeat(drink.sipsLeft)}{'○'.repeat(Math.max(4 - drink.sipsLeft, 0))}</small>
            </button>
          )}
          {carrying && (
            <>
              <button type="button" onClick={() => ui.readCarried()}>
                📖 Read “{carrying.title}”{k('R')}
              </button>
              <button type="button" className="ghost" onClick={() => ui.returnBook()}>
                Return book
              </button>
            </>
          )}
        </div>
      )}

      {seated&&!busy&&world.seat?.service==='Zity Metro'&&<NextStop/>}
      {seated && !busy && !riding && (
        <div className="seated trip-controls">
          {world.seat?.attraction&&<>
            <span className="trip-title">{world.seat.attraction.service} · Seat {world.seat.attraction.seat} <output id="ride-time"/></span>
            <button onClick={()=>{ride.toggleView();redraw(n=>n+1)}}><Video size={17}/>View · {ride.view}{k('V')}</button>
            <button onClick={souvenir}><Camera size={17}/>Photo</button>
          </>}
          {world.seat?.service==='Regional'?<><span id="regional-status">Boarding</span><CoachControls/></>:world.seat?.service==='Zity Metro'?<>
          <CoachControls/>
          <span id="metro-status" aria-live="off">Metro</span>
          {railRide.pass?.seat===5&&<button id="metro-cab" onClick={cabControl}>Cab</button>}
          </>:world.seat?.transit&&<span>{world.seat.service} <output id="departure"/></span>}
          {world.seat?.transit&&<button onClick={()=>{ride.toggleView();redraw(n=>n+1)}}><Video size={17}/>{world.seat.service==='Zity Metro'?(ride.view==='seat'?'Window':ride.view==='high'?'Outside':'Inside'):'View · '+ride.view}{k('V')}</button>}
          {world.seat?.wheel && <button type="button" onClick={() => {ride.toggleView(true); redraw(n => n+1)}}>
            <Video size={17}/>View · {ride.wheelView}{k('V')}
          </button>}
          {!world.seat?.attraction && !world.seat?.wheel && !world.seat?.transit && <span>You’re sitting down. {isTouch ? 'Drag to look around.' : 'Look around with the mouse.'}</span>}
          {world.seat?.service!=='Zity Metro'&&<button
            type="button"
            onClick={() => {
              if (music.playing) music.stop();
              else music.start();
              redraw((n) => n + 1);
            }}
          >
            <Music2 size={16}/>{music.playing ? 'Music off' : 'Music'}
          </button>}
          <button className="trip-exit" type="button" onClick={() => standUp()}><LogOut size={16}/>
            {world.seat?.requestExit?<span id="metro-exit">Get off</span>:world.seat?.transit ? 'Skip to stop' : world.seat?.wheel || world.seat?.attraction ? 'Get off' : 'Stand up'}{k('E')}
          </button>
        </div>
      )}

      {riding && !busy && riding.name!=='Horse' && ['car','bike','auto','bus','cycle'].includes(riding.id) && ride.view==='seat' && <>
        <canvas width="288" height="80" id="rear-view" aria-label="Live rear view" />
        {['car','bus'].includes(riding.id) && <div className="cockpit" aria-hidden="true">
          <i/><i/>
        </div>}
      </>}
      {riding && !busy && (
        <div className="seated riding trip-controls">
          <div className="trip-info"><Navigation/>
          <span>
            {ride.view==='seat' && ['car','bus'].includes(riding.id) && <svg id="cockpit-wheel" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"/><path d="M2 10L12 13L22 10M12 13V22"/><path d="M12 1v5" stroke="#ffca45"/>
            </svg>}
            <span className="vehicle-name">{riding.name} · </span><b id="speedo">0 km/h</b></span></div>{!isTouch && <small className="drive-help">{(riding.name==='Horse'?'↑ Trot · ← → Turn · ↓ Slow':riding.id === 'heli' ? 'W fly · A/D turn · S land' : '↑ Go · ← → Steer · ↓ Brake')}</small>}
          {riding.name!=='Horse'&&<button type="button" onClick={() => ride.honk()}>
            <Megaphone size={17}/>Horn{k('H')}
          </button>}
          <button type="button" onClick={() => {ride.toggleView(); redraw(n=>n+1)}}>
            <Video size={17}/>View{!isTouch && ' · ' + ride.view}{k('V')}
          </button>
          <button className="trip-exit" type="button" onClick={() => ride.dismount()}><LogOut size={16}/>
            {riding.name==='Horse'?'Dismount':'Get off'}{k('E')}
          </button>
        </div>
      )}

      {toast && !busy && <p className="toast">{toast}</p>}

      {card && (
        <div className="card-wrap" onClick={() => ui.showCard(null)}>
          <div className="info-card" role="dialog" aria-label={card.title} onClick={(e) => e.stopPropagation()}>
            {card.emoji && <div className="info-emoji">{card.emoji}</div>}
            <h2>{card.title}</h2>
            <p>{card.text}</p>
            {card.actions ? (
              <div className="card-actions">
                {card.actions.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => {
                      ui.showCard(null);
                      a.run();
                    }}
                  >
                    {a.label}
                  </button>
                ))}
                <button type="button" className="ghost" onClick={() => ui.showCard(null)}>
                  Maybe later
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => ui.showCard(null)}>
                Okay
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
