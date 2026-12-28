import {world} from '../world/state';
import {terrain} from '../town/island';
import {airborne} from '../world/Expedition';
import { ArrowBigUp, Waves, Move } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { input } from '../player/input';
import { useUiValue } from '../world/interact';
import type { VehicleKind } from '../world/vehicleModels';

/**
 * Phone controls: a joystick on the left to walk, drag anywhere on the right to look.
 * Driving uses independent steering and pedal buttons for two thumbs.
 */
export function TouchControls() {
  const riding = useUiValue((s) => s.riding);
  return riding ? <DriveControls horse={riding.name==='Horse'} kind={riding.id as VehicleKind} /> : <WalkControls />;
}

function DriveControls({ kind,horse }: { kind: VehicleKind;horse:boolean }) {
  const controls = [
    ['left', '←', 'Turn left'],
    ['right', '→', 'Turn right'],
    ['brake', horse?'Slow':airborne(kind) ? 'Land' : 'Brake', horse?'Slow or back up':airborne(kind) ? 'Land' : 'Brake or reverse'],
    ['gas', horse?'Trot':airborne(kind) ? 'Fly' : 'Go', horse?'Trot':airborne(kind) ? 'Fly' : 'Accelerate'],
  ] as const;
  const held = useRef(new Map<number, string>());
  const [pressed, setPressed] = useState<string[]>([]);
  function update() {
    const keys = [...held.current.values()];
    input.joystick.x = Number(keys.includes('right')) - Number(keys.includes('left'));
    input.joystick.y = keys.includes('brake') ? -1 : Number(keys.includes('gas'));
    setPressed(keys);
  }
  function release(e: React.PointerEvent) {
    if (held.current.delete(e.pointerId)) update();
  }
  useEffect(() => {
    const keys = held.current;
    const reset = () => {
      keys.clear();
      input.joystick.x = input.joystick.y = 0;
    };
    const clear = () => {
      reset();
      setPressed([]);
    };
    window.addEventListener('blur', clear);
    window.addEventListener('resize', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      reset();
      window.removeEventListener('blur', clear);
      window.removeEventListener('resize', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, []);
  return (
    <div className="touch drive">
      {controls.map(([key, label, title]) => (
        <button
          key={key}
          type="button"
          aria-label={title}
          className={'drive-key ' + key + (pressed.includes(key) ? ' on' : '')}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            held.current.set(e.pointerId, key);
            update();
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(e) => e.preventDefault()}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function WalkControls() {
  const [shore,showSwim]=useState(false);
  useEffect(()=>{
    const check=()=>{
      const {x,z}=world.player;
      showSwim(world.swimming||[0,1,2,3,4,5,6,7].some(i=>terrain(x+Math.sin(i*Math.PI/4)*10,z+Math.cos(i*Math.PI/4)*10)<0));
    };
    check();
    const timer=setInterval(check,500);
    return ()=>clearInterval(timer);
  },[]);
  const stick = useRef<{ id: number; x: number; y: number } | null>(null);
  const look = useRef<{ id: number; x: number; y: number; sx: number; sy: number; t: number } | null>(null);
  // the knob follows the finger straight on the element: no React render on every touch move
  const knobEl = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const moveKnob = (x: number, y: number) => {
    if (knobEl.current) knobEl.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };
  const RANGE = 42;
  useEffect(()=>{
    function clear(){
      stick.current=look.current=null;
      input.joystick.x=input.joystick.y=0;
      moveKnob(0,0);
      setActive(false);
    }
    window.addEventListener('resize',clear);
    window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    return ()=>{
      window.removeEventListener('resize',clear);
      window.removeEventListener('blur',clear);
      document.removeEventListener('visibilitychange',clear);
      input.joystick.x=input.joystick.y=0;
    };
  },[]);

  const onStart = (e: React.TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      const leftSide = t.clientX < window.innerWidth * .45 &&
        (innerWidth>innerHeight || t.clientY>innerHeight*.62);
      if (leftSide && !stick.current) {
        stick.current = { id: t.identifier, x: t.clientX, y: t.clientY };
        setActive(true);
        moveKnob(0, 0);
      } else if (!look.current) {
        look.current = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: e.timeStamp };
      }
    }
  };
  const onMove = (e: React.TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (stick.current?.id === t.identifier) {
        let dx = t.clientX - stick.current.x;
        let dy = t.clientY - stick.current.y;
        const d = Math.hypot(dx, dy);
        if (d > RANGE) {
          dx = (dx / d) * RANGE;
          dy = (dy / d) * RANGE;
        }
        input.joystick.x = dx / RANGE;
        input.joystick.y = -dy / RANGE;
        moveKnob(dx, dy);
      } else if (look.current?.id === t.identifier) {
        input.lookYaw -= (t.clientX - look.current.x) * 0.0055;
        input.lookPitch -= (t.clientY - look.current.y) * 0.0045;
        look.current.x = t.clientX;
        look.current.y = t.clientY;
      }
    }
  };
  const onEnd = (e: React.TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      if (stick.current?.id === t.identifier) {
        stick.current = null;
        input.joystick.x = 0;
        input.joystick.y = 0;
        setActive(false);
        moveKnob(0, 0);
      }
      if (look.current?.id === t.identifier) {
        // a quick tap without dragging uses whatever is under the finger
        const l = look.current;
        if (e.type !== "touchcancel" && Math.hypot(t.clientX - l.sx, t.clientY - l.sy) < 12 && e.timeStamp - l.t < 350) {
          window.dispatchEvent(new CustomEvent('town-touch-use',{detail:{
            x:(t.clientX / window.innerWidth) * 2 - 1, y:1-(t.clientY / window.innerHeight) * 2
          }}));
        }
        look.current = null;
      }
    }
  };

  return (
    <div className="touch" onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd} onTouchCancel={onEnd}>
      <div className={`stick${active ? ' on' : ''}`}>
        <div ref={knobEl} className="knob"><Move size={22}/></div>
      </div>
      <p className="look-hint">Drag to look · tap things</p>
      <div className="walk-actions">
        <button type="button" aria-label="Jump" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); input.jump = true; }}><ArrowBigUp size={20}/>Jump</button>
        {shore&&<button type="button" aria-label="Swim mode" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()} onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); }}><Waves size={19}/>Swim</button>}
      </div>
    </div>
  );
}
