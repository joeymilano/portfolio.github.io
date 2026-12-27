import * as T from 'three';
import {worldToDesk,switchTravel,origin} from './desk-layout.mjs?v=20261228-desk1';
import {homeKeys} from './keystrokes.mjs?v=20261228-desk1';

const smooth=T.MathUtils.smoothstep;
const centre=6.5; // Mirror plane of the packed hands, in keyboard millimetres.

// In the hand's local frame x runs from thumb to little finger, h is
// height over the switches and z runs from the wrist towards the monitor.
// Inclined boundaries pass through the gaps between the curled fingers.
function digit(x,h,z){
 if(x<114&&h+.4*z<67&&z<75)return 0;
 if(x<136)return 1;
 if(x<Math.min(169,160+.18*(h-30)+1.12*(z-70)))return 2;
 if(x<205+.30*(h-30)+1.20*(z-70))return 3;
 return 4;
}
function flex(f,h,z){
 if(f===4)return smooth(z,4,37)*(1-smooth(h,16,65));
 if(f===3)return smooth(z,19,54)*(1-smooth(h,21,65));
 return smooth(z,24,71)*(1-smooth(h,21,87));
}

// The scan kinks at the thumb joint. Fit cross-sections along the
// proximal and distal phalanges, preserving the web at the palm.
function thumbSection(x,h,z,v){
 const dx=x-78,dy=h-22,dz=z-49;
 const s=-.322*dx-.508*dy+.799*dz;
 const u=.928*dx+.373*dz;
 const b=-.19*dx+.861*dy+.471*dz;
 const w=smooth(s,-43,-9)*(1-smooth(u*u+b*b,290,600));
 if(!w)return 0;
 const base=1-smooth(s,-39,-11),tip=smooth(s,-8,24);
 const a=u-5.9*base-2.25*tip;
 const e=b+4.6*base-4.4*tip;
 const radius=11.55+3*base-1.71*tip;
 const cap=T.MathUtils.clamp((s-13)/12,0,1);
 const r=radius*Math.sqrt(1-cap*cap);
 const k=T.MathUtils.lerp(1,r/Math.max(.15,Math.hypot(a,e)),.81*(1-smooth(s,18,25)));
 // A flatter nail bed opposite the rounded pulp of the fingertip.
 const dorsal=k*(-.5*a+.866*e);
 const flatten=.62*Math.max(0,dorsal-.6*r)*smooth(s,-4,10);
 const A=a*k+.5*flatten,B=e*k*.95-.866*flatten;
 v.x+=(29-.58*s+.795*A-.182*B-v.x)*w;
 v.y+=(20-.301*s+.954*B-v.y)*w;
 v.z+=(21+.756*s+.607*A+.239*B-v.z)*w;
 return w*smooth(s,-31,4);
}

// Blend the thumb web into the palm, sharing neighbours across UV seams.
// Update the packed normals here once, never across the whole body per frame.
function finishHands(g,vertices){
 const {position:p,handRest:rest,normal}=g.attributes;
 // The packed avatars store each coordinate as an unsigned 16-bit value.
 const welded=new Map(),group=new Uint16Array(p.count);
 const points=[];
 for(const a of vertices){
  if(a.forward< -49)continue;
  const i=a.i,key=(rest.getX(i)*65536+rest.getY(i))*65536+rest.getZ(i);
  if(!welded.has(key)){
   const x=a.u,y=a.y,z=a.forward;
   const strength=(1-smooth(x,42,74))*(1-smooth(y,36,61))*smooth(z,-39,-10)*(1-smooth(z,6,24));
   points.push({i,weight:strength,sum:new T.Vector3(),count:0});
   welded.set(key,points.length);
  }
  group[i]=welded.get(key);
 }
 const faces=[],idx=g.index.array;
 for(let i=0;i<idx.length;i+=3){
  const a=group[idx[i]],b=group[idx[i+1]],c=group[idx[i+2]];
  if(a&&b&&c)faces.push(points[a-1],points[b-1],points[c-1]);
 }
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 for(let pass=0;pass<3;pass++){
  for(const point of points){point.sum.set(0,0,0);point.count=0;}
  for(let j=0;j<faces.length;j+=3){
   const u=faces[j],v=faces[j+1],w=faces[j+2];
   if(!u.weight&&!v.weight&&!w.weight)continue;
   a.fromBufferAttribute(p,u.i);b.fromBufferAttribute(p,v.i);c.fromBufferAttribute(p,w.i);
   u.sum.add(b).add(c);v.sum.add(a).add(c);w.sum.add(a).add(b);
   u.count+=2;v.count+=2;w.count+=2;
  }
  for(const point of points){
   if(!point.weight||!point.count)continue;
   a.fromBufferAttribute(p,point.i).lerp(point.sum.multiplyScalar(1/point.count),.48*point.weight);
   p.setXYZ(point.i,a.x,a.y,a.z);
  }
 }
 for(const point of points)point.sum.set(0,0,0);
 for(let j=0;j<faces.length;j+=3){
  const u=faces[j],v=faces[j+1],w=faces[j+2];
  a.fromBufferAttribute(p,u.i);b.fromBufferAttribute(p,v.i).sub(a);c.fromBufferAttribute(p,w.i).sub(a);
  b.cross(c);
  u.sum.add(b);v.sum.add(b);w.sum.add(b);
 }
 for(const q of vertices){
  const k=group[q.i];if(!k)continue;
  const pt=points[k-1];
  if(pt.weight){
   a.fromBufferAttribute(p,pt.i);
   p.setXYZ(q.i,a.x,a.y,a.z);
  }
  if(pt.sum.lengthSq()<1e-6)continue;
  const mix=smooth(q.forward,-36,6)*(.51+.33*(1-smooth(q.u,34,57)));
  a.fromBufferAttribute(normal,q.i).lerp(pt.sum.normalize(),mix).normalize();
  normal.setXYZ(q.i,a.x,a.y,a.z);
 }
}

