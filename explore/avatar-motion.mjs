import * as THREE from 'three';

const ease=x=>{const v=Math.max(0,Math.min(1,x));return v*v*(3-2*v)};
const window=(t,start,end,fade)=>ease((t-start)/fade)*ease((end-t)/fade);

// Small, infrequent work breaks. No pointer tracking or sudden eye contact.
export function idlePose(seconds,still=false){
 if(still)return {yaw:0,pitch:0,roll:0,left:0,right:0};
 const t=seconds%29;
 const glance=window(t,7,13,2.2),settle=window(t,22,27,1.8);
 const typing=window(t,0,6.5,.8)+window(t,14,21,.8);
 return {yaw:glance*.052-settle*.018,pitch:glance*.018+settle*.025,roll:glance*-.012,
  left:typing*Math.pow(Math.max(0,Math.sin(seconds*17)),2)*.75,
  right:typing*Math.pow(Math.max(0,Math.sin(seconds*19+1.8)),2)*.75};
}

// Brief closure on a work break, then a slower opening. Tied to the
// existing clock so a reduced-motion scene never needs an extra frame.
const blinks=[4.35,7.08,12.83,18.17,22.06,26.67];
export function lidClosure(seconds){
 const t=seconds%29;
 for(const start of blinks){
  const d=t-start;
  if(d>=0&&d<.23)return ease(d/.076)*ease((.23-d)/.14);
 }
 return 0;
}

export function createAvatarMotion(avatar){
 const neck=new THREE.Group();neck.name='avatar_neck_pivot';neck.position.set(-.0763,.6243,.064);
 avatar.add(neck);avatar.updateMatrixWorld(true);
 const head=[];avatar.traverse(o=>{if(o.name==='head_surface'||o.name.startsWith('glasses_'))head.push(o)});
 for(const mesh of head)neck.attach(mesh);
 // The shoulders face the keyboard. Rest the gaze a little farther
 // towards the display, lifting the head for the portrait view.
 return {update(seconds,damping,still,working=false){
  const pose=idlePose(seconds,still);
  neck.rotation.y=THREE.MathUtils.lerp(neck.rotation.y,pose.yaw-(working ? .185 : 0),damping);
  neck.rotation.x=THREE.MathUtils.lerp(neck.rotation.x,pose.pitch+(working ? .052 : 0),damping);
  neck.rotation.z=THREE.MathUtils.lerp(neck.rotation.z,pose.roll,damping);
  return pose;
 }};
}
