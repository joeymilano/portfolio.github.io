import * as T from 'three';
import {worldGeometry} from './reef-geometry.mjs?v=20261202-reef2';

// The gap between the floating shelves and the window is 1.07 m wide.
// The full tank footprint rests on its own cabinet against the rear wall.
export function createReefTank(scene,library,initialDay) {
  const tank=new T.Group();
  tank.name='reef_display';tank.position.set(.078,-.004,-2.07);scene.add(tank);
  const mat=(color,roughness=.6,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const wood=document.createElement('canvas');wood.width=192;wood.height=384;
  const ctx=wood.getContext('2d'),grain=ctx.createImageData(wood.width,wood.height);
  for(let y=0;y<wood.height;y++)for(let x=0;x<wood.width;x++){
    const vein=x+.9*Math.sin(y*.023+x*.058)+1.8*Math.sin(y*.008+x*.13);
    const tone=7*Math.sin(vein*.29)+3*Math.cos(vein*2.3)+1.7*Math.sin(x*4.1+y*.32);
    const i=4*(y*wood.width+x);grain.data[i]=98+tone;grain.data[i+1]=69+tone*.8;
    grain.data[i+2]=49+tone*.64;grain.data[i+3]=255;
  }
  ctx.putImageData(grain,0,0);const veneer=new T.CanvasTexture(wood);veneer.colorSpace=T.SRGBColorSpace;
  const oak=mat(0xaf9a84),walnut=mat(0x988070),trim=mat(0x222b2c,.39,.48);
  oak.map=walnut.map=veneer;
  const glass=new T.MeshPhysicalMaterial({color:0x96d5d2,roughness:.08,metalness:.13,transparent:true,opacity:.13,depthWrite:false});
  const seam=new T.MeshBasicMaterial({color:0x90c2ba,transparent:true,opacity:.46});
  function mesh(name,geometry,material,x,y,z){
    const m=new T.Mesh(geometry,material);m.name=name;m.position.set(x,y,z);tank.add(m);m.userData.item='aquarium';return m;
  }
  const box=(name,w,h,d,x,y,z,material)=>mesh(name,new T.BoxGeometry(w,h,d),material,x,y,z);
  box('recessed plinth',.84,.075,.39,0,.0375,0,trim);
  const cabinet=box('walnut aquarium cabinet',.956,1.015,.51,0,.5825,0,walnut);cabinet.castShadow=cabinet.receiveShadow=true;
  for(const side of [-1,1]){
    box('flush door',.465,.964,.016,side*.235,.573,.259,oak);
    box('inset pull',.12,.009,.005,side*.112,.999,.269,trim);
  }
  box('cabinet top',.97,.026,.54,0,1.103,0,oak);
  box('leveling mat',.934,.013,.496,0,1.1225,0,trim);
  const base=1.129,w=.932,h=.51,d=.494;
  const daylight={value:initialDay},waterTime={value:0};
  // The back pane is frosted glass. The light gradients stay behind the real reef.
  const backing=new T.ShaderMaterial({
    uniforms:{day:daylight,t:waterTime},
    vertexShader:`varying vec2 pane; void main(){pane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pane;uniform float day,t;
    void main(){
      float h=smoothstep(0.,1.,pane.y);
      vec3 deep=mix(vec3(.009,.020,.074),vec3(.012,.100,.126),day);
      vec3 top=mix(vec3(.027,.105,.24),vec3(.085,.42,.45),day);
      float beam=pane.x+.29*(1.-pane.y)+.012*sin(t*.24+pane.y*4.);
      float shafts=pow(.5+.5*cos(beam*27.+sin(beam*34.)),6.)*.065;
      vec3 light=mix(deep,top,h)+vec3(.54,.90,1.)*shafts*(.24+.76*day)*h;
      gl_FragColor=vec4(light,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  box('frosted back pane',w,h,.008,0,base+h/2,-d/2,backing);
  // A local fill models the narrow hood light without adding a room-wide light.
  function submerged(material,gait=null){
    material.onBeforeCompile=shader=>{
      shader.uniforms.tankDay=daylight;shader.uniforms.tankTime=waterTime;
      shader.vertexShader='varying vec3 tankPoint;uniform float tankTime;\n'+shader.vertexShader;
      if(gait){
        shader.uniforms.tankGait=gait;
        shader.vertexShader='uniform vec2 tankGait;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float tail=1.-smoothstep(-.50,.18,position.x);
        transformed.z+=.085*tail*tail*tankGait.y*sin(tankGait.x+position.x*7.);`);
      }
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        tankPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
      shader.fragmentShader='varying vec3 tankPoint;uniform float tankDay,tankTime;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        float lit=max(0.,dot(n,normalize(vec3(-.38,.84,.55))));
        vec2 p=tankPoint.xz*36.+tankPoint.y*9.;
        float water=sin(p.x+.58*cos(p.y+tankTime*.41))+cos(p.y*.86+.72*sin(p.x*.91-tankTime*.32));
        float caustic=pow(max(0.,1.-abs(water)*2.4),3.)*lit;
        vec3 lamp=mix(vec3(.19,.39,.85),vec3(.93,1.04,.96),tankDay);
        outgoingLight=outgoingLight*mix(.12,.40,tankDay)+diffuseColor.rgb*lamp*(.47+.68*lit+.45*caustic);
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey=()=>gait?'tank-swimmer-3':'tank-reef-2';
    return material;
  }
  const sandMap=document.createElement('canvas');sandMap.width=sandMap.height=192;
  const sandCtx=sandMap.getContext('2d'),grains=sandCtx.createImageData(192,192);
  let seed=3381;
  for(let y=0;y<192;y++)for(let x=0;x<192;x++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const value=176+34*(seed/4294967296)+9*Math.cos(y*.29+1.6*Math.sin(x*.034));
    const i=4*(y*192+x);grains.data.set([value,value*.94,value*.78,255],i);
  }
  sandCtx.putImageData(grains,0,0);const substrate=new T.CanvasTexture(sandMap);substrate.colorSpace=T.SRGBColorSpace;
  box('coral sand',w-.012,.031,d-.012,0,base+.016,0,submerged(new T.MeshStandardMaterial({map:substrate,roughness:.95})));
  for(const side of [-1,1]){
    box('side pane',.006,h,d,side*w/2,base+h/2,0,glass);
    box('polished edge',.005,h,.005,side*w/2,base+h/2,d/2,seam);
    box('lamp riser',.012,.105,.013,side*.36,base+h+.036,-.011,trim);
  }
  box('waterline',w-.012,.003,d-.012,0,base+h-.023,0,glass);
  box('front pane',w,h,.005,0,base+h/2,d/2,glass);
  box('light housing',.80,.022,.069,0,base+h+.091,0,trim);
  const led=new T.MeshBasicMaterial();
  box('light strip',.78,.004,.054,0,base+h+.079,0,led);
  const fish=[];
  if(library){
    library.updateMatrixWorld(true);
    const shapes=new Map();
    function specimen(key,rotation){
      if(shapes.has(key))return shapes.get(key);
      const original=library.getObjectByName(key),g=worldGeometry(original,rotation);
      g.computeBoundingBox();const bounds=g.boundingBox,size=bounds.getSize(new T.Vector3());
      const center=bounds.getCenter(new T.Vector3()),scale=1/Math.max(size.x,size.z);
      g.translate(-center.x,-bounds.min.y,-center.z);g.scale(scale,scale,scale);
      const shape={g,material:original.material};shapes.set(key,shape);return shape;
    }
    // Two reef islands leave a winding sand channel and open water at the front.
    const colonies=[
      ['boulder_01',-.281,.022,-.041,.33,.92,0x939284],
      ['boulder_01',.275,.020,-.093,.31,-.72,0x9d9887],
      ['boulder_01',-.127,.024,.048,.12,-1.9,0xafaa95],
      ['staghorn',-.32,.121,-.10,.243,.68,0xaf8caf],
      ['staghorn',.32,.107,-.13,.177,-1.20,0xc69a77],
      ['plate',.186,.101,-.038,.182,.9,0xc4a68e],
      ['brain',-.233,.067,.076,.097,.38,0xadc89a],
      ['plate',-.35,.077,.062,.133,-1.41,0xaa99ad],
      ['brain',.352,.043,.042,.121,-.84,0xa1b58e]
    ];
    for(const [key,x,y,z,size,angle,tint] of colonies){
      const {g,material}=specimen(key,key==='brain'?[-.7071068,0,0,.7071068]:null);
      const paint=material.clone();paint.color.multiply(new T.Color(tint));paint.roughness=.85;
      const m=mesh(key,g,submerged(paint),x,base+y,z);m.scale.setScalar(size);m.rotation.y=angle;
    }
    for(const [key,length] of [['clown',.163],['tang',.209],['copper',.181]]){
      const original=library.getObjectByName(key),paint=original.material.clone();
      paint.roughness=.47;paint.metalness=.03;
      const gait={value:new T.Vector2(fish.length*1.74,.6)};
      const m=mesh(key,worldGeometry(original),submerged(paint,gait),0,0,0);m.userData.gait=gait;
      m.scale.setScalar(length);fish.push(m);
    }
  }
  const moon=new T.Color(0x739bfa),sun=new T.Color(0xffedd2);
  const lanes=[[-.142,.146,.158,.184,.010,.028,.48,.35],[.014,.398,-.016,.293,.015,.050,.32,2.42],[.16,.278,.114,.177,.010,.038,.38,2.60]];
  function update(dt,day){
    daylight.value=day;waterTime.value+=dt;
    const time=waterTime.value;
    led.color.copy(moon).lerp(sun,day);glass.opacity=.045+.026*(1-day);
    fish.forEach((f,i)=>{
      const [cx,cy,cz,rx,ry,rz,speed,phase]=lanes[i];
      const drift=time*speed+phase+.14*Math.sin(time*.37+phase);
      const t=drift+.25*Math.sin(2*drift),rate=(speed+.0518*Math.cos(time*.37+phase))*(1+.50*Math.cos(2*drift));
      const dx=rx*Math.cos(t),dy=-1.27*ry*Math.sin(t*1.27),dz=-rz*Math.sin(t);
      const effort=Math.min(1.4,Math.hypot(dx,dy,dz)*rate*8);
      f.userData.gait.value.x+=dt*(2.7+3.6*effort);f.userData.gait.value.y=.31+.55*effort;
      f.position.set(cx+rx*Math.sin(t),base+cy+ry*Math.cos(t*1.27),cz+rz*Math.cos(t));
      f.rotation.set(.045*Math.sin(t),Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YXZ');
    });
  }
  update(0,initialDay);
  return {anchor:tank.localToWorld(new T.Vector3(0,base+h*.53,d*.5)).toArray(),update};
}
