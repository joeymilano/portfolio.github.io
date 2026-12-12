import * as THREE from 'three';

// All dimensions in metres. 24 bays span a 30 m glazed rotunda. Bearing
// convention here is clockwise from +Z around the building's vertical axis.
const tau = Math.PI * 2;
const PITCH = tau / 24;
const R = 15;
const H = 10.8;
const BAY = 2 * R * Math.tan(PITCH / 2);

const metal = (color, roughness=.38, metalness=.68) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const luminous = (color) => new THREE.MeshBasicMaterial({ color });

export function createSky() {
  // Ground and air are evaluated along the actual view direction. The same
  // dome is included in both radiance probes. No photography or camera card.
  const uniforms = {
    zenith: {value:new THREE.Color()}, horizon:{value:new THREE.Color()},
    haze:{value:new THREE.Color()}, heading:{value:new THREE.Vector2(1,0)},
    air:{value:new THREE.Color()}, outdoors:{value:false}, sun:{value:new THREE.Vector3()},time:{value:0}
  };
  const axis=new THREE.Vector3(0,1,0);
  const sunDirection=new THREE.Vector3();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(335,48,24), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, uniforms,
    vertexShader:`
      varying vec3 vDirection;
      void main(){
        vDirection=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vDirection;
      uniform vec3 zenith,horizon,haze,sun,air;
      uniform vec2 heading;
      uniform bool outdoors;
      uniform float time;
      float rand(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), u=fract(p); u=u*u*(3.-2.*u);
        return mix(mix(rand(i),rand(i+vec2(1,0)),u.x),
                   mix(rand(i+vec2(0,1)),rand(i+1.),u.x),u.y);
      }
      void main(){
        vec3 v=normalize(vDirection);
        float height=max(v.y,0.);
        vec2 world=mat2(heading, -heading.y, heading.x)*v.xz;
        vec2 wind=world/(height+.09)*1.8+vec2(.013*time,0.);
        float clouds=noise(wind)*.55+noise(wind*2.3)*.3+noise(wind*5.4)*.15;
        float d=max(0.,dot(sun,v));
        vec3 sky=mix(horizon,zenith,1.-exp(-height*4.));
        sky+=haze*(.52*pow(d,12.)+.7*pow(d,320.)+9.*smoothstep(.99993,.999975,d));
        sky=mix(sky,horizon*.7,.38*smoothstep(.35,.85,clouds)*smoothstep(0.,.25,height));
        sky=mix(sky,horizon*.12,smoothstep(.0,.06,-v.y));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // The road fog is applied after tone mapping in three.js. Match its
        // colour at the horizon while keeping the HDR radiance probe linear.
        #ifdef TONE_MAPPING
          if(outdoors)gl_FragColor.rgb=mix(air,gl_FragColor.rgb,smoothstep(.0,.054,abs(v.y)));
        #endif
      }`
  }));
  sky.name='Atmosphere';
  // Opaque geometry writes depth first, so the cloud shader only covers
  // exposed sky. Glazing still blends over it in the transparent pass.
  sky.renderOrder=100;
  return {
    mesh:sky,
    apply(p,outdoors) {
      uniforms.outdoors.value=outdoors;
      uniforms.air.value.set(p.fog).convertLinearToSRGB();
      uniforms.heading.value.set(1,0);
      uniforms.zenith.value.set(p.zenith).multiplyScalar(p.skyPower);
      uniforms.horizon.value.set(p.horizon).multiplyScalar(p.skyPower);
      uniforms.haze.value.set(p.haze).multiplyScalar(p.skyPower);
      sunDirection.fromArray(p.sun).normalize();
      uniforms.sun.value.copy(sunDirection);
    },
    setHeading(angle) {
      uniforms.heading.value.set(Math.cos(angle),Math.sin(angle));
      uniforms.sun.value.copy(sunDirection).applyAxisAngle(axis,angle);
    },
    update(t){uniforms.time.value=t;}
  };
}

