// Vehicle and energy are painted on the same touch surface in the cabin and
// in full-screen mode. Positions stay in display coordinates for ray picking.
import {doors, paints, parked, zones} from './controls.js';
import {consumption,historySeconds,timeLabel,wattHours} from './drivetrain.js';
import * as demo from './demo-state.js';

const tau = Math.PI * 2;
const lampNames = ['Blue hour','Daylight','Rain'];
const lampIcons = ['dusk','day','rain'];
const doorNames = ['Front left','Front right','Rear left','Rear right'];
const paintOptions = Object.entries(paints);
const limits = [60,80,90,100];

function dot(c,x,y,r,color) {
  c.beginPath(); c.arc(x,y,r,0,tau);
  c.fillStyle=color; c.fill();
}
function stroke(c,x,y,w,h,r,color,size=1.5) {
  c.beginPath(); c.roundRect(x,y,w,h,r);
  c.lineWidth=size; c.strokeStyle=color; c.stroke();
}
function wash(p,x,y,w,h,active) {
  const {c,rect,chip,accent,muted,theme} = p;
  const gradient=c.createLinearGradient(0,y,0,y+h);
  gradient.addColorStop(0,active?(theme?.glow||accent)+'30':chip+'db');
  gradient.addColorStop(1,active?accent+'20':chip+'8a');
  rect(x,y,w,h,gradient,20);
  stroke(c,x+.9,y+.9,w-1.8,h-1.8,20,active?accent+'ae':muted+'25',active?1.9:1.2);
}
function action(p,id,label,mark,x,y,w,h,primary=false) {
  const {rect,icon,text,area,ink,bg,accent,portrait} = p;
  if(primary)rect(x,y,w,h,accent,20);
  else wash(p,x,y,w,h,false);
  const fg=primary?bg:ink;
  icon('auto-'+mark,x+40,y+h/2,37,fg);
  text(label,x+w/2+22,y+h/2,portrait?28:26,fg,'center',650,w-85);
  area(id,label,x,y,w,h);
}

function paintPalette(p,x,y,w) {
  const {c,s,text,area,accent,muted,ink,portrait}=p;
  const step=Math.min(portrait?73:81,(w-174)/paintOptions.length);
  const first=x+w-step*(paintOptions.length-.5);
  text('Finish',x,y-18,portrait?23:21,muted,'left',550);
  text(paints[s.paint],x,y+15,portrait?28:30,ink,'left',650,first-x-49);
  for(const [i,[key,label]] of paintOptions.entries()){
    const px=first+i*step, active=s.paint===key;
    dot(c,px,y,25,key);
    // A small clearcoat glint across each selectable paint sample.
    const sheen=c.createLinearGradient(px-12,y-23,px+12,y+23);
    sheen.addColorStop(0,'#ffffff0a'); sheen.addColorStop(.28,'#ffffff61');
    sheen.addColorStop(.49,'#ffffff08'); sheen.addColorStop(.92,'#00000037');
    dot(c,px,y,25,sheen);
    c.beginPath(); c.arc(px,y,active?31:25,0,tau);
    c.strokeStyle=active?accent:muted+'50'; c.lineWidth=active?3.5:1.3; c.stroke();
    area('paint:'+key,label,px-step/2,y-39,step,78,undefined,'button',active);
  }
}

function environment(p,x,y,w,h) {
  const {s,text,area,ink,muted,accent,icon,portrait}=p;
  const cell=(w-20)/3;
  for(const [i,label] of lampNames.entries()){
    const active=s.environment===i, left=x+i*(cell+10);
    wash(p,left,y,cell,h,active);
    const fg=active?accent:ink;
    icon('auto-'+lampIcons[i],left+34,y+h/2,34,active?fg:muted);
    text(label,left+cell/2+20,y+h/2,portrait?25:26,fg,'center',600,cell-69);
    area('environment:'+i,label,left,y,cell,h,undefined,'button',active);
  }
}

