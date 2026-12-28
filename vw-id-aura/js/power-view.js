import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Auxiliary engineering view of the concept. The body and tyres are instances
// of the production mesh. Module layout and dual motors are illustrative.
export function createPowerView(stage,vehicle,s,observe){
  const output=document.createElement('canvas');
  output.width=1280;output.height=640;
  const world=new THREE.Scene(),axis=new THREE.Group();
  const camera=new THREE.OrthographicCamera(-2.87,2.87,1.435,-1.435,.1,30);
  world.background=new THREE.Color('#07101c');
  world.environment=stage.scene.environment;
  world.add(axis);
  const key=new THREE.DirectionalLight('#e2f5ff',3.4);key.position.set(2,5,-4);
  const back=new THREE.DirectionalLight('#6fb9ff',4);back.position.set(-3,2,5);
  world.add(key,back,new THREE.HemisphereLight(0xc5e7fd,0x405264,1.6));

  const shellOpacity={value:1};
  function ghost(tint,strength){
    return new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{tint:{value:new THREE.Color(tint)},strength:{value:strength},fade:shellOpacity},
      vertexShader:`
        varying vec3 n,eye;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          n=normalMatrix*normal;eye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float strength,fade;
        varying vec3 n,eye;
        void main(){
          vec3 N=normalize(n);
          float rim=pow(1.-abs(dot(vec3(0.,0.,1.),N)),2.5);
          float strip=pow(max(0.,dot(N,normalize(vec3(.18,.9,.5)))),21.);
          gl_FragColor=vec4(tint*(.38+.85*rim+.62*strip),fade*strength*(.055+.7*rim+.22*strip));
          #include <colorspace_fragment>
        }`
    });
  }
  const shell=ghost('#b5dafa',1),glass=ghost('#72c3f3',.76),trim=ghost('#b6cae5',.45);
  const clear=new THREE.MeshBasicMaterial({color:'#ecfaff',transparent:true,opacity:.82,depthWrite:false,toneMapped:false});
  const stop=clear.clone();stop.color.set('#fc7064');
  const car=vehicle.cloneCar();
  car.group.rotation.y=0;
  car.group.traverse(o=>{
    if(o.userData.door)o.rotation.y=0;
    if(!o.isMesh)return;
    o.castShadow=false;
    const role=o.userData.materialRole;
    if(o.userData.wheel||o.userData.upright){
      if(!['Rubber','Milled edge','Piano','Roundel silver','Caliper'].includes(role)){o.visible=false;return;}
      o.material.envMapIntensity=.49;
      if(role==='Rubber')o.material.color.set('#28323e');
      o.material.roughness=.55;
      return;
    }
    const mat=role==='Glass'?glass:role==='Paint'?shell:role==='Headlight'?clear:role==='Taillight'?stop:
      ['Smoked chrome','Piano','Trim','Satin aluminium'].includes(role)?trim:null;
    if(!mat){o.visible=false;return;}
    o.material=mat;
    o.renderOrder=mat===clear||mat===stop?5:mat===shell?3:2;
  });
  axis.add(car.group);

  function metal(color,metalness=.62,roughness=.32){
    return new THREE.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:.62});
  }
  const rail=metal('#93adc2'),alloy=metal('#b2c1cb'),carbon=metal('#182631',.12),copper=metal('#ed9657',.4);
  const core=metal('#183b57',.74,.52),thermal=metal('#202e42',.44);
  core.envMapIntensity=.17;
  const energy=new THREE.MeshBasicMaterial({color:'#7ce1ff',toneMapped:false});
  const parts=new Map();
  function add(mat,g,x,y,z){
    if(!parts.has(mat))parts.set(mat,[]);
    parts.get(mat).push(g.translate(x,y,z));
  }
  function box(mat,x,y,z,w,h,d,r=0){
    add(mat,r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d).toNonIndexed(),x,y,z);
  }
  function drum(mat,x,y,z,r,length){
    const g=new THREE.CylinderGeometry(r,r,length,32).rotateX(Math.PI/2);
    add(mat,g.toNonIndexed(),x,y,z);
  }
  box(carbon,0,.201,0,2.26,.14,1.55,.042);
  box(rail,0,.265,0,2.20,.06,1.53,.026);
  box(thermal,0,.301,0,2.14,.056,1.45,.016);
  for(const side of [-1,1]){
    box(rail,0,.29,.744*side,2.22,.082,.042,.01);
    box(energy,0,.341,.745*side,2.11,.012,.019);
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.346,z=side*.358;
      box(core,x,.373,z,.322,.121,.646,.017);
      box(energy,x,.436,z,.295,.009,.594);
      for(let k=-3;k<=3;k++)box(core,x+k*.042,.443,z,.038,.01,.613);
      box(alloy,x,.45,side*.073,.212,.02,.033);
      box(copper,x,.45,side*.635,.117,.023,.041);
    }
    const x=side*vehicle.descriptor.wheelbase/2;
    const axleY=car.wheelRadius;
    drum(alloy,x,axleY,0,.045,vehicle.descriptor.track);
    drum(carbon,x,axleY,0,.239,.53);
    drum(core,x,axleY,0,.197,.572);
    for(let j=-8;j<=8;j++)drum(j===0?energy:rail,x,axleY,j*.029,.247,.014);
    for(const f of [-1,1]){
      drum(alloy,x,axleY,f*.275,.218,.034);
      drum(copper,x,axleY,f*.304,.148,.046);
      drum(carbon,x,axleY,f*.343,.136,.05);
      drum(rail,x,axleY,f*.386,.103,.1);
      drum(thermal,x,axleY,f*.677,.135,.132);
      drum(alloy,x,axleY,f*.717,.193,.039);
    }
    box(rail,x,.629,0,.308,.146,.537,.038);
    for(let i=-5;i<=5;i++)box(carbon,x,.707,i*.038,.251,.009,.017);
    for(const f of [-1,1]){
      const lead=new THREE.CatmullRomCurve3([[.865,.455,.084],[1.06,.466,.084],[1.225,.526,.11],[1.324,.623,.11],[1.42,.642,.11]].map(([u,y,z])=>new THREE.Vector3(u*side,y,z*f)));
      add(copper,new THREE.TubeGeometry(lead,14,.022,8,false).toNonIndexed(),0,0,0);
    }
  }
  // Batch the parallel cell stacks so detail does not multiply draw calls.
  for(const [mat,pieces] of parts){
    const mesh=new THREE.Mesh(mergeGeometries(pieces),mat);
    mesh.name='Powertrain · '+mat.color.getHexString();
    axis.add(mesh);
    for(const g of pieces)g.dispose();
  }

  // Directional light passes from pack to axles under load and reverses
  // during recovery. The charging state feeds the whole pack from its rear.
  const phase={value:0},inlet={value:0},tint={value:new THREE.Color()};
  const flow=new THREE.Mesh(new THREE.PlaneGeometry(2.93,.146),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
    uniforms:{phase,inlet,tint},vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 st;
      uniform float phase,inlet;
      uniform vec3 tint;
      void main(){
        float v=abs(st.y-.5)*2.;
        float x=mix(abs(st.x-.5),st.x,inlet);
        float pulse=smoothstep(.48,.88,fract(x*7.-phase-.12*v));
        float a=(1.-smoothstep(.16,.94,v))*(.36+.64*pulse);
        gl_FragColor=vec4(tint+vec3(pulse*.67),a);
        #include <colorspace_fragment>
      }`
  }));
  flow.rotation.x=-Math.PI/2;flow.position.y=.482;flow.renderOrder=1;axis.add(flow);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(6.5,3.24),new THREE.ShaderMaterial({
    vertexShader:'varying vec2 pos; void main(){pos=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 pos;
      void main(){
        float d=length(pos*vec2(1.,1.1));
        float a=1.-smoothstep(.16,.495,d);
        gl_FragColor=vec4(vec3(.085,.17,.257)*a,a*.68);
        #include <colorspace_fragment>
      }`,transparent:true,depthWrite:false
  }));
  contact.rotation.x=-Math.PI/2;contact.position.y=-.03;axis.add(contact);
  let last='',lift=0,prevTime=-1;
  return ()=>{
    const aim=s.powerDetail?1:0;
    const dt=prevTime<0?1:Math.min(.12,s.time-prevTime);prevTime=s.time;
    lift=s.reducedMotion||Math.abs(lift-aim)<.004?aim:THREE.MathUtils.lerp(lift,aim,1-Math.exp(-dt*10));
    const live=s.charging?s.chargePower>0:s.speed>.1;
    const regen=s.charging||s.power<0;
    const step=live&&!s.reducedMotion?Math.floor(s.time*12):0;
    const token=[step,regen,s.charging,live,lift.toFixed(2),s.powerAngle,s.mode].join('/');
    if(last===token)return output;
    last=token;
    const color=regen?'#71f4bc':s.mode==='gt'?'#ff965e':'#6fdcff';
    energy.color.set(color);core.emissive.set(color);core.emissiveIntensity=live?.26:.12;
    flow.visible=live;inlet.value=s.charging?1:0;tint.value.set(color);
    phase.value=step/12*(s.power<0?-1:1);
    for(const wheel of car.wheelPivots)wheel.rotation.z=-(s.distance-s.startDistance)/car.wheelRadius;
    shellOpacity.value=1-lift;clear.opacity=stop.opacity=.81*(1-lift);
    const rot=.49*(1-lift)+(s.powerAngle||0);
    const elev=.44+lift*.92;
    const y=Math.cos(elev)*8;
    camera.position.set(y*Math.sin(rot),.58+8*Math.sin(elev),-y*Math.cos(rot));
    camera.lookAt(0,.61-.24*lift,0);
    const zoom=Math.hypot(Math.cos(rot),Math.sin(rot)*(.58-.4*lift));
    const aspect=Math.abs(Math.sin(rot));
    const silhouette=(1.36*Math.cos(elev)+Math.sin(elev)*(2.08*Math.abs(Math.cos(rot))+4.94*aspect));
    camera.zoom=Math.min(.99,.56+.54*zoom,2.82/silhouette);camera.updateProjectionMatrix();
    observe(output,camera,world);
    return output;
  };
}
