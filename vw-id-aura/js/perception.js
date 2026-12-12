import * as THREE from 'three';
import {roadFrame} from './route.js?v=gt4k';
import {createStreetWorld} from './street-geometry.js?v=gt4k';
import {crossingActor,trafficActor} from './road-actors.js?v=gt4k';

// One metric world underneath the exterior, driver's eye and overhead
// cameras. Only the author-owned vehicle is placed at the render origin.
export function createPerception(view,vehicle,demo,quality){
  const group=new THREE.Group(),world=new THREE.Group();
  group.name='Wolfsburg';world.name='Local tangent plane';
  group.add(world);group.visible=false;view.scene.add(group);
  const s=demo.state;
  let active=false,lens='cluster',street,pedestrian,lead,oncoming,initialization;
  const yAxis=new THREE.Vector3(0,1,0);
  const beams=[-1,1].map(side=>{
    const beam=new THREE.SpotLight('#e0efff',0,39,.42,.76,2);
    beam.position.set(side*.75,.67,-2.38);
    beam.target.position.set(side*1.3,.12,-14);
    group.add(beam,beam.target);
    // The two lenses illuminate one overlapping pool. The driver's lamp
    // casts the detailed shadow when the pedestrian crosses in front.
    beam.shadow.mapSize.set(768,768);
    beam.shadow.camera.near=.18;beam.shadow.camera.far=34;
    beam.shadow.bias=-.0002;beam.shadow.normalBias=.009;
    return beam;
  });
  function getPoint(distance,lateral=0,height=0){
    if(!demo.route)return new THREE.Vector3(lateral,height,s.distance-distance);
    const ego=roadFrame(demo.route,s.distance);
    const p=roadFrame(demo.route,distance,lateral);
    return new THREE.Vector3(p.x-ego.x,height,p.z-ego.z).applyAxisAngle(yAxis,-ego.yaw);
  }
  // A projected guide with a real depth test. It ends on our side of
  // the crossing and never highlights an occupied portion of the road.
  const count=152,positions=new Float32Array((count+1)*2*3);
  const uv=[],indices=[];
  for(let i=0;i<=count;i++){
    const k=i*2;uv.push(0,i/count,1,i/count);
    if(i<count)indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  const g=new THREE.BufferGeometry();
  const attr=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',attr);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const guide=new THREE.Mesh(g,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{tint:{value:new THREE.Color()},lengthM:{value:0},turn:{value:-1},yielding:{value:0}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec3 tint;
      uniform float lengthM,turn,yielding;
      void main(){
        float x=abs(vUv.x-.5)*2.;
        float d=vUv.y*lengthM;
        float edge=smoothstep(.91,.95,x)*(1.-smoothstep(.96,1.,x));
        float fade=smoothstep(0.,.4,d)*(1.-smoothstep(.75,1.,vUv.y));
        float marker=abs(fract((d+x*.65)/6.)-.5);
        float chevron=(1.-smoothstep(.052,.085,marker))*(1.-smoothstep(.46,.57,x));
        float cue=(1.-smoothstep(5.,22.,abs(d-turn)))*(1.-yielding);
        float bar=yielding*smoothstep(lengthM-.3,lengthM-.2,d);
        float alpha=(.075+edge*.53+chevron*(.16+.7*cue)+cue*.08)*fade+bar*.85;
        gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  guide.frustumCulled=false;guide.renderOrder=2;guide.name='Route projection';world.add(guide);
  function projectGuide(route){
    const start=s.distance+2.65;
    let end=Math.min(route.total,start+56,s.leadDistance===null?Infinity:s.leadDistance-4.5);
    if(s.pedestrian)end=Math.min(end,s.crossingAt-2.85);
    guide.visible=(lens==='cluster'||lens==='autonomous')&&end>start+.3&&
      !s.charging&&s.scenario!=='PARKED'&&!s.routeComplete;
    if(!guide.visible)return;
    const lengths=guide.material.uniforms;
    lengths.tint.value.set(s.pedestrian?'#ffb552':'#50d8ff').multiplyScalar(1.6);
    lengths.yielding.value=s.pedestrian?1:0;
    lengths.lengthM.value=end-start;
    lengths.turn.value=s.turnKind==='arrive'?-50:s.nextTurnMeters-2.65;
    for(let i=0;i<=count;i++){
      const at=start+(end-start)*i/count;
      const {x,z,yaw}=roadFrame(route,at),dx=.76*Math.cos(yaw),dz=-.76*Math.sin(yaw);
      attr.setXYZ(i*2,x-dx,.035,z-dz);attr.setXYZ(i*2+1,x+dx,.035,z+dz);
    }
    attr.needsUpdate=true;
  }
  async function json(path){
    const res=await fetch('assets/map/'+path);
    if(!res.ok)throw Error('Street asset unavailable: '+path);
    return res.json();
  }
  async function initialize(){
    const data=await json('street-world.json');
    if(!demo.route){
      const [line,steps]=await Promise.all([json('route-wolfsburg.geojson'),json('route-maneuvers.json')]);
      if(!demo.route)demo.configureRoute(line.features[0],steps);
    }
    // The windscreen route preview uses these same metric road outlines.
    demo.roadPolygons=data.roads;
    street=createStreetWorld(world,data,demo.route,s,quality);
    const results=await Promise.allSettled([
      crossingActor(world).then(actor=>pedestrian=actor),
      trafficActor(vehicle,world,'sedan','#776a64').then(actor=>lead=actor),
      trafficActor(vehicle,world,'suv','#627580').then(actor=>oncoming=actor)
    ]);
    for(const r of results)if(r.status==='rejected')console.warn('Road actor unavailable',r.reason);
    update();
    if(!pedestrian)throw Error('Crossing pedestrian unavailable');
  }
  function build(){return initialization??=initialize();}
  function setActive(on,mode='cluster'){
    active=on;lens=mode;group.visible=on;
    if(on)update();
  }
  function update(){
    if(!active||!demo.route)return;
    const route=demo.route;
    const frame=roadFrame(route,s.distance);
    for(const [i,beam] of beams.entries()){
      beam.intensity=s.lights?[82,8,87][s.environment]:0;
      beam.castShadow=s.lights&&i===0&&s.environment!==1&&(quality?.tier||document.body.dataset.quality)!=='LOW';
    }
    world.rotation.y=-frame.yaw;
    view.setHeading?.(world.rotation.y);
    world.position.set(-frame.x,0,-frame.z).applyAxisAngle(yAxis,-frame.yaw);
    street?.(frame,s.environment,s.reducedMotion?0:s.scenarioTime);
    projectGuide(route);
    pedestrian?.(route,s);
    lead?.(route,s.leadDistance);
    const opposing=s.crossingAt+88-s.crossingTime*4.35;
    oncoming?.(route,s.scenario==='PARKED'||s.charging||s.routeComplete?null:opposing,true);
  }
  return {group,build,setActive,update,getPoint};
}
