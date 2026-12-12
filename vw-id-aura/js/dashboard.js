import {parked,shortcuts} from './controls.js';
import {albumArt,cropArt,plate} from './art.js';

const white='#f6f9ff',silver='#c2d0e1',blue='#68bcff',slope=214/674;
const darkGlass=app=>['home','assist','clock'].includes(app);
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
function wing(p,x,y,w,h){
  const {c,portrait:m}=p,a=m?.105:slope;
  c.save();
  sheet(c,x,y,w,h,a);
  c.shadowOffsetX=5;c.shadowOffsetY=14;c.shadowColor='#000b';c.shadowBlur=31;
  c.fillStyle='#050a13';c.fill();
  c.shadowColor='transparent';
  c.fillStyle=shade(c,x,y,x+h*a,y+h,[[0,'#44aeff'],[.53,'#337fd7'],[1,'#285ea2']]);c.fill();
  sheet(c,x+(m?9:13),y,w-(m?9:13),h-2,a);
  c.fillStyle=shade(c,x,y,x+w*.83,y+h,[[0,'#091322'],[.48,'#101f33'],[1,'#172f4b']]);c.fill();
  c.restore();
}
function appTile(p,x,y,icon,label,i,d=65){
  const {c,rect,text}=p;
  const gradients=[['#8bd7fc','#226cbb'],['#b4c1ee','#42579a'],['#77d6cf','#26758d'],['#82b7dd','#34577f']];
  const [a,b]=gradients[i%4];
  rect(x-d*.5,y-d*.5,d,d,shade(c,x-d*.35,y-d*.5,x+d*.3,y+d*.5,[[0,a],[1,b]]),d*.135);
  c.save();c.shadowColor='#001f4880';c.shadowBlur=6;
  p.icon(icon,x,y,d*.68,white);c.restore();
  text(label,x,y+d*.89,22,white,'center',500,132);
}
function suggestions(p,x,y,w,h){
  const {c,rect,text,icon,s,portrait:m,area,swipe}=p;
  const skew=m?.105:slope,mid=x+w*.5+skew*h*.5;
  wing(p,x,y,w,h);
  c.save();sheet(c,x+10,y,w-12,h-2,skew);c.clip();
  area('deck:next','Swipe for climate and energy',mid-w*.43,y,w*.86,h,undefined,'deck');
  const r=s.reducedMotion?0:Math.pow(Math.max(0,1-(s.time-s.deckAt)/.29),3);
  const offset=swipe||((s.deck-s.deckFrom+3)%3===1?1:-1)*r;
  const layer=(idx,delta,live)=>{
    const tx=mid+delta*(w+skew*h),ty=y+41;
    const label=['Suggestions','Climate','Energy'][idx],gx=tx-w*.39;
    if(idx===0){
      [8,20,13,23,8].forEach((hh,i)=>rect(gx+i*5,ty-hh/2,3.1,hh,white,2));
    }else icon(idx===1?'auto-fan':'auto-charge',gx+12,ty,29,white);
    text(label,gx+38,ty,22,white,'left',520);
    const cy=y+h*.52;
    if(idx===0){
      const buttons=s.pins.map(id=>[id,shortcuts[id][1],shortcuts[id][0]]);
      buttons.forEach(([id,g,name],i)=>{
        const xx=tx+(i-1)*w*.283+9;
        appTile(p,xx,cy,g,name,i,m?64:65);
        if(live)hit(p,'app:'+id,name,xx,cy+14,w*.258,h-96);
      });
    }else if(idx===1){
      text(s.driverTemp.toFixed(1)+'°',tx-34,ty,24,white,'left',630);
      text('Fan  '+s.fan,tx+w*.318,ty,21,silver,'right');
      if(live)area('app:climate','Open climate',gx-6,ty-28,w*.75,54);
      const keys=[['fan:'+Math.max(0,s.fan-1),'Fan down','auto-minus'],['conditioning','A/C','auto-ac'],['fan:'+Math.min(5,s.fan+1),'Fan up','auto-plus']];
      keys.forEach(([id,label,g],i)=>{
        const xx=tx+(i-1)*w*.264+10;
        rect(xx-49,cy-30,98,67,i===1&&s.conditioning?'#367fc5':'#ffffff0e',7);
        icon(g,xx,cy+3,37,white);
        if(live)hit(p,id,label,xx,cy,100,80);
      });
      text('Temperature & airflow',tx+16,y+h-35,21,silver,'center');
    }else{
      text(s.range+' km',tx-w*.32,cy-3,46,white,'left',530);
      text(Math.round(s.soc)+'%',tx+w*.35,cy,30,white,'right');
      const width=w*.68;
      rect(tx-width/2+17,cy+33,width,6,'#ffffff36');
      rect(tx-width/2+17,cy+33,width*s.soc/100,6,blue);
      text(s.charging?s.chargePower+' kW  ·  '+s.chargeMinutes+' min':'Charging limit    '+s.chargeTarget+'%',tx+20,y+h-38,21,silver,'center');
      if(live)hit(p,'app:energy','Charge settings',tx,cy,w*.72,h*.83);
    }
  };
  if(Math.abs(offset)>.003)layer(swipe?(s.deck+(offset<0?1:2))%3:s.deckFrom,offset+(offset<0?1:-1),false);
  layer(s.deck,offset,true);
  c.restore();
  for(let i=0;i<3;i++){
    const xx=mid+w*.14+i*39,yy=y+39;
    rect(xx-(i===s.deck?10:4),yy-3,i===s.deck?20:8,6,i===s.deck?white:'#ffffff4d',4);
    hit(p,'deck:'+i,'Show '+['suggestions','climate','energy'][i],xx,yy,39,51,s.deck===i);
  }
}
function record(p,x,y,w,h){
  const {c,s,audio,rect,text,icon,area,portrait:m}=p;
  const mid=x+w/2+h*(m?.105:slope)/2;
  const tx=mid-w*.386,ty=y+40,a=audio.record;
  const side=m?113:112,artX=mid+w*.187,artY=y+30;
  wing(p,x,y,w,h);
  const t=!s.reducedMotion&&audio.transition?Math.max(0,1-(performance.now()-audio.transition)/320):0;
  c.save();c.translate(t*t*18,0);c.globalAlpha=1-.72*t;
  icon('auto-music',tx,ty,26,blue);
  text('Local music',tx+23,ty+1,21,silver,'left',520);
  text(a.title,tx+3,ty+50,34,white,'left',550,artX-tx-24);
  text(a.artist,tx+10,ty+88,22,silver,'left',520,artX-tx-19);
  cropArt(c,albumArt(audio.index),artX,artY,side,side,3);
  c.restore();
  area('app:audio','Open '+a.title,tx-4,y+7,w*.836,h-106);
  const cy=y+h-43;
  for(const [i,id,label,g] of [[0,'previous','Previous','skip-back'],[1,'play',audio.playing?'Pause':'Play',audio.playing?'pause':'play'],[2,'next','Next','skip-forward'],[3,'like','Favourite',audio.liked.includes(audio.index)?'auto-heart':'auto-heart-outline']]){
    key(p,id,label,g,mid+w*(i*.217-.275),cy,34,i===3&&audio.liked.includes(audio.index)?blue:white,m?88:86,56);
  }
  const sx=tx+25,sy=cy-43,sw=artX+side-sx;
  rect(sx,sy,sw,3,'#ffffff35',1);
  rect(sx,sy,sw*audio.progress,3,blue,1);
  rect(sx-3+sw*audio.progress,sy-2,7,7,white,4);
  area('seek','Playback position',sx,sy-14,sw,26,audio.progress,'range');
}
function navigation(p){
  const {c,s,rect,text,icon,area,portrait:m,map}=p;
  const x=m?31:791,y=m?529:542,w=m?494:520;
  const drive=parked(s)&&!s.routeComplete&&!s.charging;
  const action=drive?'scenario:ARRIVING':'view:cluster';
  c.save();sheet(c,x,y,w,73,m?.1:slope,7);
  c.fillStyle='#06111feb';c.shadowBlur=18;c.shadowColor='#0209138a';c.fill();c.restore();
  const warning=s.pedestrian;
  const label=warning?'Yielding':s.routeComplete?'Arrived':parked(s)?'Autostadt':s.nextTurnMeters+' m';
  icon(warning?'pedestrian':parked(s)?'auto-map-marker':p.arrow(s),x+43,y+35,32,warning?'#ffb350':blue);
  text(label,x+71,y+36,25,white,'left',620,158);
  if(s.pinned)rect(x+33,y+59,20,2,blue);
  area('pin','Pin navigation',x+17,y+4,194,67,undefined,'pin',s.pinned);
  text((s.remainingKm||0).toFixed(1)+' km',x+w-218,y+36,21,silver,'right',500,80);
  rect(x+w-196,y+17,1,40,'#879eba60');
  text(drive?'Start drive':'Driver view',x+w-111,y+36,24,white,'center',550,136);
  icon('auto-chevron-right',x+w-26,y+36,29,blue);
  area(action,drive?'Start drive':'View driver display',x+w-192,y+3,197,68);
  const bx=m?642:1421,by=m?170:324;
  for(const [i,id,label,g] of [[0,'in','Zoom in','auto-plus'],[1,'out','Zoom out','auto-minus'],[2,'center','Follow vehicle','gps-fix'],[3,'overview','Route overview','auto-map']]){
    const xx=bx+(m?0:(i-1.5)*20),yy=by+i*(m?82:67);
    const active=i>1&&map?.mode===(i===2?'follow':'overview');
    if(m)rect(xx-32,yy-39,64,78,'#060e1cd4',6);
    else{sheet(c,xx-39,yy-30,60,60,slope,5);c.fillStyle='#071120cc';c.fill();}
    key(p,'map:'+id,label,g,xx,yy,32,active?blue:white,m?77:62,m?79:65);
  }
  text('© OpenStreetMap contributors   © OpenMapTiles',m?46:885,m?629:639,m?17:15,'#d6dfed','left',500);
}
export function drawHome(p){
  const {s,c,portrait:m,map,mapError,text,rect}=p;
  const x=m?0:-120,w=m?700:1680,h=m?660:760;
  p.area('pan','Pan map',x,0,w,h,undefined,'map');
  if(!map?.draw(c,x,0,w,h)){
    text(mapError?'Map unavailable':'Wolfsburg',m?340:960,314,29,p.ink,'center');
    if(mapError)p.btn('retry-map','Retry',m?227:820,356,250);
  }
  rect(x,0,w,h,shade(c,x,0,x,h,[[0,'#030913df'],[.18,'#060a130b'],[.6,'#02060c00'],[.87,'#020810aa'],[1,'#02050bf5']]));
  if(!m){
    rect(x,0,w,h,shade(c,x,428,776,143,[[0,'#020812'],[.32,'#050b15eb'],[.80,'#04081866'],[1,'#090e1800']]));
    suggestions(p,57,108,480,223);
    record(p,134,350,480,242);
  }else{
    rect(0,660,700,267,dark);
    mobileCards(p);
  }
  navigation(p);
}


