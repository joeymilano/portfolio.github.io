import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The GLBs use individually quantized geometry. Shade in metres, in the
// coordinate system of the whole machine, including its articulated parts.
function surface(material,frame,id,finish,vertex=''){
 const toLocal=frame.matrixWorld.clone().invert();
 material.onBeforeCompile=s=>{
  s.uniforms.toLocalMachine={value:toLocal};
  s.vertexShader='varying vec3 gearP;uniform mat4 toLocalMachine;\n'+s.vertexShader.replace(
   '#include <project_vertex>','#include <project_vertex>\ngearP=(toLocalMachine*modelMatrix*vec4(transformed,1.)).xyz;'+vertex);
  s.fragmentShader='varying vec3 gearP;\n'+s.fragmentShader.replace(
   '#include <opaque_fragment>',`{vec3 p=gearP; ${finish}}\n#include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>id;
}

// An actual pressing has bands of tracks, smoother run-out land and two
// anisotropic fans of reflected light. Fade the fine cut before it aliases.
const pressing=`
 vec2 d=p.xz-vec2(-.075,.012);
 float r=length(d);
 vec2 u=d/max(.00001,r);
 float dr=max(.0002,fwidth(r));
 float wave=r*2350.;
 float groove=sin(wave)*(.5+.5*cos(2.*wave))*(1.-smoothstep(.001,.004,dr));
 float gap=min(min(abs(r-.112),abs(r-.148)),abs(r-.182));
 float track=smoothstep(.001,.001+dr,gap)*smoothstep(.073,.075,r)*(1.-smoothstep(.206,.208,r));
 vec2 lightDir=normalize(cameraPosition.xz-vec2(-5.05,2.5));
 float arc=dot(u,lightDir);
 float side=dot(u,vec2(-lightDir.y,lightDir.x));
 vec3 cool=vec3(.23,.24,.27),warm=vec3(.49,.28,.115);
 vec3 tint=mix(cool,warm,smoothstep(.2,1.,arc));
 float broad=pow(abs(arc),13.)*.28+pow(abs(side),32.)*.25;
 float peak=pow(abs(arc),120.)*.38+pow(abs(side),240.)*.13;
 outgoingLight=outgoingLight*.36+vec3(.004,.005,.008);
 outgoingLight+=(broad+peak)*tint*(.49+.51*track)*(.82+.18*groove);
 outgoingLight+=track*(.009+.006*groove+.003*sin(560.*r));
 outgoingLight+=.048*(1.-smoothstep(.0001,dr,abs(r-.213)));
 if(r<.0625){
  // Printed vermilion paper with a pressed inner ring and a die-cut sun.
  vec3 ink=vec3(.92,.64,.32),paper=vec3(.65,.052,.015);
  float line=1.-smoothstep(.0002,.0002+dr,min(abs(r-.055),abs(r-.017)));
  float a=atan(u.x,u.y)+p.y;
  float rays=sin(a*18.);
  float corona=smoothstep(-.1,.3,rays)*smoothstep(.019,.021,r)*(1.-smoothstep(.042,.044,r));
  corona=max(corona,1.-smoothstep(.004,.006,length(vec2(sin(a),cos(a))*r-vec2(0.,.048))));
  float stock=.78+.22*clamp(length(outgoingLight),0.,1.);
  outgoingLight=mix(paper,ink,max(line,corona))*stock;
  outgoingLight*=.58+.42*smoothstep(.003,.009,r);
 }
`;

const anodized=`
 float brush=sin(p.z*3500.+sin(p.z*1630.)*3.+p.x*3.);
 outgoingLight=outgoingLight*.62+vec3(.018,.021,.023);
 outgoingLight*=1.+brush*.075*(1.-smoothstep(.0006,.003,fwidth(p.z)));
 float edge=min(.387-abs(p.x),.272-abs(p.z));
 outgoingLight+=.14*(1.-smoothstep(.0001,.002,edge));
 float rim=length(p.xz-vec2(-.075,.012));
 outgoingLight*=.32+.68*smoothstep(.223,.24,rim);
 vec2 knob=p.xz-vec2(.30,.202);
 float scale=length(knob);
 float notches=smoothstep(.42,.52,sin(atan(knob.y,knob.x)*23.));
 if(scale>.022 && scale<.027 && knob.y<.009)outgoingLight+=vec3(.42,.38,.28)*notches;
 if(abs(p.z-.212)<.003 && abs(p.x+.277)<.005)outgoingLight=vec3(2.,.18,.015);
`;

const veneer=`
 float t=abs(p.z)>.266?p.x:p.z;
 float ring=p.y*250.+1.21*sin(17.*t+p.y*28.)+.87*sin(7.*t-p.y*74.);
 float grain=.78+.13*sin(1.9*ring)+.11*sin(4.1*ring+t*22.)+.07*sin(5.*ring);
 outgoingLight*=grain*(.64+.36*smoothstep(.01,.028,p.y));
 if(p.y>.108)outgoingLight*=.16;
 if(abs(p.y-.104)<.0015)outgoingLight+=vec3(.31,.185,.08);
`;

function turntable(deck){
 const disc=deck.getObjectByName('record_disc');
 const vinyl=new T.MeshStandardMaterial({color:0x1a1d22,metalness:.22,roughness:.38,envMapIntensity:.25});
 // The printed label follows the platter's 33⅓ rpm rotation. The softbox
 // reflections above the moving grooves remain fixed in the room.
 surface(vinyl,deck,'studio-pressing',pressing,`
  vec2 axis=(toLocalMachine*modelMatrix*vec4(1.,0.,0.,0.)).xz;
  gearP.y=atan(axis.y,axis.x);
 `);
 disc?.traverse(o=>{
  if(!o.isMesh)return;
  // The original twenty thin tori sparkle and cost 11,520 triangles.
  if(o.material.name.startsWith('Pressed concentric'))o.visible=false;
  else o.material=vinyl;
 });
 const plate=deck.getObjectByName('Machined_top_plate');
 if(plate){
  plate.material=new T.MeshStandardMaterial({color:0x393c3b,roughness:.44,metalness:.55,envMapIntensity:.58});
  surface(plate.material,deck,'studio-anodized',anodized);
 }
 const body=deck.getObjectByName('turntable_body');
 if(body){
  // The scanned plinth has gaps around the top plate. Fit the walnut skirt
  // flush against its underside, with rounded edges and a narrow brass inlay.
  const g=new T.BoxGeometry(.772,.108,.542,3,3,3);
  const pos=g.attributes.position,norm=g.attributes.normal,point=new T.Vector3(),inside=new T.Vector3();
  const half=new T.Vector3(.383,.051,.268),min=half.clone().negate();
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i);
   inside.copy(point).clamp(min,half);
   for(const axis of ['x','y','z'])if(Math.abs(point[axis])<half[axis]){
    inside[axis]=Math.sign(point[axis])*half[axis];point[axis]=inside[axis];
   }
   point.sub(inside).normalize();
   norm.setXYZ(i,point.x,point.y,point.z);
   inside.addScaledVector(point,.003);
   pos.setXYZ(i,inside.x,inside.y,inside.z);
  }
  body.geometry=g;body.scale.setScalar(1);body.quaternion.identity();body.position.set(0,.064,0);
  body.material=new T.MeshStandardMaterial({color:0x72361e,roughness:.36,metalness:.04,envMapIntensity:.6});
  surface(body.material,deck,'studio-walnut',veneer);
 }
 const silver=deck.getObjectByName('Spindle')?.material;
 if(silver){
  silver.color.setHex(0xd9d4c9);silver.roughness=.26;silver.metalness=.84;silver.envMapIntensity=1.18;
 }
}

const cabinet=`
 float grain=sin(p.y*1258.+sin(47.*p.z+p.x*4.));
 float panel=smoothstep(.17,.33,abs(p.x));
 outgoingLight*=vec3(1.05,.86,.75)*(.95+.05*grain);
 if(p.y>.63&&p.y<.99&&p.z>-.02&&abs(p.x)<.30){
  outgoingLight=outgoingLight*.58+vec3(.005,.004,.009)*(.8+.35*panel);
 }
 // The old button highlights are baked into the scan. Refinish the wood
 // under the raised caps and darken the contact under each housing.
 if(p.y>.533&&p.y<.557&&abs(p.x)<.298&&p.z>.15){
  vec2 q=p.xz;
  float cap=min(min(distance(q,vec2(-.075,.214)),distance(q,vec2(-.002,.211))),
                min(distance(q,vec2(.141,.221)),distance(q,vec2(.216,.200))));
  float edge=min(cap-.033,distance(q,vec2(-.236,.222))-.045);
  float wood=.88+.12*sin(p.z*594.+2.*sin(p.x*22.+p.z*42.));
  outgoingLight=min(outgoingLight,vec3(.24,.074,.026)*wood)*(.25+.75*smoothstep(-.002,.016,edge));
 }
 // Perforated speaker grille below the controls.
 if(p.z>.227&&p.y>.163&&p.y<.39&&abs(p.x)<.151){
  vec2 hole=fract(p.xy*124.)-.5;
  float grille=smoothstep(.25,.39,length(hole));
  grille=mix(grille,.59,smoothstep(.002,.006,fwidth(p.x)));
  outgoingLight=vec3(.032,.031,.032)*grille*(.62+.38*p.y/.39);
 }
`;

// One indexed draw for all caps, collars and the joystick. Polished lips
// sit over the original scan, following the cabinet's slightly sloped deck.
function controlBank(machine,mobile){
 const parts=[];
 const graphite=0x17161a,chrome=0xc9b99d;
 function lathe(x,z,rings,color){
  const g=new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)),mobile?18:32);
  g.translate(x,0,z);
  const c=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  parts.push(g);
 }
 const controls=[[-.075,.214,.585,0xffecce],[-.002,.211,.585,0xffecce],
                 [.141,.221,.594,graphite],[.216,.200,.581,0xe41619]];
 for(const [x,z,h,color] of controls){
  lathe(x,z,[[.033,.538],[.033,.56],[.032,.564],[.03,.566],[.024,.566]],graphite);
  lathe(x,z,[[.03,.565],[.029,.568],[.026,.569],[.024,.568]],chrome);
  lathe(x,z,[[.025,.566],[.025,h-.006],[.023,h-.002],[.018,h],[0,h+.001]],color);
 }
 const x=-.236,z=.222;
 lathe(x,z,[[.045,.538],[.045,.555],[.042,.562],[.024,.564],[.019,.575],[.012,.575]],graphite);
 lathe(x,z,[[.013,.572],[.013,.615]],chrome);
 const ball=[];
 for(let i=0;i<=14;i++){
  const a=Math.PI*i/14;
  ball.push([.030*Math.sin(a),.611-.030*Math.cos(a)]);
 }
 lathe(x,z,ball,0xe61118);
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.21,envMapIntensity:.95});
 const controlsMesh=new T.Mesh(mergeGeometries(parts),material);
 controlsMesh.name='arcade_caps';controlsMesh.userData.item='games';
 machine.add(controlsMesh);
}

// The backlit sign uses a few coloured triangles instead of an extra atlas.
function marquee(machine){
 const vertices=[],rgb=[];
 function bar(x,y,w,h,colour,z=.102){
  const c=new T.Color(colour);
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   vertices.push(x+u*w,y+v*h,z);rgb.push(c.r,c.g,c.b);
  }
 }
 bar(-.229,1.014,.458,.068,0xede6cd,.099);
 // Five by seven capitals and a five-pixel x-height. Centre the
 // whole word between the brass marks independently of its advance.
 const word='Arcade',step=7,pixel=.00556;
 const type={
  A:[14,17,17,31,17,17,17],r:[0,0,22,25,16,16,16],
  c:[0,0,14,17,16,17,14],a:[0,0,14,1,15,17,15],
  d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,14]
 };
 const centre=((word.length-1)*step+5)*.5;
 for(const [i,letter] of [...word].entries()){
  type[letter].forEach((row,j)=>{
   for(let k=0;k<5;k++)if(row&(16>>k))
    bar((i*step+k-centre)*pixel,1.048+(2.5-j)*pixel,pixel+.0001,pixel+.0001,0x16221f);
  });
 }
 for(const side of [-1,1]){
  bar(side>0?.129:-.212,1.045,.083,.006,0x273532);
  bar(side*.19-.003,1.035,.006,.026,0x916935);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 const sign=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
 sign.name='arcade_marquee';sign.userData.item='games';
 machine.add(sign);
}

function arcade(machine,mobile){
 controlBank(machine,mobile);
 marquee(machine);
 const shell=machine.getObjectByName('arcade_walnut_body_0');
 shell?.traverse(o=>{
  if(!o.isMesh)return;
  const mat=o.material;
  mat.roughness=.8;mat.metalness=.38;mat.envMapIntensity=.44;
  mat.normalScale?.setScalar(.44);
  surface(mat,machine,'studio-cabinet',cabinet);
 });
}

export function finishHiFi(scene,{mobile=false}={}){
 const deck=scene.getObjectByName('record_disc_pivot')?.parent;
 if(deck){deck.updateWorldMatrix(true,true);turntable(deck,mobile);}
 const game=scene.getObjectByName('game_console');
 if(game){game.updateWorldMatrix(true,true);arcade(game,mobile);}
}
