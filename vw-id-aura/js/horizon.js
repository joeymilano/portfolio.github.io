// Two textures share a single curved glass. The right texture changes from
// two wide readouts to six addressable cells only during explicit browsing.
import {colours,presets,parked} from './controls.js';
import {layout as standard,widgets,overview,recentTemperature} from './panorama.js';
import {albumArt,cropArt} from './art.js';
import {driver} from './instruments.js';
import {skin} from './skin.js';
import {contourArt} from './contour.js';
import {roadFrame} from './route.js?v=gt4k';

const W=1536,H=384,CELL=576;
const tau=Math.PI*2,white='#e6eaee',silver='#a5acb5',blue='#80acdc',cyan='#b8d4eb',amber='#ffb54e',mint='#71e6cf';
const clamp=v=>Math.max(0,Math.min(1,v));
const percent=n=>Math.round(100*n)+'%';
const two=n=>String(Math.floor(n)).padStart(2,'0');
const elapsed=secs=>Math.floor(secs/60)+':'+two(secs%60);
const distance=m=>m>=1000?(m/1000).toFixed(1)+' km':Math.max(0,Math.round(m))+' m';
const current=s=>s.charging?s.chargePower:s.power;
const fade=(color,alpha)=>color+Math.round(255*clamp(alpha)).toString(16).padStart(2,'0');
const buffers=new WeakMap();
const paths=new Map();

function brush(c){
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function text(str,x,y,size,max,color=white,align='center',face='Manrope',weight=600){
    c.font=weight+' '+size+'px '+face+',sans-serif';
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
    c.fillText(str,x,y,max);
  }
  function gradient(x,y,X,Y,colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function glow(x,y,w,h,color,opacity=.18){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,fade(color,opacity));g.addColorStop(1,fade(color,0));
    fill(-1,-1,2,2,g);c.restore();
  }
  function stroke(color,width=5){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function line(x,y,X,Y,color,width){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);stroke(color,width);
  }
  function arc(x,y,r,start,end,color,width){
    c.beginPath();c.arc(x,y,r,start,end);stroke(color,width);
  }
  function dot(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  }
  function shape(d,color,width=0){
    if(!paths.has(d))paths.set(d,new Path2D(d));
    const path=paths.get(d);
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(path);}
    else{c.fillStyle=color;c.fill(path);}
  }
  // Local coordinate system for the drawn symbols, independent of font loading.
  function place(x,y,k,fn){
    c.save();c.translate(x,y);c.scale(k,k);fn();c.restore();
  }
  return {c,text,gradient,glow,fill,stroke,line,arc,dot,shape,place};
}

function bearing(b,x,y,k,s,tint){
  const {c,shape,place,arc,dot}=b;
  place(x,y,k,()=>{
    if(s.routeComplete||s.turnKind==='arrive'||parked(s)){
      shape('M0 77 C-24 48 -62 16 -62 -16 A62 62 0 1 1 62 -16 C62 16 24 48 0 77Z',tint,16);
      dot(0,-16,21,tint);
    }else if(s.turnKind?.includes('roundabout')){
      arc(0,0,46,-Math.PI*.75,Math.PI*.5,tint,17);
      shape('M0 46V86 M-32 -32V-79 M-65 -49L-32 -82L0 -49',tint,17);
    }else if(['left','right'].includes(s.turnDirection)){
      if(s.turnDirection==='right')c.scale(-1,1);
      shape('M60 81V20 Q60 -34 8 -34H-67 M-20 -83L-71 -34L-20 16',tint,23);
    }else shape('M0 79V-79 M-57 -20L0 -79L57 -20',tint,23);
  });
}

function pedestrian(b,x,y,k,tint){
  const {dot,shape,place}=b;
  place(x,y,k,()=>{
    dot(0,-74,16,tint);
    shape('M-7 -42L9 -3L-20 35L-33 77 M9 -3L31 35L66 64 M42 -1L18 -32L-7 -42L-32 -7L-63 6',tint,14);
    shape('M-71 95H-35 M-16 95H17 M36 95H73',tint,7);
  });
}

