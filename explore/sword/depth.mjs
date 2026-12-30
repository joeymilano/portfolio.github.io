import {clamp,endX} from './duel.mjs?v=20261230-print1';
import {sprite} from './atlas.mjs?v=20261230-print1';
// Rectilinear perspective. The duel travels on the z=0 plane. A positive z
// puts a point across the river, negatives bring it in front of both swords.
export function lens(w,h,floor,x,bank=0){
 const focal=690,axis=floor-115;
 return (px,py,z)=>{
  const scale=focal/(focal+z);
  return {x:w*.5+(px-x)*scale+bank*(scale-1),y:axis+(py+115)*scale,k:scale};
 };
}
// The roof, lanterns, stone arch and shore are all on one painted plate.
// Use a single camera crop for every immovable landmark. No independent
// drift, close-up bank, or distance-to-opponent fades on the architecture.
export function backdrop(image,scene,{w,h,base,tall,cam,zoom}){
 const horizon=(tall?[.719,.762,.704]:[.81,.783,.867])[scene];
 const scale=1.032+(1-zoom)*.28;
 const height=Math.max(base/horizon,Math.min(w*image.height/image.width,h*1.033))*scale;
 const width=Math.max(w*scale,Math.min(height*image.width/image.height,w*(tall?1.206:1.39)));
 const left=(w-width)*(.18+.63*clamp(cam/endX,0,1));
 return {left,width,top:base-height*horizon,height,horizon};
}

// Only things that can travel independently belong in the open channel.
export function scenery(c,art,view){
 const {w,h,base,project,cam,t,scene,mode,tall}=view;
 const paper=mode===1;
 function place(key,x,y,width,alpha,anchor=.95,flip=false){
  if(x< -width*.5||x>w+width*.5)return;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  const travel=key==='ferry'?1-view.duel*clamp((.53-Math.abs(x/w-.5))/.19,0,1):1;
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

// Typeset the source, never the moving screen. A contour, a lantern and
// its reflection stay in the same cells through a pan, turn or hit stop.
const plates=new WeakMap();
const ramp='  .:;~-=+x*X%#&@';
const letters=ramp+'/\\|_';
const pitch=11,leading=17;
let sorts;
function typeAtlas(){
 if(sorts)return sorts;
 const strip=document.createElement('canvas');
 strip.width=pitch*letters.length;strip.height=leading*3;
 const g=strip.getContext('2d',{willReadFrequently:true});
 g.font='bold 16px Menlo,Consolas,monospace';g.textAlign='center';
 ['#10181c','#a12817','#96611e'].forEach((ink,row)=>{
  g.fillStyle=ink;
  for(let i=0;i<letters.length;i++)g.fillText(letters[i],(i+.5)*pitch,row*leading+14);
 });
 sorts=new Uint32Array(g.getImageData(0,0,strip.width,strip.height).data.buffer);
 return sorts;
}
function surface(w,h){
 const tile=document.createElement('canvas');tile.width=w;tile.height=h;
 return tile.getContext('2d');
}
function typeset(image,scene){
 const tall=image.height>image.width;
 const cols=tall?68:164,rows=Math.round(cols*image.height/image.width*pitch/leading);
 const sample=surface(cols,rows);
 sample.imageSmoothingQuality='high';sample.drawImage(image,0,0,cols,rows);
 const p=sample.getImageData(0,0,cols,rows).data;
 const tones=new Uint8Array(cols*rows);
 for(let i=0;i<tones.length;i++)tones[i]=(p[4*i]*3+p[4*i+1]*6+p[4*i+2])*.1;
 const w=cols*pitch,h=rows*leading,g=surface(w,h),glyphs=typeAtlas();
 const plate=g.createImageData(w,h),dest=new Uint32Array(plate.data.buffer);
 const stride=letters.length*pitch;
 for(let i=0;i<tones.length;i++){
  const x=i%cols,y=Math.floor(i/cols),lum=tones[i];
  const dx=tones[x<cols-1?i+1:i]-tones[x?i-1:i];
  const dy=tones[y<rows-1?i+cols:i]-tones[y?i-cols:i];
  const relief=Math.abs(dx)+Math.abs(dy);
  const r=p[i*4],green=p[i*4+1],b=p[i*4+2];
  const ink=scene===1?(green>b+29?2:0):r>green+26&&green>b-6?1:0;
  // A gap in the type is the pale core of the river and mist. Follow
  // eaves with sloping strokes and the level waterline with underscores.
  const density=clamp((216-lum)/201,0,1);
  let code=Math.round(density**.81*(ramp.length-1));
  if(relief>62&&lum>32){
   const edge=Math.abs(dx)>2.1*Math.abs(dy)?'|':Math.abs(dy)>2.1*Math.abs(dx)?'_':dx*dy>0?'/':'\\';
   code=letters.indexOf(edge);
  }else if(scene===0&&y>rows*(tall?.66:.69)&&code>5&&!ink){
   // Horizontal strokes carry the water below the far bank.
   code=letters.indexOf(Math.abs(dy)>18?'_':code>12?'=':dy>0?'~':'-');
  }else if(code>=12){
   // Vary the cut with the paper grain, never with the animation clock.
   code=clamp(code+(lum%3-1),11,15);
  }
  if(code<2)continue;
  let src=ink*leading*stride+pitch*code,at=(y*leading*w+x*pitch);
  const strength=ink===1?.86:ink===2?.75:Math.min(.84,.07+density*.64+Math.min(.25,relief*.0018));
  for(let j=0;j<leading;j++,at+=w,src+=stride){
   for(let k=0;k<pitch;k++){
    const mark=glyphs[src+k];
    if(!mark)continue;
    dest[at+k]=mark;
    plate.data[4*(at+k)+3]*=strength;
   }
  }
 }
 g.putImageData(plate,0,0);
 // A very light wash beneath the type restores details smaller than a
 // cell, especially the far bank, while preserving white space.
 g.globalCompositeOperation='destination-over';
 g.globalAlpha=.22;g.drawImage(image,0,0,w,h);
 g.globalAlpha=1;g.fillStyle='#f8f3e4';g.fillRect(0,0,w,h);
 return g.canvas;
}
export function landscape(image,mode,scene=0){
 if(mode===0)return image;
 let bank=plates.get(image);
 if(!bank){bank=[];plates.set(image,bank)}
 if(bank[mode])return bank[mode];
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
 }else bank[mode]=typeset(image,scene);
 return bank[mode];
}
