// The positions refer to sections of the physical windshield ribbon. Primary
// instruments live on their own surface and are never moved by an edit.
export const widgets={
  nav:['Route','auto-navigation','map'],media:['Media','auto-music','audio'],
  energy:['Range','auto-charge','energy'],climate:['Climate','auto-fan','climate'],
  trip:['Trip','auto-road','map'],time:['Clock','auto-clock','quick'],
  power:['Power','auto-speed','energy'],assist:['Assist','auto-steering','car'],
  light:['Lighting','auto-ambient','light']
};
export const layout=['nav','media','energy','power','climate','time'];
export const palette={drive:'#80efff',pure:'#d8f4eb',energy:'#78edb3',gt:'#ff865a'};
export const profiles={drive:[5,5,5,5],pure:[2,2,2,2],energy:[6,6,6,6],gt:[4,4,4,4]};
export function validSlots(a){
  return Array.isArray(a)&&a.length===6&&a.every(t=>t===null||Object.hasOwn(widgets,t))&&
    new Set(a.filter(Boolean)).size===a.filter(Boolean).length;
}
export const slotIndex=n=>Number.isInteger(n)&&n>=0&&n<6;
// At rest the two full-width fields show a single glanceable item each.
// Keep the six physical positions for explicit browsing and drag-and-drop.
export function recentTemperature(s){
  const age=s.time-s.climatePulse?.time;
  return age>=0&&age<1.65&&!s.pedestrian&&s.focusSlot<0?s.climatePulse:null;
}
export function overview(s,audio){
  if(s.pedestrian)return ['yield',null];
  if(s.app==='panorama'||s.focusSlot>=0||s.draggingWidget)return null;
  const slots=s.slots||layout;
  const center=s.charging?'energy':slots.includes('nav')?'nav':slots.find(Boolean);
  const right=recentTemperature(s)?'climate':audio?.playing&&!audio.error&&slots.includes('media')?'media':'time';
  const passenger=right==='climate'||slots.includes(right)?right:slots.findLast(k=>k&&k!==center);
  return [center,passenger===center?null:passenger];
}
export function initPanorama(s){
  Object.assign(s,{slots:layout.slice(),undoSlots:null,slotFlash:null,selected:null,focusSlot:-1,
    focusPage:0,focusTime:-100,deck:0,hud:true,hudHeight:.5,linkMode:true,modeAt:-9,appAt:-9,
    homePage:0,deckAt:-9,deckFrom:0,overlay:null});
}
export function lightByMode(s,colours,zones){
  if(!s.linkMode)return;
  const amber=s.bodyStyle==='touring'&&s.mode==='drive';
  const shade=amber?['#ffd19b','#ffa550','#ffbd78','#ff9845']:null;
  zones.forEach((z,i)=>{s.lamps[z].colour=amber?shade[i]:colours[profiles[s.mode][i]];});
}
export function setFocus(s,i,page=0){
  s.focusSlot=i;s.focusPage=page;s.focusTime=s.time;
}
export function editRibbon(s,a,b,value,{notify,persist,parked}){
  if(!parked(s)){notify('Park to rearrange Panorama');return;}
  const target=Number(b);
  if(a==='pick'){
    if(Object.hasOwn(widgets,b))s.selected=s.selected===b?null:b;
    return;
  }
  if(a==='slot'){
    if(!slotIndex(target))return;
    if(!s.selected){
      s.selected=s.slots[target];
      setFocus(s,target);
      if(!s.selected)notify('Choose a widget, then tap this space');
      return;
    }
    if(s.slots[target]===s.selected){s.selected=null;return;}
    value=s.selected;a='put';
  }
  const copy=s.slots.slice();
  if(a==='put'&&slotIndex(target)&&Object.hasOwn(widgets,value)){
    const from=copy.indexOf(value);
    if(from===target){s.selected=null;return;}
    if(from>=0)copy[from]=copy[target];
    copy[target]=value;
  }else if(a==='remove'&&slotIndex(target)){
    if(!copy[target])return;
    copy[target]=null;
  }else if(a==='resetSlots'){
    copy.splice(0,6,...layout);
  }else if(a==='undo'&&s.undoSlots){
    copy.splice(0,6,...s.undoSlots);
  }else return;
  if(!validSlots(copy))return;
  s.undoSlots=a==='undo'?null:s.slots;
  s.slots=copy;s.selected=null;
  const index=slotIndex(target)&&copy[target]?target:-1;
  setFocus(s,index);s.slotFlash={index,time:s.time};
  persist();
}
export function stepFocus(s,step){
  if(!s.slots.some(Boolean))return false;
  let i=s.focusSlot;
  if(i===-1&&step<0)i=0;
  for(let n=0;n<6;n++){
    i=(i+6+step)%6;
    if(s.slots[i]){setFocus(s,i);return true;}
  }
  return false;
}
export function wheelCommand(s,key,held=false){
  if(held&&key==='mode')return 'pin';
  if(key==='mode')return s.focusSlot===-1?'browse:next':'focus:exit';
  if(s.focusSlot<0)return key;
  if(key==='previous'||key==='next')return 'browse:'+key;
  if(key==='play')return held?'focus:open':'focus:page';
  return key;
}
export function tickPanorama(s){
  if(s.pedestrian||s.time-s.focusTime>9){
    if(s.focusSlot!==-1)setFocus(s,-1);
  }
}
