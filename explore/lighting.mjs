import {lampShade,lampAim} from './desk-layout.mjs?v=20261228-desk1';
import * as THREE from 'three';
import {addPracticalLights,finishSurface} from './atmosphere.mjs?v=20261228-desk1';

const {lerp}=THREE.MathUtils;
const nightSky=new THREE.Color(0xaccaff), daySky=new THREE.Color(0xdceeff);
const nightGround=new THREE.Color(0x83664c), dayGround=new THREE.Color(0xc6a986);
const nightKey=new THREE.Color(0x92bbff), dayKey=new THREE.Color(0xffd591);

export function createLighting(scene,renderer,mobile,initialDay){
 let mix=initialDay?1:0;
 const materials=[],bakedMix={value:mix};
 const hemi=new THREE.HemisphereLight(nightSky,nightGround,.3);
 const key=new THREE.DirectionalLight(nightKey,1);
 // The two sources share a bearing. The light through the transom can
 // therefore change colour at dusk without the shadows crossing the room.
 key.position.set(3.5,3.8,-6);
 key.castShadow=true;
 key.shadow.mapSize.setScalar(mobile?1024:2048);
 Object.assign(key.shadow.camera,{left:-4.3,right:4.3,top:4.3,bottom:-4.3,near:.1,far:15});
 key.shadow.bias=-.00014;
 key.shadow.normalBias=mobile ? .016 : .009;
 scene.add(hemi,key);
 function setShadowQuality(size,updates){
  if(key.shadow.mapSize.x!==size){
   key.shadow.mapSize.set(size,size);
   key.shadow.map?.dispose();
   key.shadow.map=null;
  }
  renderer.shadowMap.autoUpdate=updates;
  renderer.shadowMap.needsUpdate=true;
 }
 function refreshShadows(){renderer.shadowMap.needsUpdate=true;}

 const windowLight=new THREE.SpotLight(0x91b2d3,15,10,1.05,.85,2);
 windowLight.position.set(2,2.8,-2.1);
 windowLight.target.position.set(.2,.6,1);
 scene.add(windowLight,windowLight.target);
 const accents=[
  [0xffcf90,1.9,.62,[.62,1.92,1.36]],
  [0xffb76a,1.65,.22,[-2.6,1.22,1.48]],
  [0xffd0a6,2.8,.86,[-2.38,2.25,-.61]]
 ].map(([color,night,day,position])=>{
  const light=new THREE.PointLight(color,night,4,2);
  light.position.set(...position);
  scene.add(light);
  return {light,night,day};
 });
 const taskLight=new THREE.SpotLight(0xffc98e,1.4,2.5,.69,.87,2);
 taskLight.position.copy(lampShade);
 taskLight.target.position.copy(lampAim);
 scene.add(taskLight,taskLight.target);
 accents.push({light:taskLight,night:1.4,day:.15});
 let atmosphere,dirty=true;
 function register(room){
  const seen=new Set();
  room.traverse(o=>{
   if(!o.isMesh)return;
   // The original packed mesh is opaque. The ribs should tint the glass,
   // not block the key or cast a solid black slab across the entire desk.
   if(o.material?.name==='Blue smoked fluted glazing')o.castShadow=false;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(seen.has(m))continue;
    seen.add(m);
    const plaster=m.name.includes('plaster'),stone=m.name.includes('stone');
    if(m.name==='Parchment linen'){
     m.emissive.setHex(0xffbd73);
     m.emissiveIntensity=.79;
    }
    if(m.name.includes('Walnut'))m.roughness=.56;
    if(m.name.includes('Leaves'))m.color.setHex(0x47784e);
    const night=m.color.clone(),day=night.clone().multiplyScalar(plaster?2.38:stone?1.17:1);
    if(plaster)day.multiply(new THREE.Color(0xfff8eb));
    materials.push({m,night,day,emission:m.emissiveIntensity||0,environment:m.envMapIntensity||0});
   }
  });
  atmosphere=addPracticalLights(scene,bakedMix,mobile);
  dirty=true;
 }

 // Static room surfaces take their fill light from the day and night bakes (baked-light.mjs).
 function bake(room,maps,scales,chunks){
  if(!maps.night||!maps.day||!chunks)return false;
  for(const texture of [maps.night,maps.day])Object.assign(texture,{channel:1,flipY:false,colorSpace:THREE.NoColorSpace,anisotropy:mobile?2:4,needsUpdate:true});
  const meshes=[];room.traverse(o=>{if(o.isMesh)meshes.push(o)});
  const list=o=>Array.isArray(o.material)?o.material:[o.material];
  const baked=new Set(meshes.filter(o=>o.geometry.attributes.uv1).flatMap(list));
  // A mesh outside the atlas (the pull-out book) must not share a lightmapped material.
  const copies=new Map(),copy=m=>baked.has(m)?(copies.get(m)||copies.set(m,m.clone()).get(m)):m;
  for(const o of meshes)if(!o.geometry.attributes.uv1)o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
  const scale=new THREE.Vector2(scales.night*.77,scales.day*.75);
  for(const m of baked){
   m.lightMap=maps.night;
   m.lightMapIntensity=(m.name.startsWith('Book cloth')||m.name==='Ivory page edges') ? .68 : 1;
   const finish=finishSurface(m.name);
   m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{bakedDayMap:{value:maps.day},bakedScale:{value:scale},bakedMix});
    shader.fragmentShader=shader.fragmentShader.replace('#include <lightmap_pars_fragment>','#include <lightmap_pars_fragment>\nuniform sampler2D bakedDayMap;\nuniform vec2 bakedScale;\nuniform float bakedMix;')
     .replace('#include <lights_fragment_begin>',chunks.begin).replace('#include <lights_fragment_maps>',chunks.maps);
    finish?.apply(shader);
   };
   m.customProgramCacheKey=()=>'studio-baked-2-'+(finish?.key||'plain');
   m.needsUpdate=true;
  }
  return true;
 }
 function update(day,dt,still){
  const previous=mix,target=day?1:0;
  mix=still?target:lerp(mix,target,1-Math.exp(-dt*2.6));
  if(Math.abs(mix-target)<.001)mix=target;
  atmosphere?.update(dt,still);
  // All these uniforms settle together. Leave materials untouched on idle frames.
  if(!dirty&&mix===previous)return;
  dirty=false;
  if(mix!==previous&&renderer.shadowMap&&!renderer.shadowMap.autoUpdate)renderer.shadowMap.needsUpdate=true;
  hemi.intensity=lerp(.82,1.36,mix);
  hemi.color.copy(nightSky).lerp(daySky,mix);
  hemi.groundColor.copy(nightGround).lerp(dayGround,mix);
  key.intensity=lerp(1.53,5.6,mix);
  key.color.copy(nightKey).lerp(dayKey,mix);
  windowLight.intensity=lerp(17,26,mix);
  windowLight.color.copy(nightSky).lerp(daySky,mix);
  for(const a of accents)a.light.intensity=lerp(a.night,a.day,mix);
  for(const {m,night,day,emission,environment} of materials){
   m.color.copy(night).lerp(day,mix);
   m.emissiveIntensity=emission*(1-mix*.96);
   m.envMapIntensity=environment+mix*.15;
  }
  bakedMix.value=mix;
  renderer.toneMappingExposure=lerp(.95,1.07,mix);
 }
 return {daylight:bakedMix,register,bake,update,setShadowQuality,refreshShadows,get mix(){return mix}};
}