export function drawGarage(p) {
  const {c,s,portrait,x,y,w,h,monitor,text,rect,icon,area,muted,ink,bg,accent}=p;
  c.save();
  const photoW=portrait?w:Math.round(w*.574);
  const photoH=photoW*480/1120;
  const actionH=portrait?83:80, foot=y+h-actionH;
  c.save(); c.beginPath(); c.roundRect(x,y,photoW,photoH,24); c.clip();
  if(monitor) c.drawImage(monitor,x,y,photoW,photoH);
  else {
    rect(x,y,photoW,photoH,bg);
    text('Preparing 3D view',x+photoW/2,y+photoH/2,24,muted,'center');
  }
  rect(x+15,y+13,portrait?168:215,46,'#161512a8',23);
  icon('auto-rotate',x+42,y+36,32,'#ffffff');
  text(portrait?'Rotate':'Drag to rotate',x+67,y+36,22,'#ffffff','left',600);
  c.restore();
  area('rotate','Rotate vehicle',x,y,photoW,photoH,undefined,'orbit');
  paintPalette(p,x,portrait?y+photoH+47:(y+photoH+foot-8)/2,photoW);
  environment(p,x,foot,photoW,actionH);

  const dx=portrait?x:x+photoW+34, dy=portrait?y+photoH+94:y;
  const panelW=x+w-dx, gap=portrait?12:14;
  const cell=(panelW-gap)/2;
  const open=doors.filter(id=>s.doors[id]).length;
  const ready=parked(s);
  const top=dy+(portrait?70:80);
  const tileH=(foot-top-3*gap)/3;
  text('Doors',dx,dy+30,portrait?31:32,ink,'left',650);
  text(open?open+' open':'All closed',dx+112,dy+32,portrait?23:22,open?accent:muted,'left',600,panelW-296);
  const closeX=dx+panelW-167;
  rect(closeX,dy,167,61,open?accent+'1f':muted+'0f',30);
  text('Close all',closeX+83.5,dy+31,25,open?accent:muted,'center',650);
  area('closeAll','Close all doors',closeX,dy,167,61);
  for(const [i,id] of doors.entries()){
    const right=i%2, px=dx+right*(cell+gap), py=top+Math.floor(i/2)*(tileH+gap);
    const active=s.doors[id], label=doorNames[i];
    const status=active?'Open':ready?'Closed':'Park to open';
    wash(p,px,py,cell,tileH,active);
    icon(right?'auto-door-right':'auto-door',px+39,py+tileH/2,39,active?accent:muted);
    text(label,px+72,py+tileH/2-15,portrait?26:25,ink,'left',650,cell-83);
    text(status,px+72,py+tileH/2+17,portrait?23:21,active?accent:muted,'left',550,cell-83);
    area('door-'+id,label+' door',px,py,cell,tileH,undefined,'button',active);
  }
  const lampY=top+2*(tileH+gap), mid=lampY+tileH/2;
  // Exterior and interior light switches are independent. Each segment
  // under Ambient uses the current colour and level of one physical guide.
  for(const [i,id,title,on,mark] of [
    [0,'lights','Headlights',s.lights,'headlights'],
    [1,'lighting','Ambient',s.lighting,s.lighting?'ambient':'ambient-off']
  ]){
    const px=dx+i*(cell+gap), track=px+cell-68;
    wash(p,px,lampY,cell,tileH,false);
    icon('auto-'+mark,px+29,mid,portrait?37:33,on?accent:muted);
    text(title,px+53,mid-(i?7:0),portrait?26:23,ink,'left',600,cell-130);
    rect(track,mid-17,56,34,on?accent:muted+'78',17);
    dot(c,track+(on?39:17),mid,12,on?bg:ink);
    if(i){
      const length=(cell-134)/zones.length;
      for(const [j,zone] of zones.entries()){
        const lamp=s.lamps[zone], tx=px+53+j*length;
        rect(tx,mid+14,length-3,6,muted+'47',3);
        if(on && lamp.level>0) {
          c.save(); c.globalAlpha=lamp.level;
          rect(tx,mid+14,length-3,6,lamp.colour,3); c.restore();
        }
      }
    }
    area(id,i?'Ambient lighting':title,px,lampY,cell,tileH,undefined,'button',on);
  }
  if(!portrait)action(p,'view:showroom','Inspect in 3D','view',dx,foot,panelW,actionH,true);
  else {
    // Keep orbit on the photo, leaving the top right corner for full view.
    const wide=166;
    rect(x+photoW-wide-13,y+11,wide,54,'#161512ca',27);
    icon('auto-view',x+photoW-wide+14,y+38,29,'#ffffff');
    text('Full view',x+photoW-wide+39,y+38,24,'#ffffff','left',600);
    area('view:showroom','Inspect in 3D',x+photoW-wide-13,y+5,wide,66);
  }
  c.restore();
}

