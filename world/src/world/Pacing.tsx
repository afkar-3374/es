import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { input } from '../player/input';
import { scene } from '../town/client';
import { world } from './state';
import { cadence } from './cadence.mjs';

export const renderStats={frames:0,cap:60,warm:false,cool:false};
try{renderStats.cool=localStorage.getItem('zity.cool')==='yes'}catch{}
export function setCool(on:boolean){
 renderStats.cool=on;
 try{localStorage.setItem('zity.cool',on?'yes':'no')}catch{}
}

export function Pacing({entered}:{entered:boolean}){
 const advance=useThree(s=>s.advance);
 const clock=useThree(s=>s.clock);
 useEffect(()=>{
   const tick=cadence();
   let id=0,lastInput=performance.now(),previousX=0,previousZ=0;
   const wake=()=>{lastInput=performance.now()};
   function power(e:Event){renderStats.warm=(e as CustomEvent).detail===true}
   window.addEventListener('zity-power',power);
   function loop(now:number){
     if(document.hidden)return;
     const p=world.player;
     if(input.forward||input.right||input.lookPitch||input.lookYaw||input.jump||
         input.joystick.x||input.joystick.y||world.riding||world.seat||scene.driver||
         Math.abs(p.x-previousX)+Math.abs(p.z-previousZ)>.01)wake();
     previousX=p.x;previousZ=p.z;
     const cap=!entered?30:scene.phone&&!scene.selfie&&!world.riding&&!world.seat&&!scene.driver?20:(renderStats.cool||renderStats.warm||now-lastInput>5000)?30:60;
     renderStats.cap=cap;
     const dt=tick(now,cap);
     if(dt){
       advance(clock.elapsedTime+dt,true);
       renderStats.frames++;
     }
     id=requestAnimationFrame(loop);
   }
   function visibility(){
     cancelAnimationFrame(id);
     tick(0,0);
     if(!document.hidden){wake();id=requestAnimationFrame(loop)}
   }
   const events=['pointerdown','keydown','touchstart','wheel'];
   events.forEach(e=>window.addEventListener(e,wake,{passive:true}));
   document.addEventListener('visibilitychange',visibility);
   visibility();
   return ()=>{
     cancelAnimationFrame(id);
     events.forEach(e=>window.removeEventListener(e,wake));
     document.removeEventListener('visibilitychange',visibility);
     window.removeEventListener('zity-power',power);
   };
 },[advance,clock,entered]);
 return null;
}
