import * as T from 'three';
import {collections} from './collections-data.mjs?v=turntable1';
import {addFittings} from './studio-fittings.mjs?v=20261227-studio2';

// One small, mipmapped tile for the room. R contains broad mottling, G individual
// fibres, B fine dust. Different cuts of the same stock share this single sampler.
function stock(){
 const n=256,data=new Uint8Array(n*n*4);
 let seed=2819;
 for(let i=0;i<data.length;i+=4){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  data[i+2]=seed>>>24;data[i+3]=255;
 }
 const noise=(x,y)=>data[4*((x&255)+((y&255)<<8))+2];
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  let sum=0;
  for(let step=32;step>=2;step>>=1){
   const a=x&-step,b=y&-step;
   let u=(x-a)/step,v=(y-b)/step;
   u*=u*(3-2*u);v*=v*(3-2*v);
   sum+=((noise(a,b)*(1-u)+noise(a+step,b)*u)*(1-v)+
    (noise(a,b+step)*(1-u)+noise(a+step,b+step)*u)*v)*(step+4);
  }
  data[i]=sum/82;
  data[i+1]=(noise(x-2,y)+noise(x-1,y)*2+3*noise(x,y)+noise(x+1,y)*2+noise(x+2,y))/9;
 }
 if(typeof document!=='undefined')imprint(data,n);
 const map=new T.DataTexture(data,n,n,T.RGBAFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}

// One compact atlas of the actual collection. A single-channel mask in the
// stock tile keeps spine lettering in the room's existing material batches.
function imprint(data,n){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=n;
 const pen=canvas.getContext('2d');
 if(!pen)return;
 pen.fillStyle='white';pen.textAlign='center';pen.textBaseline='middle';
 for(const [i,book] of collections.books.entries()){
  pen.font=i%3===0?'bold 14px Georgia':'600 13px Helvetica, sans-serif';
  pen.fillText(book.title.split(':')[0],n/2,(i+.5)*16,224);
 }
 const mask=pen.getImageData(0,0,n,n).data;
 for(let i=3;i<mask.length;i+=4)data[i]=mask[i];
}

// Cut the desktop along its actual long axis. The grain continues over the
// bevel. Cabinet doors use vertical veneer, unlike the solid shelf above them.
const timber=`
 vec2 board=p.xz;float thickness=p.y;
 if(p.x>-.5 && p.z>-.5){
  vec2 d=p.xz-vec2(.55,.77);
  board=vec2(dot(d,vec2(.64279,.76604)),dot(d,vec2(-.76604,.64279)));
 }else if(p.x< -3.3){
  board=vec2(p.y,p.z);thickness=p.x;
 }else if(n.y<.60){
  board=(p.y<.824)?vec2(p.y,n.z>n.x?p.x:p.z):vec2(p.x,p.y);
  thickness=p.z;
 }
 float strip=floor((board.y+.44)*5.);
 vec2 q=board+vec2(.37*strip,1.03*strip);
 float warp=texture2D(stockTex,q*vec2(.33,1.24)).r;
 float ripple=texture2D(stockTex,q*vec2(.94,4.)).r;
 float grain=q.y+.038*(warp-.5)+.003*(ripple-.5)+.38*thickness;
 float ring=grain*465.+4.*sin(grain*71.+warp*5.);
 float wave=sin(ring)*max(0.,1.-.26*fwidth(ring));
 vec3 fine=texture2D(stockTex,vec2(1.45*q.x,3.7*grain)).rgb;
 float vein=texture2D(stockTex,vec2(.55*q.x,10.*grain)).r;
 float cut=texture2D(stockTex,vec2(.24*q.x,2.15*grain)).r;
 float knots=.28*(warp-.5)+.54*(cut-.5)+.23*(vein-.5)+.24*(fine.g-.5)+.065*wave;
 float figure=clamp(.52+knots*1.9,.04,.96);
 vec3 wood=mix(vec3(.048,.016,.008),vec3(.224,.102,.043),figure);
 diffuseColor.rgb=wood*(.96+.14*(ripple-.5));
 roughnessFactor=clamp(.47-.19*(figure-.5)+.07*(fine.g-.5),.36,.66);
 normal=normalize(normal+vec3(dFdx(knots),dFdy(knots),0.)*.16);
 // An inset leather pad follows the desk's cut instead of hovering above it.
 if(p.y>.811 && p.y<.814 && p.x>-.40 && p.z>-.35 && n.y>.80){
   vec2 hide=board-vec2(-.036,-.19);
   vec2 q=abs(hide)-vec2(.389,.187);
   float edge=length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.023;
   float aa=max(.00035,fwidth(edge));
   float inlay=1.-smoothstep(-aa,aa,edge);
   float seam=(1.-smoothstep(.0006,.0011+aa,abs(edge+.007)))*min(1.,.0012/aa);
   float along=q.x>q.y?hide.y:hide.x;
   float stitch=smoothstep(.09,.25,abs(fract(along*172.)-.5));
   vec3 leather=vec3(.021,.035,.036)*(.78+.44*fine.b+.28*(warp-.5));
   leather+=vec3(.27,.154,.074)*seam*stitch;
   leather*=.65+.35*smoothstep(.0,.003,-edge);
   diffuseColor.rgb=mix(diffuseColor.rgb,leather,inlay);
   roughnessFactor=mix(roughnessFactor,.76+.11*(fine.g-.5),inlay);
 }
`;
const wool=`
 vec2 st=vec2(p.x+p.z*.63,p.y);
 if(p.y<.028)st=p.xz;
 vec3 nap=texture2D(stockTex,st*1.6).rgb;
 float twill=abs(fract(st.x*34.)-.5);
 float thread=(twill+st.y*33.)*12.566;
 float yarn=cos(thread)*(1.-smoothstep(.7,3.,fwidth(thread)));
 if(p.y<.028){
  vec2 edge=vec2(1.45,1.075)-abs(p.xz-vec2(.25,1.));
  float seam=min(edge.x,edge.y);
  float binding=1.-smoothstep(.045,.051,seam);
  float fleck=texture2D(stockTex,st*vec2(2.,4.)).g;
  diffuseColor.rgb=mix(vec3(.032,.047,.054),vec3(.104,.103,.089),binding);
  diffuseColor.rgb*=1.+.24*(nap.r-.5)+.46*(nap.b-.5)+.42*(fleck-.5)+.14*yarn;
 }else{
  diffuseColor.rgb=vec3(.021,.029,.035)*(1.+.62*(nap.b-.5)+.23*yarn);
 }
 roughnessFactor=.92;
`;