// Reuse the same road centreline as the driving simulation. Fit the remaining
// itinerary from its starting point once, keeping north up as the marker moves.
let route,trace,roads,roadMask;
function prepareRoute(demo){
  if(route!==demo?.route){route=demo?.route;trace=null;}
  if(roads===demo?.roadPolygons)return;
  roads=demo?.roadPolygons;
  roadMask=null;
  if(!roads)return;
  roadMask=new Path2D();
  for(const polygon of roads)for(const ring of polygon){
    roadMask.moveTo(...ring[0]);
    for(let i=1;i<ring.length;i++)roadMask.lineTo(...ring[i]);
    roadMask.closePath();
  }
}
function fitTrace(start){
  if(trace?.start===start)return trace;
  const points=[];
  for(let d=start;d<route.total;d+=6)points.push(roadFrame(route,d));
  points.push(roadFrame(route,route.total));
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
  const x=Math.min(...xs),z=Math.min(...zs);
  const width=Math.max(...xs)-x,height=Math.max(...zs)-z;
  const k=Math.min(407/Math.max(1,width),154/Math.max(1,height));
  const project=p=>[288+(p.x-x-width/2)*k,142+(p.z-z-height/2)*k];
  const path=new Path2D();
  points.forEach((p,i)=>i?path.lineTo(...project(p)):path.moveTo(...project(p)));
  trace={start,path,project,goal:project(points.at(-1))};
  return trace;
}
// Keep the page marker local to the active position. No pools of light
// or tile boundaries underneath the other five labels.
function pane(b,occupied,focus,page,flash){
  b.fill(0,0,CELL,H,'#000000');
  if(!focus&&!flash)return;
  if(!occupied){b.line(194,311,382,311,blue,4);return;}
  for(let i=0;i<2;i++)b.line(241+55*i,344,278+55*i,344,i===page?white:'#48515d',6);
}

function value(b,n,unit,size=85,x=289,y=199,width=434){
  const {c,text}=b;
  const small=Math.round(size*.66);
  c.font='600 '+size+'px Manrope,sans-serif';
  const a=c.measureText(n).width;
  c.font='600 '+small+'px Manrope,sans-serif';
  const d=c.measureText(unit).width,gap=unit==='%'?6:15;
  const k=Math.min(1,width/(a+d+gap));
  const start=x-(a+d+gap)*k/2;
  text(n,start,y,size,a*k+1,white,'left');
  text(unit,start+(a+gap)*k,y+(size-small)*.38,small,d*k+1,white,'left');
}
function heading(b,str){
  b.text(str,292,112,56,416,silver);
}

function journey(b,s,page){
  const {c,dot,arc,text,shape,place,glow}=b;
  if(page){
    heading(b,s.routeComplete?'Arrived':'Autostadt');
    value(b,s.etaMin,'min',115,288,227,433);
    return;
  }
  if(!s.pinned&&!parked(s)){
    text(s.roadName,287,114,73,485);
    bearing(b,135,239,.68,s,cyan);
    text(distance(s.nextTurnMeters),353,242,96,296);
    return;
  }
  if(route){
    const {path,project,goal}=fitTrace(s.startDistance);
    place(52,20,.82,()=>{
      c.lineWidth=30;c.strokeStyle=blue+'1d';c.stroke(path);
      c.lineWidth=16;c.strokeStyle=b.gradient(61,95,505,191,[blue,cyan,blue]);c.stroke(path);
      const [gx,gy]=goal;
      glow(gx,gy,64,64,blue,.21);
      dot(gx,gy,28,'#0a1521');arc(gx,gy,25,0,tau,white,10);
      const [x,y]=project(roadFrame(route,s.distance));
      place(x,y,1,()=>{
        if(Number.isFinite(s.heading))c.rotate(-s.heading);
        glow(0,0,88,88,blue,.26);
        shape('M0 -61L52 46L0 24L-52 46Z','#052849',12);
        shape('M0 -61L52 46L0 24L-52 46Z',white);
        shape('M0 -60L52 46L0 24Z',cyan);
      });
    });
  }else bearing(b,288,131,.89,s,white);
  const meters=Math.round(s.remainingKm*1000);
  if(s.routeComplete)text('Arrived',288,296,83,420);
  else value(b,meters<100?meters:s.remainingKm.toFixed(1),meters<100?'m':'km',91,288,295,414);
}

