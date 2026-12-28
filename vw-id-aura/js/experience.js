import * as THREE from 'three';
import {createOptics} from './optics.js';
import {createAtelier} from './atelier.js';
import {createQuality} from './quality.js';
import {createVehicle} from './vehicle.js';
import {createDemoState} from './demo-state.js';
import {createPerception} from './perception.js';
import {createAudio} from './audio.js';
import {preloadArt} from './art.js';
import {skin} from './skin.js';
import {widgets,lightByMode} from './panorama.js';
import {createCockpitUI} from './cockpit-ui.js';
import {createControls,initCabin,paints,parked,modes,zones,colours,lampHue,presets as lightNames} from './controls.js';
import {roadFrame} from './route.js?v=gt4k';

const $=sel=>document.querySelector(sel),all=sel=>[...document.querySelectorAll(sel)];
const quality=createQuality(),demo=createDemoState(),s=demo.state,audio=createAudio();
document.body.dataset.quality=quality.tier;
quality.onChange((_,tier)=>document.body.dataset.quality=tier);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let storage;
try{if(!quality.capture)storage=localStorage;}catch{}
initCabin(s,storage);
// A shared comparison link may preview a mode without overwriting saved settings.
const preview=new URLSearchParams(location.search);
s.bodyStyle=preview.get('body')==='touring'?'touring':'fastback';
s.paint=s.bodyStyle==='touring'?'#b69473':'#165566';
lightByMode(s,colours,zones);
if(!quality.capture&&modes.includes(preview.get('mode'))){
  s.mode=preview.get('mode');s.finish='auto';s.theme='auto';
  lightByMode(s,colours,zones);
}
if(!quality.capture&&['day','night','auto'].includes(preview.get('theme')))s.theme=preview.get('theme');
s.reducedMotion=reduced.matches;
const views=['showroom','cluster','console','autonomous'];
const mirrorViews=['mirror','leftMirror','rightMirror'];
const trimViews=['craft','dial','doorTrim','seats',...mirrorViews];
let priorCabin='center',priorTrim='craft';
const presets={
  mirror:[[-.122,1.215,-.135],[.333,1.26,0],24],
  leftMirror:[[.019,1.205,-.422],[.657,1.036,-1.054],15],
  rightMirror:[[.113,1.198,.559],[.657,1.036,1.054],18],
  craft:[[-.243,1.227,-.364],[.218,.8,-.258],42],
  dial:[[-.056,1.06,-.152],[.158,.713,-.01],30],
  doorTrim:[[-.178,1.226,-.048],[.344,.838,.57],38],
  seats:[[.477,1.177,.075],[-.454,.815,.041],72],
  gauges:[[.054,1.185,-.378],[.747,1.075,-.476],21],
  skyline:[[-.314,1.201,-.043],[.756,1.076,.002],48],
  detail:[[-.173,1.047,-.02],[.56,.90,.118],27],
  front:[[6.47,1.435,7.79],[.164,.644,0],19.56],side:[[0,.998,9.6],[0,.669,0],21.2],
  rear:[[-6.68,1.55,-6.17],[-.4,.67,0],21.56],top:[[.05,8.5,.01],[0,0,0],36],
  wheel:[[2.12,.615,2.67],[1.522,.408,.911],33],signature:[[3.66,.92,1.27],[2.28,.702,.54],27],
  tail:[[-7.21,1.19,0],[-1.68,.672,0],28.4],
  taillight:[[-3.54,1.114,-1.61],[-2.401,.837,-.469],24],
  rearWheel:[[-1.986,.555,-2.76],[-1.522,.39,-.911],38],
  sill:[[-.42,.476,2.585],[-1.083,.363,.967],25.8],
  follow:[[-2.8,5.4,10.8],[0,.45,-6],43],drone:[[-3,9,10],[0,.4,-5],49],
  kerb:[[3.5,1.37,5],[0,.66,-1.8],49]
};
const detailViews=['wheel','rearWheel','signature','taillight','sill'];
const galleryKeys={tail:'rear',taillight:'signature',rearWheel:'wheel',sill:'side'};
// Keep the six-button dock. Profile and Rear have a second angle, and
// Wheel / Optics start at the end of the car that is currently in view.
function galleryAngle(key,from){
  const rear=['rear','tail','rearWheel','taillight','sill'].includes(from);
  if(key==='wheel')return from==='rearWheel'?'wheel':rear||from==='wheel'?'rearWheel':'wheel';
  if(key==='signature')return from==='taillight'?'signature':rear||from==='signature'?'taillight':'signature';
  if(key==='rear'&&from==='rear')return 'tail';
  if(key==='side'&&from==='side')return 'sill';
  return key;
}
const V=(arr)=>new THREE.Vector3(...arr);
const axis=new THREE.Vector3(0,1,0);
let refreshOptics,scene,vehicle,road,ui,cameraName='front',roadReady=false,loading=false;
let pendingView,travel,noticeTimer,roadPromise,command,prev=0,lastView='showroom';
let renderFrames=0,frameSeconds=0,fps=0;
const rotation=()=>roadVisible()?Math.PI/2:0;
const roadVisible=()=>s.scenario!=='PARKED'&&!s.charging;
function notify(msg){
  clearTimeout(noticeTimer);$('#notice').textContent=msg;$('#notice').hidden=false;
  noticeTimer=setTimeout(()=>$('#notice').hidden=true,2400);
}
function icon(id){return '<span class="icon" aria-hidden="true" style="--icon:url(../assets/icons/phosphor/'+id+'.svg)"></span>';}
function mixer(open){
  $('#mixer').hidden=!open;$('#cabin-light').setAttribute('aria-expanded',open);
  if(!open)return;
  const lamp=s.lamps[s.zone==='all'?'dash':s.zone];
  const color=colours.indexOf(lamp.colour);
  $('#scene-name').textContent=lightNames[color]||'Custom';
  $('#lamp-hue').value=Math.round(lampHue(lamp.colour)*359);
  $('#lamp-hue').setAttribute('aria-valuetext',$('#lamp-hue').value+'°');
  $('#lamp-level').value=Math.round(lamp.level*100);
  $('#intensity').value=$('#lamp-level').value+'%';
  $('#mixer').style.setProperty('--lamp',lamp.colour);
  $('#mixer [data-command="lighting"]').textContent=s.lighting?'On':'Off';
  $('#mixer [data-command="recall"]').disabled=!s.personal;
  all('#palette button').forEach((el,i)=>el.setAttribute('aria-pressed',i===color&&s.lighting));
}
let wheelKey,inspectionSlot=-1,inspectionMove;
function wheelStatus(){
  const key=[s.view,s.focusSlot,s.focusPage,s.slots[s.focusSlot]].join('/');
  if(wheelKey===key)return;
  wheelKey=key;
  const focused=s.focusSlot>=0&&!!s.slots[s.focusSlot];
  $('#wheel-strip').hidden=!focused;$('#profiles').hidden=focused;
  if(focused){
    const name=widgets[s.slots[s.focusSlot]][0];
    $('#wheel-strip [data-command="focus:page"]').textContent=name+'   '+(1+s.focusPage)+'/2';
  }
}
function volumeGlyph(silent){
  return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9Z" />'+
    '<path d="'+(silent?'M16 10l5 5m0-5-5 5':'M16 9a4.7 4.7 0 0 1 0 6m2.8-9a8.8 8.8 0 0 1 0 12')+'"/></svg>';
}
let levelTimer;
function showLevel(){
  const bar=$('#level-display'),n=Math.round(audio.volume*100);
  bar.style.setProperty('--level',audio.muted?'0%':n+'%');
  bar.firstElementChild.innerHTML=volumeGlyph(audio.muted||!n);
  bar.lastElementChild.textContent=audio.muted?'Muted':n+'%';
  bar.hidden=false;
  clearTimeout(levelTimer);
  levelTimer=setTimeout(()=>bar.hidden=true,1450);
}
let nextStyle='';
function writeStyle(){
  const url=new URL(location.href);
  url.searchParams.set('body',s.bodyStyle);
  history.replaceState(null,'',url);
}
async function chooseBody(style){
  if(nextStyle||style===s.bodyStyle||!vehicle.state.ready)return;
  if(!parked(s)){notify('Park first to change the body style.');return;}
  nextStyle=style;status();
  try{
    if(!await vehicle.changeBody(style,()=>parked(s)&&s.view==='showroom'))return;
    if(!s.paintChosen)s.paint=style==='touring'?'#b69473':'#165566';
    s.bodyStyle=style;
    lightByMode(s,colours,zones);
    writeStyle();vehicle.update(s,0,true,audio.playing);
    ui.invalidate();world();
  }catch(e){
    console.error(e);notify('Could not load this body style. Try again.');
  }finally{nextStyle='';status();}
}
function status(){
  const theme=skin(s);
  document.body.dataset.mode=s.mode;
  document.body.dataset.finish=theme.id;
  document.body.dataset.app=s.app;
  document.body.dataset.tone=theme.day?'light':'dark';
  const root=document.documentElement.style;
  for(const [key,value] of Object.entries({accent:theme.glow,baseInk:theme.ink,baseBg:theme.bg,baseChip:theme.chip,baseAccent:theme.accent,baseQuiet:theme.muted}))root.setProperty('--'+key,value);
  wheelStatus();
  document.body.dataset.reducedMotion=s.reducedMotion;
  document.body.dataset.camera=cameraName;
  document.body.toggleAttribute('data-trim',trimViews.includes(cameraName));
  document.body.toggleAttribute('data-mirrors',mirrorViews.includes(cameraName));
  document.body.dataset.view=s.view;
  if(mirrorViews.includes(cameraName)){
    const centre=cameraName==='mirror';
    for(const btn of all('#mirror-adjust [data-command^="mirrorMode"]'))btn.hidden=!centre;
    $('#aim-home').dataset.command=cameraName==='leftMirror'?'resetAim:left':'resetAim:right';
    $('#aim-home').hidden=centre||!parked(s);
    $('#aim-help').hidden=centre||!parked(s);
  }
  document.body.dataset.scenario=s.scenario;
  for(const b of all('button[data-view]')){
    if(b.dataset.view===s.view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }
  const selected=galleryKeys[cameraName]||cameraName;
  for(const b of all('button[data-camera]')){
    const key=b.dataset.camera;
    b.setAttribute('aria-pressed',key===selected);
    if(['rear','side','wheel','signature'].includes(key)){
      const next=galleryAngle(key,cameraName);
      b.title={rear:'Rear three-quarter',tail:'Straight rear view',side:'Side profile',sill:'Lower door and sill',
        wheel:'Front wheel',rearWheel:'Rear wheel',signature:'Headlamps',taillight:'Tail lamps'}[next];
    }
  }
  for(const b of all('[data-command]')){
    const [k,val]=b.dataset.command.split(':');
    if(!['app','browse','focus','resetAim'].includes(k))b.setAttribute('aria-pressed',val?String(s[k])===val:!!s[k]);
  }
  mixer(s.view==='cluster'&&!$('#mixer').hidden);
  for(const view of views)$('#'+view).hidden=view!==s.view;
  $('#journey').hidden=!['cluster','autonomous'].includes(s.view);
  $('#scenario').value=s.scenario;
  $('#left-set').textContent=s.driverTemp.toFixed(1)+'°';
  $('#right-set').textContent=s.passengerTemp.toFixed(1)+'°';
  $('#sound').setAttribute('aria-pressed',audio.playing);
  const silent=audio.muted||audio.volume===0||!audio.playing;
  if($('#sound').dataset.silent!==String(silent)){
    $('#sound').dataset.silent=silent;
    $('#sound').innerHTML=volumeGlyph(silent);
  }
  const score=$('#score-toggle'),remote=!!audio.record.soundcloud;
  score.querySelector('strong').textContent=audio.currentName();
  score.querySelector('small').textContent=audio.currentArtist();
  const sleeve=score.querySelector('img'),path='assets/mood/'+audio.record.art+'.jpg';
  if(sleeve.getAttribute('src')!==path)sleeve.src=path;
  score.title=audio.currentName()+' · '+audio.currentArtist();
  score.setAttribute('aria-label','Music details, '+score.title);
  $('#score-status').textContent=audio.error?'Audio unavailable':!remote?score.title:
    ({loading:'Connecting to SoundCloud',starting:'Starting playback',waiting:'Press play to listen',playing:audio.muted||!audio.volume?'Muted':'Forza Horizon 4 · Bass Arena'})[audio.phase]||'Forza Horizon 4 · Bass Arena';
  $('#score-retry').hidden=remote&&!audio.error;
  $('#score-widget').inert=!remote||audio.error;
  $('#score-film').hidden=!remote;
  const soundLabel=!audio.playing?'Play music':silent?'Unmute music':'Pause music';
  $('#sound').setAttribute('aria-label',soundLabel);
  $('#sound').title=soundLabel+' · '+audio.currentName();
  $('#encoder-mute').setAttribute('aria-pressed',audio.muted);
  $('#encoder-mute').textContent=audio.muted?'Unmute':'Mute';
  $('#motion').setAttribute('aria-pressed',s.reducedMotion);
  $('#paint-name').textContent=paints[s.paint];
  document.body.dataset.body=s.bodyStyle;
  $('#coachwork').setAttribute('aria-busy',!!nextStyle);
  for(const b of all('[data-style]')){
    b.setAttribute('aria-pressed',b.dataset.style===s.bodyStyle);
    b.toggleAttribute('data-pending',b.dataset.style===nextStyle);
    b.disabled=!!nextStyle||!vehicle?.state.ready;
  }
  $('#edition').textContent='0'+(views.indexOf(s.view)+1)+' / 04';
  $('#hint').textContent=({showroom:'Drag to orbit  ·  Scroll to zoom  ·  Select a door',cluster:'Tap a widget  ·  ← → Browse  ·  ↑ ↓ Flip  ·  Hold to open',console:parked(s)?'Swipe cards sideways  ·  Drag a card up to Panorama  ·  Pull down for controls':'Tap the route card or hold the wheel menu to pin navigation',autonomous:'Assisted driving simulation  ·  Wolfsburg, Germany'})[s.view];
  if(s.view==='showroom'){
    const hint={
      rear:'Select Rear again for a straight view  ·  Optics for tail lamps',
      tail:'Rear for three-quarter view  ·  Optics for tail lamps',
      side:'Select Profile again to inspect the lower door and sill',
      sill:'Profile for the full side view  ·  Wheel for the rear rim',
      wheel:'Select Wheel again for the rear wheel',
      rearWheel:'Select Wheel again for the front wheel',
      taillight:'Switch the lights off and on  ·  Optics for headlamps',
      signature:'Select Optics again for the tail lamps'
    }[cameraName];
    if(hint)$('#hint').textContent=hint;
  }
  if(s.view==='console'&&!['home','map'].includes(s.app))$('#hint').textContent='Esc to return  ·  1–4 to switch views';
  if(s.view==='console'&&s.app==='panorama')$('#hint').textContent='Drag to arrange  ·  Select a widget to remove it  ·  Esc to return';
  if(s.view==='console'&&s.app==='audio')$('#hint').textContent='Swipe the cover to skip  ·  Tap the timeline to seek  ·  Art light matches the cabin';
  if(s.view==='cluster'&&cameraName==='dial')$('#hint').textContent='Drag or scroll the dial to adjust volume  ·  Press to mute';
  if(s.view==='cluster'&&cameraName==='gauges')$('#hint').textContent='Choose a drive mode  ·  M to cycle  ·  Esc to return';
  if(s.view==='cluster'&&cameraName==='detail')$('#hint').textContent='Tap the display or the temperature keys  ·  Drag outside the display to look around';
  if(s.view==='cluster'&&['keys','rightKeys'].includes(cameraName))$('#hint').textContent='Drag the temperature up or down  ·  Hold either end to repeat';
  if(s.view==='console'&&s.app==='assist')$('#hint').textContent='Tap the car to change viewing distance  ·  Simulated driving';
  if(s.view==='console'&&s.app==='clock')$('#hint').textContent='Select a wallpaper  ·  Tap the clock to return';
  if(s.view==='console'&&s.app==='apps')$('#hint').textContent=s.editPin<0?'Choose the three shortcuts on your home screen':'Choose a slot, then an app  ·  Changes save automatically';
  if(s.view==='console'&&s.app==='map')$('#hint').textContent='Select a place  ·  Tap the route card to pin navigation';
  if(s.view==='showroom')$('#launch').firstChild.nodeValue=roadVisible()?'Driver view ':'Enter cockpit ';
  ui?.invalidate();
}
function pose(name){
  const cabin=vehicle?.descriptor?.views[name];
  const ratio=innerWidth/innerHeight;
  let [p,q,fov]=cabin?[cabin.position,cabin.target,name==='driver'?61:57]:presets[name]||presets.front;
  p=V(p);q=V(q);
  if(s.bodyStyle==='fastback'){
    if(name==='mirror')q.y-=.03;
    if(name==='sill'){
      p.set(-1.12,.465,3.13);q.set(-.245,.365,.927);fov=29;
    }
    if(name==='taillight'){
      p.set(-3.53,1.008,-1.71);q.set(-2.411,.788,-.627);fov=24;
    }
    if(name==='side'){p.set(-.065,.783,12.16);q.x=-.065;fov=16.45;}
    if(name==='front'){p.set(5.93,1.48,8.45);q.set(.18,.623,0);fov=18.94;}
  }
  if(name==='center'&&ratio>1.31)fov=51;
  if(name==='driver'){
    // The upper frit of the glass must sit above the driver's field of view.
    // Correct at the eye, retaining the header and its reflection in the scene.
    if(roadVisible()){
      p.set(-.223,1.20,-.392);q.set(.682,1.024,-.24);fov=58;
    }else{
      p.set(-.285,1.2,-.392);q.set(.682,.914,-.161);fov=59;
    }
    if(ratio>=1.05&&ratio<1.48)fov+=5;
  }
  if(cabin&&ratio<.9){
    q.z=name==='driver'?-.466:0;fov=78;
    if(name==='center'){
      p.x=-.78;q.y=.985;
      fov=Math.min(107,Math.max(68,Math.atan(.566/ratio)*360/Math.PI));
    }
  }
  if(['front','side','rear','top','tail'].includes(name)){
    // Preserve lens distance in portrait. Only open up the vertical
    // field of view so that a quarter view retains all four corners.
    const portrait=ratio<.82;
    const halfWidth=name==='tail'?1.438:name==='side'?(portrait?2.94:3.04):name==='top'?3.12:(portrait?(name==='front'?2.63:2.54):2.87);
    if(name==='top'){p.set(0,8.65,.09);fov=29;}
    let halfHeight=halfWidth/ratio;
    // Keep the projected silhouette between the controls. These spans
    // include the mirrors and the overhangs of both bodies, in metres.
    if(!quality.capture&&ratio>1&&innerHeight<=565){
      const header=getComputedStyle($('.chrome'));
      const inset=Math.max(parseFloat(header.paddingLeft),parseFloat(header.paddingRight))||0;
      const rail=parseFloat(getComputedStyle($('.sky')).width)||100;
      const freeWidth=Math.max(.48,1-2*(inset+rail+12)/innerWidth);
      const dock=getComputedStyle($('#gallery-controls'));
      const bottom=(parseFloat(dock.bottom)||8)+(parseFloat(dock.height)||43)+10;
      const freeHeight=Math.max(.36,1-2*bottom/innerHeight);
      const [x,y]={front:[2.42,.94],rear:[2.51,.99],tail:[1.36,.88],side:[2.67,.83],top:[2.81,1.36]}[name];
      halfHeight=Math.max(halfHeight,x/(freeWidth*ratio),y/freeHeight);
    }else if(!quality.capture&&name==='tail'&&innerHeight<=720){
      // The roof sits below the stacked selectors on short and square displays.
      const inset=ratio>1.2?153:163;
      halfHeight=Math.max(halfHeight,.79/Math.max(.32,1-2*inset/innerHeight));
    }else if(!quality.capture&&name==='top'&&ratio>1&&innerWidth<=1120&&innerHeight<725){
      // Compact tablets have a second row of controls below the vehicle.
      const freeHeight=1-2*(.068+123/innerHeight);
      halfHeight=Math.max(halfHeight,1.145/freeHeight);
    }
    fov=Math.max(fov,2*Math.atan(halfHeight/p.distanceTo(q))*180/Math.PI);
    if(portrait&&name!=='top')q.y=name==='tail'&&innerHeight<=720?(innerHeight<566?.55:.672):.50;
  }else if(name==='sill'||name==='taillight'){
    if(ratio<1.1){
      if(name==='taillight')q.set(-2.394,s.bodyStyle==='fastback' ? .79 : .838,-.69);
      else if(s.bodyStyle==='fastback')q.set(-.617,.33,.897);
      else q.set(-1.074,.318,.96);
    }
    const width=name==='taillight'?.421:.397;
    fov=Math.max(fov,2*Math.atan(width/(ratio*p.distanceTo(q)))*180/Math.PI);
  }else if(ratio<1.1&&(name==='wheel'||name==='rearWheel'||name==='signature')){
    // Keep the tyre clear of the scene selector, and centre the
    // outboard projector array when the roundel drops out of frame.
    const wheel=name!=='signature';
    if(wheel)q.y=.368;
    else q.set(2.25,.685,.697);
    const halfWidth=wheel?.443:.397;
    fov=Math.max(fov+15,2*Math.atan(halfWidth/(p.distanceTo(q)*ratio))*180/Math.PI);
  }else if(mirrorViews.includes(name)){
    const halfSpan=name==='mirror'?.161:.138;
    fov=Math.max(fov,2*Math.atan(halfSpan/(ratio*p.distanceTo(q)))*180/Math.PI);
  }else if(name==='craft'){
    if(ratio<1.14){
      p.set(-.21,1.115,-.398);q.set(.245,.84,-.399);
      fov=Math.max(48,2*Math.atan(.428/ratio)*180/Math.PI);
    }else fov=Math.max(42,2*Math.atan(.66/ratio)*180/Math.PI);
  }else if(name==='dial'){
    fov=Math.max(30,2*Math.atan(.348/ratio)*180/Math.PI);
  }else if(name==='doorTrim'&&ratio<1.1){
    p.set(-.063,1.09,.075);q.set(.28,.789,.692);
    fov=Math.max(46,2*Math.atan(.35/ratio)*180/Math.PI);
  }else if(name==='seats'&&ratio<1.1){
    p.set(.489,1.121,-.275);q.set(-.358,.858,-.401);
    fov=Math.max(62,2*Math.atan(.366/ratio)*180/Math.PI);
  }else if(name==='keys'||name==='rightKeys'){
    const sign=name==='keys'?-1:1;
    const screen=vehicle.descriptor.screens.find(o=>o.kind==='console');
    const local=a=>V(a).applyAxisAngle(axis,screen.rotationY).add(V(screen.position));
    p=local([sign*.196,-.122,.248]);
    q=local([sign*.156,-.155,.004]);
    fov=Math.max(20,2*Math.atan(.337/ratio)*180/Math.PI);
  }else if(name==='gauges'){
    q=vehicle.instrumentPoint('cluster',.513,.49);
    p.set(.044,1.216,q.z+.081);
    const width=.251;
    fov=Math.max(13.5,2*Math.atan(width/(p.distanceTo(q)*ratio))*180/Math.PI);
  }else if(name==='skyline'){
    const focus=s.focusSlot>=0;
    if(focus||ratio<1){
      // The camera travels along the actual laminate. The physical
      // projection and the lens use the same point on the bent surface.
      q=focus?vehicle.instrumentPoint('ribbon',(s.focusSlot+.5)/6,.5):vehicle.instrumentPoint('cluster',.55,.5);
      p=V([.105,1.225,q.z*.72]);
      const halfWidth=focus?(ratio<1?.147:.245):.275;
      fov=Math.max(19,Math.atan(halfWidth/(p.distanceTo(q)*ratio))*360/Math.PI);
    }else{
      // In the interactive view, leave both temperature controls above the camera dock.
      fov=Math.max(quality.capture?30:44,2*Math.atan(.794/ratio)*180/Math.PI);
      if(!quality.capture)q.y-=.125*THREE.MathUtils.smoothstep(ratio,1.24,1.94);
    }
  }else if(name==='detail'){
    fov=Math.max(quality.capture?27:32,2*Math.atan(.391/ratio)*180/Math.PI);
  }else if(!cabin&&ratio<1.1)fov+=17;
  if(s.bodyStyle==='fastback'&&(cabin||trimViews.includes(name)||
    ['skyline','detail','gauges','keys','rightKeys'].includes(name))){
    p.add(vehicle.cockpitOffset);q.add(vehicle.cockpitOffset);
    if(name==='leftMirror'||name==='rightMirror')q.set(.339,.955,Math.sign(q.z)*1.016);
  }
  const road=rotation();
  if(road&&!['follow','drone','kerb'].includes(name)){p.applyAxisAngle(axis,road);q.applyAxisAngle(axis,road);}
  if(!road&&['follow','drone','kerb'].includes(name)){p.applyAxisAngle(axis,-Math.PI/2);q.applyAxisAngle(axis,-Math.PI/2);}
  return {p,q,fov};
}
function applyPose(p,q,fov){
  scene.camera.position.copy(p);scene.controls.target.copy(q);scene.camera.lookAt(q);
  if(scene.camera.fov!==fov){scene.camera.fov=fov;scene.camera.updateProjectionMatrix();}
}
function finishCamera(){
  const near=detailViews.includes(cameraName);
  scene.controls.enabled=s.view==='showroom'&&!quality.capture;
  scene.controls.minDistance=near?1.28:3.65;
  // Leave room for the longer profile lens in the interactive orbit.
  scene.controls.maxDistance=near?6:cameraName==='side'?12.25:10.8;
  travel=null;
}
function fly(name,{instant=false,entry=false}={}){
  if(!scene||!vehicle?.state.ready)return;
  const old=cameraName;
  if(trimViews.includes(name)&&!trimViews.includes(old))priorCabin=old;
  if(mirrorViews.includes(name)&&!mirrorViews.includes(old))priorTrim=trimViews.includes(old)?old:priorCabin;
  cameraName=name;
  inspectionSlot=s.focusSlot;inspectionMove=null;
  const to=pose(name);
  scene.controls.enabled=false;
  if(travel?.entry)s.doors.FL=travel.wasOpen;
  const from=scene.camera.position.clone(),aim=scene.controls.target.clone();
  const close=!!vehicle.descriptor.views[old]||!!vehicle.descriptor.views[name];
  if(instant||s.reducedMotion||quality.capture||(!entry&&close)||s.view!=='showroom'&&!entry){
    applyPose(to.p,to.q,to.fov);finishCamera();
  }else if(entry){
    const wasOpen=s.doors.FL;s.doors.FL=true;
    const path=vehicle.descriptor.ingress.map(V);
    path.forEach((point,i)=>point.addScaledVector(vehicle.cockpitOffset,i/(path.length-1)));
    const spline=new THREE.CatmullRomCurve3([...path,to.p]);
    travel={start:s.time,entry:true,wasOpen,spline,to,duration:2.14};
    applyPose(path[0],V([.16,.96,-.34]),50);
  }else{
    const a=new THREE.Spherical().setFromVector3(from.clone().sub(aim));
    const b=new THREE.Spherical().setFromVector3(to.p.clone().sub(to.q));
    b.theta=a.theta+Math.atan2(Math.sin(b.theta-a.theta),Math.cos(b.theta-a.theta));
    travel={start:s.time,a,b,aim,fov:scene.camera.fov,to,duration:.94};
    // Close-ups switch to an optical cut to avoid sweeping through a wheel.
    if(detailViews.includes(name)||detailViews.includes(old)){
      applyPose(to.p,to.q,to.fov);finishCamera();
    }
  }
  status();
}
function animateCamera(){
  if(s.view==='cluster'&&cameraName==='skyline'&&!travel){
    if(inspectionSlot!==s.focusSlot){
      inspectionSlot=s.focusSlot;
      const start=scene.camera.position.clone();
      const at=scene.camera.getWorldDirection(new THREE.Vector3()).add(start);
      inspectionMove={start,at,fov:scene.camera.fov,begin:s.time,target:pose('skyline')};
    }
    if(inspectionMove){
      const {start,at,fov,begin,target}=inspectionMove;
      const u=s.reducedMotion?1:Math.min(1,(s.time-begin)/.54);
      const mix=u*u*(3-2*u);
      applyPose(start.clone().lerp(target.p,mix),at.clone().lerp(target.q,mix),THREE.MathUtils.lerp(fov,target.fov,mix));
      if(u===1)inspectionMove=null;
    }
  }
  if(!travel)return;
  const t=travel,ratio=Math.min(1,(s.time-t.start)/t.duration);
  const k=ratio*ratio*(3-2*ratio),blend=THREE.MathUtils.lerp;
  if(t.entry){
    const u=Math.max(0,(k-.24)/.76);
    applyPose(t.spline.getPoint(u),V([.16,.96,-.34]).lerp(t.to.q,u),blend(50,t.to.fov,u));
  }else{
    const q=t.aim.clone().lerp(t.to.q,k);
    const p=new THREE.Vector3().setFromSphericalCoords(blend(t.a.radius,t.b.radius,k),blend(t.a.phi,t.b.phi,k),blend(t.a.theta,t.b.theta,k));
    applyPose(p.add(q),q,blend(t.fov,t.to.fov,k));
  }
  if(ratio===1){if(t.entry)s.doors.FL=t.wasOpen;finishCamera();}
}
function world(){
  if(!scene||!vehicle?.state.ready)return;
  vehicle.group.rotation.y=rotation();
  scene.setShowroomActive(!roadVisible());scene.setScene(s.environment);
  road.setActive(roadVisible(),s.view==='cluster'&&cameraName!=='driver'?'interior':s.view);
}
function navigate(view,entry=false){
  if(!views.includes(view))return;
  if(!vehicle?.state.ready){pendingView={view,entry};return;}
  if(s.view!==view)$('#notice').hidden=true;
  if(view==='console'&&s.view!=='console')lastView=s.view;
  if(view==='cluster'&&s.view==='showroom')s.enteredAt=s.time;
  demo.setView(view);
  const name={showroom:'front',cluster:'driver',autonomous:'follow',console:'center'}[view];
  fly(name,{instant:!entry,entry:entry&&s.scenario==='PARKED'});
  world();status();ui.draw(0,true);
}
async function scenario(name){
  if(!vehicle?.state.ready)return;
  if(name!=='PARKED'&&name!=='CHARGING'&&!roadReady){
    notify('Preparing Wolfsburg…');await roadPromise;
    if(!roadReady){notify('Road scene unavailable. Reload to try again.');return;}
  }
  if(name==='PARKED'&&s.scenario!=='PARKED'){
    const {soc,electric,trip}=s;
    demo.setScenario(name);
    electric.instant=0;
    Object.assign(s,{soc,electric,trip,range:Math.round(soc*5)});
  }else if(!demo.setScenario(name))return;
  Object.keys(s.doors).forEach(d=>s.doors[d]=false);
  if(!parked(s)){
    if(s.app==='energy')s.energyView='trip';
    s.reactive=false;ui.map?.center();
    if(s.app==='clock'){s.app='home';s.lastApp='home';}
    if(s.app==='assist'&&(s.view==='console'||s.view==='cluster'&&cameraName==='detail')){
      world();fly(cameraName,{instant:true});
    }
    else navigate(s.view==='autonomous'?'autonomous':'cluster');
  }else{
    if(s.charging){s.app='energy';s.energyView='charge';}
    if(s.view==='console'&&s.scenario==='PARKED'&&s.app!=='assist')s.app='home';
    world();fly(cameraName,{instant:true});
  }
  status();
}
function expandScore(open,focus=false){
  const toggle=$('#score-toggle');
  if(open&&clean)presentation(false);
  $('#score-panel').inert=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(focus)(open?$('#score-close'):toggle).focus({preventScroll:true});
}
function changed(id){
  if(id==='player')expandScore(true,true);
  if(id.startsWith('aim:'))return;
  if(['mute','volume','volumeUp','volumeDown'].includes(id)){
    if(id==='mute')vehicle.press('volumeDial',s.time,true);
    if(s.view!=='console'||s.app!=='audio')showLevel();
  }
  if(s.view==='cluster'&&cameraName==='skyline'&&id.startsWith('app:')){
    fly('detail');world();
  }
  if(id==='motion'&&s.reducedMotion&&travel)fly(cameraName,{instant:true});
  if(id.startsWith('environment:'))scene.setScene(s.environment);
  if(id==='mode'&&s.view==='showroom')notify('Drive mode  ·  '+s.mode.toUpperCase());
  // The expanded display already shows both temperatures in its fixed dock.
  if(s.view!=='console'&&!['keys','rightKeys','skyline'].includes(cameraName)&&(id.includes('-up')||id.includes('-down')))notify((id.startsWith('driver')?'Driver  ':'Passenger  ')+(id.startsWith('driver')?s.driverTemp:s.passengerTemp).toFixed(1)+'°');
  status();
}
// Leave the actual glass, physical key events and safety prompts active when
// the site's navigation and camera controls are out of the composition.
let clean=false,restoreTimer;
function revealControl(){
  if(!clean)return;
  const button=$('#restore-controls');
  button.classList.remove('quiet');
  clearTimeout(restoreTimer);
  restoreTimer=setTimeout(()=>button.classList.add('quiet'),2450);
}
function presentation(on){
  clean=on;
  document.body.toggleAttribute('data-clean',on);
  const restore=$('#restore-controls');
  restore.hidden=!on;
  if(on){
    expandScore(false);mixer(false);
    $('#notice').hidden=true;
    document.activeElement?.blur?.();
    revealControl();
  }else{
    clearTimeout(restoreTimer);
    $('#focus-view').focus({preventScroll:true});
  }
}
function initControls(){
  for(const b of all('[data-style]'))b.onclick=()=>chooseBody(b.dataset.style);
  $('#focus-view').onclick=()=>presentation(true);
  $('#restore-controls').onclick=()=>presentation(false);
  addEventListener('pointermove',revealControl,{passive:true});
  addEventListener('pointerdown',revealControl,{passive:true,capture:true});
  $('#wheel-access').innerHTML=icon('steering-wheel');
  $('#palette').innerHTML=colours.map((color,i)=>`<button data-command="colour:${i}" title="${lightNames[i]}" aria-label="${lightNames[i]}" style="--tint:${color}"></button>`).join('');
  $('#cabin-light').onclick=()=>{s.app='light';ui.invalidate();mixer($('#mixer').hidden);status();};
  $('#dismiss').onclick=()=>mixer(false);
  $('#lamp-hue').oninput=e=>command('hue',e.target.valueAsNumber/359);
  $('#lamp-level').oninput=e=>command('level',e.target.valueAsNumber/100);
  $('#swatches').innerHTML=Object.entries(paints).map(([hex,name])=>`<button data-command="paint:${hex}" title="${name}" aria-label="${name} paint" style="--paint:${hex}"></button>`).join('');
  $('#motion').innerHTML=icon('wave-sine');
  $('[data-command="lights"]').innerHTML=icon('headlights');
  for(const el of all('button[data-view]'))el.onclick=()=>navigate(el.dataset.view);
  for(const el of all('button[data-camera]'))el.onclick=()=>{
    if(el.dataset.camera==='interior')navigate('cluster',true);
    else {fly(galleryAngle(el.dataset.camera,cameraName));world();}
  };
  for(const el of all('[data-command]'))el.onclick=()=>{
    command(el.dataset.command);if(el.dataset.command.startsWith('app:'))navigate('console');
  };
  function backToCabin(){
    fly(mirrorViews.includes(cameraName)?priorTrim:priorCabin);
    world();
  }
  $('#trim-exit').onclick=backToCabin;
  $('#mirror-exit').onclick=backToCabin;
  const score=$('#score-toggle'),panel=$('#score-panel');
  score.onclick=()=>expandScore(panel.inert,true);
  $('#score-close').onclick=()=>{
    if(score.getClientRects().length)expandScore(false,true);
    else {expandScore(false);$('#display [data-id="player"]')?.focus({preventScroll:true});}
  };
  $('#score-library').onclick=()=>{expandScore(false);command('app:audio');navigate('console');};
  $('#score-retry').onclick=()=>audio.feature();
  $('#score-film').onclick=()=>audio.pause();
  document.addEventListener('pointerdown',e=>{
    if(!panel.inert&&!panel.contains(e.target)&&!e.target.closest('#score-toggle,#sound'))expandScore(false);
  });
  document.addEventListener('focusin',e=>{
    if(!panel.inert&&!panel.contains(e.target)&&!e.target.closest('#score-toggle,#sound'))expandScore(false);
  });
  $('#motion').onclick=()=>command('motion');
  $('#sound').onclick=()=>{
    const playing=audio.playing,muted=audio.muted||audio.volume===0;
    if(!audio.volume)command('volume',.22);
    else if(muted)command('mute');
    if(audio.error&&audio.record.soundcloud)expandScore(true,true);
    if(!playing||!muted)command('play');
  };
  $('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notify('Full screen is unavailable in this browser.');}};
  if(!document.fullscreenEnabled)$('#fullscreen').hidden=true;
  audio.onUpdate(status);
  $('#scenario').onchange=e=>scenario(e.target.value);
  $('#drive').onclick=()=>scenario(parked(s)&&!s.charging?'ARRIVING':'PARKED');
  let look;
  const stage=scene.renderer.domElement;
  stage.addEventListener('pointerdown',e=>{
    if(s.view!=='cluster'||travel||!e.isPrimary)return;
    if(!$('#mixer').hidden)mixer(false);
    inspectionMove=null;
    look={x:e.clientX,y:e.clientY,rotation:new THREE.Euler().setFromQuaternion(scene.camera.quaternion,'YXZ')};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>{
    if(!look||s.view!=='cluster')return;
    const r=look.rotation.clone();
    r.y+=(e.clientX-look.x)*.003;r.x=THREE.MathUtils.clamp(r.x+(e.clientY-look.y)*.0025,-1.15,.5);
    scene.camera.quaternion.setFromEuler(r);
    scene.camera.getWorldDirection(scene.controls.target).add(scene.camera.position);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,()=>look=null);
  $('#retry').onclick=()=>scene?loadVehicle():location.reload();
  addEventListener('keydown',e=>{
    if(!panel.inert){
      if(e.key==='Escape'){expandScore(false,true);return;}
      if(panel.contains(e.target))return;
      if(e.key.toLowerCase()==='h'||['1','2','3','4'].includes(e.key))expandScore(false);
    }
    if(e.key==='Escape'){
      if(clean){presentation(false);return;}
      if(s.focusSlot>=0&&s.view==='cluster'){command('focus:exit');return;}
      if(!$('#mixer').hidden){mixer(false);return;}
      if(s.view==='cluster'&&trimViews.includes(cameraName)){backToCabin();return;}
      if(s.view==='cluster'&&cameraName==='gauges'){fly('driver');world();return;}
      if(s.view==='cluster'&&['keys','rightKeys','skyline'].includes(cameraName)){
        fly('detail');world();return;
      }
      if(s.view==='console'&&s.app!=='home')command('back');
      else navigate(s.view==='console'?lastView:'showroom');
      return;
    }
    if(e.metaKey||e.ctrlKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if(e.key.toLowerCase()==='h'&&!e.repeat){presentation(!clean);return;}
    if(s.view==='cluster'&&$('#mixer').hidden){
      if(cameraName==='dial'&&['ArrowUp','ArrowDown','+','=','-','0'].includes(e.key)){
        e.preventDefault();command(e.key==='0'?'mute':['ArrowDown','-'].includes(e.key)?'volumeDown':'volumeUp');return;
      }
      if(['keys','rightKeys'].includes(cameraName)&&['ArrowUp','ArrowDown','-','+','='].includes(e.key)){
        const side=cameraName==='keys'?'driver':'passenger';
        const down=['ArrowDown','-'].includes(e.key);
        vehicle.moveRocker(side,down?-1:1,s.time);
        e.preventDefault();command(side+(down?'-down':'-up'));return;
      }
      const key={ArrowLeft:'browse:previous',ArrowRight:'browse:next',ArrowUp:'focus:page',ArrowDown:'focus:page'}[e.key];
      if(key){e.preventDefault();command(key.startsWith('focus')&&s.focusSlot===-1?'browse:next':key);return;}
      if(e.key==='Enter'&&s.focusSlot>=0&&e.target.tagName!=='BUTTON'){e.preventDefault();command('focus:open');return;}
    }
    if(['1','2','3','4'].includes(e.key))navigate(views[+e.key-1]);
    if(e.key.toLowerCase()==='l')command('lights');
    if(e.key.toLowerCase()==='m')command('mode');
    if(e.key.toLowerCase()==='p')command('pin');
  });
  addEventListener('resize',()=>{scene.resize();fly(cameraName,{instant:true});ui.draw(0,true);});
  reduced.addEventListener('change',()=>{s.reducedMotion=reduced.matches;changed('motion');});
  document.addEventListener('visibilitychange',()=>prev=0);
}
function advance(dt,fixed=false){
  demo.tick(dt);animateCamera();
  if(roadVisible()&&demo.route){
    const a=roadFrame(demo.route,s.distance),b=roadFrame(demo.route,s.distance+5);
    const steer=-Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
    s.steer=THREE.MathUtils.lerp(s.steer,steer*1.9,fixed?1:Math.min(1,dt*5));
  }else s.steer=0;
  s.beat=s.reactive?audio.levels(16)?.[0]||0:0;
  s.hudInView=s.view==='cluster'&&roadVisible()&&cameraName==='driver'&&!s.routeComplete&&s.hud&&scene.camera.position.length()<1.93;
  ui.draw(dt,fixed);wheelStatus();
  s.mediaVolume=audio.volume;s.mediaMuted=audio.muted;
  vehicle.update(s,dt,fixed,audio.playing);
  road.update(dt);
  refreshOptics();
}
function frame(ms){
  if(document.hidden||!vehicle?.state.ready){prev=0;return;}
  const elapsed=prev?(ms-prev)/1000:0,dt=Math.min(elapsed,.1);prev=ms;
  advance(dt);
  if(s.view!=='console'){
    scene.render(s.time);
    if(elapsed>0){
      quality.sample(elapsed);frameSeconds+=elapsed;renderFrames++;
      if(frameSeconds>=1){fps=Math.round(renderFrames/frameSeconds);renderFrames=frameSeconds=0;}
    }
  }
}
function failure(msg){
  $('#load').hidden=false;$('#load span').textContent=msg;$('#load progress').hidden=true;
  $('#model-fallback').hidden=false;$('#retry').hidden=false;
}
async function loadVehicle(){
  if(loading)return;loading=true;
  $('#retry').hidden=true;$('#load progress').hidden=false;$('#load span').textContent='Preparing the GT';
  if(!await vehicle.load(ui.canvases,s.bodyStyle)){
    failure('3D unavailable · Still preview');loading=false;return;
  }
  $('#model-fallback').hidden=true;$('#load').hidden=true;loading=false;
  fly('front',{instant:true});world();status();
  if(!quality.capture&&!pendingView&&preview.get('doors')==='open'&&parked(s)&&s.view==='showroom'){
    for(const id of Object.keys(s.doors))s.doors[id]=true;
  }
  s.startedAt=s.time;advance(0,true);scene.render(0);
  if(!quality.capture&&!pendingView){
    const launch=new URLSearchParams(location.search).get('view');
    if(['front','side','rear','top','tail',...detailViews].includes(launch)){
      fly(launch,{instant:true});status();
    }
    else if(['panorama','detail','gauges','keys','rightKeys','skyline',...trimViews].includes(launch)){
      navigate('cluster');fly(launch==='panorama'?'center':launch,{instant:true});status();
    }
    else if(launch==='cockpit')navigate('cluster');
    else if(launch==='home')navigate('console');
    else if(['flow','trip','editor','controls','climate','lighting','media','albums','sound','energy','map','settings','car','apps','assist','clock'].includes(launch)){
      const app={flow:'energy',trip:'energy',editor:'panorama',controls:'quick',lighting:'light',media:'audio',albums:'audio',sound:'audio'}[launch]||launch;
      if(launch==='albums'||launch==='sound')audio.action('layout',launch==='albums'?'covers':'eq');
      command('app:'+app);
      if(launch==='trip')command('energyView:trip');
      if(launch==='flow')command('powerDetail');
      navigate('console');
    }
    else if(views.includes(launch))navigate(launch);
    if(preview.get('clean')==='1')presentation(true);
  }
  if(pendingView){const {view,entry}=pendingView;pendingView=null;navigate(view,entry);}
  roadPromise=road.build().then(()=>{roadReady=true;scene.prepareRoad(road.group);}).catch(e=>{console.warn(e.message);});
  await Promise.all([roadPromise,ui.ensureMap(),document.fonts.ready,scene.ready,preloadArt()]);
  ui.draw(0,true);
}
try{
  scene=createAtelier($('#stage'),quality);
  vehicle=createVehicle(quality,v=>$('#load progress').value=v);
  scene.scene.add(vehicle.group);
  road=createPerception(scene,vehicle,demo,quality);
  refreshOptics=createOptics({scene,vehicle,quality,road,s});
  command=createControls({demo,audio,storage,scenario,navigate,notify,changed,getMap:()=>ui?.map});
  ui=createCockpitUI({s,demo,audio,quality,command,notify,vehicle,scene});
  initControls();status();
  if(!quality.capture)audio.autoplay();
  const ready=loadVehicle();
  if(!quality.capture)scene.renderer.setAnimationLoop(frame);
  window.__aura={ready,get state(){return structuredClone(s);},get camera(){return cameraName;},
    get audio(){return {playing:audio.playing,phase:audio.phase,source:audio.source,track:audio.currentName(),index:audio.index,artist:audio.currentArtist(),liked:audio.liked,shuffle:audio.shuffle,repeat:audio.repeat,tone:audio.tone,bands:audio.bands,pan:audio.pan,layout:audio.layout,muted:audio.muted,queue:audio.queue,duration:audio.duration,elapsed:audio.elapsed,error:audio.error,volume:audio.volume}},get model(){return {...vehicle.state};},get quality(){return quality.tier;},get fps(){return fps;},
    get render(){return scene.getRenderSize();},get view(){return s.view;},get map(){return !!ui.map?.ready;},
    get street(){return roadReady;},get angles(){return vehicle.doorAngles;},
    get instance(){return vehicle.bodyInstance;},get wheels(){return vehicle.wheelAngles;},
    get calls(){return scene.renderer.info.render.calls;},get targets(){return ui.hit;},
    projectAction:(id,bridge)=>vehicle.actionPoint(id,scene.camera,bridge),
    project:(...args)=>vehicle.screenPoint(...args,scene.camera)};
  if(quality.capture){
    const {createStudio}=await import('./studio.js');
    window.__studio=createStudio({s,demo,vehicle,scene,ui,road,advance,world,applyPose,pose,navigate,command,scenario});
  }
}catch(e){console.error(e);failure('Unable to start WebGL · Still preview');$('#retry').onclick=()=>location.reload();}
