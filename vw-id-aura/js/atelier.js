import * as THREE from 'three';
import { createLens } from './lens.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createPavilion, createSky } from './pavilion.js?v=gt6-1212';
import { createFloor } from './gallery-floor.js';

const SCENES=[
  {
    name:'Blue hour', zenith:'#193461', horizon:'#95a9c8', haze:'#ffc8a5', skyPower:.71,
    sun:[-6,.65,-8], softbox:'#f4f8ff', softPower:4.85, trim:'#9bdaff', lamps:1.25,
    bounce:'#b9d5f7', key:'#fbfcff',fill:'#85b7ff',fog:'#4f6b90',roadKey:1.42,roadAmbient:.64,
    exposure:1
  },
  {
    name:'Daylight', zenith:'#639ad8', horizon:'#e9f6ff', haze:'#fff0db', skyPower:2.15,
    sun:[5,7,-4], softbox:'#fcfbf6',softPower:4.1,trim:'#f4f5ef',lamps:.18,
    bounce:'#eaf2ff',key:'#fff2dc',fill:'#bed0ec',fog:'#dce3f2',roadKey:3.45,roadAmbient:1,
    exposure:.84
  },
  {
    name:'After rain', zenith:'#0a1832',horizon:'#4f607d',haze:'#b5cdff',skyPower:.77,
    sun:[-4,5,2],softbox:'#b9d9ff',softPower:5.2,trim:'#83c8ff',lamps:2.24,
    bounce:'#859fe5',key:'#ccddff',fill:'#467edf',fog:'#192942',roadKey:.94,roadAmbient:.5,
    exposure:.94,rain:true
  }
];