function record(b,s,audio,page,art){
  const {c,fill,line,text,dot,arc,gradient,glow,shape}=b;
  const title=audio?.currentName?.()||'Media',artist=audio?.currentArtist?.()||'';
  const playing=audio?.playing&&!audio?.error;
  const silent=audio?.muted||audio?.volume===0;
  const duration=audio?.duration||0,progress=clamp(audio?.progress||0);
  if(page){
    text(audio?.error?'Unavailable':artist,288,122,75,491);
    if(duration){
      const x=74+426*progress;
      line(74,192,500,192,'#47677f',8);
      if(progress>0)line(74,192,x,192,blue,10);
      dot(x,192,11,white);
      text(elapsed(audio.elapsed),70,261,73,190,white,'left');
      text(elapsed(Math.round(duration)),506,261,73,190,silver,'right');
    }else text(title,288,221,72,455,silver);
    return;
  }
  // A die-cut record is exposed behind the original square sleeve. Its
  // highlight follows playback position, while the level trace uses PCM bins.
  const disc=art?202:172;
  glow(disc,183,180,171,blue,.18);
  dot(disc,183,115,gradient(74,161,304,220,['#081017','#435161','#121f30']));
  for(let i=46;i<115;i+=8)arc(disc,183,i,0,tau,'#01071277',4);
  const angle=audio?.playing&&!s.reducedMotion?progress*tau:0;
  arc(disc,183,113,angle-1.1,angle+.52,'#b7d3ed',4);
  dot(disc,183,39,blue);dot(disc,183,11,'#040d19');
  if(art){
    cropArt(c,art,34,70,235,226,13);
    c.beginPath();c.roundRect(34,70,235,226,13);
    b.stroke(gradient(34,68,270,297,[white+'99',white+'28',white+'4d']),3);
  }
  const words=title.split(' '),x=333,w=222;
  if(words.length>1){
    const last=words.pop();
    text(words.join(' '),x,126,74,w,white,'left');
    text(last,x,202,74,w,white,'left');
  }else text(title,x,162,74,w,white,'left');
  const bands=playing&&!silent&&!s.reducedMotion&&audio.levels?.(13);
  if(bands){
    for(let i=0;i<13;i++){
      const size=4+bands[i]*28;
      line(x+4+i*16,269-size,x+4+i*16,269+size,cyan,8);
    }
  }else{
    if(silent)shape('M336 254L363 282M363 254L336 282',silver,8);
    else if(playing)shape('M337 249L370 268L337 287Z',cyan);
    else{fill(337,251,10,34,silver);fill(357,251,10,34,silver);}
    if(duration)text(elapsed(audio.elapsed),388,267,56,163,silver,'left');
  }
}

function battery(b,s,page,t){
  const {c,glow,shape,gradient,fill}=b;
  if(page){
    heading(b,'Charge limit');
    value(b,s.chargeTarget,'%',117,288,232);
    return;
  }
  const n=clamp(s.soc/100),x=111,y=89,w=342,h=96;
  glow(263,141,242,99,cyan,.095);
  c.beginPath();c.roundRect(x-10,y-8,w+20,h+16,18);
  c.fillStyle='#07111a';c.fill();b.stroke(gradient(100,50,473,209,[white+'bd',blue+'80',cyan]),5);
  shape('M472 115Q488 115 488 127V147Q488 159 472 159Z',silver);
  c.save();c.beginPath();c.roundRect(x,y,w,h,10);c.clip();
  fill(x,y,w,h,'#182736');
  fill(x,y,w*n,h,gradient(x,y,x+w,y,n<.15?['#a85816',amber]:['#1a68ac',blue,cyan]));
  fill(x,y,w,h,gradient(0,y,0,y+h,['#ffffff49','#ffffff00','#062f5c4d']));
  if(s.charging&&s.chargePower>0&&t)glow(x+w*n*((t*.59)%1),y+49,67,87,white,.74);
  for(let i=1;i<10;i++)fill(x+i*w/10-3,y,6,h,'#020d20bd');
  c.restore();
  value(b,Math.round(s.soc),'%',84,288,264,266);
}

function output(b,s,page){
  if(page){
    heading(b,s.charging?'Added':'Range');
    if(s.charging)value(b,s.chargedKwh.toFixed(1),'kWh',104,288,226);
    else value(b,s.range,'km',113,288,226);
    return;
  }
  const {c,arc,line,place,dot,glow,gradient,text}=b;
  const kw=current(s),recovering=kw<0||s.charging;
  const tone=recovering?mint:blue;
  // Negative torque moves the cursor left from zero. The unlabelled arc
  // is bounded to the charge curve and regeneration range of the simulation.
  const a=Math.PI*1.5,span=Math.PI*.37;
  const pointer=a+span*Math.max(-1,Math.min(1,kw/(kw<0?50:150)));
  const r=224;
  place(288,294,1,()=>{
    c.lineCap='butt';
    arc(0,0,r,a-span,a+span,gradient(-220,0,220,0,['#156274','#7598a9','#17406b']),32);
    arc(0,0,r-22,a-span,a+span,tone+'74',3);
    for(let i=-16;i<=16;i++){
      const angle=a+span*i/16,u=Math.cos(angle),v=Math.sin(angle);
      const rr=r-(i%4?2:20);
      line(rr*u,rr*v,(r+16)*u,(r+16)*v,i%4?'#020711aa':silver,i%4?4:6);
    }
    if(kw)arc(0,0,r-19,Math.min(a,pointer),Math.max(a,pointer),tone,13);
    const x=r*Math.cos(pointer),y=r*Math.sin(pointer);
    glow(x,y,60,60,tone,.48);
    c.rotate(pointer);
    b.shape('M175 0L245 -10L245 10Z',white);dot(244,0,5,white);
  });
  value(b,kw,'kW',97,288,212,291);
  text(s.charging?'DC input':kw<0?'Regen':'Power',288,301,63,371,recovering?mint:silver);
}

