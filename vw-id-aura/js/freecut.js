// The screen surface, reveal, gasket and rear housing share one contour.
// Profiles are in millimetres, measured from the front plane into the dash.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const width=1680,height=760,pitch=510/width;
const outline=[[150,0],[1466,0],[1680,674],[1530,760],[214,760],[0,86]];
export const consoleSize={width:.51,height:height*pitch/1000};
export const consoleU=u=>(u*width-120)/1440;
export const textureU=u=>(u*1440+120)/width;

// A true circular fillet tangent to each adjacent edge. Keeping the outward
// normal allows successive offsets to preserve the radius and wall thickness.
function contour(vertices,radius){
  const edge=vertices.map(([x,y],i)=>{
    const [a,b]=vertices[(i+1)%vertices.length];
    return new THREE.Vector2(y-b,a-x).normalize();
  });
  const rim=[];
  vertices.forEach(([x,y],i)=>{
    const a=edge[(i+edge.length-1)%edge.length],b=edge[i];
    const distance=radius/(1+a.dot(b));
    const cx=x-distance*(a.x+b.x),cy=y-distance*(a.y+b.y);
    const angle=Math.atan2(a.y,a.x),arc=Math.atan2(a.cross(b),a.dot(b));
    const steps=Math.ceil(Math.abs(arc)*6);
    for(let j=0;j<=steps;j++){
      const t=angle+arc*j/steps,nx=Math.cos(t),ny=Math.sin(t);
      rim.push([cx+radius*nx,cy+radius*ny,nx,ny]);
    }
  });
  return rim;
}

const pixels=contour(outline.map(([u,v])=>[(u-width/2)*pitch,(height/2-v)*pitch]),20*pitch);
function rounded(w,h,r,y=0){
  return contour([[-w/2,y+h/2],[w/2,y+h/2],[w/2,y-h/2],[-w/2,y-h/2]],r);
}

