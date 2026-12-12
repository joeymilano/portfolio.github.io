import * as THREE from 'three';

// Preserve the native MSAA scene pixel for pixel. Only radiance scattered
// by the lens has a low spatial bandwidth, so it can be filtered separately.
export function createLens(renderer,quality){
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const pass=new THREE.Scene(),origin=new THREE.Vector2(),size=new THREE.Vector2();
  let base;
  const targets=[1,2,3,4,5].map(()=>new THREE.WebGLRenderTarget(1,1,{depthBuffer:false}));
  const uniform=()=>({value:null});
  const uniforms={film:uniform(),source:uniform(),stepUV:{value:new THREE.Vector2()},
    scatter:{value:targets.map(t=>t.texture)},extraction:{value:false}};
  function shader(fragmentShader){
    return new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 st;\n'+fragmentShader});
  }
  const diffusion=shader(`
    uniform sampler2D source;
    uniform bool extraction;
    uniform vec2 stepUV;
    vec3 tap(vec2 offset){
      vec3 c=texture2D(source,st+stepUV*offset).rgb;
      float high=max(c.r,max(c.g,c.b));
      return extraction?smoothstep(.685,1.,high)*c*c:c;
    }
    void main(){
      vec2 x=vec2(1.,1.),y=vec2(-1.,1.);
      vec3 light=tap(x)+tap(-x)+tap(y)+tap(-y);
      gl_FragColor=vec4(light*.25,1.);
    }`);
  const finish=shader(`
    uniform sampler2D film,scatter[5];
    void main(){
      vec3 c=texture2D(film,st).rgb;
      vec3 veil=texture2D(scatter[1],st).rgb*.105
               +texture2D(scatter[2],st).rgb*.162
               +texture2D(scatter[3],st).rgb*.20
               +texture2D(scatter[4],st).rgb*.235;
      vec2 uv=st-.5;
      c+=veil*(1.-c)*vec3(1.01,.98,1.03);
      c*=1.025-.24*dot(uv,uv);
      gl_FragColor=vec4(c,1.);
    }`);
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(2,2),diffusion);
  screen.frustumCulled=false;
  pass.add(screen);
  function apply(){
    if(quality.tier!=='HIGH'){
      if(base){base.dispose();base=null;targets.forEach(t=>t.dispose());}
      return;
    }
    renderer.getDrawingBufferSize(size);
    if(base?.image.width!==size.x||base?.image.height!==size.y){
      base?.dispose();
      base=new THREE.FramebufferTexture(size.x,size.y);
      uniforms.film.value=base;
      targets.forEach((t,i)=>t.setSize(Math.max(1,size.x>>(i+1)),Math.max(1,size.y>>(i+1))));
    }
    renderer.copyFramebufferToTexture(origin,base);
    screen.material=diffusion;
    for(const [i,rt] of targets.entries()){
      const tex=i?targets[i-1].texture:base;
      uniforms.source.value=tex;uniforms.extraction.value=i===0;
      const radius=i?1.18:.5;
      uniforms.stepUV.value.set(radius/tex.image.width,radius/tex.image.height);
      renderer.setRenderTarget(rt);renderer.render(pass,camera);
    }
    renderer.setRenderTarget(null);screen.material=finish;renderer.render(pass,camera);
  }
  return apply;
}
