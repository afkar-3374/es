import {world} from '../world/state'
import {Performance} from './Community';
import { useRef, useState } from 'react';
import {
  Zap, Compass, UsersRound, MessagesSquare, Settings, FerrisWheel, CarFront, Warehouse, House,
  MapPinned, Camera, CalendarDays, Wallet, ShoppingBag, Store, ContactRound, Radio,
  CarTaxiFront, BusFront, TramFront, Ship, Plane, KeyRound, BriefcaseBusiness, Newspaper,
  TentTree, Users, ShieldCheck, MapPin, Flag, Volleyball, Fish, CircuitBoard, Gem, Timer,
  Aperture, Tickets, Trophy, Search, X, Mic, MicOff, Signal, Music, Volume2, Maximize,
  Bird, BookOpen, Utensils, SwitchCamera, Goal, CircleDot, Target, Mountain, Film, Waves, Sprout, type LucideIcon,
} from 'lucide-react';
import { phone, scene, useTown } from './client';
import { nearest, type TransitMode } from './transit';
import { outside, travel, square } from './travel';
import { BAY_X, BAY_Z } from './bayLayout';
import { chooseVehicle } from '../ui/Hud';
import { goFullscreen } from '../ui/Landscape';
import { onlineCount, useNet } from '../net/net';
import { useVoice, voice } from '../net/voice';
import { quality, useQuality } from '../world/quality';
import { music } from '../audio/music';
import { sfx } from '../game/sfx';
import { changeView } from './Figure';
import { go } from './zityLayout';
import { games } from './Play';

type Shortcut = [name: string, icon: LucideIcon, color: string, open?: () => void, keywords?: string];
const transit = (mode: TransitMode) => () => phone('Explore', undefined, mode);
const dock: Shortcut[] = [
  ['Explore', Compass, 'sky', undefined, 'travel map districts secret island'],
  ['Friends', UsersRound, 'violet', undefined, 'requests call'],
  ['Messages', MessagesSquare, 'mint', undefined, 'chat inbox'],
  ['Settings', Settings, 'slate', undefined, 'sound music graphics fullscreen controls'],
];
const home: Shortcut[] = [
  ['City',MapPinned,'sky',undefined,'buildings venues atlas finance weather relief forecast jobs city companies race election'],
  ['Rides', FerrisWheel, 'rose', () => phone('Tickets'), 'attractions tickets'],
  ['Vehicles', CarFront, 'amber', () => { phone(''); chooseVehicle(); }, 'board drive'],
  ['Garage', Warehouse, 'sky'],
  ['Homes', House, 'mint'],
  ['Plots', MapPinned, 'mint', () => phone('Map'), 'property map'],
  ['Camera', Camera, 'slate', undefined, 'selfie photo'],
  ['Events', CalendarDays, 'rose'],
  ['Bank', Wallet, 'indigo', undefined, 'coins'],
  ['Market', ShoppingBag, 'violet',undefined,'business shop listings inventory'],
  ['Services', Store, 'amber', undefined, 'shops food'],
  ['My ID', ContactRound, 'indigo', () => phone('ID'), 'profile outfit sign out titles achievements'],
  ['Nearby', Radio, 'sky', () => phone('Friends', undefined, 'Nearby'), 'voice microphone'],
];
const gameIcons = [Trophy,Goal,Volleyball,Fish,CircuitBoard,Gem,Timer,Aperture,CircleDot,Target,TentTree,Mountain,Film,Waves,Sprout];
const gameColors = ['amber','mint','rose','sky','indigo','violet','amber','mint','rose','mint','amber','sky','violet','sky','mint'];
const fun: Shortcut[] = [
  ...games.map(([name],i):Shortcut => [name,gameIcons[i],gameColors[i],()=>phone('Play',undefined,name),'arcade games']),
  ['Funfair', Tickets, 'rose', () => travel(square.x, square.z), 'Wonder Bay'],
  ['Wheel gate', FerrisWheel, 'violet', () => travel(BAY_X+11, BAY_Z-4)],
  ['Stage', Flag, 'sky', () => travel(BAY_X, BAY_Z+37)],
  ['Secret Island', MapPin, 'indigo', () => go('secret')],
];