// Pose the forearms once. Keep the original packed coordinates for the
// tailoring shader, so both nails and cuffs stay attached while moving.
function fitHand(mesh,rest,{keys,pads},side){
 const g=mesh.geometry,source=g.attributes.position;
 const positions=new T.Float32BufferAttribute(source.count*3,3).setUsage(T.DynamicDrawUsage);
 const toDesk=new T.Matrix4().makeScale(1000,1000,1000).multiply(worldToDesk).multiply(rest);
 const local=toDesk.clone().invert(),linear=new T.Matrix3().setFromMatrix4(local);
 const v=new T.Vector3(),vertices=[];
 const fingers=Array.from({length:5},()=>({low:Infinity,x:0,z:0,n:0}));
 for(let i=0;i<source.count;i++){
  v.fromBufferAttribute(source,i);
  positions.setXYZ(i,v.x,v.y,v.z);
  v.applyMatrix4(toDesk);
  const x=Math.abs(v.x-centre),h=v.y,z=v.z;
  // Underlap the two cut edges of the mirrored right sleeve.
  if(side<0&&v.x>80&&v.x<292&&z> -270&&z< -189&&h> -115&&h<90){
   const join=smooth(z,-270,-202),tuck=smooth(z,-252,-194);
   v.x+=20*join-((x-162)*.36+8)*tuck;
   v.y+=9*join-(h+22)*.34*tuck;
   v.z+=16*tuck;
   v.applyMatrix4(local);
   positions.setXYZ(i,v.x,v.y,v.z);
   continue;
  }
  if(z<=-205||h< -87||h>110||x<38||x>272)continue;
  const sign=Math.sign(v.x-centre);
  if(sign!==side)continue;
  const f=digit(x,h,z);
  const arm=smooth(z,-203,-28);
  // Turn the wrists inwards, with the palm slightly higher on the
  // little-finger side. Blend the pose back into the original sleeves.
  const angle=.218*arm,cos=Math.cos(angle),sin=Math.sin(angle);
  const thenar=(1-smooth(x,88,128))*smooth(z,-82,28);
  const spread=smooth(x,156,217)*arm;
  const u=160+(x-160)*cos-z*sin-45*arm+5*spread-2*thenar;
  const forward=(x-160)*sin+z*cos+7*arm-13*thenar;
  const y=h+arm*(-11.8+.076*(x-152)+11.4*(1-smooth(x,88,131))
   -3.8*smooth(h,33,81)*smooth(z,-63,41));
  v.set(u,y,forward);
  if(side>0&&z< -40){
   const join=1-smooth(z,-196,-40);
   v.x-=21*join;
   v.y-=10*join;
   v.z-=12*join;
  }
  const end=f?flex(f,h,z):thumbSection(x,h,z,v);
  if(end>.99)fingers[f].low=Math.min(fingers[f].low,v.y);
  vertices.push({i,f,end,u:v.x,y:v.y,forward:v.z,arm});
 }
 for(const a of vertices){
  const tip=fingers[a.f];
  if(a.end>.99&&a.y<tip.low+1.9){tip.x+=a.u;tip.z+=a.forward;tip.n++;}
 }
 // Leave unfamiliar exports unmodified if their pads cannot be located.
 if(fingers.some(pad=>!pad.n))return;
 g.setAttribute('handRest',source);
 g.setAttribute('position',positions);
 // The two exported morphs only translate entire hands upwards. Retire
 // them before the first draw, avoiding full-body morph texture uploads.
 g.morphAttributes={};
 delete mesh.morphTargetInfluences;
 delete mesh.morphTargetDictionary;
 mesh.material.defines={...mesh.material.defines,STUDIO_HANDS:1};
 // Measure each pad in the actual mesh. The compact asset can differ
 // from the high resolution fingertips by several millimetres.
 const left=side<0,home=homeKeys[left?0:1];
 const height=left?[4.8,3.9,2.9,3.6,5.6]:[2.6,4.1,3.5,3.15,4.2];
 const reach=left?[1,3,1,-3,-11]:[7,1,-1,-4,-8];
 for(let j=0;j<5;j++){
  const tip=fingers[j],key=keys.get(home[j]);
  tip.homeX=j?key.x:centre+side*(left?24:19);
  tip.homeZ=key.z+reach[j];
  tip.dx=side*(tip.homeX-centre)-tip.x/tip.n;
  tip.dy=height[j]-tip.low;
  tip.dz=tip.homeZ-tip.z/tip.n;
  tip.shadow=pads[(left?0:5)+j].set(tip.homeX,height[j],tip.homeZ);
 }

 for(const a of vertices){
  const t=fingers[a.f];
  v.set(centre+side*(a.u+a.end*t.dx),a.y+a.end*t.dy,a.forward+a.end*t.dz).applyMatrix4(local);
  positions.setXYZ(a.i,v.x,v.y,v.z);
 }
 finishHands(g,vertices);

 // Pack only the affected vertices. Each row stores the buffer offset,
 // resting position, wrist and fingertip weights, and finger index.
 const restPose=new Float32Array(vertices.length*7);
 let start=source.count,last=0,k=0;
 for(const {i,arm,end,f} of vertices){
  start=Math.min(start,i);last=Math.max(last,i);
  restPose[k++]=i*3;
  restPose[k++]=positions.getX(i);restPose[k++]=positions.getY(i);restPose[k++]=positions.getZ(i);
  restPose[k++]=arm;restPose[k++]=end;restPose[k++]=f;
 }
 g.computeBoundingBox();g.computeBoundingSphere();
 const palm=new T.Vector3(),curl=new T.Vector3(),offsets=fingers.map(()=>new T.Vector3());
 let active=false;
 return (pose,breath)=>{
  const tap=left?pose.left:pose.right;
  if(!tap&&!active)return;
  active=!!tap;
  palm.set(0,0,0);curl.set(0,0,0);
  for(const d of offsets)d.set(0,0,0);
  if(tap){
   const {key,finger,reach,touch,travel,lift}=tap;
   const target=keys.get(key),pad=fingers[finger];
   const nearEdge=target.z>100||finger===4;
   const dx=finger?target.x-pad.homeX:0,dz=target.z-pad.homeZ-(nearEdge?5:0);
   // Land on the concave key top. Cancel the small vertical motion
   // of the breathing rig at contact, keeping the wrist free to move.
   const inset=target.dish*(nearEdge ? .44 : .81);
   const dy=lift-(height[finger]+inset+breath)*touch-switchTravel*travel;
   const upper=target.z>100?reach:0;
   palm.set((dx*.30-side*.93)*reach,lift*.30-touch*1.20-upper*1.15,(1.2+dz*.47)*reach);
   // Straighten the proximal joint for the upper row. The tip remains
   // constrained to its switch, and the other fingers stay relaxed.
   curl.set(0,-1.2*touch-2.3*upper,-.84*touch-1.44*upper).applyMatrix3(linear);
   offsets[finger].set(dx*reach,dy,dz*reach).sub(palm);
   for(let i=1;i<5;i++){
    if(i===finger)continue;
    offsets[i].z=-2.8*upper;
    offsets[i].y=1.6*upper+(.4+.18*(i%2))*lift;
    if(Math.abs(i-finger)===1)offsets[i].y-=(i===3||finger===3 ? .71 : .32)*touch;
   }
   if(finger)offsets[0].y=upper*1.4;
  }
  for(let i=0;i<5;i++){
   const pad=fingers[i];
   pad.shadow.set(pad.homeX,height[i],pad.homeZ).add(palm).add(offsets[i]);
   offsets[i].applyMatrix3(linear);
  }
  palm.applyMatrix3(linear);
  const a=positions.array;
  for(let j=0;j<restPose.length;j+=7){
   const b=restPose[j],w=restPose[j+4],e=restPose[j+5],d=offsets[restPose[j+6]];
   const bend=tap&&restPose[j+6]===tap.finger?4*e*(1-e):0;
   a[b]=restPose[j+1]+w*palm.x+e*d.x+bend*curl.x;
   a[b+1]=restPose[j+2]+w*palm.y+e*d.y+bend*curl.y;
   a[b+2]=restPose[j+3]+w*palm.z+e*d.z+bend*curl.z;
  }
  positions.clearUpdateRanges();
  positions.addUpdateRange(start*3,(last-start+1)*3);
  positions.needsUpdate=true;
 };
}

export function createTyping(avatar,keyboard){
 if(!keyboard)return;
 avatar.updateMatrixWorld(true);
 const mount=new T.Matrix4().makeTranslation(avatar.position).multiply(avatar.matrixWorld.clone().invert());
 const keyHeight=(origin.y-avatar.position.y)*1000;
 const hands=[];
 const right=avatar.getObjectByName('avatar_body_matched_hand')?.getObjectByProperty('isMesh',true);
 avatar.traverse(mesh=>{
  if(!mesh.isMesh||mesh.morphTargetDictionary?.Typing_Left===undefined)return;
  const bind=fitHand(mesh,mount.clone().multiply(mesh.matrixWorld),keyboard,mesh===right?1:-1);
  if(bind)hands.push(bind);
 });
 return pose=>{
  const breath=(avatar.scale.y-1)*keyHeight;
  for(const update of hands)update(pose,breath);
  keyboard.update(pose);
 };
}