// Mineral surfaces share their grain scale across mesh boundaries.
const stone=`
 vec2 st=p.xz;
 vec3 aggregate=texture2D(stockTex,st*.96).rgb;
 float haze=texture2D(stockTex,st*.333+.18*aggregate.r).r;
 if(p.y<.01){
  float tile=texture2D(stockTex,floor(st/.82)*.373).r;
  float vein=1.-smoothstep(.0,.055,abs(haze+.14*aggregate.r-.44));
  diffuseColor.rgb*=vec3(1.12,1.07,1.02)*(.99+.17*(tile-.5)+.28*(haze-.5)+.15*(aggregate.r-.5)+.23*(aggregate.b-.5)+.046*vein);
  roughnessFactor=clamp(.65+.14*(aggregate.r-.5),.5,.79);
 }else if(p.y>.80){
  // Slip-cast planters, with a small foot and wheel-thrown fluting.
  vec3 base=p.x>2.?vec3(2.99,.875,-1.95):p.z<0.?vec3(-.89,2.41,-2.1):vec3(-.02,.817,.17);
  vec3 d=p-base;
  float a=atan(d.x,d.z)*52.;
  float flute=sin(a)*(1.-smoothstep(1.,4.,fwidth(a)));
  float coarse=texture2D(stockTex,vec2(d.x+d.z,d.y)*2.7).b;
  diffuseColor.rgb=vec3(.218,.178,.133)*(1.+.17*flute+.28*(coarse-.5)+.24*(aggregate.r-.5));
  roughnessFactor=.72;
 }
`;
const pots=`
 if(p.y>.80){
  vec3 base=p.x>2.?vec3(2.99,.875,-1.95):p.z<0.?vec3(-.89,2.41,-2.1):vec3(-.02,.817,.17);
  vec3 d=p-base;
  vec3 tint=diffuseColor.rgb*vec3(.45,.39,.36);
  outgoingLight=mix(outgoingLight,tint,.31)*(.58+.42*smoothstep(.0,.065,d.y));
  outgoingLight*=1.-.34*smoothstep(.175,.206,d.y);
 }
`;
const limewash=`
 vec2 st=n.x>.7?p.zy:p.xy;
 vec3 clay=texture2D(stockTex,st*vec2(.8,.55)).rgb;
 float w=texture2D(stockTex,st*.385+clay.r*.09).r;
 diffuseColor.rgb*=1.+.16*(w-.5)+.115*(clay.r-.5)+.22*(clay.b-.5);
`;
const linen=`
 vec2 delta=p.xz-vec2(-2.6,1.48);
 float u=atan(delta.x,delta.y)*.159155;
 vec3 weave=texture2D(stockTex,vec2(u,p.y*1.7)).rgb;
 float h=p.y-1.12;
 float rib=cos(u*552.92)*(1.-smoothstep(1.,3.,fwidth(u)*553.));
 float light=.66+.36*sin(h*10.1);
 float hems=1.-smoothstep(.004,.009,min(h,.31-h));
 vec3 fabric=mix(vec3(1.35,.632,.214),vec3(.92,.728,.496),bakedMix);
 float cap=1.-smoothstep(.110,.115,length(delta));
 vec3 canvas=fabric*light*(1.+.34*(weave.g-.5)+.19*(weave.b-.5)+.064*rib-.38*hems);
 outgoingLight=mix(canvas,fabric*mix(1.62,.72,bakedMix)*(1.05-3.*length(delta)),cap);
`;
// The packed library combines all three shelves by material. Undo the nine
// rolls from build-room.py (seed 23) about each volume's original centre.
// Height in metres, roll in degrees. Other books have a 30 mm half-width.
const tilted=[
 [[.262781,-4],[.314260,5],[.334866,5]],
 [[.226229,5],[.319144,-4],[.246011,-4]],
 [[.294553,3],[.291151,-4],[.343467,3]]
].map(row=>row.map(([height,angle])=>{
 const a=T.MathUtils.degToRad(angle);
 return {pivot:height/2,c:Math.cos(a),s:Math.sin(a)};
}));

