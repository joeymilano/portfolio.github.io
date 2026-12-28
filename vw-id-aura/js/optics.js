import * as THREE from 'three';

import {skin} from './skin.js';
const amber='#ffba58';

// One optical plane at a ten metre focal distance. Unlike the projection on
// the road, these glyphs stay at the same virtual depth as the scenery moves.
function virtualImage(){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=256;
  const ctx=cv.getContext('2d'),texture=new THREE.CanvasTexture(cv);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({
    map:texture,toneMapped:false,transparent:true,depthWrite:false,opacity:.98
  });
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(3.45,.8625),material);
  glass.name='Navigation · virtual image';
  glass.renderOrder=6;glass.position.z=-10;
  let last='';
  function paint(s){
    const warn=s.pedestrian;
    const velocity=Math.round(s.speed),distance=warn?Math.max(0,Math.round(s.crossingDistance*10)/10):s.nextTurnMeters;
    const accent=warn?amber:skin(s).glow;
    const showTurn=s.pinned&&s.mode!=='pure'&&s.nextTurnMeters<=160;
    const signature=[warn,accent,warn||showTurn?distance:velocity,showTurn,s.turnDirection,s.turnKind].join('/');
    if(last===signature)return;
    last=signature;
    ctx.clearRect(0,0,cv.width,cv.height);
    ctx.save();
    ctx.lineJoin='round';ctx.lineCap='round';ctx.textBaseline='middle';
    ctx.shadowColor='#00101f';ctx.shadowBlur=22;
    function line(path,color,size){
      ctx.lineWidth=size+9;ctx.strokeStyle='#001120a8';ctx.stroke(path);
      ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke(path);
    }
    function label(str,x,y,size,color,align='left',font='Manrope'){
      ctx.font='600 '+size+'px '+font+', sans-serif';ctx.textAlign=align;
      ctx.strokeStyle='#001020a0';ctx.lineWidth=8;
      ctx.strokeText(str,x,y);ctx.fillStyle=color;ctx.fillText(str,x,y);
    }
    if(warn){
      ctx.translate(62,0);
      const icon=new Path2D('M145 94 L187 59 L206 93 L240 106 M187 59 L174 126 L210 152 L217 193 M174 126 L143 185 L121 195');
      line(icon,accent,16);
      ctx.beginPath();ctx.arc(195,30,15,0,2*Math.PI);ctx.fillStyle=accent;ctx.fill();
      const dist=distance>=10?Math.round(distance):distance.toFixed(1);
      label(dist+' m',316,115,133,'#fff5e4');
      const level=Math.min(1,Math.max(0,(19-distance)/13.5));
      line(new Path2D('M315 219 H831'), '#ffffff8c',5);
      line(new Path2D('M315 219 H'+(315+516*level)),accent,9);
    }else if(showTurn){
      // The instrument strip already carries speed. Reserve this focal plane
      // for just the closest decision when a manoeuvre approaches.
      ctx.save();ctx.translate(197,36);
      if(s.turnDirection==='right'){ctx.translate(185,0);ctx.scale(-1,1);}
      const path=s.turnDirection==='straight'?
        'M89 154 V16 M31 74 L89 16 L147 74':
        'M149 154 V99 Q149 63 112 63 H22 M73 12 L22 63 L73 114';
      line(new Path2D(path),accent,19);ctx.restore();
      label(distance+' m',439,118,129,'#ecffff');
      if(s.turnKind!=='arrive'){
        const count=1+Math.floor(5*(1-distance/160));
        for(let i=0;i<6;i++)line(new Path2D('M'+(446+60*i)+' 210 h36'),i<count?accent:'#d8eeff59',8);
      }
    }else{
      label(String(velocity),563,133,159,'#f3fcff','right','Technor');
      label('km/h',593,160,55,accent);
    }
    ctx.restore();texture.needsUpdate=true;
  }
  return {glass,paint};
}

