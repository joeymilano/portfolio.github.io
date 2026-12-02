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

// Select clear water around each authored spawn before the first frame. Search
// sideways as well as vertically, so a crowded starting point never stacks
// residents against a moving wing or the water surface.
export function findOpenWater(p,r,floor,hull=[],fish=[],count=0){
  const best=new T.Vector3(),x=p.x,z=p.z,y=p.y;
  let cost=Infinity;
  for(let ring=0;ring*.47<=Math.min(12,cost);ring++){
    const distance=ring*.47,directions=ring===0?1:12;
    for(let j=0;j<directions;j++){
      const a=j*Math.PI/6+count*2.39996,px=x+distance*Math.cos(a),pz=z+distance*Math.sin(a);
      const py=openHeight(px,pz,y,r,floor,hull,fish,count,7.1);
      const score=Math.hypot(distance,(py-y)*1.3);
      if(score<cost){cost=score;best.set(px,py,pz);}
    }
  }
  if(!Number.isFinite(cost))return false;
  p.copy(best);return true;
}
export function separateSchool(fish,floor,hull){
  for(let i=0;i<fish.length;i++){
    const f=fish[i];
    if(!findOpenWater(f.body.position,f.radius+.18,floor,hull,fish,i))throw Error('No open water around the reef spawn');
  }
}

// Plan a cyclic clearance envelope before the dive. Ramped peaks and a
// periodic cubic B-spline keep both speed and acceleration continuous.
export function cruiseProfile(samples,maxRise){
  const n=samples.length,heights=Float32Array.from(samples);
  for(const direction of [1,-1]){
    for(let k=0;k<2*n;k++){
      const i=direction===1?k%n:n-1-k%n;
      heights[i]=Math.max(heights[i],heights[(i-direction+n)%n]-maxRise);
    }
  }
  const padded=heights.map((h,i)=>Math.max(h,heights[(i+n-2)%n],heights[(i+n-1)%n],heights[(i+1)%n],heights[(i+2)%n]));
  return phase=>{
    const u=(phase-Math.floor(phase))*n,i=Math.floor(u),t=u-i,b=1-t;
    return (b*b*b*padded[(i+n-1)%n]+(4-6*t*t+3*t*t*t)*padded[i]+
      (1+3*t+3*t*t-3*t*t*t)*padded[(i+1)%n]+t*t*t*padded[(i+2)%n])/6;
  };
}

export const routeRate=[.095,.12];
export function guardianAngle(zone,time,mobile){
  return time*routeRate[zone]+(zone===1?.43:mobile?-.38:.24);
}
export function guardianPose(actor,zone,a,bank=0){
  const s=Math.sin(a),c=Math.cos(a);
  if(zone===0){
    actor.position.set(s*5.6,4.95+.35*Math.sin(2*a),-4.8+c*2.85);
    actor.rotation.set(.032*s,Math.atan2(s*2.85,c*5.6),-.035);
  }else{
    actor.position.set(35+s*2.72,4.55+.31*Math.sin(2*a),-1.10+c*1.62);
    actor.rotation.set(.19+.18*Math.sin(2*a)+bank,Math.atan2(s*1.62,c*2.72),.055*Math.cos(2*a));
  }
}

export function prepareGuardian(zone,hull,floor){
  const pose=new T.Object3D(),n=128,heights=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2;
    let y=0;
    for(const bank of zone===1?[0,.22]:[0]){
      guardianPose(pose,zone,a,bank);placeHull(pose,hull,floor);
      y=Math.max(y,pose.position.y);
    }
    heights.push(y+(zone===1?1.02:.35));
  }
  return cruiseProfile(heights,.20);
}

// The large animals have right of way. Reserve their swept passage, including
// the small shoal, once when the site loads. Residents can graze underneath
// or cross above, and cannot be pinned inside a moving fin on a slow frame.
export function trafficChannel(center){
  const cell=.40,n=88,x0=center-17.6,z0=-20;
  const low=new Float32Array(n*n).fill(Infinity),high=new Float32Array(n*n).fill(-Infinity);
  const column=x=>Math.floor((x-x0)/cell),row=z=>Math.floor((z-z0)/cell);
  function reserve(x,y,z,X,Y,Z){
    const endX=Math.min(n-1,column(X)),endZ=Math.min(n-1,row(Z));
    for(let j=Math.max(0,row(z));j<=endZ;j++)for(let i=Math.max(0,column(x));i<=endX;i++){
      const k=j*n+i;low[k]=Math.min(low[k],y);high[k]=Math.max(high[k],Y);
    }
  }
  function combine(floor){
    const navigableFloor=(x,z,r,y)=>{
      let bottom=floor(x,z,r,y);
      const endX=Math.min(n-1,column(x+r)),endZ=Math.min(n-1,row(z+r));
      for(let j=Math.max(0,row(z-r));j<=endZ;j++)for(let i=Math.max(0,column(x-r));i<=endX;i++){
        const k=j*n+i;
        if(y+r>=low[k]&&y-r<=high[k])bottom=Math.max(bottom,high[k]);
      }
      return bottom;
    };
    navigableFloor.bed=floor;
    navigableFloor.trafficNormal=(p,r,out)=>{
      const reach=r+1.35;let best=reach*reach;
      out.set(0,0,0);
      const endX=Math.min(n-1,column(p.x+reach)),endZ=Math.min(n-1,row(p.z+reach));
      for(let j=Math.max(0,row(p.z-reach));j<=endZ;j++)for(let i=Math.max(0,column(p.x-reach));i<=endX;i++){
        const k=j*n+i;if(low[k]===Infinity)continue;
        const dx=p.x-T.MathUtils.clamp(p.x,x0+i*cell,x0+(i+1)*cell);
        const dz=p.z-T.MathUtils.clamp(p.z,z0+j*cell,z0+(j+1)*cell);
        const dy=p.y-T.MathUtils.clamp(p.y,low[k],high[k]);
        const d=dx*dx+dy*dy+dz*dz;
        if(d<best){best=d;out.set(dx,dy,dz);}
      }
      return Math.sqrt(best)-r;
    };
    return navigableFloor;
  }
  return {reserve,combine};
}
