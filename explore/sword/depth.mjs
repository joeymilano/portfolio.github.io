import {clamp} from './duel.mjs?v=20261230-silk1';
import {sprite} from './atlas.mjs?v=20261230-silk1';
// Rectilinear perspective. The duel travels on the z=0 plane. A positive z
// puts a point across the river, negatives bring it in front of both swords.
export function lens(w,h,floor,x,bank=0){
 const focal=690,axis=floor-115;
 return (px,py,z)=>{
  const scale=focal/(focal+z);
  return {x:w*.5+(px-x)*scale+bank*(scale-1),y:axis+(py+115)*scale,k:scale};
 };
}
// Scene objects are painted alpha layers. The world camera moves at a
// different speed on each plane. Landmarks occur once along each crossing.
export function scenery(c,art,view){
 const {w,h,base,project,cam,t,scene,mode,tall}=view;
 const paper=mode===1;
 function place(key,x,y,width,alpha,anchor=.95,flip=false){
  if(x< -width*.5||x>w+width*.5)return;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  const travel=['wings','swallows'].includes(key)?1:
   1-view.duel*clamp((.53-Math.abs(x/w-.5))/.19,0,1);
  if(travel<.015){c.restore();return}
  c.globalAlpha=alpha*travel*(paper?.43:1);
  sprite(c,art,key,0,0,width,undefined,.5,anchor,mode);
  c.restore();
 }
 if(scene!==1){
  const span=w+380;
  const x=((project(410,-h,1360).x+t*24)%span+span)%span-190;
  const y=base-h*(tall?.34:.538)+9*Math.sin(t*.69);
  place('swallows',x,y,46,.56,.5);
  place('wings',x-61,y-15*Math.cos(t*.53),16,.47,.5);
 }
 if(scene===0){
  // Hull and reflections share the same painted waterline. Keep it in
  // the open channel, even while crossing the river at full speed.
  const drift=Math.sin(t*.34)*22;
  const boat=project(94+drift,0,653);
  place('ferry',boat.x,base-h*.046+Math.sin(t*2.3)*.67,83,.47,.638);
  place('ferry',project(1640+drift,0,180).x,base-8,269,.86,.638,true);
  place('ferry',project(3548+drift,0,235).x,base-11,221,.83,.638);
  // The river painting has its own left bridge. Reveal the more distant
  // arch only near the centre of the channel as the camera passes.
  const second=project(2850,0,1520).x;
  const visible=clamp(1-Math.abs(second-w*.58)/(w*.26),0,1);
  if(visible)place('bridge',second,base-24,215,.62*visible,.694);
 }else if(scene===1){
  for(const x of [936,2914,4510]){
   const pos=project(x,0,625);
   place('pavilion',pos.x,base-13,267,.71,.947,x===2914);
  }
  for(const x of [1425,3372]){
   const pos=project(x,0,192);
   place('grove',pos.x,base-9,311,.68,.945,x===3372);
  }
 }else{
  for(const x of [1080,3660]){
   const pos=project(x,0,1370);
   place('temple',pos.x,base-h*.161,Math.min(424,w*.54),.69);
  }
  for(const x of [1410,3090,4520]){
   const pos=project(x,0,240);
   place('grave',pos.x,base-10,x===3090?319:252,.89,.953,x===3090);
  }
 }
 const breadth=Math.min(w*.9,631);
 for(let i=0;i<2;i++){
  const x=w*(.2+i*.68)-Math.sin(t*.23+i)*27+36*Math.cos(cam/481);
  c.save();c.globalAlpha=mode===2?.069:.19;
  sprite(c,art,'mist',x,base-h*(.086+i*.2),breadth,breadth*.224);c.restore();
 }
}

