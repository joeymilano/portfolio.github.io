import * as T from 'three';
import {worldGeometry} from './reef-geometry.mjs?v=20261202-reef2';

// Use the existing glTF colours in a local underwater light field. Neither the
// reef lamp nor the glass needs a second render of the studio.
const water=`
 uniform float day,t;
 varying vec3 p,n;
 varying vec2 st;
 float wave(vec2 q) {
   vec2 w=q*47.+sin(q.yx*37.+vec2(.51,-.46)*t)*.85;
   float a=sin(w.x+.32*t)+cos(w.y*.79)+.48*sin(w.x*.53-w.y*.82-.36*t);
   float width=max(.16,fwidth(a)*.65);
   float line=1.-smoothstep(0.,width,abs(a));
   return line*line*(.16/width);
 }
 vec3 waterColour(float light){
   vec3 haze=mix(vec3(.002,.009,.023),vec3(.004,.029,.046),day);
   return haze+mix(vec3(.015,.135,.296),vec3(.043,.291,.373),day)*light;
 }
 vec3 pool(vec2 q) {
   float y=clamp(q.y*2.06,0.,1.);
   float shaft=q.x-.23*(1.-y)+.009*sin(t*.34+q.y*6.);
   float beam=.5+.5*cos(shaft*32.+1.5*sin(shaft*18.+t*.17));
   float caustic=wave(vec2(q.x,q.y*.44));
   float light=exp(-6.*(q.x-.06)*(q.x-.06))*(.5+.5*y);
   light*=y*(.67+.26*beam*beam+.13*cos(shaft*10.))+.22*caustic*y*y*y;
   light+=.36*smoothstep(.82,1.,y)*max(0.,1.-q.x*q.x*5.);
   return waterColour(light);
 }
`;
const finish=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const panes=`
 uniform vec3 origin;
 varying vec3 p,n;
 varying vec2 st;
 void main(){
   vec4 v=modelMatrix*vec4(position,1.);
   p=v.xyz-origin;n=normal;st=uv;
   gl_Position=projectionMatrix*viewMatrix*v;
 }`;
const crystal=water+`
 uniform vec3 origin;
 void main(){
   vec3 V=normalize(cameraPosition-origin-p);
   float side=abs(n.x);
   float depth=abs(dot(n,V));
   float y=p.y-.486;
   float xx=p.x+.79*p.z;
   float crest=.0019*sin(36.*xx+1.5*t)+.0012*cos(64.*xx-1.16*t);
   float px=clamp(fwidth(p.y),.0015,.012);
   vec3 sky=mix(vec3(.18,.39,.77),vec3(.75,1.,1.),day);
   vec3 c;
   float alpha;
   if(n.y>.5){
     // Reflection of the narrow overhead strip on the rippled free surface.
     float z=p.z-.022*V.z+.012*sin(34.*p.x+t)+.012*sin(97.*p.z+1.4*t);
     float glint=(1.-smoothstep(.004,.047,abs(z)))*(1.-smoothstep(.31,.42,abs(p.x)));
     float shimmer=wave(p.xz*1.44);
     c=sky*(.21+.28*shimmer+glint);
     alpha=.28+.16*shimmer+.3*glint;
   }else{
     float x=mix(min(st.x,1.-st.x)*.932,.247-p.z,side);
     float d=min(x,min(p.y,.51-p.y));
     float fw=clamp(fwidth(d),.001,.01);
     float edge=1.-smoothstep(.004,.007+fw,d);
     float polish=1.-smoothstep(.0005,.0023+fw*.55,abs(d-.005));
     float meniscus=1.-smoothstep(.0003,.0035+px*.5,abs(y-crest));
     float wet=1.-smoothstep(-.002,.002,y-crest);
     float fresnel=pow(1.-min(1.,depth),3.);
     // A broad window reflection follows the eye, leaving the middle clear.
     float band=p.x-.21*p.y-.39*V.x;
     float reflected=.27*exp(-60.*(band-.28)*(band-.28))+.09*exp(-145.*(band+.44)*(band+.44));
     c=mix(sky*.58,vec3(.012,.101,.109),side*wet);
     alpha=.027+.14*fresnel+.38*reflected+side*wet*.25;
     if(side>.5&&!gl_FrontFacing){
       c=mix(c,pool(vec2(p.z-.22,p.y)),wet);
       alpha=mix(alpha,.93,wet);
     }
     float lip=1.-smoothstep(.0,.012+px,abs(y-crest+.006));
     c=mix(c,vec3(.006,.038,.045),max(edge,lip*.93));
     c+=sky*(.54*meniscus+.39*polish);
     alpha=max(alpha,max(.82*edge,max(.47*lip,.73*meniscus)));
   }
   gl_FragColor=vec4(c,alpha);
`+finish;

