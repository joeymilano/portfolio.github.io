import * as T from 'three';
import {mouse,lampBase,lampElbow,lampShade,baseRadius,shadeRadius,positionKeyboard,xz} from './desk-layout.mjs?v=20261228-desk1';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {batch} from './studio-fittings.mjs?v=20261227-studio2';

// Millimetre sections of a one-piece palm shell. Reduce the top height
// towards the buttons, keeping a flat contact plane on the desk.
function fitMouse(frame,mobile){
 const sides=mobile?24:40;
 const rings=[[.82,0],[.93,1],[.97,4],[.99,8],[.985,9],[1,10],[1,12],[.97,18],[.89,25],[.74,31],[.57,35],[.34,37],[.15,37.8],[0,38]];
 const positions=[],indices=[];
 for(const [scale,h] of rings){
  for(let i=0;i<sides;i++){
   const theta=i*Math.PI*2/sides;
   const z=Math.cos(theta)*scale;
   const x=36*Math.sin(theta)*scale*(1-.045*z);
   const y=h-9*z*T.MathUtils.smoothstep(h,10,31);
   positions.push(x*.001,y*.001,(60*z-11*(1-scale*scale))*.001);
  }
 }
 for(let k=0;k<rings.length-1;k++){
  for(let i=0;i<sides;i++){
   const a=k*sides+i,b=k*sides+(i+1)%sides;
   indices.push(a,b,a+sides);
   if(k<rings.length-2)indices.push(b,b+sides,a+sides);
  }
 }
 const shell=new T.BufferGeometry();
 shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 shell.setIndex(indices);
 shell.computeVertexNormals();
 const mount=g=>g.rotateY(-50*Math.PI/180).translate(mouse.x,mouse.y,mouse.z);
 frame.add(mount(shell),0x545962);
 const wheel=new T.CylinderGeometry(.009,.009,.006,mobile?16:24);
 frame.add(mount(wheel.rotateZ(Math.PI/2).translate(0,.023,.031)),0xb69a79);
}

