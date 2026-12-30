import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {shouldRender,renderClock,compactRenderer,qualityProfile,renderRatio,shadowDue} from '../explore/performance.mjs';

test('active scheduling preserves 60 fps on 90 and 144 Hz panels without catching up after a stall',()=>{
  for(const hz of [60,90,120,144]){
    let last=-Infinity,count=0;
    for(let i=0;i<hz*3;i++){
      const now=i*1000/hz;
      if(shouldRender(now,last,false)){last=renderClock(now,last,false,false);count++;}
    }
    assert.equal(count,180);
  }
  assert.equal(renderClock(1000,20,false,false),1000);
  assert.equal(renderClock(1005,1000,false,true),1005);
});

test('rotation keeps phones on compact models and respects the drawing-buffer budget',()=>{
  assert.equal(compactRenderer(390,844,true),true);
  assert.equal(compactRenderer(844,390,true),true);
  assert.equal(compactRenderer(844,390,false),false);
  assert.equal(compactRenderer(1440,900,false),false);
  const mobile=qualityProfile(0,true),desktop=qualityProfile(0,false);
  assert.equal(renderRatio(390,844,3,mobile,true),1.5);
  assert.equal(renderRatio(1440,900,1,desktop,false),1);
  assert.equal(renderRatio(3840,2160,2,desktop,false),1);
  const retina=renderRatio(1728,1117,2,desktop,false);
  assert.ok(retina>1&&retina<2);
  assert.ok(Math.round(1728*1117*retina*retina)<=4_000_000);
});

test('cached shadows update on moving objects, their final pose and sparse ambient motion',()=>{
  const state={moving:false,settling:false,animate:true,mobile:true};
  assert.equal(shadowDue(120,0,state),false);
  assert.equal(shadowDue(125,0,state),true);
  assert.equal(shadowDue(100,0,{...state,mobile:false}),true);
  assert.equal(shadowDue(5000,0,{...state,animate:false}),false);
  assert.equal(shadowDue(1,0,{...state,animate:false,moving:true}),true);
  assert.equal(shadowDue(1,0,{...state,animate:false,settling:true}),true);
});