// In the range of angles visible from the desk, shortening the apparent
// depth gives a good paraxial approximation of refraction (water IOR 1.33).
const lifeVertex=`
 uniform vec3 origin;
 uniform vec2 gait;
 varying vec3 p,n,tint;
 varying vec2 st;
 void main(){
   st=uv;
   vec3 v=position;
   #ifdef SWIM
     float tail=1.-smoothstep(-.50,.18,v.x);
     v.z+=.085*tail*tail*gait.y*sin(gait.x+v.x*7.);
   #endif
   #ifdef USE_INSTANCING
     v=(instanceMatrix*vec4(v,1.)).xyz;
     n=mat3(instanceMatrix)*normal;
     tint=instanceColor;
     // Deeper colours at the shaded foot, growing lighter at living tips.
     float tip=smoothstep(.26,.67,position.y);
     tint*=mix(vec3(.57,.62,.76),vec3(1.31,1.21,1.14),tip);
   #else
     n=mat3(modelMatrix)*normal;
     tint=vec3(1.);
   #endif
   vec3 point=(modelMatrix*vec4(v,1.)).xyz;
   p=point-origin;
   point.z+=(.24-p.z)*.22;
   gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
 }`;
const life=water+`
 uniform sampler2D albedo;
 uniform vec3 origin;
 varying vec3 tint;
 void main(){
   vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(cameraPosition-origin-p);
   float f=clamp((.24-p.z)*2.,0.,1.);
   float lit=max(0.,dot(N,normalize(vec3(-.35,.88,.44))));
   float edge=1.-max(0.,dot(V,N));
   float fleck=wave(p.xz+.35*p.y);
   vec3 paint=texture2D(albedo,st).rgb*tint;
   vec3 lamp=mix(vec3(.44,.71,1.),vec3(.91,.99,1.),day);
   vec3 c;
   #ifdef SWIM
     c=paint*lamp*(.48+.58*lit+.29*lit*fleck)+(.024+.04*lit)*edge*edge*lamp;
     c=mix(c,waterColour(1.22*p.y),.06+f*.13);
   #else
     float top=smoothstep(.025,.245,p.y);
     float occlusion=smoothstep(.02,.105,p.y);
     paint=pow(paint,vec3(.81));
     c=paint*lamp*(.26+.49*occlusion+.25*top)*(.39+.95*lit+.88*lit*fleck);
     c+=lamp*(.007+.036*edge*edge+.034*top)*(.34+.66*lit);
     c=mix(c,waterColour(p.y),f*(.13+.17*top));
   #endif
   gl_FragColor=vec4(c,1.);
`+finish;
const beach=water+`
 uniform vec2 shadows[3];
 void main(){
   vec2 q=p.xz;
   float channel=smoothstep(.09,.25,length((q-vec2(-.258,-.02))*vec2(.83,1.)));
   channel*=smoothstep(.09,.244,length((q-vec2(.273,-.039))*vec2(.84,1.)));
   channel*=smoothstep(.035,.123,length(q-vec2(-.127,.06)));
   channel*=.32+.68*smoothstep(.015,.057,length(q-vec2(-.208,.16)));
   channel*=.32+.68*smoothstep(.012,.051,length(q-vec2(.321,.145)));
   float ripple=sin(q.y*84.+3.*sin(q.x*15.)+sin(q.x*23.));
   float grain=fract(52.982*fract(dot(floor(p.xy*577.+p.z*vec2(73.,322.)),vec2(.06711,.00584))));
   float beam=1.-smoothstep(.07,.5,abs(q.x));
   float light=.13+(.29+.22*beam+.042*ripple+.13*grain+.48*wave(q))*channel;
   for(int i=0;i<3;i++){
     vec2 dist=(q-shadows[i])*vec2(9.,18.);
     light*=1.-.26*exp(-dot(dist,dist));
   }
   light*=n.y>.5?.80:mix(.22,.58,smoothstep(0.,.037,p.y));
   vec3 c=mix(vec3(.18,.36,.50),vec3(.44,.56,.553),day)*light;
   gl_FragColor=vec4(c,1.);
`+finish;

