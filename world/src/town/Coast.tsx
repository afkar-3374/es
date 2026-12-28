import {useMemo,useRef,useState,useEffect} from 'react';
import {useFrame} from '@react-three/fiber';
import {CuboidCollider,RigidBody} from '@react-three/rapier';
import type {Group} from 'three';
import {world} from '../world/state';
import {scene,phone} from './client';
import {Toys} from './Toys';
import {palm} from './fairground';
import {DistrictFinish} from './Surfaces';
import {Board} from './Bay';
import {offshore} from './island';
import {go} from './zityLayout';
import {Citizens} from './Community';

const ivory='#fff1d6',glass='#20628a',sun='#ffcb78',ice='#58e3e7',rose='#ff64cf';
const themes=[
 {base:'#28476a',trim:ice,roof:'#167b9c',action:'Camera',sign:'Skyline photos'},
 {base:'#c05b40',trim:sun,roof:'#9c3528',action:'Locals',sign:'Meet the locals'},
 {base:'#553f90',trim:rose,roof:'#704cc7',action:'Play',sign:'Arcade'}
];
function build(n:number){
 const b=new Toys();
 const boxes:[number,number,number,number,number,number][]=[];
 const {base,trim,roof}=themes[n];
 const solid=(c:string,x:number,z:number,w:number,h:number,d:number)=>{
   b.box(c,x,h/2,z,w,h,d);boxes.push([x,h/2,z,w/2,h/2,d/2]);
 };
 // A pedestrian avenue leading into a public square with a clear central lane.
 b.box('#f3ceaa',0,.012,0,47,.024,221);
 b.box('#efae85',0,.011,-32,235,.022,28);
 for(let i=-8;i<=8;i++)for(const side of [-1,1]){
   b.box(ivory,side*9,.034,i*12,1,.025,11.8);
   b.box(trim,side*10,.038,i*12,.17,.02,11.98);
   if(i!==-3)palm(b,side*15,i*12,5+i%3);
   if(i%2===0){
     b.drum(glass,side*11,2,i*12,0.09,4);
     b.puff(sun,side*11,4,i*12,.32,.52,.32,true);
   }
 }
 for(const side of [-1,1])for(let i=0;i<9;i++){
   const x=side*(30+5*(i%2)),z=96-i*24;
   if(i===5||i===6)continue;
   const levels=n===0?5+(i*7+(side+1)*3)%11:n===1?2+i%2:4+i%5;
   const h=levels*3.5;
   solid(i%2===0?base:ivory,x,z,15,h,17);
   for(let j=0;j<levels;j++){
     const y=j*3.5+1.7;
     b.box(glass,x,y,z,15.25,2.35,17.2);
     b.box(n===1?roof:trim,x,y+1.28,z,16,.23,18);
     for(let k=-2;k<=2;k++){
       b.box((j+i+k)%3?glass:sun,x-side*7.67,y,z+k*3,.12,1.84,2.35);
       b.box(ivory,x-side*7.74,y,z+k*3-1.37,.2,2.6,.19);
     }
   }
   if(n===1){
     for(const dir of [-1,1])b.box(roof,x+dir*4.5,h+1,z,10.3,.48,20,0,0,-dir*.42);
   }else{
     b.box(roof,x,h+1,z,10,2,11);
     b.drum(ivory,x,h+3,z,.16,5);
     b.puff(trim,x,h+5.5,z,.36);
   }
   b.box(roof,x-side*8,3,z,3,.3,6);
   b.box('#172f48',x-side*7.9,1.4,z,.26,2.8,3);
 }
 // Distinct silhouettes: a twin spire, striped lighthouse and orbital gate.
 if(n===0){
   for(const side of [-1,1]){
     for(let j=0;j<6;j++){
       const w=16-j*1.6;
       b.box(base,side*12,j*10+5,-70,w,10,w);
       for(let i=0;i<4;i++)b.box(ice,side*12,j*10+2.4*i+1,-70,w+.3,.38,w+.3);
     }
     boxes.push([side*12,30,-70,8,30,8]);
   }
   b.box(ivory,0,29,-70,24,4,6);
   b.box(ice,0,29,-66.95,24,2,.1);
 }else if(n===1){
   for(let j=0;j<7;j++)b.drum(j%2?ivory:roof,0,2+j*4,-70,6-j*.45,4,.93,24);
   b.drum(glass,0,28,-70,5,1);b.drum(sun,0,30,-70,3,3);
   b.drum(roof,0,33,-70,4,3,0,24);
   boxes.push([0,15,-70,5,15,5]);
 }else{
   for(let j=0;j<4;j++){
     const z=-25-18*j;
     for(let k=0;k<20;k++){
       const a=k*Math.PI/20,c=(k+1)*Math.PI/20;
       b.bar(k%2?trim:ice,[13*Math.cos(a),13*Math.sin(a),z],[13*Math.cos(c),13*Math.sin(c),z],.46);
     }
   }
 }
 // Inlaid walk, low gardens and strings of lanterns. All static detail is
 // merged with the buildings so it doesn't add a draw call per lamp or leaf.
 const paving=['#829faf','#ca8761','#756591'][n];
 b.box(paving,0,.035,-33,8.4,.02,114);
 for(let row=0;row<44;row++){
   const z=18-row*2.45;
   for(let col=-1;col<=1;col++){
     b.box((row+col)%2?'#f1dcb8':'#ffeccc',col*2.38,.054,z,2.33,.02,2.4);
   }
   for(const s of [-1,1])b.box(trim,s*3.88,.055,z,.14,.02,2.38);
 }
 for(const s of [-1,1]){
   const x=5.8*s;
   b.box(glass,x,.84,-3.35,.2,1.68,.2);
   b.box(ivory,x,.16,-3.35,.52,.32,.52);
   for(let j=0;j<7;j++){
     const z=-10-j*10;
     solid(paving,x,z,2.1,.51,5.9);
     b.box(ivory,x,.55,z,2.26,.14,6.05);
     for(let k=0;k<5;k++){
       b.puff(k%2?'#16876a':'#549351',x,.88,z+k-2,.99,.64,.91);
       for(let m=0;m<3;m++){
         b.puff([rose,sun,ivory][(j+m+k)%3],x+Math.cos(m*2)*.49,1.31,z+k-2+Math.sin(m*2)*.39,.16,.16,.16);
       }
     }
     if(j%2===0){
       b.drum(base,x,3.5,z,.13,7);
       b.drum(sun,x,7,z,.34,.74);
       b.drum(roof,x,7.5,z,.56,.4,0);
     }
   }
   for(let j=0;j<5;j++){
     const z=-7-16*j;
     const x=s*10;
     solid(roof,x,z,3.6,1.12,6.4);
     for(const dz of [-2.9,2.9])b.drum(base,x,2.35,z+dz,.1,3);
     for(let k=-4;k<=4;k++){
       const c=k%2?ivory:roof;
       b.box(c,x,3.42,z+k*.75,5,.22,.75,0,0,s*.16);
       b.box(c,x-s*2.44,2.88,z+k*.75,.12,.43,.75);
       b.puff([sun,'#ff7246','#6fbd59'][j%3],x-s*1.1,1.28,z+k*.59,.39,.26,.3);
     }
   }
 }
 for(let i=0;i<4;i++){
   const z=-10-i*20;
   const height=(x:number)=>5.1+x*x*.05;
   for(let k=0;k<16;k++){
     const x=-5.8+k*.725;
     b.bar(base,[x,height(x),z],[x+.725,height(x+.725),z],.032);
     if(k%2){
       b.drum(base,x,height(x)-.18,z,.024,.36);
       b.puff(k%4===1?sun:trim,x,height(x)-.54,z,.23,.3,.23,true);
     }
   }
 }
 for(let i=0;i<38;i++){
   const a=i*2*Math.PI/38;
   palm(b,123*Math.cos(a),123*Math.sin(a),7+i%4);
 }
 return {geo:b.packed({[sun]:1.5,[ice]:1.15,[rose]:1.25}),boxes};
}
function Promenade({n}:{n:number}){
 const d=offshore[n],t=themes[n];
 const {geo,boxes}=useMemo(()=>build(n),[n]);
 useEffect(()=>()=>geo.dispose(),[geo]);
 const sculpture=useRef<Group>(null);
 useFrame((_,dt)=>{if(sculpture.current)sculpture.current.rotation.y+=dt*.55});
 return <><group name={d.name} position={[d.x,0,d.z]}>
   <mesh geometry={geo} receiveShadow castShadow><DistrictFinish/></mesh>
   <RigidBody type="fixed" colliders={false}>
    {boxes.map(([x,y,z,a,b,c],i)=><CuboidCollider key={i} position={[x,y,z]} args={[a,b,c]}/>)}
   </RigidBody>
   <group ref={sculpture} position={[0,13,-48]}>
    {[0,1,2].map(i=><mesh key={i} rotation={[.65*i,i*.72,0]}><torusGeometry args={[2.4,.085,6,40]}/><meshStandardMaterial color={t.trim} emissive={t.trim} emissiveIntensity={.65}/></mesh>)}
    <mesh><octahedronGeometry args={[1.25]}/><meshStandardMaterial color={ivory} roughness={.22}/></mesh>
   </group>
   <Board at={[-5.8,2.68,-3.33]} title={d.name} sub={t.sign} use={()=>phone(t.action)} w={3.6}/>
   <Board at={[-5.8,1.55,-3.33]} title="Next island" sub={offshore[(n+1)%3].name} use={()=>go(offshore[(n+1)%3].id)} w={3.6}/>
   <Board at={[5.8,1.55,-3.33]} title="Mainland" sub="Zity Central" use={()=>go('central')} w={3.6}/>
 </group><Citizens active={d.id}/></>
}
export function Coast(){
 const [index,set]=useState(-1);
 useFrame(()=>{
   const p=world.dismountAt??world.player;
   const next=scene.room?-1:offshore.findIndex((d,i)=>Math.hypot(d.x-p.x,d.z-p.z)<(index===i?410:360));
   if(next!==index)set(next);
 });
 return index<0||offshore[index].id==='aurora'?null:<Promenade key={index} n={index}/>;
}
