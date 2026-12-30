// Both fighters are registered to the same ground, with an independent sword pivot.
import {sprite} from './atlas.mjs?v=20261230-print1';
import {stance,plate,registerMotion,masterPose} from './motion.mjs?v=20261230-print1';
const tau=Math.PI*2;
// Width, saturation and pitch are in world units so the glyphs grow as the
// camera approaches. One raster atlas keeps cloth, particles and wakes cheap.
const alphabet=" .':,;-+~*^<>/[|]\\{}()?!=%&#@XMw";
const palette=['#0c1014','#31383c','#596366','#939b94','#e5dfcc','#fffdf4','#cfac6f','#6f897f'];
let tiles;
function atlas(){
 const image=document.createElement('canvas');image.width=alphabet.length*24;image.height=palette.length*36;
 const g=image.getContext('2d');g.font='bold 31px Menlo,Consolas,monospace';
 g.textAlign='center';g.textBaseline='middle';
 for(const [j,color] of palette.entries()){
  g.fillStyle=color;
  for(let i=0;i<alphabet.length;i++)g.fillText(alphabet[i],i*24+12,j*36+19);
 }
 return image;
}
export function glyph(c,ch,x,y,size,index=0){
 if(!tiles)tiles=atlas();
 const code=alphabet.indexOf(ch);if(code<1)return;
 c.drawImage(tiles,code*24,index*36,24,36,x-size*.36,y-size*.54,size*.72,size*1.08);
}

// Local registration marks on the two 4 × 3 sheets. Only the crop and the
// hand change. A pose has one physical scale regardless of role or facing.
// left, top, right, sole, pivot, fist x/y, height (including flowing hair).
const marks=[
 [14,0,286,351,180,257,152,192], [371,10,655,348,532,623,81,184],
 [731,16,1026,348,893,888,34,181], [1074,54,1448,340,1254,1436,138,157],
 [0,374,356,699,200,304,482,173], [389,378,652,699,551,631,486,173],
 [731,379,1081,699,925,1018,496,172], [1121,379,1407,704,1270,1387,472,176],
 [0,718,354,1060,182,337,810,184], [355,838,727,1056,538,714,964,118],
 [731,725,1046,1063,906,979,851,185], [1088,835,1436,1064,1280,1202,935,122]
];
const whiteFists=[[258,153],[623,82],[889,35],[1436,139],[304,482],[631,486],
 [1017,495],[1387,473],[337,810],[714,964],[980,851],[1201,935]];