// The stepped power profile is also used by the driving simulation. The
// tinted area ends at the selected limit while its outline shows all bands.
function chargeProfile(p,x,y,w,h) {
  const {c,s,accent,muted,ink,text,rect,portrait}=p;
  const bands=demo.CHARGE_CURVE;
  const lineY=y+h-(portrait?25:32), top=y+(portrait?31:46), max=bands[0][1];
  const cx=n=>x+8+(w-16)*n/100;
  const cy=kw=>lineY-(lineY-top)*kw/max;
  text('DC · kW',x,y+8,18,muted,'left',600);
  c.save();
  for(const [end,kw] of bands){
    rect(cx(0),cy(kw),w-16,1.4,muted+'32');
    text(end+'%',cx(end),lineY+23,portrait?22:20,muted,end===100?'right':'center',550);
  }
  text('0%',cx(0),lineY+23,portrait?22:20,muted,'left',550);
  rect(cx(0),lineY,w-16,1.4,muted+'55');
  const profile=new Path2D();
  let prev=0;
  for(const [end,kw] of bands){
    if(prev)profile.lineTo(cx(prev),cy(kw));
    else profile.moveTo(cx(0),cy(kw));
    profile.lineTo(cx(end),cy(kw));
    text(kw,(cx(prev)+cx(end))/2,cy(kw)-18,portrait?24:23,ink,'center',650);
    prev=end;
  }
  const area=new Path2D(profile);
  area.lineTo(cx(100),lineY); area.lineTo(cx(0),lineY); area.closePath();
  const fade=c.createLinearGradient(0,top,0,lineY);
  fade.addColorStop(0,accent+'47'); fade.addColorStop(1,accent+'06');
  c.lineJoin='round'; c.lineWidth=4; c.strokeStyle=muted+'88'; c.stroke(profile);
  const target=cx(s.chargeTarget);
  c.save(); c.beginPath(); c.rect(x,top-5,target-x,lineY-top+8); c.clip();
  c.fillStyle=fade; c.fill(area); c.strokeStyle=accent; c.stroke(profile); c.restore();
  const step=bands.find(([end])=>end>=s.chargeTarget);
  const high=cy(step[1]);
  rect(target-1,high,2,lineY-high,ink+'92');
  dot(c,target,high,6,ink);
  if(s.charging&&s.chargePower>0){
    const px=cx(s.soc), py=cy(s.chargePower);
    const beat=s.reducedMotion?0:Math.sin(s.time*4);
    dot(c,px,py,14+beat*3,accent+'36');
    dot(c,px,py,7,accent); dot(c,px,py,3,p.slab);
  }
  c.restore();
}

