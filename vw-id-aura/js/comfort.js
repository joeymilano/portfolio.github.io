// A live front-seat view and zone controls share the same HVAC state.
const TAU = Math.PI * 2;
const vents = [
  ['face', 'Face', 'M-16 -7H2M-3 -12L2 -7L-3 -2M-16 5H1M-4 0L1 5L-4 10M15 -12C8 -14 6 -7 6 -2L4 3H8L9 9H15'],
  ['feet', 'Feet', 'M-14 -12L-3 -1M-10 -1H-3V-8M10 -13L9 2L0 7Q-5 11 0 13H13Q17 12 15 6L15 -13'],
  ['defrost', 'Defrost', 'M-12 12L-18 -7Q0 -17 18 -7L12 12ZM-8 7V-3M-11 0L-8 -3L-5 0M0 7V-6M-3 -3L0 -6L3 -3M8 7V-3M5 0L8 -3L11 0']
];
const geometry = new Map();
function path(c, commands, stroke, width, fill) {
  if (!geometry.has(commands)) geometry.set(commands, new Path2D(commands));
  const item = geometry.get(commands);
  if (fill) { c.fillStyle = fill; c.fill(item); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(item); }
}
function disc(c, x, y, radius, fill) {
  c.beginPath(); c.arc(x, y, radius, 0, TAU);
  c.fillStyle = fill; c.fill();
}
function outline(c, x, y, w, h, r, colour, thickness = 1.4) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  c.lineWidth = thickness; c.strokeStyle = colour; c.stroke();
}

function airflow({c,s,theme,monitor,area,rect,muted},x,y,w,h) {
  if(!monitor)return;
  const scale=Math.min(w/450,h/300),left=x+(w-450*scale)/2,top=y+(h-300*scale)/2;
  const day=theme.day,feet=s.vent==='feet',glass=s.vent==='defrost';
  c.save();c.translate(left,top);c.scale(scale,scale);
  c.drawImage(monitor,0,0,450,300);
  // Keep the air display aligned to the seat surfaces at both aspect ratios.
  // All streams share the driver's vent setting, but their temperatures differ.
  if(glass){
    c.beginPath();c.moveTo(56,232);c.lineTo(90,80);
    c.quadraticCurveTo(225,51,360,80);c.lineTo(394,232);
    c.quadraticCurveTo(225,212,56,232);c.closePath();
    c.fillStyle=day?'#e0ebeecc':'#122230dc';c.fill();
    c.strokeStyle=day?'#486375':'#c5ebfb88';c.lineWidth=1.9;c.stroke();
    path(c,'M70 225L197 192M236 216L363 185',day?'#51687b':'#aec1d5',3);
  }
  for(const [seat,dir] of [['driver',-1],['passenger',1]]){
    const cx=225+dir*99,heat=s[seat+'Heat'];
    const tone=!s.conditioning?muted:s[seat+'Temp']>22?(day?'#c44410':'#ff9167'):(day?'#00689b':'#6ddfff');
    if(!glass&&heat>0){
      const b=c.createRadialGradient(cx,160,4,cx,160,101);
      b.addColorStop(0,'#ff7747'+['00','22','33','52'][heat]);b.addColorStop(1,'#ff732500');
      rect(cx-106,54,212,212,b);
    }
    if(!s.fan)continue;
    const count=6+s.fan;
    const t=s.reducedMotion ? .44:(s.time*(.42+s.fan*.13))%1;
    const px=glass?225+dir*64:225+dir*193;
    const py=glass?209:feet?225:132;
    const ex=glass?225+dir*70:feet?cx-dir*23:cx-dir*19;
    const ey=glass?86:feet?259:76;
    const glow=c.createRadialGradient(px,py,0,px,py,83);
    glow.addColorStop(0,tone+(day?'4e':'80'));glow.addColorStop(1,tone+'00');
    rect(px-83,py-83,166,166,glow);
    if(!glass){
      rect(px-15,py-4,30,8,day?'#425365':'#192c3c',4);
      rect(px-12,py-1,24,2,tone,2);
    }
    for(let i=0;i<count;i++){
      const u=i/(count-1)-.5;
      const sx=px+u*(glass?70:-19*dir),sy=py-(glass?0:u*5);
      const fx=ex+u*(glass?105:-47*dir),fy=ey+(glass?0:u*46);
      const flow=new Path2D();flow.moveTo(sx,sy);
      const cx1=glass?sx+18:sx-55*dir,cy1=glass?sy-33:sy+(feet?53:67);
      const cx2=glass?fx-19:fx+dir*58,cy2=glass?fy+28:fy+(feet?24:-1);
      flow.bezierCurveTo(cx1,cy1,cx2,cy2,fx,fy);
      const g=c.createLinearGradient(sx,sy,fx,fy);
      g.addColorStop(0,tone+'e5');g.addColorStop(.57,tone+'c5');g.addColorStop(1,tone+'13');
      c.strokeStyle=g;c.lineWidth=1.05;c.stroke(flow);
      c.strokeStyle=tone+'1e';c.lineWidth=6;c.stroke(flow);
      if(i%3)continue;
      const a=(t+.811*i)%1,b=1-a;
      const q=(p0,p1,p2,p3)=>p0*b*b*b+3*p1*b*b*a+3*p2*b*a*a+p3*a*a*a;
      c.save();c.globalAlpha=Math.sin(a*Math.PI);
      disc(c,q(sx,cx1,cx2,fx),q(sy,cy1,cy2,fy),2.2,day?tone:'#f1fdff');c.restore();
    }
  }
  c.restore();
  if(!glass)for(const [seat,dir] of [['driver',-1],['passenger',1]]){
    area(seat+'-heat','Cycle '+seat+' seat heat',left+(225+dir*99-84)*scale,top+31*scale,168*scale,225*scale,undefined,'button',s[seat+'Heat']>0);
  }
}

