import {parked,shortcuts} from './controls.js';
import {wallpapers} from './skin.js';
import {albumArt,cropArt,plate} from './art.js';

const white='#f6f9ff',silver='#c2d0e1',blue='#68bcff',slope=214/674;
const darkGlass=app=>['assist','clock'].includes(app);
const names={drive:'Drive',pure:'Pure',energy:'Energy',gt:'GT'};
const dark='#060b13';
function shade(c,x,y,X,Y,stops){
  const g=c.createLinearGradient(x,y,X,Y);
  for(const [t,k] of stops)g.addColorStop(t,k);
  return g;
}
function hit(p,id,label,x,y,w,h=w,on){
  p.area(id,label,x-w/2,y-h/2,w,h,undefined,'button',on);
}
function key(p,id,label,g,x,y,d=33,color=white,w=67,h=w,on){
  p.icon(g,x,y,d,color);hit(p,id,label,x,y,w,h,on);
}
// All free-cut surfaces follow the glass edge. Only their outline is
// oblique. Labels, pictograms and album artwork stay on a horizontal grid.
function sheet(c,x,y,w,h,slant=slope,r=10){
  c.beginPath();
  c.moveTo(x,y);c.lineTo(x+w-r,y);
  c.quadraticCurveTo(x+w,y,x+w+r*slant,y+r);
  c.lineTo(x+w+slant*h,y+h);
  c.lineTo(x+slant*h+r,y+h);
  c.quadraticCurveTo(x+slant*h,y+h,x+slant*(h-r),y+h-r);
  c.closePath();
}
// One continuous sheet of smoked glass. The colour is sampled from the
// sleeve palette, leaving the map and its safety colours independent.
function field(c,x,y,r,colour){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
const duration=t=>Math.floor((t||0)/60)+':'+String(Math.floor((t||0)%60)).padStart(2,'0');
function deckGlass(p){
  const {c,portrait:m,audio,theme:{day,tint,glow},rect}=p;
  const [a,b]=audio.record.lights;
  c.save();
  if(m){c.beginPath();c.rect(0,655,700,275);}
  else sheet(c,44,96,548,518,slope,23);
  c.shadowOffsetY=14;c.shadowColor='#01070980';c.shadowBlur=28;
  c.fillStyle=day?'#f5f7fa':'#080e15';c.fill();
  c.shadowColor='transparent';c.clip();
  if(!m)rect(40,92,760,526,shade(c,104,110,536,552,day?
    [[0,'#f3f7fa'],[1,'#d8dfe6']]:[[0,tint],[.82,'#0b1018'],[1,'#111a26']]));
  field(c,m?83:187,m?713:212,m?260:360,a+(day?'4d':'58'));
  field(c,m?275:466,m?746:50,m?215:330,b+(day?'34':'2c'));
  if(m){
    rect(348,690,1,205,day?'#67758369':'#c6dbf837');
    rect(0,655,700,1,day?'#6b7a8966':'#b1c8e875');
  }else{
    rect(144,404,640,212,day?'#f8fbff59':'#0a111971');
    rect(176,404,496,1.3,shade(c,176,404,672,404,[[0,glow+'00'],[.3,day?'#61728177':'#cad5e755'],[1,glow+'00']]));
    sheet(c,44,96,548,518,slope,23);c.lineWidth=2.3;
    c.strokeStyle=shade(c,100,98,272,614,day?[[0,'#fff'],[1,'#8090a162']]:
      [[0,'#f6faff69'],[.45,b+'39'],[.69,'#8094a91c'],[1,glow+'55']]);c.stroke();
  }
  c.restore();
}
function record(p){
  const {c,s,audio,rect,text,icon,area,portrait:m,ink,muted,theme:{day},accent}=p;
  const a=audio.record,tint=day?accent:a.lights[1];
  const running=audio.playing&&!audio.muted&&audio.volume>0;
  const t=!s.reducedMotion&&audio.transition?Math.max(0,1-(performance.now()-audio.transition)/320):0;
  const tx=m?136:337,artX=m?23:134,artY=m?682:138,side=m?94:172;
  c.save();c.translate(t*t*18,0);c.globalAlpha=1-.72*t;
  c.shadowColor='#01081457';c.shadowBlur=14;c.shadowOffsetY=6;
  if(!cropArt(c,albumArt(audio.index),artX,artY,side,side,9)){
    rect(artX,artY,side,side,p.chip,9);icon('auto-music',artX+side/2,artY+side/2,48,tint);
  }
  c.shadowColor='transparent';c.strokeStyle='#edf6ff4a';c.lineWidth=1.4;
  c.beginPath();c.roundRect(artX,artY,side,side,9);c.stroke();
  if(!m){
    const bands=running&&!s.reducedMotion&&audio.levels(5);
    for(let i=0;i<5;i++){
      const h=bands?Math.min(25,4+bands[i]*27):running?[8,16,23,12,7][i]:4;
      rect(tx+i*6,152-h/2,3.1,h,tint,2);
    }
    text(!audio.playing?'Paused':running?'Now playing':'Muted',tx+40,152,22,tint,'left',550,174);
  }
  text(a.title,tx,m?706:207,m?28:40,ink,'left',600,m?195:270);
  text(a.artist,tx,m?749:254,m?23:24,muted,'left',500,m?186:274);
  c.restore();
  if(m)area('app:audio','Open '+a.title,14,660,323,121);
  else area('app:audio','Open '+a.title,124,111,480,164);
  const sx=m?32:337,sy=m?809:297,sw=m?280:195,progress=audio.progress;
  rect(sx,sy,sw,4,ink+'34',2);
  rect(sx,sy,sw*progress,4,tint,2);
  rect(sx+sw*progress-4.5,sy-2.5,9,9,ink,5);
  if(!m)text(duration(audio.elapsed),612,sy+1,20,muted,'right',500,64);
  area('seek','Playback position',sx,sy-(m?26:21),sw,m?53:43,progress,'range');
  const y=m?875:354,positions=m?[70,171,272]:[247,355,463,578];
  for(const [i,x] of positions.entries()){
    const active=i===3&&audio.liked.includes(audio.index);
    const [id,label,g]=[['previous','Previous','skip-back'],['play',audio.playing?'Pause':'Play',audio.playing?'pause':'play'],['next','Next','skip-forward'],['like','Favourite',active?'auto-heart':'auto-heart-outline']][i];
    if(i===1)rect(x-34,y-34,68,68,day?'#172837':'#f0f5fa',35);
    key(p,id,label,g,x+(i===1&&!audio.playing?2:0),y,i===1?32:m?36:33,i===1?p.bg:active?a.lights[0]:ink,m?92:96,m?78:70,i===3?active:undefined);
  }
}
function suggestions(p){
  const {c,rect,text,icon,ink,muted,accent,s,portrait:m,area,swipe}=p;
  const mid=m?525:452,ty=m?702:448,cy=m?774:512,w=m?334:482;
  const y=m?660:411;
  c.save();
  if(m){c.beginPath();c.rect(353,655,347,275);}
  else sheet(c,145,412,548,200,slope,21);
  c.clip();
  area('deck:next','Swipe for climate and energy',mid-w*.5,y,w,m?259:202,undefined,'deck');
  const r=s.reducedMotion?0:Math.pow(Math.max(0,1-(s.time-s.deckAt)/.29),3);
  const offset=swipe||((s.deck-s.deckFrom+3)%3===1?1:-1)*r;
  function layer(idx,delta,live){
    const tx=mid+delta*(w+(m?5:132));
    const label=['Shortcuts','Climate','Energy'][idx],gx=m?tx:tx-224;
    text(label,gx,ty,m?25:23,ink,m?'center':'left',600,186);
    if(idx===0){
      s.pins.forEach((id,i)=>{
        const [name,g]=shortcuts[id],x=tx+(i-1)*(m?107:153)+(m?0:10);
        icon(g,x,cy,m?43:46,id==='light'&&s.lighting?accent:ink);
        text(name,x,cy+(m?50:49),m?20:22,ink,'center',500,m?102:141);
        if(live)hit(p,'app:'+id,name,x,cy+16,m?104:142,m?108:116);
      });
    }else if(idx===1){
      const info=s.driverTemp.toFixed(1)+'°   ·   Fan '+s.fan;
      text(info,tx+(m?0:-14),m?753:ty,m?23:22,muted,'center',520,152);
      if(live)hit(p,'app:climate','Open climate',tx+(m?0:-91),m?729:ty,m?280:276,m?100:57);
      const keys=[['fan:'+Math.max(0,s.fan-1),'Fan down','auto-minus'],['conditioning','Air conditioning','auto-ac'],['fan:'+Math.min(5,s.fan+1),'Fan up','auto-plus']];
      keys.forEach(([id,label,g],i)=>{
        const x=tx+(i-1)*(m?99:135)+(m?0:8),yy=m?813:530;
        icon(g,x,yy,39,i===1&&s.conditioning?accent:ink);
        if(live)hit(p,id,label,x,yy,m?96:126,m?75:107,i===1?s.conditioning:undefined);
      });
    }else{
      const centre=tx+(m?0:12);
      text(s.range+' km',centre-(m?130:185),cy-9,38,ink,'left',600,m?160:192);
      text(Math.round(s.soc)+'%',centre+(m?130:184),cy-9,29,ink,'right',550);
      const width=m?260:370;
      rect(centre-width/2,cy+24,width,4,ink+'36',2);
      rect(centre-width/2,cy+24,width*s.soc/100,4,accent,2);
      text(s.charging?s.chargePower+' kW  ·  '+s.chargeMinutes+' min':'Charge limit    '+s.chargeTarget+'%',centre,cy+57,22,muted,'center');
      if(live)hit(p,'app:energy','Charge settings',centre,cy+14,w*.86,125);
    }
  }
  if(Math.abs(offset)>.003)layer(swipe?(s.deck+(offset<0?1:2))%3:s.deckFrom,offset+(offset<0?1:-1),false);
  layer(s.deck,offset,true);
  c.restore();
  for(let i=0;i<3;i++){
    const x=m?mid+(i-1)*72:529+i*53,yy=m?880:ty;
    rect(x-14,yy-2.5,28,5,i===s.deck?accent:ink+'38',3);
    hit(p,'deck:'+i,'Show '+['shortcuts','climate','energy'][i],x,yy,m?71:52,m?66:58,s.deck===i);
  }
}
function navigation(p){
  const {c,s,rect,text,icon,area,portrait:m,map}=p;
  const x=m?22:770,y=m?507:510,w=m?568:560,cy=y+49;
  const drive=parked(s)&&!s.routeComplete&&!s.charging;
  const warning=s.pedestrian,arrived=s.routeComplete;
  const route=warning?'#ffad62':'#84defe';
  c.save();c.shadowBlur=22;c.shadowColor='#01061175';
  rect(x,y,w,98,warning?'#291a11f7':'#07101af5',17);c.restore();
  const label=warning?'Yielding':arrived?'Arrived':parked(s)?'Autostadt':s.nextTurnMeters+' m';
  icon(warning?'pedestrian':parked(s)?'auto-map-marker':p.arrow(s),x+46,cy,42,route);
  text(label,x+87,cy-19,29,white,'left',600,237);
  const remaining=s.remainingKm>=1?s.remainingKm.toFixed(1)+' km':Math.round(s.remainingKm*1000)+' m';
  const info=warning?'Crosswalk  ·  '+Math.round(s.crossingDistance)+' m':arrived?'Autostadt  ·  Wolfsburg':
    parked(s)?remaining+'   ·   '+s.etaMin+' min':s.roadName;
  text(info,x+87,cy+19,21,silver,'left',500,244);
  if(s.pinned)rect(x+35,cy+31,22,2,route,1);
  area('pin','Pin navigation',x+6,y+4,w-220,90,undefined,'pin',s.pinned);
  const act=drive?'Start drive':'Driver view';
  rect(x+w-203,y+13,190,72,drive?route:'#223849',12);
  text(act,x+w-122,cy,23,drive?'#051827':white,'center',600,132);
  icon('auto-chevron-right',x+w-42,cy,24,drive?'#051827':white);
  area(drive?'scenario:ARRIVING':'view:cluster',act,x+w-208,y+6,203,86);
  const bx=m?642:1421,by=m?163:304;
  for(const [i,id,label,g] of [[0,'in','Zoom in','auto-plus'],[1,'out','Zoom out','auto-minus'],[2,'center','Follow vehicle','gps-fix'],[3,'overview','Route overview','auto-map']]){
    const xx=bx+(m?0:(i-1.5)*20),yy=by+i*(m?82:71);
    const active=i>1&&map?.mode===(i===2?'follow':'overview');
    const half=m?36:31;
    rect(xx-half,yy-half,half*2,half*2,active?'#18374df0':'#08111de0',half);
    key(p,'map:'+id,label,g,xx,yy,m?34:31,active?'#8ce1ff':white,m?79:69,m?81:70,active);
  }
  text('© OpenStreetMap contributors   © OpenMapTiles',m?32:844,m?629:632,m?17:15,'#e0e7f1','left',500);
}
export function drawHome(p){
  const {c,portrait:m,map,mapError,text,rect,theme:{day}}=p;
  const x=m?0:-120,w=m?700:1680,h=m?660:760;
  p.area('pan','Pan map',x,0,w,h,undefined,'map');
  if(!map?.draw(c,x,0,w,h)){
    text(mapError?'Map unavailable':'Wolfsburg',m?340:960,314,29,p.ink,'center');
    if(mapError)p.btn('retry-map','Retry',m?227:820,356,250);
  }
  rect(x,0,w,h,shade(c,x,0,x,h,[[0,day?'#f3f7fbf9':'#020610f5'],[.13,day?'#f1f6ff10':'#050e1915'],[.58,'#060b1300'],[.81,'#02091144'],[.94,'#030811d9'],[1,'#030508']]));
  if(!m)rect(x,0,w,h,shade(c,x,410,765,179,day?
    [[0,'#e8edf3'],[.32,'#e0e7effd'],[.77,'#e4e9f428'],[1,'#e5eaf000']]:
    [[0,'#060b13'],[.32,'#080f19f3'],[.87,'#06111b2b'],[1,'#090e1800']]));
  deckGlass(p);record(p);suggestions(p);navigation(p);
}
function statusRail(p){
  const {s,rect,icon,text,portrait:m,theme,audio}=p;
  const main=darkGlass(s.app),ink=main?white:p.ink,sub=main?silver:p.muted;
  const y=m?43:34;
  if(s.app!=='home'){
    key(p,'back','Back','auto-chevron-left',m?36:116,y,36,ink,65,64);
    const title={panorama:'Panorama',quick:'My Modes',apps:'All apps',assist:'Assist View',clock:'Clock'}[s.app]||p.apps.find(a=>a[0]===s.app)?.[2];
    text(title,m?81:157,y,m?27:28,ink,'left',560,m?179:420);
  }else if(m){
    icon('auto-map-marker',31,y,29,ink);
    text('Wolfsburg',55,y,27,ink,'left',600,167);
  }
  if(!m){
    if(s.app==='home'){
      icon('auto-map-marker',93,y,25,p.accent);
      text('Wolfsburg',119,y,23,ink,'left',550,174);
      hit(p,'app:map','Open map',175,y,211,62);
    }
    rect(669,11,102,4,sub+'88',2);
    hit(p,'app:quick','Quick controls',720,24,138,48);
    text(names[s.mode],881,y,21,main?white:p.accent,'right',600);
    icon('auto-menu-down',902,y,28,ink);
    hit(p,s.app==='quick'?'back':'app:quick','My Modes',864,y,118,61);
    text(s.range+' km',1015,y,21,ink,'right',520,95);
    icon(s.charging?'auto-charge':'auto-battery-high',1037,y,27,ink);
    hit(p,'app:energy','Battery and charging',991,y,126,61);
  }else{
    icon('road-horizon',305,y,35,ink);hit(p,'app:panorama','Arrange Panorama',305,y,70,76);
    icon('auto-view-dashboard',383,y,35,ink);hit(p,'app:quick','My Modes',383,y,72,76);
  }
  key(p,'theme:'+(theme.day?'night':'day'),theme.day?'Night display':'Day display',theme.day?'auto-night':'auto-day',m?462:1084,y,m?32:26,ink,m?74:57);
  key(p,'mute',audio.muted?'Unmute':'Mute',audio.muted?'auto-volume-off':'auto-volume-high',m?540:1145,y,m?32:28,ink,m?73:59);
  if(!m)key(p,'app:settings','Settings','auto-tune',1208,y,29,ink,59);
  text(s.clock||'--:--',m?631:1280,y,m?26:25,ink,'center',600,86);
  if(parked(s))hit(p,s.app==='clock'?'back':'app:clock','Clock and wallpaper',m?631:1280,y,m?99:86,70);
}
function leftEdge(p){
  const {s,rect,portrait:m}=p;
  if(m)return;
  const ink=darkGlass(s.app)?white:p.ink;
  const x=y=>slope*(y-86)-52;
  key(p,'lights','Headlights','auto-headlights',x(170),170,37,s.lights?(p.theme.day?'#017955':'#86e3b8'):ink,85,79,s.lights);
  rect(x(218)-28,218,59,1,ink+'44');
  const y=290,xx=x(y);
  vehicleStatus(p,xx,y);
  hit(p,'app:car','Vehicle and doors',xx,y,91,114);
  rect(x(362)-28,362,59,1,ink+'44');
  key(p,'app:assist','Assist View','auto-assist',x(421),421,39,s.app==='assist'?blue:ink,83,85);
  key(p,'app:energy','Energy','auto-plug',x(517),517,38,s.app==='energy'?blue:ink,86,87);
  key(p,'app:panorama','Panorama','road-horizon',x(603),603,36,s.app==='panorama'?blue:ink,68,72);
}
function vehicleStatus(p,x,y){
  const {c,s,rect}=p;
  c.save();c.translate(x,y);c.rotate(-.30);
  const ink=darkGlass(s.app)?white:p.ink;
  c.beginPath();c.roundRect(-16,-34,32,68,11);c.lineWidth=2.4;c.strokeStyle=ink;c.stroke();
  rect(-12,-24,24,11,ink,4);rect(-12,15,24,9,ink,4);
  for(const [i,k] of ['FL','FR','RL','RR'].entries()){
    const dir=i%2?1:-1,top=i<2?-10:3;
    c.beginPath();c.moveTo(dir*17,top);c.lineTo(dir*(s.doors[k]?32:19),top+11);c.lineWidth=4;
    c.strokeStyle=s.doors[k]?'#ff9e78':ink+'8c';c.stroke();
  }
  c.restore();
}
function dock(p){
  const {s,c,rect,icon,text,portrait:m}=p;
  const y=m?981:694;
  if(m)rect(0,927,700,223,dark);
  else rect(-120,622,1680,138,shade(c,0,622,0,760,[[0,'#03081300'],[.38,'#030811e5'],[1,'#020509']]));
  function temp(seat,mid){
    const t=s[seat+'Temp'],heat=s[seat+'Heat'],w=m?131:140;
    // On the mounted screen the temperature and both ends of the rocker
    // are immediately below the display. Keep the heat control on the glass.
    if(s.view==='cluster'&&!m){
      const cx=seat==='driver'?238:1202;
      icon(heat?'auto-seat-heat':'auto-seat',cx-20,y,39,heat?'#ecb99a':white);
      for(let i=0;i<3;i++)rect(cx+12+i*12,y-3,6,6,i<heat?'#ecb99a':'#606771',3);
      hit(p,seat+'-heat',seat+' heated seat',cx,y,147,76,!!heat);
      return;
    }
    key(p,seat+'-down',seat+' cooler','auto-minus',mid-w+22,y,28,white,64,68);
    key(p,seat+'-up',seat+' warmer','auto-plus',mid+w-22,y,28,white,64,68);
    text(t.toFixed(1)+'°',mid-22,y,35,white,'center',580,105);
    hit(p,'app:climate',seat+' climate',mid-26,y,101,71);
    icon(heat?'auto-seat-heat':'auto-seat',mid+57,y,34,heat?'#ff9981':white);
    for(let i=0;i<heat;i++)rect(mid+42+i*11,y+19,8,3,'#ff967e',1);
    hit(p,seat+'-heat',seat+' heated seat',mid+56,y,60,67,!!heat);
    const sy=y+(m?39:36),span=w-15;
    rect(mid-span,sy,span,3,'#46aeff',2);rect(mid,sy,span,3,'#ed5570',2);
    const f=mid+2*span*((t-16)/12-.5);
    rect(f-2,sy-3,4,9,white,2);
  }
  temp('driver',m?151:268);temp('passenger',m?549:1172);
  if(m){text('SYNC',350,y,21,s.sync?blue:silver,'center',620);hit(p,'sync','Sync temperature',350,y,90,78,s.sync);}
  const center=s.app==='home'?'apps':'home';
  const buttons=[
    ['audio','auto-music','Media'],['map','auto-navigation','Maps'],['light','auto-ambient','Lights'],
    [center,center==='home'?'auto-home':'','Apps'],['climate','auto-fan','Climate'],['car','auto-car-front','Vehicle'],['settings','auto-tune','Settings']
  ];
  if(m)buttons.splice(6,0,['energy','auto-charge','Energy']);
  buttons.forEach(([id,g,label],i)=>{
    const x=m?(i+.5)*700/buttons.length:720+(i-3)*88,cy=m?1083:y;
    const on=s.app===id;
    if(on)rect(x-21,cy+(m?55:34),42,3,p.theme.glow,2);
    icon(g||'auto-view-dashboard',x,cy,id==='map'?32:m?38:35,on?p.theme.glow:white);
    if(m)text(id==='home'?'Home':label,x,cy+36,18,on?p.theme.glow:silver,'center',550,82);
    hit(p,'app:'+id,id==='home'?'Home':label,x,cy+(m?10:0),m?86:76,m?106:78,on);
  });
}
export function drawChrome(p){
  statusRail(p);leftEdge(p);dock(p);
}

export function drawApps(p){
  const {x,y,w,h,portrait:m,s,rect,icon,text,area,ink,muted,accent,chip,bg}=p;
  const edit=s.editPin>=0;
  const left=x+3,top=y+(m?112:87),cols=m?3:4;
  const step=(h-(m?112:87))/(m?4:3);
  const width=(w-8)/cols;
  if(edit){
    const span=(w-(m?126:205))/3;
    s.pins.forEach((id,i)=>{
      const on=s.editPin===i,xx=left+i*span;
      rect(xx,y+2,span-8,63,on?accent:chip,7);
      text((i+1)+'   '+shortcuts[id][0],xx+(span-8)/2,y+34,22,on?bg:ink,'center',550,span-24);
      area('pinIndex:'+i,'Slot '+(i+1),xx,y+2,span-8,63,undefined,'button',on);
    });
  }else text('Suggestions',left,y+35,27,muted,'left',540);
  const bw=edit?101:m?256:267;
  p.btn('editPin','Edit shortcuts',x+w-bw,y+1,bw,65,'',edit,edit?'Done':'Edit shortcuts');
  Object.entries(shortcuts).forEach(([id,[name,g]],i)=>{
    const xx=left+(i%cols)*width,yy=top+Math.floor(i/cols)*step;
    const cx=xx+width*.5,cy=yy+step*.38,at=s.pins.indexOf(id);
    if(i%cols)rect(xx,yy+16,1,step-32,muted+'22');
    if(i>=cols)rect(xx+16,yy,width-32,1,muted+'22');
    icon(g,cx,cy,m?58:54,at>=0?accent:ink);
    text(name,cx,cy+(m?59:48),m?24:23,ink,'center',520,width-21);
    if(at>=0){
      rect(cx+23,cy-31,25,25,chip,3);
      text(at+1,cx+35,cy-18,17,accent,'center',600);
    }
    area((edit?'assign:':'app:')+id,(edit?'Assign ':'Open ')+name,xx+6,yy+4,width-12,step-9);
  });
}


export function drawAssist(p){
  const {s,c,portrait:m,monitor,map,text,icon,rect,area}=p;
  const x=m?0:-120,w=m?700:1070,h=m?399:760;
  area('pan','Pan route map',x,0,w,h,undefined,'map');
  map?.draw(c,x,0,w,h);
  const left=m?0:715,top=m?399:0,end=m?700:1560,bottom=m?933:760;
  c.save();
  c.beginPath();c.moveTo(left,top);c.lineTo(end,top);c.lineTo(end,bottom);
  c.lineTo(left+(m?0:bottom*slope),bottom);c.closePath();c.clip();
  const mid=m?350:1144;
  rect(left,top,end-left,bottom-top,'#102238');
  if(monitor){
    const mh=m?680:812,mw=mh*monitor.width/monitor.height;
    c.drawImage(monitor,mid-mw/2,top-(m?128:31),mw,mh);
  }
  rect(left,top,end-left,bottom-top,shade(c,0,top,0,bottom,[[0,'#020916c2'],[.28,'#02091600'],[.76,'#02091600'],[1,'#01060de6']]));
  c.restore();
  rect(x,0,m?700:1680,m?405:760,shade(c,x,0,x,m?405:760,[[0,'#030913fc'],[.1,'#030813b8'],[.26,'#060a132e'],[.68,'#060a1300'],[1,'#020610ee']]));
  if(!m)rect(-120,0,400,760,shade(c,-48,400,220,310,[[0,'#060b14fa'],[1,'#060b1400']]));
  const infoX=m?33:136,infoY=m?115:108;
  rect(infoX,infoY,m?322:406,93,'#091828ef',7);
  icon(s.pedestrian?'pedestrian':parked(s)?'auto-map-marker':p.arrow(s),infoX+41,infoY+46,39,s.pedestrian?'#ffb668':blue);
  const gap=s.crossingDistance;
  text(s.pedestrian?gap.toFixed(gap<10?1:0)+' m':parked(s)?'Autostadt':s.nextTurnMeters+' m',infoX+80,infoY+29,28,white,'left',600,212);
  text(s.pedestrian?'Crosswalk':parked(s)?'Wolfsburg, DE':s.roadName,infoX+80,infoY+65,21,silver,'left',540,m?221:298);
  area('app:map','Open Maps',infoX,infoY,m?322:406,93);
  if(map&&map.mode!=='follow'){
    const x=m?641:663,y=m?147:154;
    rect(x-39,y-39,78,78,'#061324ee',9);
    key(p,'map:center','Follow vehicle','gps-fix',x,y,34,white,78);
  }
  const zoom=m?628:1376;
  hit(p,'assistZoom','Change assist camera',mid,m?656:409,m?364:340,m?319:383,s.assistNear);
  key(p,'assistZoom','Change assist camera','auto-view',zoom,m?497:234,39,white,80,80,s.assistNear);
  key(p,'view:autonomous','Exterior assist camera','auto-car-back',zoom,m?615:351,39,white,80);
  text('© OpenStreetMap contributors   © OpenMapTiles',m?37:186,m?373:624,16,'#e5eefa');
  const parkedNow=parked(s),alarm=s.pedestrian;
  const state=alarm?(s.assistPhase==='yielding'?'Yielding':'Pedestrian ahead'):s.charging?'DC charging':s.routeComplete?'Arrived':parkedNow?'Ready to drive':'Following route';
  const statusX=m?mid:1120,statusY=m?460:119;
  rect(statusX-150,statusY-27,300,54,'#050c18de',6);
  icon(alarm?'pedestrian':'auto-assist',statusX-112,statusY,30,alarm?'#ffc478':blue);
  text(state,statusX+17,statusY,23,alarm?'#ffc478':white,'center',570,228);
  const footX=m?36:182,footY=m?822:512;
  rect(footX-15,footY-5,m?658:615,97,'#040b18ee',7);
  text(Math.round(s.speed),footX+35,footY+40,57,white,'center',560,94,'Technor');
  text('km/h',footX+107,footY+51,20,silver,'center',540);
  text(s.remainingKm.toFixed(1)+' km',footX+192,footY+28,26,white,'left',600,155);
  text(s.etaMin+' min',footX+192,footY+60,21,silver);
  const k=m?footX+355:footX+352,by=footY+6,bw=m?274:231;
  const action=s.charging?'PARKED':parkedNow?'ARRIVING':'PARKED';
  const caption=s.charging?'Disconnect':s.routeComplete?'Replay':parkedNow?'Start drive':'End drive';
  rect(k,by,bw,75,parkedNow?'#1f5b95':'#a8bed71c',6);
  text(caption,k+bw/2-12,by+38,25,white,'center',570);
  icon('auto-chevron-right',k+bw-28,by+38,28,white);
  area('scenario:'+action,caption,k,by,bw,75);
}

// The parked clock is a page on the touch surface. Keep the chosen wallpaper
// separate from the route, powertrain and navigation palettes.
let backdrop;
export function drawClock(p){
  const {s,theme,c,portrait:m,audio,rect,text,area}=p;
  const x=m?0:-120,w=m?700:1680,h=m?930:760;
  const photo=plate(theme.id),contour=theme.id==='contour';
  const metal=contour?'#ffc382':blue;
  if(photo&&backdrop?.key!==theme.id){
    const canvas=document.createElement('canvas');
    canvas.width=photo.width;canvas.height=photo.height;
    const pen=canvas.getContext('2d');
    if(!contour)pen.filter='grayscale(85%)';
    pen.drawImage(photo,0,0);
    backdrop={key:theme.id,canvas};
  }
  if(backdrop)cropArt(c,backdrop.canvas,x,0,w,h);
  if(!contour)rect(x,0,w,h,shade(c,0,0,0,h,[[0,'#000713ef'],[.20,'#08132591'],[.77,'#0a1321b8'],[1,'#030710ff']]));
  if(contour&&m)rect(x,0,w,h,shade(c,0,0,0,h,[[0,'#110c0a29'],[.49,'#110c0a00'],[.61,'#0c0b0ab9'],[.73,'#0c0b0a9a'],[1,'#08080b73']]));
  if(!m)rect(x,0,w,h,shade(c,x,0,w,0,[[0,'#050912fa'],[.5,'#08172a0a'],[1,'#0811204d']]));
  const now=new Date(),[hour,minute]=(s.clock||'00:00').split(':').map(Number);
  const cx=m?350:1030,cy=m?326:350,R=m?188:225;
  c.save();c.translate(cx,cy);
  const bevel=shade(c,-R,-R,R,R,[[0,metal],[.22,'#fff4e9'],[.36,'#494448'],[.71,'#222730'],[.9,metal],[1,'#e4edf5']]);
  c.fillStyle=contour?'#130f10f5':'#0a1421df';
  c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.fill();
  c.strokeStyle=bevel;c.lineWidth=3.2;c.stroke();
  c.strokeStyle='#fff3d841';c.lineWidth=1;
  c.beginPath();c.arc(0,0,R*.832,0,Math.PI*2);c.stroke();
  const face=c.createLinearGradient(-R,0,R,R);
  face.addColorStop(0,metal+'16');face.addColorStop(.58,'#00000000');face.addColorStop(1,metal+'20');
  c.fillStyle=face;c.fill();
  for(let i=0;i<60;i++){
    const major=i%5===0;
    rect(major?-2:-1,9-R,major?4:2,major?19:8,major?metal:'#d9e7f780',1);
    c.rotate(Math.PI/30);
  }
  for(const n of [3,6,9,12]){
    const a=n*Math.PI/6;
    text(n,Math.sin(a)*(R-55),-Math.cos(a)*(R-55),31,white,'center',570);
  }
  text('ID.AURA',0,-R*.4,20,silver,'center',540,114,'Technor');
  function hand(a,l,thick,tail,color){
    c.save();c.rotate(a*Math.PI*2);
    rect(-thick*.5,-l,thick,l+tail,color,thick*.5);
    c.restore();
  }
  hand((hour+minute/60)/12,R*.53,10,19,white);
  hand(minute/60,R*.8,6,26,white);
  if(!s.reducedMotion)hand(now.getSeconds()/60,R*.91,2.8,36,metal);
  rect(-9,-9,18,18,metal,9);rect(-3,-3,6,6,'#130f10',3);
  c.restore();
  hit(p,'back','Close clock',cx,cy,2*R,2*R);
  const tx=m?350:244,ty=m?578:202,align=m?'center':'left';
  text(now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}),tx,ty,30,white,align,550,520);
  text(Math.round(s.soc)+'%    /    '+s.range+' km    /    '+s.driverTemp.toFixed(1)+'°C',tx,ty+54,24,silver,align,540,420);
  const mx=m?90:247,my=m?696:335;
  if(contour&&!m){
    const mask=c.createRadialGradient(mx+392,my+43,24,mx+384,my+43,165);
    mask.addColorStop(0,'#0f0d0d99');mask.addColorStop(1,'#0f0d0d00');
    rect(mx+212,my-124,350,337,mask);
  }
  cropArt(c,albumArt(audio.index),mx,my,84,84,5);
  text(audio.record.title,mx+109,my+24,27,white,'left',590,273);
  text(audio.record.artist,mx+109,my+61,21,silver,'left',500,273);
  area('app:audio','Open media',mx,my,360,84);
  key(p,'play',audio.playing?'Pause':'Play',audio.playing?'pause':'play',mx+403,my+42,36,white,76,82);
  key(p,'next','Next','skip-forward',mx+482,my+42,34,white,72,82);
  const controls=m?350:410,baseline=m?852:525;
  const ids=wallpapers,i=ids.indexOf(theme.id);
  key(p,'finish:'+ids[(i+ids.length-1)%ids.length],'Previous wallpaper','auto-chevron-left',controls-127,baseline,32,white,88,78);
  text(theme.name,controls,baseline,25,white,'center',560);
  key(p,'finish:'+ids[(i+1)%ids.length],'Next wallpaper','auto-chevron-right',controls+127,baseline,32,white,88,78);
}
