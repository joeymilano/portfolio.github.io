import * as THREE from 'three';
import {mouse as pointer,keyboard,lampBase,lampShade,baseRadius,shadeRadius,lampAim,xz} from './desk-layout.mjs?v=20261228-desk1';

// The packed atlas resolves broad bounce but loses the thin contact shadows
// under the live books and desk feet. Restore them in the existing colour pass.
// All dimensions are metres from scripts/studio/build-room.py and desk-objects.
const formulas=`
 float falloff(vec2 p) { return 1./(1.+dot(p,p)); }
 float footprint(vec2 p, vec2 halfSize, float softness) {
   return falloff(max(abs(p)-halfSize,vec2(0.))/softness);
 }
 vec2 alongDesk(vec2 p) { return mat2(.643,-.766,.766,.643)*p; }
`;
const floor=`
 if(point.y<.026){
   if(point.y>.004){
     // Ivory piping woven into the rug. Fade gently at grazing angles.
     vec2 edges=vec2(1.45,1.075)-abs(point.xz-vec2(.25,1.));
     float hem=min(edges.x,edges.y);
     float e=max(.0025,fwidth(hem));
     float stripe=(1.-smoothstep(.003,.003+e,abs(hem-.052)))+.6*(1.-smoothstep(.007,.007+e,abs(hem-.075)));
     outgoingLight*=1.+stripe*.8*min(1.,.01/e);
   }
   vec2 v=point.xz;
   vec2 desk=alongDesk(v-vec2(.55,.77));
   float occlusion=.32*footprint(desk,vec2(.80,.24),.47);
   occlusion+=.22*footprint(v-vec2(1.18,.32),vec2(.25,.24),.31);
   float contact=.94*footprint(vec2(abs(desk.x)-.87,desk.y),vec2(.05,.39),.036);
   if(v.x>.18 && v.x<1.90 && v.y<1.3 && v.y>-.6){
     // The chair and both shoes touch the rug even with the key behind them.
     vec2 feet=alongDesk(v-vec2(.843,.534));
     float shoes=.85*footprint(vec2(abs(feet.x)-.22,feet.y),vec2(.057,.135),.062);
     float wheels=.81*(falloff((v-vec2(1.497,-.035))/.065)+falloff((v-vec2(1.13,-.126))/.065)
      +falloff((v-vec2(.93,.193))/.065)+falloff((v-vec2(1.18,.48))/.065)+falloff((v-vec2(1.523,.34))/.065));
     contact+=max(0.,shoes+wheels-.055);
   }
   contact+=.72*footprint(v-vec2(.08,-2.07),vec2(.44,.24),.07);
   contact+=.74*footprint(v-vec2(2.1,-1.87),vec2(.87,.26),.19);
   contact+=.70*footprint(v-vec2(-2.65,-1.70),vec2(.28,.19),.14);
   contact+=.72*footprint(v-vec2(-2.,1.61),vec2(.74,.35),.17);
   outgoingLight*=max(.15,1.-occlusion)*max(.04,1.-contact);
   outgoingLight*=mix(vec3(.87,.88,.96),vec3(.92,.96,1.),bakedMix);
   // The reflection of the real window is blurred by the honed finish.
   // Intersect the reflected eye ray with the wall, never with the rug.
   if(point.y<=.004){
     vec3 ray=point-cameraPosition;
     vec2 wall=point.xy+vec2(ray.x,-ray.y)*(point.z+2.43)/max(.14,-ray.z);
     float soft=.32+.16*abs(wall.y);
     vec2 border=abs(wall-vec2(2.02,1.95))-vec2(1.385,1.43);
     float aperture=1.-smoothstep(-soft,soft,max(border.x,border.y));
     float sky=smoothstep(1.02,3.66,wall.y);
     vec3 skyline=mix(vec3(.009,.026,.081),vec3(.049,.09,.18),sky);
     skyline+=vec3(.16,.012,.037)*falloff((wall-vec2(1.23,1.8))/vec2(.31,1.52));
     vec3 windowGlow=mix(skyline,mix(vec3(.098,.078,.05),vec3(.134,.168,.207),sky),bakedMix);
     float neon=falloff((wall-vec2(-2.58,1.02))/vec2(.41,.62));
     float aquarium=falloff((wall-vec2(.08,1.44))/vec2(.60,.51));
     vec3 pool=(vec3(.136,.047,.017)*neon+vec3(.007,.12,.19)*aquarium)*(1.-.82*bakedMix);
     float fresnel=clamp(1.-abs(normalize(ray).y),.0,1.);
     outgoingLight+=(windowGlow*aperture+pool)*fresnel*fresnel*max(.0,1.-contact)*smoothstep(.14,.68,-ray.z);
   }
   // City and desk reflections carry some colour into the ambient shadows.
   vec3 reflected=vec3(.093,.055,.028)*falloff(desk/vec2(1.15,.44));
   reflected+=vec3(.029,.045,.094)*falloff((v-vec2(1.5,.09))/vec2(.92,1.86));
   outgoingLight+=reflected*(1.-occlusion)*(1.-.84*bakedMix)*max(.08,1.-contact);
   // A broad patch of reflected window light. Keep the felt matte and
   // let just the honed floor catch the colours of the glass and arcade.
   float windowEdge=v.x+.56*v.y;
   float spill=smoothstep(.12,.6,windowEdge)*(1.-smoothstep(2.04,2.84,windowEdge));
   float spread=falloff((v-vec2(.6,.6))/vec2(1.28,1.65));
   vec3 blue=vec3(.007,.033,.071)*spill*spread;
   float edge=abs(abs(desk.y)-.40);
   vec3 cove=vec3(.081,.035,.009)*footprint(vec2(desk.x,edge),vec2(.82,.01),.38);
   float sheen=1.-smoothstep(.0,.012,point.y);
   vec3 reef=vec3(.002,.062,.111)*falloff((v-vec2(-.15,-.60))/vec2(.40,.86));
   vec3 marquee=vec3(.138,.034,.006)*falloff((v-vec2(-2.9,-.7))/vec2(.32,.72));
   outgoingLight+=(blue+cove*.32+(reef+marquee)*sheen)*(1.-bakedMix)*max(.0,1.-contact);
 }`;
