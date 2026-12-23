// The physical touchscreen and the accessible focus view render the same
// instrument drawing. Hit rectangles live in display coordinates, never world pixels.
import {pictogram} from './symbols.js';
import {drawSettings,drawQuick,drawPanorama,drawDropStrip} from './panels.js';
import {drawChrome,drawHome,drawApps,drawAssist,drawClock} from './dashboard.js';
import {drawLighting} from './lumina.js';
import {drawPlayer} from './stream.js';
import {drawComfort} from './comfort.js';
import {skin} from './skin.js';
import {drawGarage, drawEnergy} from './garage.js';
import {parked} from './controls.js';
const apps=[
  ['home','auto-home','Home'],['map','auto-map','Maps'],['audio','auto-music','Media'],
  ['light','auto-ambient','Lighting'],['climate','auto-fan','Climate'],['energy','auto-charge','Energy'],
  ['car','auto-car-front','Vehicle'],['settings','auto-tune','Settings']
];
export function arrow(s){
  if(s.routeComplete||s.turnTitle?.includes('Destination'))return 'map-pin';
  if(s.turnTitle?.toLowerCase().includes('roundabout'))return 'arrow-u-left-up';
  return s.turnDirection==='left'?'arrow-bend-up-left':s.turnDirection==='right'?'arrow-bend-up-right':'navigation-arrow';
}
const cache=new Map();
function picture(src) {
  if(!cache.has(src)){const image=new Image();image.src=src;cache.set(src,image);}
  const im=cache.get(src);return im.naturalWidth?im:null;
}
function glyph(name,color){
  if(name==='pedestrian'){
    const key=name+color;
    if(cache.has(key))return cache.get(key);
    const stamp=document.createElement('canvas');stamp.width=stamp.height=128;
    const ctx=stamp.getContext('2d');ctx.scale(4,4);ctx.fillStyle=ctx.strokeStyle=color;
    ctx.beginPath();ctx.arc(18,4.4,3.1,0,Math.PI*2);ctx.fill();
    ctx.lineWidth=2.75;ctx.lineCap=ctx.lineJoin='round';
    ctx.stroke(new Path2D('M7 16L9 11L16 9L21 15L26 16M16 9L14 18L21 22L22 29M14 18L11 25L6 29'));
    cache.set(key,stamp);return stamp;
  }
  const src='assets/icons/'+(name.startsWith('auto-')?'auto/'+name.slice(5):'phosphor/'+name)+'.svg',key=name+color;
  if(!cache.has(key)){
    const custom=pictogram(name,color);
    if(custom){cache.set(key,custom);return custom;}
    const img=picture(src);if(!img)return;
    const stamp=document.createElement('canvas');stamp.width=stamp.height=128;
    const pen=stamp.getContext('2d');pen.drawImage(img,0,0,128,128);pen.globalCompositeOperation='source-in';pen.fillStyle=color;pen.fillRect(0,0,128,128);cache.set(key,stamp);
  }
  return cache.get(key);
}
function painter(c,s){
  const theme=skin(s);
  const {bg,slab,chip,ink,muted,accent,gold}=theme;
  function rect(x,y,w,h,color,r=0){
    c.beginPath();c.roundRect(x,y,w,h,Math.max(0,r));c.fillStyle=color;c.fill();
  }
  function text(t,x,y,size=24,color=ink,align='left',weight=500,width=3000,font='Manrope'){
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+font+',sans-serif';c.fillText(String(t),x,y,width);
  }
  function icon(name,x,y,k=32,color=ink){const im=glyph(name,color);if(im)c.drawImage(im,x-k/2,y-k/2,k,k);}
  function stroke(x,y,w,color=muted){rect(x,y,w,1.2,color);}
  return {theme,rect,text,icon,stroke,ink,bg,slab,chip,muted,accent,gold};
}
export function paintConsole(canvas,s,audio,map,{portrait=false,hover='',pressed='',mapError=false,monitor,drag,dragWidget,swipe=0,coverDrag=0}={}){
  const W=portrait?700:1440,H=portrait?1150:760;
  const c=canvas.getContext('2d'); c.save();const bleed=portrait?0:120;
  // The free-cut panel has two angled wings. Keep readable content in
  // the central 1440 units and extend only the map and backplane.
  c.scale(canvas.width/(W+2*bleed),canvas.height/H);c.translate(bleed,0);
  const {theme,rect,text,icon,stroke,ink,bg,slab,chip,muted,accent,gold}=painter(c,s);
  const hit=[];
  function area(id,label,x,y,w,h,value,kind='button',active){
    hit.push({id,label,x:x/W,y:y/H,w:w/W,h:h/H,value,kind,active});
    if(!['map','deck','orbit','range'].includes(kind)&&(pressed===id||hover===id))rect(x+2,y+2,w-4,h-4,accent+(pressed===id?'40':'16'),15);
  }
  function btn(id,label,x,y,w=76,h=70,ico='',active=false,caption=label){
    rect(x,y,w,h,active?accent:chip,7);
    if(ico)icon(ico,x+w/2,y+h/2,Math.min(37,h*.56),active?bg:ink);
    else text(caption,x+w/2,y+h/2,portrait?28:25,active?bg:ink,'center',600,w-14);
    area(id,label,x,y,w,h,undefined,'button',active);
  }
  function slider(id,label,x,y,w,v,color=accent){
    rect(x,y-4,w,8,chip,4);rect(x,y-4,w*v,8,color,4);
    rect(x+w*v-10,y-16,20,32,ink,10);
    area(id,label,x,y-33,w,66,v,'range');
  }
  function group(id,items,labels,x,y,w,selected,h=68){
    const col=(w+8)/items.length;
    items.forEach((item,i)=>btn(id+':'+item,labels[i],x+i*col,y,col-8,h,'',item===selected));
  }
  const app=s.app,main=app==='home';
  const left=portrait?16:134,right=W-(portrait?20:94),top=portrait?86:80;
  const bottom=H-(portrait?212:123),width=right-left,height=bottom-top;
  const section=(x,y,w,h)=>rect(x,y,w,h,slab,9);
  rect(-bleed,0,W+bleed*2,H,bg);
  const ctx={c,s,audio,map,W,H,portrait,area,slider,arrow,rect,text,icon,mapError,dragWidget,swipe,coverDrag,apps,ink,muted,accent,bg,chip,theme,slab,gold,btn,group,monitor,stroke};
  if(main)drawHome(ctx);
  if(app==='assist')drawAssist(ctx);
  if(app==='clock')drawClock(ctx);
  drawChrome(ctx);
  function navigation(x,y,w,h) {
    c.save();c.beginPath();c.roundRect(x,y,w,h,24);c.clip();
    area('pan','Pan map',x,y,w,h,undefined,'map');
    if(!map?.draw(c,x,y,w,h)){
      section(x,y,w,h);text(mapError?'Map unavailable':'Loading map…',x+w/2,y+h/2,26,muted,'center');
      if(mapError)btn('retry-map','Retry map',x+w/2-110,y+h/2+34,220);
    }
    c.restore();
    const pinned=s.pinned,arrived=s.routeComplete;
    const barW=Math.min(w-142,portrait?447:501);
    rect(x+20,y+20,barW,124,bg,18);
    icon(parked(s)?'map-pin':arrow(s),x+75,y+81,54,accent);
    text(arrived?'Arrived':parked(s)?'Autostadt':s.nextTurnMeters+' m',x+123,y+59,32,ink,'left',600,barW-142);
    text(parked(s)?'Wolfsburg, DE':s.roadName,x+123,y+105,23,muted,'left',500,barW-142);
    area('pin','Pin navigation to driver display',x+20,y+20,barW,124,undefined,'pin',pinned);
    if(pinned)rect(x+27,y+44,4,76,accent,2);
    ['in','out','center','overview'].forEach((k,i)=>btn('map:'+k,['Zoom in','Zoom out','Follow vehicle','Route overview'][i],
      x+w-94,y+22+83*i,74,73,['','','gps-fix','map-trifold'][i],map?.mode===(i===2?'follow':i===3?'overview':''),i?'−':'+'));
    rect(x+21,y+h-111,Math.min(w-42,portrait?610:610),76,bg,18);
    const drive=parked(s)&&!s.charging&&!s.routeComplete;
    text((s.remainingKm||0).toFixed(1)+' km    ·    '+s.etaMin+' min',x+45,y+h-73,26,ink,'left',600,278);
    if(drive)btn('scenario:ARRIVING','Start drive',x+337,y+h-105,245,64,'',true,'Start drive  ↗');
    else btn('view:cluster','Driver view',x+337,y+h-105,245,64,'',true,'Driver view  ↗');
    text('© OpenStreetMap contributors   © OpenMapTiles',x+21,y+h-16,15,ink);
    if(!main){
      const offset=portrait?y+167:y+h-111;
      const bx=portrait?x+20:x+662;
      btn('places:charging_station','Charging stations',bx,offset,portrait?200:240,70,'',s.mapList==='charging_station','Chargers');
      btn('places:parking','Parking',bx+(portrait?212:252),offset,180,70,'',s.mapList==='parking');
      if(s.mapList){
        const list=map?.places||[];
        const items=list.map((f,i)=>({f,i})).filter(({f})=>f.properties.amenity===s.mapList).slice(0,4);
        const yy=portrait?y+255:y+30,xx=portrait?x+20:x+562;
        rect(xx,yy,500,388,bg,22);
        text(s.selectedPOI?'Location':s.mapList==='parking'?'Parking':'Charging stations',xx+24,yy+43,28);
        btn('back','Close places',xx+414,yy+10,70,65,'x');
        if(s.selectedPOI){
          const p=s.selectedPOI.properties,q=s.selectedPOI.geometry.coordinates;
          text(p.name,xx+26,yy+122,32,accent,'left',600,452);
          text(p.operator||'Wolfsburg, Germany',xx+26,yy+176,24,muted,'left',500,452);
          text(q[1].toFixed(5)+'° N   '+q[0].toFixed(5)+'° E',xx+26,yy+223,23);
          btn('places:','Show on map',xx+26,yy+290,448,72,'',true);
        }else{
          items.forEach(({f,i},n)=>btn('place:'+i,f.properties.name,xx+19,yy+85+74*n,462,66));
          if(!items.length)text('No local results',xx+28,yy+158,25,muted);
        }
      }
    }
  }
  // The dock is part of the persistent chrome.
  c.save();
  const entering=!s.reducedMotion&&!main?Math.pow(Math.max(0,1-(s.time-s.appAt)/.26),3):0;
  if(entering){
    c.globalAlpha=1-.72*entering;
    c.translate(0,(app==='quick'?-38:18)*entering);
  }
  if(app==='panorama')drawPanorama(ctx);
  else if(app==='quick')drawQuick(ctx);
  else if(app==='map')navigation(left,top,width,height);
  else if(!main&&app!=='assist'&&app!=='clock'){
    const x=left+35,y=top+24,w=width-70;
    section(left,top,width,height);
    if(app==='apps'){
      drawApps({...ctx,x,y,w,h:height-48});
    }else if(app==='light'){
      drawLighting({...ctx,x,y,w,h:height-48});
    }else if(app==='audio'){
      drawPlayer({...ctx,x,y,w,h:height-48});
    }else if(app==='climate'){
      drawComfort({...ctx,x,y,w,h:height-48,btn,group,slab,gold});
    }else if(app==='car'){
      drawGarage({...ctx,x,y,w,h:height-48});
    }else if(app==='settings'){
      drawSettings({...ctx,x,y,w,h:height-48});
    }else if(app==='energy'){
      drawEnergy({...ctx,x,y,w,h:height-48});
    }
  }
  c.restore();
  if(dragWidget&&main)drawDropStrip(ctx);
  if(drag&&parked(s)){
    const arrived=drag.v<.1,railH=arrived?78:64;
    rect(0,0,W,railH,arrived?accent:chip,8);
    text(arrived?'Release to pin navigation':'Move here to pin navigation',W/2,railH*.5,28,arrived?bg:ink,'center',600);
    const px=Math.max(165,Math.min(W-165,W*drag.u)),py=Math.max(130,drag.v*H-42);
    c.shadowBlur=26;c.shadowColor='#030f22a8';
    rect(px-148,py-35,296,70,accent,20);
    c.shadowBlur=0;icon('map-pin',px-100,py,37,bg);
    text('Autostadt',px-52,py,29,bg,'left',600);
  }
  c.restore();
  return hit;
}
export function hitAt(hit,u,v){
  return hit.findLast(r=>u>=r.x&&u<=r.x+r.w&&v>=r.y&&v<=r.y+r.h);
}