export function drawComfort(p) {
  const {c,s,portrait,x,y,w,h,rect,text,icon,area,ink,bg,chip,muted,accent,gold} = p;
  c.save();
  c.lineCap='round'; c.lineJoin='round';
  const light=p.theme.day;
  const cool = light ? '#00729c' : '#78ddff';
  const hot = light ? '#b43c21' : '#ff8863';
  const gap = portrait ? 18 : 0;
  const zoneW = portrait ? (w-gap)/2 : Math.round(w*.300);
  const zoneH = portrait ? 314 : 320;
  const controlH = portrait ? 81 : 78;
  const rowGap = portrait ? 12 : 14;
  const baseY = y+h-(portrait ? 3 : 2)*controlH-(portrait ? 2 : 1)*rowGap;
  const phase = s.reducedMotion ? 0 : s.time;

  function zone(seat, left, title) {
    const mid = left + zoneW/2;
    const heat = s[seat+'Heat'];
    const temp = s[seat+'Temp'];
    const fraction = (temp-16)/12;
    const pulse = s.climatePulse;
    const active = pulse && (pulse.seat===seat || (s.sync && pulse.seat==='driver'));
    const age = active ? s.time-pulse.time : Infinity;
    const blink = s.reducedMotion || age<0 ? 0 : Math.max(0,1-age/.75)**2;
    const tint = blink ? (pulse.warm ? hot : cool) : temp>22 ? hot : cool;
    const wash = c.createLinearGradient(0,y,0,y+zoneH);
    wash.addColorStop(0,tint+'14'); wash.addColorStop(.53,tint+'09'); wash.addColorStop(1,bg+'40');
    rect(left,y,zoneW,zoneH,wash,25);
    outline(c,left,y,zoneW,zoneH,25,muted+'3e');
    if (blink) {
      c.save(); c.globalAlpha=blink;
      outline(c,left,y,zoneW,zoneH,25,tint,3);
      c.restore();
    }
    text(title,mid,y+34,portrait?29:27,ink,'center',600);
    const cy = y+106;
    const size = portrait ? 67 : 73;
    for (const sign of [-1,1]) {
      const plus=sign>0, ux=mid+sign*(zoneW/2-size/2-7);
      disc(c,ux,cy,size*.43,chip);
      const color=plus?hot:cool;
      rect(ux-12,cy-1.8,24,3.6,color,2);
      if(plus)rect(ux-1.8,cy-12,3.6,24,color,2);
      area(seat+(plus?'-up':'-down'),title+(plus?' warmer':' cooler'),ux-size/2,cy-size/2,size,size);
    }
    text(temp.toFixed(1)+'°',mid,cy+3,(portrait?64:79)+blink*3,blink>.35?tint:ink,'center',500,
      zoneW-size*2-13,'Technor');

    // One tick per 0.5 °C. The continuous target is shared by touch,
    // keyboard and the in-cabin raycaster.
    const edge = left+25, length = zoneW-50, ty = y+174;
    const ramp=c.createLinearGradient(edge,ty,edge+length,ty);
    ramp.addColorStop(0,cool); ramp.addColorStop(.5,muted); ramp.addColorStop(1,hot);
    rect(edge,ty-2.5,length,5,ramp,3);
    for(let j=0;j<=24;j++){
      const tx=edge+length*j/24;
      rect(tx-1,ty+8,2,j%4?5:10,muted+(j%4?'79':'c7'),1);
    }
    const thumb=edge+length*fraction;
    disc(c,thumb,ty,15,bg);
    disc(c,thumb,ty,11,ink);
    text('16°',edge,ty+35,portrait?24:22,muted,'left',600);
    text('28°',edge+length,ty+35,portrait?24:22,muted,'right',600);
    area('temperature:'+seat,title+' temperature',edge,ty-29,length,70,fraction,'range');

    const sy=y+zoneH-79;
    const heatColour = heat ? gold : muted;
    rect(left+9,sy,zoneW-18,70,heat?gold+'20':chip,19);
    icon(heat?'auto-seat-heat':'auto-seat',left+42,sy+36,36,heat?gold:ink);
    text('Seat heat',left+70,sy+36,portrait?25:24,heat?gold:ink,'left',600,zoneW-167);
    for(let i=0;i<3;i++){
      const ax=left+zoneW-80+i*20;
      rect(ax,sy+49,14,5,i<heat?heatColour:muted+'56',3);
      if(i<heat) {
        c.beginPath();
        for(let j=0;j<=14;j++){
          const k=j/14;
          c.lineTo(ax+7+Math.sin(k*6+phase*3.2+i*.38)*3.1,sy+40-k*23);
        }
        c.lineWidth=3; c.strokeStyle=gold; c.stroke();
      }
    }
    if(!heat)text('Off',left+zoneW-53,sy+30,23,muted,'center',600);
    area(seat+'-heat',title+' seat heat, '+(heat?'level '+heat:'off'),left+9,sy,zoneW-18,70,undefined,'button',heat>0);
  }
  zone('driver',x,'Driver');
  zone('passenger',x+w-zoneW,'Passenger');
  if(portrait)airflow(p,x,y+zoneH+6,w,baseY-y-zoneH-11);
  else airflow(p,x+zoneW+10,y,w-2*zoneW-20,zoneH);

  const start = portrait ? x : x+193, span = x+w-start;
  const row2=baseY+controlH+rowGap;
  if(!portrait){
    for(const [id,title,on,ty,picto] of [['conditioning','A/C',s.conditioning,baseY,'auto-ac'],['sync','Sync',s.sync,row2,'']]){
      rect(x,ty,175,controlH,on?accent+'25':bg+'af',16);
      if(picto)icon(picto,x+40,ty+controlH/2,36,on?accent:muted);
      text(title,x+69,ty+controlH/2,24,on?accent:ink,'left',600,72);
      disc(c,x+147,ty+controlH/2,5,on?accent:muted+'6a');
      area(id,title,x,ty,175,controlH,undefined,'button',on);
    }
  }
  function segment(id,label,l,t,width,selected){
    const pad=4;
    if(selected){
      const fill=c.createLinearGradient(l,t,l,t+controlH);
      fill.addColorStop(0,accent+'38'); fill.addColorStop(1,accent+'19');
      rect(l+pad,t+pad,width-pad*2,controlH-pad*2,fill,18);
      outline(c,l+pad,t+pad,width-pad*2,controlH-pad*2,18,accent+'a5',1.6);
      rect(l+width/2-16,t+controlH-10,32,3,accent,2);
    }
    area(id,label,l,t,width,controlH,undefined,'button',selected);
    return selected ? accent : ink;
  }
  rect(start,baseY,span,controlH,bg+'af',22);
  for(let i=0;i<3;i++){
    const [id,title,d]=vents[i];
    const width=span/3,l=start+i*width;
    const color=segment('vent:'+id,title,l,baseY,width,s.vent===id);
    const mid=l+width/2,cy=baseY+controlH/2;
    c.save(); c.translate(mid-(id==='defrost'?55:40),cy);
    path(c,d,color,2.55); c.restore();
    text(title,mid+23,cy,portrait?27:26,color,'center',600,width-60);
  }

  const fx=portrait?x+25:x+26,fy=row2+controlH/2;
  c.save(); c.translate(fx,fy); c.rotate(s.reducedMotion?0:phase*s.fan*.56);
  icon('auto-fan',0,0,39,s.fan?accent:muted); c.restore();
  const fanStart=portrait?x+59:start,fanWidth=(x+w-fanStart)/6;
  rect(fanStart,row2,fanWidth*6,controlH,bg+'af',22);
  for(let i=0;i<=5;i++){
    const l=fanStart+fanWidth*i;
    const color=segment('fan:'+i,i?'Fan '+i:'Fan off',l,row2,fanWidth,s.fan===i);
    const mid=l+fanWidth/2;
    if(i && !portrait) {
      for(let k=0;k<i;k++){
        const height=9+4*k;
        rect(mid-31+k*7,fy+11-height,4.4,height,i<=s.fan?accent:muted+'85',2);
      }
    }
    text(i||'Off',mid+(i&&!portrait?20:0),fy,portrait?30:27,color,'center',600);
  }
  if(portrait){
    const ty=row2+controlH+rowGap;
    for(const [id,l,title,on,mark] of [['conditioning',x,'A/C',s.conditioning,'auto-ac'],
      ['sync',x+w-zoneW,'Sync zones',s.sync,null]]){
      rect(l,ty,zoneW,controlH,chip,21);
      if(mark)icon(mark,l+43,ty+controlH/2,37,on?accent:muted);
      text(title,l+(mark?80:23),ty+controlH/2,28,ink,'left',600,zoneW-120);
      rect(l+zoneW-92,ty+controlH/2-20,72,40,on?accent:muted+'73',20);
      disc(c,l+zoneW-(on?40:72),ty+controlH/2,15,on?bg:ink);
      area(id,title,l,ty,zoneW,controlH,undefined,'button',on);
    }
  }
  c.restore();
}
