import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Small details share geometry batches by finish. Positions are metres in the
// measured room. Keep the monitor in its own batch so the entire back is clickable.
export function batch(scene,name,options){
 const parts=[];
 function add(g,hex){
  const shape=g.index?g.toNonIndexed():g;
  shape.deleteAttribute('uv');
  if(hex!==undefined){
   const c=new T.Color(hex),rgb=new T.BufferAttribute(new Float32Array(shape.attributes.position.count*3),3);
   for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,c.r,c.g,c.b);
   shape.setAttribute('color',rgb);
  }
  parts.push(shape);
 }
 function build(){
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,...options}));
  mesh.name=name;mesh.receiveShadow=true;
  scene.add(mesh);
  return mesh;
 }
 return {add,build};
}

function chassis(scene,mobile,day){
 const shell=batch(scene,'monitor_back',{roughness:.36,metalness:.67,envMapIntensity:.65});
 const panel=new RoundedBoxGeometry(.675,.433,.018,mobile?1:2,.0085);
 shell.add(panel,0x606568);
 shell.add(new RoundedBoxGeometry(.094,.099,.013,1,.006).translate(0,-.096,.012),0x2b2e32);
 // Concentric steps on the back of the aluminium shell. The inner rim
 // is a light guide, and the centre plate is recessed behind the bezel.
 const metal=0x989183,ink=0x222e34;
 const profile=[[.127,.009],[.124,.013],[.119,.015],[.112,.019],[.108,.022],
  [.103,.023],[.098,.021],[.091,.020],[.083,.019],[.076,.021],[.074,.022],[0,.022]];
 const hub=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),mobile?32:52);
 shell.add(hub.rotateX(Math.PI/2).translate(0,.026,0),ink);
 for(const [radius,y,colour] of [[.124,.013,metal],[.078,.022,0xbb945e]]){
  shell.add(new T.TorusGeometry(radius,.0018,4,mobile?28:48).translate(0,.026,y),colour);
 }
 // Machine a single continuous slot band in the shader. Keep the physical
 // switch, edge reveal and support hardware on this same pickable batch.
 for(const side of [-1,1]){
  shell.add(new T.BoxGeometry(.59,.002,.002).translate(0,side*.205,.009),metal);
  shell.add(new T.BoxGeometry(.002,.378,.002).translate(side*.326,0,.009),metal);
 }
 shell.add(new RoundedBoxGeometry(.089,.041,.022,1,.007).translate(0,-.105,.024),metal);
 shell.add(new T.CylinderGeometry(.025,.025,.109,16).rotateZ(Math.PI/2).translate(0,-.11,.035),ink);
 for(const sign of [-1,1]){
  shell.add(new T.CylinderGeometry(.017,.017,.004,16).rotateZ(Math.PI/2).translate(sign*.055,-.11,.035),0xc99457);
 }
 // The top-centre sensor and metal reveal sit on the glass side, on
 // the same pickable shell as the rear vents.
 function face(g,hex){
  shell.add(g.rotateY(Math.PI).translate(0,0,-.0476),hex);
 }
 for(const sign of [-1,1]){
  face(new T.BoxGeometry(.644,.0019,.0011).translate(0,sign*.2012,0),0x69716f);
  face(new T.BoxGeometry(.0019,.404,.0011).translate(sign*.3211,0,0),0x69716f);
 }
 face(new T.CylinderGeometry(.006,.006,.0014,18).rotateX(Math.PI/2).translate(0,.2124,.0006),0x050508);
 face(new T.TorusGeometry(.0048,.00072,5,18).translate(0,.2124,.0013),0x686358);
 face(new T.CircleGeometry(.003,16).translate(0,.2124,.0014),0x283949);
 face(new T.BoxGeometry(.012,.0019,.0012).translate(.281,-.211,.0007),0xdce8ee);
 const monitor=shell.build();
 monitor.userData.item='work';
 monitor.rotation.y=-70*Math.PI/180;
 monitor.position.set(.386,1.25,.886);
 monitor.material.onBeforeCompile=s=>{
  s.uniforms.chassisDay=day;
  s.vertexShader='varying vec3 chassis;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nchassis=position;');
  s.fragmentShader='varying vec3 chassis; uniform float chassisDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(chassis.z>.006){
      vec2 p=chassis.xy;
      float window=smoothstep(-.18,.21,p.y-.28*p.x);
      float brush=sin(1372.*p.y)*.04*(1.-smoothstep(.001,.003,fwidth(p.y)));
      outgoingLight=outgoingLight*(.81+brush)+vec3(.024,.04,.06)*window;
      vec2 point=p-vec2(0.,.026);
      float r=length(point);
      float aa=max(fwidth(r),.001);
      vec3 ice=mix(vec3(.082,.63,1.1),vec3(.035,.22,.31),chassisDay);
      float gap=abs(r-.093);
      float ring=(1.-smoothstep(.002,.002+aa,gap))*min(1.,.005/aa);
      float beam=.12/(1.+pow(gap*52.,2.));
      float arc=smoothstep(-.092,-.077,point.y);
      outgoingLight+=ice*(1.95*ring+beam)*arc;
      if(r<.079){
       float radial=point.x*point.y/max(.00001,r*r);
       outgoingLight+=vec3(.08,.104,.127)*(.5+radial);
      }
      vec2 vent=abs(vec2(abs(p.x)-.171,p.y-.179));
      float slots=1.-smoothstep(.001,.001+aa*.48,abs(mod(p.x,.013)-.0065));
      float band=1.-smoothstep(.009,.011,max(vent.x-.113,vent.y));
      outgoingLight*=1.-band*mix(slots,.37,smoothstep(.006,.016,aa))*.9;
    }
    #include <opaque_fragment>`);
 };
 monitor.material.customProgramCacheKey=()=>'aluminium-hub';
}