// A recent physical adjustment briefly identifies the seat on the wide display.
function climate(b,s,page,t){
  const {c,text,gradient,glow}=b;
  const pulse=recentTemperature(s);
  const passenger=pulse?pulse.seat==='passenger':!!page;
  const temp=passenger?s.passengerTemp:s.driverTemp;
  const wind=passenger?'Passenger':s.sync?'Sync':'Driver';
  text(temp.toFixed(1)+'°',288,97,107,408);
  const offset=s.vent==='feet'?29:s.vent==='defrost'?-29:0;
  const accent=pulse?.warm?'#e9987c':blue;
  const wave=gradient(36,0,539,0,[accent+'00',accent,white,pulse?.warm?'#ffcfaa':cyan,accent+'00']);
  const amplitude=s.fan?18+8*s.fan:4;
  glow(302,199,187,63,accent,s.fan?.25:.05);
  for(let k=0;k<10;k++){
    const h=(k/9-.5)*amplitude;
    c.beginPath();c.moveTo(36,204+h*.6);
    c.bezierCurveTo(124,203+h*2.5,169,219-h*1.2+12*Math.sin(t*2.1+k*.25),283,204+h*.4);
    c.bezierCurveTo(382,188+h*2.2,416,207-h*2.4+16*Math.sin(t*2+k*.25),540,198+h+offset);
    b.stroke(wave,k%3===0?4:2.6);
  }
  text(wind,278,294,64,244,silver,'right');
  if(s.fan){
    for(let i=0;i<5;i++)b.fill(305+i*28,309-8*i,15,18+8*i,i<s.fan?white:'#34516e');
  }else text('Off',306,294,63,165,silver,'left');
}
// The camera can see the whole instrument. The clock uses a real local
// second only when the supplied minute agrees with the browser's clock.
function clockSample(s){
  const now=new Date();
  if(two(now.getHours())+':'+two(now.getMinutes())!==s.clock)return -1;
  return s.reducedMotion?-1:now.getSeconds();
}
function watch(b,s,page,second,analogueOnly=false){
  const {c,arc,dot,text,line,shape,place,gradient,glow}=b;
  if(page){
    const secs=parked(s)&&!s.charging&&!s.routeComplete?0:s.scenarioTime;
    const now=new Date();
    if(s.clock===two(now.getHours())+':'+two(now.getMinutes())){
      text(now.toLocaleDateString('en-GB',{weekday:'short',month:'short',day:'numeric'}),288,97,64,457,silver);
    }else text(s.clock||'–:–',288,97,70,366,cyan);
    text(elapsed(secs),288,193,107,457);
    text(s.charging?'Plugged in':s.routeComplete?'Session':'Drive time',288,288,61,432,silver);
    return;
  }
  const [hh,mm]=(s.clock||'0:0').split(':').map(Number);
  place(250,158,.93,()=>{
    glow(0,0,242,172,blue,.18);
    const rim=gradient(-117,-121,127,126,[white,'#6989a6','#0a1526','#425670','#cdedff',white]);
    dot(0,0,135,rim);
    const surface=gradient(-31,-118,51,138,['#193856','#030812','#0b1b2d']);
    dot(0,0,127,surface);
    arc(0,0,120,0,tau,white+'40',2);
    for(let i=0;i<60;i++){
      const a=i*tau/60,u=Math.sin(a),v=-Math.cos(a);
      const quarter=i%15===0,hour=i%5===0;
      const r=quarter?85:hour?94:110;
      line(u*r,v*r,u*116,v*116,hour?white:silver+'88',quarter?12:hour?8:2.2);
    }
    function hand(angle,long){
      c.save();c.rotate(angle*tau);
      const design=long?'M-6 17L-6 -67L0 -106L6 -67L6 17Z':'M-9 12L-9 -55L0 -76L9 -55L9 12Z';
      shape(design,'#000a18',4);
      shape(design,long?cyan:white);
      c.restore();
    }
    hand((hh+mm/60)/12,false);
    hand((mm+Math.max(0,second)/60)/60,true);
    if(second>=0){
      c.rotate(second*tau/60);line(0,29,0,-117,blue,4);dot(0,24,6,blue);
    }
    dot(0,0,12,white);dot(0,0,6,'#154a6b');
  });
  if(!analogueOnly)text(s.clock||'–:–',250,322,66,360);
}

