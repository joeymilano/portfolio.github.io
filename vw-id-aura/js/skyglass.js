import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// A continuously bent laminate. Body coordinates run forward, up and right.
// The visible face leans into the windscreen above a recessed leather brow.
const span=1.380,half=span/2,height=.115,level=1.076;
const tilt=THREE.MathUtils.degToRad(24),sin=Math.sin(tilt),cos=Math.cos(tilt);
const divisions=120,step=span/divisions;
const bend=.090;
const depth=z=>.796-bend*(z/half)**2;

// The optical face and the touch projection share the exact tessellation,
// including the common column where the two independent textures meet.
export function skyPoint(mesh,u,v,point){
  const {width,offset,segments}=mesh.geometry.parameters;
  const k=Math.min(segments-1,Math.max(0,Math.floor(u*segments)));
  const z=offset+width*u,y=(.5-v)*height,dz=width/segments;
  const a=offset+k*dz;
  return point.set(THREE.MathUtils.lerp(depth(a),depth(a+dz),u*segments-k)+sin*y,level+cos*y,z);
}

// Shared antireflection coating on the active area and its opaque frit.
// A soft shoulder protects text against bright sky, lamps and specular glints.
// Only reflected light is compressed. The emitted pixels keep their full range.
function laminate(texture){
  const mat=new THREE.MeshPhysicalMaterial({
    map:texture,toneMapped:false,roughness:.27,specularIntensity:.13,envMapIntensity:.28
  });
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        totalEmissiveRadiance=diffuseColor.rgb;
      #endif
      diffuseColor.rgb=vec3(.00062,.00086,.0012);
    `).replace('#include <opaque_fragment>',`
      vec3 glare=max(outgoingLight-totalEmissiveRadiance,vec3(0.));
      float peak=max(glare.r,max(glare.g,glare.b));
      outgoingLight=totalEmissiveRadiance+glare*inversesqrt(1.+pow(peak/.011,2.));
      #include <opaque_fragment>
    `);
  };
  return mat;
}

function display(screen,canvas){
  screen.width*=span/1.44;
  screen.position[2]*=span/1.44;
  const {kind,width}=screen;
  const offset=screen.position[2]-width/2,segments=Math.round(width/step);
  const geometry=new THREE.PlaneGeometry(width,height,segments,1);
  geometry.parameters={width,height,offset,segments};
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8;
  const material=laminate(texture);
  const mesh=new THREE.Mesh(geometry,material),p=new THREE.Vector3();
  mesh.name='Display · '+kind;
  mesh.userData.panel=kind;
  mesh.castShadow=true;
  const {position,normal}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const u=(i%(segments+1))/segments,v=Math.floor(i/(segments+1));
    skyPoint(mesh,u,v,p);
    position.setXYZ(i,p.x,p.y,p.z);
    // Analytic normals keep the reflection continuous across the join.
    p.set(-cos,sin,-2*bend*p.z*cos/(half*half)).normalize();
    normal.setXYZ(i,p.x,p.y,p.z);
  }
  screen.height=height;
  screen.position[0]=depth(screen.position[2]);
  screen.position[1]=level;
  return mesh;
}

// Sweep a cross section between the A-pillars. Each station specifies an
// offset from the bent centreline, elevation and half breadth in mm.
function sweep(stations,n=divisions){
  const positions=[],uv=[],tri=[];
  let length=0;
  stations.forEach(([x,y,w],j)=>{
    if(j)length+=Math.hypot(x-stations[j-1][0],y-stations[j-1][1])/1000;
    for(let i=0;i<=n;i++){
      const z=w*(i/n*2-1)/1000;
      positions.push(depth(z)+x/1000,level+y/1000,z);
      uv.push(z,length);
      if(i&&j){
        const k=j*(n+1)+i;
        tri.push(k-n-2,k-n-1,k-1,k-1,k-n-1,k);
      }
    }
  });
  return surface(positions,uv,tri);
}

function surface(positions,uv,tri){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}

function endCaps(path){
  const positions=[],uv=[],tri=[];
  const profile=path.map(([x,y,w])=>new THREE.Vector2(depth(w/1000)+x/1000,level+y/1000));
  const faces=THREE.ShapeUtils.triangulateShape(profile,[]);
  for(const side of [-1,1]){
    const start=positions.length/3;
    profile.forEach(({x,y},i)=>{
      positions.push(x,y,side*path[i][2]/1000);
      uv.push(x,y);
    });
    for(const [a,b,c] of faces)tri.push(start+a,start+(side===1?b:c),start+(side===1?c:b));
  }
  return surface(positions,uv,tri);
}

export function installSkyglass(group,descriptor,canvases){
  const old=[];
  let leather;
  group.traverse(o=>{
    if(o.isMesh&&o.userData.panoramic)old.push(o);
    if(o.isMesh&&o.userData.materialRole==='Smoked leather')leather=o.material;
  });
  for(const o of old){o.removeFromParent();o.geometry.dispose();}
  const casing=new THREE.Group();
  casing.name='Skyglass · windscreen plinth';
  group.add(casing);
  const parts=new Map();
  function finish(name,color,metalness,roughness,envMapIntensity){
    const mat=new THREE.MeshStandardMaterial({name,color,metalness,roughness,envMapIntensity});
    parts.set(mat,[]);
    return mat;
  }
  const black=laminate(null);
  black.name='Fritted glass';
  parts.set(black,[]);
  const edge=finish('Dark nickel',0x807f80,.84,.28,.64);
  const seal=finish('Velvet gasket',0x0a0e14,.02,.86,.22);
  const pad=finish('Leather brow',0x242933,.04,.72,.38);
  if(leather){
    pad.normalMap=leather.normalMap;
    pad.normalScale.set(.35,.35);
    pad.roughnessMap=leather.roughnessMap;
  }
  const add=(material,stations)=>parts.get(material).push(sweep(stations));
  const lip=(h,d,w=half*1000)=>[h*sin+d*cos,h*cos-d*sin,w];
  const lower=lip(-57.5,0),upper=lip(57.5,0);
  const brow=[[-65,-138,670],[-69,-129,679],[-70,-116,693],[-67,-104,709],
    [-63,-96,720],[-56,-89,733],[-46,-81,741],[-36,-75,746],[-31,-70,748],[-30,-66,749]];
  const gasket=[brow.at(-1),[-30,-64,749],[-28,-62,749],[-24,-61,748],lip(-62.4,1,747)];
  const trim=[gasket.at(-1),lip(-62,-.15,747),lip(-61.2,-.26,747),lip(-60.85,.05,747)];
  const ends=[lip(-59.5,0,746),lip(-57.5,0,745.6),lip(-53,0,744.4),
    lip(50,0,704),lip(54,0,702),lip(57.5,0,698),lip(59.5,0,693)];
  const base=[trim.at(-1),ends[0],lower];
  const crest=[upper,ends.at(-1),lip(60,.28,693),lip(60.45,1,693),lip(60.45,2.4,693)];
  const rear=[crest.at(-1),lip(60.2,4,694),lip(59,6.4,696),lip(56,10,699),
    [49,38,705],[73,20,711],[112,-21,717],[149,-77,712],[163,-126,688]];
  add(pad,brow);
  add(seal,gasket);
  add(edge,trim);
  add(black,base);
  add(black,crest);
  add(seal,rear);
  // The glazed end pieces follow the splay of the A-pillars and meet the
  // rounded cowl. There is no opaque divider at the logical screen split.
  for(const side of [-1,1]){
    const vs=[],tex=[],faces=[];
    const path=[lower,...ends,upper];
    for(const [x,y,w] of path){
      const z=side*w/1000;
      vs.push(depth(z)+x/1000,level+y/1000,z);tex.push(z,y/1000);
    }
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(
      path.map(([,y,w])=>new THREE.Vector2(w,y)),[])){
      faces.push(a,side>0?b:c,side>0?c:b);
    }
    parts.get(black).push(surface(vs,tex,faces));
  }
  parts.get(seal).push(endCaps([...brow,...gasket.slice(1),...trim.slice(1),
    ...ends,...crest.slice(2),...rear.slice(1)]));
  for(const [material,geometries] of parts){
    const mesh=new THREE.Mesh(geometries.length===1?geometries[0]:mergeGeometries(geometries),material);
    mesh.name='Skyglass · '+material.name;
    mesh.castShadow=mesh.receiveShadow=true;
    casing.add(mesh);
  }
  return ['cluster','ribbon'].map(kind=>{
    const mesh=display(descriptor.screens.find(s=>s.kind===kind),canvases[kind]);
    group.add(mesh);
    return mesh;
  });
}