const timber=`
 if(point.y>.805 && point.y<.815 && point.x>-.45){
   vec2 v=point.xz;
   vec2 work=alongDesk(v-vec2(1.08,1.36));
   vec2 writing=alongDesk(v-vec2(.72,1.07));
   vec2 keys=alongDesk(v-${xz(keyboard)});
   float occlusion=footprint(work,vec2(.20,.14),.019)+footprint(writing,vec2(.135,.12),.017);
   occlusion+=.72*footprint(keys,vec2(.257,.087),.014);
   occlusion+=footprint(v-vec2(1.18,1.),vec2(.033),.016);
   occlusion+=footprint(v-vec2(-.02,.17),vec2(.09),.046);
   occlusion+=.87*falloff(vec2(max(0.,length(v-${xz(lampBase)})-${(baseRadius-.020).toFixed(3)})/.022,0.));
   vec2 mouse=alongDesk(v-${xz(pointer)});
   occlusion+=.96*(1.-smoothstep(.71,1.32,length(mouse/vec2(.037,.061))));
   occlusion+=footprint(v-vec2(.34,.85),vec2(.105,.085),.036);
   outgoingLight+=vec3(.32,.137,.043)*falloff((v-${xz(lampAim)})/.34)*(1.-.9*bakedMix);
   vec2 monitor=alongDesk(v-vec2(.212,.946));
   outgoingLight+=vec3(.009,.055,.091)*falloff(monitor/vec2(.29,.16))*(1.-.7*bakedMix);
   outgoingLight*=max(.12,1.-occlusion*.86);
 }
 if(point.x< -1.10 && point.z>1.15 && point.y>.82){
   vec2 v=point.xz;
   float base=footprint(v-vec2(-1.96,1.61),vec2(.37,.26),.032);
   float lamp=1.-smoothstep(.086,.135,length(v-vec2(-2.60,1.48)));
   outgoingLight*=max(.11,1.-base*.83-lamp*.82);
 }
 if(point.x>1.1 && point.z< -1.5){
   if(point.y>.869)outgoingLight*=1.-.78*footprint(point.xz-vec2(2.34,-1.80),vec2(.097,.031),.027);
   outgoingLight+=vec3(.46,.146,.024)*falloff((point.xy-vec2(2.68,.96))/.168)*(1.-.91*bakedMix);
 }
 if(point.x<-.45 && point.z< -1.5){
   // Contact under the shelf objects added after baking.
   float level=clamp(floor((point.y-.68)/.69),0.,2.);
   vec2 v=point.xz;
   float occ=footprint(v-vec2(-2.29,-2.10),vec2(.417,.095),.053);
   if(level<.5)occ+=1.-smoothstep(.113,.174,length(v-vec2(-1.22,-2.094)));
   else if(level<1.5){
     occ+=footprint(v-vec2(-1.60,-2.088),vec2(.169,.11),.036);
     occ+=footprint(v-vec2(-1.20,-2.08),vec2(.168,.02),.036);
   }else occ+=footprint(v-vec2(-1.49,-2.112),vec2(.185,.10),.034);
   outgoingLight*=max(.13,1.-.81*occ);
   outgoingLight+=vec3(.19,.07,.01)*falloff((point.xy-vec2(-1.67,1.7))/vec2(1.2,.85))*(1.-bakedMix);
 }`;