export function createAtelier(container,quality) {
  // One native MSAA target and one colour transform. No full-size ping-pong
  // HDR buffers, screen-space mirror or simulated lens dirt on the displays.
  const renderer=new THREE.WebGLRenderer({
    antialias:true,powerPreference:'high-performance',alpha:false,
    preserveDrawingBuffer:quality.capture
  });
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.info.autoReset=false;
  container.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Interactive ID.AURA vehicle');
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.029,425);
  camera.position.set(5.8,1.9,6.2);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.enablePan=false;
  controls.target.set(0,.7,0);controls.minDistance=3.5;controls.maxDistance=12;
  controls.maxPolarAngle=Math.PI*.495;controls.update();
  const sky=createSky();
  const pavilion=createPavilion();
  const floor=createFloor(renderer,quality);
  const showroom=new THREE.Group();
  showroom.name='Gallery';
  showroom.add(pavilion.mesh,floor.mesh);
  scene.add(sky.mesh,showroom,floor.contact.roadContact);

  const hemi=new THREE.HemisphereLight('#ccddee','#4f5262',.52);
  const key=new THREE.DirectionalLight();
  key.castShadow=true;
  const fill=new THREE.DirectionalLight();
  const rim=new THREE.DirectionalLight();
  fill.position.set(-4.38,4.1,-5.4);
  rim.position.set(5.6,3.9,-3.8);
  const broad=new THREE.DirectionalLight('#dcecff',.55);
  broad.position.set(-1.45,1.4,6);
  scene.add(hemi,key,key.target,fill,rim,broad);

  let sceneIndex=0,active=true,heading=0;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const probes=new Map();
  // Bake the visible architecture and sky at belt-line height into the
  // specular lookup. All reflecting surfaces see the same fixtures.
  function environment() {
    const id=Number(active)*3+sceneIndex;
    if(probes.has(id))return probes.get(id).texture;
    // Fixed probe time keeps repeated shots consistent after cache eviction.
    sky.update(0);pavilion.update(0);
    const shot=new THREE.Scene();
    const skyCopy=sky.mesh.clone();
    shot.add(skyCopy,hemi.clone(),fill.clone(),rim.clone(),broad.clone());
    const principal=key.clone();principal.castShadow=false;
    shot.add(principal);
    if(active) {
      shot.add(pavilion.mesh);
      pavilion.mesh.position.y=-1;
    }
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(260,260),
      new THREE.MeshBasicMaterial({color:active?'#242e3a':'#293343'}));
    ground.rotation.x=-Math.PI/2;ground.position.y=-1;shot.add(ground);
    // Broad light sources for the clearcoat. Keep the reflectors in the
    // probe so that they never occlude the orbit or cast shadows on the car.
    const cards=[];
    if(active){
      const power=[.67,.69,.71][sceneIndex];
      const card=(x,y,z,w,h,rgb,roll)=>{
        const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({
          uniforms:{radiance:{value:new THREE.Color(...rgb).multiplyScalar(power)}},
          vertexShader:`varying vec2 st;
            void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`uniform vec3 radiance;varying vec2 st;
            void main(){
              vec2 f=abs(st*2.-1.);
              float feather=(1.-smoothstep(.52,1.,f.x))*(1.-smoothstep(.58,1.,f.y));
              gl_FragColor=vec4(radiance*feather,1.);
            }`
        }));
        panel.position.set(x,y,z);
        panel.lookAt(0,0,0);panel.rotateZ(roll);
        cards.push(panel);shot.add(panel);
      };
      card(-1,3,5.1,15,1.18,[3.13,3.89,4.43],-.057);
      card(.1,2.15,-5.9,16,1.25,[4.17,4.39,5.11],.073);
      card(-4.7,3.02,1.1,8.7,1.12,[1.5,1.93,2.45],-.171);
      card(5.1,2.7,-1.5,6.7,.69,[3.2,3.41,3.63],-.15);
      card(1,5.8,.3,8.3,2.6,[1.55,1.84,2.25],.8);
      // Feathered light from the curved walls. Bake once into the same
      // probe as the softboxes, outside the real-time render path.
      const cove=new THREE.Mesh(new THREE.CylinderGeometry(6,6,4.8,128,1,true),new THREE.ShaderMaterial({
        uniforms:{power:{value:power}},
        side:THREE.BackSide,
        transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        vertexShader:`varying vec3 local;
          void main(){local=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float power;varying vec3 local;
          float grad(float v,float center,float fall){ float q=(v-center)/fall;return exp(-q*q); }
          void main(){
            vec3 dir=normalize(local);
            float h=local.y/6.;float side=abs(dir.z);
            float az=atan(dir.z,dir.x);
            float slope=.026*sin(az*2.-1.92)+.061;
            float bar=grad(h,slope,.073)*.56+grad(h,slope+.052,.016)*.81;
            float gradient=grad(h,.212,.22)*.53;
            float crest=grad(h,.397-.049*dir.z,.041)*.82;
            float longwall=grad(dir.x,.56,.215)+grad(dir.x,-.68,.29);
            vec3 led=vec3(.82,.92,1.)*(bar+gradient)*(side*(.61+longwall*1.16)+.077);
            led+=vec3(1.,.933,.842)*crest*(.09+.45*side);
            led+=vec3(.8,.86,1.)*grad(h,.22,.285)*grad(dir.z,-.546,.194)*.44*max(0.,-dir.x);
            gl_FragColor=vec4(led*power,1.);
          }`
      }));
      cove.position.y=1.36;cards.push(cove);shot.add(cove);
    }
    const result=pmrem.fromScene(shot,.008,.1,425);
    for(const card of cards){card.geometry.dispose();card.material.dispose();}
    if(active) {
      pavilion.mesh.position.y=0;
      showroom.add(pavilion.mesh);
    }
    ground.geometry.dispose();ground.material.dispose();
    probes.set(id,result);
    if(probes.size>(quality.tier==='LOW'?2:4)){
      const oldest=probes.keys().next().value;
      probes.get(oldest).dispose();probes.delete(oldest);
    }
    return result.texture;
  }
  function lighting() {
    const p=SCENES[sceneIndex];
    showroom.visible=active;
    sky.apply(p,!active);pavilion.apply(p);floor.apply(p);
    renderer.toneMappingExposure=p.exposure;
    scene.fog=new THREE.Fog(p.fog,active?29:65,active?185:p.rain?180:235);
    hemi.color.set(p.bounce);hemi.intensity=active?(sceneIndex===1?1.04:.72):p.roadAmbient;
    broad.visible=active;
    broad.intensity=.41;
    key.color.set(p.key);key.intensity=active?(sceneIndex===1?1.78:1.02):p.roadKey;
    key.target.position.set(0,0,active?0:-7.5);
    if(active)key.position.set(-2.08,10.85,1.22);
    else key.position.fromArray(p.sun).normalize().multiplyScalar(56).add(key.target.position);
    fill.color.set(p.fill);fill.intensity=active?.75:.42;
    rim.color.set(p.rain?'#ffc58a':'#e8f5ff');rim.intensity=active?.49:.23;
    const extent=active?5.7:31;
    const size=quality.tier==='LOW'?1024:2048;
    if(key.shadow.mapSize.x!==size){
      key.shadow.map?.dispose();key.shadow.map=null;
      key.shadow.mapSize.set(size,size);
    }
    Object.assign(key.shadow.camera,{
      left:-extent,right:extent,top:extent,bottom:-extent,near:.25,far:active?28:107
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.autoUpdate=!active;
    key.shadow.needsUpdate=true;
    key.shadow.bias=active?-.00043:-.00016;
    key.shadow.normalBias=active?.022:.026;
    scene.environment=environment();
    setHeading(heading);
  }
  // The road module keeps the car at the origin and rotates its neighbourhood.
  // Keep exterior shadows in the same world reference frame as the buildings.
  const upAxis=new THREE.Vector3(0,1,0);
  function setHeading(angle) {
    heading=angle;
    if(active)return;
    sky.setHeading(angle);
    key.position.fromArray(SCENES[sceneIndex].sun).normalize()
      .applyAxisAngle(upAxis,angle).multiplyScalar(56).add(key.target.position);
  }
  function setScene(i) {
    if(!Number.isInteger(i)||!SCENES[i]||sceneIndex===i)return;
    sceneIndex=i;lighting();
  }
  function setShowroomActive(on) {
    if(active===on)return;
    active=on;lighting();
  }
  // Road lighting adds lamps and removes the studio softbox. Prepare its
  // program variants during idle time, before the first drive. A read-only
  // compilation scene keeps the live light rig and door hierarchy intact.
  function prepareRoad(road){
    if(quality.capture||!renderer.extensions.has('KHR_parallel_shader_compile'))return;
    const idle=window.requestIdleCallback?.bind(window)??(fn=>setTimeout(fn,120));
    async function warm(mirror){
      if(!active||document.hidden||renderer.getContext().isContextLost())return;
      const pass=new THREE.Scene();
      pass.environment=scene.environment;pass.fog=scene.fog;
      pass.children=scene.children.filter(o=>o!==showroom&&o!==broad&&o!==road);
      for(const part of road.children){
        if(part.isSpotLight){
          const beam=part.clone();
          beam.castShadow=part===road.children.find(o=>o.isSpotLight)&&quality.tier!=='LOW'&&sceneIndex!==1;
          pass.add(beam);
        }else pass.children.push(part);
      }
      // The rear-view camera uses a linear render target. Its fragment
      // programs differ from the tone-mapped driver's view.
      const previous=renderer.getRenderTarget();
      const target=mirror?new THREE.WebGLRenderTarget(1,1):null;
      let compiled;
      try{
        if(target)renderer.setRenderTarget(target);
        compiled=renderer.compileAsync(pass,camera);
      }finally{
        if(target){renderer.setRenderTarget(previous);target.dispose();}
      }
      await compiled;
    }
    const prepare=async mirror=>{
      try{
        await warm(mirror);
        if(!mirror&&active)idle(()=>prepare(true));
      }catch(error){console.warn('Road preview unavailable',error);}
    };
    idle(()=>prepare(false));
  }
  function getRenderSize(){
    const {drawingBufferWidth:width,drawingBufferHeight:height}=renderer.getContext();
    // Native output uses no intermediate colour target.
    return {width,height,composerWidth:width,composerHeight:height,pixelRatio:renderer.getPixelRatio(),direct:true};
  }
  function resize() {
    const pixelRatio=quality.capture?1:Math.min(devicePixelRatio,quality.dprCap);
    if(pixelRatio!==renderer.getPixelRatio())renderer.setPixelRatio(pixelRatio);
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    const {width,height}=getRenderSize();
    floor.resize(width,height);
    renderer.domElement.dataset.resolution=width+'x'+height;
  }
  quality.onChange(()=>{resize();lighting();});
  resize();lighting();
  const lens=createLens(renderer,quality);
  function render(t=quality.capture?0:performance.now()*.001) {
    renderer.info.reset();
    if(controls.enabled) {
      if(active){
        // Limit the orbit to the unobstructed volume below the skylight.
        controls.maxDistance=Math.min(controls.maxDistance,12.3);
        const radius=Math.max(.01,camera.position.distanceTo(controls.target));
        controls.minPolarAngle=Math.acos(Math.min(1,(9.4-controls.target.y)/radius));
      } else controls.minPolarAngle=0;
      controls.update();
    }
    const elapsed=document.body.dataset.reducedMotion==='true'?0:t;
    sky.update(elapsed);pavilion.update(elapsed);
    if(floor.contact.update(renderer,scene,active))key.shadow.needsUpdate=true;
    renderer.render(scene,camera);
    lens();
  }
  return {
    scene,camera,controls,renderer,resize,setScene,setHeading,SCENES,setShowroomActive,prepareRoad,render,getRenderSize,
    ready:floor.ready,getScene:()=>sceneIndex,
    setIntro(on){showroom.userData.intro=on;}
  };
}