// Recreate with gltfpack 1.3.0 from explore/assets/. Preserve the baked UVs
// as floats because they are sampled without a material texture transform.
// gltfpack -i room-lit-packed-ktx2.glb -o ../../scripts/studio/fixtures/room-mobile-source.glb -kn -km -ke -kv -cc -ce ext -si 0.45 -se 0.0015 -sp -vtf
// gltfpack -i avatar-v2-mobile-packed-ktx2.glb -o compact/avatar-v1.glb -kn -km -ke -kv -cc -ce ext -si 0.40 -se 0.003 -slb
const threeURL=new URL('../explore/vendor/three-r160.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(specifier,context,nextResolve){
  if(specifier.startsWith('three/addons/')){
    return {url:new URL('../vw-id-aura/vendor/addons/'+specifier.slice(13),import.meta.url).href,shortCircuit:true};
  }
  return specifier==='three'?{url:threeURL,shortCircuit:true}:nextResolve(specifier,context);
}});
const THREE=await import(threeURL);
const {finishHiFi}=await import('../explore/hi-fi-finish.mjs');
const {GLTFLoader}=await import('../vw-id-aura/vendor/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('../explore/vendor/meshopt_decoder.mjs');
const {createAvatarMotion,idlePose,lidClosure}=await import('../explore/avatar-motion.mjs');
const {finishInterior}=await import('../explore/interior-finish.mjs');
const {worldToDesk,mouse,switchTravel,shadeRadius,lampShade,lampBase,lampElbow}=await import('../explore/desk-layout.mjs');
const {addKeycaps}=await import('../explore/keycaps.mjs');
const {createTyping}=await import('../explore/typing.mjs');
const {fitWorkbench}=await import('../explore/workbench.mjs');
const {finishPortrait}=await import('../explore/portrait-finish.mjs');
const {addShelfObjects,hangPrint}=await import('../explore/studio-fittings.mjs');
const {screenNormal,monitorFeed,applyMonitorImage}=await import('../explore/screen-material.mjs');
const {finfoldScreen}=await import('../explore/finfold-screen.mjs');
hooks.deregister();
globalThis.self=globalThis;
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader({load(_url,done){done(new THREE.Texture())}});
async function compactScene(asset,maxBytes,maxTriangles){
  const bytes=readFileSync(new URL('../explore/assets/compact/'+asset+'.glb',import.meta.url));
  assert.ok(bytes.length<=maxBytes);
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  let triangles=0;
  scene.traverse(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
  assert.ok(triangles>0&&triangles<=maxTriangles);
  return scene;
}

test('handheld room retains the atlas, named targets and non-casting shell',async()=>{
  const room=await compactScene('room-v2',540_000,34_000);
  let mapped=0;
  room.traverse(o=>{
    const uv=o.geometry?.getAttribute('uv1');
    if(!uv)return;
    mapped++;
    for(let i=0;i<uv.count;i++){
      assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1);
    }
  });
  assert.ok(mapped>=40);
  for(const name of ['book_01','monitor_screen','library_books','record_console']){
    assert.ok(room.getObjectByName(name),name);
  }
  for(const name of ['Continuous_floor','Upper_rear_wall','Left_wall_continuation']){
    const node=room.getObjectByName(name);
    assert.equal(node.userData.castShadow,false);
    node.traverse(o=>{if(o.isMesh)assert.ok(o.userData.castShadow===false||o.parent.userData.castShadow===false)});
  }
});

test('handheld avatar retains both typing morphs, texture coordinates and head pivot',async()=>{
  const avatar=await compactScene('avatar-v1',620_000,66_000);
  const motion=createAvatarMotion(avatar);
  const setLight=finishPortrait(avatar,{mobile:true,day:0});
  setLight(1);
  const head=avatar.getObjectByName('head_surface');
  assert.equal(head.parent.name,'avatar_neck_pivot');
  let textured=false;
  head.traverse(o=>{if(o.isMesh&&o.geometry.getAttribute('uv')&&o.material.map)textured=true});
  assert.ok(textured);
  const moving=new Set();
  avatar.getObjectByName('avatar_body_matched_hand').traverse(o=>{
    for(const [name,i] of Object.entries(o.morphTargetDictionary||{})){
      const attribute=o.geometry.morphAttributes.position[i];
      for(let j=0;j<attribute.count;j++){
        if(Math.abs(attribute.getY(j))>0){moving.add(name);break;}
      }
    }
  });
  assert.deepEqual([...moving].sort(),['Typing_Left','Typing_Right']);
  motion.update(10,1,false);
  assert.ok(head.parent.rotation.y>.02);
});

test('the collar stays on the shoulders and the glasses follow both head poses',async()=>{
  const avatar=await compactScene('avatar-v1',620_000,66_000);
  avatar.position.set(1.244,.5976,.177);
  const motion=createAvatarMotion(avatar);
  finishPortrait(avatar,{mobile:true,day:0});
  const collar=avatar.getObjectByName('avatar_collar');
  assert.equal(collar.parent,avatar);
  assert.equal(collar.userData.item,'about');
  assert.ok(collar.geometry.index.count/3<=600);
  const box=new THREE.Box3().setFromObject(collar);
  assert.ok(box.min.y<1.17&&box.max.y>1.22&&box.max.y<1.25);
  const pivot=avatar.getObjectByName('avatar_neck_pivot');
  for(const side of [-1,1]){
    const temple=avatar.getObjectByName('glasses_temple_'+side);
    assert.equal(temple.parent,pivot);
    const direction=new THREE.Vector3(-.258819,0,.965926);
    const eye=new THREE.Vector3(1.1677,1.375,.241);
    const point=new THREE.Vector3();
    let end=-Infinity;
    temple.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        end=Math.max(end,point.sub(eye).dot(direction));
      }
    });
    assert.ok(end>.104&&end<.108,'temple end meets the rim');
  }
  motion.update(0,1,true,true);
  avatar.updateMatrixWorld(true);
  assert.ok(pivot.rotation.y<-.16&&pivot.rotation.x>0);
  assert.ok(box.equals(new THREE.Box3().setFromObject(collar)));
  motion.update(0,1,true,false);
  assert.equal(pivot.rotation.y,0);
  assert.equal(pivot.rotation.x,0);
});