// Each leaf has a bent petiole, a raised vein and two curled sides.
// The sill plant stands upright, and two vines trail over the shelf lip.
function foliage(batch,x,base,z,height,mobile){
 const pos=[],rgb=[],indices=[];
 const shelf=z<0&&x<0,tall=height>.6;
 const origin=new T.Vector3(x,base,z);
 const up=new T.Vector3(0,1,0);
 function stem(start,end,r){
  const v=end.clone().sub(start);
  const g=new T.CylinderGeometry(r,r*1.28,v.length(),5,1,true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()));
  batch.add(g.translate(...start.clone().lerp(end,.5).toArray()),0x576739);
 }
 function blade(root,axis,side,k,width){
  const first=pos.length/3,segments=mobile?6:9;
  const green=new T.Color(0x105043).lerp(new T.Color(0x83a347),.38+.36*Math.sin(k*2.4));
  const normal=side.clone().cross(axis).normalize();
  const rise=axis.length()*(.21+.08*Math.sin(k));
  const cols=mobile?3:5;
  for(let i=0;i<=segments;i++){
   const t=i/segments,arc=Math.sin(Math.PI*t);
   const mid=root.clone().addScaledVector(axis,t).addScaledVector(normal,arc*rise);
   const w=width*Math.pow(Math.max(.0001,arc),.72)*(1.28-.65*t);
   for(let j=0;j<cols;j++){
    const u=2*j/(cols-1)-1;
    const fold=.24*u*Math.sin(k*3.9+t*2.1)-.16*Math.abs(u)-.21*u*u;
    const v=mid.clone().addScaledVector(side,w*u).addScaledVector(normal,w*fold);
    pos.push(v.x,v.y,v.z);
    const shade=(.51+.52*t+.17*arc)*(u===0?1.43:u>0?.93:.72);
    rgb.push(green.r*shade,green.g*shade,green.b*shade);
   }
   if(i===0)continue;
   const a=first+(i-1)*cols;
   for(let j=a;j<a+cols-1;j++)indices.push(j,j+1,j+cols,j+1,j+cols+1,j+cols);
  }
 }
 const count=tall?19:shelf?11:16;
 for(let k=0;k<count;k++){
  const phi=k*2.39996+height*6,t=(k+.5)/count;
  const u=new T.Vector3(Math.cos(phi),0,Math.sin(phi));
  const side=new T.Vector3(-u.z,0,u.x);
  const scale=.94+.17*Math.sin(3.4*k);
  const start=origin.clone().addScaledVector(u,.046);
  const root=start.clone().addScaledVector(u,(.091-.106*t)*scale);
  root.y+=height*(.17+.56*t);
  const end=u.clone().multiplyScalar((.172-.089*t)*(tall?1.4:1)*scale);
  end.y=height*(t*.62-.28);
  const elbow=start.clone().lerp(root,.55).addScaledVector(side,.016*scale);
  stem(start,elbow,.0032);stem(elbow,root,.0023);
  blade(root,end,side,k,(tall?.068:.053)*scale);
 }
 if(shelf)for(const sign of [-1,1]){
  let from=origin.clone().addScaledVector(up,.013);
  const turn=from.clone().add(new T.Vector3(sign*.057,.012,.133));
  stem(from,turn,.0025);
  from=turn;
  for(let i=0;i<(sign>0?12:7);i++){
   const to=new T.Vector3(x+sign*(.108+.018*Math.sin(i*.81)),base+.003-.043*i,z+.252);
   stem(from,to,.0024);
   const side=i%2?1:-1;
   blade(to,new T.Vector3(side*.066,-.085,.03),new T.Vector3(.79,side*.61,0),i,.037);
   from=to;
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(indices);g.computeVertexNormals();
 batch.add(g);
}

export function addFittings(scene,room,mobile,day){
 const count=mobile?24:36;
 // Discard the packed black twigs and leaves on both quantized room variants.
 for(const name of ['Desk_plant','Window_plant','Shelf_plant']){
  const old=[];
  room.getObjectByName(name)?.traverse(o=>{
   if(o.isMesh&&!o.material.name.startsWith('Honed charcoal'))old.push(o);
  });
  for(const part of old)part.removeFromParent();
 }
 const trim=batch(scene,'Champagne nickel and spun brass',{metalness:.81,roughness:.32,envMapIntensity:.63});
 const crockery=batch(scene,'Glazed stoneware',{roughness:.27,metalness:.06,envMapIntensity:.56});
 const plants=batch(scene,'Planter foliage',{side:T.DoubleSide,roughness:.81,envMapIntensity:.22});
 function ring(r,t,x,y,z,hex){
  trim.add(new T.TorusGeometry(r,t,5,count).rotateX(Math.PI/2).translate(x,y,z),hex);
 }
 function lathe(x,y,z,section,hex){
  crockery.add(new T.LatheGeometry(section.map(p=>new T.Vector2(...p)),count).translate(x,y,z),hex);
 }

 // A hollow extension over the packed cup. The old cap sits underneath the
 // liquid, so both the lip and the recessed meniscus work from high angles.
 const x=1.18,z=1.0005;
 lathe(x,.814,z,[[.034,0],[.0405,.006],[.041,.12],[.0408,.127],[.0398,.128],[.0375,.128],[.036,.126],[.036,.11]],0x32383a);
 lathe(x,.814,z,[[.0366,.114],[.034,.1125],[.001,.1125],[0,.1125]],0x2c1408);
 ring(.039,.00125,x,.9418,z,0xd8bf94);
 ring(.041,.0008,x,.834,z,0xb2824d);
 // The ceramic planters have a foot, a rolled rim and a recessed earth line.
 for(const [cx,top,cz,h] of [[-.0195,1.027,.1705,.28],[-.89,2.62,-2.10,.37],[2.99,1.085,-1.95,.85]]){
  lathe(cx,top,cz,[[.130,-.009],[.132,.004],[.131,.014],[.128,.016],[.12,.016],[.118,.013],[.118,0]],0xb6a384);
  plants.add(new T.CircleGeometry(.119,count).rotateX(-Math.PI/2).translate(cx,top+.002,cz),0x281d14);
  ring(.13,.002,cx,top-.197,cz,0x967049);
  foliage(plants,cx,top,cz,h,mobile);
 }
 // The drum shade has a separate translucent diffuser and two rolled seams.
 const gold=0xc39152;
 for(const y of [1.124,1.426])ring(.115,.0029,-2.6,y,1.48,gold);
 ring(.096,.0026,-2.60,.883,1.48,gold);
 ring(.017,.003,-2.6,.894,1.48,gold);
 ring(.083,.0028,2.67,.916,-1.9,gold);
 // Seat the camera on the credenza, clear of the portrait silhouette.
 const camera=room.getObjectByName('camera_prop');
 if(camera){
  camera.position.x+=.59;
  camera.position.y-=.015;
  trim.add(new T.TorusGeometry(.045,.0018,6,count).translate(2.34,.95,-1.665),0xcbb18f);
 }
 // Inset finger pulls on the window cabinet and a fine shelf lip.
 for(const cx of [1.48,2.1,2.72]){
  trim.add(new RoundedBoxGeometry(.117,.009,.013,1,.003).translate(cx,.725,-1.59),0x937251);
 }
 for(const h of [1,1.69,2.38]){
  trim.add(new T.BoxGeometry(2.328,.004,.004).translate(-1.65,h-.016,-1.893),0xad7848);
 }
 trim.build();crockery.build();
 const leaves=plants.build();
 leaves.castShadow=true;
 leaves.material.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float translucency=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight+=vColor.rgb*(.11+.21*translucency);
   #include <opaque_fragment>`);
 };
 leaves.material.customProgramCacheKey=()=>'waxy-leaves';
 if(room.getObjectByName('monitor_screen'))chassis(scene,mobile,day);
}

