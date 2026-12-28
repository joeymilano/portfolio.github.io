import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {skin} from './skin.js';
import {dashGuide,cabinCue} from './light-guide.js';
import {flutedInsert,upholstery} from './touring.js';
import {installEncoder} from './controller.js';
import {installThermals} from './thermals.js';
import {installSkyglass,skyPoint} from './skyglass.js?v=gt6-1214';
import {consoleSize,consoleU,textureU,freecut} from './freecut.js';
import {doors,parked} from './controls.js';

export function createVehicle(quality,onProgress=()=>{}){
  const group=new THREE.Group();group.name='AURA_GT';
  // Keep screens, controls and the driver's eye in the same frame when
  // fitting the shared cabin under the lower Fastback windscreen.
  const cockpit=new THREE.Group();cockpit.name='Cockpit';group.add(cockpit);
  const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('assets/draco/'));
  const state={ready:false,error:null,paint:'#165566',lights:true};
  let descriptor,source,steering,thermals,encoder,illuminateDash;
  const bodies=new Map(),panels=[],upholster=upholstery();
  const rig=()=>({actions:[],guides:[],keyLights:[],pivots:[],hinges:[],paints:new Set(),lamps:new Set()});
  const inside=rig();
  let cabinRoot,active,actions=[],guides=[],keyLights=[],hinges=[];
  const ray=new THREE.Raycaster();ray.layers.enable(5);
  const ignition={value:1.5},direction={value:0};
  // Offset along the axle, independent of the car's showroom/road yaw.
  // In road mode world Z runs down the road, not across the light bar.
  const lateral={value:new THREE.Vector2(0,1)};
  function opticalSequence(m,role){
    m.customProgramCacheKey=()=>role+'-optics-v3';
    m.onBeforeCompile=shader=>{
      shader.uniforms.ignition=ignition;
      shader.uniforms.lateral=lateral;
      shader.uniforms.directionSign=direction;
      shader.vertexShader='uniform vec2 lateral;varying float ledSpan;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nledSpan=dot(lateral,(modelMatrix*vec4(transformed,1.)).xz);');
      shader.fragmentShader='uniform float ignition,directionSign;varying float ledSpan;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n'+(role==='Signal'
          ?'totalEmissiveRadiance*=step(.0,ledSpan*directionSign);'
          :'totalEmissiveRadiance*=smoothstep(-.11,.08,ignition-abs(ledSpan));'));
    };
  }
  const probe=new THREE.Vector3();
  const glass=new THREE.MeshPhysicalMaterial({color:0x101b29,roughness:.084,metalness:0,
    clearcoat:.68,clearcoatRoughness:.087,transparent:true,opacity:.27,depthWrite:false,
    side:THREE.DoubleSide,envMapIntensity:.79});
  // Sort the laminate by its actual outward normal. Otherwise the far
  // side window can be blended on top of the windshield in a quarter view.
  glass.forceSinglePass=true;
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fGlass=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      bool inside = cameraPosition.y<1.52 && cameraPosition.y>.42 && length(cameraPosition.xz)<1.37;
      if(!inside&&!gl_FrontFacing)discard;
      diffuseColor.a=inside?mix(.048,.39,fGlass):mix(.855,.984,fGlass);
      // Tinted laminate. Roll off only the exterior reflection, leaving the
      // view from the driving position and the display untouched.
      if(!inside){
        float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight*=vec3(.72,.84,1.)/(1.+peak*3.9);
      }
      #include <opaque_fragment>`);
  };
  // Leave clearance between the driver-side bevel and the panoramic cowl.
  const consoleOffset=.016;
  function perforatedHide(m){
    const panel=m.clone();
    panel.customProgramCacheKey=()=>'aura-nappa';
    panel.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        // The unwrapped wheel and inserts carry the same metric coordinates.
        // Fade the staggered holes into their average colour at grazing angles.
        vec2 grid=vNormalMapUv*89.;
        float footprint=max(length(dFdx(grid)),length(dFdy(grid)));
        grid.x+=.5*mod(floor(grid.y),2.);
        float d=length(fract(grid)-.5);
        float aa=clamp(footprint*.58,.022,.36);
        float hole=1.-smoothstep(.158-aa,.158+aa,d);
        float visibility=1.-smoothstep(.27,.86,footprint);
        diffuseColor.rgb*=mix(.958,1.-.59*hole,visibility);
      `);
    };
    return panel;
  }
  function prepare(root,{hinges,actions,guides,keyLights,lamps,paints}){
    const inserts=new Map();
    const oldHousing=[];
    root.traverse(o=>{
      const tags=o.userData;
      // The new display, cradle, air registers and temperature packs share
      // one coordinate system. Remove their baked predecessors in full.
      if(o.isMesh&&(tags.name||o.name).startsWith('Infotainment')){
        oldHousing.push(o);return;
      }
      if(tags.steering)steering=o;
      if(tags.door&&doors.includes(tags.door))hinges.push({node:o,door:tags.door,
        angle:descriptor.doors.find(d=>d.id===tags.door).openAngle});
      if(tags.action==='mode'&&tags.pressDown){
        tags.action='volumeDial';
        if(tags.backlight)tags.backlight='volumeDial';
      }
      if(tags.action)actions.push({node:o,initial:o.position.clone(),bridge:tags.pressDown});
      if(!o.isMesh||tags.tripoB)return;
      if((tags.name||o.name).startsWith('Screen ')){o.visible=false;return;}
      const role=tags.materialRole||o.material.name;
      if(tags.fluted)inserts.set(tags.fluted,flutedInsert(o));
      if(tags.highStop)o.material=o.material.clone();
      const m=o.material;
      // The original three vent bars share a batch with the console bridge
      // edge trim. Remove only the bars, keeping the side returns intact.
      if((tags.name||o.name).startsWith('Recessed console bridge')&&role==='Smoked chrome'){
        const g=o.geometry,p=g.getAttribute('position'),index=g.getIndex();
        if(index){
          const trim=[],bar=i=>p.getY(i)>.72&&Math.abs(p.getZ(i))<.13;
          for(let t=0;t<index.count;t+=3){
            const a=index.getX(t),b=index.getX(t+1),c=index.getX(t+2);
            if(!(bar(a)&&bar(b)&&bar(c)))trim.push(a,b,c);
          }
          g.setIndex(trim);
        }
      }
      o.castShadow=role!=='Glass';o.receiveShadow=true;
      m.envMapIntensity=.66;
      // Retain the measured grain, with a satin clear coat over the veneer.
      // glTF exports the source texture without the Blender stain multiplier.
      if(role==='American walnut'){
        m.color.setRGB(.79,.304,.129);
        m.envMapIntensity=.49;
        m.normalScale.setScalar(.41);
        m.map.anisotropy=quality.tier==='LOW'?2:4;
      }
      if(['Carpet','Felt','Weave','Wool inlay','Woven'].includes(role)){
        m.roughnessMap=null;m.roughness=.89;m.envMapIntensity=.26;
        m.normalScale.setScalar(.18);
      }
      if(role.includes('leather')||role.startsWith('Leather •')){
        m.roughnessMap=null;m.roughness=.57;m.envMapIntensity=.48;
        m.normalScale.setScalar(.41);
        m.normalMap?.repeat.setScalar(3.8);
        if(tags.perforated)o.material=perforatedHide(m);
        // The wheel pad already carries local occlusion. The outdoor
        // shadow map is too coarse to resolve the fine inset and thread.
        if(role==='Porcelain leather'&&o.name.startsWith('Nappa')){
          o.receiveShadow=false;
          o.material=m.clone();
          o.material.normalMap=m.normalMap.clone();
          o.material.normalMap.repeat.setScalar(2.45);
          o.material.normalScale.setScalar(.33);
        }
      }
      if(role==='Roundel silver'){m.envMapIntensity=1.12;}
      if(role==='Paint'){
        paints.add(m);m.color.set(state.paint);m.metalness=.68;m.roughness=.239;
        m.clearcoat=.97;m.clearcoatRoughness=.09;m.envMapIntensity=1.13;
        // Subtle sub-pixel metallic flake. Limit the derivative to prevent
        // high-frequency sparkle when the camera pulls away from the paint.
        m.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 metalLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmetalLocal=position;');
          shader.fragmentShader='varying vec3 metalLocal;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            vec3 pFlake=floor(metalLocal*1300.);
            float grain=fract(sin(dot(pFlake,vec3(113.5,56.1,73.3)))*1494.634);
            roughnessFactor+=(grain-.5)*.026/(1.+length(fwidth(vViewPosition))*900.);
          `).replace('#include <opaque_fragment>',`
            // Soft shoulder for the direct specular return on coated panels.
            float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
            float excess=max(0.,peak-.46);
            outgoingLight*=1.-(excess*excess)/((1.52+excess)*max(.001,peak));
            #include <opaque_fragment>
          `);
        };
      }
      if(role==='Milled edge'||role==='Tungsten'||role==='Reflector')m.envMapIntensity=1.14;
      if(role==='Crystal lens'){
        m.depthWrite=false;m.transparent=true;m.opacity=.135;o.renderOrder=2;o.castShadow=false;
      }
      if(role==='Glass'){o.material=glass;o.renderOrder=3;o.receiveShadow=false;}
      if(['Headlight','Taillight','Signal'].includes(role)&&!tags.ambient){
        if(role==='Taillight'){m.emissive.set('#ff041c');m.color.set('#710009');m.toneMapped=false;}
        if(role==='Signal'){m.color.set('#3c2413');m.emissive.set('#ff920d');}
        if(!tags.highStop)opticalSequence(m,role);
        m.userData.strength=m.emissiveIntensity;m.userData.lampType=tags.highStop?'High stop':role;lamps.add(m);
      }
      if(tags.backlight){
        o.material=m.clone();o.material.toneMapped=false;
        keyLights.push({key:tags.backlight,mat:o.material,node:o});
      }
      if(tags.ambient){
        o.material=m.clone();o.material.color.setHex(0x142233);
        const id=tags.ambient,z=doors.includes(id)?'doors':id;
        const light=new THREE.PointLight(0x8de7ff,0,.51,1.6);
        // Light sources sit just inside each physical guide. Door lamps inherit
        // the door transform, so the pool of light moves with the door.
        o.geometry.computeBoundingBox();
        const center=o.geometry.boundingBox.getCenter(new THREE.Vector3());
        o.localToWorld(center);o.parent.worldToLocal(center);
        light.position.copy(center);
        if(z==='doors')light.position.z+=id.endsWith('L')?.067:-.067;
        if(z==='dash'){
          light.position.set(.41,.868,.478);
          // Terminate emission just inside each end of the measured acrylic
          // return. Its solid cap remains visible when the door swings out.
          illuminateDash=dashGuide(o.material,o.geometry.boundingBox.max.z);
        }
        if(z==='foot'){
          // Clear the lower bolster and illuminate both footwells past the tunnel.
          o.visible=false;
          light.position.set(.523,.427,.411);
          const opposite=light.clone();opposite.position.z*=-1;
          guides.push({node:o,id,z,light:opposite});
        }
        if(z==='console')light.position.set(.078,.571,-.21);
        guides.push({node:o,id,z,light});
      }
    });
    for(const mesh of oldHousing){mesh.removeFromParent();mesh.geometry.dispose();}
    for(const g of guides){
      g.node.parent.add(g.light);
      if(inserts.has(g.id))g.insert=inserts.get(g.id);
    }
  }
  function rigWheels(root,pivots){
    for(const wheel of descriptor.wheels){
      // The calliper hangs from the upright. Only the disc, rim and tyre
      // turn around the axle as distance accumulates.
      const upright=new THREE.Group(),rolling=new THREE.Group();
      upright.position.fromArray(wheel.position);
      upright.add(rolling);root.add(upright);root.updateMatrixWorld(true);
      const parts=[];
      root.traverse(o=>{
        if(!o.isMesh)return;
        if(o.userData.wheel===wheel.name)parts.push([rolling,o]);
        if(o.userData.upright===wheel.name)parts.push([upright,o]);
      });
      for(const [parent,part] of parts)parent.attach(part);
      pivots.push({upright,rolling});
    }
  }
  function addPanels(canvases){
    panels.push(...installSkyglass(cockpit,descriptor,canvases));
    const screen=descriptor.screens.find(o=>o.kind==='console');
    Object.assign(screen,consoleSize);
    screen.position[0]-=consoleOffset;
    const texture=new THREE.CanvasTexture(canvases.console);
    texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
    const o=freecut(texture);
    o.position.fromArray(screen.position);o.rotation.y=screen.rotationY;
    o.userData.panel='console';o.name='Display · console';
    thermals=installThermals(o);
    cockpit.add(o);panels.push(o);
  }
  // Only the articulated Tripo B asset is loaded for Fastback. Its glass,
  // mirror faces, door leaves and caliper inserts share the source UV atlas.
  const paintTone={value:new THREE.Color(state.paint)};
  const reveal={value:1.5},stopLevel={value:1},signal={value:0};
  async function loadBody(style,onProgress){
    const url=style==='fastback'?descriptor.fastbackExterior.model:descriptor.touring.levels[quality.tier];
    if(style==='fastback'){
      const {MeshoptDecoder}=await import('../vendor/meshopt_decoder.js');
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    const {scene:root}=await loader.loadAsync(url+'?v='+descriptor.version,onProgress);
    if(style!=='fastback')return root;
    const materials=new Set(),textures=new Set();
    root.traverse(o=>{
      if(!o.userData.tripoB)return;
      const pane=o.userData.materialRole==='Glass';
      o.castShadow=!pane;o.receiveShadow=!pane;
      if(pane)o.renderOrder=3;
      if(o.userData.rearView){
        // Keep the atlas UV for parked views. The live mirror target uses
        // its own planar mapping in the optical pass.
        o.geometry.setAttribute('uv1',o.geometry.getAttribute('_reflection'));
      }
      const m=o.material;
      if(materials.has(m))return;
      materials.add(m);
      m.envMapIntensity=.88;
      for(const map of [m.map,m.roughnessMap,m.emissiveMap]){
        if(map){map.anisotropy=quality.tier==='LOW'?2:4;textures.add(map);}
      }
      if(pane){m.depthWrite=false;m.side=THREE.DoubleSide;m.forceSinglePass=false;}
      m.customProgramCacheKey=()=> 'tripo-b18-'+Number(pane);
      m.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{coachColour:paintTone,welcomeSpan:reveal,stopLevel,signal});
        shader.vertexShader='varying vec3 scanPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nscanPosition=position*'+descriptor.fastbackExterior.scale.toFixed(8)+';');
        shader.fragmentShader='uniform vec3 coachColour;uniform float welcomeSpan,stopLevel,signal;varying vec3 scanPosition;\n'+shader.fragmentShader
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            float coverage=smoothstep(.10,.86,texelRoughness.r);
            float ao=clamp(dot(diffuseColor.rgb,vec3(.23,.64,.13))/.058,.21,1.10);
            ao=mix(ao,1.,smoothstep(.52,.92,ao)*.76);
            diffuseColor.rgb=mix(diffuseColor.rgb,coachColour*ao,coverage);
          `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            float on=smoothstep(-.11,.08,welcomeSpan-abs(scanPosition.z));
            float rear=step(scanPosition.x,-1.93)*step(.084,scanPosition.y);
            float flash=step(.599,signal*scanPosition.z)*step(1.77,abs(scanPosition.x));
            float led=max(totalEmissiveRadiance.r,totalEmissiveRadiance.g);
            totalEmissiveRadiance*=mix(on,max(on,stopLevel),rear);
            totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(2.6,.60,.016)*led,flash);
          `);
        if(pane)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          #ifdef FLIP_SIDED
            // Low interior reflection at the eye, visible edge tint on an open door.
            float edge=1.0-abs(dot(normal,normalize(vViewPosition)));
            float closeUp=1.0-smoothstep(.9,2.55,length(vViewPosition));
            float side=smoothstep(.59,.70,abs(scanPosition.z));
            diffuseColor.a=mix(.20+.35*side,.022+.04*side,closeUp)+.32*edge*edge;
            outgoingLight=mix(vec3(.048,.082,.11),outgoingLight,.21);
          #endif
          #include <opaque_fragment>
        `);
      };
    });
    if(quality.tier==='LOW'&&typeof createImageBitmap==='function'){
      for(const map of textures){
        const bitmap=map.image;
        if(bitmap.width<=2048)continue;
        try{
          map.image=await createImageBitmap(bitmap,{resizeWidth:2048,resizeHeight:2048,resizeQuality:'high',
            premultiplyAlpha:'none',colorSpaceConversion:'none'});
          map.needsUpdate=true;bitmap.close?.();
        }catch{ /* Keep the source if this browser lacks bitmap resampling. */ }
      }
    }
    return root;
  }
  function stageBody(style,root){
    const body=rig();
    root.updateMatrixWorld(true);
    prepare(root,body);
    if(style==='fastback'){
      // B stores the carrier and rotating assembly separately in the GLB.
      // Steering turns both. Only the tyre, wheel and brake disc roll.
      for(const {name} of descriptor.wheels){
        const upright=root.getObjectByName(name);
        if(upright?.userData.axle!==name)throw Error('Missing B axle '+name);
        const rolling=upright.children.find(o=>o.userData.spin===name);
        const caliper=upright.children.find(o=>o.userData.caliper===name);
        if(!rolling||!caliper)throw Error('Incomplete B wheel assembly '+name);
        body.pivots.push({upright,rolling,caliper,radius:upright.userData.radius});
      }
      if(body.hinges.length!==4)throw Error('Missing B door hinge');
    }else rigWheels(root,body.pivots);
    bodies.set(style,{root,...body});
  }
  function mount(style){
    source?.removeFromParent();
    cockpit.visible=true;
    active=bodies.get(style);
    source=active.root;source.visible=true;group.add(source);
    actions=inside.actions.concat(active.actions);
    guides=inside.guides.concat(active.guides);
    keyLights=inside.keyLights.concat(active.keyLights);
    hinges=active.hinges;
    // The two glass roofs share the cabin. Keep the roof console and
    // centre mirror on their respective mounts as the header moves.
    const coupe=style==='fastback';
    cockpit.position.set(coupe?-.286:0,coupe?-.081:0,0);
    cabinRoot.traverse(o=>{
      const name=o.userData.name||o.name;
      // The rear bench stays over the axle. The floor is anchored to the
      // undertray while the footwell follows the instrument panel.
      if(name.startsWith('Rear left ')||name.startsWith('Rear right ')){
        o.position.set(-cockpit.position.x,coupe ? .029 : 0,0);
      }else if(name.startsWith('Cabin enclosure')){
        // Align the two cabin belt mounts to B's posts, restoring their
        // original local coordinates when the user selects Touring.
        if(name.includes('Leather')){
          const p=o.geometry.attributes.position;
          if(!o.userData.mounts){
            const mounts=[];
            for(let i=0;i<p.count;i++)if(p.getY(i)>1.11&&p.getX(i)>-.32)mounts.push([i,p.getX(i)]);
            o.userData.mounts=mounts;
          }
          for(const [i,x] of o.userData.mounts)p.setX(i,x-(coupe ? .207 : 0));
          p.needsUpdate=true;
        }
        const floor=/Felt|Carpet/.test(name);
        const aft=name.includes('Leather');
        o.position.set(aft ? -cockpit.position.x : 0,coupe && floor ? .096 : 0,0);
        o.scale.y=coupe && floor ? .895 : 1;
      }
      if(name.startsWith('Overhead console'))o.position.set(coupe?-.037:0,coupe?-.04:0,0);
      if(name.startsWith('Rear view'))o.position.y=coupe?-.03:0;
    });
    upholster(cabinRoot,style==='touring');
    if(style==='touring')upholster(source,true);
    group.updateMatrixWorld(true);
    state.style=style;state.exterior=coupe?'tripo-b':'touring';
  }
  // Keep the playing audio, cabin, displays and camera intact during a change.
  // A failed download leaves the previous car fully usable.
  async function changeBody(style,valid){
    if(!bodies.has(style))stageBody(style,await loadBody(style));
    if(!valid())return false;
    mount(style);return true;
  }
  async function load(canvases,style='touring'){
    state.ready=false;state.error=null;
    try{
      const r=await fetch('assets/models/aura/vehicle.json?v=b18-1228');
      if(!r.ok)throw Error('Vehicle manifest '+r.status);
      descriptor=await r.json();
      const progress=[0,0];
      const weights=style==='fastback'?[.89,.11]:[.5,.5];
      const updateProgress=i=>e=>{
        progress[i]=e.total?e.loaded/e.total:0;
        onProgress(progress.reduce((sum,n,j)=>sum+n*weights[j],0));
      };
      const [outside,cabin]=await Promise.all([
        loadBody(style,updateProgress(0)),
        loader.loadAsync(descriptor.cabin+'?v='+descriptor.version,updateProgress(1))
      ]);
      cabinRoot=cabin.scene;cabinRoot.updateMatrixWorld(true);
      prepare(cabinRoot,inside);cockpit.add(cabinRoot);
      encoder=installEncoder(cockpit,inside.actions);
      stageBody(style,outside);mount(style);
      addPanels(canvases);
      state.ready=true;onProgress(1);return true;
    }catch(e){state.error=e.message;console.error(e);return false;}
  }
  function pick(camera,x,y,cabin=false){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    const hits=ray.intersectObjects([source,cockpit].filter(Boolean),true);
    const isGlass=o=>o.material===glass||o.userData.materialRole==='Glass';
    const visible=i=>i.object.visible&&i.object.isMesh;
    let hit=hits.find(visible);
    if(cabin&&hit&&isGlass(hit.object)){
      // Only the side mirror is adjustable through a closed side window.
      // An ordinary tap on the glazing still belongs to its hinged door.
      const behind=hits.find(i=>visible(i)&&!isGlass(i.object));
      if(behind?.object.userData.rearView)hit=behind;
    }
    if(!hit)return null;
    const {object:o,uv}=hit;
    const {panel,action}=o.userData;
    if(cabin&&o.userData.rearView)return {action:'rearView:'+o.userData.rearView};
    if(panel)return {panel,u:panel==='console'?consoleU(uv.x):uv.x,v:1-uv.y};
    if(o.userData.rocker)return thermals.pick(o.userData.rocker,hit.point);
    if(action||o.userData.backlight)return {action:action||o.userData.backlight,bridge:!!o.userData.pressDown};
    for(let parent=o;parent;parent=parent.parent)if(parent.userData.door)return {action:'door-'+parent.userData.door};
    return null;
  }
  function press(action,time,bridge=false){
    for(const a of actions)if(a.node.userData.action===action&&!!a.bridge===bridge)a.at=time;
  }
  function upload(changes){
    for(const o of panels)if(changes?.[o.userData.panel]!==false){
      o.material.map.needsUpdate=true;
    }
  }
  const targetPaint=new THREE.Color();
  let lightAt=0;
  function update(s,dt,instant=false,playing=false){
    if(!state.ready)return;
    thermals?.update(s,dt,instant);
    const direct=instant||s.reducedMotion;
    const {pivots,paints,lamps}=active;
    const weight=direct?1:1-Math.exp(-dt*12);
    for(const h of hinges){
      const target=Number(s.doors[h.door])*h.angle;
      const angle=THREE.MathUtils.lerp(h.node.rotation.y,target,weight*.65+(direct?.35:0));
      h.node.rotation.y=Math.abs(angle-target)<1e-5?target:angle;
    }
    for(const item of actions){
      if(item.at==null)continue;
      const phase=Math.min(1,(s.time-item.at)/.2);
      const stroke=s.reducedMotion?0:Math.sin(Math.PI*phase);
      if(item.bridge)item.node.position.y=item.initial.y-stroke*.0016;
      else item.node.position.x=item.initial.x+stroke*.002;
      if(phase>=1)item.at=null;
    }
    // Steering controls can browse the panorama while console keys stay
    // dedicated to media. Only the button being pushed moves and brightens.
    const mediaLegend=playing?'pause':'play';
    for(const {key,mat,node} of keyLights){
      const browsing=!node.userData.pressDown&&s.focusSlot>=0&&['previous','next','play','mode'].includes(key);
      if(node.userData.legend)node.visible=node.userData.legend===(browsing?'page':mediaLegend);
      const active=actions.some(a=>a.node===node&&a.at!=null);
      const cue=browsing||key==='mode';
      mat.emissive.lerp(probeColor.set(active?'#ffffff':cue?skin(s).glow:'#dae8f5'),weight);
      const power=s.pedestrian?.06:active?1.32:browsing?.95:cue?.65:.58;
      mat.emissiveIntensity+=(power-mat.emissiveIntensity)*weight;
    }
    encoder?.(s,dt,direct,skin(s).glow);
    if(steering)steering.rotation.x=s.steer||0;
    for(const [i,{upright,rolling,radius}] of pivots.entries()){
      rolling.rotation.z=-(s.distance-s.startDistance)/(radius||descriptor.wheelRadius);
      upright.rotation.y=i<2?(s.steer||0)/7:0;
    }
    if(s.lights&&!state.lights)lightAt=s.time;
    ignition.value=s.ignition??(direct||!parked(s)?1.5:Math.min(1.5,Math.max(0,s.time-Math.max(s.startedAt,lightAt))*1.85));
    lateral.value.set(Math.sin(group.rotation.y),Math.cos(group.rotation.y));
    direction.value=s.turnDirection==='left'?-1:1;
    state.paint=s.paint;state.lights=s.lights;
    targetPaint.set(s.paint);for(const m of paints)m.color.lerp(targetPaint,weight);
    paintTone.value.lerp(targetPaint,weight);
    state.displayPaint=state.style==='fastback'?paintTone.value.getHex():paints.values().next().value?.color.getHex();
    reveal.value=s.lights?ignition.value:-1;
    stopLevel.value=!parked(s)&&(s.pedestrian||s.power<-14)?2.25:0;
    signal.value=!parked(s)&&s.turnDirection!=='straight'&&s.nextTurnMeters<50&&s.time%1<.52?direction.value:0;
    const welcome=direct?1:Math.min(1,(s.time-s.startedAt)*1.5);
    for(const m of lamps){
      const {lampType}=m.userData;
      const signal=lampType==='Signal',stop=lampType==='High stop';
      const braking=(lampType==='Taillight'||stop)&&!parked(s)&&(s.pedestrian||s.power<-14);
      if(stop){m.emissiveIntensity=braking?3.8:0;continue;}
      const on=signal?!parked(s)&&s.turnDirection!=='straight'&&s.nextTurnMeters<50&&s.time%1<.52:s.lights||braking;
      m.emissiveIntensity=on?welcome*(signal?3:braking?4.9:m.userData.strength):0;
    }
    const cue=cabinCue(s,direct,parked(s),skin(s).glow);
    illuminateDash?.(cue);
    for(const item of guides){
      const {z,light,node,id}=item;
      const lamp=s.lamps[z];if(!lamp)continue;
      let color=lamp.colour,level=s.lighting?lamp.level:0;
      const side=id.endsWith('L')?-1:id.endsWith('R')?1:0;
      if(!direct&&s.reactive&&parked(s)&&s.beat>0)level*=.58+s.beat*.85;
      if(!direct&&s.time-s.startedAt<1.8)level*=Math.max(0,Math.min(1,(s.time-s.startedAt)*2-(z==='dash'?0:z==='console'?.8:1.4)));
      if(cue&&!cue.welcome&&z==='doors'&&(!cue.side||cue.side===side)&&(!cue.warning||id.startsWith('F'))){
        color=cue.color;level=cue.warning?1:Math.max(level,cue.level);
      }
      if(cue?.warning&&z==='dash'){color=cue.color;level=1;}
      light.color.lerp(probeColor.set(color),weight);
      light.intensity=level*(z==='foot'?.32:z==='doors'?.041:.066);
      node.material.emissive.copy(light.color);
      node.material.emissiveIntensity=level*(z==='foot'?1.8:1.04);
      node.material.toneMapped=false;
      if(item.insert){
        item.insert.emissive.copy(light.color);
        item.insert.emissiveIntensity=1.05*level;
      }
    }
    for(const o of panels)o.material.color.setScalar(s.brightness);
  }
  const probeColor=new THREE.Color();
  function screenPoint(kind,u,v,camera){
    const o=panels.find(p=>p.userData.panel===kind);
    if(!o)return;
    const {width,height}=o.geometry.parameters;
    if(kind==='console')u=textureU(u);
    probe.set((u-.5)*width,(.5-v)*height,0);
    if(kind==='ribbon'||kind==='cluster')skyPoint(o,u,v,probe);
    o.localToWorld(probe).project(camera);
    return [(probe.x+1)*innerWidth/2,(1-probe.y)*innerHeight/2];
  }
  function actionPoint(name,camera,bridge){
    const anchor=thermals?.anchors.get(name);
    if(anchor){
      anchor.node.localToWorld(probe.fromArray(anchor.point)).project(camera);
      return [(probe.x+1)*innerWidth/2,(1-probe.y)*innerHeight/2];
    }
    // At grazing angles the centre of a key body is behind its neighbour.
    // Project the illuminated legend on the face when the GLB provides one.
    const faces=actions.filter(a=>a.node.visible&&a.node.userData.action===name&&
      (bridge==null||!!a.bridge===bridge)).map(a=>a.node);
    const legends=faces.filter(o=>o.userData.backlight===name||o.name==='Audio · level indicator');
    for(const o of legends.length?legends:faces){
      const g=o.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      g.boundingBox.getCenter(probe);
      o.localToWorld(probe).project(camera);
      if(Math.max(Math.abs(probe.x),Math.abs(probe.y),Math.abs(probe.z))<=1)
        return [(probe.x+1)*innerWidth/2,(1-probe.y)*innerHeight/2];
    }
  }
  async function drivingSource(){return source.clone(true);}
  async function trafficSource(shape){return (await loader.loadAsync(descriptor.traffic[shape]+'?v=lumen12')).scene;}
  function cloneCar(root=source,perception=false,shape=null) {
    if(!root)return null;
    const copy=root.clone(true),pivotGroup=new THREE.Group(),wheelPivots=[];
    copy.visible=true;
    copy.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=true;o.receiveShadow=false;o.material=o.material.clone();
      if(perception) {
        if(o.userData.inner)o.visible=false;
        const role=o.userData.materialRole||o.material.name;
        o.material.envMapIntensity=.25;o.material.metalness=.12;o.material.roughness=.57;
        if(role==='Paint'){
          if(o.userData.tripoB)o.material.map=null;
          o.material.color.set('#a5afb2');
        }
        if(role==='Glass'){o.material.color.set('#344047');o.material.opacity=1;o.material.transparent=false;}
      }
    });
    pivotGroup.add(copy);pivotGroup.rotation.y=Math.PI/2;
    if(!shape&&copy.getObjectByName('WheelFrontL')?.userData.axle){
      copy.traverse(o=>{
        if(o.userData.door||o.userData.axle)o.rotation.y=0;
        if(o.userData.spin){o.rotation.z=0;wheelPivots.push(o);}
      });
      return {group:pivotGroup,wheelPivots,wheelRadius:descriptor.fastbackExterior.radius};
    }
    for(const wheel of (shape?descriptor.trafficWheels:descriptor.wheels)) {
      const pivot=new THREE.Group();pivot.position.fromArray(wheel.position);copy.add(pivot);copy.updateMatrixWorld(true);
      const members=[];copy.traverse(o=>{if(o.isMesh&&o.userData.wheel===wheel.name)members.push(o);});
      members.forEach(o=>pivot.attach(o));wheelPivots.push(pivot);
    }
    return {group:pivotGroup,wheelPivots,wheelRadius:shape?.375:descriptor.wheelRadius};
  }
  return {group,state,load,changeBody,update,upload,press,pick,actionPoint,screenPoint,cloneCar,drivingSource,trafficSource,
    hingePosition(id){
      return hinges.find(h=>h.door===id)?.node.position.toArray()||descriptor.doors.find(d=>d.id===id).hinge;
    },
    get bodyInstance(){return source?.uuid;},
    get wheelAngles(){
      return Object.fromEntries((active?.pivots||[]).map(({rolling,upright,caliper},i)=>{
        const angles={roll:rolling.rotation.z,steer:upright.rotation.y};
        if(caliper){
          const orientation=caliper.parent.quaternion.clone().multiply(caliper.quaternion);
          const euler=new THREE.Euler().setFromQuaternion(orientation,'YXZ');
          angles.caliperRoll=euler.z;
          angles.caliperSteer=euler.y;
        }
        return [descriptor.wheels[i].name,angles];
      }));
    },
    get cockpitOffset(){return cockpit.position;},
    instrumentPoint(kind,u,v){
      const mesh=panels.find(o=>o.userData.panel===kind);
      return skyPoint(mesh,u,v,new THREE.Vector3());
    },
    holdKey:(action,on)=>thermals?.hold(action,on),
    moveRocker:(seat,dir,time,centre=false)=>thermals?.move(seat,dir,time,centre),
    get doorAngles(){return Object.fromEntries(hinges.map(h=>[h.door,h.node.rotation.y]));},
    get descriptor(){return descriptor;}};
}