test('blink timing has short closures and returns to rest',()=>{
  let closed=0;
  for(let i=0;i<2900;i++){
    const amount=lidClosure(i/100);
    assert.ok(amount>=0&&amount<=1);
    if(amount>.98)closed++;
  }
  assert.ok(closed>=6&&closed<36);
  assert.equal(lidClosure(0),0);
  assert.equal(lidClosure(29),0);
});

test('desk fittings replace the old props in one bounded draw and meet the desktop',async()=>{
 for(const mobile of [true,false]){
  const scene=new THREE.Scene();
  const room=await compactScene('room-v2',540_000,34_000);
  assert.ok(room.getObjectByName('mouse')&&room.getObjectByName('task_lamp'));
  fitWorkbench(scene,room,mobile,{value:0});
  assert.equal(room.getObjectByName('mouse'),undefined);
  assert.equal(room.getObjectByName('task_lamp'),undefined);
  assert.equal(scene.children.length,1);
  const g=scene.children[0].geometry;
  assert.ok(g.attributes.position.count/3<=(mobile?4800:6500));
  for(const attribute of ['position','normal','color']){
    assert.ok(g.getAttribute(attribute).array.every(Number.isFinite));
  }
  const p=g.attributes.position,v=new THREE.Vector3();
  let base=Infinity,top=-Infinity;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    if(Math.hypot(v.x-mouse.x,v.z-mouse.z)>.066)continue;
    base=Math.min(base,v.y);top=Math.max(top,v.y);
  }
  assert.ok(Math.abs(base-.8125)<.0002&&top>.848&&top<.854);
  finishInterior(scene,room,{mobile});
  const camera=new THREE.Box3().setFromObject(room.getObjectByName('camera_prop'),true);
  assert.ok(Math.abs(camera.min.y-.8725)<.0002,'camera touches cabinet');
  let highest=0;
  room.getObjectByName('chair').traverse(o=>{
    if(!o.isMesh)return;
    const {index,attributes}=o.geometry;
    for(const i of index.array){
      highest=Math.max(highest,v.fromBufferAttribute(attributes.position,i).applyMatrix4(o.matrixWorld).y);
    }
  });
  assert.ok(highest>1.08&&highest<1.12,'backrest retained without protruding into the portrait');
  for(const name of ['Desk_plant','Window_plant','Shelf_plant']){
    const pot=room.getObjectByName(name);
    let count=0;
    pot.traverse(o=>{if(o.isMesh)count++});
    assert.equal(count,1,'only the original ceramic pot remains');
  }
 }
});

function deskBounds(object,include=()=>true){
 const bounds=new THREE.Box3(),v=new THREE.Vector3();
 object.updateWorldMatrix(true,true);
 object.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const frame=worldToDesk.clone().multiply(mesh.matrixWorld),p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(frame);
   if(include(v))bounds.expandByPoint(v);
  }
 });
 assert.ok(!bounds.isEmpty());
 return bounds;
}

