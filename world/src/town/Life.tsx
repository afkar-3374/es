import { useState,useEffect } from 'react';
import { action,catalog,phone,townTime,useTown,type House } from './client';
import './life.css';

export function RoomStudio({h}:{h:House}){
 return <details className="es-box life">
  <summary>Arrange furniture · shared with roommates</summary>
  <p>Choose a piece for each corner. Everyone with a house key can rearrange the room.</p>
  {['Reading','Window','Hall'].map(slot=><label key={slot}>{slot}
    <select value={h.corners?.[slot]||'Empty'} onChange={e=>action('roomCorner',{plot:h.plot,slot,furniture:e.target.value},'Room updated')}>
      {['Empty','Bookcase','Planter','Floor lamp','Side table'].map(f=><option key={f}>{f}</option>)}
    </select>
  </label>)}
 </details>
}

type Product=keyof typeof catalog.products;
export function Basket(){
 const me=useTown().me!;
 const [cart,set]=useState<Partial<Record<Product,number>>>({});
 const [pending,lock]=useState(false);
 const [filter,search]=useState('');
 const items=Object.keys(catalog.products) as Product[];
 const lines=items.filter(k=>cart[k]).map(item=>({item,qty:cart[item]!}));
 const total=lines.reduce((v,l)=>v+l.qty*catalog.products[l.item],0);
 function change(item:Product,d:number){set(c=>({...c,[item]:Math.min(10,Math.max(0,(c[item]||0)+d))}))}
 return <details className="es-box life">
  <summary>Shopping cart · {lines.reduce((a,l)=>a+l.qty,0)} items</summary>
  <input placeholder="Find groceries or supplies" aria-label="Find products" value={filter} onChange={e=>search(e.target.value)}/>
  <div className="basket-list">
  {items.filter(k=>k.toLowerCase().includes(filter.trim().toLowerCase())).map(k=><div key={k}>
    <span>{k} · ⚡ {catalog.products[k]}</span>
    <button disabled={pending||!cart[k]} aria-label={'Remove '+k} onClick={()=>change(k,-1)}>−</button>
    <b>{cart[k]||0}</b>
    <button disabled={pending||cart[k]===10} aria-label={'Add '+k} onClick={()=>change(k,1)}>+</button>
  </div>)}
  </div>
  <small>{lines.map(l=>l.qty+' × '+l.item).join(' · ')||'Add up to ten of each product.'}</small>
  <button className="primary" disabled={pending||!total||total>me.coins} onClick={async()=>{
    lock(true);
    try{if(await action('checkout',{lines,total},'Added to your stock'))set({})}finally{lock(false)}
  }}>Checkout · ⚡ {total}</button>
  {total>me.coins&&<small>Need {total-me.coins} more coins.</small>}
 </details>
}

export function Daily(){
 const p=useTown().me;
 const [day,tick]=useState(()=>Math.floor((townTime()+19800000)/86400000));
 useEffect(()=>{const id=setInterval(()=>tick(Math.floor((townTime()+19800000)/86400000)),5000);return()=>clearInterval(id)},[]);
 if(!p)return null;
 const daily=p.daily;
 const current=daily?.day===day?daily:undefined;
 const n=current?.games.length||0;
 const streak=current?.streak??(daily?.day===day-1&&daily.claimed?daily.streak:0);
 return <section className="es-box life">
  <strong>Daily double · {streak} day streak</strong>
  <small>Score in two different games by midnight IST. Every seventh day earns a pearl.</small>
  <progress max="2" value={Math.min(n,2)} aria-label="Games scored"/>
  <small>{current?.games.join(' · ')||'0 of 2 completed'}</small>
  {current?.claimed?<b>✓ Collected today</b>:n>=2?<button className="primary" onClick={()=>action('dailyPrize',{},'Daily prize collected')}>Claim ⚡ {15+5*Math.min(7,streak+1)}</button>:
  <div className="es-row">{['Treasure hunt','Football','Fishing'].filter(k=>!current?.games.includes(k)).map(k=><button key={k} onClick={()=>phone('Play',undefined,k)}>{k}</button>)}</div>}
 </section>
}