// Put long titles on tall bindings and reserve the shortest books for
// the single-word editions. Indices refer to collections.books.
const editions=[
 0,7,2,3,1,5,6,9,4,14,10,13,
 9,11,10,8,4,12,13,14,3,0,7,1,
 14,2,12,6,11,9,4,5,0,8,3,10
];

function alignLibrary(room){
 const point=new T.Vector3(),inverse=new T.Matrix4();
 for(const name of ['library_books','book_01']){
  const group=room.getObjectByName(name);
  if(!group)continue;
  group.updateWorldMatrix(true,true);
  group.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const g=mesh.geometry,{position,normal}=g.attributes;
   const cloth=mesh.material.name.startsWith('Book cloth');
   const binding=cloth?new T.BufferAttribute(new Float32Array(position.count*4),4):null;
   const heights=new Float32Array(36);
   inverse.copy(mesh.matrixWorld).invert();
   for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    const row=Math.floor((point.y-1)/.69),base=1.026+.69*row;
    const slot=(point.x+2.68)/.072,k=Math.round((slot-3)/4);
    // A tilted corner can cross the half-pitch, but never reaches its neighbour.
    const col=k>=0&&Math.abs(slot-(4*k+3))<.58?4*k+3:Math.round(slot);
    const x=-2.68+col*.072,roll=col===4*k+3&&tilted[row]?.[k];
    if(roll){
     const {pivot,c,s}=roll,dx=point.x-x,dy=point.y-base-pivot;
     point.x=x+c*dx-s*dy;
     point.y=base+pivot+s*dx+c*dy;
     const nx=normal.getX(i),ny=normal.getY(i);
     normal.setXY(i,c*nx-s*ny,s*nx+c*ny);
    }
    if(binding){
     const id=row*12+col;
     heights[id]=Math.max(heights[id],point.y-base);
     binding.setXYZW(i,point.x-x,point.y-base,id,point.z);
    }
    if(roll){
     point.applyMatrix4(inverse);
     position.setXY(i,point.x,point.y);
    }
   }
   position.needsUpdate=normal.needsUpdate=true;
   g.computeBoundingBox();g.computeBoundingSphere();
   if(!binding)return;
   // Centre type between the two physical binding seams. The coordinates
   // travel with the pull-out volume, including while it is turned.
   for(let i=0;i<binding.count;i++){
    const id=binding.getZ(i),height=heights[id];
    const span=Math.min(.24,height-.124);
    binding.setX(i,binding.getX(i)/T.MathUtils.clamp(span*.088,.014,.019));
    binding.setY(i,.5+(binding.getY(i)-height*.5-.001)/span);
    binding.setZ(i,editions[id]);
   }
   g.setAttribute('binding',binding);
  });
 }
}

