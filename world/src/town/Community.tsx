import {useEffect,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Group} from 'three';
import {world} from '../world/state';
import {renderStats,setCool} from '../world/Pacing';
import {quality} from '../world/quality';
import {useNet} from '../net/net';
import {ui} from '../world/interact';
import {useFigure} from './Figure';
import {destinations} from './zityLayout';
import {districts,ground} from './island';
import {go} from './zityLayout';
import {phone,scene,useTown} from './client';
import {itinerary,visit} from './route.mjs';

const locals=[
 ['Amina','എവിടേക്കാ യാത്ര? ബസ് സമയം നോക്കാം.','Where are you headed? Check the coastal bus.','Explore','Coastal Express'],
 ['Vinu','ഇവിടത്തെ വീടുകൾ കണ്ടോ? ഒന്ന് നോക്കാം.','Want to see the houses? Preview a plot.','Map'],
 ['Meera','ഇന്ന് ഏതൊക്കെ സ്ഥലങ്ങൾ കാണണം?','Let’s plan three stops for today.','Daily trail'],
 ['Rafi','കളിക്കാൻ വരുമോ? നമുക്ക് ബൗളിങ് കളിക്കാം.','Fancy a round of bowling?','Play','Bowling'],
 ['Laya','സിനിമ കാണാൻ വന്നതാണോ?','Here for a film? Open the cinema.','Play','Cinema'],
 ['Manu','കൂട്ടുകാരെ കാണണോ? അടുത്തുള്ളവരെ നോക്കാം.','Looking for company? See who is nearby.','Friends','Nearby']
];

