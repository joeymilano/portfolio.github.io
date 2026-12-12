import * as THREE from 'three';

export function applyMonitorImage(screen,texture){
 // The LCD is emissive. Keep its sRGB values out of the room's ACES curve,
 // with a muted, angle-dependent reflection from the window on the cover glass.
 const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 panelPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npanelPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 panelPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 ray=normalize(panelPoint-cameraPosition);
   vec3 face=vec3(.939693,0.,-.342020);
   float tilt=1.-abs(dot(ray,face));
   vec3 glint=reflect(ray,face);
   vec2 pane=panelPoint.xy+glint.xy*(panelPoint.z+2.43)/max(.01,-glint.z);
   vec2 windowMask=1.-smoothstep(vec2(1.20,1.1),vec2(1.49,1.38),abs(pane-vec2(2.02,2.2)));
   float sheen=(.007+.12*tilt*tilt)*windowMask.x*windowMask.y;
   vec2 edge=min(vMapUv,1.-vMapUv);
   float gasket=smoothstep(0.,.009,min(edge.x*1.6,edge.y));
   outgoingLight=outgoingLight*(.85+.15*gasket)+vec3(.64,.8,1.)*(sheen+.003*tilt);
   #include <opaque_fragment>`);
 };
 screen.traverse(mesh=>{
  if(!mesh.isMesh)return;
  // Texture-free source materials allow optimization to discard screen UVs.
  // Restore coordinates from the planar screen before attaching the live image.
  if(!mesh.geometry.getAttribute('uv')){
   const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');
   const right=new THREE.Vector3(normals.getZ(0),0,-normals.getX(0)).normalize();
   const points=Array.from({length:positions.count},(_,i)=>[positions.getX(i)*right.x+positions.getZ(i)*right.z,positions.getY(i)]);
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
   mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(points.flatMap(([x,y])=>[(x-x0)/w,1-(y-y0)/h]),2));
  }
  mesh.material=material;mesh.userData.item='work';
 });
 return material;
}

// Changing language while a theme is in flight must never roll the display
// back to a stale screenshot. Retain only the displayed texture on the GPU.
export function monitorFeed(load,display){
 let active=null,wanted=null,closed=false;
 const pending=new Map();
 async function select(url,preloaded){
  if(closed)return;
  wanted=url;
  if(url===active)return;
  if(pending.has(url))return pending.get(url);
  const request=(preloaded??load(url)).then(texture=>{
   if(!texture)return;
   if(closed||url!==wanted){texture.dispose();return;}
   display(texture);
   active=url;
  }).finally(()=>pending.delete(url));
  pending.set(url,request);
  return request;
 }
 return {select,close(){closed=true;}};
}

export function screenNormal(screen){
 const plane=screen.isMesh?screen:screen.getObjectByProperty('isMesh',true);
 const normals=plane?.geometry.getAttribute('normal');
 if(!normals)return new THREE.Vector3(0,0,1);
 plane.updateWorldMatrix(true,false);
 return new THREE.Vector3().fromBufferAttribute(normals,0)
  .applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(plane.matrixWorld));
}