// Two finishes for the listening stand and one for the porcelain study and
// horizontal books. Dimensions are metres. All the pieces stay in world space.
export function addShelfObjects(scene,mobile){
 const satin=batch(scene,'Headphones · anodized yokes',{metalness:.7,roughness:.31,envMapIntensity:.87});
 const soft=batch(scene,'Headphones · padded band',{roughness:.61,envMapIntensity:.39});
 const china=batch(scene,'Porcelain study and monographs',{roughness:.34,envMapIntensity:.51});
 const gold=0xc59659,ink=0x1c2023,pad=0x363032,walnut=0x69341e;
 const seg=mobile?20:32,sides=mobile?6:10;
 const pivot=new T.Vector3(-1.22,1.025,-2.094);
 const local=(g)=>g.rotateY(-.44).translate(...pivot.toArray());
 function metal(g,colour){satin.add(local(g),colour);}
 function leather(g,colour){soft.add(local(g),colour);}
 function disc(rt,rb,h,y,colour){
  metal(new T.CylinderGeometry(rt,rb,h,seg).translate(0,y,0),colour);
 }
 function line(path,radius,steps=18){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  return new T.TubeGeometry(curve,steps,radius,sides,false);
 }
 // The stand has a stepped metal foot and a turned walnut saddle set under
 // a padded headband. Split rails terminate on each of the swivel hinges.
 disc(.125,.128,.014,.007,ink);
 disc(.122,.125,.004,.016,gold);
 disc(.106,.121,.009,.022,0x403933);
 disc(.025,.036,.016,.034,gold);
 disc(.008,.009,.35,.211,0xa79783);
 leather(new RoundedBoxGeometry(.102,.026,.079,1,.012).translate(0,.383,0),walnut);
 for(const z of [-.025,.025]){
  metal(line([[-.135,.242,z],[-.124,.363,z],[-.072,.423,z],[0,.441,z],[.072,.423,z],[.124,.363,z],[.135,.242,z]],.004,mobile?18:32),gold);
 }
 leather(line([[-.119,.341,0],[-.082,.398,0],[0,.417,0],[.082,.398,0],[.119,.341,0]],.022,seg).scale(1,.998,1.59),pad);
 for(const side of [-1,1]){
  // Cup axis runs left/right. Cant the cushions inwards at the jaw.
  function cup(g,x){
   return g.rotateY(side*Math.PI/2).translate(side*x,0,0).rotateZ(side*.19).translate(side*.108,.201,0);
  }
  function housing(r1,r2,x,len,colour){
   const g=new T.CylinderGeometry(r1,r2,len,seg).rotateX(Math.PI/2).scale(.88,1.13,1.);
   metal(cup(g,x),colour);
  }
  housing(.074,.07,0,.039,ink);
  housing(.072,.074,.021,.005,gold);
  housing(.057,.072,.03,.014,0x644334);
  housing(.055,.056,.038,.004,0x2c2e2d);
  housing(.027,.031,.042,.004,0xa47d4e);
  housing(.023,.024,.045,.004,0x353332);
  leather(cup(new T.TorusGeometry(.053,.018,sides,seg).scale(.90,1.16,1.),-.029),pad);
  leather(cup(new T.TorusGeometry(.052,.002,5,seg).scale(.90,1.16,1.),-.046),0x805645);
  const x=.133*side;
  metal(line([[x,.204,-.067],[x,.271,-.061],[x,.304,0],[x,.271,.061],[x,.204,.067]],.005,mobile?12:20),0xb19879);
  metal(new RoundedBoxGeometry(.02,.042,.068,1,.007).translate(x,.316,0),ink);
  for(const z of [-.065,.065])metal(new T.SphereGeometry(.011,10,6).translate(x,.21,z),gold);
 }
 for(const mesh of [satin.build(),soft.build()]){
  mesh.userData.item='music';mesh.castShadow=true;
 }
 // Continuous trefoil in warm white porcelain. The swept tube curves,
 // twisting between light and shade. Ease it down until it rests on its plinth.
 const points=[];
 for(let i=0;i<60;i++){
  const t=i*Math.PI/30;
  points.push(new T.Vector3(.071*(Math.sin(t)+2*Math.sin(2*t)),.069*(Math.cos(t)-2*Math.cos(2*t)),.071*Math.sin(3*t)));
 }
 const form=new T.TubeGeometry(new T.CatmullRomCurve3(points,true),mobile?60:108,.037,mobile?10:16,true);
 form.rotateY(-.31).rotateZ(.12);form.computeBoundingBox();
 form.translate(-1.49,2.452-form.boundingBox.min.y,-2.111);
 china.add(form,0xefe3c7);
 china.add(new RoundedBoxGeometry(.38,.039,.21,1,.006).translate(-1.49,2.424,-2.112),0x353130);
 china.add(new T.BoxGeometry(.37,.008,.2).translate(-1.49,2.448,-2.112),gold);
 let y=1.715;
 for(const [w,h,angle,cover] of [[.345,.048,.025,0x2d4042],[.34,.037,-.10,0xb06039],[.305,.044,.064,0xe2d1ac]]){
  const slab=(width,height,depth,dy,dz,hex,dx=0)=>{
   china.add(new T.BoxGeometry(width,height,depth).translate(dx,y+dy,dz).rotateY(angle).translate(-1.603,0,-2.088),hex);
  };
  slab(w-.012,h-.005,.206,h/2,-.006,0xc8b99f);
  for(const v of [.002,h-.002])slab(w,.004,.228,v,0,cover);
  slab(w,h,.009,h/2,.111,cover);
  for(const side of [-1,1])slab(.003,h-.007,.001,h/2,.116,0xd8b785,side*(w/2-.024));
  slab(w*.36,.004,.001,h/2,.116,cover===0xe2d1ac?ink:0xeabf89);
  y+=h;
 }
 const study=china.build();
 study.castShadow=true;study.userData.item='books';
}