// Transparent margins under each painted boot, measured at 2x. Match the
// soles, never the bounding box of a windblown ponytail or a lifted hand.
const solePadding=[
 [1.5,1.5,1.5,2.5,1,1,1.5,2,2,1.5,1.5,2],
 [.5,1,1.5,1,.5,1,.5,.5,1,1.5,1,1.5]
];
export function registration(n,hero,master=false){
 if(n>=12)return registerMotion(n,hero,master);
 const [x,y,end,sole,pivot,u,v,height]=marks[n];
 const width=end-x,h=sole-y,scale=height/h;
 const [fx,fy]=hero?[u,v]:whiteFists[n];
 return {x,y,width,h,height,scale,pad:solePadding[hero?0:1][n],left:(x-pivot)*scale,grip:[(fx-pivot)*scale,(fy-sole)*scale]};
}
const cache=new WeakMap();
function layer(w,h){
 const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;
 return sheet.getContext('2d',{willReadFrequently:true});
}
// Keep the face in ink on the letterpress edition. A grid fine enough to
// resolve eyes at phone size would make each letter indistinguishable.
const eyes=[
 [195,45],[569,66],[940,96],[1317,111],[262,440],[604,446],[989,452],[1332,416],
 [240,782],[621,924],[860,762],[1359,924],
 [241,76],[602,81],[964,84],[1326,87],[241,445],[604,444],[968,445],[1328,447],
 [214,775],[577,775],[940,775],[1303,775],
 [184,48],[545,63],[917,81],[1314,106],[232,435],[578,433],[963,446],[1353,500],
 [230,841],[574,836],[917,788],[1289,777],
 [250,62],[612,69],[989,144],[1317,75],[273,482],[633,477],[1003,517],[1368,486],
 [186,752],[522,780],[998,877],[1370,936],
 [232,63],[584,64],[941,64],[1302,65],[235,431],[597,439],[948,434],[1315,434],
 [269,816],[629,816],[989,824],[1362,819],
 [248,107],[633,122],[1010,185],[1372,144],[269,452],[576,439],[861,445],[1172,441],
 [90,815],[458,822],[822,829],[1185,825],
 [222,43],[588,70],[956,82],[1343,73],[250,429],[604,431],[964,452],[1345,479],
 [265,867],[596,828],[939,782],[1295,766],
 [261,126],[537,103],[877,75],[1230,48],[179,445],[536,457],[954,482],[1306,488],
 [152,816],[475,817],[821,817],[1153,817],[253,76],[560,62],[891,45],[1204,46],
 [248,449],[619,476],[982,505],[1345,462],[166,749],[509,749],[969,825],[1352,904],
 // sprint
 [260,73],
 [622,74],
 [988,71],
 [1351,74],
 [265,435],
 [625,436],
 [990,437],
 [1350,434],
 [263,797],
 [625,798],
 [989,796],
 [1351,799],
 // spring
 [262,73],
 [625,78],
 [993,104],
 [1364,68],
 [284,427],
 [631,458],
 [988,481],
 [1362,521],
 [283,821],
 [633,805],
 [995,786],
 [1321,765],
 // soaring
 [271,95],
 [620,75],
 [975,56],
 [1340,37],
 [247,407],
 [619,406],
 [977,411],
 [1342,414],
 [260,782],
 [617,786],
 [981,797],
 [1345,807],
 // dive
 [306,81],
 [652,79],
 [987,68],
 [1347,62],
 [268,430],
 [640,466],
 [1015,490],
 [1367,501],
 [291,866],
 [662,896],
 [1018,822],
 [1322,787],
 // rush
 [263,73],
 [634,87],
 [994,87],
 [1354,100],
 [269,451],
 [626,455],
 [989,474],
 [1363,490],
 [279,851],
 [642,822],
 [993,810],
 [1364,804],
 // poise
 [283,90],
 [634,73],
 [966,54],
 [1317,44],
 [241,400],
 [597,400],
 [955,410],
 [1315,404],
 [238,765],
 [600,765],
 [963,765],
 [1324,765],
 // wheel
 [269,56],
 [562,55],
 [911,56],
 [1178,57],
 [291,412],
 [552,411],
 [913,410],
 [1163,417],
 [237,782],
 [565,781],
 [850,786],
 [1199,784],
 // watch
 [208,32],
 [562,37],
 [925,43],
 [1275,65],
 [200,400],
 [555,432],
 [936,472],
 [1316,442],
 [195,764],
 [530,764],
 [882,760],
 [1239,760],
 // peak-watch
 [211,36],
 [555,44],
 [923,49],
 [1290,72],
 [220,404],
 [571,426],
 [961,478],
 [1344,452],
 [216,771],
 [527,774],
 [872,767],
 [1311,785],
];
// Type is a second rendering of the actual pose. Sample coverage and tone
// once per cell, preserving the contour, negative space and the white coat.
function engraving(g,f,hero,wake,n){
 const cols=Math.ceil(f.width*f.scale/(wake?4.05:4.84)),rows=Math.ceil(f.height/(wake?6.26:7.48));
 const sampler=layer(cols,rows);
 sampler.imageSmoothingQuality='high';
 sampler.drawImage(g.canvas,0,0,cols,rows);
 const d=sampler.getImageData(0,0,cols,rows).data;
 const out=layer(cols*11,rows*17),ramp=" .:;=+*#%@";
 out.font='bold 17px Menlo,Consolas,monospace';out.textAlign='center';out.textBaseline='middle';
 const density=i=>d[i+3]?(1-d[i+1]/255)*d[i+3]/255:0;
 for(let i=0;i<cols*rows;i++){
  const v=i*4,x=i%cols,y=Math.floor(i/cols),a=d[v+3]/255;
  if(a<(wake?.18:.31))continue;
  const depth=density(v);
  const dx=density(v+4)-density(v-4),dy=density(v+4*cols)-density(v-4*cols);
  // A slash follows a fold. Raised edges carry a vertical bar or a dash.
  const contour=Math.abs(dx)>Math.abs(dy)*2.3?'|':Math.abs(dy)>Math.abs(dx)*2.3?'-':dx*dy>0?'/':'\\';
  const ch=Math.abs(dx)+Math.abs(dy)>.86||a<.53?contour:ramp[Math.max(1,Math.round(depth*9))];
  const reverse=hero&&!wake&&depth>.72&&a>.86;
  out.fillStyle=reverse?'#fbf3db':wake?'#1a2328':'#101419';
  out.globalAlpha=wake?.48+.52*depth:reverse?.445:.82;
  out.fillText(ch,x*11+5.5,y*17+9);
 }
 if(!wake){
  const [u,v]=eyes[n];
  const cx=(f.reverse?f.x+f.width-u:u-f.x)*out.canvas.width/f.width,cy=(v-f.y)*out.canvas.height/f.h;
  const radius=out.canvas.width*40/f.width;
  out.globalAlpha=1;
  const edge=out.createRadialGradient(cx,cy,radius*.48,cx,cy,radius);
  edge.addColorStop(0,'black');edge.addColorStop(1,'transparent');
  out.globalCompositeOperation='destination-out';out.fillStyle=edge;
  out.fillRect(0,0,out.canvas.width,out.canvas.height);
  const portrait=layer(out.canvas.width,out.canvas.height);
  portrait.drawImage(g.canvas,0,0,out.canvas.width,out.canvas.height);
  portrait.globalCompositeOperation='destination-in';portrait.fillStyle=edge;
  portrait.fillRect(0,0,out.canvas.width,out.canvas.height);
  out.globalCompositeOperation='source-over';out.drawImage(portrait.canvas,0,0);
 }
 return out.canvas;
}
function print(image,n,f,hero,mode,cloth=0){
 let poses=cache.get(image);
 if(!poses){poses=new Map();cache.set(image,poses)}
 // Keep the base ink, one secondary treatment and a transient wake per
 // drawing. Changing styles on a phone must not pin all full-size prints.
 const id=(cloth*3+(mode===0?0:mode===3?2:1))*256+n;
 const found=poses.get(id);
 if(found?.mode===mode)return found.canvas;
 const g=layer(f.width,f.h);
 if(f.reverse){g.translate(f.width,0);g.scale(-1,1)}
 g.drawImage(image,f.x,f.y,f.width,f.h,0,0,f.width,f.h);
 // The outstretched fist and a trailing heel share a gutter on this plate.
 if(n===41)g.clearRect(687-f.x,619-f.y,36,110);
 if(n===42)g.clearRect(0,0,19,601-f.y);
 const grade=n>=192?2:Math.floor(n/12);
 const lift=hero?[0,10,17,16,25,17,19,18,0,19,18,17,24,17,20,21][grade]:[0,-3,4,-1,-3,0,0,0,3][grade];
 const slope=hero?[1,1.03,1.10,1.075,1.045,1.108,1.09,1.085,1,1.11,1.104,1.102,1.12,1.105,1.106,1.108][grade]:[1,1.055,1.04,1.014,1,1,1,1,1.034][grade];
 const pixels=g.getImageData(0,0,f.width,f.h),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]<40){d[i+3]=0;continue}
  const l=(.24*d[i]+.65*d[i+1]+.11*d[i+2]);
  const value=((l-lift-90)*slope+90-(hero?39:33))*1.11+9;
  const metal=cloth===2?Math.min(24,Math.max(0,(d[i]-d[i+2])*.38)):0;
  const jade=cloth===1?Math.max(0,value-43)*.145:0;
  d[i]=value+(mode===2?-9:2)+metal-jade*1.8;
  d[i+1]=value+(mode===2?8:1)-jade*.68;
  d[i+2]=value+(mode===2?15+value*.05:hero?2:-7)-metal-jade;
 }
 g.putImageData(pixels,0,0);
 let result=g.canvas;
 if(mode===1||mode===3)result=engraving(g,f,hero,mode===3,n);
 if(mode===2){
  const rim=layer(f.width,f.h);
  rim.drawImage(result,0,0);
  rim.globalCompositeOperation='source-in';
  rim.fillStyle='#ddf6f7';rim.fillRect(0,0,f.width,f.h);
  rim.globalCompositeOperation='source-over';
  rim.drawImage(result,-1,2);
  result=rim.canvas;
 }
 poses.set(id,{mode,canvas:result});return result;
}
export function rig(a,hero,t,role){
 const pole=!hero&&role===1;
 const master=!hero&&role===2&&a.chief;
 const pose=stance(a,hero,t,pole),{lift=0,bind,dir=a.dir}=pose;
 const reach=(pole?202:124)*(pose.projection??1);
 const n=master?masterPose(pose.n):pose.n;
 const f=registration(n,hero,master),[x,y]=f.grip;
 const h=[x,y+f.pad-lift];
 const point=pose.blade?.target||pose.blade?.deflected;
 const aim=q=>Math.atan2(a.z-q.z-h[1],(q.x-a.x)*dir-h[0]);
 let angle=bind?aim(bind):pose.angle;
 if(pose.guardHeight!=null){
  const theta=Math.asin(Math.max(-.58,Math.min(.41,(-h[1]-pose.guardHeight)/reach)));
  angle+=(Math.max(pose.watchAngle,theta)-angle)*pose.guardWeight;
 }
 if(point&&(point.x-a.x)*dir>h[0]+8){
  const hold=Math.min(1,Math.max(0,1-(pose.k-point.at)/.11));
  angle+=(aim(point)-angle)*hold*hold;
 }
 // The point skims the surface on a low return. Keep its actual length,
 // and leave collision and binding angles under the combat solver's control.
 if(hero&&!bind&&angle>0&&angle<Math.PI/2){
  const clearance=Math.max(0,(a.z-h[1]-3)/reach);
  if(clearance<Math.sin(angle))angle=Math.asin(clearance);
 }
 const tip=[a.x+dir*(h[0]+reach*Math.cos(angle)),a.z-h[1]-reach*Math.sin(angle)];
 return {...pose,n,f,pole,master,reach,dir,h,angle,lift,tip};
}
export function figure(c,a,hero,t,role,ghost,art,reflection=false,mode=0,pose=rig(a,hero,t,role)){
 const {n,f,pole,reach,dir,lift,angle}=pose;
 const [x,y]=f.grip;
 const cloth=pose.master?2:pole?1:0;
 const image=art[plate(n,hero,pose.master)];
 const face=print(image,n,f,hero,ghost?3:mode,cloth);
 c.save();c.translate(a.x,-a.z+f.pad-lift);c.scale(dir,1);
 // The shaft passes behind the coat. Draw its forward section again over
 // the near arm, then restore the actual fingers around the grip.
 const grip=(pole?91:31)*(pose.projection??1);
 const extent=grip+reach;
 function blade(){
  c.save();c.translate(x,y);c.rotate(angle);
  sprite(c,art,pole?'shaft':'jian',-grip,0,extent,pole?26:16.5,0,pole?.242:.5);
  c.restore();
 }
 if(pole)blade();
 if(!ghost&&mode===1&&!reflection){
  const wash=print(image,n,f,hero,0,cloth);
  c.save();c.globalAlpha*=hero?.92:.79;
  c.drawImage(wash,f.left,-f.height,f.width*f.scale,f.height);c.restore();
 }
 c.drawImage(face,f.left,-f.height,f.width*f.scale,f.height);
 if(!ghost){
  if(pole){
   c.save();c.translate(x,y);c.rotate(angle);
   c.beginPath();c.rect(-4,-10,reach+5,34);c.clip();
   c.rotate(-angle);c.translate(-x,-y);blade();c.restore();
  }else blade();
  // Repaint just the knuckles over the hilt, leaving the crossguard exposed.
  c.save();c.beginPath();c.ellipse(x,y,5.2,5.3,angle,0,tau);c.clip();
  c.drawImage(face,f.left,-f.height,f.width*f.scale,f.height);
  c.restore();
 }
 c.restore();return pose;
}