test('the tray stays on the desk with the mouse on the right and the lamp behind both',async()=>{
 for(const mobile of [false,true]){
  const room=await compactScene(mobile?'room-v2':'room-desktop-v1',1_160_000,200_000);
  const scene=new THREE.Scene();
  finishInterior(scene,room,{mobile});
  fitWorkbench(scene,room,mobile,{value:0});
  const desk=deskBounds(room.getObjectByName('desk'),v=>v.y>-.05);
  const keys=deskBounds(room.getObjectByName('keyboard_keys'));
  const trim=deskBounds(room.getObjectByName('room_detail_Brushed_warm_aluminum'),
   v=>Math.abs(v.x)<.33&&Math.abs(v.z)<.22&&v.y<-.007&&v.y>-.05);
  assert.ok(trim.min.x<keys.min.x&&trim.max.x>keys.max.x&&trim.min.z<keys.min.z&&trim.max.z>keys.max.z);
  assert.ok(trim.min.z>desk.min.z+.045&&trim.max.z<desk.max.z);
  const hardware=scene.getObjectByName('Workbench hardware');
  const pointer=deskBounds(hardware,v=>v.y>-.04&&v.x>.25&&v.x<.42&&v.z<.13);
  const lamp=deskBounds(hardware,v=>v.y>-.04&&v.x>.42);
  const gap=pointer.min.x-trim.max.x;
  assert.ok(gap>.012&&gap<.04,'mouse immediately to the right of the last keys');
  assert.ok(pointer.min.z>desk.min.z+.02&&pointer.max.z<keys.max.z,'same reach as the home row');
  assert.ok(lamp.min.x>pointer.max.x+.035&&lamp.min.z>pointer.max.z+.02);
  assert.ok(lamp.max.x<desk.max.x&&lamp.max.z<desk.max.z);
  const head=lampShade.clone().applyMatrix4(worldToDesk),closest=new THREE.Vector3();
  const arm=[new THREE.Line3(lampBase,lampElbow),new THREE.Line3(lampElbow,lampShade)];
  const shade=deskBounds(hardware,v=>v.y>head.y-.044);
  const leaves=scene.getObjectByName('Planter foliage');
  const p=leaves.geometry.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(leaves.matrixWorld);
   const horizontal=Math.max(0,Math.hypot(v.x-lampShade.x,v.z-lampShade.z)-shadeRadius);
   assert.ok(Math.hypot(horizontal,Math.max(0,lampShade.y-.043-v.y))>.02,'leaves clear the diffuser');
   for(const part of arm)assert.ok(part.closestPointToPoint(v,true,closest).distanceTo(v)>.055);
  }
  assert.ok(shade.min.x>deskBounds(scene.getObjectByName('monitor_back')).max.x+.035);
 }
});

// Inspect the actual posed vertices of each packed model, independently of
// the target coordinates used by the rig. A sign change catches a folded
// triangle at the thumb joint or the webs of the fingers.
function inspectHand(mesh){
 const {attributes:{position,handRest},index}=mesh.geometry;
 const frame=worldToDesk.clone().multiply(mesh.matrixWorld);
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 const vertices=[],faces=[],include=new Uint8Array(position.count);
 for(let i=0;i<position.count;i++){
  a.fromBufferAttribute(handRest,i).applyMatrix4(frame);
  if(a.z>-.015&&a.y>-.01&&a.y<.1&&Math.abs(a.x)<.26){
   vertices.push(i);include[i]=1;
  }
 }
 function normal(p,i,j,k){
  a.fromBufferAttribute(p,i);
  return b.fromBufferAttribute(p,j).sub(a).cross(c.fromBufferAttribute(p,k).sub(a));
 }
 for(let n=0;n<index.count;n+=3){
  const i=index.array[n],j=index.array[n+1],k=index.array[n+2];
  if(!include[i]&&!include[j]&&!include[k])continue;
  const v=normal(handRest,i,j,k);
  if(v.lengthSq()>0)faces.push([i,j,k,v.clone()]);
 }
 assert.ok(vertices.length>80&&faces.length>100);
 return (key,pad,isThumb)=>{
  for(const [i,j,k,rest] of faces)assert.ok(normal(position,i,j,k).dot(rest)>0,'finger surface stays outward');
  const lowest=new THREE.Vector3(0,Infinity,0);
  for(const i of vertices){
   a.fromBufferAttribute(position,i).applyMatrix4(frame).multiplyScalar(1000);
   if(a.y<lowest.y)lowest.copy(a);
   if(Math.abs(a.x-pad.x)>14||Math.abs(a.z-pad.z)>12)assert.ok(a.y>0,'neighbour clears the keybed');
  }
  assert.ok(Math.abs(lowest.x-key.x)<(isThumb?40:8)&&Math.abs(lowest.z-key.z)<10);
  assert.ok(Math.abs(lowest.y+switchTravel)<.65,'fingertip meets the dished switch top');
 };
}

