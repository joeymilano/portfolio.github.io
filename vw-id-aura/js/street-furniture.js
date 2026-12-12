import * as THREE from 'three';
import {randomSequence} from './street-materials.js?v=gt4k';

// Architectural detailing for the plaza on the final approach. Locations are
// in the same local tangent plane as the extracted curb and building edges.
export function plaza(root,add,m){
  const random=randomSequence(9090);
  function block(material,c,x,y,z,w,h,d,yaw=0){add(material,c,x,y,z,w,h,d,yaw);}
  function shelter(x,z){
    const frame='#444a4c';
    block(m.trim,'#777d80',x,.045,z,8,.17,3.28);
    block(m.metal,frame,x,3.1,z,7.85,.19,2.62);
    block(m.metal,'#2a383e',x,2.98,z,7.7,.12,2.56);
    block(m.luminous,'#efd8aa',x,2.91,z-.94,7.25,.035,.064);
    for(let i=0;i<5;i++){
      block(m.metal,frame,x-3.7+i*1.85,1.5,z+.95,.13,3,.16);
      if(i<4)block(m.glazing,'#7698aa',x-3.7+(i+.5)*1.85,1.5,z+.95,1.73,2.84,.04);
    }
    for(const sign of [-1,1]){
      block(m.metal,frame,x+sign*3.7,1.5,z-.95,.11,3,.11);
      block(m.glazing,'#7698aa',x+sign*3.7,1.5,z,.045,2.86,1.95);
      block(m.metal,frame,x+sign*3.7,.4,z,.074,.052,1.9);
    }
    for(let i=0;i<3;i++){
      block(m.metal,frame,x-2+i*2,.39,z+.18,.08,.55,.45);
    }
    for(let i=-2;i<=2;i++){
      block(m.trim,'#ae8458',x,.61,z+.16+i*.11,5,.07,.09);
      block(m.trim,'#b68b60',x,.98+i*.1,z+.52,5,.078,.04);
    }
    // An inset wayfinding strip on the fascia of the shelter.
    const label=document.createElement('canvas');label.width=1024;label.height=96;
    const c=label.getContext('2d');
    c.fillStyle='#122d43';c.fillRect(0,0,1024,96);
    c.fillStyle='#e4e7e4';c.font='500 50px sans-serif';
    c.fillText('Wolfsburg    ·    Willy-Brandt-Platz',24,65);
    c.fillStyle='#7ed0eb';c.fillText('→',923,65);
    const map=new THREE.CanvasTexture(label);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    const sign=new THREE.Mesh(new THREE.BoxGeometry(5.8,.54,.04),new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:.61}));
    sign.position.set(x,2.79,z-1.28);sign.rotation.y=Math.PI;root.add(sign);
  }
  function planter(x,z,span){
    block(m.trim,'#797a70',x,.18,z,span,.51,1.2);
    block(m.trim,'#42362d',x,.45,z,span-.16,.04,1);
    for(let i=0;i<span*2;i++){
      const a=x-span/2+.26+i*.5;
      add(m.foliage,random()>.55?'#667538':'#657d4b',a,.7,z,.81,.68+random()*.53,.86,random()*3,'crown');
    }
    block(m.luminous,'#fcc788',x,.21,z-.604,span-.24,.04,.035);
  }
  shelter(-25.2,6.94);
  planter(-17.5,7,4.6);
  planter(-32.1,6.4,4.2);
  planter(-42.9,6.9,3.3);
  planter(-54.9,6.9,7.8);
  planter(-63.8,6.9,5.8);
  for(let i=0;i<6;i++)planter(18+i*7.8,10.6+i*.12,6.4);
  for(let i=0;i<3;i++)planter(-25+i*6.2,-11.4,4.4);
  for(let i=0;i<3;i++){
    const x=3.7+i*12,z=13;
    for(let k=0;k<3;k++){
      block(m.metal,'#25353d',x+k*2,.45,z,.08,1,.08);
      block(m.metal,'#25353d',x+k*2+.94,.45,z,.08,1,.08);
      block(m.metal,'#25353d',x+k*2+.47,.92,z,1.02,.08,.08);
    }
  }
  // Set-back trees continue along the boulevard beyond the turn.
  for(let i=0;i<12;i++){
    const x=17+i*10,z=8.7+.015*x,scale=.8+random()*.46;
    add(m.trim,'#514132',x,2.6,z,.34,5.4,.34,0,'post');
    for(let j=0;j<8;j++){
      const a=j*2.4;
      add(m.foliage,'#737e42',x+1.5*Math.cos(a),5.1+random()*3,z+1.4*Math.sin(a),3.4,3.8*scale,3.24,a,'crown');
    }
  }
  // Grated drains and recessed utility covers show the scale of the road.
  for(let i=0;i<8;i++){
    const x=-81+i*10.3;
    const z=x<-58?1.48+.035*x:3.7+.078*x;
    block(m.metal,'#252a2a',x,.012,z-.82,.72,.019,.38,.06);
    for(let j=-4;j<=4;j++)block(m.metal,'#5c5a56',x+j*.075,.025,z-.82,.036,.01,.32,.06);
  }
}
