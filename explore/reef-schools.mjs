import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function makeSchools(scene,mobile){
  const o=new T.Object3D(),parts=[],tau=Math.PI*2;
  const body=new T.SphereGeometry(1,10,7);body.scale(.20,.046,.029);
  const color=new Float32Array(body.attributes.position.count*3);
  for(let i=0;i<body.attributes.position.count;i++){
    const y=body.attributes.position.getY(i)/.046;
    const c=new T.Color(y>.38?0x426e76:y<-.25?0xdae9dd:0xaccdc5);
    c.toArray(color,i*3);
  }
  body.setAttribute('color',new T.BufferAttribute(color,3));parts.push(body);
  for(const sign of [-1,1]){
    const g=new T.SphereGeometry(1,7,5);g.scale(.070,.014,.007);g.rotateZ(-sign*.60);g.translate(-.217,sign*.022,0);
    const tint=new Float32Array(g.attributes.position.count*3).fill(.42);g.setAttribute('color',new T.BufferAttribute(tint,3));parts.push(g);
  }
  const fish=mergeGeometries(parts);parts.forEach(p=>p.dispose());
  const silver=new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.32});
  const count=mobile?175:350;
  const shoal=new T.InstancedMesh(fish,silver,count);shoal.frustumCulled=false;scene.add(shoal);
  let seed=597;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const swimmers=Array.from({length:count},()=>({u:rnd(),a:rnd()*tau,r:Math.sqrt(rnd()),size:.49+rnd()*.77}));
  // The shoal forms a ribbon with a thick core tapering to both ends.
  function update(time,site,center){
    shoal.visible=site!==2;if(!shoal.visible)return;
    for(let i=0;i<count;i++){
      const f=swimmers[i],u=f.u,phase=time*.19+u*5.4;
      const swell=.22+Math.sin(u*Math.PI)**.67;
      const theta=f.a+time*.098;
      const x=center+(u-.5)*20+1.8*Math.cos(time*.11)+.62*Math.sin(theta)*f.r;
      const y=3.55+Math.sin(phase)*.76+Math.cos(theta)*f.r*swell*.90;
      const z=-8.8+Math.cos(phase*.8)*2.7+Math.sin(theta)*f.r*swell*1.32;
      o.position.set(x,y+(site===1?.65:0),z);
      o.rotation.set(.12*Math.cos(theta),.35*Math.sin(phase*.8)+.11*Math.sin(time*2.6+f.a),.18*Math.cos(phase));
      o.scale.setScalar(f.size);o.updateMatrix();shoal.setMatrixAt(i,o.matrix);
    }
    shoal.instanceMatrix.needsUpdate=true;
  }
  return update;
}
export function makeJellies(parent){
  const root=new T.Group();root.position.set(70,3.8,-2.1);parent.add(root);
  const bell=new T.SphereGeometry(1,64,26,0,Math.PI*2,0,Math.PI*.57);
  const p=bell.attributes.position,colors=[],col=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(z,x),rim=1-Math.max(0,y);
    const rib=(.5+.5*Math.cos(a*32))**6;
    p.setXYZ(i,x*(1+.025*rib*rim),y*.61+.038*Math.sin(a*16)*rim**4,z*(1+.025*rib*rim));
    col.setRGB(.20+rib*.46+rim*.13,.48+rib*.39,.77+rib*.21).toArray(colors,i*3);
  }
  bell.setAttribute('color',new T.Float32BufferAttribute(colors,3));bell.computeVertexNormals();
  const frills=[],filaments=[],rosettes=[];
  for(let j=0;j<4;j++){
    const a=j*Math.PI*.5;
    const arc=new T.TorusGeometry(.161,.022,7,32,Math.PI*1.7);arc.rotateX(Math.PI/2);arc.rotateY(-a);
    arc.translate(.22*Math.cos(a),.40,.22*Math.sin(a));rosettes.push(arc);
    const ribbon=new T.PlaneGeometry(1,1,4,35),rp=ribbon.attributes.position;
    for(let i=0;i<rp.count;i++){
      const u=rp.getX(i)*2,v=.5-rp.getY(i),fade=Math.sin(v*Math.PI)**.5,width=(.052+.11*fade)*(1+.47*Math.cos(v*40));
      const r=.19+.13*Math.sin(v*6+a)+width*u;
      rp.setXYZ(i,r*Math.cos(a)-.065*Math.sin(v*36)*u*Math.sin(a),.14-v*1.32,r*Math.sin(a)+.065*Math.sin(v*36)*u*Math.cos(a));
    }
    ribbon.computeVertexNormals();frills.push(ribbon);
  }
  for(let k=0;k<24;k++){
    const a=k*Math.PI/12,pts=[];
    for(let n=0;n<15;n++){
      const h=n/14,r=.94-.48*h;
      pts.push(new T.Vector3(r*Math.cos(a)+.17*Math.sin(h*8+k)*h,-.10-h*(1.1+(k%5)*.20),r*Math.sin(a)+.16*Math.cos(h*7+k)*h));
    }
    filaments.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,.007+(k%3)*.002,4,false));
  }
  const merge=parts=>{const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());return g;};
  const arms=merge(frills),threads=merge(filaments),rings=merge(rosettes);
  const tissue=new T.MeshStandardMaterial({color:0x82aec3,emissive:0x315f91,emissiveIntensity:.28,roughness:.52,transparent:true,opacity:.68,side:T.DoubleSide,depthWrite:false});
  const filament=new T.MeshBasicMaterial({color:0xa2d7e4,transparent:true,opacity:.50,depthWrite:false});
  const colony=[];
  for(let i=0;i<8;i++){
    const g=new T.Group(),membrane=new T.MeshPhysicalMaterial({vertexColors:true,emissive:0x59bffd,emissiveIntensity:.15,roughness:.25,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide});
    membrane.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.6);
        diffuseColor.a*=.41+.58*rim;
        outgoingLight+=vec3(.06,.30,.42)*rim;
        #include <opaque_fragment>`);
    };
    const cap=new T.Mesh(bell,membrane);cap.renderOrder=2;
    g.add(cap,new T.Mesh(arms,tissue),new T.Mesh(rings,tissue),new T.Mesh(threads,filament));
    const hero=i===0,s=hero?.64:.19+(i%3)*.087;
    g.position.set(hero?0:Math.sin(i*2.39)*(1.5+i*.30),hero?.15:Math.cos(i*2.19)*1.37,hero?0:-1.4-(i%4)*1.36);
    root.add(g);colony.push({g,s,y:g.position.y,phase:i*1.83,membrane,delay:g.position.length()*.18});
  }
  let elapsed=9;
  return {root,point:new T.Vector3(70,3.76,-2.1),distance:3.65,act(){elapsed=0;},update(t,dt,reduced){
    elapsed+=dt;
    for(const {g,s,y,phase,membrane,delay} of colony){
      const wave=Math.exp(-((elapsed-delay-.72)**2)/(reduced?.75:.16));
      const pulse=Math.sin(t*1.35+phase);
      g.position.y=y+.19*Math.sin(t*.58+phase);g.rotation.z=.12*Math.sin(t*.42+phase);
      g.scale.set(s*(1+.075*pulse),s*(1-.10*pulse),s*(1+.075*pulse));
      membrane.emissiveIntensity=.13+wave*1.48;membrane.opacity=.39+wave*.20;
    }
  }};
}