test('individual fingers press the matching switch and release without drift on both avatars',async()=>{
 for(const mobile of [false,true]){
  const room=await compactScene(mobile?'room-v2':'room-desktop-v1',1_160_000,200_000);
  const bytes=readFileSync(new URL('../explore/assets/'+(mobile?'compact/avatar-v1':'avatar-v2-packed-ktx2')+'.glb',import.meta.url));
  const {scene:avatar}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const scene=new THREE.Scene();
  avatar.position.set(1.244,.5976,.177);scene.add(room,avatar);
  createAvatarMotion(avatar);
  finishPortrait(avatar,{mobile,day:0});fitWorkbench(scene,room,mobile,{value:0});
  const saved=globalThis.document;
  let kb;
  try{
   globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
   kb=addKeycaps(scene,room,mobile);
  }finally{globalThis.document=saved;}
  const bind=createTyping(avatar,kb);
  scene.updateMatrixWorld(true);
  const hands=[];
  for(const name of ['avatar_body','avatar_body_matched_hand']){
   const mesh=avatar.getObjectByName(name).getObjectByProperty('isMesh',true);
   const p=mesh.geometry.attributes.position;
   hands.push({check:inspectHand(mesh),p,initial:p.array.slice()});
  }
  const keys=room.getObjectByName('keyboard_keys').getObjectByProperty('isMesh',true);
  const caps=keys.geometry.attributes.position,initial=caps.array.slice(),pressed=new Set();
  for(let frame=0;frame<29*60;frame++){
   const pose=idlePose(frame/60);
   for(const [i,tap] of [pose.left,pose.right].entries()){
    if(!tap||tap.travel!==1||pressed.has(tap.key))continue;
    pressed.add(tap.key);bind(pose);
    const key=kb.keys.get(tap.key),pad=kb.pads[i*5+tap.finger];
    const travel=(initial[key.start*3+1]-caps.getY(key.start))*keys.matrixWorld.elements[5]*1000;
    assert.ok(Math.abs(travel-switchTravel)<.002);
    hands[i].check(key,pad,tap.finger===0);
   }
  }
  assert.equal([...pressed].sort().join(''),[...' ;ASDFERJKLUI'].sort().join(''));
  bind(idlePose(1.98,true));
  assert.deepEqual(caps.array,initial);
  for(const hand of hands)assert.deepEqual(hand.p.array,hand.initial);
  const versions=hands.map(h=>h.p.version);
  bind(idlePose(10));
  assert.deepEqual(hands.map(h=>h.p.version),versions,'no hand uploads while reading');
 }
});

test('studio detail batches have finite geometry, bounded draw costs and a working monitor target',()=>{
 for(const mobile of [true,false]){
  const scene=new THREE.Scene(),room=new THREE.Group();
  const screen=new THREE.Object3D();
  screen.name='monitor_screen';room.add(screen);
  finishInterior(scene,room,{mobile});
  assert.equal(scene.getObjectByName('monitor_back').userData.item,'work');
  assert.equal(scene.children.length,4);
  let faces=0;
  for(const {geometry} of scene.children){
   for(const attr of ['position','normal','color']){
    const values=geometry.getAttribute(attr);
    assert.equal(values.count,geometry.getAttribute('position').count);
    assert.ok(values.array.every(Number.isFinite),attr);
   }
   geometry.computeBoundingSphere();
   assert.ok(geometry.boundingSphere.radius>0 && geometry.boundingSphere.radius<5);
   faces+=geometry.getAttribute('position').count/3;
  }
  assert.ok(faces < (mobile?12000:18000),String(faces));
 }
});

test('the visible poster for either lighting mode and form factor is versioned with the room',()=>{
 const root=new URL('../explore/',import.meta.url);
 const html=readFileSync(new URL('index.html',root),'utf8');
 const js=readFileSync(new URL('light-mode.mjs',root),'utf8');
 const [,stem]=html.match(/assets\/(poster-[a-zA-Z0-9]+)-day-desktop\.jpg/);
 assert.ok(js.includes(stem+'-'));
 for(const size of ['desktop','mobile']){
  for(const mode of ['day','night']){
   const image=readFileSync(new URL('assets/'+stem+'-'+mode+'-'+size+'.webp',root));
   assert.equal(image.toString('ascii',8,12),'WEBP');
   assert.ok(image.length<(size==='mobile'?90000:200000));
  }
 }
});