// Keep trunks and stems rooted beyond the viewport. Closest leaves can
// enter from the corners, never cutting a straight edge across an actor.
export function foreground(c,art,view){
 const {scene,mode,tall,w,h,t,cam}=view;
 const sway=Math.sin(t*.76)*.012;
 const scroll=Math.sin(cam/207);
 const near=(mode===1?.44:mode===2?.91:1)*(scene===2?.49:scene===1?.72:.82);
 const head=Math.min(tall?w*.52:w*.34,h*.447);
 c.save();
 c.translate(w+head*(.23+.1*scroll),-head*.135);
 c.scale(-1,1);c.rotate(sway-.095);
 c.globalAlpha=(scene===2?.045:.91)*near;
 sprite(c,art,['willow','bough','pine'][scene],0,0,head,undefined,0,0,mode);
 c.restore();
 for(let i=0;i<2;i++){
  const atRight=i===1;
  const edge=(atRight?1:-1)*scroll;
  const size=Math.min(w*(tall?.49:.32),h*(scene===2?.472:.43))*(atRight?.83:1.18);
  const depth=scene===1?.62:scene===0?.49:.27;
  c.save();
  c.translate(atRight?w:0,h);
  if(atRight)c.scale(-1,1);
  c.translate(-size*(.31+edge*.13),size*(depth+(atRight?.09:0)));
  if(scene===0)c.rotate(.012*Math.sin(1.84*t+i));
  c.globalAlpha=near*(atRight?.69:.9);
  sprite(c,art,['reeds','grove','crag'][scene],0,0,size,undefined,0,1,mode);
  c.restore();
 }
}

// The landscape is typeset in source coordinates, so panning moves the
// printing plate as one piece. No sampling of the live framebuffer.
const plates=new WeakMap();
// Printing a letter for each of ~18,000 cells on a style change stalls
// the fight on WebKit. Set the 256 ink levels once and copy their pixels.
let typeRow;
function inkLevels(){
 if(typeRow)return typeRow;
 const strip=document.createElement('canvas');strip.width=2560;strip.height=16;
 const g=strip.getContext('2d',{willReadFrequently:true}),ramp='  ..:,;=+*xX#%@@';
 g.fillStyle='#f5edda';g.fillRect(0,0,strip.width,16);
 g.fillStyle='#161b21';g.font='bold 16px Menlo,Consolas,monospace';g.textAlign='center';
 for(let i=0;i<256;i++){
  const k=1-i/255;
  g.globalAlpha=.08+.65*k*k;
  g.fillText(ramp[Math.round(k*15)],i*10+5,13);
 }
 typeRow=new Uint32Array(g.getImageData(0,0,strip.width,16).data.buffer);
 return typeRow;
}
export function landscape(image,mode,scene=0){
 if(mode===0)return image;
 let bank=plates.get(image);
 if(!bank){bank=[];plates.set(image,bank)}
 if(bank[mode])return bank[mode];
 const surface=(w,h)=>{
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  return tile.getContext('2d');
 };
 if(mode===2){
  const g=surface(image.width,image.height);
  g.drawImage(image,0,0);
  const data=g.getImageData(0,0,image.width,image.height),p=data.data;
  for(let i=0;i<p.length;i+=4){
   const r=p[i],g=p[i+1],b=p[i+2],k=(g/255)**2;
   // Keep lit windows, reflected lanterns and the cloth on the summit
   // warm. The gold ground in the grove takes a cooler indigo glaze.
   const red=scene===1?0:clamp((r-g-15)/37,0,1)*clamp((r-b-14)/32,0,1);
   p[i]=3+69*k*k+red*r*1.13;p[i+1]=9+85*k+red*g*.61;p[i+2]=18+98*k+red*b*.25;
  }
  g.putImageData(data,0,0);
  bank[mode]=g.canvas;
 }else{
  const tall=image.height>image.width;
  const cols=tall?127:215,rows=Math.round(cols*image.height/image.width*.63);
  const sample=surface(cols,rows);
  sample.imageSmoothingQuality='high';sample.drawImage(image,0,0,cols,rows);
  const p=sample.getImageData(0,0,cols,rows).data;
  const w=cols*10,g=surface(w,rows*16),glyphs=inkLevels();
  const plate=g.createImageData(w,rows*16),dest=new Uint32Array(plate.data.buffer);
  for(let row=0;row<rows;row++)for(let j=0;j<16;j++){
   let pixel=(16*row+j)*w;
   for(let col=0;col<cols;col++){
    const offset=j*2560+10*p[4*(row*cols+col)+1];
    for(let x=0;x<10;x++)dest[pixel++]=glyphs[offset+x];
   }
  }
  g.putImageData(plate,0,0);
  bank[mode]=g.canvas;
 }
 return bank[mode];
}
