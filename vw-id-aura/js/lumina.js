// All input areas are in the physical display's coordinates. The enlarged
// touchscreen and the in-car screen therefore use identical light controls.
import {finishes,automaticFinish} from './skin.js';
import {zones,colours,presets,lampHue,lampColour,parked} from './controls.js';

const labels=['All','Dash','Doors','Console','Footwell'];
const pct=n=>Math.round(n*100)+'%';

function dot(c,x,y,r,fill,stroke,width=2){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
}
function preview(p,x,y,w,h){
  const {c,monitor,icon,area,rect,text,muted,bg}=p;
  c.save();c.beginPath();c.roundRect(x,y,w,h,25);c.clip();
  if(monitor){
    const k=Math.max(w/monitor.width,h/monitor.height);
    const a=monitor.width*k,b=monitor.height*k;
    c.imageSmoothingQuality='high';
    c.drawImage(monitor,x+(w-a)/2,y+(h-b)/2,a,b);
  }else{
    rect(x,y,w,h,bg);
    text('Preparing cabin',x+w/2,y+h/2,25,muted,'center');
  }
  // A single camera shortcut leaves the guides unobstructed.
  const r=x+w-40,t=y+40;
  dot(c,r,t,27,'#141119b5','#ffffff55',1.5);
  icon('auto-view',r,t,32,'#fff');
  area('view:cluster','See in cabin',x,y,w,h);
  c.restore();
}
function selector(p,x,y,w,h){
  const {c,s,rect,text,area,ink,muted,accent,portrait}=p;
  const col=w/5;
  for(const [i,id] of ['all',...zones].entries()){
    const mid=x+col*(i+.5),current=id===s.zone;
    const t=y+h*.48;
    const parts=i?[id]:zones;
    const len=col*.61;
    // Show the stored hue and the individual dimmer values at a glance,
    // including a mixed scene in which the four light guides differ.
    for(const [j,key] of parts.entries()){
      const a=s.lamps[key],b=len/parts.length;
      const u=mid-len/2+j*b;
      rect(u,t-30,b-1,9,muted+'45',4);
      if(s.lighting&&a.level>0){
        c.save();c.globalAlpha=.27+.73*a.level;
        c.shadowColor=a.colour;c.shadowBlur=7;
        rect(u,t-30,b-1,9,a.colour,4);c.restore();
        c.beginPath();c.roundRect(u,t-30,b-1,9,4);
        c.lineWidth=1;c.strokeStyle=muted+'45';c.stroke();
      }
    }
    text(labels[i],mid,t+8,portrait?25:26,current?accent:ink,'center',current?750:520,col-6);
    if(current)rect(mid-18,t+32,36,4,accent,2);
    area('zone:'+id,labels[i]+' lighting',x+col*i,y,col,h,undefined,'button',current);
  }
}

