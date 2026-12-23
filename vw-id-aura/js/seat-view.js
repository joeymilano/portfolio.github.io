import * as THREE from 'three';
import {skin} from './skin.js';

// Reuse all upholstered surfaces, seams, trims and seat runners from the GLB.
// These are presentation instances, so the heating material never bleeds onto
// the cabin or the matching upholstery on the other side.
export function createSeatView(stage,vehicle,s,observe){
  const frame=document.createElement('canvas');frame.width=900;frame.height=600;
  const studio=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.02,1.02,.68,-.68,.1,20);
  const elements=[],setups=new Map();
  for(const d of [1,-1]){
    const seatRoot=new THREE.Group(),adjust=new THREE.Group();
    adjust.position.set(.24,-.78,d*.398);
    seatRoot.add(adjust);seatRoot.rotation.y=d*.46;seatRoot.position.z=.45*d;
    studio.add(seatRoot);setups.set(d,adjust);
  }
  vehicle.group.traverse(node=>{
    if(!node.isMesh)return;
    const name=node.userData.name||node.name;
    const result=/^Front[ _](left|right)[ _](backrest|back[ _]shell|head[ _]support|cushion|support)/i.exec(name);
    if(!result)return;
    const d=result[1]==='left'?1:-1;
    const mat=node.material.clone(),role=node.userData.materialRole||mat.name;
    const duplicate=new THREE.Mesh(node.geometry,mat);
    duplicate.position.copy(node.position);duplicate.scale.copy(node.scale);duplicate.quaternion.copy(node.quaternion);
    setups.get(d).add(duplicate);
    mat.envMapIntensity=role.includes('leather')||role.startsWith('Leather') ? .33 : .7;
    if((result[2]==='cushion'||result[2]==='backrest')&&node.userData.perforated){
      elements.push({mat,seat:d>0?'driver':'passenger',base:mat.color.clone()});
    }
  });
  const left=new THREE.DirectionalLight(0xffecd8,1.57),rim=new THREE.DirectionalLight(0xb1d6ff,3.1);
  left.position.set(2,4,2.7);rim.position.set(-3,3,-1);
  const fill=new THREE.HemisphereLight(0xe4f2ff,0x625042,.57);
  studio.add(left,rim,fill);
  camera.position.set(4.2,2.32,0);camera.lookAt(0,0,0);
  const copper=new THREE.Color('#ff4315');
  let last='';
  return ()=>{
    const theme=skin(s);
    const key=[s.driverHeat,s.passengerHeat,theme.day,s.environment,stage.renderer.domElement.width].join('/');
    if(key===last)return frame;
    studio.background=new THREE.Color(theme.slab);
    studio.environment=stage.scene.environment;
    for(const {mat,seat,base} of elements){
      const level=s[seat+'Heat']/3;
      mat.color.copy(base).lerp(copper,level*.93);
      mat.emissive.copy(copper);mat.emissiveIntensity=level*.58;
    }
    observe(frame,camera,studio);last=key;
    return frame;
  };
}