// Replace the one-piece lamp with a spring-balanced arm and a spun
// double shade. The case and tabletop retain their baked UVs.
export function fitWorkbench(scene,room,mobile,day){
 const brass=0xd8a465,black=0x242a30,graphite=0x343a40,ivory=0xffedcd;
 const frame=batch(scene,'Workbench hardware',{metalness:.62,roughness:.32,envMapIntensity:.86});
 const count=mobile?24:40;
 function turn(x,z,profile,c,scale=1){
  frame.add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r*scale,h)),count).translate(x,0,z),c);
 }
 function rod(a,b,r,c,n=mobile?8:12,open=false){
  const v=b.clone().sub(a);
  const tube=new T.CylinderGeometry(r,r,v.length(),n,1,open);
  tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
  frame.add(tube.translate(...a.clone().lerp(b,.5).toArray()),c);
 }
 // Struts have buried ends. Skip their caps inside the pivots.
 const strut=(a,b,r,c)=>rod(a,b,r,c,mobile?8:12,true);
 const base=lampBase,elbow=lampElbow,top=lampShade;
 positionKeyboard(room);
 room.getObjectByName('mouse')?.removeFromParent();
 fitMouse(frame,mobile);
 room.getObjectByName('task_lamp')?.removeFromParent();
 turn(base.x,base.z,[[.102,.813],[.107,.817],[.107,.831],[.102,.836],[.036,.84],[.026,.844],[0,.844]],black,baseRadius/.108);
 turn(base.x,base.z,[[.108,.821],[.108,.827],[.107,.829]],brass,baseRadius/.108);
 turn(base.x+.055,base.z-.019,[[.014,.835],[.014,.85],[.011,.853],[0,.853]],brass);
 const axis=new T.Vector3(.61,0,.792);
 const shift=(v,d)=>v.clone().addScaledVector(axis,d);
 for(const sign of [-1,1]){
  const d=sign*.018;
  strut(shift(base,d),shift(elbow,d),.007,brass);
  strut(shift(elbow,d),shift(top,d),.007,black);
 }
 for(const p of [base,elbow]){
  rod(shift(p,-.029),shift(p,.029),.027,black,20);
  rod(shift(p,-.031),shift(p,.031),.020,brass,20);
  rod(shift(p,-.033),shift(p,.033),.008,black);
 }
 const lower=base.clone().lerp(elbow,.77),upper=elbow.clone().lerp(top,.36);
 for(const p of [lower,upper])rod(shift(p,-.018),shift(p,.018),.005,black,8,true);
 strut(lower,upper,.004,brass);
 for(let i=0;i<12;i++)rod(lower.clone().lerp(upper,.1+i*.06),lower.clone().lerp(upper,.126+i*.06),.006,black,6);
 // Shallow turned-aluminium shade. The stepped lip hides the upper arm
 // joint and shields the bulb from a seated viewer.
 const shade=(points,c)=>turn(top.x,top.z,points.map(([r,h])=>[r,top.y+h]),c,shadeRadius/.137);
 shade([[.119,-.038],[.134,-.035],[.137,-.031],[.137,-.011],[.134,-.005],
  [.124,0],[.092,.011],[.050,.019],[.028,.021],[0,.021]],graphite);
 shade([[.124,-.035],[.135,-.034],[.136,-.031],[.136,-.029]],black);
 shade([[0,-.043],[.096,-.043],[.123,-.041],[.128,-.038],[.128,-.034]],ivory);
 // A stepped aluminium subframe is set just inside the slab. Match the
 // measured long edge, so its reflected light never spills past the bevel.
 function rail(x,y,z,w,h,d,c,r=0){
  const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d);
  frame.add(g.translate(x,y,z).rotateY(-50*Math.PI/180).translate(.55,0,.77),c);
 }
 for(const s of [-1,1]){
  rail(0,.746,s*.397,2.00,.023,.022,black);
  rail(0,.74,s*.409,1.955,.006,.001,ivory);
  rail(s*.994,.746,0,.022,.023,.804,black);
  rail(s*1.006,.740,0,.001,.006,.785,ivory);
  rail(s*.87,.246,0,.078,.351,.078,black,.009);
  rail(s*.87,.421,0,.080,.013,.080,brass,.004);
  rail(s*.87,.103,0,.08,.022,.079,brass,.004);
  rail(s*.87,.249,.040,.009,.23,.002,brass);
  rail(s*.87,.71,0,.067,.074,.714,black,.006);
  for(const side of [-1,1]){
   rail(s*.87,.046,side*.369,.102,.056,.019,brass,.005);
  }
 }
 // A slim drafting pencil and a leather coaster by the journal.
 const penBase=new T.Vector3(.527,.820,1.096);
 const penEnd=new T.Vector3(.673,.820,1.265);
 const at=t=>penBase.clone().lerp(penEnd,t);
 rod(at(.08),penEnd,.007,black);
 rod(at(.04),at(.14),.005,brass);
 rod(at(0),at(.04),.002,black);
 for(const u of [.21,.24,.27,.71,.97])rod(at(u),at(u+.02),.0075,brass);
 rod(at(.73).setY(.829),at(.954).setY(.829),.002,brass);
 turn(1.18,1.0005,[[.069,.813],[.069,.816],[.067,.817],[.041,.817]],0x693922);
 turn(1.18,1.0005,[[.064,.8172],[.062,.8172]],brass);
 const mesh=frame.build();
 mesh.castShadow=true;
 mesh.material.onBeforeCompile=s=>{
  s.uniforms.workDay=day;
  s.vertexShader='varying vec3 fitting;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfitting=position;');
  s.fragmentShader='varying vec3 fitting;uniform float workDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   if(vColor.r>.98){
     vec3 phosphor=vec3(1.,.50,.15);
     float luminous=fitting.y>${(lampShade.y-.055).toFixed(4)}?1.65:.69;
     outgoingLight=mix(phosphor*luminous,outgoingLight*.48+vec3(.21,.115,.05),workDay);
   }else if(fitting.y>${(lampShade.y-.039).toFixed(4)}&&distance(fitting.xz,${xz(lampShade)})<${shadeRadius+.002}){
     vec3 n=inverseTransformDirection(normal,viewMatrix);
     float glint=max(.0,dot(n,vec3(.78,.53,.33)));
     float edge=1.-smoothstep(.0,.012,abs(fitting.y-${(lampShade.y-.034).toFixed(4)}));
     float reflection=max(0.,dot(n,vec3(-.79,.37,.48)));
     outgoingLight=vec3(.012,.015,.019)+vec3(.024,.026,.029)*max(0.,n.y);
     outgoingLight+=vec3(.039,.026,.019)*pow(reflection,5.);
     outgoingLight+=vec3(.038,.074,.11)*glint*glint+vec3(.074,.033,.011)*edge;
   }else if(distance(fitting.xz,${xz(mouse)})<.066){
     vec2 p=mat2(.643,-.766,.766,.643)*(fitting.xz-${xz(mouse)})*1000.;
     float h=(fitting.y-${mouse.y})*1000.;
     float aa=max(.16,fwidth(p.x)*.54);
     if(vColor.r<.24){
       float slit=(1.-smoothstep(.23,.58+aa,abs(p.x)))*smoothstep(-1.,4.,p.y);
       float slot=length(vec2(p.x,max(0.,abs(p.y-31.)-7.)));
       float notch=1.-smoothstep(3.7,4.4+aa,slot);
       float seam=1.-smoothstep(.34,.76+aa,abs(h-9.));
       vec3 n=inverseTransformDirection(normal,viewMatrix);
       vec3 surface=vec3(.008,.010,.014)+outgoingLight*.36;
       surface+=vec3(.021,.028,.039)*max(.0,n.y);
       float buttons=max(notch,slit*min(1.,1.3/aa))*smoothstep(10.,13.,h);
       outgoingLight=surface*(.29+.71*smoothstep(8.,11.,h))*(1.-.93*max(buttons,seam));
     }else{
       outgoingLight=outgoingLight*.4+vec3(.12,.09,.055);
     }
   }
   #include <opaque_fragment>`);
 };
 mesh.material.customProgramCacheKey=()=>'workbench-anodized';
}