// A recessed print, linen mat, inner brass edge and anti-reflective glazing.
// Keep the aspect ratio of the photographer's original in one pass per frame.
export function hangPrint(scene,texture,z){
 texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=4;
 const ratio=texture.image.width/texture.image.height;
 const w=Math.min(.598,1.027*ratio);
 const mat=new T.MeshStandardMaterial({map:texture,roughness:.48,envMapIntensity:.19});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.printSize={value:new T.Vector2(w,w/ratio)};
  shader.fragmentShader='uniform vec2 printSize;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 frame=(vMapUv-.5)*vec2(.682,1.12);
    vec2 border=vec2(.341,.56)-abs(frame);
    vec2 edge=abs(frame)-.5*printSize;
    float gap=max(edge.x,edge.y);
    float outer=min(border.x,border.y);
    float aa=max(.0005,fwidth(gap));
    float keyline=1.-smoothstep(.0009,.001+aa,abs(gap-.006));
    float overlap=smoothstep(-aa,aa,gap);
    vec3 paper=mix(vec3(.41,.38,.324),vec3(.58,.55,.493),smoothstep(.0,.033,outer));
    paper*=.88+.12*smoothstep(.0,.005,gap);
    vec3 colour=texture2D(map,frame/printSize+.5).rgb;
    colour*=.71+.29*smoothstep(.0,.008,-gap);
    diffuseColor.rgb=mix(colour,mix(paper,vec3(.16,.104,.054),keyline),overlap);
    diffuseColor.rgb*=.33+.67*smoothstep(.001,.01,outer);
   `)
   .replace('#include <opaque_fragment>',`
    vec3 view=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 r=reflect(-view,vec3(1.,0.,0.));
    float t=5.44/max(.02,r.x);
    vec2 windowPos=vec2(frame.y+1.96,-frame.x)+r.yz*t;
    vec2 edgeWindow=abs(windowPos-vec2(2.1,-1.67))-vec2(1.52,1.17);
    float reflection=1.-smoothstep(-.23,.23,max(edgeWindow.x,edgeWindow.y));
    float gloss=1.-abs(view.x);
    outgoingLight+=vec3(.52,.69,1.)*(reflection*.038+gloss*gloss*.029);
    #include <opaque_fragment>`);
 };
 const art=new T.Mesh(new T.PlaneGeometry(.682,1.12),mat);
 art.name='photography_artwork';art.userData.item='photography';
 art.rotation.y=Math.PI/2;
 art.position.set(-3.44,1.96,z+.28);
 art.receiveShadow=true;scene.add(art);
}