function assist(b,s,page,t){
  if(s.pedestrian){
    for(let i=0;i<11;i++)b.fill(114+33*i,88,17,58,amber+'84');
    const x=292+354*(.5-clamp(s.pedestrianTravel/11.1));
    b.dot(x,117,19,white);
    const gap=Math.max(0,s.crossingDistance);
    b.text(s.hudInView?'Crosswalk':gap.toFixed(gap<10?1:0)+' m',292,210,72,436,amber);
  }else if(page){
    heading(b,'Lead vehicle');
    if(s.leadGap!=null)value(b,s.leadGap,'m');
    else b.text(parked(s)?'Parked':'None',291,198,92,412);
  }else{
    heading(b,'Assist');
    b.line(147,156,107,234,blue,9);b.line(186,156,226,234,blue,9);
    for(let i=0;i<2;i++)b.fill(162,153+((i+t)%2)*43,9,19,white);
    const state=parked(s)?'Standby':s.assistPhase==='resuming'?'Resuming':'Following';
    b.text(state,383,199,70,255);
  }
}
function lighting(b,s,page){
  const lamp=s.lamps.dash;
  if(page){
    ['dash','doors','console','foot'].forEach((z,i)=>{
      const item=s.lamps[z],x=147+107*i;
      const active=s.pedestrian&&i<2;
      const amount=active?1:s.lighting?item.level:0;
      b.fill(x-10,86,20,94,'#314254');
      if(amount)b.fill(x-10,180-94*amount,20,94*amount,active?amber:blue);
      b.text(['Dash','Door','Mid','Feet'][i],x,224,46,92,silver);
    });
  }else{
    heading(b,s.pedestrian?'Alert':s.lighting?presets[colours.indexOf(lamp.colour)]||'Cabin light':'Lights off');
    const amount=s.pedestrian?1:s.lighting?lamp.level:0;
    if(s.lighting)b.dot(151,195,26,s.pedestrian?amber:lamp.colour);
    value(b,Math.round(amount*100),'%',106,s.lighting?343:288,197,282);
    b.glow(151,195,83,88,lamp.colour,amount*.25);
  }
}
function slot(b,s,audio,key,page,t,art,second){
  if(key==='nav')journey(b,s,page);
  else if(key==='media')record(b,s,audio,page,art);
  else if(key==='energy')battery(b,s,page,t);
  else if(key==='climate')climate(b,s,page,t);
  else if(key==='time')watch(b,s,page,second);
  else if(key==='power')output(b,s,page);
  else if(key==='trip'){
    const km=Math.max(0,(s.distance-s.startDistance)/1000);
    heading(b,page?'This drive':'Trip');
    value(b,page?km.toFixed(2):s.trip.toFixed(1),'km',107,289,226);
  }else if(key==='assist')assist(b,s,page,t);
  else if(key==='light')lighting(b,s,page);
  else{
    b.line(253,186,323,186,blue+'99',6);
    b.line(288,151,288,221,blue+'99',6);
  }
}

// A static clock / car / album does not continuously upload a 3K texture.
// Quantise only decorative motion, keeping every real status change immediate.
function cellData(key,page,s,audio,tick){
  switch(key){
    case 'nav':return page?[s.etaMin]:
      s.pinned||parked(s)?[s.pinned,!!route,Math.round(s.distance),Math.round(s.remainingKm*1000)]:
        [s.pinned,s.turnKind,s.turnDirection,s.nextTurnMeters,s.roadName];
    case 'climate':{
      const pulse=recentTemperature(s);
      return [s.driverTemp,s.passengerTemp,s.fan,s.vent,s.sync,pulse?.seat,pulse?.warm];
    }
    case 'energy':return [Math.round(s.soc),s.range,s.chargeTarget,s.chargePower];
    case 'time':return page?[Math.floor(parked(s)&&!s.charging&&!s.routeComplete?0:s.scenarioTime)]:[s.clock];
    case 'media':return [audio?.index,audio?.error,audio?.muted,audio?.volume===0,audio?.playing,audio?.duration,
      Math.floor(audio?.elapsed||0),Math.round((audio?.progress||0)*450),
      !page&&audio?.playing&&!audio.muted&&audio.volume>0?tick:0];
    case 'assist':return s.pedestrian?[s.hudInView,s.crossingDistance.toFixed(1),s.pedestrianTravel.toFixed(2)]:
      page?[s.leadGap]:
        [s.assistPhase,s.reducedMotion?0:Math.floor(s.distance*4)];
    case 'trip':return [page?Math.round((s.distance-s.startDistance)/10):s.trip.toFixed(1)];
    case 'power':return [current(s),Math.round(s.soc),s.range,s.chargedKwh.toFixed(1)];
    case 'light':return [s.lighting,
      ...Object.values(s.lamps).map(z=>z.colour+percent(z.level))];
    default:return [];
  }
}
function update(canvas,index,count,key,draw){
  let state=buffers.get(canvas);
  if(!state||count!==state.count||canvas.width!==state.width||canvas.height!==state.height){
    const c=canvas.getContext('2d');
    state={count,width:canvas.width,height:canvas.height,keys:[],b:brush(c)};
    buffers.set(canvas,state);
  }
  if(state.keys[index]===key)return false;
  const {width,height,b}=state,c=b.c;
  const left=Math.round(index*width/count),right=Math.round((index+1)*width/count);
  const w=count===1?W:CELL*6/count;
  c.save();c.setTransform((right-left)/w,0,0,height/H,left,0);
  c.beginPath();c.rect(0,0,w,H);c.clip();
  c.lineCap='round';c.lineJoin='round';
  draw(b);
  c.restore();state.keys[index]=key;
  return true;
}

