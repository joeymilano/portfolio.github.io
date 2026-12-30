import {swordKnot,inkScreen,inkTrace} from './ink.mjs?v=20261230-print1';
import {sprite} from './atlas.mjs?v=20261230-print1';
import {lens,foreground,scenery,landscape,backdrop} from './depth.mjs?v=20261230-print1';
import {clamp,journey,lands,glint,flourishTime,sailSpeed} from './duel.mjs?v=20261230-print1';
import {camera,frameTarget} from './camera.mjs?v=20261230-print1';
import {figure,glyph,rig} from './figures.mjs?v=20261230-print1';

const ink='#101519',rice='#fffdf3',pi=Math.PI;
const unit=i=>{const f=Math.sin(i*117.31+81.2)*63532.22;return f-Math.floor(f)};
const mod=(x,m)=>((x%m)+m)%m;
const dust=Array.from({length:460},(_,i)=>[unit(i),unit(i+720),unit(i+1200),unit(i-3807)]);
function halo(c,x,y,r,core,outer){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,core);g.addColorStop(1,outer);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
// Drift is simulated in the scene, but every mark is a painted fragment
// from the material atlas. Only the letterpress edition typesets weather.
function air(c,art,w,h,time,pan,scene,front,slash,mode,origin){
 const amount=[135,28,159][scene]*(front?.24:1);
 const opacity=c.globalAlpha;
 c.save();
 for(let i=0;i<amount;i++){
  const [u,v,r,k]=dust[i+(front?360:0)];
  const speed=(.6+r)*(front?1.54:.84),t=time*speed;
  let y=mod(v*h+t*(scene===0?748:scene===1?69:121),h+76)-38;
  let x=mod(u*w-pan*speed-t*(scene===0?262:scene===1?157:81)+(scene?35*Math.sin(t*2.8+k*41):0),w+80)-40;
  if(slash>0){
   const dx=x-origin.x,dy=y-origin.y;
   const d=Math.hypot(dx,dy)+1;
   const wave=clamp(1-Math.abs(d-240*(1-slash))/111,0,1)*slash;
   x+=wave*(dx-dy*.28)*76/d;y+=wave*(dy+dx*.28)*88/d;
  }
  if(mode===1){
   c.globalAlpha=front?.46:.32;
   glyph(c,scene===0?'/':scene===1?i%2?'/':'\\':'*',x,y,(scene===1?14:8)*speed,1);
   continue;
  }
  c.save();c.translate(x,y);
  if(scene===0){
   c.rotate(1.907);
   c.globalAlpha=opacity*(front?.84:.64)*(mode===2?.74:1);
   sprite(c,art,k>.32?'rain':'shower',0,0,17+28*speed,front?8:5);
  }else if(scene===1){
   c.rotate(Math.sin(2*t+16*r)*1.8);
   c.globalAlpha=front?.94:.73;
   sprite(c,art,'leaf',0,0,(front?10:6)*speed);
  }else{
   c.rotate(t+(r*23));
   c.globalAlpha=.69+k*.31;
   sprite(c,art,k>.73?'flake':'snow',0,0,(front?12.5:8.2)*speed);
  }
  c.restore();
 }
 c.restore();
}
// The title uses the very same press as the playable landscapes. Resolve
// its source from the container query so the Studio card, split windows
// and offline page all preview the plate that is actually on screen.
export function coverProof(host,art,signal,weather){
 let source='',photo,print,kind=0;
 const rain=weather?coverWeather(host,art,signal,weather):null;
 function show(mode){
  kind=mode;
  if(!mode){print?.remove();return}
  if(!host.clientWidth||signal.aborted)return;
  const url=getComputedStyle(host).backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)?.[1];
  if(!url)return;
  if(url!==source){
   source=url;print?.remove();print=null;
   const image=photo=new Image();
   image.onload=()=>{if(photo===image&&!signal.aborted)show(kind)};
   image.onerror=()=>{if(photo===image)source=''};
   image.src=url;
  }
  if(!photo.naturalWidth)return;
  if(Number(print?.dataset.mode)!==mode){
   print?.remove();
   print=landscape(photo,mode,-1);
   print.className='sw-proof';
   print.dataset.mode=mode;
   print.setAttribute('aria-hidden','true');
  }
  print.style.objectPosition=getComputedStyle(host).backgroundPosition;
  if(!print.isConnected)host.prepend(print);
 }
 // One observer resizes both layers. Image decoding can settle halfway
 // through WebKit's layout pass, too late to attach another observer.
 const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
  if(!width||!height||signal.aborted)return;
  rain?.(width,height);
  show(kind);
 });
 observer.observe(host);
 signal.addEventListener('abort',()=>{observer.disconnect();photo=null;print=null},{once:true});
 return show;
}
// Keep the poster still. The rain uses the same painted droplets as the
// first crossing, in a transparent layer above the landscape.
function coverWeather(host,art,signal,weather){
 const surface=document.createElement('canvas'),ctx=surface.getContext('2d');
 surface.setAttribute('aria-hidden','true');surface.className='sw-rain';
 host.append(surface);
 let frame=0,last=0,visible=false;
 function draw(now){
  if(!visible||signal.aborted)return;
  frame=requestAnimationFrame(draw);
  if(now-last<1000/30-1)return;
  last=now;
  const w=surface.width,h=surface.height;
  ctx.clearRect(0,0,w,h);
  ctx.globalAlpha=.79;
  air(ctx,art,w,h,now/1460,0,0,false,0,Number(host.dataset.mode));
 }
 const observer=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  cancelAnimationFrame(frame);
  if(visible)frame=requestAnimationFrame(draw);
 });
 weather.then(()=>{if(!signal.aborted)observer.observe(host)}).catch(()=>{});
 signal.addEventListener('abort',()=>{
  observer.disconnect();cancelAnimationFrame(frame);surface.remove();
 },{once:true});
 return (width,height)=>{
  const scale=840/Math.max(width,height);
  surface.width=Math.round(width*scale);
  surface.height=Math.round(height*scale);
 };
}
function ground(c,art,w,h,floor,cam,t,scene,mode){
 c.save();
 for(let i=0;i<(scene===0?63:18);i++){
  const [u,v,r,k]=dust[i],depth=v*v,px=mod(u*w-cam*(.61+depth*.92),w+118)-59;
  const py=floor+(depth-.12)*(h-floor)*1.06;
  if(scene===0){
   const a=mod(t*1.17+6*k,1);
   c.globalAlpha=Math.sin(pi*a)*(.33+.38*v);
   if(mode===1){
    for(let j=0;j<2+4*k;j++)glyph(c,'~--=~--'[j],px+7*j+a*13,py,9,1);
   }else{
    const size=(16+67*a)*(.57+r);
    sprite(c,art,'ripple',px,py,size,size*.145);
   }
  }else if(scene===1&&depth<.47){
   c.save();c.translate(px,py);c.rotate(k*.69-.34);c.globalAlpha=.46;
   sprite(c,art,'sprig',0,0,8+19*r,4+5*r);c.restore();
  }else if(scene===2&&depth<.41){
   c.globalAlpha=.4;
   sprite(c,art,'powder',px,py,52+72*r,9+15*k);
  }
 }
 c.restore();
}
function sparks(c,art,x,y,strength){
 c.save();c.translate(x,y);c.rotate(-.28);
 halo(c,0,0,Math.max(1,strength*74),'#fff2b9f0','#ffe4ae00');
 sprite(c,art,'flash',0,0,235*strength,undefined,.54,.47);
 c.restore();
}
// Re-use the painted steel at actual sub-frame blade positions. A short
// shutter on the tip makes a cut legible without blurring the actor's face.
function glimmer(c,art,f,opacity,length=1){
 const {tip,angle,dir,reach}=f;
 c.save();c.translate(tip[0],-tip[1]);c.scale(dir,1);c.rotate(angle);
 c.globalAlpha*=opacity;
 sprite(c,art,'silver',6,0,reach*length+9,10.7,1,.52);
 c.restore();
}
function shutter(c,art,edges,t){
 let last=null;
 for(let i=edges.length-1;i>=0;i--){
  const f=edges[i],age=t-f.born;
  if(last&&age>0&&age<.061){
   const travel=Math.hypot(f.tip[0]-last.tip[0],f.tip[1]-last.tip[1]);
   const glow=clamp(travel/26,0,1)*(1-age/.061)**1.7;
   if(glow>.014)glimmer(c,art,f,.56*glow,.73);
  }
  last=f;
 }
}
function sprayStep(c,art,p,scene){
 if(p.z>6)return;
 const length=Math.abs(p.x-p.dashStart);
 if(length<13)return;
 c.save();c.translate(p.x,0);c.scale(p.dashDir,1);
 c.globalAlpha=.74*Math.min(1,length/98);
 sprite(c,art,['wake','gale','ice'][scene],-26,3,length+96,scene===1?72:39,.93,.88);
 if(!scene)sprite(c,art,'ripple',-length*.55,2,length+84,24);
 c.restore();
}
function trail(c,art,a,f){
 const {blade,k,h,angle,reach}=f;
 const running=blade?.stroke?blade.stroke==='pierce':blade?.type==='cut'&&['run','land'].includes(blade.entry);
 const start=blade?.type==='end'?.222:blade?.plunge?.175:running?.182:blade?.type==='reply'?.146:.119;
 if(!blade||blade.deflected||k<start||k>.67)return;
 c.save();c.translate(a.x+f.dir*h[0],-a.z+h[1]);c.scale(f.dir,1);
 c.globalAlpha*=Math.min(1,(k-start)*9,(.67-k)*3.7);
 c.rotate(angle);
 if(running){
  // The running cut goes through a single line, then sheds its wake
  // before the wrist folds. It has no overhead brushstroke.
  const span=202+86*clamp((k-start)*8,0,1);
  c.globalAlpha*=clamp((.51-k)*9,0,1);
  sprite(c,art,'point',0,0,span,span*.124,.31,.51);
  sprite(c,art,'silver',0,0,span*1.05,16,.32,.53);
 }else if(blade.side===2&&(!blade.type||blade.type==='cut')||blade.type==='end'||reach>150){
  const end=blade.type==='end',span=end?623:338;
  sprite(c,art,'point',0,0,span,span*(end?.113:.134),.19,.54);
  sprite(c,art,'silver',0,0,span*.93,span*.05,.11,.5);
 }else{
  const sky=blade.plunge||blade.type==='sky',up=blade.stroke==='rise'||blade.side===1&&!sky&&blade.type!=='reply';
  const reply=blade.type==='reply';
  if(up){
   c.rotate(.196);
   sprite(c,art,'rising',0,0,325,159,.54,.44);
  }else if(sky){
   // The leading half follows the point. Keep the heavy heel of the
   // descending brushstroke just ahead of the face, even at a steep dive.
   c.rotate(-angle*.36+.028);
   const edge=clamp((.59-k)*5,0,1);
   c.globalAlpha*=edge;
   sprite(c,art,'falling',18,0,236,154,.358,.735);
   c.globalAlpha*=.77;
   sprite(c,art,'silver',8,0,198,13,.224,.5);
  }else{
   // Leave the broad overhead stroke to the riposte.
   const length=reply?154:132;
   sprite(c,art,reply?'sweep':'falling',0,0,length*2.16,length,.514,reply?.945:.74);
  }
 }
 c.restore();
}
function burst(c,assets,a,t,mode){
 const {kind,x,z,dir,art}=a;
 const kick=['land','jump','dash','leap','step'].includes(kind),parry=kind==='parry',big=art==='end'||a.finish||kind==='defeat';
 const stride=Math.min(1,Math.abs(a.speed||0)/sailSpeed);
 const size=kind==='step'?(a.soft?.205:.465):kick?(a.soft?.44:a.plunge?1.18:kind==='leap'?.63:.756+.158*stride):big?1.18:parry?1.03:art==='cut'?[.62,.74,.91][a.side]:.91;
 c.save();c.translate(x,-z);c.scale(dir,1);
 const u=t/a.life,power=Math.sin(pi*u)**.57,fade=Math.min(1,(1-u)*2);
 c.globalAlpha=fade;
 if(kind==='evade'){
  c.globalAlpha=power*.9;
  sprite(c,assets,'rising',0,-72,339,82,.60,.5);
  sprite(c,assets,['wake','gale','ice'][a.land],-12,2,232+240*u,73,.5,.94);
  c.restore();return;
 }
 if(kick){
  if(kind==='leap'||z>8){
   // Nothing solid forms under the foot. Only the spray, leaves or
   // snow caught by the upward stroke follow the second step.
   c.globalAlpha=.46*power*(1-u);
   if(a.land===1){
    c.save();c.rotate(-.18-.31*u);
    sprite(c,assets,'sprig',-31-42*u,-7+28*u,53+22*u,26);
    c.restore();
   }else sprite(c,assets,a.land?'powder':'spray',-18-42*u,15*u,69+44*u,25);
  }else if(a.land===0){
   sprite(c,assets,'ripple',0,0,(48+202*u)*size,6+23*u);
   c.globalAlpha=power*.94;
   sprite(c,assets,'water',-16-37*u*stride,2,151*size,68*size*(1+.14*u),.5,.86);
   if(a.plunge||kind==='land'||kind==='jump'){
    c.globalAlpha*=.84;
    sprite(c,assets,'wake',-5-20*u,3,(135+182*u)*size,38*size,.62,.83);
   }
  }else if(a.land===2){
   c.globalAlpha=power;
   sprite(c,assets,'powder',-36-28*u,-11,169*size,61*size);
  }
  c.globalAlpha=fade;
 }else{
  if(art==='sky'||a.plunge||parry||art==='end'||a.finish||kind==='defeat'){
   const scene=a.land;
   const force=art==='end'?1.48:parry?1.08:.92;
   c.save();c.translate(0,z-6);c.rotate(-.064-.12*(1-u));
   c.globalAlpha=(parry?.66:.84)*power;
   const length=(95+260*u)*force;
   sprite(c,assets,['wake','gale','ice'][scene],u*28,0,length,length*(scene===1?.512:.225),.27,.88);
   c.restore();
  }
  c.save();c.rotate(-.22);c.globalAlpha=power*(parry?.36:.63);
  sprite(c,assets,'sumi',0,0,size*164,undefined,.38,.67);
  c.restore();
  if(parry&&a.land===0){
   for(const side of [1,-1]){
    c.save();c.scale(side,1);c.globalAlpha=power*.92;
    sprite(c,assets,'water',66+59*u,z+3,154,106,.5,.84);c.restore();
   }
  }
 }
 for(let i=0;i<(kick?10:parry?34:23);i++){
  const [r,k,l,v]=dust[i+13];
  const theta=kick?-pi*r:parry?2*pi*r:(r-.5)*3.8;
  const d=(1-Math.exp(-u*3.5))*size*(26+211*k*k);
  const dx=d*Math.cos(theta),dy=d*Math.sin(theta)+u*u*(kick?117:69);
  if(kick&&z<5&&dy>4)continue;
  c.save();c.translate(dx,dy);c.rotate(theta);
  if(mode===1&&i%3!==0){
   c.rotate(-theta);
   const signs=kick?'./~+=':'/\\*!#<>';
   glyph(c,signs[Math.floor(v*signs.length)],0,0,(7.3+6.3*k)*(kick?.78:1),kick?1:l<.24?6:0);
  }else if(a.land===1&&(kick||art==='sky')&&l<.8){
   c.rotate(u*8);sprite(c,assets,'leaf',0,0,5+v*12);
  }else if(kick){
   sprite(c,assets,'snow',0,0,7+v*16);
  }else{
   sprite(c,assets,v<.34?'spray':'rain',0,0,9+l*26,6+10*k);
  }
  c.restore();
 }
 const bright=parry?.27:big?.39:.52;
 if(!kick&&kind!=='defeat'&&u<bright)sparks(c,assets,0,0,(1-u/bright)*size*(parry?.89:1.11));
 c.restore();
}