const spines=`
 float offset=abs(vBinding.x),number=vBinding.z;
 float face=smoothstep(-1.975,-1.972,vBinding.w);
 float im=texture2D(stockTex,vec2(.17+number*.27,.51)).r;
 vec2 position=vec2(vBinding.y,(number+.5+vBinding.x)/16.);
 float ink=texture2D(stockTex,position).a*step(offset,.482)*step(.0,position.x)*step(position.x,1.);
 float linen=smoothstep(.46,.64,im);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.083,.044),max(0.,sin(number*7.24))*.5);
 diffuseColor.rgb*=.83+.22*linen;
 diffuseColor.rgb*=1.-.25*smoothstep(1.,1.62,offset)*face;
 float foil=face*ink;
 diffuseColor.rgb*=.66+.59*im;
 vec3 typeColor=mix(vec3(.78,.57,.30),vec3(.035,.018,.008),step(.165,diffuseColor.g));
 diffuseColor.rgb=mix(diffuseColor.rgb,typeColor,foil);
 roughnessFactor=mix(.84,.34,foil);
`;
const metal=`
 vec3 grain=texture2D(stockTex,vec2(p.x+p.z,p.y)*vec2(1.2,5.)).rgb;
 roughnessFactor=clamp(roughnessFactor+.16*(grain.g-.5),.23,.53);
 diffuseColor.rgb*=1.+.1*(grain.b-.5);
`;
const graphite=`
 // The model uses black, raised strips for the floor joints. Match the grout
 // to the tile and let the bevel carry the shadow instead of outlining it.
 if(p.y<.002){
  outgoingLight=mix(outgoingLight,vec3(.039,.038,.038),.66);
 }else if(p.y>1.025 && p.z>.54 && p.z<1.22 && p.x>.265 && p.x<.55){
  outgoingLight+=vec3(.009,.012,.015)*smoothstep(1.08,1.49,p.y);
 }
`;
const swatches={
 'Walnut':[timber,''],
 'Honed charcoal':[stone,pots],
 'Chair woven':[wool,''],
 'Graphite mineral':[limewash,''],
 'Parchment linen':['',linen],
 // Keep the type legible directly under the middle shelf's strip light.
 'Book cloth':[spines,'if(p.y>1.70 && p.y<2.30)outgoingLight*=mix(.22,1.,bakedMix);'],
 'Powder coated':[metal,graphite],
 'Brushed warm':[metal,'']
};

// Keep the curved back and frame. The cushion and its support are packed
// into two different indexed meshes. Only these parts cross 1.12 m in
// either room asset. Drop their faces without touching the baked UVs.
function lowBackChair(room){
 const chair=room.getObjectByName('chair');
 if(!chair)return;
 chair.updateWorldMatrix(true,true);
 const v=new T.Vector3();
 chair.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const g=mesh.geometry;
  if(!g.index)return;
  const pos=g.attributes.position,indices=g.index.array;
  const high=new Uint8Array(pos.count);
  for(let i=0;i<pos.count;i++){
   high[i]=v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).y>1.12;
  }
  if(!high.includes(1))return;
  const keep=[];
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   if(!high[a]&&!high[b]&&!high[c])keep.push(a,b,c);
  }
  g.setIndex(keep);
 });
}

export function finishInterior(scene,room,{mobile,day={value:1}}){
 alignLibrary(room);
 lowBackChair(room);
 const tile=stock(),seen=new Set();
 tile.anisotropy=mobile?1:2;
 room.traverse(mesh=>{
  if(!mesh.isMesh)return;
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   const spine=!!mesh.geometry.attributes.binding;
   if(seen.has(mat)||(!mat.lightMap&&!spine))continue;
   seen.add(mat);
   const key=Object.keys(swatches).find(k=>mat.name.startsWith(k));
   if(!key||(key==='Book cloth'&&!spine))continue;
   const [before,after]=swatches[key];
   // Keep the baked indirect light intact, including on the adjusted books.
   const patch=mat.onBeforeCompile,program=mat.customProgramCacheKey();
   mat.onBeforeCompile=function(shader,renderer){
    patch.call(this,shader,renderer);
    shader.uniforms.stockTex={value:tile};
    if(spine){
     shader.vertexShader='attribute vec4 binding; varying vec4 vBinding;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBinding=binding;');
     shader.fragmentShader='varying vec4 vBinding;\n'+shader.fragmentShader;
    }
    if(!shader.vertexShader.includes('varying vec3 studioPosition;')){
     shader.vertexShader='varying vec3 studioPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nstudioPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
     shader.fragmentShader='varying vec3 studioPosition;\n'+shader.fragmentShader;
    }
    shader.fragmentShader='uniform sampler2D stockTex;\n'+shader.fragmentShader
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     {vec3 p=studioPosition;vec3 n=abs(inverseTransformDirection(normal,viewMatrix));${before}}`)
     .replace('#include <opaque_fragment>',`{vec3 p=studioPosition;${mat.lightMap?after:''}}
     #include <opaque_fragment>`);
   };
   mat.customProgramCacheKey=()=>program+'-finish-'+key;
  }
 });
 addFittings(scene,room,mobile,day);
}