// Mode previews always match the instrument software, including live speed,
// state of charge and safety overrides. No separate illustration to maintain.
export function drawInstruments(c,s,x,y,w){
  c.save();c.translate(x,y);c.scale(w/W,w/W);
  c.beginPath();c.rect(0,0,W,H);c.clip();
  c.lineCap='round';c.lineJoin='round';
  driver(brush(c),s,{bearing,pedestrian,distance});
  c.restore();
}

export function paintHorizon(canvases,s,audio,demo){
  prepareRoute(demo);
  const tick=s.reducedMotion?0:Math.floor(s.time*15);
  const fonts=globalThis.document?.fonts;
  const fontReady=fonts?.check('600 32px Manrope');
  const common=[fontReady,s.bodyStyle,s.finish,s.mode,s.scenario,s.pedestrian,s.charging,s.routeComplete,s.reducedMotion].join('/');
  const slots=s.slots||standard;
  const dashes=s.reducedMotion||parked(s)?0:(s.distance/8)%1;
  const blink=!parked(s)&&s.nextTurnMeters<50&&s.turnDirection!=='straight'&&s.time%1<.52;
  const status=[common,s.clock,s.power,s.leadGap,blink,s.paint,s.mode,slots.indexOf('energy'),s.focusSlot,s.focusPage,s.hudInView,s.lights,...Object.values(s.doors),s.trip.toFixed(1),
    Math.round(s.speed),Math.round(s.soc),s.range,s.assistPhase,s.pinned,
    s.nextTurnMeters,s.roadName,s.turnTitle,s.turnKind,s.turnDirection,
    s.chargePower,s.chargeMinutes,s.chargeTarget,s.pinned?'':s.leadGap].join('/');
  const cluster=update(canvases.cluster,0,1,status,b=>{
    lounge(b,s,0,W);
    driver(b,s,{bearing,pedestrian,distance});
  });
  const fields=overview(s,audio);
  if(fields)return {cluster,ribbon:paintOverview(canvases.ribbon,fields,s,audio,common)};
  let ribbon=false;
  for(let i=0;i<6;i++){
    const key=slots[i],focus=i===s.focusSlot;
    const page=focus&&s.focusPage===1?1:0;
    const age=s.time-(s.slotFlash?.time??-1);
    const flash=!s.reducedMotion&&s.slotFlash?.index===i&&age>=0?Math.round(15*clamp(1-age/.68))/15:0;
    // Only the selected pane moves. The instrument band and page indicator
    // stay fixed while the new content settles into the glass.
    const enter=focus&&!s.reducedMotion&&!s.pedestrian?
      (Math.round(8*clamp(1-(s.time-(s.focusTime??-1))/.32))/8)**2:0;
    const browsing=s.focusSlot>=0;
    const fanAnimation=key==='climate'&&s.fan&&(focus||recentTemperature(s));
    const charging=key==='energy'&&!page&&s.charging&&s.chargePower>0;
    const motion=fanAnimation||charging?tick:0;
    const second=key==='time'&&!page?clockSample(s):-1;
    const art=key==='media'&&audio?albumArt(audio.index):null;
    const detail=focus?[!!art,page,second,enter,motion,...cellData(key,page,s,audio,tick)]:[];
    const token=[common,key,browsing,focus,flash,...detail].join('/');
    const dirty=update(canvases.ribbon,i,6,token,b=>{
      pane(b,!!key,focus,page,flash);
      if(!focus){
        b.text(key?widgets[key][0]:'+',288,193,60,479,s.focusSlot<0?'#c1c8ce':'#727a84','center','Manrope',500);
        return;
      }
      const k=['time','power','nav'].includes(key)?.84:.9;
      b.c.translate(CELL*(1-k)/2+(page?34:-34)*enter,H*(1-k)/2+24*flash*flash);
      b.c.scale(k,k);
      b.c.globalAlpha=1-.56*enter;
      const phase=key==='assist'?dashes:motion/15;
      slot(b,s,audio,key,page,phase,art,second);
    });
    ribbon=ribbon||dirty;
  }
  return {cluster,ribbon};
}