// A dry residual texture sits over both ink and paper. Generate it once.
function grain(context){
 const tile=document.createElement('canvas');tile.width=tile.height=192;
 const ct=tile.getContext('2d'),pixels=ct.createImageData(192,192);
 for(let i=0;i<pixels.data.length;i+=4){
  const tone=unit(i)>.45?255:0;
  pixels.data.set([tone,tone,tone,Math.floor(unit(i+3)*11)],i);
 }
 ct.putImageData(pixels,0,0);
 return context.createPattern(tile,'repeat');
}

export const framing=frameTarget;
export function painter(canvas,art,reduced=false){
 const c=canvas.getContext('2d',{alpha:false}),paper=grain(c);
 const lensMove=camera(reduced),tassel=swordKnot(),screen=inkScreen(art,reduced);
 let weather=0,previous=0,passage=null;
 let drops=[],echo=[],lastEcho=-1,burstTime=0,sky=0,wounded=0,stamp=null,scene=-1;
 let edges=[],origin=null,lastSample=-1;
 function reset(){
  weather=0;previous=0;passage=null;lensMove.reset();drops=[];echo=[];lastEcho=-1;burstTime=0;sky=0;wounded=0;stamp=null;
  edges=[];origin=null;lastSample=-1;tassel.reset();screen.reset();
 }
 function sample(s){
  if(scene!==s.scene){reset();scene=s.scene}
  const {p,clock:t}=s;
  if(t===lastSample)return;
  lastSample=t;
  const sword=rig(p,true,t,s.scene);
  tassel.sample(p,sword,t);
  if(reduced)return;
  if(p.swing||p.dash||p.after||p.wheel){
   const {tip,angle,dir,reach}=sword;
   edges.push({tip,angle,dir,reach,born:t});
  }
  while(edges.length&&t-edges[0].born>.062)edges.shift();
  if((p.dash||p.swing?.type==='end'||p.swing?.plunge&&p.z>28)&&t-lastEcho>(p.swing?.plunge?.067:.041)){
   echo.push({a:{...p,swing:p.swing&&{...p.swing}},born:t});lastEcho=t;
  }
  while(echo.length&&t-echo[0].born>.169)echo.shift();
 }
 function event(a,s){
  if(a.kind==='enter'){reset();return}
  screen.event(a,s);
  lensMove.event(a,s);
  const k=a.kind;
  const impact=['impact','parry','defeat','clash','wound'].includes(k);
  if(k==='defeat'){
   const hit=drops.find(d=>d.kind==='impact'&&d.born===s.clock);
   if(hit){hit.finish=true;return}
  }
  if(impact||['jump','leap','land','dash','step'].includes(k)){
   drops.push({...a,land:s.scene,born:s.clock,life:k==='parry'?.35:a.art==='end'?.55:k==='defeat'?.86:impact?.36:.4});
  }
  if(impact){
   origin=a;burstTime=.48;
  }
  if(k==='wound')wounded=.35;
  if(k==='evade'){
   stamp=null;
   drops.push({...a,land:s.scene,born:s.clock,life:.41});
  }
  if(k==='gather'){sky=1.22;stamp=null}
  if(k==='parry'||k==='wound')stamp=null;
  if(k==='impact'&&a.art!=='cut'){
   stamp={text:{sky:'乘风',reply:'回锋',end:'一剑开天'}[a.art],born:s.elapsed,life:a.art==='end'?1.38:.726};
  }
 }
 // Match the actual incoming framing, including the soles, figures and
 // scale. The first pose stays still while the brush opens the next land.
 function turnPage(s,mode,w,h){
  const {width,height}=canvas;
  if(!passage||passage.mode!==mode||passage.width!==width||passage.height!==height){
   const next=document.createElement('canvas');
   next.width=width;next.height=height;
   painter(next,art,true).draw(journey(s.scene+1),0,mode);
   passage={mode,width,height,next};
  }
  const u=clamp(1-s.transition/.58,0,1);
  const dx=h*.204,x=w*1.27+dx-u*u*(3-2*u)*(w*1.54+dx*2);
  c.save();
  c.beginPath();c.moveTo(x+dx*.5,0);c.lineTo(x-dx*.5,h);
  c.lineTo(w*2,h);c.lineTo(w*2,0);c.closePath();c.clip();
  c.drawImage(passage.next,0,0,w,h);c.restore();
  c.save();c.translate(x,h*.52);c.rotate(pi*.5+Math.atan(dx/h));
  const breadth=Math.min(w*.526,h*.434);
  sprite(c,art,'bristles',0,0,h*1.99,breadth*1.63);
  sprite(c,art,'inkBand',0,0,h*1.98,breadth*.96);
  sprite(c,art,'silk',0,-breadth*.13,h*1.73,breadth*.32);
  sprite(c,art,'goldLine',0,-breadth*.13,h*1.72,breadth*.187);
  c.restore();
 }
 function draw(s,dt=1/60,mode=0){
  sample(s);
  const {p,e,clock:t}=s,W=canvas.width,H=canvas.height;
  const role=scene===0&&s.index===1?3:scene;
  const pose=rig(p,true,t,role),other=rig(e,false,t,role);
  const view=lensMove.frame(s,W/H,pose,other,dt);
  const {tall,w,h,base,cam,bank,light}=view;
  const ratio=W/w;
  burstTime=Math.max(0,burstTime-dt);sky=Math.max(0,sky-dt);wounded=Math.max(0,wounded-dt);
  const project=lens(w,h,base,cam,bank);
  c.setTransform(ratio,0,0,ratio,0,0);
  c.fillStyle='#dfdfd5';c.fillRect(0,0,w,h);
  const image=art[lands[scene]+(tall?'-tall':'')]||art[lands[scene]];
  // The wet stone and snow lips were painted at different levels. Anchor
  // each sole to the top plane. The vertical face of the ledge can extend
  // down separately, so a deep phone does not crop the crown of the pine.
  const {left,width:bw,height:bh,top,horizon}=backdrop(image,scene,view);
  const plate=landscape(image,mode,scene),line=plate.height*horizon;
  c.drawImage(plate,0,0,plate.width,line,left,top,bw,base-top);
  c.drawImage(plate,0,line-1,plate.width,plate.height-line+1,left,base-1,bw,1+Math.max(h-base,bh*(1-horizon)));
  const layers={scene,mode,w,h,tall,project,t,cam,base,duel:e.hp>0?clamp((498-Math.abs(p.x-e.x))/164,0,1):clamp(s.down*1.66,0,1)};
  scenery(c,art,layers);
  const mist=c.createLinearGradient(0,0,0,base);
  const fog=mode===2?'#b0edf1':'#fffdf3';
  mist.addColorStop(0,fog+'00');mist.addColorStop(.72,fog+(mode===1?'29':mode===2?'13':'1e'));mist.addColorStop(1,fog+'00');
  c.fillStyle=mist;c.fillRect(0,0,w,base);
  if(mode===2){
   halo(c,w*.5,base-104,Math.max(242,w*.4),'#b6eef34a','#adcce500');
  }
  // Let the ink and the figures retain their contrast while the distant
  // wash briefly loses exposure at the instant of a heavy contact.
  if(light>.018){
   c.save();c.globalAlpha=light*(mode===2?.17:.26);c.fillStyle='#0b1116';c.fillRect(0,0,w,h);
   c.restore();
  }
  const eclipse=clamp(sky*1.81,0,1);
  if(!eclipse)weather+=t-previous;
  previous=t;
  const windTime=scene===2?weather:t;
  if(eclipse){
   c.fillStyle='rgba(8,15,19,'+.8*eclipse+')';c.fillRect(0,0,w,h);
   halo(c,w*.5,base-88,280,'#f8f4dbaf','#f8f4db00');
  }
  screen.behind(c,s,layers);
  const epicentre=origin&&{x:w*.5+origin.x-cam,y:base-origin.z};
  air(c,art,w,h,windTime,cam*.49,scene,false,burstTime*2,mode,epicentre);
  ground(c,art,w,h,base,cam,t,scene,mode);
  c.save();c.translate(w/2-cam,base);
  const visible=e.hp>0||s.down>0;
  const opacity=e.hp>0?1:clamp(s.down*1.5,0,1);
  const drawEnemy=visible&&Math.abs(cam-e.x)<w*.5+230;
  // Perspective belongs to the surroundings. Both fighters share this CTM.
  function shadow(a,hero){
   c.save();
   const force=clamp(1-(a.z+(hero?pose:other).lift)/395,.05,1);
   c.globalAlpha*=force*.77;
   sprite(c,art,'foot',a.x,1,167*force,20*force);
   if(scene===0){
    c.save();c.globalAlpha*=.32*force;c.scale(1,-.68);
    figure(c,a,hero,t,role,false,art,true,mode,hero?pose:other);
    if(hero)tassel.draw(c,art);
    c.restore();
    sprite(c,art,'ripple',a.x,1,164+Math.sin(t*4.8)*12,21);
   }
   c.restore();
  }
  shadow(p,true);
  if(drawEnemy){c.save();c.globalAlpha=opacity;shadow(e,false);c.restore()}
  if(s.index===1&&Math.abs(2440-cam)<w*.64+85){
   // The traveller sheltered by the second opponent walks free on victory.
   c.save();const passer=project(2440+(e.hp?0:166*(1-s.down)),0,240);
   c.translate(passer.x-w*.5+cam,scene===0?-10:-13);
   const gap=Math.min(Math.abs(passer.x-w*.5+cam-p.x),Math.abs(passer.x-w*.5+cam-e.x));
   c.globalAlpha=(e.hp?1:opacity)*.81*clamp((gap-64)/59,0,1)*(screen.focused()?.17:1);
   sprite(c,art,'foot',0,0,73,8);
   if(!scene){
    c.save();c.globalAlpha*=.22;c.scale(1,-.65);
    sprite(c,art,'traveller',0,0,84,undefined,.61,1,mode);c.restore();
    sprite(c,art,'ripple',0,0,74,12);
   }
   sprite(c,art,'traveller',0,0,84,undefined,.61,1,mode);
   c.restore();
  }
  if(eclipse){
   const gather=p.swing?.type==='end'&&!p.swing.landed;
   if(gather){
    const k=clamp(p.swing.t/(p.swing.duration*.28),0,1);
    const [x,z]=pose.tip;
    c.save();c.translate(x,-z);c.scale(pose.dir,1);c.rotate(pose.angle);
    c.globalAlpha=.37+.45*k;
    sprite(c,art,'point',0,0,194,25,.775,.51);
    sparks(c,art,0,0,.25+.49*k);
    c.restore();
   }else{
    c.save();c.translate(p.x+p.dir*pose.h[0],-p.z+pose.h[1]);c.scale(p.dir,1);
    c.rotate(pose.blade?.type==='end'?pose.angle:-.092);
    c.globalAlpha=.8*eclipse*clamp((sky-.72)*3,0,1);
    sprite(c,art,'thrust',0,0,1.46*w,47);
    sprite(c,art,'silver',0,0,1.67*w,27);
    c.restore();
   }
  }
  if(p.dash)sprayStep(c,art,p,scene);
  c.save();
  for(const g of echo){
   if(Math.hypot(p.x-g.a.x,p.z-g.a.z)<16)continue;
   c.globalAlpha=(.169-t+g.born)*(g.a.swing?.plunge?1.82:2.6);
   figure(c,g.a,true,g.born,role,true,art,false,mode);
  }
  c.restore();
  // Keep the wash behind the fighters. Leave wrists and expressions sharp.
  if(drawEnemy&&e.hp)trail(c,art,e,other);
  shutter(c,art,edges,t);
  trail(c,art,p,pose);
  if(drawEnemy){
   c.save();c.globalAlpha=opacity;
   figure(c,e,false,t,role,false,art,false,mode,other);
   if(glint(e)){
    glimmer(c,art,other,glint(e)*.83);
    const [x,z]=other.tip;
    sparks(c,art,x,-z,glint(e)*.73);
   }
   c.restore();
  }
  figure(c,p,true,t,role,false,art,false,mode,pose);
  tassel.draw(c,art);
  if(pose.bind){
   glimmer(c,art,pose,.67);
   if(other.bind)glimmer(c,art,other,.67);
  }else if(pose.blade&&pose.k>.163&&pose.k<.52){
   glimmer(c,art,pose,.62*Math.sin((pose.k-.163)/.357*pi));
  }
  if(p.after>0){
   const cut=1-p.after/flourishTime;
   if(cut>.41&&cut<.81)glimmer(c,art,pose,.84*Math.sin(pi*(cut-.41)/.4));
  }
  if(!p.swing&&!pose.bind&&!p.dash&&(p.riposte>0||scene===2&&p.charge>=100)){
   const [x,z]=pose.tip;
   sparks(c,art,x,-z,.272+.065*Math.sin(t*12));
  }
  drops=drops.filter(a=>t-a.born<a.life);
  for(const a of drops)burst(c,art,a,t-a.born,mode);
  c.restore();
  screen.fore(c,s,layers);
  air(c,art,w,h,windTime,cam*1.31,scene,true,burstTime*2,mode,epicentre);
  foreground(c,art,layers);
  const vignette=c.createRadialGradient(w*.5,h*.46,h*.26,w*.5,h*.55,Math.hypot(h,w)*.61);
  vignette.addColorStop(0,'#070d0d00');vignette.addColorStop(1,wounded?'#652e23ad':'#080e125e');
  c.fillStyle=vignette;c.fillRect(0,0,w,h);
  if(stamp&&s.elapsed-stamp.born<stamp.life){
   const a=(s.elapsed-stamp.born)/stamp.life;
   const end=stamp.text.length>2,sz=end?Math.min(h*.112,tall?47:51):Math.min(h*.1,tall?40:42);
   c.save();c.globalAlpha=clamp((1-a)*2.8,0,1);
   c.translate(w*(tall?.825:end?.898:.9),h*(tall?.214:end?.209:.225));
   const swell=reduced?1:1+.095*(1-a)**6;
   c.scale(swell,swell);c.rotate(-.047);
   c.save();c.rotate(pi*.5);
   const count=stamp.text.length,space=sz*(count-1)*.5;
   c.globalAlpha*=.93;
   sprite(c,art,'inkBand',space-sz*.265,0,sz*(count+2.35),sz*2.48);
   sprite(c,art,'silk',space+sz*.47,-sz*.633,sz*(count+1.78),sz*.55);
   c.restore();
   c.font=sz+'px Swords, STKaiti, KaiTi, serif';c.textAlign='center';
   for(const [i,ch] of [...stamp.text].entries()){
    if(a*16<i)break;
    const posX=(end?[0,.037,-.04,.02][i]:0)*sz;
    const posY=i*sz*.978;
    c.fillStyle=i===0&&end?'#f4d397':rice;
    c.fillText(ch,posX,posY);
   }
   c.restore();
  }
  c.save();c.resetTransform();c.fillStyle=paper;c.fillRect(0,0,W,H);c.restore();
  if(!reduced&&s.transition&&s.transition<.58)turnPage(s,mode,w,h);
  if(!reduced&&!scene&&s.clock<.105){
   c.fillStyle='rgba(245,243,230,'+(1-s.clock/.105)+')';c.fillRect(0,0,w,h);
  }
 }
 function trace(line){inkTrace(c,art,line)}
 return {event,reset,draw,sample,trace,focused:screen.focused};
}
