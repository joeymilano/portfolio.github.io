import {Vector3, Matrix4} from 'three';

// Measurements in metres relative to the packed keybed. Right and forward
// are the seated person's axes, independent of the camera's side of the desk.
const angle=50*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle);
export const right=new Vector3(-c,0,-s),forward=new Vector3(-s,0,c);
export const origin=new Vector3(.825,.8485,.537);
export function deskPoint(x,z,y=origin.y){
 return origin.clone().addScaledVector(right,x).addScaledVector(forward,z).setY(y);
}
export const worldToDesk=new Matrix4().makeBasis(right,new Vector3(0,1,0),forward).setPosition(origin).invert();

// Line up F and J about the midline of the two wrists, with room for
// the mouse alongside the return key and the lamp behind the reach area.
export const keyboard=deskPoint(.03175,.086);
export const switchTravel=2.35; // mm
export const mouse=deskPoint(.347,.036,.81255);
export const lampBase=deskPoint(.567,.239,.844);
export const lampElbow=deskPoint(.527,.433,1.135);
export const lampShade=deskPoint(.539,.394,1.302);
export const baseRadius=.093,shadeRadius=.114;
export const lampAim=deskPoint(.228,.138,.813);
export const xz=v=>`vec2(${v.x.toFixed(6)},${v.z.toFixed(6)})`;

// The case was combined with the other metal trim in the two room exports.
// Move just its vertices along with the keybed, retaining the baked UVs.
export function positionKeyboard(room){
 const keys=room.getObjectByName('keyboard_keys');
 if(!keys)return;
 keys.position.add(keyboard.clone().sub(origin));
 const trim=room.getObjectByName('room_detail_Brushed_warm_aluminum');
 trim?.traverse(mesh=>{
  if(!mesh.isMesh)return;
  mesh.updateWorldMatrix(true,false);
  const toDesk=worldToDesk.clone().multiply(mesh.matrixWorld);
  const fromDesk=toDesk.clone().invert(),v=new Vector3();
  const delta=keyboard.clone().applyMatrix4(worldToDesk);
  // Compensate for the asymmetric border of the original tray.
  delta.x+=.0018;delta.z+=.008;delta.y=.002;
  const g=mesh.geometry,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(toDesk);
   if(Math.abs(v.x)>.266||Math.abs(v.z)>.104||v.y<-.040||v.y>-.012)continue;
   v.add(delta).applyMatrix4(fromDesk);
   if(!p.normalized&&p.array instanceof Uint16Array)v.round();
   p.setXYZ(i,v.x,v.y,v.z);
  }
  p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 });
}