// Indexed rings share vertices around corners, with crisp normals at each
// machined break. Cap UVs are planar across the entire bounding rectangle.
function geometry(rim,profile,cap=0){
  const position=[],normal=[],uv=[],indices=[],n=rim.length;
  function ring([offset,depth,path=rim],radial,axial){
    for(const [x,y,nx,ny] of path){
      position.push((x+nx*offset)/1000,(y+ny*offset)/1000,-depth/1000);
      normal.push(nx*radial,ny*radial,axial);
      if(rim===pixels&&cap===1)uv.push(.5+x/(width*pitch),.5+y/(height*pitch));
    }
  }
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],base=position.length/3;
    // A second contour on a coplanar ring spans the vent to the outer rail.
    const dr=b[2]?1:b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dr,dz);
    ring(a,dz/length,dr/length);
    ring(b,dz/length,dr/length);
    for(let j=0;j<n;j++){
      const k=base+j,l=base+(j+1)%n;
      indices.push(k,l,k+n,l,l+n,k+n);
    }
  }
  if(cap){
    const base=position.length/3;
    ring(profile.at(-1),0,cap);
    // Convex contours support a fan even for asymmetric corner cuts.
    for(let i=1;i<n-1;i++){
      const next=base+i;
      if(cap===1)indices.push(base,next+1,next);
      else indices.push(base,next,next+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  if(uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

export function freecut(texture){
  const surface=geometry(pixels,[[0,0]],1);
  surface.parameters=consoleSize;
  // Low-reflectance cover above emissive pixels. Room reflections respond to
  // the real view vector and light probes, independent of panel brightness.
  const panel=new THREE.Mesh(surface,new THREE.MeshPhysicalMaterial({
    map:texture,toneMapped:false,
    roughness:.18,specularIntensity:.085,envMapIntensity:.22
  }));
  // Use the regular map slot so the live cabin monitor can swap in its
  // wallpaper during the observation pass without recursive feedback.
  panel.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n totalEmissiveRadiance=diffuseColor.rgb;diffuseColor.rgb=vec3(0.);');
  };
  panel.castShadow=true;
  const batches=new Map();
  function metal(name,color,metalness,roughness,envMapIntensity=.61){
    const material=new THREE.MeshStandardMaterial({name,color,metalness,roughness,envMapIntensity});
    batches.set(material,[]);
    return material;
  }
  const enamel=metal('Printed glass',0x08090b,.18,.13,.27);
  const gasket=metal('Elastomer',0x08090c,.03,.72,.2);
  const bevel=metal('Diamond cut lip',0xa4a3a1,.87,.21,.82);
  const black=metal('Black anodized shell',0x24252a,.64,.34);
  const satin=metal('Satin aluminium',0x898a8f,.79,.32);
  function add(material,rim,profile,cap){
    batches.get(material).push(geometry(rim,profile,cap));
  }
  add(enamel,pixels,[[0,0],[7.3,0],[7.9,.2],[8.3,.65],[8.5,1.2],[8.5,2.8]]);
  add(gasket,pixels,[[8.5,2.8],[8.9,2.8],[8.9,1.6],[9.2,1.6]]);
  add(bevel,pixels,[[9.2,1.6],[9.55,1.6],[10.35,2.45]]);
  add(black,pixels,[[10.35,2.45],[10.55,3.1],[10.55,8.8],[10.36,9.1],
    [10.36,9.5],[10.53,9.85],[10.2,13.6],[9.55,15.3],[8.45,16.8],[6.1,18.65],[2,20.7],[0,21]],-1);
  // The tapered neck carries the display between the dash and the two
  // pivoting temperature rockers. The carrier has a continuous air opening.
  add(black,rounded(224,147,17,-68),[[0,21],[1,23],[2,35],[8,158],[10,181]],-1);
  const rail=rounded(436,32,8,-155),vent=rounded(178,14,4,-155);
  add(black,rail,[[.7,.8],[2,2.5],[2,28],[1,44],[0,48]],-1);
  add(black,rail,[[0,.4],[.38,.43],[.7,.8]]);
  // Each rocker pivots in a separate bore, leaving the front rail unbroken between them.
  const loop=(ring,inset=0,dx=0)=>ring.map(([x,y,nx,ny])=>new THREE.Vector2(
      (x+nx*inset+dx)/1000,(y+ny*inset)/1000));
  const front=new THREE.Shape(loop(rail));
  front.holes.push(new THREE.Path(loop(vent,3)));
  const well=rounded(106,23,5.2,-155);
  for(const dx of [-156,156]){
    front.holes.push(new THREE.Path(loop(well,0,dx)));
    const path=well.map(([x,...rest])=>[x+dx,...rest]);
    add(gasket,path,[[0,16],[0,.4]]);
    add(gasket,path,[[0,16]],1);
  }
  const face=new THREE.ShapeGeometry(front).translate(0,0,-.0004);
  face.deleteAttribute('uv');batches.get(black).push(face);
  add(black,vent,[[0,0],[1,-.2],[2,.1],[3,.4]]);
  add(gasket,vent,[[0,18],[0,0]]);
  add(gasket,vent,[[0,18]],1);
  for(const dir of [-1,1]){
    const vane=rounded(172,1.2,.54,-155+dir*2.45);
    add(black,vane,[[0,.4],[0,14]]);
    add(satin,vane,[[-.35,-.2],[0,.4]]);
    add(black,vane,[[-.35,-.2]],1);
  }
  const divider=rounded(2,14,.83,-155);
  add(black,divider,[[-.55,-.8],[0,-.1],[0,17]]);
  add(black,divider,[[-.55,-.8]],1);
  // All static details, including louvres, cost five draws in total.
  for(const [material,parts] of batches){
    const part=new THREE.Mesh(parts.length===1?parts[0]:mergeGeometries(parts),material);
    part.name='Console · '+material.name;
    part.castShadow=part.receiveShadow=true;
    panel.add(part);
  }
  return panel;
}