// Draw the approach to the next junction using the same metre-based
// centreline and heading as the moving car, with the vehicle at the origin.
let junction;
function approach(b,s,isolated=false){
  if(!isolated&&parked(s)&&skin(s).id==='contour'){
    if(!junction){
      const canvas=document.createElement('canvas');canvas.width=824;canvas.height=312;
      const c=canvas.getContext('2d');
      c.lineCap='round';c.lineJoin='round';c.setTransform(1.25,0,0,1.24,412,209);
      junction=brush(c);
    }
    junction.c.clearRect(-332,-170,664,255);
    approach(junction,s,true);
    b.c.save();b.c.globalCompositeOperation='lighter';
    b.c.drawImage(junction.c.canvas,-329.6,-168.55,659.2,251.6);
    b.c.restore();return;
  }
  const {c,gradient,shape,place}=b;
  const path=route;
  if(path&&!s.routeComplete){
    const from=roadFrame(path,s.distance);
    const sin=Math.sin(from.yaw),cos=Math.cos(from.yaw);
    c.save();
    c.beginPath();c.rect(-322,-168,644,250);c.clip();
    // The distance scale compresses the far end of the route while leaving
    // the nearest turning point and the approach arrow visually separate.
    const scale=145/Math.max(60,Math.min(200,s.nextTurnMeters+28));
    const segments=[];
    for(let i=-8;i<=65;i++){
      const d=i*3/scale;
      if(s.distance+d>path.total)break;
      const pt=roadFrame(path,Math.max(0,s.distance+d));
      const dx=pt.x-from.x,dz=pt.z-from.z;
      segments.push([(dx*cos-dz*sin)*scale*2.65,(dx*sin+dz*cos)*scale]);
    }
    if(roadMask){
      c.save();
      c.scale(2.65*scale,scale);
      c.rotate(from.yaw);
      c.translate(-from.x,-from.z);
      c.fillStyle='#181f27';c.fill(roadMask,'evenodd');
      c.strokeStyle='#39434f';c.lineWidth=1.75/scale;c.stroke(roadMask);
      c.restore();
    }
    const pathInk=gradient(0,-165,0,35,['#6886a000','#769bc3','#aacdf3','#c3d5ea']);
    c.beginPath();
    for(const [x,y] of segments)c.lineTo(x,y);
    b.stroke(pathInk,10);
    b.fill(-322,-169,644,252,gradient(-322,0,322,0,['#000','#0000','#0000','#0000','#000']));
    b.fill(-401,-169,802,252,gradient(0,-169,0,83,['#000','#0000','#0000','#0000','#000']));
    c.restore();
  }
  place(0,0,1,()=>{
    shape('M0 -48L41 34L0 18L-41 34Z','#050711',8);
    shape('M0 -48L41 34L0 18L-41 34Z','#e0e8ef');
    shape('M0 -48L41 34L0 18Z','#99b3cf');
  });
}

