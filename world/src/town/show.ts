// Winter weekends and the turn of the year use the island clock (IST).
export function show(now:number){
 const local=new Date(now+19800000);
 const winter=(local.getUTCMonth()===11&&local.getUTCDate()>=20)||(local.getUTCMonth()===0&&local.getUTCDate()<=7);
 const gap=(winter?15:60)*60000;
 const start=now-(now+19800000)%gap;
 return {start,active:now-start<120000,next:start+gap,title:winter?'Winter lights':'Sky parade'};
}
