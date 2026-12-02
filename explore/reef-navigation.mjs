import * as T from 'three';

// Bake the occupied heights once, before swimmers join the habitat. The wreck's
// individual triangles preserve the gaps between its hull, deck and tall spars.
export function mapReef(group,center,seabed){
  const step=.4,nx=87,nz=75,x0=center-17,z0=-19;
  const heights=new Float32Array(nx*nz),layers=new Uint32Array(nx*nz);
  const dy=.52,y0=-2.2;
  const level=y=>Math.max(0,Math.min(31,Math.floor((y-y0)/dy)));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)heights[j*nx+i]=seabed(x0+i*step,z0+j*step)+.12;
  const ix=x=>Math.floor((x-x0)/step),iz=z=>Math.floor((z-z0)/step);
  function stamp(x1,z1,x2,z2,height,underside){
    const mask=underside===undefined?0:(0xffffffff>>> (31-level(height))) & (0xffffffff<<level(underside));
    const right=Math.min(nx-1,ix(x2)),back=Math.min(nz-1,iz(z2));
    for(let j=Math.max(0,iz(z1));j<=back;j++)for(let i=Math.max(0,ix(x1));i<=right;i++){
      const k=j*nx+i;
      if(underside===undefined)heights[k]=Math.max(heights[k],height);else layers[k]|=mask;
    }
  }
  const matrix=new T.Matrix4(),box=new T.Box3(),a=new T.Vector3(),b=a.clone(),c=a.clone();
  group.updateMatrixWorld(true);
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;
    if(mesh.isInstancedMesh){
      if(!g.boundingBox)g.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
        box.copy(g.boundingBox).applyMatrix4(matrix);
        stamp(box.min.x,box.min.z,box.max.x,box.max.z,box.max.y+.09,mesh.userData.overhang?box.min.y-.08:undefined);
      }
    }else{
      const positions=g.attributes.position,indices=g.index;
      const vertex=(k,v)=>v.fromBufferAttribute(positions,indices?indices.getX(k):k).applyMatrix4(mesh.matrixWorld);
      for(let k=0,count=indices?.count??positions.count;k<count;k+=3){
        vertex(k,a);vertex(k+1,b);vertex(k+2,c);
        stamp(Math.min(a.x,b.x,c.x),Math.min(a.z,b.z,c.z),Math.max(a.x,b.x,c.x),Math.max(a.z,b.z,c.z),Math.max(a.y,b.y,c.y),Math.min(a.y,b.y,c.y));
      }
    }
  });
  // Extend a short ramp around each obstacle so fish rise before reaching it.
  for(const dir of [1,-1]){
    for(let j=dir===1?1:nz-2;j>=1&&j<nz-1;j+=dir)for(let i=dir===1?1:nx-2;i>=1&&i<nx-1;i+=dir){
      const k=j*nx+i;heights[k]=Math.max(heights[k],heights[k-dir]-.48,heights[k-dir*nx]-.48,heights[k-dir*(nx+1)]-.68);
    }
  }
  // Overhangs and spars occupy separate height bands. A swimmer can pass
  // beneath the cave roof and beside the rigging while retaining clearance.
  return function floor(x,z,r,y){
    let high=seabed(x,z)+.12,mask=0;
    const right=Math.min(nx-1,ix(x+r)),back=Math.min(nz-1,iz(z+r));
    for(let j=Math.max(0,iz(z-r));j<=back;j++)for(let i=Math.max(0,ix(x-r));i<=right;i++){
      const k=j*nx+i;high=Math.max(high,heights[k]);mask|=layers[k];
    }
    let bottom=Math.max(high,y-r);
    for(let k=level(bottom);mask&&k<=level(bottom+2*r);k++){
      if((mask>>>k)&1){high=y0+(k+1)*dy+.01;bottom=high;}
      if(k===31)break;
    }
    return high;
  };
}

// Local boxes enclose the swept geometry, including the shark's tail at both
// ends of its authored swim clip and the ray's shader-driven wing stroke.
export function animalHull(kind){
  const sections=kind==='shark'?[
    [2.45,-1.08,-.80,3.98,.35,.74],[1.18,-1.18,-1.62,2.72,.56,1.64],
    [-.12,-1.35,-1.82,1.43,1.48,1.82],[-1.42,-1.15,-.97,.13,1.50,.97],
    [-2.73,-.78,-.96,-1.17,.39,.96],[-4.04,-1.52,-1.14,-2.47,1.26,1.12]
  ]:[
    [.39,-.24,-.46,1.20,.39,.46],[-.93,-.63,-1.88,.54,1.05,1.88],
    [-1.57,-.28,-.54,-.74,.36,.55],[-3.96,-.12,-.30,-1.36,.20,.32]
  ];
  return sections.map(([x,y,z,X,Y,Z])=>({local:new T.Box3(new T.Vector3(x,y,z),new T.Vector3(X,Y,Z)),world:new T.Box3()}));
}