function mobileCards(p){
  // Reflow in portrait so the cards and the dual-zone controls stay touchable.
  const {s,c,rect,icon,text,area,audio}=p;
  const x=14,y=673,w=327,h=240;
  wing(p,x,y,w-22,h);
  const cx=190;
  cropArt(c,albumArt(audio.index),x+33,y+20,84,84,4);
  text(audio.record.title,x+135,y+44,26,white,'left',600,145);
  text(audio.record.artist,x+135,y+79,20,silver,'left',500,149);
  area('app:audio','Open '+audio.record.title,x+20,y,w-50,107);
  rect(x+43,y+133,w-75,4,'#ffffff55',2);
  rect(x+43,y+133,(w-75)*audio.progress,4,blue,2);
  rect(x+37+(w-75)*audio.progress,y+129,12,12,white,6);
  area('seek','Playback position',x+43,y+108,w-75,52,audio.progress,'range');
  for(const [i,k,g] of [[-1,'previous','skip-back'],[0,'play',audio.playing?'pause':'play'],[1,'next','skip-forward']])
    key(p,k,g,g,cx+i*87,y+196,37,white,84,75);
  const l=355,mid=l+w/2;
  wing(p,l,y,w-22,h);
  area('deck:next','Swipe for climate and energy',l+28,y,w-50,h,undefined,'deck');
  text(['Suggestions','Climate','Energy'][s.deck],mid,y+37,24,white,'center',600);
  if(!s.deck){
    s.pins.forEach((id,i)=>{
      const xx=mid+(i-1)*89+2;
      icon(shortcuts[id][1],xx,y+103,43,blue);
      text(shortcuts[id][0],xx,y+148,20,white,'center',550,84);
      hit(p,'app:'+id,shortcuts[id][0],xx,y+120,86,119);
    });
  }else if(s.deck===1){
    text(s.driverTemp.toFixed(1)+'°   ·   Fan '+s.fan,mid,y+88,23,white,'center',550);
    key(p,'fan:'+Math.max(0,s.fan-1),'Fan down','auto-minus',mid-86,y+148);
    key(p,'conditioning','Air conditioning','auto-ac',mid,y+148,38,s.conditioning?blue:silver);
    key(p,'fan:'+Math.min(5,s.fan+1),'Fan up','auto-plus',mid+86,y+148);
  }else{
    text(s.range+' km',mid,y+99,42,white,'center',550);
    text(Math.round(s.soc)+'%  ·  Limit '+s.chargeTarget+'%',mid,y+152,23,silver,'center');
    hit(p,'app:energy','Charge settings',mid,y+118,254,125);
  }
  for(let i=0;i<3;i++){
    const xx=mid+7+(i-1)*67;
    rect(xx-13,y+204,26,6,i===s.deck?white:'#ffffff45',3);
    hit(p,'deck:'+i,['Suggestions','Climate','Energy'][i],xx,y+205,65,53,s.deck===i);
  }
}
function statusRail(p){
  const {s,rect,icon,text,portrait:m,theme,audio}=p;
  const main=darkGlass(s.app),ink=main?white:p.ink,sub=main?silver:p.muted,b=main?blue:p.accent;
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
    rect(658,10,124,5,sub+'b3',3);
    hit(p,'app:quick','Quick controls',720,24,138,48);
    text(names[s.mode],881,y,21,ink,'right',550);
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
  const {s,rect,icon,portrait:m}=p;
  if(m)return;
  const ink=darkGlass(s.app)?white:p.ink;
  const x=y=>slope*(y-86)-52;
  key(p,'lights','Headlights','auto-headlights',x(170),170,37,s.lights?'#86e3b8':ink,85,79,s.lights);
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
  const {s,c,rect,icon,text,area,portrait:m}=p;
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
    if(on)rect(x-23,cy+(m?55:34),46,3,blue,2);
    if(!g)for(let k=0;k<4;k++)rect(x-16+k%2*18,cy-16+Math.floor(k/2)*18,14,14,white,1);
    else icon(g,x,cy,id==='map'?31:37,on?blue:white);
    if(m)text(id==='home'?'Home':label,x,cy+36,18,on?blue:silver,'center',550,82);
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
  const photo=plate(theme.id);
  if(photo&&backdrop?.key!==theme.id){
    const canvas=document.createElement('canvas');
    canvas.width=photo.naturalWidth;canvas.height=photo.naturalHeight;
    const pen=canvas.getContext('2d');
    pen.filter='grayscale(85%)';pen.drawImage(photo,0,0);
    backdrop={key:theme.id,canvas};
  }
  if(backdrop)cropArt(c,backdrop.canvas,x,0,w,h);
  rect(x,0,w,h,shade(c,0,0,0,h,[[0,'#000713ef'],[.20,'#08132591'],[.77,'#0a1321b8'],[1,'#030710ff']]));
  if(!m)rect(x,0,w,h,shade(c,x,0,w,0,[[0,'#050912fa'],[.5,'#08172a0a'],[1,'#0811204d']]));
  const now=new Date(),[hour,minute]=(s.clock||'00:00').split(':').map(Number);
  const cx=m?350:1030,cy=m?326:350,R=m?188:225;
  c.save();c.translate(cx,cy);
  c.fillStyle='#0a1421a3';c.beginPath();c.arc(0,0,R,0,Math.PI*2);c.fill();
  c.strokeStyle='#e7f6ff42';c.lineWidth=2;c.stroke();
  for(let i=0;i<60;i++){
    const major=i%5===0;
    rect(major?-2:-1,9-R,major?4:2,major?16:7,major?white:'#d9e7f780',1);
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
  if(!s.reducedMotion)hand(now.getSeconds()/60,R*.91,3,33,blue);
  rect(-7,-7,14,14,blue,7);
  c.restore();
  hit(p,'back','Close clock',cx,cy,2*R,2*R);
  const tx=m?350:244,ty=m?578:202,align=m?'center':'left';
  text(now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}),tx,ty,30,white,align,550,520);
  text(Math.round(s.soc)+'%    /    '+s.range+' km    /    '+s.driverTemp.toFixed(1)+'°C',tx,ty+54,24,silver,align,540,420);
  const mx=m?90:247,my=m?696:335;
  cropArt(c,albumArt(audio.index),mx,my,84,84,5);
  text(audio.record.title,mx+109,my+24,27,white,'left',590,273);
  text(audio.record.artist,mx+109,my+61,21,silver,'left',500,273);
  area('app:audio','Open media',mx,my,360,84);
  key(p,'play',audio.playing?'Pause':'Play',audio.playing?'pause':'play',mx+403,my+42,36,white,76,82);
  key(p,'next','Next','skip-forward',mx+482,my+42,34,white,72,82);
  const controls=m?350:410,baseline=m?852:525;
  const ids=['orchid','dune','jade','ember'],i=ids.indexOf(theme.id);
  key(p,'finish:'+ids[(i+3)%4],'Previous wallpaper','auto-chevron-left',controls-127,baseline,32,white,88,78);
  text(theme.name,controls,baseline,25,white,'center',560);
  key(p,'finish:'+ids[(i+1)%4],'Next wallpaper','auto-chevron-right',controls+127,baseline,32,white,88,78);
}