// At rest and in motion the passenger and navigation halves use a wider
// format. Every warning pre-empts this layout, including a wheel selection.
function field(b,key,s,audio,art){
  const {text,place,fill,c,glow,line}=b,tint=skin(s).glow;
  if(key==='nav'){
    const inPark=parked(s),arrived=s.routeComplete;
    const next=!inPark&&!arrived;
    const name=next?s.roadName:'Autostadt';
    const metres=next?s.nextTurnMeters:s.remainingKm*1000;
    // Always measure the distance to the object named on this very line.
    // Pinning a manoeuvre changes the instrument display, not this reference.
    bearing(b,200,186,.77,s,inPark?tint:'#85dcff');
    text(arrived?'Arrived':distance(metres),338,143,94,545,white,'left');
    text(name,342,251,61,559,'#bbcbd9','left','Manrope',500);
    if(!arrived)place(1217,234,1.17,()=>approach(b,s));
    else{
      text(elapsed(s.electric?.seconds||0),1268,150,91,452,white);
      text('Drive time',1268,247,51,460,silver);
    }
  }else if(key==='time'){
    place(240,35,1,()=>watch(b,s,0,clockSample(s),true));
    text(s.clock,725,150,119,554,white,'left','Manrope',500);
    const now=new Date();
    const date=now.toLocaleDateString('en-GB',{weekday:'short',month:'short',day:'numeric'});
    text(date,731,257,54,585,silver,'left','Manrope',500);
  }else if(key==='yield'){
    const metres=Math.max(0,s.crossingDistance);
    glow(377,190,272,186,amber,.145);
    pedestrian(b,342,188,1.08,amber);
    text(s.assistPhase==='braking'?'Slowing':'Yielding',567,147,86,795,amber,'left');
    text('Crosswalk   ·   '+metres.toFixed(metres<10?1:0)+' m',569,249,58,854,white,'left','Manrope',500);
  }else if(key==='media'){
    const hue=audio.record?.lights?.[1]||tint,k=clamp(audio.progress||0);
    glow(433,186,365,235,audio.record?.lights?.[0]||tint,.18);
    cropArt(c,art,280,81,216,216,12);
    text(audio.currentName(),548,125,76,708,white,'left');
    text(audio.currentArtist(),551,216,55,680,'#b0bdca','left','Manrope',500);
    line(552,286,1248,286,'#303944',6);
    if(k)line(552,286,552+696*k,286,hue,6);
    if(audio.muted||!audio.volume){
      place(1375,183,.85,()=>b.shape('M-58 -23H-37L-7 -51V51L-37 23H-58ZM15 -22L56 21M56 -22L15 21',silver,7));
    }else{
      const bars=s.reducedMotion?null:audio.levels(7);
      for(let i=0;i<7;i++){
        const h=bars?10+bars[i]*105:[29,60,100,75,48,30,25][i];
        line(1302+i*20,184-h/2,1302+i*20,184+h/2,hue,8);
      }
    }
  }else if(key==='climate'){
    const pulse=recentTemperature(s);
    for(const [x,seat] of [[529,'driver'],[1122,'passenger']]){
      const on=pulse&&(s.sync||pulse.seat===seat);
      const color=on?(pulse.warm?'#ff9967':'#76d6ff'):silver;
      if(on)glow(x,174,281,183,color,.18);
      text(s[seat+'Temp'].toFixed(1)+'°',x,157,114,452,on?white:silver);
      text(seat==='driver'?'Driver':'Passenger',x,269,54,421,color);
    }
    if(s.sync)b.shape('M780 195H893L875 177M896 212H783L800 230',tint,7);
  }else if(key==='energy'&&s.charging){
    const active=s.chargePower>0;
    text(active?s.chargeMinutes+' min':'At limit',621,146,89,529,white);
    text((active?'To ':'')+s.chargeTarget+'%',621,244,56,478,silver);
    text(Math.round(s.soc)+'%',1166,170,94,444,mint);
    fill(922,241,489,10,'#26313b');
    fill(922,241,489*clamp(s.soc/100),10,mint);
    fill(921+489*s.chargeTarget/100,227,5,36,white);
  }else if(key){
    place(864-CELL*.4,38,.8,()=>slot(b,s,audio,key,0,0,art,clockSample(s)));
  }
}
function lounge(b,s,offset,width){
  b.fill(0,0,width,H,'#000000');
  if(!parked(s)||s.pedestrian||s.charging||skin(s).id!=='contour')return;
  b.c.save();
  b.c.globalAlpha=.49;
  b.c.drawImage(contourArt(true),-offset,0,W+6*CELL,H);
  b.c.restore();
}
function paintOverview(canvas,fields,s,audio,common){
  let dirty=false;
  for(let i=0;i<2;i++){
    const key=fields[i];
    const art=key==='media'&&audio?albumArt(audio.index):null;
    const tick=s.reducedMotion?0:Math.floor(s.time*10);
    const token=[common,key,!!art,...cellData(key,0,s,audio,tick)];
    if(key==='time')token.push(clockSample(s));
    if(key==='nav')token.push(!!route,!!roadMask,Math.round(s.distance),s.nextTurnMeters,s.roadName,s.etaMin);
    if(key==='energy')token.push(s.chargeMinutes);
    if(key==='yield')token.push(s.assistPhase,s.crossingDistance.toFixed(1));
    const changed=update(canvas,i,2,token.join('/'),b=>{
      lounge(b,s,W+i*3*CELL,3*CELL);
      field(b,key,s,audio,art);
    });
    dirty=dirty||changed;
  }
  return dirty;
}
