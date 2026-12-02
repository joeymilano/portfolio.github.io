import * as T from 'three';
import {cruiseProfile,guardianAngle,guardianPose} from './reef-navigation.mjs?v=20261202-swim';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function makeSchools(mobile,clock){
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
  silver.onBeforeCompile=shader=>{
    shader.uniforms.schoolTime=clock;
    shader.vertexShader='uniform float schoolTime;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float tail=1.-smoothstep(-.265,.02,position.x);
      float phase=schoolTime*7.6+instanceMatrix[3].z*1.71+instanceMatrix[3].x*.72;
      transformed.z+=.034*tail*tail*sin(phase+position.x*13.);`);
  };
  silver.customProgramCacheKey=()=>'silverside-swim';
  let seed=597;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Stagger the depth lanes like a school seen side-on. Neighbours reserve
  // separate footprints, so banking up over the shark cannot bunch them up.
  const swimmers=[],lanes=mobile?5:10;
  for(let lane=0;lane<lanes;lane++){
    const across=(lane+.5)/lanes*2-1,stagger=rnd()*.54;
    const extent=3+14*Math.sqrt(1-across*across);
    for(let col=-Math.floor(extent);col<=extent;col++){
      if(rnd()<.06)continue;
      swimmers.push({x:col*.66+stagger+(rnd()-.5)*.055,z:across*4.65+(rnd()-.5)*.068,
        y:(rnd()-.5)*1.6*(1-.48*across*across),phase:rnd()*tau,size:.56+rnd()*.34});
    }
  }
  // Every seat moves forward around a common oval. The wave travels down
  // the formation, so neighbours enter a bend at slightly different times.
  function horizontal(f,zone,center,a,p){
    const t=a*2+f.x*.045+zone*.8;
    const along=f.x+2.55*Math.sin(t),across=f.z+1.16*Math.cos(t)+.12*Math.sin(t*2+f.phase);
    p.x=zone===1?center-4.85-across:center+along;
    p.z=zone===1?along-3.3:-8.5+across;
    return t;
  }
  return function prepare(zone,parent,center,floor,hull,height,channel){
    const seats=swimmers.filter(f=>zone===0||(f.z>-.15&&f.x>-5.5&&f.x<8)).map(f=>({...f,position:new T.Vector3(),radius:f.size*.29}));
    const batch=new T.InstancedMesh(fish,silver,seats.length);batch.frustumCulled=false;parent.add(batch);
    const samples=128,profiles=seats.map(()=>new Float32Array(samples));
    const guardian=new T.Object3D(),bounds=new T.Box3(),boxes=hull.filter(h=>h.local).map(h=>h.local);
    const swept=boxes.map(()=>bounds.clone());
    for(let i=0;i<samples;i++){
      const a=tau*i/samples;guardianPose(guardian,zone,a);
      guardian.position.y=height(i/samples);guardian.updateMatrix();
      boxes.forEach((b,k)=>swept[k].copy(b).applyMatrix4(guardian.matrix).expandByScalar(zone===1?.33:.14));
      for(const {min,max} of swept)channel.reserve(min.x-.32,min.y-.34,min.z-.32,max.x+.32,max.y+.34,max.z+.32);
      seats.forEach((f,k)=>{
        const p=f.position,t=horizontal(f,zone,center,a,p);
        const rest=(zone===1?4.12:3.82)+f.y+.52*Math.sin(t+f.x*.14);
        let y=Math.max(rest,floor(p.x,p.z,.61,rest)+.68);
        for(const {min,max} of swept){
          const d=Math.hypot(Math.max(min.x-p.x,p.x-max.x,0),Math.max(min.z-p.z,p.z-max.z,0));
          y=Math.max(y,max.y+.62-1.55*Math.max(0,d-.6));
        }
        // Include obstacles reached while banking upward.
        y=Math.max(y,floor(p.x,p.z,.61,y)+.68);
        profiles[k][i]=y;
      });
    }
    for(let k=0;k<seats.length;k++)seats[k].height=cruiseProfile(profiles[k],.24);
    for(let i=0;i<samples;i++){
      const phase=i/samples,a=tau*phase;
      for(const f of seats){
        const p=f.position;horizontal(f,zone,center,a,p);
        const y=f.height(phase),r=f.radius+.27;
        channel.reserve(p.x-r,y-r,p.z-r,p.x+r,y+r,p.z+r);
      }
    }
    return {seats,update(time){
      const a=guardianAngle(zone,time,mobile),phase=a/tau;
      seats.forEach((f,i)=>{
        const p=f.position,t=horizontal(f,zone,center,a,p);
        p.y=f.height(phase);
        const dx=2.55*Math.cos(t),dz=-1.16*Math.sin(t)+.24*Math.cos(t*2+f.phase);
        const dy=(f.height(phase+.001)-f.height(phase-.001))/(.004*tau);
        o.position.copy(p);o.rotation.order='YXZ';
        o.rotation.set(.07*Math.sin(t),(zone===1?Math.atan2(-dx,-dz):Math.atan2(-dz,dx)),Math.atan2(dy,Math.hypot(dx,dz)));
        o.scale.setScalar(f.size);o.updateMatrix();batch.setMatrixAt(i,o.matrix);
      });
      batch.instanceMatrix.needsUpdate=true;
    }};
  };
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