// The gap between the floating shelves and the window is 1.07 m wide.
export function createReefTank(scene,library,initialDay) {
  const tank=new T.Group();
  tank.name='reef_display';tank.position.set(.078,-.004,-2.07);scene.add(tank);
  const base=1.129,w=.932,h=.51,d=.494;
  const daylight={value:initialDay},waterTime={value:0};
  const shadows=Array.from({length:3},()=>new T.Vector2(2,2));
  const uniforms={day:daylight,t:waterTime,origin:{value:tank.position.clone().add(new T.Vector3(0,base,0))}};
  function add(m,name,x=0,y=0,z=0){
    m.name=name;m.position.set(x,y,z);tank.add(m);m.userData.item='aquarium';return m;
  }
  const box=(name,a,b,c,x,y,z,material)=>add(new T.Mesh(new T.BoxGeometry(a,b,c),material),name,x,y,z);
  const batch=(name,g,mat,items)=>{
    const m=add(new T.InstancedMesh(g,mat,items.length),name);
    mat.addEventListener('dispose',()=>m.dispose());
    const pose=new T.Object3D();
    items.forEach(([x,y,z,sx,sy,sz,color,angle=0],i)=>{
      pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.y=angle;pose.updateMatrix();
      m.setMatrixAt(i,pose.matrix);m.setColorAt(i,new T.Color(color));
    });
    return m;
  };
  const wood=new T.MeshStandardMaterial({roughness:.53});
  wood.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 point;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      point=(instanceMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader='varying vec3 point;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float x=point.y>1.08?point.z+point.y:point.x+point.z;
      float strand=x*182.+1.7*sin(x*29.+point.y*4.)+.39*sin(x*99.-point.y*9.);
      float grain=1.+.13*sin(strand)+.094*sin(strand*3.27)+.092*sin(strand*.42);
      float ambient=.40+.52*smoothstep(.06,.98,point.y);
      if(point.z>.262&&point.y<1.06){
        float rib=point.x*301.;
        float visible=1.-smoothstep(1.5,4.2,fwidth(rib));
        grain*=.93+visible*(.139*sin(rib)-.19*pow(.5+.5*cos(rib),4.));
        ambient*=.65+.35*smoothstep(.0,.034,1.057-point.y);
        ambient*=1.-.43*(1.-smoothstep(.04,.06,abs(abs(point.x)-.071)))*(1.-smoothstep(.004,.017,abs(point.y-1.014)));
      }
      diffuseColor.rgb*=grain*ambient;`);
  };
  const boards=[[0,.578,0,.956,1.006,.506,0x412b20],[0,1.103,0,.97,.026,.54,0x573a26]];
  const fittings=[[0,.0375,0,.84,.075,.39,0x212528],[0,1.085,0,.948,.01,.5,0x161c20],
    [0,1.1225,0,.934,.013,.496,0x141d1f],[0,1.73,0,.80,.021,.069,0x283238],[0,1.636,-.247,.932,.006,.006,0x90a6a9]];
  for(const side of [-1,1]){
    boards.push([side*.235,.571,.259,.46,.97,.016,0x523521]);
    fittings.push([side*.071,1.026,.276,.101,.009,.019,0xaf8258],
      [side*.37,1.68,-.011,.012,.092,.013,0x2b3438],[side*.37,1.64,-.011,.021,.018,.024,0x485153]);
  }
  const cube=new T.BoxGeometry();
  const cabinet=batch('fluted walnut cabinet',cube,wood,boards);
  cabinet.castShadow=cabinet.receiveShadow=true;
  batch('brass pulls and lamp',cube,new T.MeshStandardMaterial({metalness:.48,roughness:.38}),fittings);
  const led=new T.MeshBasicMaterial();
  box('light strip',.78,.004,.054,0,base+h+.079,0,led);
  const backing=new T.ShaderMaterial({uniforms,vertexShader:panes,fragmentShader:water+`
    void main(){gl_FragColor=vec4(pool(p.xy),1.);
  `+finish});
  box('frosted back pane',w,h-.023,.008,0,base+(h-.023)/2,-d/2,backing);
  box('coral sand',w-.012,.037,d-.012,0,base+.0185,0,
    new T.ShaderMaterial({uniforms:{...uniforms,shadows:{value:shadows}},vertexShader:panes,fragmentShader:beach}));
  // One transparent draw for the three exposed panes and free surface.
  const shell=new T.BoxGeometry(w,h,d);
  // BoxGeometry orders its faces +X, -X, +Y, -Y, +Z, -Z. Lower the +Y
  // face by 24 mm to the fill line. Omit the bottom and frosted back.
  const pos=shell.attributes.position;
  for(let i=8;i<12;i++)pos.setY(i,h*.5-.024);
  shell.setIndex([...shell.index.array.slice(0,18),...shell.index.array.slice(24,30)]);
  shell.clearGroups();
  const glass=new T.ShaderMaterial({uniforms,vertexShader:panes,fragmentShader:crystal,side:T.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true});
  add(new T.Mesh(shell,glass),'rimless glass',0,base+h/2,0);
  const fish=[];
  if(library){
    library.updateMatrixWorld(true);
    const colonies={
      boulder_01:[[-.275,.008,-.04,.333,.92,0x808994],[.277,.009,-.088,.311,-.72,0x848c90],
        [-.127,.019,.058,.125,-1.9,0x999584],[.21,.01,.068,.128,.7,0x8f8887],
        [-.208,.017,.138,.078,1.83,0x98857e],[.321,.006,.119,.092,-.31,0x7d7f82]],
      staghorn:[[-.291,.109,-.106,.263,.68,0xff7475],[.309,.11,-.11,.211,-1.20,0xee9258],
        [-.14,.057,-.051,.163,-.37,0xb69acb],[.199,.064,.039,.135,1.7,0xe376ac]],
      plate:[[.211,.083,-.051,.18,.9,0xef916b],[-.318,.063,.04,.154,-1.41,0xe88278]],
      brain:[[-.235,.05,.076,.111,.38,0x87e5c4],[.339,.03,.03,.122,-.84,0xb2dd7d]]
    };
    const inhabitant=({material:{map,side}},gait)=>{
      const material=new T.ShaderMaterial({
        uniforms:{...uniforms,albedo:{value:map},gait},
        vertexShader:lifeVertex,fragmentShader:life,defines:gait?{SWIM:1}:{},side
      });
      material.addEventListener('dispose',()=>map.dispose());
      return material;
    };
    for(const [key,rows] of Object.entries(colonies)){
      const original=library.getObjectByName(key);
      const g=worldGeometry(original,key==='brain'?[-.7071068,0,0,.7071068]:null);
      g.computeBoundingBox();const bounds=g.boundingBox,size=bounds.getSize(new T.Vector3());
      const center=bounds.getCenter(new T.Vector3()),scale=1/Math.max(size.x,size.z);
      g.translate(-center.x,-bounds.min.y,-center.z);g.scale(scale,scale,scale);
      batch(key,g,inhabitant(original),rows.map(([x,y,z,s,angle,tint])=>[x,base+y,z,s,s,s,tint,angle]));
    }
    for(const [key,length] of [['clown',.149],['tang',.202],['copper',.172]]){
      const original=library.getObjectByName(key);
      const gait={value:new T.Vector2(fish.length*1.74,.6)};
      const m=add(new T.Mesh(worldGeometry(original),inhabitant(original,gait)),key);m.userData.gait=gait;
      m.scale.setScalar(length);fish.push(m);
    }
  }
  const moon=new T.Color(0x739bfa),sun=new T.Color(0xffedd2);
  const lanes=[[-.132,.149,.163,.193,.009,.022,.39,.29],[-.020,.387,-.016,.282,.013,.047,.28,3.08],[.116,.274,.126,.192,.013,.033,.32,2.53]];
  function update(dt,day){
    daylight.value=day;waterTime.value+=dt;
    const time=waterTime.value;
    led.color.copy(moon).lerp(sun,day);
    fish.forEach((f,i)=>{
      const [cx,cy,cz,rx,ry,rz,speed,phase]=lanes[i];
      const drift=time*speed+phase+.14*Math.sin(time*.37+phase);
      const t=drift+.25*Math.sin(2*drift),rate=(speed+.0518*Math.cos(time*.37+phase))*(1+.50*Math.cos(2*drift));
      const dx=rx*Math.cos(t),dy=-1.27*ry*Math.sin(t*1.27),dz=-rz*Math.sin(t);
      const effort=Math.min(1.4,Math.hypot(dx,dy,dz)*rate*8);
      f.userData.gait.value.x+=dt*(2.7+3.6*effort);f.userData.gait.value.y=.31+.55*effort;
      f.position.set(cx+rx*Math.sin(t),base+cy+ry*Math.cos(t*1.27),cz+rz*Math.cos(t));
      shadows[i].set(f.position.x,f.position.z+.035);
      f.rotation.set(.045*Math.sin(t),Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YXZ');
    });
  }
  update(0,initialDay);
  return {anchor:tank.localToWorld(new T.Vector3(0,base+h*.53,d*.5)).toArray(),update};
}
