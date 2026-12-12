import * as THREE from 'three';
import {roadFrame} from './route.js';
import {trafficActor,crossingActor} from './road-actors.js';
import {parked} from './controls.js';

// The compact assistance view has its own camera and shading. Route stations,
// traffic positions, crossing geometry and gait use the same clock and metres
// as the driver's world. No imagery is used for the road or vehicles.
export function createAssistView(stage,vehicle,demo,observe){
  const s=demo.state;
  const surface=document.createElement('canvas');surface.width=856;surface.height=960;
  const world=new THREE.Scene(),actors=new THREE.Group(),axis=new THREE.Vector3(0,1,0);
  const camera=new THREE.PerspectiveCamera(46,surface.width/surface.height,.1,155);
  world.background=new THREE.Color('#102238');
  world.fog=new THREE.Fog('#102238',19,77);
  world.environment=stage.scene.environment;
  const key=new THREE.DirectionalLight('#e4f5ff',3.1);key.position.set(3,8,-4);
  const rim=new THREE.DirectionalLight('#afdfff',1.7);rim.position.set(-4,3,3);
  world.add(actors,key,rim,new THREE.HemisphereLight('#d9ecff','#384658',1.9));
  const car=vehicle.cloneCar(undefined,true);
  world.add(car.group);
  const n=152;
  const positions=new THREE.BufferAttribute(new Float32Array(6*(n+1)),3).setUsage(THREE.DynamicDrawUsage);
  const uv=[],indices=[];
  for(let i=0;i<=n;i++){
    const j=i*2;
    uv.push(-8,i*.68-16,8,i*.68-16);
    if(i<n)indices.push(j,j+1,j+2,j+1,j+3,j+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',positions);
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{station:{value:0},crossing:{value:0},warn:{value:0},moving:{value:0},end:{value:0}},
    vertexShader:`varying vec2 lane;
      void main(){lane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 lane;
      uniform float station,crossing,warn,moving,end;
      float line(float x,float radius){
        float aa=max(fwidth(x)*.75,.005);
        return 1.-smoothstep(radius-aa,radius+aa,abs(x));
      }
      void main(){
        float x=lane.x,d=lane.y;
        float span=abs(x+1.8);
        vec3 base=vec3(.0052,.016,.039);
        vec3 asphalt=vec3(.019,.042,.076);
        vec3 color=mix(base,asphalt,1.-smoothstep(3.7,4.25,span));
        float edges=line(span-3.6,.049);
        float laneMark=line(x+1.8,.065)*step(.45,fract((station+d)/5.6));
        color=mix(color,vec3(.36,.5,.7),max(edges,laneMark));
        float zebra=line(d-crossing,1.55)*step(.49,fract((x+1.52)*1.18))*(1.-step(3.5,span));
        color=mix(color,vec3(.28,.4,.52),zebra);
        float guide=smoothstep(-1.35,2.9,d)*(1.-smoothstep(end-.62,end,d));
        vec3 cue=mix(mix(vec3(.032,.32,.82),vec3(.097,.69,.154),moving),vec3(1.,.34,.045),warn);
        color=mix(color,cue,(.52+.32*abs(x))*(1.-smoothstep(.97,1.16,abs(x)))*guide);
        color+=cue*.72*guide*line(abs(x)-1.54,.074);
        color+=cue*.17*guide*exp(-max(0.,abs(x)-1.07)*4.);
        float shadow=1.-smoothstep(.52,1.55,length(vec2(x*.9,d*.38)));
        color*=1.-.88*shadow;
        color=mix(color,base,smoothstep(9.,67.,d));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const lane=new THREE.Mesh(geometry,material);lane.frustumCulled=false;world.add(lane);
  let lead,oncoming,walker,revision=0,prev='',last=-1;
  const watch=promise=>promise.then(()=>revision++).catch(err=>console.warn('Assist actor',err.message));
  watch(trafficActor(vehicle,actors,'sedan','#bcc5d2').then(fn=>lead=fn));
  watch(trafficActor(vehicle,actors,'suv','#8394a9').then(fn=>oncoming=fn));
  const warning={value:0};
  watch(crossingActor(actors).then(fn=>{
    walker=fn;
    const figure=actors.getObjectByName('Crossing pedestrian');
    if(!figure)return;
    // Highlight only the real skinned surface. The warning stays on the
    // moving silhouette at both focal distances and behind occluding cars.
    const seen=new Set();
    figure.traverse(node=>{
      if(!node.isMesh||seen.has(node.material))return;
      seen.add(node.material);
      node.material.onBeforeCompile=shader=>{
        shader.uniforms.alertWeight=warning;
        shader.fragmentShader='uniform float alertWeight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float rimLight=1.-abs(dot(normalize(vViewPosition),normal));
          outgoingLight+=alertWeight*vec3(1.,.48,.065)*(.23+1.72*smoothstep(.19,.73,rimLight));
          #include <opaque_fragment>`);
      };
    });
    const arc=new THREE.Mesh(new THREE.RingGeometry(.45,.54,40,1,.13,Math.PI-.26),
      new THREE.MeshBasicMaterial({color:'#ffbd5d',side:THREE.DoubleSide,toneMapped:false}));
    arc.rotation.set(-Math.PI/2,0,-Math.PI/2);arc.position.y=.024;
    figure.add(arc);
    const pose=walker;
    walker=(route,s)=>{
      pose(route,s);
      warning.value=s.pedestrian?1:0;arc.visible=s.pedestrian;
    };
  }));
  return ()=>{
    const route=demo.route;
    if(!route)return null;
    const version=[s.scenario,parked(s)?s.distance:s.scenarioTime,s.assistNear,revision].join('/');
    if(prev===version||s.time-last<.045&&prev)return surface;
    last=s.time;prev=version;
    const at=s.distance,pose=roadFrame(route,at),cos=Math.cos(pose.yaw),sin=Math.sin(pose.yaw);
    for(let i=0;i<=n;i++){
      const r=roadFrame(route,at+i*.68-16);
      const x=r.x-pose.x,z=r.z-pose.z;
      const u=x*cos-z*sin,v=z*cos+x*sin,angle=r.yaw-pose.yaw;
      const a=8*Math.cos(angle),b=8*Math.sin(angle);
      positions.setXYZ(i*2,u-a,0,v+b);
      positions.setXYZ(i*2+1,u+a,0,v-b);
    }
    positions.needsUpdate=true;
    const uniforms=material.uniforms;
    uniforms.station.value=at;uniforms.crossing.value=s.crossingAt-at;
    uniforms.moving.value=parked(s)?0:1;uniforms.warn.value=s.pedestrian?1:0;
    uniforms.end.value=Math.min(63,route.total-at,s.pedestrian?s.crossingAt-at-2.1:Infinity);
    actors.rotation.y=-pose.yaw;
    actors.position.set(-pose.x,0,-pose.z).applyAxisAngle(axis,-pose.yaw);
    lead?.(route,s.leadDistance);
    oncoming?.(route,parked(s)?null:s.crossingAt+88-s.crossingTime*4.35,true);
    walker?.(route,s);
    for(const pivot of car.wheelPivots)pivot.rotation.z=at/car.wheelRadius;
    camera.position.set(0,s.assistNear?8.2:13.4,s.assistNear?10.8:17.6);
    camera.lookAt(0,0,s.assistNear?-3.2:-5.4);
    observe(surface,camera,world);
    return surface;
  };
}
