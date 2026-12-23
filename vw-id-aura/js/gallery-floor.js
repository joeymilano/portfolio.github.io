import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// A height-dependent occlusion field sampled from the underside of the actual
// car. The near tyre contact and broad undertray shadows share the same mesh.
// Re-render only when the geometry changes, e.g. when a door is opened.
function contactPass() {
  const camera = new THREE.OrthographicCamera(-4,4,4,-4,.01,2.5);
  camera.position.set(0,-.1,0);camera.up.set(0,0,1);camera.lookAt(0,0,0);
  const depth = new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:`
      varying float height;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        height=world.y;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying float height;
      void main() {
        gl_FragColor=vec4(vec3(exp(-max(0.,height)*2.45)),1.);
      }`
  });
  const rt = new THREE.WebGLRenderTarget(512,512,{
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true
  });
  // The road is also flat in the vehicle's tangent frame. Composite only
  // the visibility term above the wet surface, below the lane guidance.
  const roadContact=new THREE.Mesh(new THREE.PlaneGeometry(8,8),
    new THREE.ShaderMaterial({
      uniforms:{contact:{value:rt.texture}},transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 lookup;
        void main() {
          lookup=vec2(uv.x,1.-uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D contact;
        varying vec2 lookup;
        void main() {
          float local=texture2D(contact,lookup,1.).r;
          float indirect=texture2D(contact,lookup,4.5).r;
          gl_FragColor=vec4(0.,0.,0.,min(.92,.38*local+.68*indirect));
        }`
    }));
  roadContact.name='Vehicle ground occlusion';
  roadContact.rotation.x=-Math.PI/2;
  roadContact.position.y=.005;
  roadContact.visible=false;
  let last=NaN;
  const black=new THREE.Color(0);
  function update(renderer,scene,inStudio) {
    const car=scene.children.find(child=>child.name==='AURA_GT'&&child.visible);
    roadContact.visible=!inStudio&&!!car;
    let signature=car?.id||0;
    if(car) {
      // Rolling the tyres leaves the silhouette under the chassis unchanged.
      // A parked door movement, however, does change ambient occlusion.
      if(inStudio){
        car.updateMatrixWorld();
        car.traverseVisible(o=>{
          if(!o.isMesh)return;
          const e=o.matrixWorld.elements;
          signature+=o.id+e[0]+2*e[2]+e[12]+e[13]+e[14];
        });
      }else signature=-car.id;
    }
    if(signature===last)return false;
    const hidden=scene.children.filter(o=>o.visible&&o!==car);
    const old=renderer.getRenderTarget(),bg=scene.background,auto=renderer.shadowMap.autoUpdate;
    const override=scene.overrideMaterial;
    try {
      hidden.forEach(o=>o.visible=false);
      renderer.shadowMap.autoUpdate=false;
      scene.background=black;scene.overrideMaterial=depth;
      renderer.setRenderTarget(rt);renderer.render(scene,camera);
      last=signature;
    }finally{
      renderer.setRenderTarget(old);scene.background=bg;
      scene.overrideMaterial=override;renderer.shadowMap.autoUpdate=auto;
      hidden.forEach(o=>o.visible=true);
    }
    return true;
  }
  return {update, texture:rt.texture,roadContact};
}

export function createFloor(renderer,quality) {
  const contact=contactPass();
  const loader=new THREE.TextureLoader();
  const ready=[];
  function load(file) {
    let resolve;
    ready.push(new Promise(r=>resolve=r));
    const map=loader.load('assets/materials/painted-concrete-02/'+file+'.jpg',resolve,undefined,resolve);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    map.repeat.set(6,6);
    return map;
  }
  const grain=load('normal-gl'),roughness=load('roughness');
  const surface=new THREE.MeshStandardMaterial({
    color:'#24272d',roughness:.68,metalness:.11,envMapIntensity:.27,
    normalMap:grain,normalScale:new THREE.Vector2(.15,.15),roughnessMap:roughness
  });
  // One surface owns the local PBR response, direct shadows, projected
  // reflection and contact occlusion. No opaque mirror masking the shadows.
  const floor=new Reflector(new THREE.CircleGeometry(15.7,192),{
    textureWidth:512,textureHeight:512,multisample:0
  });
  floor.name='Honed basalt';
  floor.receiveShadow=true;
  floor.rotation.x=-Math.PI/2;
  const projection=floor.material.uniforms.textureMatrix;
  const reflection=floor.material.uniforms.tDiffuse;
  reflection.value.generateMipmaps=renderer.capabilities.isWebGL2;
  if(reflection.value.generateMipmaps)reflection.value.minFilter=THREE.LinearMipmapLinearFilter;
  floor.material.dispose();
  floor.material=surface;
  const pass=floor.onBeforeRender;
  const visible={value:1},wet={value:0},sun={value:new THREE.Vector3()};
  floor.onBeforeRender=function(r,scene,camera) {
    // Only the main exterior lens sees the polished floor. A second
    // pavilion render beneath the dashboard or in a mirror wastes a full
    // scene pass and can feed the rear camera its own projection.
    const outside=camera.position.lengthSq()>2.25*2.25;
    visible.value=quality.tier!=='LOW'&&outside&&camera.layers.isEnabled(5)&&camera.position.y>0?1:0;
    if(visible.value)pass(r,scene,camera);
  };
  surface.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      mirrorMatrix:projection, mirrorTex:reflection, useMirror:visible,
      contactTex:{value:contact.texture},wet,skyRay:sun
    });
    shader.vertexShader=`
      uniform mat4 mirrorMatrix;
      varying vec4 reflected;
      varying vec2 ground;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      reflected=mirrorMatrix*vec4(position,1.);
      ground=vec2(position.x,-position.y);
    `);
    shader.fragmentShader=`
      uniform sampler2D mirrorTex, contactTex;
      varying vec4 reflected;
      varying vec2 ground;
      uniform float useMirror, wet;
      uniform vec3 skyRay;
      // Project the sun through the 5.1 m oculus, inside both metal rings.
      // The 24 narrow radial mullions and two suspended softboxes intercept it.
      float skylight(vec2 point){
        vec2 p=point+skyRay.xz*(11.08/skyRay.y);
        float radius=length(p);
        if(radius>5.42)return 0.;
        float beam=radius*abs(cos(12.*atan(p.x,p.y)))/12.;
        vec2 panel=abs(point+skyRay.xz*(10.13/skyRay.y));
        float cover=(1.-smoothstep(4.21,4.37,panel.x))*
                    (1.-smoothstep(.77,.91,abs(panel.y-2.15)));
        return (1.-smoothstep(5.03,5.32,radius))*(1.-.84*cover)*
               (.48+.52*smoothstep(.012,.1,beam));
      }
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.60,.79,roughnessFactor)-.10*wet;
    `).replace('#include <opaque_fragment>' ,`
      vec2 uvGround=ground/8.+.5;
      vec2 edge=abs(fract(ground/2.6)-.5)*2.6;
      vec2 fw=max(fwidth(ground),vec2(.001));
      vec2 seam=1.-smoothstep(vec2(.0),fw+.004,edge);
      float joint=max(seam.x*.004/(fw.x+.004),seam.y*.004/(fw.y+.004));
      vec2 structure=texture2D(normalMap,vNormalMapUv*.63).xy-.5;
      float variation=texture2D(roughnessMap,vRoughnessMapUv*1.58).g;
      if(skyRay.y>.65)outgoingLight+=diffuseColor.rgb*vec3(1.,.904,.766)*skylight(ground)*1.26;
      outgoingLight*=.72+.22*variation;
      if(useMirror>.5){
        float grazing=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
        float response=(.047+.152*pow(grazing,3.)+.062*wet)*(.78+.3*variation);
        vec2 ref=reflected.xy/reflected.w+structure*.012;
        vec2 spread=vec2(.0015,.0057)*(1.-.24*wet)*(.8+.42*variation);
        vec3 image=texture2D(mirrorTex,ref,1.3).rgb*2.;
        image+=texture2D(mirrorTex,ref+spread,2.5).rgb;
        image+=texture2D(mirrorTex,ref-spread,2.5).rgb;
        image+=texture2D(mirrorTex,ref+vec2(spread.x,-spread.y),2.5).rgb;
        image+=texture2D(mirrorTex,ref+vec2(-spread.x,spread.y),2.5).rgb;
        image/=6.;
        outgoingLight=mix(outgoingLight,image/(1.+image*1.65),response);
      }
      float nearAO=texture2D(contactTex,uvGround,1.0).r;
      float softAO=texture2D(contactTex,uvGround,4.0).r;
      outgoingLight*=max(.055,1.-.47*nearAO-.81*softAO)*(1.-.62*joint);
      #include <opaque_fragment>
    `);
  };
  function resize(w,h) {
    const scale=Math.min(1,(quality.capture?1920:quality.tier==='HIGH'?1200:720)/Math.max(w,h));
    floor.getRenderTarget().setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
  }
  return {
    mesh:floor, ready:Promise.all(ready), resize, contact,
    apply(p) {
      wet.value=p.rain?1:0;
      sun.value.fromArray(p.sun).normalize();
      if(p.rain)sun.value.set(0,0,0);
      surface.roughness=p.rain?.86:1;
      surface.envMapIntensity=quality.tier==='LOW'?.54:.27;
    }
  };
}