export function createPavilion() {
  const shell = new THREE.Group();
  shell.name = 'Wolfsburg · gallery';
  const graphite = metal('#303943',.4);
  const titanium = metal('#727985',.28,.82);
  const gasket = metal('#161d24',.62,.12);
  const slate = metal('#323d4a',.55,.17);
  const black = metal('#0b1016',.46,.17);
  const soffit = metal('#3d4854',.44,.48);
  const masonry = metal('#3d4a5a',.86,0);
  const diffuser = luminous('#ffffff'), warm = luminous('#ffc480'), accent = luminous('#b6e6ff');
  const interior = luminous('#64788e');
  const mullion = metal('#454a53',.47,.67);
  const glass = new THREE.MeshStandardMaterial({
    color:'#7493a4',metalness:.31,roughness:.16,
    transparent:true,opacity:.17,side:THREE.DoubleSide,depthWrite:false
  });
  glass.forceSinglePass=true;
  const rain={value:0},clock={value:0},wash={value:new THREE.Color()};
  // A grazing wash on the satin metal, measured from the two
  // physical coves. Angular falloff keeps the panel joints quiet behind the car.
  for(const m of [mullion,graphite,slate])m.onBeforeCompile=shader=>{
    shader.uniforms.wash=wash;
    shader.vertexShader='varying vec3 panelPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef USE_INSTANCING
        panelPosition=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      #else
        panelPosition=(modelMatrix*vec4(position,1.)).xyz;
      #endif
    `);
    shader.fragmentShader='varying vec3 panelPosition;uniform vec3 wash;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float radius=length(panelPosition.xz);
      float side=1.-smoothstep(.06,1.1,abs(radius-14.46));
      float h=panelPosition.y;
      float bounce=exp(-abs(h-.52)*2.45)*.51+exp(-abs(h-4.82)*1.07)*.92;
      float theta=atan(panelPosition.x,panelPosition.z);
      float pool=pow(max(0.,cos(4.*theta-2.87)),4.);
      float cove=exp(-abs(h-1.3)*.61);
      outgoingLight+=wash*side*(bounce*(.4+dot(diffuseColor.rgb,vec3(2.2)))+cove*(.27+pool*1.32));
      #include <opaque_fragment>
    `);
  };
  glass.onBeforeCompile=shader=>{
    shader.uniforms.rain=rain;shader.uniforms.elapsed=clock;
    shader.vertexShader='varying vec2 pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pane=position.xy*vec2(3.95,10.);
    `);
    shader.fragmentShader='varying vec2 pane;uniform float rain,elapsed;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(rain>.1){
        vec2 coord=pane*vec2(24.,13.);
        float id=fract(sin(dot(floor(coord),vec2(13.68,41.4)))*24781.);
        vec2 drop=fract(coord)-vec2(.25+.5*id,.68-.35*fract(elapsed*.064+id*7.));
        float bead=1.-smoothstep(.03,.115,length(drop));
        outgoingLight+=vec3(.12,.21,.32)*bead*step(.75,id);
        diffuseColor.a+=bead*.25;
      }
      #include <opaque_fragment>
    `);
  };
  // Repeated components are batched per finish. Their depth, reveals and
  // fasteners remain independent geometry at oblique and grazing angles.
  const parts = new Map();
  const transform = new THREE.Object3D();
  function box(material,x,y,z,w,h,d,angle=0){
    transform.position.set(x,y,z);
    transform.rotation.set(0,angle,0);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    if(!parts.has(material))parts.set(material,[]);
    parts.get(material).push(transform.matrix.clone());
  }
  function radial(m,a,x,y,r,w,h,d,turn=0) {
    box(m,Math.sin(a)*r+Math.cos(a)*x,y,Math.cos(a)*r-Math.sin(a)*x,w,h,d,a+turn);
  }
  function ring(m,r,y,h,t) {
    const section=[
      [r-t,y-h],[r,y-h],[r,y],[r-t,y],[r-t,y-h]
    ].map(v=>new THREE.Vector2(...v));
    const curve=new THREE.Mesh(new THREE.LatheGeometry(section,192),m);
    shell.add(curve);
  }

  for(let i=0;i<24;i++) {
    const a=i*PITCH;
    const pier=a-PITCH/2;
    const radius=R/Math.cos(PITCH/2);
    // Floor-to-roof end plate, twin steel webs and vertical service chase.
    radial(graphite,pier,0,H/2,radius,.17,H,.61);
    for(const sign of [-1,1]) {
      radial(titanium,pier,sign*.095,H/2,radius-.16,.025,H,.42);
      radial(gasket,pier,sign*.143,H/2,radius+.02,.06,H,.16);
    }
    radial(titanium,pier,0,.098,radius,.31,.196,.78);
    radial(black,pier,0,.017,radius,.41,.034,.89);
    radial(graphite,pier,0,H-.25,10.24,.18,.46,9.8);
    radial(titanium,pier,0,H-.497,10.24,.32,.034,9.8);
    radial(graphite,a,0,4.92,R,BAY,.19,.24);
    radial(titanium,a,0,4.81,R-.09,BAY,.026,.19);
    if(i===6) {
      // Retractable glazed doors and the covered causeway form a full-width
      // delivery entrance on the east side, aligned with the vehicle.
      for(const s of [-1,1]) {
        radial(titanium,a,s*.032,2.37,R-.08,.054,4.74,.042);
        radial(black,a,s*.163,1.27,R-.168,.042,.84,.056);
        radial(titanium,a,s*.163,1.27,R-.201,.021,.86,.032);
        radial(titanium,a,s*.163,.884,R-.132,.033,.035,.12);
        radial(titanium,a,s*.163,1.674,R-.132,.033,.035,.12);
      }
      radial(titanium,a,0,.04,R,BAY-.12,.08,.169);
      radial(black,a,0,.009,R-.34,BAY-.12,.018,.046);
      radial(masonry,a,0,-.22,43.3,6.2,.41,56.5);
      for(const side of [-1,1]) {
        radial(black,a,side*2.98,.053,43.42,.25,.12,56.42);
        radial(titanium,a,side*3,.88,43.4,.04,.035,56.27);
        radial(warm,a,side*2.858,.107,43.4,.072,.052,56.28);
        for(let k=0;k<18;k++){
          radial(graphite,a,side*3,.45,16.1+k*3.18,.044,.87,.049);
        }
        for(let k=0;k<3;k++) {
          const radius=17.9+k*6.25;
          radial(graphite,a,side*2.81,2.31,radius,.19,4.62,.29);
          radial(titanium,a,side*2.701,2.32,radius,.024,4.6,.28);
          radial(graphite,a,side*1.42,4.42,radius,2.84,.35,.31);
          radial(accent,a,side*1.38,4.218,radius-.116,2.64,.077,.091);
        }
      }
      radial(graphite,a,0,4.69,23.4,6.05,.2,16.81);
    }else{
      radial(graphite,a,0,.22,R,BAY,.44,.31);
      radial(titanium,a,0,.454,R-.04,BAY,.036,.34);
      radial(black,a,0,.06,R-.173,BAY,.12,.05);
    }
    radial(glass,a,0,5.25,R,BAY-.05,10.5,.028);
    if(i!==6)for (let n=-1;n<=1;n++) {
      radial(graphite,a,n*BAY/4,5.42,R-.058,.037,10,.078);
      radial(titanium,a,n*BAY/4,5.42,R-.106,.011,10,.02);
    }
    const clad=(i>=14&&i<=21)||i===3||i===4||i===8||i===10||i===11||i===12||i===23;
    if(clad) {
      // Wide brushed panels with narrow, recessed shadow gaps.
      radial(black,a,0,5.3,R-.29,BAY,.997*H,.12);
      for(let j=-1;j<=1;j++) {
        const w=(BAY-.15)/3;
        radial(slate,a,j*w,5.31,R-.505,w-.011,H-.33,.08);
      }
      for(const edge of [-1,1]) {
        radial(black,a,edge*(BAY/2-.093),5.2,R-.556,.062,10.4,.22);
        radial(mullion,a,edge*(BAY/2-.12),5.2,R-.67,.036,10.4,.061);
      }
      radial(black,a,0,.24,R-.58,BAY-.12,.46,.25);
      radial(accent,a,0,.49,R-.617,BAY-.20,.012,.06);
      radial(graphite,a,0,.526,R-.615,BAY-.15,.048,.17);
      radial(titanium,a,0,.089,R-.723,BAY-.17,.016,.047);
    } else if(i!==6) {
      radial(warm,a,0,.13,R-.218,BAY-.33,.019,.037);
    }
    // Suspended annular daylight baffle. The inboard luminous face and
    // satin lower rail are seen in the windscreen and shoulder line.
    radial(graphite,pier,0,10.37,5.25,.11,.82,.14);
    radial(graphite,pier,0,11.03,2.62,.095,.20,5.22);
    radial(accent,pier,0,10.263,7.84,.035,.026,4.27);
    radial(graphite,pier,0,10.283,7.84,.121,.019,4.4);
  }
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(5.32,5.32,.08,128),glass);
  roof.position.y=11.19;
  shell.add(roof);
  ring(graphite,5.52,10.42,.64,.39);
  ring(diffuser,5.139,10.32,.447,.032);
  ring(titanium,5.56,9.81,.085,.49);
  ring(accent,5.47,9.73,.023,.34);
  ring(soffit,15.4,11.14,.28,10.16);
  // Services run in a recessed gallery fascia with lateral diffusers.
  for(const i of [3,4,5,6,7,13,14,15,16,17,20,21]){
    const a=i*PITCH;
    radial(black,a,0,5.87,14.134,3.71,.65,.32);
    radial(diffuser,a,0,5.93,13.956,3.626,.135,.062);
    radial(titanium,a,0,5.67,13.987,3.66,.045,.132);
  }
  ring(graphite,14.46,5.54,.53,.42);
  ring(titanium,14.31,5.024,.061,.29);
  ring(accent,14.2,4.963,.06,.15);
  ring(graphite,14.25,4.88,.086,.26);
  ring(black,14.18,4.795,.021,.19);
  // Overhead soft boxes with chassis, diffuser and suspension rods.
  for(const side of [-1,1]){
    box(graphite,0,10.16,side*2.15,8.58,.21,1.68);
    box(diffuser,0,10.045,side*2.15,8.48,.035,1.57);
    for(const x of [-3.45,3.45])box(titanium,x,10.68,side*2.15,.046,.98,.046);
  }
  // The water garden extends to a planted embankment. The horizon is
  // industrial rather than a photographic environment or a repeated skyline.
  box(masonry,0,-.72,0,470,.28,470);
  const water=metal('#304560',.41,.26);
  water.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=clock;
    shader.vertexShader='varying vec2 basin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      basin=position.xz*152.;
    `);
    shader.fragmentShader='varying vec2 basin;uniform float elapsed;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float pulse=sin(dot(basin,vec2(.8,3.6))+elapsed*1.65)
                    +.6*sin(dot(basin,vec2(.42,7.9))+elapsed*2.35);
        normal=normalize(normal+vec3(.015*pulse,.007*pulse,.0));
      `);
  };
  box(water,0,-.39,0,152,.09,152);
  ring(graphite,16.38,0,.55,2.65);
  ring(slate,74,.1,.66,3.1);
  ring(titanium,71.04,.19,.09,.39);
  for (let i=0;i<60;i++){
    const a=tau*i/60;
    radial(graphite,a,0,.58,71.2,.19,.82,.19);
    radial(warm,a,0,.88,71.1,.14,.082,.14);
    radial(black,a,0,.97,71.16,.23,.087,.34);
    radial(titanium,a,0,.41,71.16,.23,.047,.34);
    radial(warm,a,0,.21,71.16,6.8,.041,.079);
  }
  let seed=7919;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  // Three overlapping levels of planted shoreline. Vertices are fixed in
  // world space, including the uneven crowns of the distant trees.
  for(let row=0;row<3;row++){
    const strips=1800,positions=[],indices=[];
    const foliage=metal(['#15292d','#204142','#2f4749'][row],1,0);
    for(let i=0;i<strips;i++){
      const a=tau*i/strips;
      const r=79+row*21+4*Math.sin(6*a+row*3);
      const crown=.83+row*1.64+Math.pow(.5+.5*Math.cos(a*7+row*3),2)*(1.3+row*.89)
        +.39*Math.sin(a*31)+.34*rand()+.21*Math.sin(a*51+row);
      for(let k=0;k<=4;k++){
        const radius=r+k*1.8+rand(),h=k===0||k===4?-.55:k===1?crown*.58:k===2?crown:crown*.62;
        positions.push(Math.sin(a)*radius,h,Math.cos(a)*radius);
      }
      for(let k=0;k<4;k++){
        const n=i*5+k,m=(i+1)%strips*5+k;
        indices.push(n,n+1,m,m,n+1,m+1);
      }
    }
    const land=new THREE.BufferGeometry();
    land.setIndex(indices);land.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));land.computeVertexNormals();
    shell.add(new THREE.Mesh(land,foliage));
  }
  for(let i=0;i<9;i++) {
    const a=tau*i/9,r=157+rand()*43,h=6+rand()*7,w=18+rand()*34;
    radial(masonry,a,0,h*.5-.5,r,w,h,12);
    radial(slate,a,0,h-.38,r-.16,w+.5,.42,12.6);
    radial(graphite,a,0,h-3.12,r-6.01,w-.5,2.26,.25);
    for(let n=0;n<19;n++){
      if(rand()>.48)radial(rand()>.62?warm:interior,a,(n-9)*w/20,h-3.1,r-6.18,w/20-.23,.79,.09);
    }
    radial(black,a,rand()*8,h+.5,r,3+rand()*6,1.7,7);
  }
  const brick=metal('#8b5e50',.79,0);
  for(let j=0;j<4;j++){
    const stack=new THREE.Mesh(new THREE.CylinderGeometry(2.1,3.8,74,20),brick);
    stack.position.set(-175+j*18,36.5,91);
    shell.add(stack);
    box(warm,stack.position.x,73.65,91,.67,.37,.67);
  }
  const cube=new THREE.BoxGeometry();
  for(const [m,matrices] of parts){
    const batch=new THREE.InstancedMesh(cube,m,matrices.length);
    matrices.forEach((v,i)=>batch.setMatrixAt(i,v));
    batch.receiveShadow=false;
    shell.add(batch);
  }
  return {
    mesh:shell,
    update(t){clock.value=t;},
    apply(p) {
      rain.value=p.rain?1:0;
      wash.value.set(p.trim).multiplyScalar(p.rain?.049:.093);
      diffuser.color.set(p.softbox).multiplyScalar(p.softPower);
      accent.color.set(p.trim).multiplyScalar(1.7);
      warm.color.set('#ffbd81').multiplyScalar(p.lamps);
      interior.color.set('#adb8cd').multiplyScalar(p.lamps*.59);
      glass.opacity=p.rain?.59:.31;
      water.roughness=p.rain?.09:.26;
    }
  };
}
