import {makeSchools,makeJellies} from './reef-schools.mjs?v=20261201-tide3';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.mjs?v=20260927-2';
import {sites,species} from './reef-life.mjs?v=20261201-reef1';
import {makeHabitat,waterLight,centres,seabed} from './reef-habitat.mjs?v=20261202-fauna';
import {makeClam,makeEagleRay} from './reef-encounters.mjs?v=20261202-fauna';
import {makeOcean,reefReflections} from './reef-ocean.mjs?v=20261201-tide3';

const path='/explore/assets/reef/models/',limit=T.MathUtils.clamp;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const pose=new T.Object3D();
const lagoonFog=new T.Color(0x207f93),cavernFog=new T.Color(0x10406b);
const shallows=new T.Color(0xffefcf),deepSun=new T.Color(0x91cae8);
const warmSky=new T.Color(0xddfff5),deepSky=new T.Color(0x73a8d0);

// Quantized glTF vertices are unpacked before applying scan orientation and physical scale.
function worldGeometry(mesh,rotation){
  const g=mesh.geometry.clone();
  for(const name of ['position','normal']){
    const a=g.getAttribute(name);if(!a)continue;
    const f=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){f[i*3]=a.getX(i);f[i*3+1]=a.getY(i);f[i*3+2]=a.getZ(i);}
    g.setAttribute(name,new T.BufferAttribute(f,3));
  }
  if(!g.hasAttribute('normal'))g.computeVertexNormals();
  g.applyMatrix4(mesh.matrixWorld);
  if(rotation)g.applyQuaternion(new T.Quaternion(...rotation));
  return g;
}
function prop(mesh,rotation,rock=false){
  const geometry=worldGeometry(mesh,rotation);geometry.computeBoundingBox();
  const box=geometry.boundingBox,size=box.getSize(v()),c=box.getCenter(v());
  geometry.translate(-c.x,-box.min.y,-c.z);
  const span=Math.max(size.x,size.z);
  geometry.scale(1/span,rock?1/size.y:1/span,1/span);geometry.computeBoundingSphere();
  const material=mesh.material.clone();material.roughness=.82;material.metalness=0;
  // Textures on dry coral specimens are retained beneath the simulated tissue colour.
  return {geometry,material};
}

