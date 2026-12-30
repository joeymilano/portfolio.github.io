import {sprite} from './atlas.mjs?v=20261230-print1';
import {clamp} from './duel.mjs?v=20261230-print1';

const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
const fade=(a,i,o)=>smooth(a/i)*smooth((1-a)/o);

// Unroll the original silk and gold grain along the sampled pointer path.
// Length, not event count, advances the texture. This keeps its bristles
// contiguous when a pen, mouse and touch screen report at different rates.
export function inkTrace(c,art,line){
 const {points,b}=line;
 if(!art.lacquer||points.length<2)return;
 const smoothPoints=points.map((p,i)=>{
  const a=points[i-1],z=points[i+1];
  if(!a||!z)return p;
  return {x:(a.x+2*p.x+z.x)*.25,y:(a.y+2*p.y+z.y)*.25,force:p.force};
 });
 let length=0;
 const parts=[];
 for(let i=1;i<smoothPoints.length;i++){
  const a=smoothPoints[i-1],z=smoothPoints[i];
  const dx=z.x-a.x,dy=z.y-a.y,d=Math.hypot(dx,dy);
  if(d<.2)continue;
  parts.push({a,angle:Math.atan2(dy,dx),d,at:length});
  length+=d;
 }
 if(length<1)return;
 const scale=clamp(length*.221,26,Math.min(112,b.width*.145));
 c.save();
 c.setTransform(c.canvas.width/b.width,0,0,c.canvas.height/b.height,0,0);
 for(const {a,d,angle,at} of parts){
  const x=at/length*1536,w=d/length*1536;
  const height=scale*(.76+.48*a.force);
  c.save();c.translate(a.x,a.y);c.rotate(angle);
  if(line.field)c.drawImage(art.lacquer,x,50,w,224,-.64,-height*.51,d+1.39,height);
  else c.drawImage(art.lacquer,x,768,w,256,-.62,-height*.48,d+1.35,height);
  const shine=height*(line.field?.338:.611);
  c.drawImage(art.lacquer,x,293,w,236,-.65,-shine*.54,d+1.39,shine);
  c.restore();
 }
 c.restore();
}

// The sword knot is attached to the pommel, never to the actor's origin.
// Integrate in world space at the combat rate. The same knots can then be
// projected into the reflection with no additional simulation.
export function swordKnot(){
 const count=11,length=5.9;
 let knots=[],last=-1;
 function reset(){knots=[];last=-1}
 function sample(p,f,t){
  if(last===t)return;
  const dir=f.dir,grip=29*(f.projection??1);
  const x=p.x+dir*(f.h[0]-grip*Math.cos(f.angle)),y=f.h[1]-p.z-grip*Math.sin(f.angle);
  if(!knots.length||t-last>.08||t<last){
   knots=Array.from({length:count},(_,i)=>{
    const u=x-dir*i*3.6,v=Math.min(-1,y+4.5*i);
    return {x:u,y:v,prevX:u,prevY:v};
   });
   last=t;return;
  }
  const dt=t-last;
  last=t;
  const tip=knots[0];
  const travel=Math.hypot(x-tip.x,y-tip.y);
  const steps=clamp(Math.ceil(travel/21),1,8);
  const delta=dt/steps;
  for(let sub=0;sub<steps;sub++){
   const dx=(x-tip.x)/(steps-sub),dy=(y-tip.y)/(steps-sub);
   tip.x+=dx;tip.y+=dy;
   for(let i=1;i<count;i++){
    const q=knots[i],damp=Math.exp(-delta*(6+i*.65));
    const ax=-dir*(864+415*Math.sin(4.3*t-i*.38)),ay=1090+381*Math.sin(7.2*t-i*.62);
    const u=clamp((q.x-q.prevX)*damp,-3.8,3.8)+ax*delta*delta;
    const v=clamp((q.y-q.prevY)*damp,-3.8,3.8)+ay*delta*delta;
    q.prevX=q.x;q.prevY=q.y;q.x+=u;q.y+=v;
   }
   for(let pass=0;pass<4;pass++)for(let i=1;i<count;i++){
    const a=knots[i-1],b=knots[i],vx=b.x-a.x,vy=b.y-a.y;
    const n=Math.hypot(vx,vy)||1;
    const d=(n-length)/n,weight=i===1?1:.63;
    b.x-=vx*d*weight;b.y-=vy*d*weight;
    a.x+=vx*d*(1-weight);a.y+=vy*d*(1-weight);
    b.y=Math.min(-1,b.y);
   }
   // A painted wrist may cover a long distance in a single tick. Do not
   // let that key change stretch the cord across the frame.
   for(let i=1;i<count;i++){
    const a=knots[i-1],b=knots[i],vx=b.x-a.x,vy=b.y-a.y;
    const n=Math.hypot(vx,vy);
    if(n>length){b.x=a.x+vx*length/n;b.y=Math.min(-1,a.y+vy*length/n)}
   }
  }
 }
 function draw(c,art){
  if(!knots.length)return;
  c.save();
  for(let i=count-1;i>0;i--){
   const a=knots[i-1],b=knots[i],dx=b.x-a.x,dy=b.y-a.y;
   const width=3.66*(1-.46*i/count)+.56*Math.sin(i*1.12);
   c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
   c.drawImage(art.lacquer,208+96*i,145,112,43,-.35,-width*.5,Math.hypot(dx,dy)+.92,width);
   c.restore();
  }
  const tip=knots[0];
  sprite(c,art,'silk',tip.x,tip.y,14,19);
  c.restore();
 }
 return {reset,sample,draw,points:()=>knots};
}

