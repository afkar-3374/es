import * as T from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Lamp, type VirtualLight } from '../world/Lamps';
import { world } from '../world/state';
import { signalLamp } from './island';

export type RoadLamp = { x:number; y:number; z:number; covered:boolean };
export type SignalHead = { x:number; y:number; z:number; yaw:number; phase:number; period:number };

// Only submit the four closest fixtures to the existing shared point-light pool.
export function StreetLights({ sites }: { sites: RoadLamp[] }) {
  const refs = useRef<(VirtualLight|null)[]>([]);
  const scratch = useMemo(()=>({near:[] as RoadLamp[], last:-1, origin:new T.Vector3()}),[]);
  useFrame(({camera,clock})=>{
    if(clock.elapsedTime-scratch.last<.2 && scratch.origin.distanceToSquared(camera.position)<16) return;
    scratch.last=clock.elapsedTime;
    scratch.origin.copy(camera.position);
    const {x,y,z}=camera.position;
    const distance=(l:RoadLamp)=>(l.x-x)**2+(l.y-y)**2+(l.z-z)**2;
    const near=scratch.near;
    near.length=0;
    for(const l of sites) {
      if(!l.covered && world.night<.01 && world.rain<.2)continue;
      if(Math.abs(l.x-x)<36 && Math.abs(l.z-z)<36 && distance(l)<36**2)near.push(l);
    }
    near.sort((a,b)=>distance(a)-distance(b));
    refs.current.forEach((light,i)=>{
      if(!light)return;
      const site=near[i];
      if(!site){light.intensity=0;return;}
      light.position.set(site.x,site.y,site.z);
      light.color.set(site.covered?'#a8edff':'#ffe2a8');
      light.intensity=site.covered?74:(105+26*world.wet)*Math.max(world.night,world.rain*.52);
    });
  },-1);
  return <group name="Streetlight pool">
    {[0,1,2,3].map(i=><Lamp key={i} ref={l=>{refs.current[i]=l;}} position={[0,-100,0]} intensity={0} distance={22}/>)}
  </group>;
}

const active = ['#39ff98','#ffbb28','#ff3947'].map(c=>new T.Color(c));
const dark = new T.Color('#182332');

// All three lenses stay visible. Only the instance colours change at a phase boundary.
export function Signals({heads}:{heads:SignalHead[]}) {
  // Separate junction clusters so Three tests their bounds independently in
  // the main view, mirrors and photo camera. No per-frame CPU lens filtering.
  const clusters=useMemo(()=>{
    const cells=new Map<string,SignalHead[]>();
    for(const h of heads){
      const key=Math.round(h.x/200)+','+Math.round(h.z/200);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key)!.push(h);
    }
    return [...cells.values()];
  },[heads]);
  return <>{clusters.map((group,i)=><Lenses key={i} heads={group}/>)}</>;
}
function Lenses({heads}:{heads:SignalHead[]}){
  const mesh=useRef<T.InstancedMesh>(null);
  const last=useRef(-1);
  const matrices=useMemo(()=>{
    const m=new T.Object3D();
    return heads.flatMap(h=>[0,1,2].map(i=>{
      m.position.set(h.x,h.y+(i-1)*.58,h.z);
      m.rotation.y=h.yaw;
      m.scale.set(.26,.26,.095);
      m.updateMatrix();
      return m.matrix.clone();
    }));
  },[heads]);
  useFrame(()=>{
    const lenses=mesh.current;
    const second=Math.floor(Date.now()/1000);
    if(!lenses||second===last.current)return;
    if(last.current<0){
      matrices.forEach((m,i)=>lenses.setMatrixAt(i,m));
      lenses.instanceMatrix.needsUpdate=true;
      lenses.computeBoundingSphere();
    }
    last.current=second;
    heads.forEach(({phase,period},i)=>{
      const lit=signalLamp(second,phase,period);
      for(let j=0;j<3;j++)lenses.setColorAt(i*3+j,j===lit?active[j]:dark);
    });
    if(lenses.instanceColor)lenses.instanceColor.needsUpdate=true;
  });
  return <instancedMesh frustumCulled name="Junction lenses" ref={mesh} args={[undefined,undefined,matrices.length]} raycast={()=>{}}>
    <sphereGeometry args={[1,8,5]}/><meshBasicMaterial/>
  </instancedMesh>;
}
