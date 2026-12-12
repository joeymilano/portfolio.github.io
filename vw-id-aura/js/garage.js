// Vehicle and energy are painted on the same touch surface in the cabin and
// in full-screen mode. Positions stay in display coordinates for ray picking.
import {doors, paints, parked, zones} from './controls.js';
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
  const step=portrait?77:86;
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
  rect(x+15,y+13,215,46,'#161512a8',23);
  icon('auto-rotate',x+42,y+36,32,'#ffffff');
  text('Drag to rotate',x+67,y+36,22,'#ffffff','left',600);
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

function batteryDial(p,cx,cy,r) {
  const {s,c,text,icon,ink,muted,accent,theme}=p;
  const glow=theme?.glow||accent;
  const start=.76*Math.PI, sweep=1.48*Math.PI;
  c.save(); c.translate(cx,cy);
  const gradient=c.createRadialGradient(0,0,r*.08,0,0,r);
  gradient.addColorStop(0,glow+'04'); gradient.addColorStop(.71,glow+'0c');
  gradient.addColorStop(1,glow+'24');
  dot(c,0,0,r,gradient);
  const tint=c.createLinearGradient(-r,0,r,0);
  tint.addColorStop(0,accent); tint.addColorStop(.68,glow); tint.addColorStop(1,accent);
  function ring(radius,fraction,color,width) {
    c.beginPath(); c.arc(0,0,radius,start,start+sweep*fraction);
    c.lineWidth=width; c.strokeStyle=color; c.lineCap='round'; c.stroke();
  }
  const f=Math.max(0,Math.min(1,s.soc/100));
  ring(r-7,1,muted+'32',13);
  if(f)ring(r-7,f,tint,13);
  c.save();
  for(let j=0;j<=50;j++){
    c.save(); c.rotate(start+j*sweep/50);
    c.fillStyle=j/50<=f?accent+'b7':muted+'51';
    c.fillRect(r-31,-1,j%5?6:11,2); c.restore();
  }
  c.rotate(start+sweep*s.chargeTarget/100);
  c.fillStyle=ink; c.fillRect(r-20,-2,24,4);
  c.restore();
  const live=s.charging&&s.chargePower>0;
  if(live&&!s.reducedMotion) {
    const t=(s.time*.47)%1;
    const a=start+sweep*f*t;
    dot(c,Math.cos(a)*(r-7),Math.sin(a)*(r-7),5,'#fff6e4');
  }
  icon(live?'auto-battery':s.charging?'auto-battery-full':'auto-energy',0,-r*.45,r*.28,accent);
  text(Math.round(s.soc)+'%',0,0,r*.48,ink,'center',550,1.47*r,'Technor');
  text(s.range+' km',0,r*.40,r*.218,ink,'center',600);
  c.restore();
}

// The stepped power profile is also used by the driving simulation. The
// tinted area ends at the selected limit while its outline shows all bands.
function chargeProfile(p,x,y,w,h) {
  const {c,s,accent,muted,ink,text,rect,icon,portrait}=p;
  const bands=demo.CHARGE_CURVE;
  const lineY=y+h-37, top=y+76, max=bands[0][1];
  const cx=n=>x+8+(w-16)*n/100;
  const cy=kw=>lineY-(lineY-top)*kw/max;
  icon('auto-charge',x+19,y+21,35,accent);
  text('DC charging curve',x+48,y+21,portrait?27:26,ink,'left',650);
  text('kW',x+w,y+21,24,muted,'right',600);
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

export function drawEnergy(p) {
  const {c,s,x,y,w,h,portrait,text,icon,rect,area,ink,muted,accent}=p;
  c.save();
  const col=portrait?w:Math.round(w*.461);
  const r=portrait?130:145;
  const cx=x+r+5, cy=y+(portrait?134:157);
  batteryDial(p,cx,cy,r);
  const live=s.charging&&s.chargePower>0;
  const state=s.charging?(live?'Charge rate':'Limit reached'):s.power<0?'Regenerating':parked(s)?'Parked':'Driving';
  const statusX=x+2*r+34, side=col-2*r-34;
  const top=y+(portrait?12:26);
  icon(live?'auto-charge':s.charging?'auto-battery-full':s.power<0?'auto-regen':'auto-power',statusX+17,top+21,34,accent);
  text(state,statusX+43,top+21,portrait?26:25,ink,'left',650,side-42);
  text((s.charging?s.chargePower:Math.abs(s.power))+' kW',statusX,top+82,portrait?43:46,accent,'left',600,side,'Technor');
  rect(statusX,top+121,side,1.5,muted+'42');
  const details=s.charging
    ? [['Time left',s.chargeMinutes+' min'],['Added',s.chargedKwh.toFixed(1)+' kWh']]
    : [['Battery',demo.PACK+' kWh'],['Trip',s.trip.toFixed(1)+' km']];
  details.forEach(([label,value],i)=>{
    const ty=top+158+i*(portrait?46:56);
    text(label,statusX,ty,portrait?23:22,muted,'left',550);
    text(value,x+col,ty,portrait?26:24,ink,'right',650,side*.62);
  });
  const dx=portrait?x:x+col+68;
  const width=x+w-dx, dy=portrait?y+277:y;
  const rowH=portrait?77:80, presetY=y+h-(portrait?2*rowH+14:rowH);
  const actionY=y+h-rowH;
  const railY=presetY-(portrait?66:83), limitY=railY-57;
  chargeProfile(p,dx,dy,width,limitY-dy-(portrait?33:52));
  const rangeAtLimit=Math.round(s.chargeTarget*5);
  if(!portrait){
    rect(dx-35,y,1.4,h,muted+'35');
    rect(x,y+321,col,1.5,muted+'40');
    icon('auto-road',x+21,y+367,34,muted);
    text('Range at limit',x+52,y+367,25,muted,'left',550);
    text(rangeAtLimit+' km',x+col,y+367,30,ink,'right',650);
  }
  text('Charge limit',dx,limitY,portrait?28:27,ink,'left',650);
  if(portrait)text(rangeAtLimit+' km',dx+width-113,limitY,24,muted,'right',600);
  text(s.chargeTarget+'%',dx+width,limitY,32,accent,'right',650);
  const railX=dx+14, length=width-28, fraction=(s.chargeTarget-50)/50;
  rect(railX,railY-4,length,8,muted+'3e',4);
  if(fraction)rect(railX,railY-4,length*fraction,8,accent,4);
  for(let i=0;i<=10;i++)dot(c,railX+length*i/10,railY,2,i<=fraction*10?p.slab:muted);
  const thumb=railX+length*fraction;
  dot(c,thumb,railY,20,accent+'29'); dot(c,thumb,railY,13,accent);
  dot(c,thumb,railY,5,p.slab);
  area('limit','Charge limit',railX,railY-33,length,66,fraction,'range');
  const cell=(width-36)/4;
  limits.forEach((n,i)=>{
    const px=dx+i*(cell+12), active=s.chargeTarget===n;
    wash(p,px,presetY,cell,rowH,active);
    text(n+'%',px+cell/2,presetY+rowH/2,portrait?28:26,active?accent:ink,'center',650);
    area('limitPreset:'+n,'Set limit to '+n+'%',px,presetY,cell,rowH,undefined,'button',active);
  });
  action(p,s.charging?'scenario:PARKED':'scenario:CHARGING',
    s.charging?'Disconnect':'Simulate charge from '+demo.SCENARIOS.CHARGING.soc+'%',
    s.charging?'unplug':'plug',x,actionY,col,rowH,true);
  c.restore();
}