const plaster=`
 vec2 v=point.xy;
 float shelf=clamp((v.y-1.)/.69,0.,2.);
 float level=1.+floor(shelf+.5)*.69;
 float endstop=1.-smoothstep(.86,1.48,abs(v.x+1.65));
 vec3 dy=v.y-vec3(1.,1.69,2.38);
 vec3 coverage=vec3(1.)-smoothstep(vec3(-.11),vec3(.015),dy);
 vec3 distanceToStrip=(dy+.11)/.21;
 float led=dot(coverage,1./(1.+distanceToStrip*distanceToStrip))*endstop;
 float shadow=falloff(vec2(0.,(v.y-level)/.12))*endstop;
 vec3 evening=vec3(.246,.086,.018),daytime=vec3(.084,.034,.012);
 outgoingLight*=1.-.76*shadow;
 outgoingLight+=mix(evening,daytime,bakedMix)*led;
 // Soft shelf occlusion is visible on the plaster even at night.
 if(point.x<-.52 && point.z< -2.39){
   vec2 shadowPoint=v+vec2(.074,-.035);
   float stack=clamp(floor((shadowPoint.y-.807)/.69),0.,2.);
   float shade=.58*footprint(shadowPoint-vec2(-2.25,1.15+.69*stack),vec2(.397,.146),.12);
   shade+=.46*footprint(shadowPoint-vec2(-1.20,1.94),vec2(.17,.21),.12);
   shade+=.35*footprint(shadowPoint-vec2(-1.22,1.22),vec2(.142,.154),.138);
   shade+=.46*falloff((shadowPoint-vec2(-1.49,2.65))/vec2(.244,.207));
   outgoingLight*=max(.18,1.-shade);
 }
 // Cool spill from the open reef and warm bounce from the window.
 float spill=falloff((v-vec2(.10,1.48))/vec2(.46,.36));
 outgoingLight+=mix(vec3(.008,.079,.19),vec3(.015,.085,.102),bakedMix)*spill;
 float light=falloff((v-vec2(.84,2.1))/vec2(1.20,1.7));
 outgoingLight+=mix(vec3(.006,.013,.046),vec3(.57,.38,.19),bakedMix)*light;
 outgoingLight*=.47+.53*smoothstep(.04,1.,v.y);
 // Preserve the negative space beneath the books and the vertical reveal.
 float wall=smoothstep(.48,1.,abs(point.x-.07));
 vec3 moon=vec3(.003,.027,.078)*falloff((v-vec2(-1.25,2.66))/vec2(1.02,1.32));
 outgoingLight+=wall*moon*(1.-bakedMix);
 // The recessed backing behind the acoustic screen catches very little fill.
 if(point.z< -2.40 && point.y<3.60)
   outgoingLight*=mix(.096,1.,smoothstep(.482,.53,abs(point.x-.067)));
 if(point.x< -3.40){
    float edge=point.y+.624*point.z;
    float lengthwise=smoothstep(-2.22,-1.34,point.z)*(1.-smoothstep(1.13,1.9,point.z));
    float slats=.5+.5*cos(74.*(edge-1.26));
    float bands=smoothstep(1.23,1.39,edge)*(1.-smoothstep(1.76,1.98,edge));
    outgoingLight*=1.-.44*bands*slats*lengthwise*bakedMix;
    float gallery=falloff((point.yz-vec2(2.33,-.73))/vec2(.39,1.03));
    outgoingLight+=vec3(.21,.127,.072)*gallery*(1.-.48*bakedMix)*smoothstep(3.40,3.50,-point.x);
 }
 `;