function Walker({index,place}:{index:number;place:typeof districts[number]}) {
 const group=useRef<Group>(null);
 const person=useFigure((index*1731+3)%32768);
 const guide=index%locals.length;
 const slot=index%3;
 const [name]=locals[guide];
 useFrame(({clock},dt)=>{
   const g=group.current;
   if(!g)return;
   const p=world.player;
   const visible=!(world.night>.55&&slot===2)&&!scene.room && Math.hypot(p.x-place.x,p.z-place.z)<65 && (quality.level>0||slot<2);
   // Park hidden walkers outside the raycaster's range.
   g.visible=visible;
   if(!visible){g.position.y=-200;return}
   const t=clock.elapsedTime*(world.night>.55?.2:.39)+index;
   const breakTime=slot!==0&&Math.floor(clock.elapsedTime/18+index)%4===0;
   const dx=slot===0?2.2:slot===1?-3.6:3.6;
   const dz=slot===0?-3.2:(world.night>.55?-1:-4)+Math.sin(breakTime?Math.floor(clock.elapsedTime/18)*18*(world.night>.55?.2:.39)+index:t)*3;
   const a=place.yaw,x=place.x+dx*Math.cos(a)+dz*Math.sin(a),z=place.z+dz*Math.cos(a)-dx*Math.sin(a);
   const y=ground(x,z);
   if(y<-.01){g.visible=false;g.position.y=-200;return}
   g.position.set(x,y,z);
   const close=Math.hypot(x-p.x,z-p.z)<3.8;
   const heading=close||!slot?Math.atan2(p.x-x,p.z-z):a+(Math.cos(t)<0?Math.PI:0);
   const offset=heading-g.rotation.y;
   g.rotation.y+=Math.atan2(Math.sin(offset),Math.cos(offset))*(1-Math.exp(-dt*8));
   person.pose(dt,slot&&!breakTime?Math.abs(Math.cos(t))*1.17:0,false,close?'Wave':breakTime?'Eat':'');
 });
 return <group name={'Guide '+name} ref={group} userData={{interact:{label:'Talk to '+name+' · സംസാരിക്കാം',reach:6,onUse:()=>phone('Locals',undefined,String(guide))}}}>
   <primitive object={person.root}/>
 </group>
}
export function Citizens({active}:{active:string}){
 return <>{destinations.flatMap((d,i)=>active.split(',').includes(d.id)?[0,1,2].map(n=><Walker key={d.id+n} place={d} index={i*3+n}/>):[])}</>
}
export function Locals({target}:{target?:string}){
 const [i,pick]=useState(Number(target)||0);
 const [name,ml,en,app,option]=locals[i]||locals[0];
 const [notice,set]=useState('');
 useEffect(()=>()=>window.speechSynthesis?.cancel(),[]);
 function speak(){
   const synth=window.speechSynthesis;
   const voice=synth?.getVoices().find(v=>/^ml([-_]|$)/i.test(v.lang));
   if(!voice){set('Malayalam voice unavailable on this device. Read the dialogue above.');return}
   synth.cancel();
   const msg=new SpeechSynthesisUtterance(ml);
   msg.lang=voice.lang;msg.voice=voice;msg.onerror=()=>set('Audio unavailable.');synth.speak(msg);
 }
 return <><h3>Meet the locals</h3><div className="es-row">{locals.map(([n],j)=><button key={n} aria-pressed={i===j} onClick={()=>{window.speechSynthesis?.cancel();pick(j);set('')}}>{n}</button>)}</div>
 <section className="es-box"><strong>{name} · Town guide</strong><p lang="ml">{ml}</p><p>{en}</p>
 <button onClick={speak}>Listen in Malayalam</button><small role="status">{notice}</small>
 <button className="primary" onClick={()=>phone(app,undefined,option)}>{option||app} →</button></section></>
}
function storage(key:string){
 try{return localStorage.getItem(key)||''}catch{return ''}
}
function save(key:string,value:string){
 try{localStorage.setItem(key,value);return true}catch{return false}
}
let last={key:'',seen:[] as string[]};
function progress(id:string){
 const {day,stops}=itinerary(Date.now(),districts);
 const key='zity.daily.'+id;
 if(last.key!==key+':'+day){
   const [date,...ids]=storage(key).split('|');
   const seen=Number(date)===day&&ids.every((n,i)=>stops[i]?.id===n)?ids:[];
   last={key:key+':'+day,seen};
 }
 return {key,day,stops,seen:last.seen};
}
export function TrailTracker(){
 const id=useTown().me?.id||'guest';
 useEffect(()=>{
   const timer=setInterval(()=>{
     if(scene.room||scene.preview||document.hidden)return;
     const {key,day,stops,seen}=progress(id);
     const next=visit(stops,seen,world.player.x,world.player.z);
     if(next===seen)return;
     last.seen=next;save(key,[day,...next].join('|'));
     ui.toast(next.length===3?'Daily trail complete! ★':'Daily trail · '+next.length+'/3');
   },650);
   return ()=>clearInterval(timer);
 },[id]);
 return null;
}
export function Trail(){
 const id=useTown().me?.id||'guest';
 const [,tick]=useState(0);
 useEffect(()=>{const t=setInterval(()=>tick(x=>x+1),1000);return()=>clearInterval(t)},[]);
 const {seen,stops}=progress(id);
 return <><h3>{seen.length===3?'★ Coastal explorer':'Today’s three stops'}</h3>
 <progress value={seen.length} max={3}/><p>Visit in order. Progress stays on this device until midnight in Kerala.</p>
 {stops.map((d,i)=><div key={d.id} className="es-box"><strong>{d.icon} {d.name}</strong>
 {i===seen.length?<button className="primary" onClick={()=>go(d.id)}>Visit now</button>:<small>{i<seen.length?'✓ Visited':'Stop '+(i+1)}</small>}</div>)}</>
}
export function Closet({id,look,apply}:{id:string;look:number;apply:(n:number)=>void}){
 const [note,set]=useState('');
 return <section className="es-box"><strong>My saved looks · this device</strong>
 {[1,2,3].map(n=>{
   const k='zity.look.'+id+'.'+n, value=storage(k);
   return <div key={n} className="es-row"><button type="button" disabled={!value} onClick={()=>{apply(+value);set('Look '+n+' loaded. Save character to wear it.')}}>Look {n}</button>
   <button type="button" onClick={()=>set(save(k,String(look))?'Saved look '+n:'Storage unavailable')}>{value?'Replace':'Store'} {n}</button></div>
 })}<small role="status">{note}</small></section>
}
export function Performance(){
 const {status}=useNet();
 const [stats,set]=useState('Measuring…');
 const [cool,change]=useState(renderStats.cool);
 useEffect(()=>{
   let start=performance.now(),frames=renderStats.frames;
   const timer=setInterval(()=>{
     const now=performance.now(),canvas=scene.gl;
     set(Math.round((renderStats.frames-frames)*1000/(now-start))+' FPS · '+(canvas?canvas.width+' × '+canvas.height:''));
     frames=renderStats.frames;start=now;
   },1200);
   return()=>clearInterval(timer);
 },[]);
 return <div className="es-box"><strong>Performance · {status}</strong><small>{stats}</small><small>{renderStats.warm?'Android thermal protection active':'Live on this device only'}</small>
 <button aria-pressed={cool} onClick={()=>{setCool(!cool);change(!cool)}}>Cool mode · {cool?'On':'Off'}</button>
 <small>Limit play to 30 FPS without changing texture or shadow quality.</small></div>
}