export function placeHull(actor,hull,floor){
  actor.updateMatrix();let lift=0;
  for(const {local,world} of hull){
    if(!local)continue;
    world.copy(local).applyMatrix4(actor.matrix);
    const {min,max}=world,x=(min.x+max.x)*.5,z=(min.z+max.z)*.5;
    lift=Math.max(lift,floor(x,z,.5*Math.max(max.x-min.x,max.z-min.z),min.y)+.22-min.y);
  }
  if(lift>0){
    actor.position.y+=lift;
    for(const {local,world} of hull)if(local){world.min.y+=lift;world.max.y+=lift;}
  }
  return lift;
}

const away=new T.Vector3(),nearest=new T.Vector3();
function avoidHull(p,r,hull){
  for(const {world:box} of hull){
    box.clampPoint(p,nearest);away.subVectors(p,nearest);
    const d=away.lengthSq();if(d>=r*r)continue;
    if(d>.000001){p.addScaledVector(away,r/Math.sqrt(d)-1);continue;}
    // A site change or a tap can put a target inside a moving body.
    const low=p.y-box.min.y,high=box.max.y-p.y;
    p.y=low<high?box.min.y-r:box.max.y+r;
  }
}

// Find a free height in this water column. Swimmers may pass below a ray or
// the rigging. The upper limit leaves headroom beneath the surface at y=12.
export function openHeight(x,z,y,r,floor,hull,fish,count,top=10.65){
  const last=top-r,preferred=Math.min(y,last);
  function nextFree(h){
    let next=Math.max(h,floor(x,z,r,h)+r);
    for(const {world:{min,max}} of hull){
      const dx=Math.max(min.x-x,x-max.x,0),dz=Math.max(min.z-z,z-max.z,0);
      const reach=r*r-dx*dx-dz*dz;
      if(reach<=0)continue;
      const dy=Math.sqrt(reach);
      if(h>min.y-dy+.000002&&h<max.y+dy-.000002)next=Math.max(next,max.y+dy+.001);
    }
    for(let j=0;j<count;j++){
      const other=fish[j],q=other.body.position,d=r+other.radius,dx=x-q.x,dz=z-q.z;
      const reach=d*d-dx*dx-dz*dz;
      if(reach<=0)continue;
      const dy=Math.sqrt(reach);
      if(h>q.y-dy+.000002&&h<q.y+dy-.000002)next=Math.max(next,q.y+dy+.001);
    }
    return next;
  }
  let above=nextFree(preferred);
  if(above<=preferred+.000001)return preferred;
  while(above<=last){
    const next=nextFree(above);if(next<=above+.000001)break;above=next;
  }
  // A short downward search keeps fish under an overhang when that is nearer.
  const bottom=above<=last?Math.max(-1,preferred-(above-preferred)):-1;
  for(let below=preferred-.12;below>=bottom;below-=.12){
    const next=nextFree(below);
    if(next<=below+.000001)return below;
  }
  return above<=last?above:Infinity;
}

export function separateSchool(fish,floor,hull){
  for(let pass=0;pass<5;pass++){
    let moved=false;
    for(let i=0;i<fish.length;i++){
      const f=fish[i],p=f.body.position;
      for(let j=0;j<i;j++){
        const g=fish[j],q=g.body.position,min=f.radius+g.radius;
        away.subVectors(p,q);const d=away.lengthSq();
        if(d>=min*min)continue;
        if(d<1e-12)away.set(1,0,0);else away.multiplyScalar(1/Math.sqrt(d));
        const split=(min-Math.sqrt(d))*.505;
        p.addScaledVector(away,split);q.addScaledVector(away,-split);moved=true;
      }
      avoidHull(p,f.radius,hull);p.y=Math.max(p.y,floor(p.x,p.z,f.radius,p.y)+f.radius);
    }
    if(!moved)break;
  }
  // Resolve residual contacts in placement order. A trapped fish seeks open
  // water beside its neighbours before it can be pushed through the surface.
  for(let i=0;i<fish.length;i++){
    const f=fish[i],p=f.body.position,r=f.radius,x=p.x,z=p.z;
    let height=openHeight(x,z,p.y,r,floor,hull,fish,i);
    for(let ring=1;!Number.isFinite(height);ring++){
      for(let j=0;j<8&&!Number.isFinite(height);j++){
        const angle=j*Math.PI*.25+i*2.4;
        p.x=x+ring*.42*Math.cos(angle);p.z=z+ring*.42*Math.sin(angle);
        height=openHeight(p.x,p.z,p.y,r,floor,hull,fish,i);
      }
    }
    p.y=height;
  }
}
