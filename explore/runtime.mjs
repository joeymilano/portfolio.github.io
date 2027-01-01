import {portraitShot,tourShot} from './joey/shots.mjs?v=20270101-voice1';
import {lampBase,lampShade,baseRadius,shadeRadius} from './desk-layout.mjs?v=20261228-desk1';
import {fitWorkbench} from './workbench.mjs?v=20261230-silk1';
import {createLivePanel} from './live-panel.mjs?v=20261212-computer1';
import {readPrint,validPrint,drawCells} from './pixel-print.mjs?v=20261212-computer1';
import {finishPortrait} from './portrait-finish.mjs?v=20261228-desk1';
import {finishHiFi} from './hi-fi-finish.mjs?v=20261230-silk1';
import {addKeycaps} from './keycaps.mjs?v=20261228-desk1';
import {createTyping} from './typing.mjs?v=20261228-desk1';
import {addShelfObjects,hangPrint} from './studio-fittings.mjs?v=20261230-silk1';
import {finishInterior} from './interior-finish.mjs?v=20261230-silk1';
import {createReefTank} from './reef-tank.mjs?v=20261212-optics1';
import {createCreativeProps} from './creative-props.mjs?v=20260927-shelf7';
import {createLighting} from './lighting.mjs?v=20261228-desk1';
import {shouldRender,renderClock,isIdle,qualityProfile,advanceQuality,compactRenderer,renderRatio,shadowDue} from './performance.mjs?v=20261212-optics1';
import {bakedScales,lightmapUrls,patchLightChunks} from './baked-light.mjs?v=20261212';
import {createSkyline} from './skyline.mjs?v=20261227-studio2';
import {createAvatarMotion,lidClosure} from './avatar-motion.mjs?v=20261228-desk1';
import {createDeskObjects} from './desk-objects.mjs?v=20261212-optics1';
import {currentScreen} from './finfold-screen.mjs?v=20261212-optics1';
import {applyMonitorImage,screenNormal,monitorFeed} from './screen-material.mjs?v=20261212-optics1';
import * as THREE from 'three';
import {moveView,viewOffset,wheelTurn} from './camera-control.mjs?v=20260927-wheel1';
let view={x:0,y:0},savedView=null,hovered=null,deskObjects=null,workFacing=null,disconnectMonitor=null;
let reefTank=null,livePanel=null;
let printMesh=null,printTimer=0,showPrint=false;
let print=readPrint();
function hangPrintout(){
 if(!scene)return;
 if(!print){
  if(printMesh){
   scene.remove(printMesh);
   printMesh.geometry.dispose();printMesh.material.map.dispose();printMesh.material.dispose();printMesh=null;
  }
  return;
 }
 if(!printMesh){
  const card=document.createElement('canvas');card.width=304;card.height=348;
  const map=new THREE.CanvasTexture(card);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map,roughness:.65,envMapIntensity:.49});
  printMesh=new THREE.Mesh(new THREE.BoxGeometry(.282,.323,.012),material);
  printMesh.name='Pixel print';printMesh.userData.item='print';
  printMesh.rotation.set(-.16,.14,0);
  printMesh.position.set(-1.602,1.186,-2.036);
  printMesh.castShadow=printMesh.receiveShadow=true;
  scene.add(printMesh);
 }
 const map=printMesh.material.map,ctx=map.image.getContext('2d');
 ctx.fillStyle='#fffaf0';ctx.fillRect(0,0,304,348);
 ctx.fillStyle='#d5ccbb';ctx.fillRect(22,22,260,260);
 drawCells(ctx,print,24,24,16);
 ctx.fillStyle='#463c37';ctx.font='italic 21px Georgia';ctx.textAlign='center';
 ctx.fillText('Shanghai,  31° N',152,320);
 map.needsUpdate=true;
}
function releasePrint(){
 clearTimeout(printTimer);
 if(showPrint){showPrint=false;cameraPose();markInput(true);}
}
window.addEventListener('studio:print',e=>{
 const next=e.detail;
 if(next!==null&&!validPrint(next))return;
 print=next;hangPrintout();
 if(renderer)renderer.shadowMap.needsUpdate=true;
 if(print&&!reduced.matches){
  showPrint=true;workMix=workGoal=0;
  delete document.body.dataset.workTransition;
  cameraPose();clearTimeout(printTimer);
  printTimer=setTimeout(releasePrint,3500);
 }
 markInput(true);resume();
});
for(const event of ['wheel','keydown'])window.addEventListener(event,releasePrint,{passive:true});
let workMix=0,workGoal=0;
window.addEventListener('studio:work-transition',e=>{workGoal=e.detail?.phase==='enter'?1:0;markInput(true)});
function resetView(){view={x:0,y:0};cameraPose();}
window.addEventListener('studio:reset-view',resetView);
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from './vendor/loaders/KTX2Loader.js?v=20260929-ktx1';
import {MeshoptDecoder} from './vendor/meshopt_decoder.mjs?v=20260927-2';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const root=document.querySelector('#scene-root');
const emit=(name,detail={})=>window.dispatchEvent(new CustomEvent(name,{detail}));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const anchors={finfold:[-.4443,1.25,1.3311],music:[-2,1,1.6],books:[-2.4,1.9,-2.05],about:[1.61,1.14,.20],photography:[-3.43,1.96,-.30],writing:[.72,.849,1.07],work:[1.08,.849,1.36],games:[-2.65,.84,-1.40]};
let dueling=!!document.querySelector("#content-panel.dueling");
let renderer,scene,camera,raf=0,selected=null,disposed=false,sceneReady=false,contextLost=false,last=0,record=null,recordBaseY=0,recordSpeed=0,tonearm=null,armBaseY=0,avatar=null,book=null,bookRest=null,bookRestRotation=0;
let updateTyping=null,portraitUpdate=null,avatarMotion=null,lighting=null,skyline=null;
const target=new THREE.Vector3(),desired=new THREE.Vector3(),look=new THREE.Vector3(),desiredLook=new THREE.Vector3();
const clock=new THREE.Clock();
// A close three-quarter shot of Joey at the desk, clear of the monitor and lamp.
const focusShots={about:{eye:[.5,1.62,2.8],look:[1.22,1.16,.3]}};
// Right-docked panels: shift the lens so the chosen object sits centred in the space left of the panel.
const framedItems=new Set(['about','finfold','games']);let panelLeft=null,lensShift=0;
window.addEventListener('studio:frame',e=>{panelLeft=e.detail?.left??null});
let sampleStart=0,sampleFrames=0,lastRender=-Infinity,lastInput=performance.now(),forceFrame=true,idleMode=false,lensMovement=0;
const requestedQuality=new URLSearchParams(location.search).get('quality'),forcedQuality=['low','high'].includes(requestedQuality)?requestedQuality:null;let quality={level:0,low:0,high:0};
const hotspotCache=new Map(),hotspots=document.querySelector('.hotspots');
function refreshHotspots(){hotspotCache.clear();for(const b of hotspots.querySelectorAll('[data-object]'))hotspotCache.set(b.dataset.object,{button:b,position:''});}
refreshHotspots();new MutationObserver(refreshHotspots).observe(hotspots,{childList:true,subtree:true});window.addEventListener('studio:language',refreshHotspots);
function markInput(force=false){lastInput=performance.now();if(force||idleMode)forceFrame=true;}
for(const type of ['pointermove','wheel'])window.addEventListener(type,()=>markInput(),{passive:true});
for(const type of ['pointerdown','keydown','focusin'])window.addEventListener(type,()=>markInput(true),{passive:true});
const coarsePointer=matchMedia('(pointer: coarse)');
// Matches the edge-to-edge panels in portfolio.css. Uncovering the room
// through a resize needs the same wake-up as closing a panel.
const fullPanel=matchMedia('(max-width:700px)');
fullPanel.addEventListener('change',resume);
const compact=()=>compactRenderer(root.clientWidth,root.clientHeight,coarsePointer.matches);
let sharp=false,sharpBlocked=false,resizePending=false;
let lastShadow=-Infinity,shadowMotion=false,animateShadow=true,handheld=false;
let firstRender=null,hingePose=null,hingeUntil=0;
function applyQuality(){
 handheld=compact();
 const max=handheld?2:4;
 if(forcedQuality==='low')quality.level=max;
 else if(forcedQuality==='high')quality.level=0;
 else quality.level=Math.min(quality.level,max);
 const profile=qualityProfile(quality.level,handheld);
 // Handsets only spend more pixels on the material detail after the GPU
 // has sustained two good windows. Never exceed the existing buffer budget.
 if(handheld&&quality.level===0&&(sharp||forcedQuality==='high'))profile.ratio=2;
 const ratio=renderRatio(root.clientWidth,root.clientHeight,devicePixelRatio,profile,handheld);
 if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
 animateShadow=profile.shadowUpdates;
 // Explicitly invalidate cached shadows on light and object changes in frame().
 lighting?.setShadowQuality(profile.shadowSize,false);
 root.dataset.quality=String(quality.level);
}
const roomEye=mobile=>mobile?[.78,2,5.8]:[.44,1.78,4.48];
// Keep the sword game artwork intact outside the guided close-up.
let gameArt=null,card=null,loadingCard=false;
function cabinet(){
 const screen=scene?.getObjectByName('arcade_game_screen');
 if(!screen)return;
 gameArt??=screen.material.map;
 screen.material.map=touring==='games'&&card?card:gameArt;
 if(touring!=='games'||loadingCard||card)return;
 loadingCard=true;
 new THREE.TextureLoader().load('/explore/assets/games/modu-life-v1.webp',texture=>{
  loadingCard=false;
  if(disposed){texture.dispose();return}
  texture.colorSpace=THREE.SRGBColorSpace;card=texture;cabinet();markInput(true);
 },undefined,()=>{loadingCard=false});
}
let visiting=false,meetingDesk=false,touring=null,needleDown=false;
window.addEventListener('studio:tour',({detail})=>{
 const target=detail?.id;
 if(!camera||!['games','music','desk','joey','room'].includes(target))return;
 touring=target==='games'||target==='music'?target:null;
 meetingDesk=target==='desk';
 visiting=meetingDesk||target==='joey';
 cabinet();
 needleDown=touring==='music'&&detail.playing===true;
 cameraPose();markInput(true);resume();
});
function cameraPose(){
 if(visiting||touring){
  const shot=touring?tourShot(touring,camera.aspect):meetingDesk?focusShots.about:portraitShot(camera.aspect);
  desired.set(...shot.eye);desiredLook.set(...shot.look);
  return;
 }
 const mobile=root.clientWidth<700;
 if(showPrint&&!selected&&!reduced.matches){
  desired.set(-1.493,1.33,mobile?-.75:-1.04);desiredLook.set(-1.586,1.199,-2.036);
  return;
 }
 desired.set(...roomEye(mobile));
 desiredLook.set(...(mobile?[.83,1.12,.6]:[-.04,1.16,.7]));
 if(root.dataset.reviewView){const views={side:[[3.8,1.6,.3],[.6,1,.65]],top:[[.6,5,.701],[.6,.8,.7]],hands:[[2.0,1.5,2.3],[.85,.86,.52]]};const v=views[root.dataset.reviewView];if(v){desired.set(...v[0]);desiredLook.set(...v[1]);}}
 if(!root.dataset.reviewView){
  const offset=viewOffset(view,mobile),orbit=new THREE.Spherical().setFromVector3(desired.clone().sub(desiredLook));
  orbit.theta+=offset.yaw;orbit.phi+=offset.pitch;desired.copy(desiredLook).add(new THREE.Vector3().setFromSpherical(orbit));
  desired.x+=offset.pan;desiredLook.x+=offset.pan;
  root.dataset.viewX=view.x.toFixed(2);root.dataset.viewY=view.y.toFixed(2);emit('studio:view',{moved:Math.abs(view.x)+Math.abs(view.y)>.01});
 }
 if(selected&&selected!=='work'&&selected!=='computer'&&anchors[selected]&&!reduced.matches){
  const a=new THREE.Vector3(...anchors[selected]);
  if(selected==='about'){desired.set(...focusShots.about.eye);desiredLook.set(...focusShots.about.look);}
  else if(selected==='finfold'){
   // See the screen from the seated side, in the space beside the case study.
   desired.set(1.55,1.46,1.07);desiredLook.copy(a);
  }
  else if(['writing','photography'].includes(selected)){desired.lerp(a.clone().add(new THREE.Vector3(.15,1.35,2.25)),.28);desiredLook.lerp(a,.22);}
  else{desired.lerp(a.clone().add(new THREE.Vector3(3,1.6,4)),.35);desiredLook.lerp(a,.32);}
 }
 if(workMix>.001&&workFacing&&!reduced.matches){
  const screen=new THREE.Vector3(...anchors.finfold);
  // Fit the full panel even in portrait. Keep clear of the chair and avatar.
  const distance=Math.max(.71,.39/(camera.aspect*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))));
  const eye=screen.clone().addScaledVector(workFacing,Math.min(2.62,distance));
  eye.y+=mobile?.125:.026;desired.lerp(eye,workMix);desiredLook.lerp(screen,workMix);
 }
}
function resize(){if(!renderer)return;const w=root.clientWidth,h=root.clientHeight;skyline?.setReferenceEye(roomEye(w<700));camera.aspect=w/h;camera.fov=w<700?47:43;camera.updateProjectionMatrix();applyQuality();renderer.setSize(w,h,false);cameraPose();markInput(true);}
function frame(ms=0){
 raf=0;if(disposed||contextLost||document.hidden||dueling||selected==='aquarium')return;
 if(selected==='computer'&&!firstRender&&document.querySelector('#content-panel[open]'))return;
 if(selected&&fullPanel.matches&&!firstRender&&['work','photography','writing'].includes(selected)&&document.querySelector('#content-panel[open]'))return;
 const propsMoving=!!(
  record&&Math.abs(record.position.y-(recordBaseY+(selected==='music'?.12:0)))>.002||
  tonearm&&Math.abs(tonearm.rotation.y-(needleDown?-.69:selected==='music'?.58:0))>.002||
  book&&Math.abs(book.position.z-(bookRest.z+(selected==='books'?.22:0)))>.002
 );
 const idle=isIdle({now:ms,lastInput,cameraDistance:camera.position.distanceTo(desired),lookDistance:look.distanceTo(desiredLook),transitioning:Math.abs(workMix-workGoal)>.005||propsMoving||lensMovement>.005,lightMix:lighting?.mix??1});
 if(idle!==idleMode){idleMode=idle;sampleStart=ms;sampleFrames=0;forceFrame=true;}
 if((idle&&reduced.matches&&!forceFrame)||!shouldRender(ms,lastRender,idle,forceFrame)){
  raf=requestAnimationFrame(frame);return;
 }
 lastRender=renderClock(ms,lastRender,idle,forceFrame);forceFrame=false;
 if(resizePending){applyQuality();resizePending=false;}
 const dt=Math.min((ms-last)/1000||.016,.05);last=ms;
 lighting?.update(document.documentElement.dataset.lightMode==='day',dt,reduced.matches);
 skyline?.update(lighting?.mix??1);
 const damping=reduced.matches?1:1-Math.exp(-dt*5);
 if(Math.abs(workMix-workGoal)>.001){
  workMix=THREE.MathUtils.lerp(workMix,workGoal,1-Math.exp(-dt*(workGoal?7.4:4.6)));cameraPose();
 }
 const travel=touring&&!reduced.matches?1-Math.exp(-dt*4.7):visiting&&!reduced.matches?1-Math.exp(-dt*(meetingDesk?2.4:8)):workGoal&&!reduced.matches?1-Math.exp(-dt*8.3):damping;
 camera.position.lerp(desired,travel);look.lerp(desiredLook,travel);
 camera.lookAt(look);frameSelection(damping);
 if(tonearm){const armOpen=needleDown||selected==='music'||(record&&record.position.y-recordBaseY>.006);tonearm.rotation.y=THREE.MathUtils.lerp(tonearm.rotation.y,needleDown?-.69:armOpen?.58:0,damping);tonearm.position.y=THREE.MathUtils.lerp(tonearm.position.y,armBaseY+(needleDown&&tonearm.rotation.y<-.61?0:armOpen||tonearm.rotation.y>.02?.02:0),damping);}if(record){
  const shouldSpin=!reduced.matches&&(needleDown||(!touring&&!selected&&hovered==='music'));
  recordSpeed=THREE.MathUtils.lerp(recordSpeed,shouldSpin?Math.PI*10/9:0,damping);
  record.rotation.y-=recordSpeed*dt;
  const lift=selected==='music'&&(!tonearm||tonearm.rotation.y>.3)?.12:0;record.position.y=THREE.MathUtils.lerp(record.position.y,recordBaseY+lift,damping);}if(book){book.position.z=THREE.MathUtils.lerp(book.position.z,bookRest.z+(selected==='books'?.22:0),damping);book.rotation.y=THREE.MathUtils.lerp(book.rotation.y,bookRestRotation+(selected==='books'?-.14:0),damping);}deskObjects?.update(selected,hovered,damping,reduced.matches);
 reefTank?.update(reduced.matches?0:dt,lighting.mix);
 if(livePanel){
  const center=target.set(...anchors.finfold);
  const distance=center.distanceTo(camera.position);
  const front=center.sub(camera.position).dot(workFacing)<-.09*distance;
  let visible=front&&distance<4.9&&!reduced.matches&&!root.dataset.reviewView;
  if(visible){
   camera.updateMatrixWorld();
   center.set(...anchors.finfold).project(camera);
   visible=center.z<1&&Math.abs(center.x)<1.1&&Math.abs(center.y)<1.1;
  }
  livePanel.update(dt,visible);
 }
 if(avatar){
  const t=clock.getElapsedTime();
  avatar.scale.y=reduced.matches?1:1+Math.sin(t*1.4)*.001;
  const working=!visiting&&!touring&&selected!=='about';
  portraitUpdate?.(lighting.mix,working,damping,reduced.matches||selected?0:lidClosure(t));
  const pose=avatarMotion.update(t,damping,reduced.matches||!!selected||visiting,working);
  updateTyping?.(pose);
 }
 // Invalidate on the return sweep as well, including low-quality devices
 // which otherwise freeze the shadow of a book after the panel closes.
 const hinge=selected==='writing'||selected==='work'?selected:
  hovered==='writing'||hovered==='work'?'hover-'+hovered:null;
 if(hinge!==hingePose){hingePose=hinge;hingeUntil=ms+(reduced.matches?1:650);}
 const moving=propsMoving||ms<hingeUntil;
 if(shadowDue(ms,lastShadow,{moving,settling:shadowMotion,animate:animateShadow&&!reduced.matches,mobile:handheld})){
  lighting.refreshShadows();
 }
 if(renderer.shadowMap.needsUpdate)lastShadow=ms;
 shadowMotion=moving;
 try{renderer.render(scene,camera);}
 catch(error){
  console.error('Studio render unavailable',error);
  dispose();emit('studio:failure');return;
 }
 if(firstRender){
  root.dataset.firstFrameMs=Math.round(performance.now());
  firstRender();firstRender=null;
 }
 // Short windows let ordinary drags trigger a downshift. A quiet or hidden
 // scene never forces full-speed rendering merely to probe the GPU.
 if(!sampleStart)sampleStart=ms;
 sampleFrames++;
 if(ms-sampleStart>=(idle?2000:800)){
  const fps=sampleFrames*1000/(ms-sampleStart);
  root.dataset.sampleFps=fps.toFixed(1);
  root.dataset.drawCalls=renderer.info.render.calls;
  root.dataset.triangles=renderer.info.render.triangles;
  if(!forcedQuality&&!idle){
   const next=advanceQuality(quality,fps,handheld?2:4);
   const before=sharp;
   if(handheld&&sharp&&fps<53){sharp=false;sharpBlocked=true;}
   if(handheld&&!sharpBlocked&&devicePixelRatio>=1.8&&quality.level===0&&next.high===2)sharp=true;
   const changed=next.level!==quality.level||before!==sharp;
   quality=next;
   // Resizing after a draw clears the frame. Apply it just before the next draw.
   if(changed){resizePending=true;forceFrame=true;}
  }
  sampleStart=ms;sampleFrames=0;
 }
 if(!touring&&!visiting&&(!selected||document.body.dataset.workTransition==='enter'))projectMarkers();
 raf=requestAnimationFrame(frame);
}
// The screen plane and the rim on its back project to different places
// at a grazing angle. The camera still targets the centre of the live LCD.
const rearHub=new THREE.Vector3(.3653,1.276,.8935);
function projectMarkers(){
 const rear=workFacing&&target.copy(camera.position).sub(rearHub).dot(workFacing)<0;
 const w=root.clientWidth,h=root.clientHeight;for(const [id,p] of Object.entries(anchors)){const entry=hotspotCache.get(id);if(!entry)continue;const button=entry.button;if(id==='finfold'&&rear)target.copy(rearHub);else target.set(...p);target.project(camera);const visible=target.z<=1&&Math.abs(target.x)<=.96&&Math.abs(target.y)<=.86;if(button.hidden)button.hidden=false;if(button.dataset.visible!==String(visible)){button.dataset.visible=String(visible);button.tabIndex=visible?0:-1;button.setAttribute('aria-hidden',String(!visible));if(!visible&&document.activeElement===button)button.blur();}const position=`translate3d(${Math.round((target.x*.5+.5)*w*2)/2}px,${Math.round((-target.y*.5+.5)*h*2)/2}px,0) translate(-50%,-50%)`;if(entry.position!==position){button.style.transform=position;entry.position=position;
   if(id==='about'){
    const x=(target.x*.5+.5)*w;
    button.style.setProperty('--label-offset',Math.round(Math.max(84-x,Math.min(0,w-84-x)))+'px');
   }
  }}
}
function frameSelection(damping){
 const w=root.clientWidth,h=root.clientHeight;let goal=0;
 if(!visiting&&!touring&&panelLeft&&w>=700&&framedItems.has(selected)&&anchors[selected]){camera.updateMatrixWorld();target.set(...(focusShots[selected]?.look||anchors[selected])).project(camera);goal=Math.max(0,Math.min(w*.35,(target.x*.5+.5)*w+lensShift-panelLeft/2));}
 const previous=lensShift;lensShift+=(goal-lensShift)*damping;if(!goal&&lensShift<.5)lensShift=0;lensMovement=Math.abs(lensShift-previous);
 if(lensShift)camera.setViewOffset(w,h,lensShift,0,w,h);else if(camera.view?.enabled)camera.clearViewOffset();
}
function resume(){if(!dueling&&!raf&&!disposed&&!contextLost&&sceneReady){last=performance.now();lastInput=last;lastRender=-Infinity;sampleStart=0;sampleFrames=0;idleMode=false;forceFrame=true;raf=requestAnimationFrame(frame)}}
function stop(){cancelAnimationFrame(raf);raf=0;}
window.addEventListener('studio:game',({detail})=>{
 if(detail?.phase==='expand'){dueling=true;stop()}
 if(detail?.phase==='collapse'){dueling=false;resume()}
});
function dispose(){disposed=true;disconnectMonitor?.();livePanel?.dispose();clearTimeout(printTimer);stop();skyline?.dispose();scene?.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}});renderer?.dispose();}
window.addEventListener('studio:select',e=>{const next=e.detail?.id||null;if(next&&!selected)savedView={...view};if(!next&&savedView){view=savedView;savedView=null;}selected=next;if(next==='aquarium'){stop();return}cameraPose();markInput(true);resume()});
window.addEventListener('studio:lighting',()=>{markInput(true);if(renderer)renderer.shadowMap.needsUpdate=true;});
window.addEventListener('studio:hover',e=>{hovered=e.detail?.id||null});
for(const type of ['pointerover','focusin'])document.querySelector('.hotspots').addEventListener(type,e=>{const button=e.target.closest('[data-object]');if(button)hovered=button.dataset.object;});
for(const type of ['pointerout','focusout'])document.querySelector('.hotspots').addEventListener(type,e=>{if(!e.relatedTarget?.closest?.('[data-object]'))hovered=null;});
reduced.addEventListener('change',cameraPose);
document.addEventListener('visibilitychange',()=>document.hidden?stop():resume());window.addEventListener('pagehide',stop);window.addEventListener('pageshow',resume);window.addEventListener('resize',resize);
// A direct visit to the computer or reef needs only that application.
// Defer the room's WebGL context and model downloads until the first exit.
const entry=new URL(location.href).searchParams.get('item');
if(entry==='aquarium'||entry==='computer'){
 selected=entry;
 await new Promise(resolve=>{
  const onExit=e=>{
   if(['aquarium','computer'].includes(e.detail?.id))return;
   window.removeEventListener('studio:select',onExit);resolve();
  };
  window.addEventListener('studio:select',onExit);
 });
}
try{
 const mobileHardware=compact();
 // High-DPR mobile screens are self-antialiasing; MSAA there only costs fill rate.
 renderer=new THREE.WebGLRenderer({antialias:mobileHardware?devicePixelRatio<1.75:true,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;root.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
 scene=new THREE.Scene();scene.background=new THREE.Color(0x171b20);camera=new THREE.PerspectiveCamera(43,1,.05,50);
 lighting=createLighting(scene,renderer,mobileHardware,document.documentElement.dataset.lightMode==='day');resize();camera.position.copy(desired);look.copy(desiredLook);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;stop();emit('studio:failure')});renderer.domElement.addEventListener('webglcontextrestored',()=>location.reload());
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let down=null,lastHover=0;
 const canvas=renderer.domElement;
 canvas.tabIndex=0;canvas.removeAttribute('aria-hidden');canvas.setAttribute('role','region');
 let viewMovingTimer;const showMovingLabels=()=>{document.body.dataset.viewMoving='true';clearTimeout(viewMovingTimer);viewMovingTimer=setTimeout(()=>delete document.body.dataset.viewMoving,650);};
 const label=()=>canvas.setAttribute('aria-label',document.documentElement.lang==='zh'?'工作室视角：拖动、滚轮或方向键环视，Home 键复位':'Studio view: drag, scroll, or use arrow keys to look around; Home resets');label();window.addEventListener('studio:language',label);
 root.closest('#studio').addEventListener('wheel',e=>{
  if(selected||e.ctrlKey||e.target.closest('#content-panel'))return;
  const turn=wheelTurn(e.deltaX,e.deltaY,e.deltaMode,root.clientHeight);
  if(!turn)return;
  e.preventDefault();showMovingLabels();view=moveView(view,turn,0);cameraPose();
 },{passive:false});
 const aquariumButton=hotspots.querySelector('[data-object=aquarium]');
 let suppressTankClick=false;
 aquariumButton.addEventListener('click',e=>{
  if(suppressTankClick&&e.detail){e.preventDefault();e.stopPropagation();}
  suppressTankClick=false;
 });
 // Only hits on the actual hardware count. The lamp base and shade
 // share a draw with the mouse, rails and stationery.
 const picked=hit=>{
  if(!hit)return null;
  const {object,point:p}=hit;
  if(object.name==='Workbench hardware'&&(
   (Math.hypot(p.x-lampBase.x,p.z-lampBase.z)<baseRadius+.002&&p.y>.812)||
   (Math.hypot(p.x-lampShade.x,p.z-lampShade.z)<shadeRadius+.002&&p.y>lampShade.y-.053)
  ))return 'lamp';
  if((Math.abs(p.x-2.67)<.118&&Math.abs(p.z+1.9)<.118&&p.y>.909&&p.y<1.16)
    ||(Math.abs(p.x+2.6)<.13&&Math.abs(p.z-1.48)<.13&&p.y>1.121&&p.y<1.433))return 'lamp';
  const n=object.name.toLowerCase();
  if(object.userData.item==='work'&&(n.includes('monitor')||object.parent?.name.includes('monitor')))return 'computer';
  return object.userData.item||(n.includes('monitor')?'computer':n.includes('book')?'books':n.includes('record')?'music':n.includes('avatar')?'about':n.includes('artwork')?'photography':null);
 };
 const rayHit=e=>{
  const r=root.getBoundingClientRect();
  pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  ray.setFromCamera(pointer,camera);return ray.intersectObjects(scene.children,true)[0];
 };
 const release=()=>{
  if(down?.surface.hasPointerCapture(down.id))down.surface.releasePointerCapture(down.id);
  down=null;canvas.classList.remove('dragging');
 };
 for(const surface of [canvas,aquariumButton]){
  surface.addEventListener('pointerdown',e=>{
   if(selected||e.button!==0||down)return;
   suppressTankClick=false;
   down={surface,id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
   surface.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  });
  surface.addEventListener('pointermove',e=>{
   if(!down){
    if(surface!==canvas||selected||e.pointerType==='touch'||performance.now()-lastHover<45)return;
    lastHover=performance.now();hovered=picked(rayHit(e));canvas.style.cursor=hovered?'pointer':'';return;
   }
   if(e.pointerId!==down.id)return;
   if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)down.moved=true;
   if(down.moved){
    if(showPrint)releasePrint();
    showMovingLabels();view=moveView(view,-(e.clientX-down.lastX)/root.clientWidth*3,-(e.clientY-down.lastY)/root.clientHeight*3);
    cameraPose();
   }
   down.lastX=e.clientX;down.lastY=e.clientY;
  });
  surface.addEventListener('pointerup',e=>{
   if(!down||e.pointerId!==down.id)return;
   const moved=down.moved;suppressTankClick=surface===aquariumButton&&moved;release();
   if(moved||selected||surface===aquariumButton)return;
   const id=picked(rayHit(e));
   if(id==='lamp')document.querySelector('#light-mode').click();
   else if(id==='print')emit('studio:pick',{id:'computer',app:'paint'});
   else if(id)emit('studio:pick',{id});
  });
  for(const type of ['pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{if(down?.id===e.pointerId)release();});
 }
 canvas.addEventListener('pointerleave',()=>{hovered=null;canvas.style.cursor='';});
 canvas.addEventListener('keydown',e=>{if(selected)return;const step={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}[e.key];if(step){e.preventDefault();view=moveView(view,...step);cameraPose();}else if(e.key==='Home'){e.preventDefault();resetView();}});
 const manager=new THREE.LoadingManager();
 const weights={room:31,skyline:1,reef:1,'lightmap-night':2,'lightmap-day':2,avatar:38,turntable:10,screen:4,art0:3,art1:3,cover:1,sleeve:1,game:2,gameScreen:1};
 const progress={};let degraded=false,reported=-1,loaded=0;
 function report(key,value){
  const previous=progress[key]||0;
  if(previous>=value)return;
  progress[key]=value;loaded+=weights[key]*(value-previous);
  // Leave the last three points for shader compilation and the first draw.
  const percent=Math.round(loaded*.97);
  if(percent!==reported){reported=percent;emit('studio:progress',{percent});}
 }
 const bytes=key=>event=>{if(event.lengthComputable&&event.total)report(key,Math.min(.9,event.loaded/event.total*.9));};
 function tracked(key,promise){return promise.then(value=>{report(key,1);return value},error=>{degraded=true;report(key,1);if(key==='room')throw error;console.warn(key+' unavailable',error);return null;});}
 const ktx2=new KTX2Loader(manager).setTranscoderPath('/explore/vendor/basis/')
  .setWorkerLimit(mobileHardware?2:4).detectSupport(renderer);
 // Fetch the decoder alongside the first models. The GLTF loader shares this
 // promise and reports any failure through its normal asset error path.
 ktx2.init().catch(()=>{});
 const loader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);const textures=new THREE.TextureLoader(manager);
 skyline=createSkyline(scene,{
  mobile:mobileHardware,day:lighting.mix,textures,referenceEye:roomEye(root.clientWidth<700),
  onLoad:mode=>{if(document.documentElement.dataset.lightMode===mode)forceFrame=true;}
 });
 const skylineFile=tracked('skyline',skyline.ready);
 // The avatar and the room are both required for the first visible frame.
 // Compact models retain the same textures, atlas coordinates and typing morphs.
 const roomUrl=mobileHardware?'/explore/assets/compact/room-v2.glb':'/explore/assets/compact/room-desktop-v1.glb';
 const avatarUrl=mobileHardware?'/explore/assets/compact/avatar-v1.glb':'/explore/assets/avatar-v2-packed-ktx2.glb?v=20260929-ktx1';
 const roomFile=tracked('room',loader.loadAsync(roomUrl,bytes('room')));
 const avatarFile=tracked('avatar',loader.loadAsync(avatarUrl,bytes('avatar')));
 const tankFile=tracked('reef',loader.loadAsync('/explore/assets/reef/models/studio-reef.glb',bytes('reef')));
 // Without both lightmaps the room simply keeps the realtime rig.
 const lightmapPaths=lightmapUrls(mobileHardware),lightmapFiles=Promise.all(['night','day'].map(mode=>tracked('lightmap-'+mode,textures.loadAsync(lightmapPaths[mode]))));
 const turntableFile=tracked('turntable',loader.loadAsync('/explore/assets/compact/turntable-v1.glb',bytes('turntable')));
 const initialScreen=currentScreen();
 const screenFile=tracked('screen',textures.loadAsync(initialScreen));
 const artFiles=[['/explore/assets/photography/p05_img1-cover.webp',-1.46],['/explore/assets/photography/p11_img1-cover.webp',-.58]].map(([url,z],i)=>tracked('art'+i,textures.loadAsync(url)).then(texture=>({texture,z})));

 const coverFile=tracked('cover',textures.loadAsync('/explore/assets/signals-artwork.jpg'));
 const sleeveFile=tracked('sleeve',textures.loadAsync('/images/yao-cover.jpg'));
 const gameFile=tracked('game',loader.loadAsync('/explore/assets/arcade-packed-ktx2.glb?v=20260929-ktx1',bytes('game')));
 const gameScreenFile=tracked('gameScreen',textures.loadAsync('/explore/sword/art/cabinet.webp?v=20261230-silk1'));
 const creativePropsFile=Promise.all([sleeveFile,gameFile,gameScreenFile]).then(([sleeve,game,screen])=>createCreativeProps(scene,sleeve,game?.scene,screen));
 // Start network I/O before generating the reflection map on the GPU.
 const pmrem=new THREE.PMREMGenerator(renderer),env=new RoomEnvironment();
 scene.environment=pmrem.fromScene(env,.04).texture;env.dispose();pmrem.dispose();
 const room=await roomFile;
 // Compact meshes use intermediate transform nodes, so a leaf's name is
 // no longer a reliable pick target for the static shelf or record cabinet.
 for(const [name,item] of [['book_01','books'],['library_books','books'],['record_console','music'],['monitor_screen','work']]){
  room.scene.getObjectByName(name)?.traverse(o=>{if(o.isMesh)o.userData.item=item;});
 }
 scene.add(room.scene);const processed=new Set();room.scene.traverse(o=>{if(o.isMesh){o.castShadow=o.userData.castShadow!==false&&o.parent.userData.castShadow!==false;o.receiveShadow=true;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(processed.has(m))continue;processed.add(m);m.envMapIntensity=.22;if(m.name.includes("plaster"))m.color.multiplyScalar(.26);if(m.name.includes("stone"))m.color.multiplyScalar(.38);}}});

 // A short tilt hinge connects the stand column to the display back plate.
 const mountMaterial=new THREE.MeshStandardMaterial({color:0x202629,roughness:.68,metalness:.18});
 const mount=new THREE.Group();mount.name='monitor_mount';
 const columnTop=new THREE.Vector3(.3494,1.130,.8676),backPlate=new THREE.Vector3(.390,1.153,.885);
 const brace=new THREE.Mesh(new THREE.CylinderGeometry(.022,.025,columnTop.distanceTo(backPlate)+.018,16),mountMaterial);
 brace.position.copy(columnTop).add(backPlate).multiplyScalar(.5);brace.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),backPlate.clone().sub(columnTop).normalize());mount.add(brace);
 const plate=new THREE.Mesh(new THREE.BoxGeometry(.105,.100,.018),mountMaterial);plate.position.copy(backPlate);plate.rotation.y=110*Math.PI/180;mount.add(plate);
 mount.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.userData.item='work';}});scene.add(mount);
 const [lightmapNight,lightmapDay]=await lightmapFiles;
 if(lighting.bake(room.scene,{night:lightmapNight,day:lightmapDay},bakedScales,patchLightChunks(THREE.ShaderChunk.lights_fragment_begin,THREE.ShaderChunk.lights_fragment_maps))){
  root.dataset.lighting='baked';
  // Upload the two large atlases in separate tasks while the last models
  // stream in. Neither upload has to block the first interactive frame.
  for(const texture of [lightmapNight,lightmapDay]){
   if(contextLost)break;
   renderer.initTexture(texture);
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 lighting.register(room.scene);
 // The fluted glazing was modelled opaque; let the skyline read through it with only a smoked tint on the ribs.
 room.scene.traverse(o=>{if(o.material?.name==='Blue smoked fluted glazing')Object.assign(o.material,{transparent:true,opacity:.022,depthWrite:false,side:THREE.FrontSide})});
 book=room.scene.getObjectByName('book_01');if(book){bookRest=book.position.clone();bookRestRotation=book.rotation.y;const center=new THREE.Box3().setFromObject(book).getCenter(new THREE.Vector3());anchors.books=center.toArray();}
 reefTank=createReefTank(scene,(await tankFile)?.scene,lighting.mix);anchors.aquarium=reefTank.anchor;
 const cover=await coverFile;if(cover)cover.anisotropy=4;
 deskObjects=createDeskObjects(scene,room.scene,cover);Object.assign(anchors,deskObjects.anchors);
 const screenMesh=room.scene.getObjectByName('monitor_screen');
 if(screenMesh){
  anchors.finfold=new THREE.Box3().setFromObject(screenMesh).getCenter(new THREE.Vector3()).toArray();
  workFacing=screenNormal(screenMesh);
  cameraPose();
 }
 // Assemble detail assets behind the poster; failures retain navigation and the room.
 turntableFile.then(turntable=>{if(!turntable)return;turntable.scene.position.set(-1.96,.855,1.61);turntable.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.item='music';}});scene.add(turntable.scene);
 // Compression can shift mesh origins. Restore the authored mechanical pivots.
  function pivot(name,position){const mesh=turntable.scene.getObjectByName(name);if(!mesh)return null;const group=new THREE.Group();group.name=name+'_pivot';group.position.set(...position);mesh.parent.add(group);group.updateWorldMatrix(true,false);group.attach(mesh);return group;}
  record=pivot('record_disc',[-.075,.133,.012]);recordBaseY=record?.position.y||0;tonearm=pivot('tonearm',[.272,.143,-.164]);armBaseY=tonearm?.position.y||0;
 }).catch(error=>console.warn('Turntable unavailable',error));
 avatarFile.then(person=>{if(!person)return;avatar=person.scene;avatar.position.set(1.244,.5976,.177);avatar.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.item='about';for(const m of Array.isArray(o.material)?o.material:[o.material])m.envMapIntensity=.35;}});scene.add(avatar);
 avatarMotion=createAvatarMotion(avatar);portraitUpdate=finishPortrait(avatar,{mobile:mobileHardware,day:lighting.mix});}).catch(error=>console.warn('Avatar unavailable',error));
 if(screenMesh){
  let material;
  const anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),mobileHardware?4:8);
  const feed=monitorFeed(url=>textures.loadAsync(url),texture=>{
   texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;texture.anisotropy=anisotropy;
   const {lang,dataset}=document.documentElement;
   if(!material){
    material=applyMonitorImage(screenMesh,texture);
    livePanel=createLivePanel(material,lang,dataset.lightMode);
   }else{
    material.map.dispose();material.map=texture;
    livePanel.set(lang,dataset.lightMode);
   }
   markInput(true);
  });
  const unavailable=error=>console.warn('Monitor image unavailable',error);
  const sync=()=>feed.select(currentScreen()).catch(unavailable);
  const events=['studio:language','studio:lighting'];
  disconnectMonitor=()=>{feed.close();for(const event of events)window.removeEventListener(event,sync);};
  feed.select(initialScreen,screenFile).catch(unavailable);
  for(const event of events)window.addEventListener(event,sync);
  if(currentScreen()!==initialScreen)sync();
 }
 Promise.all(artFiles).then(items=>{
  for(const {texture,z} of items)if(texture)hangPrint(scene,texture,z);
 }).catch(error=>console.warn('Artwork unavailable',error));
 await Promise.all([roomFile,skylineFile,turntableFile,avatarFile,screenFile,coverFile,sleeveFile,gameFile,gameScreenFile,creativePropsFile,...artFiles]);
 finishHiFi(scene,{mobile:mobileHardware});
 finishInterior(scene,room.scene,{mobile:mobileHardware,day:lighting.daylight});
 addShelfObjects(scene,mobileHardware);
 fitWorkbench(scene,room.scene,mobileHardware,lighting.daylight);
 hangPrintout();
 const keyboard=addKeycaps(scene,room.scene,mobileHardware);
 if(avatar)updateTyping=createTyping(avatar,keyboard);
 ktx2.dispose();
 if(!contextLost){
  await renderer.compileAsync(scene,camera);
  if(!contextLost){
   lighting.refreshShadows();
   firstRender=()=>{
    emit('studio:progress',{percent:100});
    emit('studio:complete',{degraded});
   };
   root.dataset.interactiveMs=Math.round(performance.now());
   performance.mark('studio-interactive');sceneReady=true;
   emit('studio:ready');resume();
  }
 }
}catch(error){console.error('Studio unavailable',error);dispose();emit('studio:failure');}
