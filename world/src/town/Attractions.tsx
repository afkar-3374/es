import {useMemo,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,Vector3} from 'three';
import {action,catalog,phone,scene,town,useTown,type Pass} from './client';
import {travelAllowed} from './travel';
import {world} from '../world/state';
import {ride} from '../world/ride';
import {ui} from '../world/interact';
import {Toys} from './Toys';
import {useFigure} from './Figure';
import {cabinSeat} from '../world/seating';
import {VehicleModel} from '../world/vehicleModels';

const names=Object.keys(catalog.attractions);
const tau=2*Math.PI;
const palette=['#ff684e','#15c2bb','#ffc540','#7664d9'];
let memory='',offset=0;
function mount(pass:Pass){

 world.swimming=false;
 world.seat={attraction:pass,anchor:new Vector3(),eye:new Vector3(-1530,2,235.5),yaw:0,standAt:new Vector3(-1530,.1,235.5)};
 ride.view='chase';
 ui.setSeated(true);
 phone('');
}
export function Tickets({target}:{target?:string}){
 const s=useTown(),[index,select]=useState(Math.max(0,names.indexOf(target||""))),[pending,lock]=useState(false);
 const service=names[index],price=catalog.attractions[service as keyof typeof catalog.attractions];
 const occupied=s.departures.filter(d=>d.service===service&&d.start>Date.now()+offset);
 const pass=s.me?.pass;
 async function board(seat:number){
  if(pending||!travelAllowed()||scene.room||world.seat)return;
  lock(true);
  if(await action('board',{service,seat})){
   offset=town().now-Date.now();
   mount(town().me!.pass!);
  }
  lock(false);
 }
 return <>
  <div className="es-card" style={{background:'linear-gradient(120deg,#173463,#55308a)'}}>
   <small>WONDER BAY　/　24 SECOND TOUR</small>
   <h2>{service} · {price} coins</h2>
   {!s.me?'Sign in as a resident to buy a ride ticket.':scene.room?'Leave home to board.':'Pick a seat to pay. Friends can join the same departure for 12 seconds.'}
  </div>
  {pass&&pass.end>Date.now()+offset?<button disabled={!!world.seat||!!scene.room} onClick={()=>{if(travelAllowed())mount(pass)}}>Resume {pass.service}</button>:
  <div className="ticket-map">
   <small>↑ Front of ride</small>
   {[1,2,3,4].map(n=>{
     const taken=occupied.some(d=>d.seat===n);
     return <button key={n} aria-label={taken?'Seat '+n+' taken':'Seat '+n} disabled={!s.me||pending||!!scene.room||!!world.seat||taken} onClick={()=>board(n)}>
       Seat {n} <small>{taken?'Taken':n>2?'Rear':'Front'}</small>
     </button>
   })}
  </div>}
  {memory&&<a download="Wonder-Bay.jpg" href={memory}>Save last souvenir</a>}
  <div className="es-grid ride-list">{Object.entries(catalog.attractions).map(([name,cost],i)=>
    <button key={name} aria-pressed={index===i} onClick={()=>{select(i);document.querySelector('.es-shell main')?.scrollTo(0,0)}}>{name}<small>{cost} coins</small></button>)}</div>
 </>;
}
export function souvenir(){
 const image=scene.capture?.(),pass=world.seat?.attraction;
 if(!image||!pass)return;
 const ctx=image.getContext('2d')!;
 ctx.fillStyle='#0b1f3fda';ctx.fillRect(0,image.height-44,image.width,44);
 ctx.font='bold 19px system-ui';ctx.fillStyle='#fff4cb';
 ctx.fillText('WONDER BAY   /   '+pass.service+'   •   Seat '+pass.seat,15,image.height-15,image.width-30);
 memory=image.toDataURL('image/jpeg',.92);
 ui.toast('Souvenir saved in Tickets');
}
// Local coordinates shared by the track builder and moving cars.
function point(i:number,t:number){
 const a=t*tau,c=Math.cos(a),s=Math.sin(a),lift=(1-c)/2;
 switch(i){
  case 0:return new Vector3(12*s,13-12*c,0);
  case 1:return new Vector3(22*s,3+14*lift+3*Math.sin(3*a),13*c);
  case 2:case 14:{
   const angle=Math.sin(a*3)*(i===2?1:1.4)*Math.sin(a/2);
   return new Vector3(Math.sin(angle)*16,17-16*Math.cos(angle),0);
  }
  case 3:return new Vector3(0,1+36*(t<.62?t/.62:Math.max(0,1-((t-.62)/.21)**2)),0);
  case 4:return new Vector3(10*Math.sin(3*a),1,7*Math.sin(4*a));
  case 5:return new Vector3(18*Math.sin(a*2),1,11*Math.cos(a*2));
  case 6:case 13:return new Vector3(12*Math.tanh(3*s),1,9*Math.tanh(3*c));
  case 7:return new Vector3(11*Math.sin(a*2),1+19*(1-t),11*Math.cos(a*2));
  case 8:return new Vector3(7*Math.sin(a*3),1.6+.52*Math.sin(6*a),7*Math.cos(a*3));
  case 9:return new Vector3(60*t-30,24-17*t,0);
  case 10:return new Vector3(9*s,1+45*lift,7*c);
  case 11:return new Vector3(38*s,0,23*c);
  case 12:return new Vector3(62*s,5+49*lift,58*c);
  case 17:return new Vector3(15*s,.68+.12*Math.sin(6*a),10*c+3*Math.sin(2*a));
  case 18:return new Vector3(10*Math.sin(4*a),2+lift*(11+4*Math.cos(a*6)),10*Math.cos(4*a));
  case 15:return new Vector3(13*s,1,9*c);
  default:return new Vector3(36*c,22-7*s*s,0);
 }
}
function park(i:number){
 const b=new Toys(),paint=palette[i%4],gold='#ffd45c',navy='#153757';
 if(i!==11&&i!==12)b.drum(i===15?'#137696':'#dce6ef',0,-.25,0,42,.5,1,48);
 if(i===18){
  b.drum(navy,0,9,0,.85,18);
  b.drum(gold,0,18,0,4,1.6,.2);
 }
 const track=[0,1,5,7,8,9,16].includes(i);
 for(let j=0;j<96;j++){
  const p=point(i,j/96),q=point(i,(j+1)/96);
  if(i===17){
   b.bar('#27bacc',[p.x,-1.64,p.z],[q.x,-1.64,q.z],2.2,1,12);
   if(j%8===0){
    b.bar('#965034',[p.x*1.45,0,p.z*1.45],[p.x*1.45,4,p.z*1.45],.19);
    b.puff('#53a467',p.x*1.45,4,p.z*1.45,2.2,1.8,2.2);
   }
  }
  if(i===18&&j%8===0)b.puff(paint,13*Math.sin(j*tau/96),.45,13*Math.cos(j*tau/96),.58);
  if(track){
   const dy=i===9||i===16?2.8:-.65;
   b.bar(i===7?'#3aaff5':paint,[p.x,p.y+dy,p.z],[q.x,q.y+dy,q.z],i===7?1.1:i===5?.9:.18);
   if(j%8===0&&[0,1,7].includes(i))b.bar(navy,[p.x,0,p.z],[p.x,p.y-.65,p.z],.14);
   if(i===0&&j%8===0){b.bar(gold,[0,13,0],[p.x,p.y,0],.1);b.puff(paint,p.x,p.y,0,.85)}
  }
  if(j%4===0){
   const x=Math.sin(j*tau/96)*19,z=Math.cos(j*tau/96)*16;
   if(i===15){b.puff('#3bc3cd',x,3,z,3,5,3);b.puff(gold,x*.88,2+j%5,z*.88,1,.42,.44)}
   if(i===6||i===13)b.box(i===6?'#39204d':'#8cdcec',x,3,z,5,6,.4,j*tau/96);
   if(i===6)b.puff('#fa8245',x*.96,3,z*.96,.5);
   b.puff(j%8?gold:paint,x,.25,z,.28);
  }
 }
 if(i===6||i===13||i===15){
  b.drum(i===15?'#125282':'#2d2049',0,8,0,23,.3);
  for(let j=0;j<20;j++){
   const a=tau*j/20,x=6*Math.sin(a),z=5*Math.cos(a);
   if(i===6){
    b.puff('#e5dcff',x,2,z,1,1.6,1,true);
    for(const dx of [-.32,.32])b.puff('#311538',x+dx,2.4,z+Math.sign(z)*.8,.18);
   }else if(i===13){
    b.box('#b5f8ff',x,3,z,1.8,6,.2,a);
    b.box('#704bdd',x,5.8,z,1.9,.16,.3,a);
   }else{
    b.puff('#ff8752',x,2+j%4,z,1.3,.5,.5,true);
    b.puff('#e6c845',x-1.2,2+j%4,z,.5,.75,.23);
    b.puff(navy,x+.75,2.1+j%4,z+.34,.11);
   }
  }
 }
 if(i===4||i===5){
  for(let j=0;j<48;j++){
   const a=tau*j/48;
   b.box(j%2?paint:'#fff9de',22*Math.sin(a),.5,15*Math.cos(a),2.7,1,.7,a);
  }
 }
 if(i===3)b.box(navy,0,20,-2,2,40,2);
 if(i===8){b.drum(paint,0,6,0,10,3,.1);b.drum(gold,0,3,0,.5,6)}
 if(i===2||i===14)for(const z of [-3,3])for(const x of [-8,8])b.bar(paint,[x,0,z],[0,17,z],.4);
 if(i===16||i===9)for(const t of [0,1]){const p=point(i,t);b.drum(navy,p.x,p.y/2,0,.4,p.y+6)}
 return b.bake();
}
export function Attraction(){
 const s=useTown();
 const pass=s.me?.pass;
 return pass?<Tour key={pass.start+pass.service} pass={pass}/>:null;
}
function Tour({pass}:{pass:Pass}){
 const i=names.indexOf(pass.service),car=useRef<Group>(null),root=useRef<Group>(null);
 const geometry=useMemo(()=>park(i),[i]);
 const rider=useFigure(useTown().me?.look??0);
 const [x,y,z,scale]=cabinSeat(pass.seat,i===11);
 const head=useMemo(()=>new Vector3(),[]);
 const cabin=useMemo(()=>{
  const b=new Toys(),c=palette[i%4],cream='#fff1cc',ink='#193042';
  if(i===2){
   b.box('#8d462d',0,0,0,2.7,.7,6);
   for(const sign of [-1,1])b.box('#cc8633',0,.52,sign*3,2.7,.6,1.6,0,-sign*.55);
   b.bar(ink,[0,0,2],[0,4,2],.09);
   b.box(cream,0,3,2,2,1.7,.06);
  }
  if([0,10,16].includes(i)){
   for(const x of [-1,1])for(const z of [-1,1])b.bar(ink,[x,0,z],[x,i===10?5:2.7,z],.05);
   if(i!==10)b.box(c,0,2.7,0,2.4,.2,2.9);
  }
  if(i===17)b.drum('#ffce53',0,0,0,1.91,.54);
  if(i===18)b.bar(ink,[0,0,0],[0,0,10],.19);
  if(i===4)b.drum(ink,0,-.06,0,1.94,.5);
  if(i===5||i===1){
   for(const x of [-1.18,1.18])for(const z of [-1,1])b.bar(ink,[x-.22,-.3,z],[x+.22,-.3,z],.41);
   b.box(cream,0,.3,-1.52,2.2,.3,.24);
  }
  if(i===9||i===16)b.bar(ink,[0,0,0],[0,2.85,0],.08);
  if(i===8){
   b.drum('#fac747',0,2,0,.08,5);
   b.puff(cream,0,1,-1.55,.3,.43,.48);
   b.puff(cream,0,1.43,-1.79,.22,.34,.3);
  }
  if(i===2||i===14)for(const z of [-1,1])b.bar(ink,[0,0,z],[0,16,z],.06);
  if(i===11||i===12)b.box(ink,0,0,0,.01,.01,.01);
  else b.box(c,0,0,0,2.3,.65,2.8);
  if(i!==11&&i!==12) for(const x of [-.48,.48])for(const z of [-.56,.56]){
    b.box(ink,x,.88,z+.35,.74,.67,.14);
    b.box(cream,x,1.18,z+.35,.74,.07,.15);
    for(const side of [-1,1])b.bar(ink,[x+side*.32,.66,z+.09],[x+side*.32,.94,z-.21],.035);
    b.bar('#ffa637',[x-.33,.94,z-.21],[x+.33,.94,z-.21],.046);
  }
  return b.bake();
 },[i]);
 const origin=useMemo(()=>new Vector3(i===11?-1800:-1500+(i%4)*110,i===11?-.66:50,400+Math.floor(i/4)*110),[i]);
 useFrame(({camera},dt)=>{
  const seat=world.seat;
  const active=seat?.attraction?.start===pass.start&&seat?.attraction?.service===pass.service;
  root.current!.visible=active;
  if(!active||!seat)return;
  const now=Date.now()+offset;
  const t=Math.max(0,Math.min(1,(now-pass.start)/(pass.end-pass.start)));
  if(t>=1){world.standRequest=true;return}
  const p=point(i,t),next=point(i,t+.001),g=car.current!;
  g.position.copy(p);
  const angle=[0,2,3,14].includes(i)?0:Math.atan2(p.x-next.x,p.z-next.z);
  g.rotation.y=i===18?Math.atan2(-p.x,-p.z):angle;
  if(i===2||i===14)g.rotation.z=Math.asin(p.x/16);
  if(i===12)g.traverse(o=>{
   if(o.userData.rotor==='tail')o.rotation.z=now*.04;
   else if(o.userData.rotor)o.rotation.y=now*.03;
  });
  seat.car=g;
  seat.yaw=g.rotation.y;
  seat.roll=g.rotation.z;
  seat.scale=scale;
  seat.anchor!.set(x,y,z).applyQuaternion(g.quaternion).add(p).add(origin);
  head.set(0,.94*scale,i===12?-2.45:-.22).applyQuaternion(g.quaternion);
  seat.eye.copy(seat.anchor!).add(head);
  rider.root.visible=ride.view!=='seat'&&i!==12;
  rider.pose(dt,0,true,'');
  const timer=document.getElementById('ride-time');
  const label=(now<pass.start?'Boards in ':'')+Math.ceil(((now<pass.start?pass.start:pass.end)-now)/1000)+' s';
  if(timer&&timer.textContent!==label)timer.textContent=label;
  if(ride.view==='seat'){
   camera.position.copy(seat.eye);camera.quaternion.copy(g.quaternion);camera.rotateX(-.08);
  }else{
   camera.position.copy(origin);
   if(ride.view==='high')camera.position.add(new Vector3(28,53,51));
   else camera.position.add(p).add(new Vector3(4.1,3.1,6.3));
   camera.lookAt(origin.x+p.x,origin.y+p.y+1,origin.z+p.z);
  }
 },-.2);
 return <group ref={root} position={origin} visible={false}>
  <mesh geometry={geometry}><meshLambertMaterial vertexColors/></mesh>
  <group ref={car}>
   <group name="Ticket seat" position={[x,y,z]} rotation-y={Math.PI} scale={scale}><primitive object={rider.root}/></group>
   {i===11||i===12?<group rotation-y={Math.PI/2}><VehicleModel kind={i===11?'boat':'heli'} color="#fc8045"/></group>:<>
    <mesh geometry={cabin}><meshLambertMaterial vertexColors/></mesh>
    {[1,2,3,4].map(n=><mesh key={n} position={[n%2?-.48:.48,.52,n>2?.56:-.56]}><boxGeometry args={[.73,.4,.8]}/><meshStandardMaterial color={n===pass.seat?'#ffcc45':'#273854'}/></mesh>)}
   </>}
   {i===10&&<mesh position-y={8}><sphereGeometry args={[5,24,16]}/><meshStandardMaterial color="#ff7545"/></mesh>}
  </group>
 </group>
}
