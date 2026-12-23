import * as THREE from 'three';
import {plate,cropArt} from './art.js';
import {createAssistView} from './assist-view.js';
import {createSeatView} from './seat-view.js';
import {createPowerView} from './power-view.js';
import {skin} from './skin.js';

// Eye, focus and vertical field of view in the vehicle's local coordinates.
// The same interior cameras work in the pavilion and on the road.
const interior={
  all:    [[-.545,1.171,-.035],[.51,.854,.005],50],
  dash:   [[.241,.97,.257],[.492,.879,.539],26],
  doors:  [[-.123,.991,.273],[.253,.836,.71],36],
  console:[[.155,.849,-.455],[.042,.635,-.051],35],
  foot:   [[.038,.545,.289],[.578,.437,.383],41]
};

// A second observation of the live scene. Vehicle and Lighting share the
// main renderer, actual door transforms, light guides and material state.
export function createMonitor(stage,vehicle,s,demo){
  const assist={},power={},seats={};
  function surface(w,h){
    const panel=document.createElement('canvas');
    panel.width=w;panel.height=h;
    return panel;
  }
  const canvas=surface(1120,480),inside=surface(1280,640);
  const camera=new THREE.PerspectiveCamera(25,canvas.width/canvas.height,.05,240);
  const detail=new THREE.PerspectiveCamera(47,2,.015,240);
  const viewport=new THREE.Vector4(),target=new THREE.Vector3();
  let azimuth=-1.025,stamp='',cabinStamp='',lastRender=-Infinity;

  function observe(dest,eye,scene=stage.scene){
    const renderer=stage.renderer,original=renderer.domElement;
    const aspect=dest.width/dest.height;
    const w=Math.min(original.width,dest.width,Math.floor(original.height*aspect));
    const h=Math.floor(w/aspect),dpr=renderer.getPixelRatio();
    const ctx=dest.getContext('2d',{alpha:false});
    renderer.getViewport(viewport);
    renderer.setViewport(0,0,w/dpr,h/dpr);
    try{
      renderer.render(scene,eye);
      ctx.drawImage(original,0,original.height-h,w,h,0,0,dest.width,dest.height);
    }finally{renderer.setViewport(viewport);}
  }
  function snapshot(){
    const key=[vehicle.state.style,azimuth,s.paint,s.lights,s.environment,s.distance.toFixed(1),
      vehicle.state.displayPaint,...Object.values(vehicle.doorAngles).map(a=>a.toFixed(3))].join('/');
    if(stamp===key)return canvas;
    const angle=azimuth-vehicle.group.rotation.y;
    camera.position.set(7.86*Math.cos(angle),3.64,7.86*Math.sin(angle));
    camera.fov=26.4;
    camera.updateProjectionMatrix();
    camera.lookAt(0,.865,0);
    observe(canvas,camera);stamp=key;
    return canvas;
  }

  // A physical screen cannot display its own camera feed recursively. For
  // this pass only it shows the selected finish's artwork on the real glass.
  const still=surface(512,256),wallpaper=new THREE.CanvasTexture(still);
  wallpaper.colorSpace=THREE.SRGBColorSpace;
  const guides=[];
  let screen,bodyStyle,artKey='',lastZone;
  function cabin(){
    if(!vehicle.state.ready)return null;
    const body=vehicle.group;
    if(!screen||bodyStyle!==s.bodyStyle){
      bodyStyle=s.bodyStyle;
      guides.length=0;
      body.traverse(o=>{
        if(o.userData.panel==='console')screen=o;
        if(o.userData.ambient&&o.material?.emissive)guides.push(o.material);
      });
    }
    const {id}=skin(s),art=plate(id);
    if(art&&artKey!==id){
      const ctx=still.getContext('2d',{alpha:false});
      cropArt(ctx,art,0,0,still.width,still.height);
      ctx.fillStyle='#100c1430';ctx.fillRect(0,0,still.width,still.height);
      wallpaper.needsUpdate=true;artKey=id;
    }
    const zone=s.zone||'all',angles=vehicle.doorAngles;
    // Observe the real emitter colours, including their fade after a user
    // input, the welcome sequence and pulses from the audio analyser.
    const key=[bodyStyle,zone,id,artKey,s.environment,s.mode,s.lighting,s.brightness,s.pedestrian,s.clock,
      body.rotation.y,Math.round(s.distance/3),stage.renderer.domElement.width,
      ...Object.values(angles).map(a=>a.toFixed(2)),
      ...guides.map(m=>m.emissive.getHex()+'/'+m.emissiveIntensity.toFixed(2))].join('/');
    if(cabinStamp===key)return inside;
    const now=performance.now();
    if(lastZone===zone&&!s.reducedMotion&&now-lastRender<58)return inside;

    const [eye,at,fov]=interior[zone]||interior.all;
    const opening=zone==='doors'?Math.abs(angles.FR||0):0;
    detail.position.fromArray(eye);target.fromArray(at);
    // When the passenger door opens, keep the guide in the frame by using
    // the same hinge and rotation as the exterior vehicle.
    if(zone==='doors'&&angles.FR){
      const pivot=vehicle.descriptor.doors.find(d=>d.id==='FR').hinge;
      const axis=new THREE.Vector3(0,1,0),origin=new THREE.Vector3(...pivot);
      target.x+=opening*.165;
      target.sub(origin).applyAxisAngle(axis,angles.FR).add(origin);
    }
    body.localToWorld(detail.position);body.localToWorld(target);
    detail.lookAt(target);
    detail.fov=fov-opening*9;detail.updateProjectionMatrix();
    const map=screen?.material.map,visible=screen?.visible;
    try{
      if(screen){
        if(artKey===id)screen.material.map=wallpaper;
        else screen.visible=false;
      }
      observe(inside,detail);
    }finally{
      if(screen){screen.material.map=map;screen.visible=visible;}
    }
    lastZone=zone;cabinStamp=key;lastRender=now;
    return inside;
  }
  return {snapshot,cabin,seats(){
    if(!vehicle.state.ready)return null;
    seats[s.bodyStyle]??=createSeatView(stage,vehicle,s,observe);
    return seats[s.bodyStyle]();
  },power(){
    if(!vehicle.state.ready)return null;
    power[s.bodyStyle]??=createPowerView(stage,vehicle,s,observe);
    return power[s.bodyStyle]();
  },assist(){
    if(!vehicle.state.ready||!demo?.route)return null;
    assist[s.bodyStyle]??=createAssistView(stage,vehicle,demo,observe);
    return assist[s.bodyStyle]();
  },rotate(dx){azimuth+=dx*4;},reset(){azimuth=-1.025;}};
}
