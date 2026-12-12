import * as THREE from 'three';
import {randomSequence} from './street-materials.js?v=gt4k';

// An instanced clump is composed of intersecting, folded sprays of leaves.
// Each spray has its own normal and a tonal gradient from stem to tip.
export function foliageGeometry(dense){
  const rng=randomSequence(169),positions=[],colors=[],indices=[],uv=[];
  const n=dense?88:37;
  for(let i=0;i<n;i++){
    const a=i*2.39996,z=1-2*(i+.5)/n,r=Math.sqrt(1-z*z);
    const dir=new THREE.Vector3(r*Math.cos(a),z,r*Math.sin(a));
    const stem=dir.clone().multiplyScalar(.3+rng()*.23);
    const base=dir.clone().cross(new THREE.Vector3(0,1,0)).normalize();
    const count=dense?5:3;
    for(let j=0;j<count;j++){
      const length=(.068+rng()*.089)*(dense?1.02:1.47);
      const angle=j*2.4+rng()*.5;
      const up=base.clone().applyAxisAngle(dir,angle);
      const across=up.clone().cross(dir).multiplyScalar(length*.365);
      const at=stem.clone().addScaledVector(dir,-j*.026);
      const mid=at.clone().addScaledVector(up,length*.43).addScaledVector(dir,length*.37);
      const tip=at.clone().addScaledVector(up,length*.85).addScaledVector(dir,length*.67);
      const tone=(.58+rng()*.64)*(1+stem.y*.6);
      const offset=positions.length/3;
      for(const [p,v] of [[at,.64],[mid.clone().add(across),.88],[tip,1.17],[mid.clone().sub(across),1]]){
        positions.push(p.x,p.y,p.z);colors.push(tone*v,tone*v,tone*v*.94);
      }
      uv.push(.5,0,1,.48,.5,1,0,.48);
      indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
