// A section diagram communicates the HVAC state. Its graphics are drawn in the
// same screen coordinates as the other apps and are projected by the console.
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

function airflow({c, s, ink, muted, accent, chip, bg}, x, y, w, h) {
  c.save();
  const scale = Math.min(w / 432, h / 274);
  c.translate(x + w / 2 - 216 * scale, y + h / 2 - 137 * scale);
  c.scale(scale, scale);
  const {vent, fan, conditioning} = s;
  const t = s.reducedMotion ? 0 : s.time;
  // Air distribution is independent of the refrigeration switch.
  const air = conditioning ? accent : muted;
  const glass = vent === 'defrost' && fan ? air : muted;
  const glow = c.createRadialGradient(204,140,0,204,140,195);
  glow.addColorStop(0, air + (fan ? '23' : '07'));
  glow.addColorStop(1, air + '00');
  c.fillStyle = glow; c.fillRect(0,0,432,274);
  // The windshield, fascia, seat and occupant are drawn in side elevation.
  path(c, 'M26 139Q40 122 61 108L148 42Q182 17 224 17H365', muted+'44', 2);
  path(c, 'M53 118L147 48Q165 35 182 30', glass+'a0', 4);
  path(c, 'M19 151L46 129Q55 122 69 122H99Q113 122 117 135L126 167Q128 175 121 180L110 188V230Q110 250 135 253',
    muted+'71', 2, chip+'7a');
  path(c, 'M40 138H94L100 157H39M51 147H88', muted+'6e', 2);
  for (const [target,d] of [['face','M108 133L115 157'],['feet','M94 187H108'],['defrost','M65 119H81']]) {
    const open = fan && vent===target;
    if(open)path(c,d,air+'40',10);
    path(c,d,open?air:muted+'8c',open?4:2);
  }
  path(c, 'M123 253H386', muted+'4b', 2);
  path(c, 'M286 214L280 250H347L362 205', muted+'6b', 2, chip+'ad');
  path(c, 'M233 194Q233 183 246 182L300 186Q319 188 323 171L343 95Q346 83 361 86L370 88Q380 90 377 104L355 198Q352 214 335 215L249 211Q233 210 233 194Z',
    muted+'9e', 2.2, chip);
  path(c, 'M348 82L354 58Q355 52 363 52L379 55Q388 57 385 66L379 87Z', muted+'9e', 2, chip);
  path(c, 'M257 202L326 205Q339 205 343 190L366 101', muted+'7b', 1.8);
  path(c, 'M258 206H297M353 103L346 125M323 233H288M323 239H288', muted+'6c', 1.6);
  disc(c,332,196,6,muted+'a5'); disc(c,332,196,3,bg);
  // A neutral, single-person symbol avoids misrepresenting either seat's heat level.
  disc(c,304,61,22,ink+'e3');
  path(c,'M288 96Q293 85 308 87Q327 89 322 110L307 164Q302 181 286 178L226 169L197 226L205 234Q209 240 201 242H166Q159 241 165 231L177 217L204 153Q209 139 223 141L268 146Z',
    ink+'ee', 1.6, ink+'ac');
  path(c, 'M296 107L272 134L242 130', bg+'7a', 15);
  path(c, 'M296 104L270 130L242 126', ink, 10);
  if (!fan) { c.restore(); return; }

  // Every streamline starts at a real outlet in the diagram. Its width,
  // travel speed and density are a function of the selected fan step.
  const [endX,endY] = vent==='feet' ? [160,226] : vent==='defrost' ? [144,62] : [255,71];
  const spreadLight = c.createRadialGradient(endX,endY,0,endX,endY,74);
  spreadLight.addColorStop(0,air+(conditioning?'40':'24'));
  spreadLight.addColorStop(1,air+'00');
  c.fillStyle=spreadLight;
  c.fillRect(endX-74,endY-74,148,148);
  const count = fan * 2 + 3;
  const spread = .55 + .09 * fan;
  for (let i=0; i<count; i++) {
    const n = (i / (count-1) * 2 - 1) * spread;
    const phase = t * (.31 + fan * .086) + i * .347;
    const wave = Math.sin(phase * 4.6) * 3;
    const [x0,y0,x1,y1,x2,y2,x3,y3] = vent === 'feet'
      ? [103+n*6,191,122+n*5,202+wave,137,224+n*31,167-n*16,227+n*19]
      : vent === 'defrost'
      ? [73+n*9,118,86+n*11,95+n*4,131+wave,67+n*13,182+n*16,47+n*17]
      : [117+n*3,145+n*9,160,147+n*18+wave,183,54+n*39,271,66+n*38];
    const band = c.createLinearGradient(x0,y0,x3,y3);
    band.addColorStop(0, air+'30');
    band.addColorStop(.43, air+(i%2 ? '82' : 'ba'));
    band.addColorStop(1, air+'04');
    c.beginPath(); c.moveTo(x0,y0); c.bezierCurveTo(x1,y1,x2,y2,x3,y3);
    c.lineWidth = 1.5 + .18 * fan; c.strokeStyle = band; c.stroke();
    // A moving highlight follows the same cubic as the filament.
    const u = phase % 1, v = 1-u;
    const point = (a,b,d,e) => v*v*v*a + 3*v*v*u*b + 3*v*u*u*d + u*u*u*e;
    const px = point(x0,x1,x2,x3), py = point(y0,y1,y2,y3);
    const alpha = Math.sin(u * Math.PI);
    disc(c, px,py, 7*alpha,air+'23');
    disc(c, px,py, 2.4*alpha,air);
  }
  c.restore();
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
    icon('seat',left+42,sy+36,36,heat?gold:ink);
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
    icon('wind',x+26,baseY+controlH/2,38,accent);
    text('Airflow',x+60,baseY+controlH/2,25,ink,'left',600);
    text('Fan',x+60,row2+controlH/2,25,ink,'left',600);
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
  c.save(); c.translate(fx,fy); c.rotate(phase*s.fan*.56);
  icon('fan',0,0,43,s.fan?accent:muted); c.restore();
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
    for(const [id,l,title,on,mark] of [['conditioning',x,'A/C',s.conditioning,'snowflake'],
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
