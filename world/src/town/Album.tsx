import {useState} from 'react';
import {alertTown} from './client';

function read(key:string):string[]{
  try{
    const cards=JSON.parse(localStorage.getItem(key)||'[]');
    return Array.isArray(cards)?cards.filter(c=>typeof c==='string'&&c.startsWith('data:image/jpeg;base64,')).slice(0,8):[];
  }catch{return []}
}

export function Album({id,card,open}:{id:string;card:string;open:(url:string)=>void}){
  const key='zity-album-'+id;
  const [cards,set]=useState(()=>read(key));
  function save(next:string[]){
    try{
      localStorage.setItem(key,JSON.stringify(next));
      set(next);
    }catch{alertTown('Device storage full. Download the postcard instead.')}
  }
  async function share(){
    try{
      const bytes=Uint8Array.from(atob(card.split(',')[1]),c=>c.charCodeAt(0));
      const files=[new File([bytes],'Sparkzz-Zity.jpg',{type:'image/jpeg'})];
      if(!navigator.canShare?.({files}))return alertTown('Download this postcard to share from your gallery.');
      await navigator.share({files,title:'Sparkzz Zity'});
    }catch(e){if((e as Error).name!=='AbortError')alertTown('Sharing unavailable on this device.')}
  }
  return <div className="es-box life">
    <b>Device album · {cards.length}/8</b>
    <small>Saved in this browser only. Anyone using this browser profile could access these photos.</small>
    {card&&<div className="es-row">
      <button disabled={cards.length>=8||cards.includes(card)} onClick={()=>save([card,...cards])}>Add to album</button>
      {navigator.canShare!==undefined&&<button onClick={share}>Share photo</button>}
    </div>}
    <div className="z-album">{cards.map((photo,i)=><div key={i}>
      <button aria-label={'View photo '+(i+1)} onClick={()=>open(photo)}><img src={photo} alt=""/></button>
      <button aria-label={'Delete photo '+(i+1)} onClick={()=>save(cards.filter(c=>c!==photo))}>Delete</button>
    </div>)}</div>
  </div>
}
