import * as THREE from 'three';

const vertex=`uniform vec3 referenceEye;
varying vec2 cityUV;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  // A distant skyline holds its bearing as the visitor moves across the room.
  vec3 sightline=world.xyz-cameraPosition;
  vec2 bearing=referenceEye.xy+sightline.xy*((world.z-referenceEye.z)/sightline.z);
  cityUV=(bearing-vec2(.07,.70))/vec2(5.20,2.60);
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const fragment=`uniform sampler2D dayPlate,nightPlate;
uniform float daylight,photographs;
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
  sampleUV.y+=.014*(1.-exp(-water*20.))*(.5+.5*sin(uv.x*56.+water*46.));
  sampleUV.x+=min(.009,.035*water)*sin(water*86.+uv.x*19.);
  vec3 outside=mix(texture2D(nightPlate,sampleUV).rgb*.81,texture2D(dayPlate,sampleUV).rgb*1.04,daylight);
  vec3 upper=mix(vec3(.003,.008,.022),vec3(.29,.42,.63),daylight);
  vec3 river=mix(vec3(.008,.014,.026),vec3(.16,.20,.23),daylight);
  outside=mix(outside,upper,1.-exp(-max(0.,uv.y-1.)*1.35));
  outside=mix(outside,river,1.-exp(-water*5.1));
  gl_FragColor=vec4(mix(mix(river,upper,smoothstep(0.,1.,uv.y)),outside,photographs),1.);
  #include <colorspace_fragment>
}`;

export function createSkyline(scene,{mobile,day,textures,referenceEye}){
  const eye=new THREE.Vector3(...referenceEye);
  const uniforms={referenceEye:{value:eye},dayPlate:{value:null},nightPlate:{value:null},daylight:{value:day},photographs:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,toneMapped:false,depthWrite:false});
  const group=new THREE.Group();group.name='Shanghai skyline';
  const city=new THREE.Mesh(new THREE.PlaneGeometry(32,18),material);
  city.name='Lujiazui from the Bund';city.position.set(2.4,3,-5.55);city.renderOrder=-5;
  group.add(city);scene.add(group);
  const size=mobile?'compact':'wide',loaded=new Set();let disposed=false;
  const ready=Promise.allSettled(['day','night'].map(async mode=>{
    const map=await textures.loadAsync('/explore/assets/skyline/pudong-'+mode+'-'+size+'.webp');
    if(disposed){map.dispose();return;}
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=2;loaded.add(map);uniforms[mode+'Plate'].value=map;
  })).then(results=>{
    if(disposed)return;
    const fallback=uniforms.dayPlate.value??uniforms.nightPlate.value;
    if(fallback){
      uniforms.dayPlate.value??=fallback;uniforms.nightPlate.value??=fallback;uniforms.photographs.value=1;
    }
    const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
  });
  return {group,ready,setReferenceEye(position){eye.fromArray(position);},update(mix){uniforms.daylight.value=mix;},dispose(){disposed=true;for(const map of loaded)map.dispose();}};
}
