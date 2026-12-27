import * as THREE from 'three';

const vertex=`uniform vec3 referenceEye;
varying vec2 cityUV;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  // A distant skyline holds its bearing as the visitor moves across the room.
  vec3 sightline=world.xyz-cameraPosition;
  vec2 distant=referenceEye.xy+sightline.xy*((-5.55-referenceEye.z)/sightline.z);
  // There is only one photographic plate. For extreme close-ups, damp
  // the parallax before a single texel spans the entire window.
  vec2 fixedRay=(world.xy-referenceEye.xy)/(world.z-referenceEye.z);
  vec2 straight=referenceEye.xy+fixedRay*(-5.55-referenceEye.z);
  vec2 bearing=mix(straight,distant,1./(1.+1.2*distance(referenceEye,cameraPosition)));
  cityUV=(bearing-vec2(.07,.70))/vec2(5.20,2.60);
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const fragment=`uniform sampler2D dayPlate,nightPlate;
uniform float daylight,photographs,tide;
varying vec2 cityUV;
void main(){
  vec2 uv=cityUV;
  // Ease the peripheral riverbank towards the edge of the panorama during a
  // steep sideways look. The central waterfront keeps the lens proportions.
  if(uv.x<.09)uv.x=.09*exp((uv.x-.09)/.09);
  if(uv.x>.91)uv.x=1.-.09*exp((.91-uv.x)/.09);
  vec2 sampleUV=vec2(uv.x,clamp(uv.y,.002,.998));
  // Outside the photographic crop only sky and nearby water continue.
  float water=max(0.,-uv.y);
  if(uv.y<.032){
    // The existing photograph supplies the reflections. Ripple only water,
    // below the ferry at the far bank, even in a close-up of the aquarium.
    float nearBank=1.-smoothstep(-.18,.032,uv.y);
    float wake=sin(uv.y*148.+uv.x*17.+tide)*sin(uv.y*258.-uv.x*51.-tide*.67);
    sampleUV.y+=.036*(1.-exp(-water*9.))*(.72+.28*sin(uv.x*43.+water*66.));
    sampleUV.x+=nearBank*(.005*wake+.004*sin(uv.y*92.+uv.x*18.-tide*.4));
  }
  vec3 outside=mix(texture2D(nightPlate,sampleUV).rgb*.81,texture2D(dayPlate,sampleUV).rgb*1.04,daylight);
  vec3 upper=mix(vec3(.003,.008,.022),vec3(.29,.42,.63),daylight);
  vec3 river=mix(vec3(.008,.014,.026),vec3(.092,.135,.194),daylight);
  outside=mix(outside,upper,1.-exp(-max(0.,uv.y-1.)*1.35));
  outside=mix(outside,river,1.-exp(-water*3.3));
  // Gradient in the air above the city. Keep waterfront details sharp
  // and reserve the strongest cobalt tint for the dark upper sky.
  float haze=smoothstep(.30,.85,uv.y)*(1.-daylight);
  outside+=vec3(.001,.014,.052)*haze;
  outside*=mix(vec3(.85,1.03,1.14),vec3(.99,1.,1.03),daylight);
  // A thin veil of sun over the river.
  vec2 sun=(uv-vec2(.945,.56))*vec2(1.6,1.);
  outside+=daylight*vec3(.35,.23,.081)*smoothstep(.01,.48,uv.y)/(1.+dot(sun,sun)*3.5);
  gl_FragColor=vec4(mix(mix(river,upper,smoothstep(0.,1.,uv.y)),outside,photographs),1.);
  #include <colorspace_fragment>
}`;

export function createSkyline(scene,{mobile,day,textures,referenceEye,onLoad}){
  const eye=new THREE.Vector3(...referenceEye);
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms={referenceEye:{value:eye},tide:{value:0},dayPlate:{value:null},nightPlate:{value:null},daylight:{value:day},photographs:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,toneMapped:false,depthWrite:false});
  const group=new THREE.Group();group.name='Shanghai skyline';
  const city=new THREE.Mesh(new THREE.PlaneGeometry(3.30,3.7),material);
  city.name='Lujiazui from the Bund';
  // Place the plate immediately behind the frame. A distant plate gets cut
  // off by the extended room floor as the camera turns down to the desk.
  city.position.set(2.025,1.96,-2.56);city.renderOrder=2;
  group.add(city);scene.add(group);

  // Only the plate visible on arrival competes with the model downloads.
  // Populate both samplers with it until the alternate exposure is ready.
  const size=mobile?'compact':'wide',first=day?'day':'night',alternate=day?'night':'day';
  const loaded=new Map(),pending=new Map();
  let disposed=false,idleTask=0,last=performance.now();
  function load(mode){
    if(disposed||loaded.has(mode))return Promise.resolve();
    if(pending.has(mode))return pending.get(mode);
    const request=textures.loadAsync('/explore/assets/skyline/pudong-'+mode+'-'+size+'.webp').then(map=>{
      if(disposed){map.dispose();return;}
      map.colorSpace=THREE.SRGBColorSpace;
      map.anisotropy=2;
      loaded.set(mode,map);
      uniforms[mode+'Plate'].value=map;
      uniforms.dayPlate.value??=map;
      uniforms.nightPlate.value??=map;
      uniforms.photographs.value=1;
      onLoad?.(mode);
    }).finally(()=>pending.delete(mode));
    pending.set(mode,request);
    return request;
  }
  const requestPlate=mode=>load(mode).catch(error=>console.warn('Skyline '+mode+' unavailable',error));
  const ready=load(first).catch(async error=>{
    if(!disposed)await requestPlate(alternate);
    throw error;
  });
  const onLighting=({detail})=>requestPlate(detail?.mode==='day'?'day':'night');
  function prefetch(){
    const connection=navigator.connection;
    if(connection?.saveData||connection?.effectiveType?.includes('2g'))return;
    const run=()=>requestPlate(alternate);
    idleTask=window.requestIdleCallback?window.requestIdleCallback(run,{timeout:2500}):setTimeout(run,500);
  }
  window.addEventListener('studio:lighting',onLighting);
  window.addEventListener('studio:complete',prefetch,{once:true});
  return {
    group,ready,
    setReferenceEye(position){eye.fromArray(position);},
    update(mix){
      const now=performance.now(),elapsed=Math.min(.05,(now-last)/1000);
      last=now;
      const target=loaded.size===1?Number(loaded.has('day')):mix;
      const dial=uniforms.daylight;
      // An early switch may finish downloading mid-transition. Ease into
      // that plate without a sudden cut, unless motion is disabled.
      dial.value=still.matches?target:THREE.MathUtils.clamp(target,dial.value-elapsed*3,dial.value+elapsed*3);
      if(!still.matches)uniforms.tide.value+=elapsed*.72;
    },
    dispose(){
      disposed=true;
      window.removeEventListener('studio:lighting',onLighting);
      window.removeEventListener('studio:complete',prefetch);
      if(window.cancelIdleCallback)window.cancelIdleCallback(idleTask);
      else clearTimeout(idleTask);
      for(const map of loaded.values())map.dispose();
    }
  };
}
