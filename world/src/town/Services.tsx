import {useMemo,useState} from 'react';
import {CuboidCollider} from '@react-three/rapier';
import {action,phone,useTown} from './client';
import {site,ground} from './island';
import {travel} from './travel';
import {Board} from './Bay';
import {Toys} from './Toys';
import {cafe} from './Decor';
import shops from './services.json';

const paints=['#14645f','#b94345','#684aab','#176797','#ac4b27'];
export function Services({target}:{target?:string}){
 const [index,pick]=useState(target?Number(target):-1);
 const shop=shops[index],p=useTown().me!;
 if(!shop)return <><h2>Open across Zity</h2><div className="es-grid">{shops.map((s,i)=>
  <button key={s.name} onClick={()=>pick(i)}><span>{s.icon}</span>{s.name}<small>{site(s.district).name}</small></button>)}</div></>;
 return <>
  <div className="es-card" style={{background:paints[index%5]}}>
   <small>{site(shop.district).name} · OPEN 24 HOURS</small>
   <h2>{shop.icon} {shop.name}</h2>{p.coins} coins · {p.items[shop.item]||0} in stock
  </div>
  <button className="primary" disabled={p.coins<shop.cost} onClick={()=>action('buy',{item:shop.item},shop.item+' collected')}>Buy {shop.item} · {shop.cost}</button>
  {shop.name==='Spark Stay'&&<button onClick={()=>phone('Zity Life',undefined,'Home')}>Book a suite</button>}
  <button onClick={()=>travel(shop.x,shop.z+2)}>Visit counter</button>
  {shop.name==='Spark Cinema'?<button onClick={()=>phone('Play',undefined,'Cinema')}>Watch screening</button>:<button onClick={()=>phone(shop.app)}>Open {shop.app}</button>}
  <button onClick={()=>pick(-1)}>All services</button>
 </>;
}
export function ServiceStreet({active}:{active:string}){
 const loaded=active.split(',');
 const town=useTown();
 return <>{loaded.includes("market")&&town.businesses.filter(b=>b.until>Date.now()).map(b=><Stall key={b.by} title={b.title} design={b.design} index={b.slot}/>)}{shops.map((s,i)=>loaded.includes(s.district)&&<Store key={s.name} index={i}/>)}</>;
}
function Store({index}:{index:number}){
 const s=shops[index],accent=paints[index%5];
 const open=()=>phone('Services',undefined,String(index));
 const geometry=useMemo(()=>{
  const b=new Toys(),cream='#fff2d5',dark='#152940';
  b.box('#dbb080',0,.03,0,10,.06,8);
  b.box(cream,0,2,-4,10,4,.2);
  b.box(accent,0,4.1,0,10.5,.3,9);
  b.box(accent,0,.55,-1,5,1.1,1);
  b.box(cream,0,1.15,-1,5.3,.1,1.2);
  b.box(dark,1.7,1.42,-1,.7,.52,.22);
  for(const side of [-1,1]){
   b.box(cream,side*5,2,0,.2,4,8);
   b.box(accent,side*4.8,2,4,.4,4,.4);
   for(let level=1;level<=3;level++){
    b.box(dark,side*4.45,level,0,1,.1,6);
    for(let j=-3;j<=3;j++)b.box(paints[(j+index+level+5)%5],side*4.45,level+.27,j*.83,.54,.44,.57);
   }
   b.drum('#ffd567',side*2,3.7,1,.38,.3);
  }
  for(let i=-5;i<=5;i++)b.box(i%2?cream:accent,i*.9,3.5,4.3,.9,.28,1.6);
  if(s.name==='Spark Café')cafe(b);
  return b.packed();
 },[accent,index]);
 return <group name={s.name} position={[s.x,ground(s.x,s.z),s.z]}>
  <mesh geometry={geometry} castShadow receiveShadow><meshLambertMaterial vertexColors/></mesh>
  <Board at={[0,4.8,4]} title={s.name} sub={site(s.district).name} w={7} use={open}/>
  <Board at={[0,2,-.96]} title={s.item} sub={'SELF SERVICE • '+s.cost+' COINS'} w={2.9} use={open}/>
  {s.name==='Spark Café'&&[-1,1].map(side=><CuboidCollider key={'table'+side} args={[.77,.47,1.52]} position={[side*2.65,.47,2.28]}/>)}
  <CuboidCollider args={[5,2,.1]} position={[0,2,-4]}/>
  <CuboidCollider args={[2.55,.58,.5]} position={[0,.58,-1]}/>
  {[-1,1].map(k=><CuboidCollider key={k} args={[.56,2,4]} position={[4.5*k,2,0]}/>)}
 </group>;
}

function Stall({title,design,index}:{title:string;design:string;index:number}){
 const geo=useMemo(()=>{
  const b=new Toys(),c=design==='Bakery'?'#c35232':design==='Gallery'?'#25658a':'#8650ac';
  b.box(c,0,2,-5,10,4,.3);
  b.box(c,0,4,0,10,.3,10);
  for(const x of [-4,4])b.box(c,x,2,3,.25,4,.25);
  b.box('#e7bb87',0,.57,-2,6,1.14,1);
  for(let i=-2;i<=2;i++){
   if(design==='Bakery')b.puff('#ffb54a',i,1.3,-2,.43,.22,.3,true);
   if(design==='Gallery')b.box(paints[i+2],i*1.7,2,-4.7,1.4,2,.2);
   if(design==='Boutique'){b.box(paints[i+2],i*1.5,2,-4,.75,1.3,.2);b.box(paints[i+2],i*1.5,2.45,-4,1.25,.35,.2)}
  }
  return b.packed();
 },[design]);
 return <group position={[-730+index%8*14,0,113+Math.floor(index/8)*14]}>
  <mesh geometry={geo}><meshLambertMaterial vertexColors/></mesh>
  <Board at={[0,2,-1.4]} title={title} sub={design} use={()=>phone('Market')}/>
 </group>
}
