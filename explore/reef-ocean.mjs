import * as T from 'three';
const vertex=`varying vec3 wp; void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const noise=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
`;
export function makeOcean(scene,clock){
  const depth={value:0};
  // Distant water and reef light form a horizon; all nearby silhouettes are scene geometry.
  const views=['lagoon','wreck','grotto'].map(name=>{const map=new T.TextureLoader().load('/explore/assets/reef/'+name+'.webp');map.wrapS=T.MirroredRepeatWrapping;return map;});
  const dome=new T.Mesh(new T.SphereGeometry(87,44,22),new T.ShaderMaterial({
    uniforms:{depth,haze:{value:new T.Color()},horizon:{value:views[0]},wreck:{value:views[1]},cave:{value:views[2]}},vertexShader:vertex,side:T.BackSide,depthWrite:false,
    fragmentShader:`varying vec3 wp;uniform float depth;uniform vec3 haze;uniform sampler2D horizon,wreck,cave;
      void main(){vec3 d=normalize(wp-cameraPosition);
      vec3 lower=mix(vec3(.028,.23,.28),vec3(.008,.052,.115),depth);
      vec3 upper=mix(vec3(.085,.58,.64),vec3(.022,.24,.39),depth);
      vec3 col=mix(lower,upper,smoothstep(-.27,.64,d.y));
      float sun=pow(max(0.,dot(d,normalize(vec3(-.43,.62,-.6)))),17.);
      float angle=atan(d.x,-d.z);
      vec2 uv=vec2(.38+angle/2.1,clamp(.64+asin(d.y)*.65,.60,.995));
      vec3 farSea=mix(texture2D(horizon,uv).rgb,texture2D(wreck,uv).rgb,smoothstep(0.,.43,depth));
      farSea=mix(farSea,texture2D(cave,uv).rgb,smoothstep(.43,.86,depth));
      col=mix(farSea*.82+vec3(.008,.045,.056),vec3(.012,.20,.30),.20+depth*.42);
      col=mix(haze,col+sun*vec3(.27,.34,.29),smoothstep(-.065,.30,d.y)); gl_FragColor=vec4(col,1.);}`
  }));dome.renderOrder=-3;scene.add(dome);
  const surface=new T.Mesh(new T.PlaneGeometry(175,150,1,1),new T.ShaderMaterial({
    uniforms:{time:clock,depth},vertexShader:vertex,side:T.DoubleSide,transparent:true,depthWrite:false,
    fragmentShader:`varying vec3 wp; uniform float time,depth;${noise}
    void main(){vec2 p=wp.xz;float t=time*.24;
      vec3 d=normalize(wp-cameraPosition);
      float n=noise(p*.38+vec2(t,-t*.4));
      vec2 w=p*.67+vec2(n*2.1,t);
      float ridge=abs(sin(w.x*2.6+sin(w.y+t))+cos(w.y*3.4+n*3.3));
      float threads=pow(max(0.,1.-ridge*.81),6.);
      float glare=pow(max(0.,dot(d,normalize(vec3(-.33,.70,-.52)))),13.);
      vec3 c=mix(vec3(.065,.48,.54),vec3(.32,.77,.73),n)+vec3(.59,.76,.67)*threads*(.25+glare)+glare*.40;
      gl_FragColor=vec4(c,(.6*smoothstep(.11,.80,d.y))*(1.-depth*.84));}`
  }));surface.rotation.x=Math.PI/2;surface.position.set(35,12,0);surface.renderOrder=-2;scene.add(surface);
  // Finite, soft-edged light volumes integrated along the view ray.
  const geom=new T.PlaneGeometry(2,2);
  const rays=new T.Mesh(geom,new T.ShaderMaterial({uniforms:{time:clock,depth,inverseProjection:{value:new T.Matrix4()},cameraBasis:{value:new T.Matrix4()}},
    transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform mat4 inverseProjection,cameraBasis;uniform float time,depth;${noise}
    void main(){
      vec4 p=inverseProjection*vec4(v,1.,1.);vec3 ray=normalize((cameraBasis*vec4(p.xyz/p.w,0.)).xyz);
      float illum=0.;
      for(int i=0;i<10;i++){float dist=1.+float(i)*2.3; vec3 s=cameraPosition+ray*dist;
        vec2 entry=s.xz+vec2(-.48,-.22)*(12.-s.y);
        float n=noise(entry*.40+vec2(time*.04,0.))*.67+noise(entry*.96+time*.023)*.33;
        illum+=smoothstep(.565,.81,n)*exp(-dist*.069)*smoothstep(-2.,8.,s.y);
      }
      float k=illum*.103*(1.-depth*.55);
      gl_FragColor=vec4(.50,.90,.82,k);}`
  }));rays.frustumCulled=false;rays.renderOrder=6;scene.add(rays);
  const points=new Float32Array(800*3);
  for(let i=0;i<points.length;i++)points[i]=Math.sin(i*.87234+Math.cos(i)*29.73)*435.18%1;
  const dust=new T.BufferGeometry();dust.setAttribute('position',new T.BufferAttribute(points,3));
  const plankton=new T.Points(dust,new T.ShaderMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,
    vertexShader:`uniform float time;varying float a;void main(){vec3 p=position*vec3(18.,7.,19.);
    p.y=mod(p.y+time*.12,12.)-3.;p.x+=sin(time*.22+p.z)*.32;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(10./max(1.,-mv.z),.9,3.1);a=.28*smoothstep(23.,1.,-mv.z);}`,
    fragmentShader:'varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.76,.97,.93,(1.-smoothstep(.1,.49,r))*a);}'
  }));plankton.frustumCulled=false;scene.add(plankton);
  const update=(camera,zone)=>{
    depth.value=zone*.43;dome.material.uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB();dome.position.copy(camera.position);plankton.position.x=camera.position.x;
    rays.material.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
    rays.material.uniforms.cameraBasis.value.copy(camera.matrixWorld);
  };
  update.dispose=()=>views.forEach(t=>t.dispose());return update;
}

// A low-resolution HDR sky supplies soft overhead reflections to wet surfaces.
export function reefReflections(renderer){
  const w=128,h=64,values=new Uint16Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const yaw=(x+.5)/w*Math.PI*2,alt=((y+.5)/h-.5)*Math.PI,up=Math.max(0,Math.sin(alt));
    const stripe=.18*Math.cos(yaw*7+Math.sin(alt*19))+.09*Math.sin(yaw*15-alt*25);
    const sun=5.8*Math.exp(-((alt-.84)**2)*27)*(Math.max(0,Math.cos(yaw-2.28))**38);
    const glow=up*(.48+up*.7+stripe);
    const i=(y*w+x)*4;
    for(const [k,value] of [.027+glow*.34+sun,.068+glow*.86+sun*.96,.089+glow*.95+sun*.75,1].entries())values[i+k]=T.DataUtils.toHalfFloat(value);
  }
  const sky=new T.DataTexture(values,w,h,T.RGBAFormat,T.HalfFloatType);sky.mapping=T.EquirectangularReflectionMapping;sky.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer),reflection=pmrem.fromEquirectangular(sky);
  pmrem.dispose();sky.dispose();return reflection;
}
