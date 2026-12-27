import {net,peers,isOnline,onlinePlayers} from '../net/net';
import {scene,town,alertTown} from './client';
import {travel} from './travel';
import {dry,limit} from './island';
import {world} from '../world/state';
import {ui} from '../world/interact';

export type Invite={from:string;token:string;expires:number};
const requests=new Map<string,Invite>();
const cooldown=new Map<string,number>();
let pending:Invite|undefined;
function allowed(id:string){
 const p=town().me;
 return !scene.room && !scene.preview && !p?.block.includes(id)&&!p?.mute.includes(id)&&isOnline(id)&&onlinePlayers().some(v=>v.id===id);
}
export function currentRequests(){
 const now=performance.now();
 for(const [id,r] of requests)if(r.expires<now||!allowed(id))requests.delete(id);
 if(pending&&(pending.expires<now||!allowed(pending.from)))pending=undefined;
 return [...requests.values()];
}
export const waitingFor=()=>pending?.from;
function land(x:number,z:number){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.max(Math.abs(x),Math.abs(z))>limit-5)return;
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,xx=x+2.6*Math.sin(angle),zz=z+2.6*Math.cos(angle);
   if(dry(xx,zz)){void travel(xx,zz,0,undefined,angle);return;}
 }
 alertTown('No dry landing here. Try again on shore.');
}
export function findPlayer(id:string){
 if(!allowed(id))return alertTown('Player unavailable.');
 const peer=peers.get(id);
 if(peer&&!peer.room&&performance.now()-peer.heard<5500&&(peer.shared||Math.hypot(world.player.x-peer.x,world.player.z-peer.z)<=50)){
   pending=undefined;
   return land(peer.x,peer.z);
 }
 if(pending?.from===id){pending=undefined;return}
 const token=crypto.randomUUID();
 if(net.direct(id,{kind:'meet-request',token})){
   pending={from:id,token,expires:performance.now()+30000};
   alertTown('Asked to join. Stay on Players for up to 30 seconds.');
 }
}
export function respond(id:string,accept:boolean){
 const r=requests.get(id);
 requests.delete(id);
 if(!r||!allowed(id)||r.expires<performance.now())return;
 const p=world.player;
 net.direct(id,{kind:'meet-reply',token:r.token,...(accept?{x:Math.round(p.x),z:Math.round(p.z)}:{})});
}
export function cancelFind(){pending=undefined}
export function receiveMeet(from:string,data:Record<string,unknown>){
 const {kind,token}=data;
 if(!allowed(from)||typeof token!=='string'||token.length!==36)return;
 const now=performance.now();
 if(kind==='meet-request'){
   currentRequests();
   for(const [id,when] of cooldown)if(when<now)cooldown.delete(id);
   if(cooldown.has(from)||requests.size>=4)return;
   cooldown.set(from,now+30000);
   requests.set(from,{from,token,expires:now+30000});
   ui.toast('Meet request · Open Players to respond');
 }else if(kind==='meet-reply'&&pending?.from===from&&pending.token===token&&pending.expires>now){
   pending=undefined;
   if(!scene.phone)return;
   if(typeof data.x==='number'&&typeof data.z==='number')land(data.x,data.z);
   else alertTown('Visit declined.');
 }
}