export function createDive(canvas,callbacks,parentSignal,initialSite=0){
  const lifetime=new AbortController(),signal=lifetime.signal;
  parentSignal.addEventListener('abort',()=>lifetime.abort(),{once:true,signal});
  const coarse=matchMedia('(pointer: coarse)').matches;
  const mobile=coarse||Math.min(innerWidth,innerHeight)<620||navigator.connection?.saveData;
  const clock={value:0},maxRatio=Math.min(devicePixelRatio,mobile?1.4:1.8);
  let narrow=canvas.clientWidth<700,portrait=canvas.clientHeight>canvas.clientWidth;
  const renderer=new T.WebGLRenderer({canvas,antialias:!mobile||devicePixelRatio<1.5,powerPreference:'high-performance'});
  renderer.setPixelRatio(maxRatio);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.07,115);
  const reflection=reefReflections(renderer);scene.environment=reflection.texture;
  scene.fog=new T.FogExp2(0x207680,.038);
  const sky=new T.HemisphereLight(0xccfff2,0x526d78,1.65),sun=new T.DirectionalLight(0xfff1d6,3.15);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.5,far:55});sun.shadow.normalBias=.022;sun.shadow.bias=-.0003;
  scene.add(sky,sun,sun.target);
  const schools=makeSchools(scene,mobile);const encounters=[];let watching=false,pickedFish=null;
  const ocean=makeOcean(scene,clock),ray=new T.Raycaster(),pointer=new T.Vector2();
  const gltf=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),sources=[],owned=new Set();
  const flock=[],heroes=new Map(),swimmers=new Map(),targets=[],zoneGroups=[];
  let shadowWait=0,age=0,frame=0,last=0,disposed=false,site=0,focus=null,shark=null,mixer=null,foodTime=0,ready=false;
  let yaw=.04,pitch=.095,radius=portrait?10.5:9.6,siteX=0,fpsTime=0,fpsFrames=0,fastWindows=0;
  const look=v(),eye=v(),target=v(),wanted=v(),food=v(),home=v(),facing=v(),offset=v();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pellets=new T.InstancedMesh(new T.IcosahedronGeometry(.027,1),new T.MeshStandardMaterial({color:0xd8a155}),18);
  pellets.visible=false;pellets.frustumCulled=false;scene.add(pellets);

  // Dispose textures (including GLTFLoader image bitmaps) once per dive.
  function release(resources){
    const geos=new Set(),mats=new Set(),tex=new Set();
    for(const r of resources){r.traverse?.(o=>{if(o.geometry)geos.add(o.geometry);if(o.skeleton)o.skeleton.dispose();if(o.isInstancedMesh)o.dispose();for(const m of [].concat(o.material||[]))mats.add(m);});if(r.isTexture)tex.add(r);}
    for(const m of mats){for(const t of Object.values(m))if(t?.isTexture)tex.add(t);m.dispose();}
    for(const g of geos)g.dispose();
    for(const t of tex){t.dispose();t.source?.data?.close?.();}
  }
  async function load(name){
    const compact=mobile&&!['wreck-and-rock','reef-fish'].includes(name);
    const r=await fetch(path+(compact?'mobile/':'')+name+'.glb',{signal});if(!r.ok)throw Error(name+' '+r.status);
    const g=await gltf.parseAsync(await r.arrayBuffer(),path);
    if(disposed){release([g.scene]);throw new DOMException('Closed','AbortError');}
    g.scene.updateMatrixWorld(true);sources.push(g.scene);return g;
  }
  function scanned(g,rotation,rock=false){
    let near,far;g.scene.traverse(o=>{if(o.isMesh){if(o.name.endsWith('_distant'))far=o;else near=o;}});
    const high=prop(near,rotation,rock),low=prop(far,rotation,rock);
    // Material and index LODs are shared across colonies.
    low.material.dispose();low.material=high.material;high.distant=low;return high;
  }
  async function build(){
    const library=await Promise.all(['reef-fish','wreck-and-rock','palifera','table','brain','shark','coastal_cliff_02','staghorn','lace','boulder_01','fluted-clam','spotted-eagle-ray','echinopora','gardineroseris'].map(load));
    if(disposed)return;
    const sand=await Promise.all(['sand-diff','sand-nor_gl','clam-mantle'].map(async k=>{
      const r=await fetch(path+k+'.webp',{signal});if(!r.ok)throw Error('sand');
      const bitmap=await createImageBitmap(await r.blob(),{imageOrientation:'flipY'});
      if(disposed){bitmap.close();throw new DOMException('Closed','AbortError');}
      const t=new T.Texture(bitmap);t.needsUpdate=true;owned.add(t);return t;
    }));
    if(disposed)return;
    const [fishLib,scenery,palifera,table,brain,guardian,cliff,staghorn,lace,boulder,clam,eagle,plate,lichen]=library,props=new Map();
    for(const name of ['RockA','RockB','CoralStoneA'])props.set(name,prop(scenery.scene.getObjectByName(name),null,true));
    const rotations=[[-.7288426,.5279833,-.2642839,.3466642],[-.6996146,.0894695,.0890022,.7032874],[-.7071068,0,0,.7071068]];
    const corals=[palifera,table,brain].map((model,i)=>scanned(model,rotations[i]));
    props.set('cliff',scanned(cliff,null,true));
    props.set('boulder',scanned(boulder,null,true));
    corals.push(scanned(staghorn),scanned(lace,[.062706,-.7043209,-.7043209,-.062706]));
    for(const model of [plate,lichen]){
      let colony;model.scene.traverse(o=>{if(o.isMesh)colony=o;});
      const specimen=prop(colony);
      // A survey patch includes broken substrate below its living surface.
      // Seat its lower third inside the reef to conceal the open cut edges.
      const p=specimen.geometry.attributes.position,heights=Array.from({length:p.count},(_,i)=>p.getY(i)).sort((a,b)=>a-b);
      specimen.geometry.translate(0,-heights[Math.floor(heights.length*.32)],0);
      specimen.material.color.setRGB(.54,.48,.40);specimen.material.envMapIntensity=.27;
      corals.push(specimen);
    }
    const ship=scenery.scene.getObjectByName('SunknShip').clone(true);
    // Keep the glTF quantization transform on its node, below the placement transform.
    const wreck=new T.Group();wreck.add(ship);
    zoneGroups.push(...makeHabitat(scene,{props,corals,ship:wreck,sand:sand.slice(0,2)},clock,mobile));
    let valve;clam.scene.traverse(o=>{if(o.isMesh)valve=o;});
    const shell=prop(valve);waterLight(shell.material,clock);
    const rayMeshes=[];
    eagle.scene.traverse(o=>{if(o.isMesh)rayMeshes.push(new T.Mesh(worldGeometry(o),o.material.clone()));});
    encounters.push(makeClam(zoneGroups[0],shell,sand[2]),makeEagleRay(zoneGroups[1],rayMeshes),makeJellies(zoneGroups[2]));
    sites.forEach((s,j)=>s.residents.forEach((key,k)=>{
      const template=fishLib.scene.getObjectByName(key),geometry=worldGeometry(template);
      const lowGeometry=worldGeometry(fishLib.scene.getObjectByName(key+'_distant'));
      const material=waterLight(template.material.clone(),clock,'swim');material.roughness=.42;material.metalness=.12;material.envMapIntensity=.48;
      const count=mobile?4:6;
      for(let n=0;n<count;n++){
        const body=new T.Mesh(n?lowGeometry:geometry,material);
        body.userData.species=key;body.castShadow=n===0;body.receiveShadow=true;zoneGroups[j].add(body);
        const fish={body,key,zone:j,k,n,seed:k*1.68+n*.69+j*.35,scale:species[key][5]*(n===0?1.35:.53+(n%3)*.1)};
        body.scale.setScalar(fish.scale);body.position.copy(swimPath(fish,0,v()));
        flock.push(fish);swimmers.set(body,fish);targets.push(body);if(!n)heroes.set(key,fish);
      }
    }));
    // The skinned swimmer retains its bind hierarchy and authored swimming clip.
    shark=new T.Group();
    const rig=guardian.scene;const bounds=new T.Box3().setFromObject(rig,true),sz=bounds.getSize(v());
    const length=Math.max(sz.x,sz.z),c=bounds.getCenter(v());
    rig.scale.multiplyScalar(7.8/length);rig.position.copy(c).multiplyScalar(-7.8/length);
    const pivot=new T.Group();pivot.add(rig);shark.add(pivot);scene.add(shark);
    // The source's head faces +Z; rig orientation is corrected to our +X heading below.
    pivot.rotation.y=Math.PI*.5;
    rig.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
    mixer=new T.AnimationMixer(rig);mixer.clipAction(guardian.animations[0]).play();
    ready=true;callbacks.ready();resize();update(0);
  }
  function swimPath(f,t,out){
    const {k,n,seed,zone}=f,phase=t*(.15+species[f.key][6]*.065)+seed;
    const bx=[-2.35,1.45,3.0,-.25][k],by=[2.1,3.45,2.0,1.5][k],bz=[2.5,.2,-2.2,2.0][k];
    return out.set(centres[zone]+bx+Math.sin(phase)*1.46+(n?Math.cos(seed*2.2)*1.08:0),
      by+.28*Math.sin(phase*1.3)+(n?.36*Math.cos(seed*3):0),
      bz+Math.cos(phase)*1.17-(n?1.35+n*.47:0));
  }
  function selectSite(i){shadowWait=0;site=i;focus=null;watching=false;callbacks.watching(false);foodTime=0;yaw=.04;pitch=.095;radius=portrait?10.5:9.6;callbacks.site(i);}
  function rotate(dx,dy){yaw-=dx*.006;pitch=limit(pitch+dy*.004,-.25,1.07);}
  function magnify(factor){zoom(radius*(factor-1));}
  function zoom(delta){if(watching)radius=limit(radius+delta,site===1?2.35:1.2,10);else if(focus)radius=limit(radius+delta,.72,5);else radius=limit(radius+delta,3.35,18);}
  function encounterFit(aspect){return Math.max(1,Math.min(1.95,.75/aspect));}
  function encounter(){
    if(!ready)return;
    if(watching){selectSite(site);return;}
    focus=null;watching=true;foodTime=0;callbacks.watching(true);
    const subject=encounters[site];
    radius=subject.distance*encounterFit(camera.aspect);pitch=[.69,.57,.15][site];yaw=[.24,.91,.16][site];
    subject.act();
  }
  function inspect(key,tapped=false){if(!ready)return;
    const fish=tapped&&pickedFish?.key===key?pickedFish:heroes.get(key);if(!fish)return;
    watching=false;callbacks.watching(false);site=fish.zone;focus=fish;callbacks.site(site);
    radius=(portrait?2.9:2.2)*fish.scale;pitch=.085;yaw=.23;
  }
  function normalise(x,y){const r=canvas.getBoundingClientRect();pointer.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);ray.setFromCamera(pointer,camera);}
  function pick(x,y){
    if(!ready)return null;normalise(x,y);
    const hit=ray.intersectObjects(targets.filter(o=>o.parent.visible),false)[0];
    const local=ray.intersectObject(encounters[site].root,true)[0];
    if(local&&(!hit||local.distance<hit.distance))return 'encounter';
    pickedFish=swimmers.get(hit?.object);return pickedFish?.key||null;
  }
  function feed(x,y){
    if(!ready)return;
    if(Number.isFinite(x)){normalise(x,y);ray.ray.at(limit(radius*.72,2.5,7),food);}
    else food.copy(look).lerp(camera.position,.28);
    food.y=limit(food.y,1.0,5.2);foodTime=5.6;
  }
  function update(dt){
    const freeze=reduced.matches;age+=freeze?0:dt;clock.value=age;
    const damp=dt?1-Math.exp(-dt*4.7):1;
    siteX=T.MathUtils.lerp(siteX,centres[site],freeze?1:damp);
    zoneGroups.forEach((g,i)=>g.visible=Math.abs(centres[i]-siteX)<26||i===site);
    if(ready){
      foodTime=Math.max(0,foodTime-dt);
      for(const f of flock){
        if(!zoneGroups[f.zone].visible)continue;
        const b=f.body;swimPath(f,age,home);swimPath(f,age+.06,facing).sub(home);
        if(foodTime&&f.zone===site){wanted.copy(food).add(offset.set(Math.cos(f.seed+age*.5)*.55,.18*Math.sin(age+f.seed),Math.sin(f.seed+age*.5)*.5));home.lerp(wanted,Math.min(1,foodTime));facing.copy(home).sub(b.position);}
        b.position.lerp(home,freeze||!dt?1:1-Math.exp(-dt*(foodTime?1.6:5)));
        if(facing.lengthSq()>.00001){const angle=Math.atan2(-facing.z,facing.x);b.rotation.y+=Math.atan2(Math.sin(angle-b.rotation.y),Math.cos(angle-b.rotation.y))*(freeze||!dt?1:Math.min(1,dt*3));}
        b.rotation.z=.068*Math.sin(age*.8+f.seed);
      }
      const a=age*.095+(mobile?-.38:.24);
      shark.position.set(Math.sin(a)*5.6,4.95+.35*Math.sin(a*2),-4.8+Math.cos(a)*2.85);
      shark.visible=siteX<24;shark.rotation.set(.032*Math.sin(a),Math.atan2(Math.sin(a)*2.85,Math.cos(a)*5.6),-.035);mixer.update(freeze?0:dt*.80);
      pellets.visible=foodTime>0;
      if(foodTime){food.y=Math.max(.75,food.y-dt*.055);for(let i=0;i<pellets.count;i++){pose.position.copy(food).add(offset.set(Math.sin(i*2.7)*.22,Math.cos(i*2.6)*.19,Math.cos(i*1.2)*.16));pose.updateMatrix();pellets.setMatrixAt(i,pose.matrix);}pellets.instanceMatrix.needsUpdate=true;}
    }
    if(ready)encounters.forEach((e,i)=>{if(zoneGroups[i].visible)e.update(age,dt,freeze);});
    if(watching)target.copy(encounters[site].point);
    else if(focus)target.copy(focus.body.position);
    else target.set(siteX,site===2?2.9:2.7,0);
    look.lerp(target,freeze?1:damp);
    const bearing=focus?focus.body.rotation.y:watching&&site===1?encounters[1].root.rotation.y:0;
    const orbitYaw=yaw+bearing;
    eye.set(Math.sin(orbitYaw)*Math.cos(pitch)*radius,Math.sin(pitch)*radius,Math.cos(orbitYaw)*Math.cos(pitch)*radius).add(look);
    eye.y=Math.max(eye.y,seabed(eye.x,eye.z)+.85);camera.position.lerp(eye,freeze?1:damp);camera.lookAt(look);
    if(focus&&!narrow){camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,canvas.clientWidth*.11,0,canvas.clientWidth,canvas.clientHeight);}else if(camera.view?.enabled)camera.clearViewOffset();
    camera.updateMatrixWorld();sun.position.set(siteX-7,17,5);sun.target.position.set(siteX,0,-3);
    const depth=siteX/35,dim=T.MathUtils.smoothstep(depth,.85,2);
    scene.fog.color.copy(lagoonFog).lerp(cavernFog,limit(depth*.46,0,1));scene.fog.density=.049+depth*.008;
    sun.color.copy(shallows).lerp(deepSun,dim);sun.intensity=3.23-depth*.59-dim*.66;
    sky.color.copy(warmSky).lerp(deepSky,dim);sky.intensity=1.35-depth*.17;
    schools(age,site,siteX);
    shadowWait-=dt;
    if(shadowWait<=0||!dt){
      renderer.shadowMap.needsUpdate=true;shadowWait=mobile?1/12:1/24;
    }
    ocean(camera,depth);renderer.render(scene,camera);
    canvas.dataset.triangles=renderer.info.render.triangles;canvas.dataset.site=String(site);
  }
  function loop(now){
    frame=0;if(disposed||document.hidden)return;
    if(!last||now-last>=(reduced.matches?80:1000/60-1)){
      const dt=last?Math.min((now-last)/1000,.11):0;last=now;update(dt);
      if(!fpsTime)fpsTime=now;fpsFrames++;
      if(now-fpsTime>2600){const fps=fpsFrames*1000/(now-fpsTime);
        const ratio=renderer.getPixelRatio();
        fastWindows=ready&&!reduced.matches&&fps>53?fastWindows+1:0;
        const next=!ready||reduced.matches?ratio:fps<28?Math.max(.78,ratio-.18):fastWindows>=5?Math.min(maxRatio,ratio+.09):ratio;
        if(next!==ratio){renderer.setPixelRatio(next);fastWindows=0;}
        fpsFrames=0;fpsTime=now;
      }
    }
    frame=requestAnimationFrame(loop);
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    narrow=w<700;const newPortrait=h>w;
    if(watching)radius*=encounterFit(w/h)/encounterFit(camera.aspect);
    else if(portrait!==newPortrait)radius*=newPortrait?1.12:1/1.12;
    portrait=newPortrait;
    camera.aspect=w/h;camera.fov=portrait?58:51;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  function resume(){cancelAnimationFrame(frame);frame=0;last=0;fpsTime=0;fpsFrames=0;fastWindows=0;if(!disposed&&!document.hidden)frame=requestAnimationFrame(loop);}
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  document.addEventListener('visibilitychange',resume,{signal});resize();selectSite(initialSite);resume();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!disposed){dispose();callbacks.error();}},{signal});
  build().catch(e=>{if(!disposed){console.error('Reef dive',e);dispose();callbacks.error();}});
  function dispose(){
    if(disposed)return;disposed=true;lifetime.abort();cancelAnimationFrame(frame);observer.disconnect();mixer?.stopAllAction();
    release([scene,...sources,...owned]);sun.shadow.dispose();ocean.dispose();reflection.dispose();renderer.dispose();renderer.forceContextLoss();
  }
  return {selectSite,rotate,zoom,magnify,inspect,pick,feed,encounter,react(){if(watching)encounters[site].act();else encounter();},dispose,leaveFocus(){if(focus||watching)selectSite(site);}};
}