// Use the most recent minute of measured power. Empty history is kept empty,
// and the actual observation interval is shown until a minute has elapsed.
function trip(p,x,y,w,h){
  const {c,s,rect,text,ink,muted,theme}=p,m=s.electric;
  const recovered=theme.day?'#067354':'#6aebba',used=theme.day?'#115ea6':'#8acbff';
  const seconds=Math.min(historySeconds,Math.floor(m.seconds));
  const values=m.samples,depth=historySeconds*2;
  const max=Math.max(10,Math.ceil(Math.max(...values.map(Math.abs))/10)*10);
  text('Power  ·  kW',x,y+15,23,muted,'left',600);
  text(m.seconds?timeLabel(m.seconds):'Simulated trip',x+w,y+15,23,ink,'right',600);
  const gx=x+52,gy=y+48,gw=w-55,gh=h-229,zero=gy+gh*.5;
  for(const [k,label] of [[0,'+'+max],[.5,'0'],[1,'−'+max]]){
    text(label,x+40,gy+gh*k,18,muted,'right',500,49);
    rect(gx,gy+gh*k,gw,k===.5?1.8:1,muted+(k===.5?'86':'3d'));
  }
  for(let i=0;i<=6;i++)rect(gx+gw*i/6,gy,1,gh,muted+'13');
  if(!values.length){
    rect(gx+24,zero-23,gw-48,48,p.slab,8);
    text('Start a drive to record power',gx+gw/2,zero,22,muted,'center',550,gw-55);
  }else{
    const path=new Path2D();
    for(let i=0;i<values.length;i++){
      const dx=gx+gw*(depth-values.length+i)/(depth-1);
      const dy=zero-gh*values[i]/(max*2);
      path.lineTo(dx,dy);
      if(i===values.length-1)dot(c,dx,dy,5,values[i]<0?recovered:used);
    }
    const band=c.createLinearGradient(0,gy,0,gy+gh);
    band.addColorStop(0,used);band.addColorStop(.499,used);
    band.addColorStop(.501,recovered);band.addColorStop(1,recovered);
    c.save();c.lineJoin='round';c.strokeStyle=band;c.lineWidth=3.5;c.stroke(path);
    path.lineTo(gx+gw,zero);path.lineTo(gx+gw*(depth-values.length)/(depth-1),zero);
    c.globalAlpha=.20;c.fillStyle=band;c.fill(path);c.restore();
  }
  text('−60 s',gx,gy+gh+23,18,muted);
  text(seconds?(parked(s)?'End':'Now'):'0 s',gx+gw,gy+gh+23,18,muted,'right');
  const avg=consumption(m);
  const rows=[
    ['Distance',m.km>=1?m.km.toFixed(2)+' km':Math.round(m.km*1000)+' m',ink],
    ['Drawn',wattHours(m.used),used],
    ['Recovered',wattHours(m.recovered),recovered],
    ['Net per 100 km',avg===null?'—':avg.toFixed(1)+' kWh',ink]
  ];
  rows.forEach(([label,value,col],i)=>{
    const xx=x+(i%2)*(w+24)/2,yy=y+h-117+(i>1?72:0);
    text(label,xx,yy,21,muted,'left',550);
    text(value,xx,yy+36,30,col,'left',600,(w-26)/2);
  });
}

function cutaway(p,x,y,w,h){
  const {c,s,portrait:m,monitor,rect,text,icon,area}=p;
  const light='#eff7ff',grey='#b7c9da',live=s.charging&&s.chargePower>0;
  const tone=live||s.power<0?'#70e4be':'#9fd8fe';
  const status=s.charging?(live?'DC charging':'Limit reached'):parked(s)?'Parked':s.power<0?'Regenerating':s.speed<.1?'Stopped':'Driving';
  const label=s.powerDetail?'Show body':'View pack';
  const power=s.charging?s.chargePower:s.power;
  c.save();
  c.beginPath();c.roundRect(x,y,w,h,17);c.clip();
  rect(x,y,w,h,'#07101c');
  const viewWidth=m?Math.min(535,w):w;
  const vy=y+(h-viewWidth/2)/2+4;
  if(monitor)c.drawImage(monitor,x+(w-viewWidth)/2,vy,viewWidth,viewWidth/2);
  const sheen=c.createLinearGradient(0,y,0,y+h);
  sheen.addColorStop(0,'#8fb4ce1c');sheen.addColorStop(.39,'#7795ae03');sheen.addColorStop(.74,'#7795ae00');sheen.addColorStop(1,'#162e4255');
  rect(x,y,w,h,sheen);
  const headline=y+(m?32:42);
  text(Math.round(s.soc)+'%',x+22,headline,m?43:52,light,'left',600,164);
  text(s.range+' km',x+(m?138:156),headline+4,25,grey,'left',550);
  icon('auto-'+(s.powerDetail?'car-front':'battery'),x+w-155,headline,29,tone);
  text(label,x+w-22,headline,22,tone,'right',600,111);
  const barWidth=w-48,by=y+(m?63:83);
  rect(x+24,by,barWidth,5,'#ffffff28',3);
  rect(x+24,by,barWidth*s.soc/100,5,tone,3);
  rect(x+22+barWidth*s.chargeTarget/100,by-5,4,15,light,2);
  const fy=y+h-(m?32:39);
  icon('auto-'+(s.charging?'charge':s.power<0?'regen':'power'),x+36,fy,32,tone);
  text(status,x+63,fy,24,grey,'left',600,184);
  text((power>0&&!s.charging?'+':'')+power+' kW',x+w-22,fy,33,tone,'right',600,177);
  c.restore();
  stroke(c,x+.8,y+.8,w-1.6,h-1.6,17,'#c2e3ff24',1.6);
  area('powerDetail',label+' or drag to rotate',x,y,w,h,undefined,'orbit',s.powerDetail);
}

