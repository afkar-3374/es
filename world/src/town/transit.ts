import { Vector3 } from 'three';
import { world } from '../world/state';
import { ui } from '../world/interact';
import { ride } from '../world/ride';
import { action, alertTown, phone, scene, town } from './client';
import { ground, node, drivingPath, route } from './island';
import { districts } from './zityLayout';
type Seat = NonNullable<typeof world.seat>;
export const trip = { active: null as Seat | null, route: [] as number[][], waiting: false, elevated:false };
export type TransitMode = 'SparkGo' | 'Coastal Express' | 'Zity Metro' | 'Island Ferry' | 'Zity Flight' | 'Rental car';
export function nearest() {
  const p = world.player;
  const distance = (d: (typeof districts)[number]) => Math.hypot(p.x - d.x, p.z - d.z);
  return districts.reduce((a, b) => (distance(a) < distance(b) ? a : b));
}
export const nextBus = (now=Date.now()) => (Math.floor(now/15000)+1)*15000;
export function serves(from:string,to:string,mode:TransitMode){
  if(from===to)return false;
  if(mode==='Island Ferry')return [from,to].every(id=>['harbour','secret'].includes(id));
  return mode==='Zity Flight'||(from!=='secret'&&to!=='secret');
}
export const fleet = {
  SparkGo:{kind:'car',color:'#ffb829',height:1.35,speed:58},
  'Coastal Express':{kind:'bus',color:'#158b98',height:2.4,speed:36},
  'Zity Metro':{kind:'bus',color:'#4754bc',height:2.4,speed:72},
  'Island Ferry':{kind:'boat',color:'#0987ac',height:1.45,speed:42},
  'Zity Flight':{kind:'heli',color:'#ce5138',height:1.7,speed:155},
  'Rental car':{kind:'car',color:'#236ddd',height:1.35,speed:58},
} as const;
export async function book(id:string, mode:TransitMode){
  if(trip.waiting||world.seat||world.riding||ui.get().riding||scene.driver||scene.room)
    return alertTown('Start outside on foot.');
  if(!town().me)return alertTown('Register to ride.');
  const from=nearest(),to=districts.find(d=>d.id===id);
  if(!to||!serves(from.id,id,mode))return alertTown('Choose a connected stop.');
  const path=route(from.id,id);
  const transport=fleet[mode];
  let {x,z}=node(from.id);
  let points:number[][];
  const express=mode==='Zity Metro'&&[from.id,id].every(d=>d==='central'||d==='market');
  if(express){
    x=from.id==='central'?-24:-600;
    z=0;
    points=[[-624-x,0]];
  }else if(mode==='Island Ferry'){
    // Transfers connect the district plazas to the two offshore piers.
    const piers=[[-1660,840],[-1660,1750],[-1216,1750]];
    if(from.id==='secret')piers.reverse();
    [x,z]=piers[0];
    points=piers.slice(1);
  }else if(mode==='Zity Flight'){
    points=[[to.x,to.z]];
  }else{
    const road=drivingPath(path);
    if(!road.length)return alertTown('No available route.');
    x=road[0].x;
    z=road[0].z;
    points=road.slice(1).map(p=>[p.x,p.z]);
  }
  if(!points.length)return alertTown('No available route.');
  trip.waiting=true;
  const paid=await action('ticket',{service:mode});
  trip.waiting=false;
  if(!paid)return;
  trip.route=points;
  trip.elevated=express;
  ride.view='chase';
  world.swimming=false;
  const base=express?12:mode==='Zity Flight'?180:mode==='Island Ferry'?-.66:ground(x,z)+.07;
  trip.active=world.seat={
    eye:new Vector3(x,base+transport.height,z),
    yaw:Math.atan2(x-points[0][0],z-points[0][1]),
    standAt:new Vector3(to.x,ground(to.x,to.z)+.1,to.z),
    transit:true,arrival:to,transport,service:mode,
    departure:mode==='Coastal Express'?nextBus():Date.now()
  };
  ui.setSeated(true);
  phone('');
  ui.toast(mode+' → '+to.name);
}
export function advance(dt:number){
  const seat=trip.active;
  if(!seat)return;
  if(world.seat!==seat){trip.active=null;return}
  if(!trip.route.length||Date.now()<seat.departure!)return;
  const p=seat.eye,t=seat.transport!;
  let budget=Math.min(dt,.1)*t.speed;
  while(budget>0&&trip.route.length){
    const [x,z]=trip.route[0],dx=x-p.x,dz=z-p.z,len=Math.hypot(dx,dz);
    if(len>0)seat.yaw=Math.atan2(-dx,-dz);
    if(len>budget){
      p.x+=dx*budget/len;
      p.z+=dz*budget/len;
      break;
    }
    p.set(x,p.y,z);
    budget-=len;
    trip.route.shift();
  }
  if(trip.elevated)p.y=12+t.height;
  else if(t.kind==='car'||t.kind==='bus')p.y=ground(p.x,p.z)+.07+t.height;
  if(!trip.route.length){world.standRequest=true;ui.toast('You’ve arrived!')}
}

if(new URLSearchParams(location.search).has('debug'))Object.assign(window,{esAdvance:advance});
