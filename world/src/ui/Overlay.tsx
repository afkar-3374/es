import { souvenir } from '../town/Attractions';
import { districts } from '../town/island';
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
      if(!destination)return;
      const dx=destination.x-world.player.x,dz=destination.z-world.player.z;
      const distance=Math.round(Math.hypot(dx,dz));
      const direction=Math.round((world.heading-Math.atan2(-dx,-dz))*4/Math.PI);
      update(distance<12?'Arrived':'↑↗→↘↓↙←↖'[(direction+8)%8]+' '+distance+' m');
    }
    refresh();
    const timer=setInterval(refresh,250);
    return ()=>clearInterval(timer);
  },[destination]);
  return <label className="drive-nav"><select aria-label="GPS destination" value={target} onChange={e=>select(e.target.value)}>
    <option value="">GPS</option>{districts.map(d=><option value={d.id} key={d.id}>{d.name}</option>)}
  </select>{destination && <output>{guide}</output>}</label>;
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
        if (ui.get().riding) ride.dismount();
        else if (ui.get().seated) standUp();
        else (ui.get().boarding ?? ui.get().wheel)?.onUse();
      }
      if (e.code === 'KeyH' && ui.get().riding) ride.honk();
      if (e.code === 'KeyV' && !scene.phone && !e.repeat && (ui.get().riding || world.seat?.wheel || world.seat?.transit)) {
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
      {!isTouch && !busy && !seated && !riding && <div className={`crosshair${hover ? ' on' : ''}`} />}
      {boarding && !busy && !riding && !seated && (
        <button type="button" className="board-vehicle" onClick={boarding.onUse}>
          {boarding.label}{k('E')}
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

      {seated && !busy && !riding && (
        <div className="seated">
          {world.seat?.attraction&&<>
            <span>{world.seat.attraction.service} · <output id="ride-time"/></span>
            <button onClick={()=>{ride.toggleView();redraw(n=>n+1)}}>View · {ride.view}</button>
            <button onClick={souvenir}>Photo</button>
          </>}
          {world.seat?.transit&&<span>{world.seat.service} <output id="departure"/></span>}
          {world.seat?.transit&&<button onClick={()=>{ride.toggleView();redraw(n=>n+1)}}>🎥 View · {ride.view}{k('V')}</button>}
          {world.seat?.wheel && <button type="button" onClick={() => {ride.toggleView(true); redraw(n => n+1)}}>
            🎥 View · {ride.wheelView}{k('V')}
          </button>}
          {!world.seat?.attraction && !world.seat?.wheel && !world.seat?.transit && <span>You’re sitting down. {isTouch ? 'Drag to look around.' : 'Look around with the mouse.'}</span>}
          <button
            type="button"
            onClick={() => {
              if (music.playing) music.stop();
              else music.start();
              redraw((n) => n + 1);
            }}
          >
            {music.playing ? '🎵 Music off' : '🎵 Soft music'}
          </button>
          <button type="button" onClick={() => standUp()}>
            {world.seat?.transit ? 'Skip to stop' : world.seat?.wheel || world.seat?.attraction ? 'Get off' : 'Stand up'}{k('E')}
          </button>
        </div>
      )}

      {riding && !busy && (
        <div className="seated riding">
          <Navigation/>
          <span>
            {riding.emoji} {riding.name} · <b id="speedo">0 km/h</b>{!isTouch && (riding.id === 'heli' ? ' · W fly · A/D turn · S land' : ' · ↑ Go · ← → Steer · ↓ Brake')}
          </span>
          <button type="button" onClick={() => ride.honk()}>
            📯 Horn{k('H')}
          </button>
          <button type="button" onClick={() => {ride.toggleView(); redraw(n=>n+1)}}>
            🎥 View{!isTouch && ' · ' + ride.view}{k('V')}
          </button>
          <button type="button" onClick={() => ride.dismount()}>
            Get off{k('E')}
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
