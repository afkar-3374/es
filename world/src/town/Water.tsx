import { townTime } from './client';
import { nearby } from './nearby';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { ripples } from '../world/ripples';
import { useQuality } from '../world/quality';
import { world } from '../world/state';
import { terrain, limit, step } from './island';
import { Toys } from './Toys';
import { palm } from './fairground';

const skip=()=>{};
const noise=`
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`;
function useTide(){
 const u=useMemo(()=>({tide:{value:0},haze:{value:new T.Color()},density:{value:0},wind:{value:0},time:{value:0},night:{value:0},rain:{value:0},sun:{value:new T.Vector3()}}),[]);
 useFrame(({clock,scene})=>{
  if(scene.fog instanceof T.FogExp2){
    u.haze.value.copy(scene.fog.color);
    u.density.value=scene.fog.density;
  }
  u.wind.value=Math.min(1,world.wind/35);
  u.time.value=clock.elapsedTime;
  u.tide.value=.18*Math.sin(townTime()/7200000*2*Math.PI);
  u.night.value=world.night;
  u.rain.value=world.rain;
  u.sun.value.copy(world.sunVector);
 });
 return u;
}
// This grid shares the exact shoreline triangles with the land. Only wet
// triangles and one ring of shallow water reach the GPU.
function seaFloor(){
 const coords:number[]=[], depth:number[]=[];
 const axis=[-4800,...Array.from({length:2*limit/step+1},(_,i)=>i*step-limit),4800];
 function face(x:number,z:number,x1:number,z1:number){
  const h=[terrain(x,z),terrain(x,z1),terrain(x1,z)];
  if(Math.min(...h)>=0)return;
  coords.push(x,0,z,x,0,z1,x1,0,z);
  depth.push(...h.map(v=>-v));
 }
 for(let i=1;i<axis.length;i++)for(let j=1;j<axis.length;j++){
   face(axis[i-1],axis[j-1],axis[i],axis[j]);
   face(axis[i],axis[j],axis[i-1],axis[j-1]);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 g.setAttribute('depthAt',new T.Float32BufferAttribute(depth,1));
 return g;
}
const seaVS=`
attribute float depthAt;
uniform float time,wind,tide;
varying vec3 point;
varying float depth;
void main(){
 depth=depthAt;
 vec3 p=position;
 float swell = sin(p.x*.108+p.z*.046-time*1.22)+.45*cos(p.z*.134-time*.92);
 p.y=min(-.035,-.66+tide+(.23+.18*wind)*swell);
 point=p;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const seaFS=`
uniform float time,night,rain;
uniform vec3 sun,haze;
uniform float wind,density;
${ripples}
varying vec3 point;
varying float depth;
${noise}
void main(){
 vec2 p=point.xz;
 vec3 view=normalize(cameraPosition-point);
 float dist=distance(point,cameraPosition);
 float t=time;
 float n=noise2(p*vec2(.38,.13)+vec2(-t*.54,t*.18));
 float chop=noise2(p*vec2(1.15,.53)-t*.41+n);
 float swell=sin(p.x*.108+p.y*.046-t*1.22);
 float slope=sin(p.x*1.25+p.y*.24-t*2.+n*4.);
 float close=1.-smoothstep(16.,54.,dist);
 float rings=rain>0. && close>0. ? impacts(p,t)*rain*close : 0.;
 float deep=smoothstep(0.,13.,depth+chop*.7);
 vec3 hue=mix(vec3(.018,.68,.54),vec3(.005,.155,.34),deep);
 vec2 tilt=vec2(.078*slope+.13*(n-.5)+.053*swell,(chop-.5)*.27+.04*cos(p.y*.134-t));
 vec3 normal=normalize(vec3(tilt.x*(1.+wind),1.,tilt.y*(1.+wind)));
 vec3 ray=refract(-view,normal,.7519);
 vec2 bed=p+ray.xz*clamp(depth,0.,6.)/max(.25,-ray.y);
 float light=sin(3.2*bed.x+n*5.+t)+cos(3.7*bed.y-chop*4.-t*.84);
 hue+=vec3(.15,.21,.12)*(1.-deep)*close*(1.-smoothstep(.0,.24,abs(light)));
 vec3 reflected=reflect(-view,normal);
 float fresnel=pow(1.-max(dot(normal,view),0.),3.);
 float dusk=1.-smoothstep(.0,.48,abs(sun.y));
 vec3 sky=mix(vec3(.35,.75,1.),vec3(1.,.49,.28),dusk);
 sky=mix(sky,vec3(.09,.34,.82),smoothstep(.04,.61,reflected.y));
 hue=mix(hue,sky,clamp(fresnel*.66,0.,1.));
 float shine=pow(max(0.,dot(reflected,normalize(vec3(sun.x,abs(sun.y),sun.z)))),90.);
 float wet=depth+point.y;
 float wash=wet+.28*(n-.5)+.17*sin(t*2.5+p.y*.68);
 float foam=1.-smoothstep(.06,.54,wash-.23*chop);
 float roll=sin(depth*2.45+t*2.2+n*1.7+p.y*.16);
 float breaker=smoothstep(.62,1.,roll)*(1.-smoothstep(1.,6.,depth));
 foam+=breaker*(.24+.76*chop);
 foam+=smoothstep(.86,1.,swell)*smoothstep(.67,.92,chop)*(.25+wind);
 hue+=vec3(.54,.66,.67)*rings;
 float glitter=smoothstep(.82,.99,chop)*smoothstep(.15,.84,n);
 hue+=vec3(.21,.3,.3)*(.25*slope+.25)*n;
 hue=mix(hue,vec3(.88,1.,.97),clamp(foam+glitter*.8,0.,1.));
 hue=mix(hue,vec3(.18,.32,.37),rain*.55);

 hue*=mix(vec3(1.),vec3(.07,.13,.27),night);
 if(distance(p,vec2(1480.,1700.))<150.){
 float strip=p.x-1480.+(chop-.5)*4.+slope*.48;
 float path=pow(.5+.5*cos(strip*.75),5.)*smoothstep(.21,.83,n);
 vec3 neon=mix(vec3(.02,.86,1.),vec3(1.,.05,.35),smoothstep(-.5,.5,sin(strip*.26)));
 hue=mix(hue,vec3(.085,.057,.39),.44)+path*neon*.72+vec3(.95,.38,.097)*exp(-abs(strip-38.)*.16)*chop;
 }
 hue+=mix(vec3(1.55,.94,.37),vec3(.28,.5,.8),night)*shine*(1.-rain*.85);
 hue=mix(hue,haze,1.-exp(-pow(dist*density,2.)));
 gl_FragColor=vec4(hue,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function Sea(){
 const geo=useMemo(seaFloor,[]);
  const updateRange=useMemo(()=>nearby(geo,1020),[geo]);
  useFrame(()=>updateRange(world.player.x,world.player.z));
 const uniforms=useTide();
 return <mesh name="Tidal water" geometry={geo} raycast={skip}><shaderMaterial vertexShader={seaVS} fragmentShader={seaFS} uniforms={uniforms}/></mesh>
}

const fallVS=`
uniform float time;
varying vec2 flow;
void main(){
 flow=uv;
 vec3 p=position;
 float d=1.-uv.y;
 p.z+=2.4*sqrt(d)+.15*sin(time*4.+p.x*2.-d*10.)+.36*cos(p.x*1.3);
 p.x+=.12*sin(6.*d-time*2.+p.x)+(uv.x-.5)*d*d*1.6;
 p.y+=.24*sin(p.x*1.6+time*1.34)*uv.y;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fallFS=`
uniform float time,night;
varying vec2 flow;
${noise}
void main(){
 float d=1.-flow.y;
 float travel=sqrt(d+.018)-time*.56;
 float surge=noise2(vec2(flow.x*8.,travel*3.));
 float cuts=noise2(vec2(flow.x*19.,time*.7));
 float strand=noise2(vec2(flow.x*56.+cuts,travel*5.));
 float thread=noise2(vec2(flow.x*120.,travel*14.));
 vec3 col=mix(vec3(.008,.16,.39),vec3(.16,.81,.92),strand*.57+thread*.23+surge*.2);
 float white=smoothstep(.58,.84,thread*.32+strand*.43+cuts*.35)+pow(d,4.)*.94+pow(flow.y,14.);
 col*=.72+.42*surge;
 col=mix(col,vec3(.92,1.,1.),clamp(white,0.,1.));
 gl_FragColor=vec4(col*mix(vec3(1.),vec3(.19,.46,.62),night),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const poolFS=`
${ripples}
uniform float time,night,rain;
varying vec2 flow;
${noise}
void main(){
 vec2 p=flow*2.-1.;
 float n=noise2(p*vec2(17.,32.)+time*.7);
 float d=length((p-vec2(0.,.30))*vec2(.63,1.));
 float wave=sin(56.*d-5.*time+2.6*n);
 float reflection=1.-smoothstep(.23,.52,abs(p.x+.18*(n-.5)));
 float streak=noise2(vec2(p.x*32.+n,p.y*86.-time*2.8+wave*.33));
 float foam=(1.-smoothstep(.12,.38,d))+.46*smoothstep(.86,1.,wave)+smoothstep(.92,1.,length(p))*.7;
 vec3 col=mix(vec3(.005,.34,.52),vec3(.02,.82,.68),n*.46+length(p)*.57);
 col=mix(col,vec3(.62,.94,1.),reflection*streak*.62);
 if(rain>0.) foam+=rain*impacts(p*vec2(15.,12.3),time);
 gl_FragColor=vec4(mix(col,vec3(.88,1.,1.),min(foam,1.))*mix(vec3(1.),vec3(.09,.28,.48),night),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
// A shallow channel carries the outflow west below the rock garden.
const streamVS=`
 varying vec2 channel;
 void main(){
  channel=uv;
  vec3 p=position;
  p.y+=1.45*sin(uv.x*8.)+.54*cos(uv.x*15.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`;
const streamFS=`
 uniform float time,night;
 varying vec2 channel;
 ${noise}
 void main(){
  float bank=abs(channel.y*2.-1.);
  float eddy=noise2(channel*vec2(8.,5.)+vec2(.39*time,0.));
  float along=channel.x*10.+time*.93+eddy;
  float ripple=noise2(vec2(along,channel.y*31.));
  vec3 hue=mix(vec3(.018,.24,.28),vec3(.13,.6,.56),ripple);
  float foam=smoothstep(.77,1.,bank+eddy*.14)+smoothstep(.75,1.,ripple);
  hue=mix(hue,vec3(.79,.98,1.),clamp(foam,0.,1.));
  gl_FragColor=vec4(hue*(1.-.78*night),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
function gorge(){
 const b=new Toys();
 for(let i=-6;i<=6;i++){
   const x=i*4.7, h=14+Math.sin(i*8)*2+Math.abs(i)*1.2, z=-39+Math.abs(i)*1.6;
   b.puff('#394d64',x,4,z-3,7,h*.66,7);
   b.drum(i%2?'#42566a':'#576d78',x,h*.5,z,5,h,.77,7);
   b.puff('#27855e',x,h,z,4.9,1.6,4.2);
   for(let k=0;k<4;k++)b.puff(k%2?'#50ac55':'#94c94d',x-3+k*1.8,h+.83,z+1,1.65,1.22,1.88);
   if(Math.abs(i)>2){
     b.puff('#344b5e',x*.83,2,z+5,5,6+Math.abs(i),5);
     palm(b,x*.81,z+9,8+Math.abs(i));
   }
 }
 for(const side of [-1,1]){
   for(let j=0;j<9;j++){
     const x=side*(10+j*.97),z=-26+1.75*j;
     b.puff(j%2?'#4b7075':'#637880',x,.38,z,2.15,1.1+j*.12,2.3);
     b.puff('#429548',x,1.22+j*.1,z,1.7,.72,1.33);
     for(let k=0;k<4;k++)b.puff(k%2?'#ff7764':'#ffdc55',x+Math.sin(k)*.95,1.87+j*.1,z+Math.cos(k),.24);
   }
 }
 for(let i=0;i<24;i++){
   const u=i/23,x=-37+28*u,z=-20-1.45*Math.sin(u*8)-.54*Math.cos(u*15);
   for(const side of [-1,1])b.puff(i%2?'#466451':'#5e8054',x,.11,z+side*2.38,1.28,.48,.94);
   if(i<3)b.puff('#507665',x,.15,z,1.64,.72,2.82);
 }
 for(let i=-14;i<=14;i++)b.puff('#d3ffff',i*.52,.48,-27+Math.sin(i*29)*.8,.88,.66+.42*Math.sin(i*5),1.15);
 return b.bake();
}
// One batch of translucent spray, rising and spreading from the impact line.
function Mist({ uniforms }: { uniforms: ReturnType<typeof useTide> }) {
 const { level }=useQuality();
 const seeds=useMemo(()=>{
   const data=new Float32Array(72*3);
   for(let i=0;i<72;i++) data.set([i*.618%1,i*.237%1,i*.417%1],i*3);
   return data;
 },[]);
 return <points name="Falls mist" frustumCulled={false} raycast={skip}>
   <bufferGeometry drawRange={{start:0,count:[26,48,72][level]}}>
     <bufferAttribute attach="attributes-position" args={[seeds,3]}/>
   </bufferGeometry>
   <shaderMaterial transparent depthWrite={false} uniforms={uniforms} vertexShader={`
     uniform float time,wind;
     varying float fade;
     void main(){
       float t=fract(position.z+time*(.29+position.y*.19));
       vec3 p=vec3(position.x*15.-7.5+t*(wind*4.+sin(position.z*29.)),
         .6+t*(2.+position.y*2.5),-26.+t*(2.+position.y*4.));
       vec4 eye=modelViewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*eye;
       gl_PointSize=clamp((540.+1350.*t)/max(1.,-eye.z),1.,115.);
       fade=sin(t*3.14159);
     }`} fragmentShader={`
       uniform float night;
       varying float fade;
       void main(){
         float alpha=(1.-smoothstep(.04,.5,length(gl_PointCoord-.5)))*fade*.26;
         gl_FragColor=vec4(vec3(.72,.96,1.)*(1.-night*.68),alpha);
         #include <colorspace_fragment>
       }`}/>
 </points>
}
export function Falls(){
 const {level}=useQuality();
 const count=[64,100,140][level];
 const uniforms=useTide(), rocks=useMemo(gorge,[]);
 const spray=useRef<T.InstancedMesh>(null);
 const drop=useMemo(()=>new T.Object3D(),[]);
 useFrame(({clock})=>{
   if(!spray.current)return;
   for(let i=0;i<count;i++){
     const life=(clock.elapsedTime*(.76+.24*Math.cos(i))+i*.618)%1;
     drop.position.set(7*Math.sin(i*27)+life*Math.sin(i)*2,.42+life*(1-life)*(4+9*Math.sin(i*3)**2),-27+life*(2+3*Math.cos(i)**2));
     drop.scale.setScalar((.065+.15*Math.sin(i*4)**2)*(1-life*.72));drop.updateMatrix();spray.current.setMatrixAt(i,drop.matrix);
   }
   spray.current.instanceMatrix.needsUpdate=true;
 });
 return <group name="Crystal Falls cascade">
   <mesh geometry={rocks} castShadow receiveShadow><meshLambertMaterial vertexColors/></mesh>
   {[-1,0,1].map(i=><mesh key={i} name="Cascade" position={[i*5.1,7.6,-30+Math.abs(i)*.52]} scale={[1,1-Math.abs(i)*.065,1]}>
    <planeGeometry args={[i?4.6:5.3,15.5,28,32]}/>
    <shaderMaterial uniforms={uniforms} vertexShader={fallVS} fragmentShader={fallFS} side={T.DoubleSide}/>
   </mesh>)}
   <mesh name="Cascade river" position={[-23,.12,-20]} rotation-x={-Math.PI/2} raycast={skip}>
     <planeGeometry args={[28,4.8,48,1]}/>
     <shaderMaterial uniforms={uniforms} vertexShader={streamVS} fragmentShader={streamFS}/>
   </mesh>
   <mesh name="Plunge pool" position={[0,.14,-23]} rotation-x={-Math.PI/2} scale={[1,.82,1]}>
    <circleGeometry args={[15,64]}/><shaderMaterial uniforms={uniforms} vertexShader="varying vec2 flow;void main(){flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}" fragmentShader={poolFS}/>
   </mesh>
   <Mist uniforms={uniforms}/>
   <instancedMesh count={count} ref={spray} args={[undefined,undefined,140]} frustumCulled={false} raycast={skip}>
    <icosahedronGeometry args={[1,0]}/><meshLambertMaterial color="#e7ffff"/>
   </instancedMesh>
 </group>
}