export function finishSurface(name){
 const key=name.includes('plaster')?'plaster':name.includes('Walnut')?'wood':name.includes('stone')||name.includes('woven')?'floor':null;
 if(!key)return null;
 const code={plaster,wood:timber,floor}[key];
 return {key,apply(shader){
  shader.vertexShader='varying vec3 studioPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   studioPosition=(modelMatrix*vec4(transformed,1.)).xyz;`);
  shader.fragmentShader='varying vec3 studioPosition;\n'+shader.fragmentShader.replace('#include <common>','#include <common>\n'+formulas)
   .replace('#include <opaque_fragment>',`vec3 point=studioPosition;
    ${code}
    #include <opaque_fragment>`);
 }};
}

// Seven angled walnut slats shade the narrow upper window. Their real shadows
// cross the workbench. Batch the matching acoustic fins into the same draw.
function windowJoinery(scene,day){
 const ribs=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({
  color:0x65432e,roughness:.63,envMapIntensity:.24
 }),25);
 const pose=new THREE.Object3D();
 function slat(i,x,y,z,w,h,d,angle){
  pose.position.set(x,y,z);
  pose.scale.set(w,h,d);
  pose.rotation.x=angle;
  pose.updateMatrix();
  ribs.setMatrixAt(i,pose.matrix);
  // Vary the stain with a fixed rhythm so the grain keeps its place after reload.
  ribs.setColorAt(i,new THREE.Color().setScalar(.63+.26*Math.sin(i*2.4)));
 }
 for(let i=0;i<7;i++)slat(i,2.025,3.50-i*.086,-2.32,2.84,.012,.093,.32);
 for(let i=0;i<18;i++)slat(i+7,-.413+i*.056,1.80,-2.392,.038,3.60,.056,0);
 ribs.material.onBeforeCompile=s=>{
  s.uniforms.skyDay=day;
  s.vertexShader='varying vec3 fin;\n'+s.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\nfin=(instanceMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='varying vec3 fin;uniform float skyDay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float front=smoothstep(-2.397,-2.362,fin.z);
    float distanceY=abs(fin.y-1.665);
    float beam=1./(1.+18.*distanceY*distanceY);
    float shaft=1./(1.+2.5*distanceY*distanceY);
    outgoingLight+=vec3(.003,.052,.133)*front*(beam+.23*shaft)*(1.-.81*skyDay);
    #include <opaque_fragment>`);
 };
 ribs.material.customProgramCacheKey=()=>'reef-sidelight';
 ribs.name='Walnut screen';
 ribs.castShadow=true;
 ribs.receiveShadow=true;
 scene.add(ribs);
}