export function drawEnergy(p){
  const {s,x,y,w,h,portrait:m,rect,text,ink,bg,muted,accent,area,chip}=p;
  const activeTrip=s.energyView==='trip';
  const col=m?w:Math.round(w*.5),hh=m?333:h-84;
  cutaway(p,x,y,col,hh);
  const dx=m?x:x+col+39,dy=m?y+hh+14:y,dw=w-(dx-x);
  const tabH=m?58:62,top=dy+tabH+20;
  const foot=y+h-(m?66:0);
  rect(dx,dy,dw,tabH,chip+'bf',12);
  for(const [i,id] of ['charge','trip'].entries()){
    const rx=dx+i*dw/2,on=s.energyView===id;
    if(on)rect(rx+4,dy+4,dw/2-8,tabH-8,accent+'29',9);
    const label=i?'Trip':'Charging';
    text(label,rx+dw/4,dy+tabH/2,24,on?accent:muted,'center',600);
    area('energyView:'+id,label,rx,dy,dw/2,tabH,undefined,'button',on);
  }
  if(activeTrip)trip(p,dx,top,dw,foot-top-(m?14:1));
  else{
    const row=m?59:70,py=foot-row-(m?12:0);
    const ry=py-(m?42:57),ly=ry-(m?42:59);
    chargeProfile(p,dx,top+(m?0:4),dw,ly-top-(m?69:96));
    const desc=s.charging?wattHours(s.chargedKwh)+' added · '+s.chargeMinutes+' min':'Concept  ·  '+demo.PACK+' kWh  ·  '+Math.round(s.chargeTarget*5)+' km at limit';
    text(desc,dx,m?ly-43:ly-49,m?23:22,muted,'left',550,dw);
    text('Charge limit',dx,ly,26,ink,'left',600);
    text(s.chargeTarget+'%',dx+dw,ly,31,accent,'right',600);
    const fraction=(s.chargeTarget-50)/50;
    const bx=dx+11,len=dw-22;
    rect(bx,ry-3,len,6,muted+'42',3);
    if(fraction>0)rect(bx,ry-3,len*fraction,6,accent,3);
    for(let i=0;i<=10;i++)dot(p.c,bx+i*len/10,ry,1.8,i<=fraction*10?bg:muted);
    dot(p.c,bx+len*fraction,ry,18,accent+'30');
    dot(p.c,bx+len*fraction,ry,12,accent);dot(p.c,bx+len*fraction,ry,4,bg);
    area('limit','Charge limit',bx,ry-32,len,64,fraction,'range');
    const cell=(dw-30)/4;
    limits.forEach((n,i)=>{
      const px=dx+i*(cell+10),on=s.chargeTarget===n;
      wash(p,px,py,cell,row,on);
      text(n+'%',px+cell/2,py+row/2,25,on?accent:ink,'center',600);
      area('limitPreset:'+n,'Set limit to '+n+'%',px,py,cell,row,undefined,'button',on);
    });
  }
  const stop=s.charging||!parked(s),play=!stop&&activeTrip;
  const id=stop?'PARKED':play?'ARRIVING':'CHARGING';
  const title=s.charging?'Disconnect':stop?'Park':play?'Start drive':'Simulate charge from '+demo.SCENARIOS.CHARGING.soc+'%';
  action(p,'scenario:'+id,title,s.charging?'unplug':stop?'park':play?'road':'plug',x,y+h-(m?62:68),col,m?62:68,true);
}
