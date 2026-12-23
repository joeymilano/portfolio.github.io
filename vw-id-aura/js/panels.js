import {parked,modes} from './controls.js';
import {widgets} from './panorama.js';
import {finishes,profile,wallpapers} from './skin.js';
import {drawInstruments} from './horizon.js';
import {cropArt,plate,albumArt} from './art.js';
const names={drive:'Drive',gt:'GT',energy:'Energy',pure:'Pure'};
const pct=n=>Math.round(100*n)+'%';
const ink='#f4f9ff',muted='#a6bcd4';

// All coordinates are physical display pixels before UV projection to the console.
function tools(p){
  const {c,area,rect,text,icon,ink,muted,chip,bg,accent}=p;
  function panel(x,y,w,h,r=28,color='#0b1527f0',edge='#b3d2f52b'){
    c.save();
    c.shadowColor='#00071070';c.shadowBlur=21;c.shadowOffsetY=8;
    rect(x,y,w,h,color,r);c.restore();
    const g=c.createLinearGradient(x,y,x+w,y+h);
    g.addColorStop(0,'#c5eaff16');g.addColorStop(.65,'#15234100');g.addColorStop(1,accent+'0f');
    rect(x,y,w,h,g,r);
    c.beginPath();c.roundRect(x+.65,y+.65,w-1.3,h-1.3,r);c.strokeStyle=edge;c.lineWidth=1.3;c.stroke();
  }
  function mist(x,y,r,color,alpha='40'){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+alpha);g.addColorStop(1,color+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function label(t,x,y,size=18,col=muted,align='left',max=200){
    c.save();c.letterSpacing='1.7px';
    text(t,x,y,size,col,align,600,max);c.restore();
  }
  function ring(x,y,size,color,f=1,start=-Math.PI*.5,line=3){
    c.beginPath();c.arc(x,y,size,start,start+Math.PI*2*f);
    c.strokeStyle=color;c.lineWidth=line;c.lineCap='round';c.stroke();
  }
  function pill(id,caption,x,y,w,h,active=false,ico='',size=23){
    const color=active?bg:ink;
    rect(x,y,w,h,active?accent:chip,8);
    if(ico)icon(ico,x+31,y+h/2,30,color);
    text(caption,x+w/2+(ico?14:0),y+h/2,size,color,'center',600,w-(ico?65:14));
    area(id,caption,x,y,w,h,undefined,'button',active);
  }
  function speedline(x,y,w,h,color,phase=0,dense=16){
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    for(let j=0;j<dense;j++){
      const f=j/(dense-1);
      c.beginPath();c.strokeStyle=color+(j%6===0?'d3':'6d');c.lineWidth=j%6===0?2:1.1;
      for(let i=0;i<=80;i++){
        const u=i/80;
        const z=.49+.12*Math.sin(Math.PI*u*2.5+phase)+.27*Math.sin(Math.PI*u*2+f*2.6+phase)+.145*(f-.5);
        c.lineTo(x+u*w,y+h*z);
      }c.stroke();
    }
    c.restore();
  }
  return {panel,mist,label,ring,pill,speedline,accent};
}
function miniWidget(p,id,x,y,w,h,glow){
  const {c,s,audio,text,icon,arrow}=p;
  const cx=x+w*.5,cy=y+h*.46;
  const {ring,speedline}=tools(p);
  const [hour,minute]=(s.clock||'00:00').split(':').map(Number);
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  switch(id){
    case 'energy':
      ring(cx,cy+9,32,'#ffffff1b',.76,Math.PI*.74,6);
      ring(cx,cy+9,32,glow,s.soc*.0076,Math.PI*.74,6);
      text(Math.round(s.soc),cx,cy+11,27,ink,'center',600);
      break;
    case 'media':
      cropArt(c,albumArt(audio.index),cx-31,cy-28,62,62,10);break;
    case 'light':case 'power':
      speedline(cx-56,cy-30,112,65,id==='light'?s.lamps.dash.colour:glow,s.reducedMotion?0:s.time*.69,10);break;
    case 'time':
      ring(cx,cy+3,31,glow,.99,-1.5,2);
      c.translate(cx,cy+3);
      for(const [time,r] of [[hour/12+minute/720,15],[minute/60,24]]){
        c.beginPath();c.moveTo(0,0);c.lineTo(Math.sin(time*Math.PI*2)*r,-Math.cos(time*Math.PI*2)*r);c.strokeStyle=ink;c.lineWidth=3;c.stroke();
      }break;
    case 'nav':
      icon(arrow(s),cx-27,cy,39,glow);
      text(s.nextTurnMeters+' m',cx+19,cy+2,23,ink,'center',600,63);break;
    case 'climate':
      icon('fan',cx-30,cy+3,36,glow);text(s.driverTemp.toFixed(1)+'°',cx+21,cy+4,25,ink,'center',600);break;
    case 'trip':
      text(s.trip.toFixed(1),cx,cy,33,glow,'center',500,w-10,'Technor');
      text('km',cx,cy+25,17,ink,'center');break;
    case 'assist':
      for(const d of [-1,1]){
        c.beginPath();c.moveTo(cx+12*d,cy-24);c.lineTo(cx+41*d,cy+30);
        c.strokeStyle=glow;c.lineWidth=3;c.stroke();
      }
      icon('auto-car-back',cx,cy+5,37,ink);break;
    default: text('+',cx,cy+7,50,glow,'center');
  }
  c.restore();
}
export function drawPanorama(p){
  const {c,W,H,s,rect,text,icon,area,portrait:m,dragWidget}=p;
  const {panel,mist,label,pill,accent}=tools(p);
  const x=m?20:138,y=m?99:88,w=W-x-(m?20:92);
  const editable=parked(s);
  const sel=s.selected;
  const glow=p.theme.glow;
  const instruction=editable?(sel?'Choose a position for '+widgets[sel][0]:m?'Tap a widget, then a position':'Drag a widget to the strip or select a position to swap'):'Park to change your layout';
  text(instruction,x+4,y+18,m?21:23,sel?accent:p.ink,'left',500,w-(m?138:415));
  if(editable&&s.undoSlots)pill('undo','Undo',x+w-(m?128:275),y-10,120,56,false,'',22);
  if(!m&&editable)pill('resetSlots','Reset',x+w-143,y-10,143,56,false);
  const rowY=y+61,col=(w-20)/(m?3:6),height=m?115:150;
  const rows=m?2:1;
  panel(x,rowY,w,height*rows+20,9,'#06090f',glow+'73');
  for(let i=0;i<6;i++){
    const id=s.slots[i],xx=x+10+col*(i%(m?3:6)),yy=rowY+10+height*Math.floor(i/(m?3:6));
    const active=dragWidget?.index===i||!!sel&&sel===id;
    const recent=s.slotFlash?.index===i&&s.time-s.slotFlash.time<.78;
    if(active||recent)rect(xx+3,yy,col-6,height,glow+(active?'32':'18'),16);
    else if(i%(m?3:6))rect(xx,yy+19,1.2,height-38,'#ffffff2b');
    if(active||recent||!id)rect(xx+15,yy+height-6,col-30,3,glow,2);
    text('0'+(i+1),xx+14,yy+18,16,active?glow:'#b3aeba');
    miniWidget(p,id,xx,yy,col,height-21,glow);
    text(id?widgets[id][0]:'Add',xx+col*.5,yy+height-24,20,id?ink:muted,'center',500);
    area('slot:'+i,'Position '+(i+1)+(id?' · '+widgets[id][0]:' · Empty'),xx,yy,col,height,undefined,'slot',active);
  }
  const lib=rowY+height*rows+(m?68:63);
  label('WIDGETS',x,lib,18,p.muted);
  const inSlot=sel&&s.slots.indexOf(sel);
  if(sel&&inSlot>=0)pill('remove:'+inSlot,'Remove',x+w-150,lib-27,149,54,false,'x',21);
  else if(m&&editable)pill('resetSlots','Reset',x+w-146,lib-27,146,54);
  if(!m)pill('view:cluster','See in cockpit  ↗',x+w-413,lib-27,245,54,true,'',21);
  const grid=m?3:5,lw=(w+12)/grid,lh=m?100:96;
  Object.keys(widgets).forEach((id,i)=>{
    const xx=x+(i%grid)*lw,yy=lib+40+Math.floor(i/grid)*lh;
    const [name,g]=widgets[id],idx=s.slots.indexOf(id),active=id===sel||dragWidget?.key===id;
    rect(xx,yy,lw-12,lh-11,active?accent:p.slab,16);
    const fg=active?p.bg:p.ink;
    const mid=yy+lh/2-6;
    if(id==='media')cropArt(c,albumArt(p.audio.index),xx+14,mid-22,44,44,10);
    else{
      icon(g,xx+35,mid,36,active?fg:p.accent);
    }
    text(name,xx+68,yy+lh/2-6,23,fg,'left',600,lw-108);
    if(idx>=0)text('0'+(idx+1),xx+lw-25,yy+18,16,active?fg:p.muted,'right');
    else text('+',xx+lw-24,yy+18,21,p.accent,'right');
    area('pick:'+id,'Select '+name,xx,yy,lw-12,lh-11,undefined,'widget',!!active);
  });
  const lastY=lib+40+Math.floor(8/grid)*lh;
  if(m)pill('view:cluster','See in cockpit  ↗',x,lastY+lh+12,w,66,true);
  else pill('app:quick','HUD & modes',x+lw*4,lastY,lw-12,lh-11,false,'equalizer',21);
  if(dragWidget){
    const {u,v,key}=dragWidget;
    const xx=Math.max(112,Math.min(W-112,u*W)),yy=Math.max(54,v*H-35);
    mist(xx,yy,117,glow,'77');panel(xx-100,yy-34,200,68,20,'#221e24',glow);
    icon(widgets[key][1],xx-64,yy,35,glow);text(widgets[key][0],xx-33,yy,24,ink);
  }
}
// The same finish can be used independently of a drive mode in Display.
function photograph(p,id,key,title,x,y,w,h,active){
  const {c,rect,text,area,icon}=p;
  c.save();c.beginPath();c.roundRect(x,y,w,h,6);c.clip();
  rect(x,y,w,h,'#15293e');
  c.filter='saturate(.76)';
  cropArt(c,plate(key),x,y,w,h,0,key==='jade'?.37:.56);
  c.filter='none';
  const shade=c.createLinearGradient(x,y,x,y+h);
  shade.addColorStop(0,active?'#12365e1f':'#0c193672');shade.addColorStop(1,'#060d1afa');
  rect(x,y,w,h,shade);
  const tint=finishes[key].glow;
  if(active)rect(x,y+h-4,w,4,tint);
  text(title,x+w*.5,y+h-33,p.portrait?22:26,ink,'center',560,w-12);
  if(active)icon('check',x+w-34,y+29,32,ink);
  c.restore();
  area(id,title,x,y,w,h,undefined,'button',active);
}
export function drawSettings(p){
  const {s,ink,muted,text,btn,slider,group,theme,x,y,w,portrait:m}=p;
  text('Wallpaper',x,y+29,31,ink,'left',650);
  if(parked(s)){
    p.icon('auto-chevron-right',x+184,y+29,30,p.accent);
    p.area('app:clock','Preview wallpaper',x,y-3,211,63);
  }
  btn('finish:auto','Follow drive mode',x+w-232,y,232,54,'',s.finish==='auto','Follow mode');
  const gap=m?8:12,step=(w+gap)/wallpapers.length,sy=y+71,sh=m?140:131;
  for(const [i,key] of wallpapers.entries()){
    photograph(p,'finish:'+key,key,finishes[key].name,x+step*i,sy,step-gap,sh,theme.id===key);
  }
  const line=sy+sh+(m?26:22),col=m?w:(w-48)/2,rx=m?x:x+col+48,ry=m?line+155:line;
  text('Display',x,line+16,23,muted,'left',600);
  group('theme',['auto','day','night'],['Auto','Light','Dark'],x,line+52,col,s.theme,65);
  text('Brightness',rx,ry+16,23,muted,'left',600);
  text(pct(s.brightness),rx+col,ry+16,24,ink,'right',650);
  slider('brightness','Screen brightness',rx+12,ry+84,col-24,(s.brightness-.42)/.58);
  const by=m?ry+164:ry+146;
  const cw=(w-14)/2;
  btn('motion','Reduce motion',x,by,cw,64,'',s.reducedMotion,s.reducedMotion?'Motion reduced':'Full motion');
  btn('pin','Pin navigation',x+cw+14,by,cw,64,'',s.pinned,s.pinned?'Route pinned':'Pin route');
  group('mode',modes,modes.map(k=>names[k]),x,by+(m?108:80),w,s.mode,64);
}
function modeWindow(p,id,x,y,w,h){
  const {s,c,rect,text,icon,area,portrait:m}=p;
  const active=s.mode===id;
  const {glow,tint}=profile(id);
  const g=c.createLinearGradient(x,y,x+w*.28,y+h);
  g.addColorStop(0,'#010407');g.addColorStop(.51,'#080c12');
  g.addColorStop(1,tint);
  rect(x,y,w,h,g,15);
  c.strokeStyle=active?glow:'#9da9be3d';c.lineWidth=active?2.6:1.4;c.stroke();
  const inset=m?20:10;
  drawInstruments(c,{...s,mode:id},x+inset,y+(m?4:17),w-2*inset);
  const title=y+h-(m?48:68);
  text(names[id],x+20,title,m?28:34,active?glow:ink,'left',600);
  if(active)icon('check',x+w-34,title,31,glow);
  const detail={pure:'Essentials',drive:'Route & assistance',energy:'Power & recovery',gt:'Twin dials'}[id];
  text(detail,x+20,y+h-(m?20:28),m?19:21,'#c2cedb','left',500,w-32);
  area('mode:'+id,names[id],x,y,w,h,undefined,'button',active);
}
export function drawQuick(p){
  const {W,s,rect,text,icon,area,slider,portrait:m,ink,bg,muted,chip}=p;
  const {accent,pill}=tools(p);
  const x=m?22:142,w=W-x-(m?22:91),y=m?95:98;
  const cell=(w+15)/(m?2:4),h=m?149:205;
  for(const [n,id] of modes.entries()){
    const xx=x+n%(m?2:4)*cell,yy=y+Math.floor(n/(m?2:4))*(h+14);
    modeWindow(p,id,xx,yy,cell-15,h);
  }
  const r=y+(m?337:236);
  const ww=m?w:(w-26)/2;
  const section=(x,y,what,id,g,state)=>{
    icon(g,x+27,y+34,34,accent);text(what,x+68,y+32,26,ink,'left',600);
    const off=x+ww-102;
    rect(off,y+10,94,48,state?accent:chip,24);
    rect(off+(state?50:5),y+15,38,38,state?bg:muted,19);
    area(id,what,x,y,ww,70,undefined,'button',state);
  };
  section(x,r,'Head-up display','hud','road-horizon',s.hud);
  text('Projection height',x+8,r+112,22,muted);
  text(pct(s.hudHeight),x+ww-10,r+112,23,ink,'right');
  slider('hudHeight','HUD height',x+20,r+166,ww-40,s.hudHeight,accent);
  const x2=m?x:x+ww+26,r2=m?r+207:r;
  section(x2,r2,'Match cabin light','linkMode','auto-ambient',s.linkMode);
  text('Screen brightness',x2+8,r2+112,22,muted);
  text(pct(s.brightness),x2+ww-10,r2+112,23,ink,'right');
  slider('brightness','Display brightness',x2+20,r2+166,ww-40,(s.brightness-.42)/.58,accent);
  const base=r2+212;
  pill('app:panorama','Edit Panorama',x,base,(w-15)/2,69,true,'auto-view-dashboard');
  pill('app:settings','Settings',x+(w+15)/2,base,(w-15)/2,69,false,'auto-tune');
}


export function drawDropStrip(p){
  const {s,W,H,dragWidget:d,rect,text,icon,portrait:m}=p;
  const {panel}=tools(p),accent=p.theme.glow;
  const h=H*.172,w=W/6;
  rect(0,0,W,H,'#080f1978');
  panel(0,0,W,h,18,'#070e18fc',accent+'65');
  const source=s.slots.indexOf(d.key);
  for(let i=0;i<6;i++){
    const focus=i===d.index;
    const id=focus?d.key:i===source&&d.index>=0?s.slots[d.index]:s.slots[i];
    if(focus)rect(i*w+5,5,w-10,h-10,accent+'35',16);
    else if(i)rect(i*w,h*.15,1.5,h*.7,'#ffffff2b');
    const x=(i+.5)*w,t=focus?accent:ink;
    text('0'+(i+1),x,h*.18,18,focus?accent:muted,'center',600);
    if(id)icon(widgets[id][1],x,h*.51,m?46:38,t);
    text(id?widgets[id][0]:'Add',x,h*.82,21,t,'center',600,w-7);
  }
  const cx=Math.max(150,Math.min(W-150,d.u*W)),cy=Math.max(h+53,d.v*H-42);
  panel(cx-138,cy-35,276,70,35,accent,ink);
  const msg=!parked(s)?'Park to edit':d.index<0?'Drag to Panorama':source>=0&&source!==d.index?'Release to swap':'Release to place';
  text(msg,cx,cy,24,'#061227','center',650);
}