test('Finfold has four lightweight 16:10 dashboard variants',()=>{
 const paths=new Set();
 for(const lang of ['en','zh'])for(const mode of ['day','night']){
  const src=finfoldScreen(lang,mode);
  assert.ok(src.includes('agent-'+lang+'-'+(mode==='day'?'light':'dark')));
  paths.add(src);
  const bytes=readFileSync(new URL('..'+src,import.meta.url));
  assert.ok(bytes.length<45_000);
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8X');
  // VP8X stores the canvas dimensions minus one as little-endian uint24.
  assert.equal(bytes.readUIntLE(24,3)+1,1280);
  assert.equal(bytes.readUIntLE(27,3)+1,800);
 }
 assert.equal(paths.size,4);
});

test('the latest monitor choice wins and obsolete GPU textures are released',async()=>{
 const released=[],shown=[],loads=[];
 const texture=id=>({id,dispose(){released.push(id)}});
 const requests=new Map();
 const feed=monitorFeed(id=>{
  loads.push(id);
  return new Promise((resolve,reject)=>requests.set(id,{resolve:()=>resolve(texture(id)),reject}));
 },image=>shown.push(image.id));
 const start=feed.select('zh',Promise.resolve(texture('zh')));
 await start;
 const a=feed.select('en'),b=feed.select('en');
 await feed.select('zh');
 requests.get('en').resolve();await Promise.all([a,b]);
 assert.deepEqual(released,['en']);
 assert.deepEqual(loads,['en']);
 const c=feed.select('zh-night'),d=feed.select('en-night');
 requests.get('en-night').resolve();await d;
 requests.get('zh-night').resolve();await c;
 const e=feed.select('fail');
 requests.get('fail').reject(new Error('offline'));await assert.rejects(e,/offline/);
 await feed.select('en-night');
 const f=feed.select('zh');
 feed.close();requests.get('zh').resolve();await f;
 assert.deepEqual(shown,['zh','en-night']);
 assert.deepEqual(released,['en','zh-night','zh']);
 assert.deepEqual(loads,['en','zh-night','en-night','fail','zh']);
});

test('both room encodings frame the display from its front and preserve the Work target',async()=>{
 for(const id of ['room-v2','room-desktop-v1']){
  const room=await compactScene(id,1_160_000,72_000);
  const screen=room.getObjectByName('monitor_screen');
  const normal=screenNormal(screen);
  assert.ok(normal.distanceTo(new THREE.Vector3(.94,0,-.342))<.01);
  const texture=new THREE.Texture();
  const mat=applyMonitorImage(screen,texture);
  assert.equal(mat.map,texture);assert.equal(mat.toneMapped,false);
  screen.traverse(o=>{
   if(!o.isMesh)return;
   assert.ok(o.geometry.getAttribute('uv'));assert.equal(o.userData.item,'work');
  });
 }
});

test('shelf detailing stays in three draw calls and the inset prints keep their click target',()=>{
 for(const mobile of [true,false]){
  const scene=new THREE.Scene();
  addShelfObjects(scene,mobile);
  assert.equal(scene.children.length,3);
  let count=0;
  for(const mesh of scene.children){
   const geometry=mesh.geometry;
   count+=geometry.getAttribute('position').count/3;
   geometry.computeBoundingBox();
   const {min,max}=geometry.boundingBox;
   assert.ok(min.y>=1.024 && max.y<1.85,'no ornament or base remains on the top shelf');
   if(mesh.userData.item==='books')assert.ok(min.y>1.71&&max.y>1.84,'the middle stack remains pickable');
   assert.ok(min.x>=-1.84 && max.x<=-.96 && min.z>=-2.385 && max.z<=-1.87);
   for(const attr of ['position','normal','color'])assert.ok(geometry.getAttribute(attr).array.every(Number.isFinite));
  }
  assert.ok(count<(mobile?8200:17000),String(count));
  assert.deepEqual(scene.children.map(m=>m.userData.item),['music','music','books']);
  hangPrint(scene,new THREE.Texture({width:600,height:400}),-1.46);
  assert.equal(scene.getObjectByName('photography_artwork').userData.item,'photography');
 }
});

