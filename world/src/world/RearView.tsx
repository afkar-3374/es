import {useMemo} from 'react';
import {useFrame} from '@react-three/fiber';
import {PerspectiveCamera,Vector4} from 'three';
import {world} from './state';
import {ride} from './ride';
import {SPECS} from './vehicleModels';

// A small scissored pass before the main camera. Never render a second full frame.
export function RearView(){
  const rear = useMemo(()=>({
    camera:new PerspectiveCamera(36, 3.6, .12, 130),
    viewport:new Vector4(), scissor:new Vector4(), next:0
  }),[]);
  useFrame(({gl,scene})=>{
    const car=world.vehicle;
    if(!car?.ridden || ride.view!=='seat' || document.hidden || performance.now()<rear.next)return;
    const canvas=document.getElementById('rear-view') as HTMLCanvasElement|null;
    const ctx=canvas?.getContext('2d');
    if(!ctx || !canvas)return;
    rear.next=performance.now()+135;
    const {camera,viewport,scissor}=rear;
    const spec=SPECS[car.kind];
    const back=spec.half[0]+.15;
    camera.position.set(car.x-Math.cos(car.yaw)*back,car.y+spec.eye[1],car.z+Math.sin(car.yaw)*back);
    camera.rotation.set(-.1,car.yaw+Math.PI/2,0,'YXZ');
    gl.getViewport(viewport);
    gl.getScissor(scissor);
    const clip=gl.getScissorTest(),auto=gl.shadowMap.autoUpdate;
    const scale=gl.getPixelRatio();
    const w=Math.min(288,gl.domElement.width),h=Math.round(w/3.6);
    try {
      gl.shadowMap.autoUpdate=false;
      gl.setViewport(0,0,w/scale,h/scale);
      gl.setScissor(0,0,w/scale,h/scale);
      gl.setScissorTest(true);
      gl.render(scene,camera);
      ctx.drawImage(gl.domElement,0,gl.domElement.height-h,w,h,0,0,canvas.width,canvas.height);
      canvas.dataset.ready='yes';
    } finally {
      gl.setScissorTest(clip);
      gl.setScissor(scissor);
      gl.setViewport(viewport);
      gl.shadowMap.autoUpdate=auto;
    }
  });
  return null;
}