function coloursRow(p,x,y,w,selected){
  const {c,ink,muted,area,portrait}=p;
  const hit=portrait?80:72;
  const slot=w/colours.length,r=Math.min(26,slot*.315);
  colours.forEach((colour,i)=>{
    const cx=x+slot*(i+.5);
    const sheen=c.createLinearGradient(cx-r,y-r,cx+r,y+r);
    sheen.addColorStop(0,'#ffffffae');sheen.addColorStop(.49,'#ffffff12');sheen.addColorStop(1,'#160a241f');
    dot(c,cx,y,r,colour,muted+'40',1.4);dot(c,cx,y,r,sheen);
    if(colour===selected){
      c.beginPath();c.arc(cx,y,r+6,0,Math.PI*2);
      c.strokeStyle=ink;c.lineWidth=3;c.stroke();
    }
    area('colour:'+i,presets[i],x+slot*i,y-hit/2,slot,hit,undefined,'button',colour===selected);
  });
}
function dial(p,x,y,w,col,range,hue,mixed){
  const {c,text,rect,area,muted,ink,slab,portrait}=p;
  const label=hue?'Hue':'Brightness';
  const value=hue?Math.round(359*range)+'°':pct(range);
  const a=x+15,b=w-30;
  text(label,x,y,portrait?25:24,muted,'left',550);
  const parts=mixed?zones.map(z=>p.s.lamps[z]):[];
  const values=parts.map(a=>a.level);
  const labelValue=!mixed?value:hue?new Set(parts.map(a=>a.colour)).size+' colours':
    Math.round(Math.min(...values)*100)+'–'+pct(Math.max(...values));
  text(labelValue,x+w,y,portrait?25:24,ink,'right',650);
  const bar=y+33;
  const paint=c.createLinearGradient(a,0,a+b,0);
  if(hue){
    for(let i=0;i<=36;i++)paint.addColorStop(i/36,lampColour(i/36));
  }else{
    paint.addColorStop(0,'#271f2c');paint.addColorStop(1,col);
  }
  rect(a,bar-9,b,18,paint,10);
  c.beginPath();c.roundRect(a,bar-9,b,18,10);c.lineWidth=1.2;c.strokeStyle=muted+'3b';c.stroke();
  if(mixed){
    // A global adjustment will unify the four guides. Until then, show
    // all actual settings rather than making one zone stand in for them.
    const marks=new Set();
    for(const part of parts){
      const pos=hue?lampHue(part.colour):part.level;
      if(marks.has(pos))continue;
      marks.add(pos);
      // Ticks are readouts. A round thumb is reserved for a single value.
      rect(a+b*pos-5,bar-14,10,28,ink,5);
      rect(a+b*pos-2.5,bar-11,5,22,hue?part.colour:slab,3);
    }
  }else{
    const knob=a+b*range;
    dot(c,knob,bar,16,slab,ink,3);
    dot(c,knob,bar,11,hue?col:ink);
  }
  const hit=portrait?84:68;
  area(hue?'hue':'level',hue?'Colour hue':'Light intensity',a,bar-hit/2,b,hit,range,'range');
}
function actions(p,x,y,w,h){
  const {s,c,icon,area,text,ink,muted,accent,rect,portrait}=p;
  const sync=parked(s);
  const list=[
    ['save','Save scene','heart-outline',true],
    ['recall','My scene','heart',!!s.personal],
    p.audio.record.soundcloud?['albumLight','Art light','ambient',true]:
      ['reactive',sync?'Music sync':'Park to sync','music',sync]
  ];
  const col=w/list.length;
  rect(x,y,w,1,muted+'34');
  list.forEach(([id,label,mark,enabled],i)=>{
    const active=id==='albumLight'?s.albumLight:id==='reactive'&&s.reactive&&sync;
    const mid=x+col*(i+.5),color=active?accent:enabled?ink:muted;
    c.save();
    if(!enabled)c.globalAlpha=.58;
    const level=y+h*.5;
    if(active)rect(mid-col/2+4,y+6,col-8,h-8,accent+'1a',18);
    icon('auto-'+mark,mid,level-13,portrait?31:30,color);
    text(label,mid,level+19,portrait?23:21,color,'center',active?750:590,col-6);
    c.restore();
    if(id!=='recall'||enabled)area(id,id==='reactive'?'Music sync':label,x+col*i,y,col,h,undefined,'button',active);
  });
}

export function drawLighting(p){
  const {s,c,x,y,w,h,portrait,theme,accent,area,text,rect,ink,muted,slab}=p;
  const all=s.zone==='all',current=s.lamps[all?'dash':s.zone];
  const same=key=>!all||zones.every(z=>s.lamps[z][key]===current[key]);
  const uniform=same('colour'),on=s.lighting;
  const {colour,level}=current;
  const title=uniform?(presets[colours.indexOf(colour)]||'Custom'):
    s.albumLight?'Album colours':s.linkMode?finishes[automaticFinish(s)].name+' mix':'Cabin mix';
  const width=portrait?w:Math.round(w*.55);
  const photoH=portrait?Math.round(width*.45):h-116;
  c.save();
  preview(p,x,y,width,photoH);
  selector(p,x,y+photoH,width,portrait?97:116);

  const bx=portrait?x:x+width+38,by=portrait?y+photoH+97:y;
  const bw=x+w-bx;
  const switchX=x+w-80,cy=by+(portrait?38:35);
  text('Cabin lights',bx,cy-14,portrait?34:35,ink,'left',650,bw-165);
  text(title,bx,cy+21,portrait?23:22,muted,'left',550,bw-165);
  text(on?'On':'Off',switchX-14,cy,24,on?accent:muted,'right',620);
  rect(switchX,cy-22,80,44,on?accent:muted+'62',22);
  dot(c,switchX+(on?58:22),cy,16.5,on?theme.bg:slab);
  area('lighting','Ambient lighting',x+w-146,by,146,portrait?76:70,undefined,'button',on);

  const bottom=y+h-(portrait?85:88);
  const gap=(bottom-by-80)/3;
  coloursRow(p,bx,by+(portrait?116:71+gap*.39),bw,uniform?colour:null);
  dial(p,bx,by+74+gap,bw,colour,lampHue(colour),true,!uniform);
  dial(p,bx,by+74+gap*2,bw,colour,level,false,!same('level'));
  actions(p,bx,bottom,bw,y+h-bottom);
  c.restore();
}
