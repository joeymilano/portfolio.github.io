import * as T from 'three';

const tau=2*Math.PI;
function surface(cols,rows,sample) {
  const positions=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    positions.push(...sample(i/cols,j/rows));uv.push(i/cols,j/rows);
    if(i<cols&&j<rows){
      const a=j*(cols+1)+i,b=a+1,c=a+cols+1;
      indices.push(a,c,b,b,c,c+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
export function makeClam(parent,shell,pattern) {
  // Orient the specimen's hinge below the scalloped lip. Fit the mantle to
  // the scanned rim so the folds line up with the two valves as they close.
  const frame=new T.Matrix4().set(-.7425741,.66606915,-.07025376,0,-.669032,-.73276794,.12428753,0,.03130439,.13929471,.98975605,0,0,0,0,1);
  const g=shell.geometry;g.applyMatrix4(frame);g.computeBoundingBox();
  const box=g.boundingBox,span=box.max.x-box.min.x;
  g.translate(-(box.max.x+box.min.x)/2,-box.min.y,-(box.max.z+box.min.z)/2);
  g.scale(1/span,1/span,1/span);
  // Intersect the actual triangles with transverse planes. Using just the
  // tallest vertex in each bin jumps between the outer scales and the lip.
  const n=112,sections=Array.from({length:n+1},()=>[]);
  const pos=g.attributes.position,index=g.index;
  for(let t=0;t<index.count;t+=3)for(let k=0;k<3;k++){
    const a=index.getX(t+k),b=index.getX(t+(k+1)%3),x=pos.getX(a),dx=pos.getX(b)-x;
    if(Math.abs(dx)<1e-7)continue;
    const from=Math.max(0,Math.ceil((Math.min(x,x+dx)+.5)*n));
    const to=Math.min(n,Math.floor((Math.max(x,x+dx)+.5)*n));
    for(let i=from;i<=to;i++){
      const f=(i/n-.5-x)/dx,h=T.MathUtils.lerp(pos.getY(a),pos.getY(b),f);
      sections[i].push([h,T.MathUtils.lerp(pos.getZ(a),pos.getZ(b),f)]);
    }
  }
  sections[0]=sections[1];sections[n]=sections[n-1];
  const root=new T.Group();root.position.set(-.72,-.72,2.5);root.rotation.y=-.29;root.scale.set(1.42,1.06,1.42);parent.add(root);
  const valves=[-1,1].map(side=>{
    const hinge=new T.Group(),m=new T.Mesh(g,shell.material);m.scale.z=side;hinge.add(m);
    m.castShadow=m.receiveShadow=true;root.add(hinge);return hinge;
  });
  pattern.colorSpace=T.SRGBColorSpace;pattern.anisotropy=4;
  const openAngle=.54,closedAngle=.30;
  function mantleAt(angle,tucked){
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const rings=sections.map(samples=>{
      const contour=samples.map(([y,z])=>[y*cos-z*sin,Math.abs(y*sin+z*cos)]);
      const top=contour.reduce((h,[y])=>Math.max(h,y),0);
      const width=contour.reduce((w,[y,z])=>y>top-.095?Math.max(w,z):w,.02);
      // Cache the upper shell envelope with two linear sweeps. Both morphs
      // sample it in constant time while building the mobile mesh.
      const step=.009,support=new Float32Array(110).fill(-1);
      for(const [y,z] of contour){
        const j=Math.min(support.length-1,Math.round(z/step));support[j]=Math.max(support[j],y);
      }
      for(let j=1;j<support.length;j++)support[j]=Math.max(support[j],support[j-1]-step*.86);
      for(let j=support.length-2;j>=0;j--)support[j]=Math.max(support[j],support[j+1]-step*.86);
      return {top,width,support,step};
    });
    const geo=surface(n,72,(u,v)=>{
      const i=Math.round(u*n),ring=rings[i],theta=v*tau,cross=Math.cos(theta),outer=Math.abs(cross);
      const shoulders=[rings[Math.max(0,i-1)],ring,rings[Math.min(n,i+1)]];
      const end=Math.min(1,.18+Math.sin(Math.PI*u)**.37*1.7);
      const width=Math.max(...shoulders.map(r=>r.width))+.026;
      const z=cross*width*end;
      const avg=(rings[Math.max(0,i-10)].top+ring.top*2+rings[Math.min(n,i+10)].top)*.25;
      let h=T.MathUtils.lerp(avg-.015,ring.top+.035,T.MathUtils.smoothstep(outer,.12,.89));
      for(const r of shoulders){
        const col=Math.min(r.support.length-1,Math.round(Math.abs(z)/r.step));
        h=Math.max(h,r.support[col]+.039);
      }
      const upper=Math.max(0,Math.sin(theta)),inlet=Math.hypot((u-.38)/.060,cross/.23),outlet=Math.hypot((u-.72)/.024,cross/.148);
      const siphons=.027*Math.exp(-((outlet-1.04)**2)/.12)-.048*Math.exp(-outlet*outlet)-.035*Math.exp(-inlet*inlet);
      const ridge=.032*Math.sin(Math.PI*outer)*upper;
      const drape=Math.sin(theta)<0?-.165*Math.abs(Math.sin(theta)):0;
      return [u-.5,h+drape+ridge+(siphons-.012*tucked)*upper,z];
    });
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,.5+.5*Math.cos(uv.getY(i)*tau));
    return geo;
  }
  const mantle=mantleAt(openAngle,0),closed=mantleAt(closedAngle,1);
  mantle.morphAttributes.position=[closed.attributes.position];
  mantle.morphAttributes.normal=[closed.attributes.normal];closed.dispose();
  const tissue=new T.Mesh(mantle,new T.MeshPhysicalMaterial({map:pattern,roughness:.56,clearcoat:.09,iridescence:.17,side:T.DoubleSide}));
  tissue.castShadow=tissue.receiveShadow=true;root.add(tissue);
  let elapsed=8;
  return {root,point:new T.Vector3(-.72,-.12,2.5),distance:2.15,act(){elapsed=0;},update(time,dt,reduced){
    elapsed+=dt;
    const tuck=reduced?(elapsed>.50&&elapsed<1.55?.64:0):Math.min(1,Math.max(0,(elapsed-.55)*10))*Math.exp(-Math.max(0,elapsed-1.02)*1.65);
    const angle=T.MathUtils.lerp(openAngle,closedAngle,tuck);
    valves[0].rotation.x=-angle;valves[1].rotation.x=angle;
    tissue.morphTargetInfluences[0]=tuck;
  }};
}

export function makeEagleRay(parent,meshes) {
  const root=new T.Group(),stroke={value:0};parent.add(root);
  const box=new T.Box3().makeEmpty();
  for(const mesh of meshes){mesh.geometry.computeBoundingBox();box.union(mesh.geometry.boundingBox);}
  const span=box.max.z-box.min.z,scale=3.6/span,midZ=(box.max.z+box.min.z)*.5;
  for(const mesh of meshes){
    const g=mesh.geometry;g.translate(-box.max.x,0,-midZ);g.scale(scale,scale,scale);g.translate(1.12,-.18,0);
    mesh.castShadow=mesh.receiveShadow=true;
    if(mesh.material.name==='Eagle_Ray'){
      mesh.material.roughness=.61;mesh.material.envMapIntensity=.46;
      mesh.material.onBeforeCompile=shader=>{
        shader.uniforms.stroke=stroke;
        shader.vertexShader='uniform float stroke;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          float span=abs(position.z)/1.8;
          float feather=smoothstep(.10,1.,span);
          float phase=stroke-span*1.92-position.x*.62;
          transformed.y+=feather*(.56*sin(phase)+.14);
          transformed.z-=sign(position.z)*feather*.12*abs(sin(phase));
          float whip=smoothstep(1.,3.2,-position.x);
          transformed.z+=whip*.20*sin(stroke*.61+position.x*1.4);`);
        shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          float r=abs(position.z)/1.8;
          float slope=sign(position.z)*smoothstep(.09,.85,r)*.53*sin(stroke-r*1.92-position.x*.62);
          objectNormal.z-=slope*objectNormal.y;`);
      };
      mesh.material.customProgramCacheKey=()=>'spotted-eagle-ray-swim';
    }
    root.add(mesh);
  }
  let encounterTime=10;
  return {root,point:new T.Vector3(),distance:4.5,act(){encounterTime=0;},update(time,dt,reduced){
    encounterTime+=dt;const a=time*.12+.43,glide=reduced?0:Math.exp(-encounterTime*.62);
    stroke.value=time*1.68;root.position.set(35+Math.sin(a)*3.4,4.55+.31*Math.sin(a*1.8),.55+Math.cos(a)*1.9);
    root.rotation.set(.19+.18*Math.sin(a*1.6)+glide*.29,Math.atan2(1.8*Math.sin(a),3.4*Math.cos(a)),.055*Math.cos(a*2));
    this.point.set(-.43,.02,0).applyQuaternion(root.quaternion).add(root.position);
  }};
}