test('all 36 bindings stand upright, with each title between its own seams',async()=>{
 for(const mobile of [false,true]){
  const room=await compactScene(mobile?'room-v2':'room-desktop-v1',1_160_000,200_000);
  finishInterior(new THREE.Scene(),room,{mobile});
  const books=Array.from({length:36},()=>({lo:Infinity,hi:-Infinity,top:-Infinity,titles:new Set()}));
  const v=new THREE.Vector3();
  for(const name of ['library_books','book_01'])room.getObjectByName(name).traverse(mesh=>{
   if(!mesh.isMesh)return;
   const {position,binding}=mesh.geometry.attributes;
   assert.equal(!!binding,mesh.material.name.startsWith('Book cloth'));
   for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    const row=Math.floor((v.y-1)/.69),col=Math.round((v.x+2.68)/.072);
    const dx=v.x+2.68-col*.072,h=v.y-1.026-row*.69;
    assert.ok(Math.abs(dx)<.0302&&h>=-.0002,'cover, paper and seams stay inside the slot');
    if(!binding)continue;
    const b=books[12*row+col];
    b.top=Math.max(b.top,h);
    b.titles.add(binding.getZ(i));
    assert.ok(Math.sign(binding.getX(i))===Math.sign(dx));
    const t=binding.getY(i);
    if(t<b.lo){b.lo=t;b.bottomY=h}
    if(t>b.hi){b.hi=t;b.topY=h}
   }
  });
  for(const b of books){
   assert.equal(b.titles.size,1);
   assert.ok([...b.titles][0]>=0&&[...b.titles][0]<15);
   const span=(b.topY-b.bottomY)/(b.hi-b.lo),start=b.bottomY-span*b.lo;
   assert.ok(start>.052&&start+span<b.top-.05,'ink must clear both binding seams');
  }
 }
});

test('The cabinet lights spell Arcade in mixed case and keep the game hit target',()=>{
 const scene=new THREE.Scene(),machine=new THREE.Group();
 machine.name='game_console';scene.add(machine);
 finishHiFi(scene);
 const sign=machine.getObjectByName('arcade_marquee');
 assert.equal(sign.userData.item,'games');
 // Read the dots of the actual sign, excluding the backlight and trim.
 const p=sign.geometry.getAttribute('position'),dots=[];
 for(let i=0;i<p.count;i+=6){
  const w=p.getX(i+1)-p.getX(i),h=p.getY(i+2)-p.getY(i);
  if(Math.abs(w-h)<.0001)dots.push([p.getX(i),p.getY(i)]);
 }
 const left=Math.min(...dots.map(([x])=>x)),right=Math.max(...dots.map(([x])=>x));
 const top=Math.max(...dots.map(([,y])=>y)),pitch=(right-left)/39;
 assert.ok(Math.abs(left+right+pitch)<.001);
 const grid=Array.from({length:7},()=>Array(40).fill('.'));
 for(const [x,y] of dots)grid[Math.round((top-y)/pitch)][Math.round((x-left)/pitch)]='#';
 assert.deepEqual(grid.map(line=>line.join('')),[
  '.###...'+'.......'+'.......'+'.......'+'....#..'+'.....',
  '#...#..'+'.......'+'.......'+'.......'+'....#..'+'.....',
  '#...#..'+'#.##...'+'.###...'+'.###...'+'.####..'+'.###.',
  '#####..'+'##..#..'+'#...#..'+'....#..'+'#...#..'+'#...#',
  '#...#..'+'#......'+'#......'+'.####..'+'#...#..'+'#####',
  '#...#..'+'#......'+'#...#..'+'#...#..'+'#...#..'+'#....',
  '#...#..'+'#......'+'.###...'+'.####..'+'.####..'+'.###.'
 ]);
});