// Small, depth-tested light halos and dust share one geometry. These live in
// the room and disappear behind objects. No scene copy, blur or render target.
export function addPracticalLights(scene,day,mobile){
 windowJoinery(scene,day);
 const vertices=[],properties=[],coords=[],colours=[],indices=[];
 function quad(x,y,z,w,h,kind,seed,colour){
  const i=vertices.length/3;
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   vertices.push(x,y,z);
   properties.push(w,h,kind,seed);
   coords.push(u,v);
   colours.push(...colour);
  }
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 // Round lamps (0) face the lens. Strip lights (1) stay attached to the shelf.
 quad(2.67,1.02,-1.90,.63,.63,0,.12,[.46,.21,.065]);
 quad(-2.60,1.24,1.48,.58,.74,0,.226,[.27,.126,.036]);
 // The whole halo sits just ahead of the curved shade at oblique angles.
 quad(lampShade.x,lampShade.y-.054,lampShade.z,shadeRadius*1.64,.082,0,.184,[.196,.096,.022]);
 for(let i=0;i<3;i++)quad(-1.65,.96+i*.69,-1.88,1.25,.125,1,0,[.24,.111,.028]);
 quad(.078,1.697,-2.021,.52,.16,1,0,[.021,.27,.44]);
 quad(.078,1.715,-2.15,.77,.6,0,.01,[.0,.076,.13]);
 quad(.33,1.28,.91,.28,.31,0,.036,[.02,.087,.13]);
 // A fixed distribution keeps the initial image reproducible.
 let state=1212;
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 for(let i=0;i<(mobile?30:72);i++){
  const r=.002+rand()*.006;
  quad(-1.94+rand()*4.6,.73+rand()*1.9,-1.92+rand()*3.6,r,r,2,rand()*32,[.62,.47,.21]);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setIndex(indices);
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
 geometry.setAttribute('local',new THREE.Float32BufferAttribute(properties,4));
 geometry.setAttribute('tint',new THREE.Float32BufferAttribute(colours,3));
 const time={value:0};
 const material=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
  uniforms:{day,time},
  vertexShader:`
    uniform float day,time;
    attribute vec4 local;
    attribute vec3 tint;
    varying vec2 vUv;
    varying vec3 radiance;
    varying float strip;
    void main(){
      vec3 p=position;
      vec2 corner=local.xy*uv;
      float phase=local.w;
      float light=1.-.91*day;
      bool dust=local.z>1.5;
      strip=local.z==1.?1.:0.;
      if(dust){
        float t=phase+time*(.10+.04*sin(phase));
        p+=vec3(.14*sin(t),.105*sin(2.*t+phase),.12*cos(t));
        float glint=.5+.5*sin(4.*t);
        light=mix(.15,.64,day)*glint*glint;
      }
      if(strip>.5)p.xy+=corner;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      if(strip<.5)eye.xy+=corner;
      if(local.z<.5)eye.z+=phase;
      vUv=uv;
      radiance=tint*light*smoothstep(.40,1.25,-eye.z);
      gl_Position=projectionMatrix*eye;
    }`,
  fragmentShader:`
    varying vec2 vUv;
    varying vec3 radiance;
    varying float strip;
    void main(){
      vec2 r=abs(vUv);
      if(strip>.5)r.x=smoothstep(.67,1.,r.x);
      float d=dot(r,r);
      float glow=max(0.,1.-d)/(1.+(strip>.5?14.:8.)*d);
      gl_FragColor=vec4(radiance*glow,1.);
    }`
 });
 const lights=new THREE.Mesh(geometry,material);
 lights.name='Practical light halos';
 lights.renderOrder=4;
 lights.raycast=()=>{};
 scene.add(lights);
 return {update(dt,still){if(!still)time.value+=dt;}};
}