// A parry holds the gaze for less than half a second. A successful
// response cuts into the gilded screen along the player's actual stroke.
// Neither layer interrupts the simulation or accepts input of its own.
export function inkScreen(art,reduced=false){
 let gaze=null,mark=null,foil=null,lastGaze=-1;
 function reset(){gaze=null;mark=null;lastGaze=-1}
 function event(a,s){
  if(reduced)return;
  if(a.kind==='enter'){reset();return}
  if(a.kind==='parry'||a.kind==='gather'||a.kind==='evade'){
   mark=null;
   // Don't repeat the close-up on a quick parry into the final blow.
   // Leave space for the silhouette of an airborne fighter.
   if(s.elapsed-lastGaze>.86&&s.p.z<61){
    lastGaze=s.elapsed;
    gaze={dir:a.dir,born:s.elapsed,life:a.kind==='gather'?.38:a.kind==='evade'?.37:.49};
   }
  }
  if(a.kind==='wound'||a.kind==='clash')gaze=null;
  if(a.kind!=='impact')return;
  gaze=null;mark=null;
  const ending=a.art==='end',reply=a.art==='reply',heavy=a.final||ending||reply;
  if(!heavy&&!a.stroke&&!a.breakGuard)return;
  const slope=a.slope??(a.plunge?.45:ending?-.082:reply?-.295:a.side===1?-.54:.192);
  mark={x:a.x,z:a.z,angle:slope*a.dir,dir:a.dir,heavy,ending,reply,breach:a.breakGuard,
   life:ending?.746:reply?.57:a.final?.524:a.breakGuard?.39:.277,born:s.elapsed};
 }
 function gilded(){
  if(foil)return foil;
  const paper=document.createElement('canvas');
  paper.width=1440;paper.height=748;
  const g=paper.getContext('2d');
  // Keep the open fibres of the brush plates in the foil mask.
  sprite(g,art,'inkBand',720,374,1560,1130);
  sprite(g,art,'bristles',688,333,1490,820);
  g.globalCompositeOperation='source-in';
  g.drawImage(art.foil,0,0,1440,748);
  foil=paper;return paper;
 }
 function pose(s,w,h,base,cam){
  if(!mark)return;
  const age=(s.elapsed-mark.born)/mark.life;
  if(age>=1){mark=null;return}
  const x=w*.5+mark.x-cam,y=base-mark.z;
  const size=Math.hypot(w,h);
  return {...mark,x,y,size,age,weight:fade(age,.088,.45)};
 }
 function behind(c,s,view){
  const {w,h,base,cam,tall,mode}=view;
  const cut=pose(s,w,h,base,cam);
  if(cut){
   const {x,y,size,age,weight,heavy,ending,reply,breach,angle,dir}=cut;
   const expand=1-(1-clamp(age*3.68,0,1))**4;
   const span=Math.max(12,size*(heavy?1.56:.9)*expand);
   const veil=weight*(ending?.84:reply?.59:heavy?.41:breach?.27:.085);
   c.save();
   c.fillStyle=mode===1?'#f9efd8':'#050c10';c.globalAlpha=veil;c.fillRect(0,0,w,h);
   c.translate(x,y);c.rotate(angle);c.scale(dir,1);
   const breadth=h*(ending?1.46:reply?(tall?.67:1.04):heavy?(tall?.42:.75):breach?.45:.219)*(.59+.41*smooth(age*2.9));
   c.globalAlpha=weight*(heavy?.95:.57);
   sprite(c,art,'bristles',0,0,span*.93,breadth*1.46);
   c.globalAlpha=weight*(mode===1?.34:ending?.98:reply?.92:heavy?.83:breach?.72:.4);
   c.drawImage(gilded(),-span*.5,-breadth*.51,span,breadth);
   c.globalAlpha=weight*(heavy?.85:.45);
   sprite(c,art,'silk',0,0,span*.88,breadth*.21);
   sprite(c,art,'goldLine',0,0,span,breadth*.094);
   c.restore();
  }
  if(!gaze)return;
  const a=(s.elapsed-gaze.born)/gaze.life;
  if(a>=1){gaze=null;return}
  const opacity=fade(a,.16,.43)*clamp(1-(s.p.z-52)/66,0,1);
  const eyeWidth=Math.min(w*(tall?1.21:.67),h*(tall?.78:1.34));
  const height=eyeWidth/3;
  const y=h*(tall?.224:.166);
  c.save();c.globalAlpha=.29*opacity;c.fillStyle='#0b1113';c.fillRect(0,0,w,h);
  c.translate(w*.5-gaze.dir*w*(tall?.024:.09),y);c.scale(-gaze.dir,1);
  c.translate((.5-a)*eyeWidth*.11,0);
  c.globalAlpha=opacity;
  c.drawImage(art.glance,-eyeWidth/2,-height/2,eyeWidth,height);
  // The glint dies away before the gaze is held. The pupil stays clear.
  if(a<.39){
   c.globalAlpha*=.64*(1-smooth(a/.39));
   sprite(c,art,'goldLine',eyeWidth*(-.31+.126*a),height*.053,eyeWidth*.36,height*.084);
  }
  c.restore();
 }
 function fore(c,s,view){
  const {w,h,base,cam}=view,cut=pose(s,w,h,base,cam);
  if(!cut)return;
  const {x,y,size,age,weight,heavy,angle,dir}=cut;
  const span=Math.max(12,size*(heavy?1.3:.715)*(1-(1-clamp(age*6,0,1))**3));
  c.save();c.translate(x,y);c.rotate(angle);c.scale(dir,1);
  c.globalAlpha=weight*(1-smooth((age-.25)/.47));
  sprite(c,art,'goldLine',0,0,span,heavy?33:21);
  sprite(c,art,'silver',0,0,span*.8,heavy?16:9);
  c.restore();
 }
 return {reset,event,behind,fore,focused:()=>!!gaze||!!mark?.heavy||!!mark?.breach};
}
