import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { roadFrame } from './route.js?v=gt4k';

// The supplied avatar is dressed for a football match. Retain its skin
// weights and normals while assigning a neutral street outfit, by body region.
function streetClothing(model){
  model.updateWorldMatrix(true,true);
  const pos=new THREE.Vector3(),tint=new THREE.Color();
  model.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const g=o.geometry,n=g.attributes.position.count;
    const skin=o.material.name.includes('body');
    if(o.material.name.includes('shoes')){o.visible=false;return;}
    const colors=new Float32Array(n*3);
    const heights=new Float32Array(n);
    for(let i=0;i<n;i++){
      o.getVertexPosition(i,pos);o.localToWorld(pos);heights[i]=pos.y;
    }
    // Remove the original exposed knees, calf socks and football footwear
    // underneath the tailored trouser legs.
    const visible=[];
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      if(Math.max(heights[a],heights[b],heights[c])>(skin?.74:.568))visible.push(a,b,c);
    }
    g.setIndex(visible);
    // Assign a whole garment per connected component, not a colour split
    // interpolated across individual panels at the waistband.
    const parents=Int32Array.from({length:n},(_,i)=>i);
    function find(i){
      while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}
      return i;
    }
    if(g.index)for(let j=0;j<g.index.count;j+=3){
      const a=find(g.index.getX(j));
      parents[find(g.index.getX(j+1))]=a;
      parents[find(g.index.getX(j+2))]=a;
    }
    const high=new Float32Array(n);
    for(let i=0;i<n;i++)high[find(i)]=Math.max(high[find(i)],heights[i]);
    for(let i=0;i<n;i++){
      if(skin)tint.set('#ebd9c9');
      else tint.set(high[find(i)]>1.08?'#b7743c':'#192534');
      if(!skin&&high[find(i)]>1.08){
        o.localToWorld(o.getVertexPosition(i,pos));
        const p=pos.y+.03*Math.sin(pos.z*20)+.015*Math.cos(pos.x*25);
        const hem=Math.min(1,Math.abs(pos.y-.932)*54);
        const seam=Math.max(0,1-Math.abs(Math.abs(pos.x)-.365)*135);
        tint.multiplyScalar((.87+.075*Math.sin(p*132)+.055*Math.cos(p*247))*(.72+.28*hem)*(1-.35*seam));
      }
      tint.toArray(colors,i*3);
    }
    const mat=skin?o.material.clone():new THREE.MeshStandardMaterial({
      roughness:.84,metalness:0,side:THREE.DoubleSide
    });
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    mat.vertexColors=true;mat.roughness=.88;mat.metalness=0;
    mat.envMapIntensity=.35;
    if(!skin){mat.normalMap=o.material.normalMap;mat.normalScale.set(.65,.65);}
    o.material=mat;
  });
}