export function Launcher({page, change, close}: {page:string; change:(name:string)=>void; close:()=>void}) {
  const {me} = useTown();
  const {status} = useNet();
  const mic = useVoice().mic;
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(false);
  const swipe = useRef<{x:number;y:number}>();
  function gather() {
    if (scene.room) return outside(scene.room);
    go('central');
  }
  const town: Shortcut[] = [
    ['Kerala',Sprout,'mint',undefined,'Chaya dog hero Kochi Metro volcano café'],
    ['Wildlife',Bird,'mint',undefined,'animals birds pet farm forest deer dolphins fish'],
    ['Zity Life',House,'amber',undefined,'pets family stock trading safari diving hotel music dance'],
    ['Islands',Waves,'sky',()=>go('skyline'),'Azure Quays Lantern Coast Orbit Pier'],
    ['Locals',UsersRound,'violet',undefined,'Meet neighbours'],
    ['Daily trail',MapPin,'mint',undefined,'challenge'],
    ['SparkGo',CarTaxiFront,'amber',transit('SparkGo'),'cab'],
    ['Express',BusFront,'mint',transit('Coastal Express'),'bus Kerala Kasaragod ബസ്'],
    ['Metro',TramFront,'indigo',transit('Zity Metro')],
    ['Ferry',Ship,'sky',transit('Island Ferry'),'harbour'],
    ['Flight',Plane,'sky',transit('Zity Flight'),'helicopter'],
    ['Rentals',KeyRound,'rose',transit('Rental car')],
    ['Taxi',CarFront,'amber',undefined,'driver'],
    ['Jobs',BriefcaseBusiness,'violet',undefined,'work'],
    ['Feed',Newspaper,'indigo'],
    ['Clubs',TentTree,'mint',undefined,'group'],
    ['Meet up',Users,'violet',gather,'join crowd'],
    ['Passport',BookOpen,'mint',undefined,'stamps districts explore'],
    ['Delivery',Utensils,'amber',undefined,'food orders shops chaya'],
    ['Safety',ShieldCheck,'rose',undefined,'block mute report'],
  ];
  const sections:Record<string,Shortcut[]> = {
    Home:[['Tasks',Zap,'amber'],['Aurora Quay',MapPinned,'sky',()=>travel(1476,1764,0,undefined,0,false,.35)],
    ...home.filter(([n])=>['Vehicles','Garage','Camera','My ID','Nearby'].includes(n)),
    ...town.filter(([n])=>['Metro','Safety','Wildlife','Islands','Meet up'].includes(n))],
    Games:fun
  };
  const matches = Object.values(sections).flat().concat(dock).filter(([name,,,,tags]) =>
    (name+' '+(tags||'')).toLowerCase().includes(query.trim().toLowerCase()));
  const icon = ([name,Icon,color,open]:Shortcut) =>
    <button key={name} className="z-app" aria-label={name} onClick={open || (()=>phone(name))}>
      <span className={'z-icon z-'+color}><Icon strokeWidth={2.1}/>
        {name==='Friends' && !!me?.requests.length && <b>{me.requests.length}</b>}
      </span>
      <span>{name}</span>
    </button>;
  const time = new Date().toLocaleTimeString('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'});
  return (
    <>
      <div className="z-hero">
        <div className="z-status">
          <b>NEWBIEE</b><Signal size={16}/><span>{status==='online' ? onlineCount()+' online' : status}</span>
          <button aria-label="Close phone" onClick={close}><X size={19}/></button>
        </div>
        <div className="z-clock"><strong>{time.split(' ')[0]}</strong> {time.split(' ')[1]}</div>
        <div className="z-location"><MapPin size={14}/>{scene.room?'Home':Math.hypot(world.player.x-1480,world.player.z-1700)<240?'Aurora Quay':nearest().name}</div>
        <div className="z-profile">
          <span className="z-initial" aria-hidden="true">{Array.from(me?.name||"V")[0].toUpperCase()}</span>
          <strong>{me?.name || 'Visitor'}</strong>
          {me && <button onClick={()=>phone('Tasks')}>⚡ {me.coins.toLocaleString('en-IN')}</button>}
          <button aria-label={mic==='on'?'Mute microphone':'Voice controls'} onClick={()=>mic==='on'?voice.silence():phone('Friends',undefined,'Nearby')}>
            {mic==='on'?<Mic size={17}/>:<MicOff size={17}/>}
          </button>
        </div>
      </div>
      <div className="z-picker">
        {search ? <input type="search" autoFocus aria-label="Search apps" placeholder="Search apps and games" value={query} onChange={e=>setQuery(e.target.value)}/> :
          Object.keys(sections).map(name=><button key={name} aria-pressed={page===name} onClick={()=>change(name)}>{name}</button>)}
        <button aria-label={search?'Cancel search':'Search apps'} onClick={()=>{setSearch(!search);setQuery('')}}>{search?<X size={17}/>:<Search size={17}/>}</button>
      </div>
      <div className="z-apps" key={search?'search':page}
        onTouchStart={e=>{
          const finger=e.touches[0];
          swipe.current=e.touches.length===1 ? {x:finger.clientX,y:finger.clientY} : undefined;
        }}
        onTouchEnd={e=>{
          const start=swipe.current, finger=e.changedTouches[0];
          swipe.current=undefined;
          if (!start || search || !finger) return;
          const dx=finger.clientX-start.x;
          if (Math.abs(dx)<55 || Math.abs(dx)<2*Math.abs(finger.clientY-start.y)) return;
          const names=Object.keys(sections);
          change(names[names.indexOf(page)+(dx<0?1:-1)] || page);
        }}>
        {(search?matches:sections[page]).map(icon)}
        {search && !matches.length && <p>No matching apps</p>}
      </div>
      {!search && <div className="z-dock">{dock.map(icon)}</div>}
    </>
  );
}

