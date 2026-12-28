import {finishes} from './skin.js';
import {initPanorama,editRibbon,lightByMode,setFocus,stepFocus,validSlots,slotIndex,widgets} from './panorama.js';
export const shortcuts={
  light:['Lighting','auto-ambient'],quick:['My Modes','auto-view-dashboard'],energy:['Charging','auto-charge'],
  map:['Maps','auto-navigation'],audio:['Media','auto-music'],climate:['Climate','auto-fan'],
  car:['Vehicle','auto-car-front'],panorama:['Panorama','road-horizon'],assist:['Assist View','auto-assist'],
  settings:['Settings','auto-tune'],sound:['Sound','equalizer'],albums:['Albums','auto-album']
};
const validPins=a=>Array.isArray(a)&&a.length===3&&new Set(a).size===3&&a.every(id=>Object.hasOwn(shortcuts,id));
export const modes=['pure','drive','energy','gt'];
export const doors=['FL','FR','RL','RR'];
export const zones=['dash','doors','console','foot'];
export const colours=['#84e7fc','#86a8ff','#b8a1ff','#f098ba','#ffb376','#f9eacc','#87ebc5'];
export const presets=['Glacier','Atlantic','Iris','Rose','Ember','Pearl','Jade'];
export const paints={'#b69473':'Sandstone','#165566':'Petrol blue','#bb6a42':'Fired copper','#232931':'Carbon','#a1b4be':'Glacier silver','#772733':'Garnet','#075078':'Ion blue'};
// Hold luminance high enough for the perforated diffuser as the hue changes.
export function lampColour(t){
  const h=t*359/60;
  return '#'+[0,4,2].map(n=>{
    const k=(n+h)%6*2;
    return Math.round(165-85*Math.max(-1,Math.min(k-3,9-k,1))).toString(16).padStart(2,'0');
  }).join('');
}
export function lampHue(hex){
  const [r,g,b]=hex.substring(1).match(/../g).map(v=>parseInt(v,16));
  const hi=Math.max(r,g,b),d=hi-Math.min(r,g,b);
  if(!d)return 0;
  const h=hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
  return Math.min(1,(h+6)%6*60/359);
}
const storageKey='aura.gt.cabin.2';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function parked(s){return s.scenario==='PARKED'||s.charging||s.routeComplete;}
export function initCabin(s,storage) {
  const lamps=Object.fromEntries(zones.map((z,i)=>[z,{colour:colours[i===3?1:0],level:i===3?.45:.84}]));
  Object.assign(s,{app:'home',pinned:true,doors:Object.fromEntries(doors.map(id=>[id,false])),
    zone:'all',lamps,lighting:true,reactive:false,brightness:1,theme:'auto',environment:0,
    lastApp:'home',conditioning:true,mapList:'',selectedPOI:null,climatePulse:null,personal:null,startedAt:0});
  Object.assign(s,{mirrorMode:'glass',mirrorAim:{left:[0,0],right:[0,0]},antiGlare:true});
  Object.assign(s,{energyView:'charge',powerDetail:false,powerAngle:0});
  initPanorama(s);s.finish='auto';s.albumLight=false;s.pins=['light','quick','energy'];s.editPin=-1;s.assistNear=false;
  lightByMode(s,colours,zones);
  try {
    const p=JSON.parse(storage?.getItem(storageKey));
    if(p){
      if(['glass','camera'].includes(p.mirrorMode))s.mirrorMode=p.mirrorMode;
      if(typeof p.antiGlare==='boolean')s.antiGlare=p.antiGlare;
      for(const side of ['left','right']){
        const aim=p.mirrorAim?.[side];
        if(Array.isArray(aim)&&aim.length===2&&aim.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))s.mirrorAim[side]=aim;
      }
      if(Object.hasOwn(finishes,p.finish))s.finish=p.finish;
      if(validPins(p.pins))s.pins=p.pins;
      if(validSlots(p.slots))s.slots=p.slots;
      if(typeof p.linkMode==='boolean')s.linkMode=p.linkMode;
      if(typeof p.hud==='boolean')s.hud=p.hud;
      if(Number.isFinite(p.hudHeight))s.hudHeight=clamp(p.hudHeight,0,1);
      if([0,1,2].includes(p.deck))s.deck=p.deck;
      if(['day','auto','night'].includes(p.theme))s.theme=p.theme;
      if(modes.includes(p.mode))s.mode=p.mode;
      if(typeof p.brightness==='number')s.brightness=clamp(p.brightness,.42,1);
      if(typeof p.pinned==='boolean')s.pinned=p.pinned;
      if(typeof p.lighting==='boolean')s.lighting=p.lighting;
      if(zones.every(z=>/^#[\da-f]{6}$/i.test(p.lamps?.[z]?.colour)&&Number.isFinite(p.lamps[z].level)&&p.lamps[z].level>=0&&p.lamps[z].level<=1)){
        s.lamps=p.lamps;s.personal=structuredClone(s.lamps);s.linkMode=p.linkMode??false;
      }
    }
    if(s.linkMode)lightByMode(s,colours,zones);
  }catch{/* Preferences are optional in private browsing. */}
}
export function createControls({demo,audio,storage,notify,navigate,scenario,getMap,changed}) {
  const s=demo.state;
  function persist(){
    const {theme,mode,brightness,pinned,personal,slots,hud,hudHeight,deck}=s;
    // The temporary album palette must not replace the saved lighting policy.
    const {lighting,linkMode}=s.albumLight&&memory?memory:s;
    try{storage?.setItem(storageKey,JSON.stringify({mirrorMode:s.mirrorMode,mirrorAim:s.mirrorAim,antiGlare:s.antiGlare,finish:s.finish,pins:s.pins,theme,mode,brightness,pinned,lighting,slots,linkMode,hud,hudHeight,deck,lamps:personal}));return !!storage;}
    catch{return false;}
  }
  let memory,painted=-1;
  function albumColours(){
    if(!s.albumLight||audio.index===painted)return;
    zones.forEach((z,i)=>s.lamps[z].colour=audio.record.lights[i]);
    painted=audio.index;
  }
  audio.onUpdate?.(albumColours);
  function command(action,v) {
    const [a,b]=action.split(':');
    const activeZones=s.zone==='all'?zones:[s.zone];
    if(['colour','hue','recall','mode','linkMode','save'].includes(a)&&s.albumLight){
      if(a==='mode'||a==='linkMode')Object.assign(s,memory);
      memory=null;s.albumLight=false;
    }
    if(a==='albumLight'){
      if(s.albumLight){Object.assign(s,memory);memory=null;s.albumLight=false;}
      else{
        memory={lamps:structuredClone(s.lamps),lighting:s.lighting,linkMode:s.linkMode};
        s.albumLight=true;s.lighting=true;s.linkMode=false;painted=-1;albumColours();
      }
    }else if(['like','shuffle','repeat','library','tone','mute','layout','resetSound'].includes(a)){
      audio.action(a,b);
    }else if(a==='eq'){
      audio.adjust(b,v);
    }else if(a==='mirrorMode'&&['glass','camera'].includes(b)){
      s.mirrorMode=b;persist();
    }else if(a==='rearView'&&b==='center'){
      s.mirrorMode=s.mirrorMode==='glass'?'camera':'glass';persist();
    }else if(a==='antiGlare'){
      s.antiGlare=!s.antiGlare;persist();
    }else if(a==='aim'&&['left','right'].includes(b)){
      if(!parked(s))return;
      if(v)s.mirrorAim[b]=[clamp(v[0],-1,1),clamp(v[1],-1,1)];
      else persist();
    }else if(a==='resetAim'&&['left','right'].includes(b)){
      s.mirrorAim[b]=[0,0];persist();
    }else if(a==='finish'&&(b==='auto'||Object.hasOwn(finishes,b))){
      s.finish=b;s.modeAt=s.time;persist();
    }else if(['pick','slot','put','remove','resetSlots','undo'].includes(a)){
      editRibbon(s,a,b,v,{notify,persist,parked});
    }else if(a==='browse'){
      if(s.pedestrian)return;
      if(!stepFocus(s,b==='previous'?-1:1)){notify('Panorama is empty');return;}
    }else if(a==='focus'){
      if(s.pedestrian)return;
      if(b==='exit')setFocus(s,-1);
      else if(b==='page'&&s.focusSlot!==-1)setFocus(s,s.focusSlot,1-s.focusPage);
      else if(b==='open'&&s.focusSlot!==-1){
        const widget=s.slots[s.focusSlot];setFocus(s,-1);
        if(widget==='assist')return navigate('autonomous');
        if(widget==='time'&&parked(s))return command('app:clock');
        if(widget)return command('app:'+widgets[widget][2]);
      }else if(slotIndex(+b)){
        if(!s.slots[+b])return command('app:panorama');
        setFocus(s,+b,s.focusSlot===+b?1-s.focusPage:0);
      }
    }else if(a==='deck'){
      const n=b==='next'?(s.deck+1)%3:b==='prev'?(s.deck+2)%3:Number(b);
      if(![0,1,2].includes(n)||n===s.deck)return;
      s.deckFrom=s.deck;s.deck=n;s.deckAt=s.time;persist();
    }else if(a==='hud'){s.hud=!s.hud;persist();}
    else if(a==='hudHeight'){s.hudHeight=clamp(v,0,1);s.hud=true;persist();}
    else if(a==='linkMode'){
      s.linkMode=!s.linkMode;lightByMode(s,colours,zones);persist();
    }else if(a==='editPin'){
      if(!parked(s)){notify('Park to edit shortcuts');return;}
      s.editPin=s.editPin<0?0:-1;
    }else if(a==='pinIndex'){
      if(parked(s)&&s.editPin>=0&&[0,1,2].includes(+b))s.editPin=+b;
    }else if(a==='assign'){
      if(!parked(s)||s.editPin<0||!Object.hasOwn(shortcuts,b))return;
      const i=s.pins.indexOf(b);
      if(i>=0)s.pins[i]=s.pins[s.editPin];
      s.pins[s.editPin]=b;
      s.editPin=(s.editPin+1)%3;persist();
    }else if(a==='energyView'&&['charge','trip'].includes(b)){
      s.energyView=b;
    }else if(a==='powerDetail'){
      s.powerDetail=!s.powerDetail;s.powerAngle=0;
    }else if(a==='assistZoom'){s.assistNear=!s.assistNear;
    }else if(a==='app'){
      s.selected=null;s.editPin=-1;
      if(b==='clock'&&!parked(s))return;
      if(b==='energy'&&s.app!=='energy')s.energyView=parked(s)?'charge':'trip';
      if(b==='albums'||b==='sound'){
        const target=b==='albums'?'covers':'eq';
        audio.action('library','all');
        if(audio.layout!==target)audio.action('layout',target);
        return command('app:audio');
      }
      if(s.app!==b){s.lastApp=s.app;s.app=b;s.appAt=s.time;}
      s.mapList='';s.selectedPOI=null;
    }else if(a==='back'){
      if(s.app==='apps'&&s.editPin>=0)s.editPin=-1;
      else if(s.app==='audio'&&audio.layout==='eq')audio.action('layout','eq');
      else if(s.selectedPOI)s.selectedPOI=null;
      else if(s.mapList)s.mapList='';
      else {s.app=s.app==='home'?'home':s.lastApp;if(s.app==='clock'&&!parked(s))s.app='home';s.lastApp='home';s.selected=null;s.appAt=s.time;}
    }else if(a==='view')navigate(b);
    else if(a==='scenario')scenario(b);
    else if(a==='mode'){
      s.mode=modes.includes(b)?b:modes[(modes.indexOf(s.mode)+1)%modes.length];s.modeAt=s.time;
      lightByMode(s,colours,zones);persist();
    }
    else if(a==='pin'){
      if(b==='drag'&&!parked(s)){notify('Tap the route card or hold the wheel menu.');return;}
      s.pinned=b==='drag'||!s.pinned;persist();notify(s.pinned?'Navigation pinned to the driver display':'Navigation unpinned');
    }else if(a==='zone')s.zone=b;
    else if(a==='colour'){s.linkMode=false;for(const z of activeZones)s.lamps[z].colour=colours[Number(b)];s.lighting=true;}
    else if(a==='hue'){s.linkMode=false;for(const z of activeZones)s.lamps[z].colour=lampColour(clamp(v,0,1));s.lighting=true;}
    else if(a==='level'){for(const z of activeZones)s.lamps[z].level=clamp(v,0,1);s.lighting=true;}
    else if(a==='lighting'){
      s.lighting=!s.lighting;
      if(s.albumLight&&memory)memory.lighting=s.lighting;
      persist();
    }
    else if(a==='reactive'){
      if(!parked(s)){notify('Music lighting is available when parked.');return;}
      s.reactive=!s.reactive;if(s.reactive)s.lighting=true;
    }else if(a==='save'){s.linkMode=false;s.personal=structuredClone(s.lamps);notify(persist()?'Light scene saved':'Light scene saved for this session');}
    else if(a==='recall'&&s.personal){s.linkMode=false;s.lamps=structuredClone(s.personal);s.lighting=true;}
    else if(a==='theme'){s.theme=b;persist();}
    else if(a==='brightness'){s.brightness=clamp(.42+v*.58,.42,1);persist();}
    else if(a==='motion'){s.reducedMotion=!s.reducedMotion;}
    else if(a==='play'||a==='previous'||a==='next'||a==='track'){
      const result=a==='track'?audio.select(+b,true):a==='play'?audio.toggle():a==='next'?audio.next():audio.prev();
      result?.then(ok=>{if(ok===false)notify('Audio unavailable. Try another track.');});
    }else if(a==='seek')audio.seek(v);
    else if(a==='volume')audio.volume=v;
    else if(a==='volumeUp'||a==='volumeDown')audio.volume+=a==='volumeUp' ? .05 : -.05;
    else if(a.startsWith('door-')){
      if(!parked(s)){notify('Park first to open the doors.');return;}
      const id=a.slice(-2);s.doors[id]=!s.doors[id];
    }else if(a==='closeAll'){doors.forEach(id=>s.doors[id]=false);}
    else if(a==='lights')s.lights=!s.lights;
    else if(a==='paint'&&Object.hasOwn(paints,b)){s.paint=b;s.paintChosen=true;}
    else if(a==='environment'){s.environment=Number(b);}
    else if(a==='sync'){s.sync=!s.sync;if(s.sync)s.passengerTemp=s.driverTemp;}
    else if(a==='fan')s.fan=b?Number(b):(s.fan+1)%6;
    else if(a==='temperature'&&['driver','passenger'].includes(b)){
      const delta=16+Math.round(clamp(v,0,1)*24)*.5-s[b+'Temp'];
      if(delta){demo.temperature(b,delta);s.climatePulse={seat:b,warm:delta>0,time:s.time};}
    }
    else if(a==='vent')s.vent=b;
    else if(a==='conditioning')s.conditioning=!s.conditioning;
    else if(a.startsWith('driver-')||a.startsWith('passenger-')){
      const [seat,op]=a.split('-');
      if(op==='heat'){const k=seat+'Heat';s[k]=(s[k]+1)%4;}
      else if(op==='up'||op==='down'){demo.temperature(seat,op==='up'?.5:-.5);s.climatePulse={seat,warm:op==='up',time:s.time};}
    }else if(a==='limitPreset'&&[60,80,90,100].includes(+b))s.chargeTarget=+b;
    else if(a==='limit')s.chargeTarget=50+Math.round(v*10)*5;
    else if(a==='places'){s.mapList=b;s.selectedPOI=null;}
    else if(a==='place'){
      const poi=getMap()?.places[Number(b)];
      if(poi){
        if(s.app!=='map'){s.lastApp=s.app;s.app='map';}
        s.mapList=poi.properties.amenity;s.selectedPOI=poi;getMap().show(poi);
      }
    }
    else if(a==='map'){
      s.mapList='';s.selectedPOI=null;
      if(b==='overview'||b==='center')getMap()?.[b]();else getMap()?.zoom(b==='in'?1:-1);
    }
    changed(action);
  }
  return command;
}