// A continuous skinned denim panel, with tapered ankles and bias folds
// around the flexing knee. Both legs share a geometry and draw call.
function trousers(model){
  const ref=model.getObjectByName('avaturn_look_0'),skeleton=ref.skeleton;
  const v=[],joints=[],weights=[],faces=[],colors=[];
  const tint=new THREE.Color(),point=new THREE.Vector3(),n=22;
  const inverse=ref.bindMatrix.clone().invert();
  for(const side of [1,-1]){
    const leg=side>0?'Left':'Right';
    const upper=skeleton.bones.indexOf(model.getObjectByName(leg+'UpLeg'));
    const lower=skeleton.bones.indexOf(model.getObjectByName(leg+'Leg'));
    const posed=index=>skeleton.bones[index].matrixWorld.clone().multiply(skeleton.boneInverses[index]);
    const up=posed(upper),down=posed(lower);
    const profile=[
      [.071,.049,-.009],[.083,.058,-.009],[.089,.058,-.009],[.095,.055,-.009],
      [.11,.058,-.009],[.126,.061,-.012],[.139,.056,-.012],[.161,.059,-.012],
      [.24,.064,-.017],[.339,.071,-.02],[.401,.073,-.011],[.433,.07,-.003],
      [.452,.071,.001],[.464,.076,.003],[.475,.074,.005],[.489,.077,.006],
      [.515,.078,.008],[.53,.076,.01],[.552,.081,.01],[.58,.085,.009],
      [.625,.085,.006],[.655,.08,.005],[.687,.071,.004],[.715,.064,.003]
    ];
    for(const [r,[y,radius,z]] of profile.entries()){
      const t=THREE.MathUtils.smoothstep(y,.42,.565);
      const bind=up.clone();
      for(let j=0;j<16;j++)bind.elements[j]=t*up.elements[j]+(1-t)*down.elements[j];
      bind.invert().premultiply(inverse);
      const base=v.length/3;
      for(let i=0;i<n;i++){
        const a=i/n*Math.PI*2,crease=Math.sin(a*3+y*172+side);
        const w=radius+.002*crease+.0017*Math.cos(a*6-y*87);
        point.set(.091*side+Math.cos(a)*w,y+.006*Math.sin(a+y*26),z+Math.sin(a)*w*1.13);
        point.applyMatrix4(bind);v.push(point.x,point.y,point.z);
        weights.push(t,1-t,0,0);joints.push(upper,lower,0,0);
        tint.set('#192534').multiplyScalar((i===0||i===n/2?.68:1)*(.95+.08*crease)*(r===2?.7:1));
        colors.push(tint.r,tint.g,tint.b);
        if(r){
          const b=base+i,c=base+(i+1)%n;
          faces.push(b-n,b,c,b-n,c,c-n);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [k,a] of [['position',v],['color',colors],['skinWeight',weights]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,k==='skinWeight'?4:3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  g.setIndex(faces);g.computeVertexNormals();
  const mesh=new THREE.SkinnedMesh(g,new THREE.MeshStandardMaterial({roughness:.88,envMapIntensity:.35,vertexColors:true,side:THREE.DoubleSide}));
  mesh.bind(skeleton,ref.bindMatrix);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
  ref.add(mesh);
}
function sneaker(){
  const v=[],idx=[],colors=[],tint=new THREE.Color();
  const profile=[[-.074,.009,.078],[-.062,.037,.103],[-.03,.044,.119],[.008,.046,.118],[.037,.043,.126],[.046,.042,.132],[.054,.042,.12],[.068,.043,.108],[.08,.045,.097],[.092,.047,.086],[.108,.05,.076],[.134,.051,.066],[.162,.047,.064],[.185,.036,.062],[.198,.017,.055],[.201,.004,.042]];
  for(const [i,[z,w,h]] of profile.entries()){
    const lift=z>.13?(z-.13)*.25:0;
    const ring=[[0,0],[-.94,0],[-1,.011],[-1,.022],[-.98,.025],[-.97,.03],[-.88,h*.72],[-.55,h*.93],[0,h],[.55,h*.93],[.88,h*.72],[.97,.03],[.98,.025],[1,.022],[1,.011],[.94,0]];
    for(const [j,[k,y]] of ring.entries()){
      const b=v.length/3,c=i*ring.length+(j+1)%ring.length;
      v.push(k*w,y+lift,z);
      tint.set(y<.012?'#413b34':y<.026?'#c5b9a3':(i===5||i===7||i===9)&&j>=7&&j<=9?'#a8a29a':i<3||i>11?'#322f2d':'#54473c');
      colors.push(tint.r,tint.g,tint.b);
      if(i)idx.push(b-16,b,c,b-16,c,c-16);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(idx);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,side:THREE.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;return mesh;
}

function details(model){
  // Curl each finger about its own knuckles in the bind pose.
  for(const side of [1,-1])for(const [i,digit] of ['Index','Middle','Ring','Pinky'].entries()){
    const prefix=(side===1?'Left':'Right')+'Hand'+digit;
    const axis=new THREE.Vector3(0,0,-side);
    for(let j=3;j>=1;j--){
      const joint=model.getObjectByName(prefix+j);
      const q=joint.getWorldQuaternion(new THREE.Quaternion()).invert();
      joint.rotateOnAxis(axis.clone().applyQuaternion(q),[0,.26,.39,.19][j]+.065*i);
    }
  }
  const pack=new THREE.Group();
  const textile=new THREE.MeshStandardMaterial({color:'#333639',roughness:.9});
  const leather=new THREE.MeshStandardMaterial({color:'#734e32',roughness:.7});
  function pocket(x,y,z,w,h,d,mat){
    const g=new THREE.SphereGeometry(1,16,12);
    const p=g.attributes.position;
    const squircle=t=>Math.sign(t)*Math.abs(t)**.44;
    for(let i=0;i<p.count;i++)p.setXYZ(i,squircle(p.getX(i)),squircle(p.getY(i)),squircle(p.getZ(i)));
    g.computeVertexNormals();
    const bag=new THREE.Mesh(g,mat);
    bag.position.set(x,y,z);bag.scale.set(w,h,d);bag.castShadow=bag.receiveShadow=true;
    pack.add(bag);
  }
  pocket(0,1.247,-.196,.149,.196,.069,textile);
  pocket(0,1.169,-.26,.13,.084,.032,textile);
  pocket(0,1.074,-.204,.149,.028,.076,leather);
  pocket(0,1.277,-.262,.026,.022,.006,leather);
  for(const sign of [-1,1]){
    const curve=new THREE.CatmullRomCurve3([
      [.088,1.389,-.19],[.11,1.464,-.114],[.115,1.476,-.038],
      [.123,1.443,.056],[.132,1.351,.099],[.126,1.26,.087],
      [.147,1.19,.029],[.154,1.145,-.048],[.113,1.124,-.179]
    ].map(([x,y,z])=>new THREE.Vector3(sign*x,y,z)));
    const strap=new THREE.Mesh(new THREE.TubeGeometry(curve,26,.015,8,false),textile);
    strap.castShadow=strap.receiveShadow=true;pack.add(strap);
  }
  // Bake straps and both pockets into one rigid attachment to the spine.
  const pieces=pack.children.map(piece=>{
    piece.updateMatrix();
    const g=piece.geometry.applyMatrix4(piece.matrix);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)piece.material.color.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return g;
  });
  const bag=new THREE.Mesh(mergeGeometries(pieces),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84}));
  bag.castShadow=bag.receiveShadow=true;
  model.getObjectByName('Spine2').attach(bag);
}

// The source contains an idle clip, not a walk. Solve both legs from a
// distance-driven stride so the planted foot is stationary on the crossing.
export async function crossingActor(root){
  const model=(await new GLTFLoader().loadAsync('assets/models/pedestrian/casual-pedestrian.glb')).scene;
  const bounds=new THREE.Box3().setFromObject(model);
  model.scale.setScalar(1.76/(bounds.max.y-bounds.min.y));
  model.position.y=-new THREE.Box3().setFromObject(model).min.y;
  model.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=true;node.receiveShadow=true;node.frustumCulled=false;
    node.material.envMapIntensity=.6;
  });
  streetClothing(model);trousers(model);details(model);
  for(const prefix of ['Left','Right']){
    const foot=model.getObjectByName(prefix+'Foot');
    const point=foot.getWorldPosition(new THREE.Vector3());
    const trainers=sneaker();trainers.position.set(point.x,0,point.z);
    foot.attach(trainers);
  }
  const actor=new THREE.Group();actor.add(model);root.add(actor);actor.name='Crossing pedestrian';
  const restY=model.position.y;
  const bone=name=>model.getObjectByName(name);
  const inv=new THREE.Quaternion(),delta=new THREE.Quaternion(),dir=new THREE.Vector3();
  const local=actor.quaternion.clone(),qWorld=new THREE.Quaternion();
  function segment(name,childName){
    const joint=bone(name),child=bone(childName);
    const base=joint.quaternion.clone();
    const initial=child.position.clone().normalize().applyQuaternion(base);
    const rest=joint.getWorldQuaternion(new THREE.Quaternion());
    function point(x,y,z){
      joint.parent.getWorldQuaternion(inv).invert().multiply(qWorld);
      dir.set(x,y,z).normalize().applyQuaternion(inv);
      joint.quaternion.copy(delta.setFromUnitVectors(initial,dir)).multiply(base);
    }
    function upright(pitch){
      joint.parent.getWorldQuaternion(inv).invert();
      joint.quaternion.copy(inv).multiply(qWorld).multiply(local.setFromAxisAngle(xAxis,pitch)).multiply(rest);
    }
    return {point,upright,length:child.position.length()*model.scale.y};
  }
  const sides=['Left','Right'].map(prefix=>({
    upper:segment(prefix+'UpLeg',prefix+'Leg'),
    shin:segment(prefix+'Leg',prefix+'Foot'),
    shoe:segment(prefix+'Foot',prefix+'ToeBase'),
    arm:segment(prefix+'Arm',prefix+'ForeArm'),
    forearm:segment(prefix+'ForeArm',prefix+'Hand')
  }));
  const neck=bone('Neck'),neckBase=neck.quaternion.clone();
  const yAxis=new THREE.Vector3(0,1,0),xAxis=new THREE.Vector3(1,0,0);
  const spine=bone('Spine'),spineBase=spine.quaternion.clone();
  const tilt=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.132);
  const curbHeight=x=>.125*Math.min(1,Math.max(0,Math.max(x-3.13,-x-5.36)/.16));
  return (route,s)=>{
    const frame=roadFrame(route,s.crossingAt,s.pedestrianX);
    actor.visible=Math.abs(s.crossingAt-s.distance)<170;
    if(!actor.visible)return;
    const curb=Math.min(curbHeight(s.pedestrianX-.36),curbHeight(s.pedestrianX+.36));
    actor.position.set(frame.x,.011+curb,frame.z);
    actor.rotation.y=frame.yaw-Math.PI/2;
    actor.getWorldQuaternion(qWorld);
    const distance=s.pedestrianTravel;
    const amplitude=Math.min(1,distance/.32,Math.max(0,(11.1-distance)/.32));
    const cycle=distance/1.234;
    const bob=amplitude*(.028+.029*Math.cos(cycle*Math.PI*4));
    model.position.y=restY-bob;
    model.position.x=.019*amplitude*Math.sin(cycle*2*Math.PI);
    spine.quaternion.copy(spineBase).multiply(tilt).multiply(local.setFromAxisAngle(yAxis,
      .118*amplitude*Math.cos(cycle*2*Math.PI)));
    neck.quaternion.copy(neckBase).multiply(local.setFromAxisAngle(yAxis,
      Math.min(1,Math.max(0,(8.35-s.crossingTime)/1.19))*.57+.075*Math.sin(cycle*2*Math.PI)));
    for(const [i,{upper,shin,shoe,arm,forearm}] of sides.entries()){
      const phase=(cycle+i*.5)%1;
      const side=i===0?1:-1;
      const u=Math.max(0,(phase-.5)*2);
      const along=amplitude*1.234*(.25-phase+u*u*(3-2*u));
      const lift=.113*amplitude*Math.sin(Math.PI*u)*(1.23-.52*u)+curbHeight(s.pedestrianX-along)-curb;
      const a=upper.length,b=shin.length;
      const down=a+b-bob-lift-.006;
      const r=Math.min(a+b-.0001,Math.hypot(along,down));
      const ang=Math.atan2(along,down);
      const thigh=ang+Math.acos(Math.min(1,(a*a+r*r-b*b)/(2*a*r)));
      const calf=ang-Math.acos(Math.min(1,(b*b+r*r-a*a)/(2*b*r)));
      upper.point(0,-Math.cos(thigh),Math.sin(thigh));
      shin.point(0,-Math.cos(calf),Math.sin(calf));shoe.upright(.43*amplitude*Math.sin(Math.PI*u)*Math.cos(Math.PI*u*.88));
      const swing=amplitude*Math.cos(phase*2*Math.PI-.19);
      arm.point(side*.105,-1,-swing*.34-.16);
      forearm.point(-side*.03,-1,-swing*.37+.36);
    }
  };
}

// Keep the individual axle pivots but combine opaque parts into vertex-colour
// buffers. This avoids a draw call for every spoke and door on distant cars.
function compactTraffic(car,paint){
  const parts=new Map();
  car.group.updateMatrixWorld(true);
  car.group.traverse(node=>{
    if(!node.isMesh)return;
    let object=node.parent;
    while(object!==car.group&&!car.wheelPivots.includes(object))object=object.parent;
    const mat=node.material;
    const role=mat.name;
    const key=object.id+':'+(['Headlight','Taillight','Glass','Paint'].includes(role)?role:'Trim');
    if(!parts.has(key))parts.set(key,{object,role,position:[],normal:[],color:[],indices:[]});
    const part=parts.get(key);
    const matrix=object.matrixWorld.clone().invert().multiply(node.matrixWorld);
    const nMatrix=new THREE.Matrix3().getNormalMatrix(matrix);
    const g=node.geometry,offset=part.position.length/3,v=new THREE.Vector3();
    const color=role==='Paint'?new THREE.Color(paint):role==='Glass'?new THREE.Color('#162232'):mat.color;
    for(let i=0;i<g.attributes.position.count;i++){
      v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix);
      part.position.push(v.x,v.y,v.z);
      if(g.attributes.normal)v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(nMatrix);else v.set(0,1,0);
      part.normal.push(v.x,v.y,v.z);part.color.push(color.r,color.g,color.b);
    }
    for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)part.indices.push(offset+(g.index?g.index.getX(i):i));
    node.visible=false;
  });
  for(const {position,normal,color,indices,object,role} of parts.values()){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    g.setIndex(indices);
    const mat=new THREE.MeshStandardMaterial({
      vertexColors:true,metalness:role==='Glass'?.72:role==='Paint'?.45:.2,
      roughness:role==='Glass'?.15:role==='Paint'?.27:.56
    });
    if(role==='Headlight'||role==='Taillight'){
      mat.emissive.set(role==='Headlight'?'#f6f7ff':'#f5260c');mat.emissiveIntensity=2.1;
    }
    const combined=new THREE.Mesh(g,mat);combined.castShadow=true;combined.receiveShadow=true;
    object.add(combined);
  }
}
export async function trafficActor(vehicle,root,shape,color){
  const source=await vehicle.trafficSource(shape);
  const car=vehicle.cloneCar(source,true,shape);
  compactTraffic(car,color);
  const holder=new THREE.Group();holder.add(car.group);holder.name='Traffic '+shape;root.add(holder);
  return (route,distance,opposite=false)=>{
    holder.visible=Number.isFinite(distance)&&distance>=0&&distance<route.total;
    if(!holder.visible)return;
    const frame=roadFrame(route,distance,opposite?-3.6:0);
    holder.position.set(frame.x,0,frame.z);
    holder.rotation.y=frame.yaw+(opposite?Math.PI:0);
    for(const pivot of car.wheelPivots)pivot.rotation.z=(opposite?1:-1)*distance/car.wheelRadius;
  };
}