export function PhoneSettings() {
  const gfx=useQuality();
  const [on,setOn]=useState(music.playing);
  const [sound,setSound]=useState(sfx.enabled);
  return <>
    <Performance/>
    <h3>Graphics</h3>
    <div className="es-row">{(['fast','auto','pretty'] as const).map(mode=>
      <button key={mode} aria-pressed={gfx.mode===mode} onClick={()=>quality.setMode(mode)}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}</div>
    <small>{gfx.mode==='auto'?'Auto adjusts 3D detail to keep movement smooth.':gfx.mode==='fast'?'Fast keeps the picture sharp and lowers resolution when movement slows.':'Pretty uses extra detail and more GPU power.'}</small>
    <div className="es-box z-settings">
      <button onClick={()=>{phone('');changeView()}}><SwitchCamera/> Switch camera</button>
      <button onClick={()=>document.fullscreenElement?document.exitFullscreen():goFullscreen()}><Maximize/> Toggle full screen</button>
      <button aria-pressed={on} onClick={()=>{if(music.playing) music.stop();else music.start();setOn(music.playing)}}><Music/> Music · {on?'On':'Off'}</button>
      <button aria-pressed={sound} onClick={()=>{sfx.setEnabled(!sound);setSound(!sound)}}><Volume2/> Game sounds · {sound?'On':'Off'}</button>
      <button onClick={()=>phone('Friends',undefined,'Nearby')}><Mic/> Voice controls</button>
      <button onClick={()=>phone('Safety')}><ShieldCheck/> Safety and privacy</button>
    </div>
    <h3>Controls</h3>
    <p>Drag left to walk and right to look. Tap a vehicle to board. Hold Go and steer with the arrows. Brake again at rest to reverse.</p>
    <p>WASD to move, Shift to run, Space to jump. Press P for your phone, V for vehicles, G for camera, B for tasks, and Enter for chat.</p>
  </>;
}