// These two open arcs live on the crossing at the pedestrian's actual depth.
// They leave the torso and the space ahead of the pedestrian unobstructed.
function crossingCue(){
  const vertices=[],indices=[];
  for(const side of [-1,1]){
    for(let i=0;i<=30;i++){
      const a=(i/30-.5)*2.25;
      const k=vertices.length/3;
      for(const r of [.57,.635])vertices.push(side*r*Math.cos(a),0,r*Math.sin(a));
      if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  // Two short angular cues remain visible if the bonnet occludes the feet.
  for(const side of [-1,1]){
    const add=(x,y,w,h)=>{
      const k=vertices.length/3;
      vertices.push(side*x,y,.06,side*(x+w),y,.06,side*x,y+h,.06,side*(x+w),y+h,.06);
      indices.push(k,k+1,k+2,k+2,k+1,k+3);
    };
    add(.39,.92,.027,.23);add(.315,1.15,.102,.027);
  }
  const g=new THREE.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const mat=new THREE.MeshBasicMaterial({
    color:amber,toneMapped:false,transparent:true,side:THREE.DoubleSide,depthWrite:false
  });
  mat.forceSinglePass=true;
  const marker=new THREE.Mesh(g,mat);
  marker.name='Crossing · contact';marker.renderOrder=5;
  return marker;
}

// Sample a ribbon both across and along the lane. The pointed tip lifts
// in the outgoing lane so that a driver's eye can read the turn at a distance.
function turnRibbon(road){
  const geometry=new THREE.BufferGeometry();
  const profile=[];
  for(let i=0;i<=32;i++){
    const u=i/32;
    profile.push([-8+u*12,.09+.52*u,.25]);
  }
  profile.push([4,.61,.91],[6.5,.95,.01]);
  const positions=new THREE.BufferAttribute(new Float32Array(profile.length*6),3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const indices=[],colors=[];
  profile.forEach((_,i)=>{
    const k=i*2,a=THREE.MathUtils.smoothstep(i,0,11);
    if(i)indices.push(k-2,k-1,k,k,k-1,k+1);
    colors.push(1,1,1,a,1,1,1,a);
  });
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  const mat=new THREE.MeshBasicMaterial({
    toneMapped:false,transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide
  });
  mat.forceSinglePass=true;
  const arrow=new THREE.Mesh(geometry,mat);arrow.frustumCulled=false;
  arrow.name='Turn · projected tangent';arrow.renderOrder=5;
  function place(s){
    const d=s.turnAt-s.distance;
    arrow.visible=d>4&&d<49&&s.pinned&&!s.pedestrian&&s.turnDirection==='left';
    if(!arrow.visible)return;
    mat.color.set(skin(s).glow);
    mat.opacity=.94*THREE.MathUtils.smoothstep(d,4,12)*(1-THREE.MathUtils.smoothstep(d,31,49));
    profile.forEach(([along,height,width],i)=>{
      for(let j=0;j<2;j++){
        const p=road.getPoint(s.turnAt+along,(j*2-1)*width,height);
        positions.setXYZ(i*2+j,p.x,p.y,p.z);
      }
    });
    positions.needsUpdate=true;
  }
  return {arrow,place};
}

// All three lenses use the inset glass from the GLB, including its rounded
// boundary, UVs and hinge transform. Only the main camera sees layer 5.
function rearViews({scene,vehicle,quality,s}){
  const {camera,renderer}=scene;
  camera.layers.enable(5);
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  const mirrors=[],target=new THREE.Vector3();
  let current;
  function mount(surface){
    const id=surface.userData.rearView,center=id==='center';
    const side=id==='left'?-1:1;
    const aspect=center?3.94:1.96;
    // Keep the sky dome inside each rear camera's far clipping plane.
    const lens=new THREE.PerspectiveCamera(center?21:32,aspect,.035,camera.far);
    const width=quality.capture?1280:quality.tier==='LOW'?384:center?960:640;
    const type=renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType;
    const rt=new THREE.WebGLRenderTarget(width,Math.round(width/aspect),{type});
    // Rearward view reverses left and right. glTF encodes V from the top.
    if(surface.userData.tripoB)rt.texture.channel=1;
    rt.texture.repeat.set(-1,-1);rt.texture.offset.set(1,1);
    const image=new THREE.MeshBasicMaterial({map:rt.texture,side:THREE.DoubleSide,color:0xe3eff9});
    // A small blue reflection on the top of the anti-glare laminate.
    image.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float sky=pow(clamp(vMapUv.y,0.,1.),4.);
        diffuseColor.rgb+=vec3(.012,.019,.026)*sky;
      `);
    };
    surface.geometry.computeBoundingBox();
    const origin=surface.geometry.boundingBox.getCenter(new THREE.Vector3());
    surface.layers.set(5);
    mirrors.push({surface,original:surface.material,rt,image,lens,origin,center,side,stamp:-1});
  }
  return function refreshMirrors(cabin,driving){
    if(!vehicle.state.ready)return;
    if(current!==vehicle.state.style){
      for(const item of mirrors){
        item.surface.material=item.original;
        item.rt.dispose();item.image.dispose();
      }
      mirrors.length=0;current=vehicle.state.style;
    }
    if(!mirrors.length)vehicle.group.traverse(o=>{if(o.isMesh&&o.userData.rearView)mount(o);});
    if(!cabin){
      for(const item of mirrors)item.surface.material=item.original;
      return;
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    vehicle.group.updateWorldMatrix(true,true);
    // A parked car only needs new rear views on a scene or geometry change.
    const angles=Object.values(vehicle.doorAngles).map(angle=>angle.toFixed(3));
    const key=[current,s.mirrorMode,s.antiGlare,...s.mirrorAim.left,...s.mirrorAim.right,s.scenario,s.environment,s.lights,vehicle.state.displayPaint,...angles].join('/');
    const previous=renderer.getRenderTarget();
    try{
      for(const item of mirrors){
        const {surface,rt,image,lens,origin,center,side}=item;
        if(!frustum.intersectsObject(surface))continue;
        surface.material=image;
        const interval=quality.tier==='LOW'?.16:center?.064:.1;
        if(!quality.capture&&key===item.key&&(!driving||s.time-item.stamp<interval))continue;
        item.key=key;item.stamp=s.time;
        // Optical glass sees the actual seatbacks and hatch from the
        // mirror head. The optional camera clears both head restraints.
        const optical=center&&s.mirrorMode==='glass';
        const fov=optical?15.7:center?21:32;
        if(lens.fov!==fov){lens.fov=fov;lens.updateProjectionMatrix();}
        image.color.setHex(s.antiGlare&&(s.night||s.environment===2)?0x99c8d7:optical?0xf6f7f3:0xe3eff9);
        if(optical){
          lens.position.copy(origin).applyMatrix4(surface.matrixWorld);
          target.set(-2.24,1.169,-.026).applyMatrix4(vehicle.group.matrixWorld);
        }else if(center){
          lens.position.set(-2.576,1.024,0).applyMatrix4(vehicle.group.matrixWorld);
          target.set(-15,.47,0).applyMatrix4(vehicle.group.matrixWorld);
        }else{
          lens.position.copy(origin).applyMatrix4(surface.matrixWorld);
          const [pan,tilt]=s.mirrorAim[side===-1?'left':'right'];
          target.set(-1,-.092+tilt*.16,side*.31+pan*.23).transformDirection(surface.matrixWorld);
          lens.position.addScaledVector(target,.023);
          target.add(lens.position);
        }
        lens.lookAt(target);
        renderer.setRenderTarget(rt);renderer.render(scene.scene,lens);
      }
    }finally{
      renderer.setRenderTarget(previous);
    }
  };
}

export function createOptics({scene,vehicle,quality,road,s}){
  const refreshMirrors=rearViews({scene,vehicle,quality,s});
  const {glass,paint}=virtualImage(),marker=crossingCue(),{arrow,place}=turnRibbon(road);
  // The optical projection is visible through the driver's eye only.
  // A secondary lens and the wet-road reflection must never re-project it.
  scene.camera.layers.enable(4);
  for(const node of [glass,marker,arrow]){
    node.layers.set(4);node.visible=false;scene.scene.add(node);
  }
  let guide;
  function refresh(){
    const cabin=s.view==='cluster'&&scene.camera.position.length()<1.93;
    const driving=!s.charging&&s.scenario!=='PARKED'&&!s.routeComplete;
    const driver=cabin&&driving&&document.body.dataset.camera==='driver';
    const hud=driver&&s.hud!==false;
    glass.visible=hud;marker.visible=hud&&s.pedestrian;
    if(hud)place(s);else arrow.visible=false;
    if(driver){
      guide??=road.group.getObjectByName('Route projection');
      if(guide){
        if(!hud||(!s.pinned&&!s.pedestrian))guide.visible=false;
        guide.material.uniforms.tint.value.set(s.pedestrian?amber:skin(s).glow).multiplyScalar(1.75);
      }
    }
    if(hud){
      const elevation=THREE.MathUtils.clamp(s.hudHeight??.5,0,1);
      glass.position.x=innerWidth<innerHeight?-.51:-1.46;
      glass.position.y=1.76+(elevation-.5)*.95;
      if(s.pedestrian){
        const feet=road.getPoint(s.crossingAt,s.pedestrianX);
        const edge=Math.max(s.pedestrianX-3.13,-s.pedestrianX-5.36);
        const curb=.125*THREE.MathUtils.clamp(edge/.16,0,1);
        marker.position.copy(feet);marker.position.y=.054+curb;
        marker.material.opacity=s.reducedMotion?.95:.83+.15*Math.cos(5*s.crossingTime);
        const eye=scene.camera.position;
        const depth=(eye.z-glass.position.z)/Math.max(.1,eye.z-feet.z);
        const actorX=eye.x+(feet.x-eye.x)*depth;
        // Keep the lower edge of the virtual image clear of the walker.
        const overlap=1-THREE.MathUtils.smoothstep(Math.abs(actorX-glass.position.x),2,3.18);
        const clear=eye.y+(1.84+curb-eye.y)*depth+.43;
        glass.position.y+=Math.max(0,clear-glass.position.y)*overlap;
      }
      paint(s);
    }
    refreshMirrors(cabin,driving);
  }
  return refresh;
}
