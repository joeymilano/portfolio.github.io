import * as T from 'three';

// Face coordinates in millimetres along the original head's -15 degree yaw.
// Both compact meshes have a deep, narrow fold from the inner canthus down
// onto the cheek. Bring the collapsed strip back to the lid surface once,
// before animation, preserving x, y, the atlas and all neck transforms.
const across=new T.Vector3(.965926,0,.258819),out=new T.Vector3(-.258819,0,.965926);
const origin=new T.Vector3(1.1677,1.375,.241);
const smooth=T.MathUtils.smoothstep;
// The two original rings below the jaw have identical radii. Taper the
// extension towards the chin, leaving the lip and chin silhouette alone.
function fitNeck(p,x,z){
 const weight=(1-smooth(p.y,-143,-101))*(1-smooth(z,39,62));
 const taper=smooth(p.y,-236,-153);
 const narrow=.042+.144*taper+.114*smooth(Math.abs(x),61,79);
 p.addScaledVector(across,-x*narrow*weight);
 p.addScaledVector(out,-(z+19)*.096*taper*weight);
}

// Join both temple ends and the saddle bridge to the rims in place.
// The original open ends must sit inside the acetate even at profile.
function joinFrames(mesh,rest){
 let part=mesh;
 while(part&&!part.name.startsWith('glasses_'))part=part.parent;
 const bridge=part?.name==='glasses_bridge';
 if(!bridge&&!part?.name.startsWith('glasses_temple_'))return;
 const pos=mesh.geometry.attributes.position;
 const local=rest.clone().invert(),p=new T.Vector3();
 for(let i=0;i<pos.count;i++){
  p.fromBufferAttribute(pos,i).applyMatrix4(rest).sub(origin).multiplyScalar(1000);
  const x=p.dot(across);
  if(bridge){
   p.addScaledVector(across,-.206*x).addScaledVector(out,1.25*smooth(Math.abs(x),6,12));
  }else{
   p.addScaledVector(out,6.55*smooth(p.dot(out),76,98));
  }
  p.multiplyScalar(.001).add(origin).applyMatrix4(local);
  pos.setXYZ(i,Math.round(p.x),Math.round(p.y),Math.round(p.z));
 }
 pos.needsUpdate=true;
 mesh.geometry.computeBoundingSphere();
}

// A folded knit collar seated on the shoulders, independent of head turns.
// Its front edge dips towards the shirt and the inner wall closes the gap
// between the two source scans.
function fitCollar(avatar,mobile){
 const rings=[[65,-75],[67,-43],[61,-17],[60,-5],[59,-1],[56,0],[53,-2],[51,-7],[41,-28]];
 const g=new T.LatheGeometry(rings.map(([r,h])=>new T.Vector2(r,h)),mobile?32:56);
 const {position,uv}=g.attributes;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i);
  const front=z/Math.hypot(x,z);
  const dip=15*front+7*front*front;
  position.setXYZ(i,x*.001,(position.getY(i)-dip)*.001,z*.00115);
  uv.setY(i,position.getY(i));
 }
 // Extend the inside back panel across the open cuts in the scan,
 // behind the lapels. Share the collar draw and leave the front open.
 const pos=Array.from(position.array),tex=Array.from(uv.array),idx=Array.from(g.index.array);
 const edge=[[-88,-14],[-76,-6],[-56,-3],[-42,-2],[0,-2],[40,17],[55,24],[64,22],[76,9]];
 for(const [i,[x,y]] of edge.entries()){
  const z=-.030-.0000015*x*x;
  const a=pos.length/3;
  pos.push(x*.001,-.064,z,x*.001,y*.001,z);
  tex.push(.5,-.1,.5,-.1);
  if(i)idx.push(a-2,a,a-1,a-1,a,a+1);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
 g.deleteAttribute('normal');
 g.setIndex(idx);
 g.computeVertexNormals();
 g.rotateY(-Math.PI/12);
 const knit=new T.MeshStandardMaterial({color:0x232831,roughness:.88,envMapIntensity:.32});
 knit.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 threadUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nthreadUV=uv;');
  s.fragmentShader='varying vec2 threadUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float rib=threadUV.x*92.;
    float detail=1.-smoothstep(.18,.5,fwidth(rib));
    float lower=1.-smoothstep(-.070,-.027,threadUV.y);
    outgoingLight*=.68+.15*detail*sin(6.283185*fract(rib));
    outgoingLight+=vec3(.004,.006,.009)*lower;
    if(threadUV.y<-.098)outgoingLight+=vec3(.010,.012,.016);
    #include <opaque_fragment>`);
 };
 const mesh=new T.Mesh(g,knit);
 mesh.position.set(-.0714,.6244,.0456);
 mesh.name='avatar_collar';
 mesh.userData.item='about';
 mesh.receiveShadow=true;
 avatar.add(mesh);
}

function refineHead(mesh,rest){
 const g=mesh.geometry,{position,normal}=g.attributes;
 const point=new T.Vector3(),n=new T.Vector3();
 const local=rest.clone().invert();
 const toLocalNormal=new T.Matrix3().setFromMatrix4(rest).transpose();
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i).applyMatrix4(rest).sub(origin).multiplyScalar(1000);
  const y=point.y;
  if(y< -101){
   fitNeck(point,point.dot(across),point.dot(out));
   point.multiplyScalar(.001).add(origin).applyMatrix4(local);
   position.setXYZ(i,Math.round(point.x),Math.round(point.y),Math.round(point.z));
   continue;
  }
  if(y< -14||y>12)continue;
  const z=point.dot(out),x=point.dot(across);
  if(z<71||x<15||x>47)continue;
  const u=x-26-y*.42;
  const weight=(1-smooth(Math.abs(u),3.4,8.5))*(1-smooth(Math.abs(y+3),6,11))*smooth(z,71,80);
  if(!weight)continue;
  const slope=.085+.26*smooth(y,-3,5);
  const depth=90.5+.085*y+.26*Math.max(y,0)+.45*Math.exp(-u*u/36);
  point.addScaledVector(out,weight*(depth-z)).multiplyScalar(.001).add(origin).applyMatrix4(local);
  position.setXYZ(i,Math.round(point.x),Math.round(point.y),Math.round(point.z));
  n.copy(out).addScaledVector(across,.025*u).setY(-slope).applyMatrix3(toLocalNormal).normalize();
  point.fromBufferAttribute(normal,i).lerp(n,weight).normalize();
  normal.setXYZ(i,point.x,point.y,point.z);
 }
 position.needsUpdate=normal.needsUpdate=true;
}

// Restore fine detail lost in the compressed iris atlas. Both eyes use the
// same focus point. Keep the limbus and catchlight filtered at room scale.
const eyes=`
 vec2 face=(restPoint.xz-vec2(1.1677,.241))*1000.;
 float fx=dot(face,vec2(.965926,.258819));
 float fy=(restPoint.y-1.375)*1000.;
 float side=sign(fx);
 float x=(fx-(side>0.?37.4:-30.0))*side;
 float y=fy-(side>0.?.38:-.12);
 float aa=clamp(fwidth(y)*.52,.19,1.85);
 float eyeMask=0.;
 float cornerRepair=0.;
 float softLid=0.;
 float irisHighlight=0.;
 if(abs(x)<23.&&abs(y)<15.&&dot(face,vec2(-.258819,.965926))>69.){
   float sideFade=1.-smoothstep(15.,22.,abs(x));
   float t=clamp(x/16.,-1.,1.);
   float arc=max(0.,1.-t*t);
   float baseline=-2.6+.38*t;
   float upper=baseline+arc*(7.04-.74*t);
   float lower=baseline-arc*(1.8+.48*t);
   // The upper lid sweeps down over a stationary iris.
   float shut=baseline-arc*(.95+.24*t);
   upper=mix(upper,shut,blink);
   lower=mix(lower,shut,blink);
   float cut=side>0.?length(vec2((x+11.5-y*.42)/5.8,(y+3.2)/11.)):2.;
   cornerRepair=1.-smoothstep(.73,1.19,cut);
   float mask=sideFade*(1.-smoothstep(5.2,9.2,abs(y)));
   softLid=mask*mix(.16,.98,blink);
   vec3 lid=mix(vec3(.425,.224,.174),vec3(.64,.396,.296),smoothstep(-16.,.5,x));
   lid*=.88+.12*smoothstep(-8.,3.,y)+.12*(1.-smoothstep(-10.,-3.,y));
   diffuseColor.rgb=mix(diffuseColor.rgb,lid,max(cornerRepair,(.92+.08*blink)*mask));
   float crease=1.-smoothstep(.25,1.5+aa,abs(y-upper-2.46));
   diffuseColor.rgb*=1.-.20*crease*arc*(1.-.7*blink);
   float opening=min(min(upper-y,y-lower),16.-abs(x));
   float inside=smoothstep(-aa,aa,opening)*smoothstep(0.,.12,1.-blink);
   float lash=1.-smoothstep(.32,1.05+aa,abs(y-upper-.16));
   float rim=1.-smoothstep(.08,.71+aa,abs(y-lower+.68));
   vec2 d=vec2(x*side+.32*side+2.82*working,y-.32+.83*working);
   float r=length(d);
   float pupil=1.-smoothstep(2.42-aa,2.75+aa,r);
   float iris=1.-smoothstep(5.29-aa,5.78+aa,r);
   vec3 brown=mix(vec3(.016,.009,.008),vec3(.089,.042,.021),smoothstep(-1.,4.,-d.y));
   float fibre=sin(39.*d.x/max(.25,r)+7.*d.y)*sin(21.*d.y+3.*d.x);
   brown*=1.+.14*fibre*min(1.,.27/aa)-.50*smoothstep(3.91,5.48,r);
   brown=mix(brown,vec3(.006,.004,.005),pupil);
   vec3 white=mix(vec3(.53,.438,.38),vec3(.314,.163,.125),smoothstep(4.1,15.,abs(x)));
   white=mix(white,vec3(.345,.129,.096),1.-smoothstep(-15.,-11.,x));
   vec3 eye=mix(white,brown,iris)*(.52+.48*smoothstep(-.3,3.6,upper-y));
   diffuseColor.rgb=mix(diffuseColor.rgb,eye,inside);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.022,.017),lash*sideFade*(.54+.44*arc));
   diffuseColor.rgb+=vec3(.079,.047,.031)*rim*arc;
   eyeMask=inside;
   float glint=length(d-vec2(-1.88,1.16));
   irisHighlight=inside*(1.-smoothstep(.24,.63+aa,glint))*min(1.,.58/aa);
 }
`;

// Portrait materials for both packed avatar sizes. The body atlas contains the
// two hands, shirt and jacket, and the head atlas contains hair and skin.
// Separate their responses inside the existing PBR passes, keeping the original
// albedo detail, optical frames, UVs, motion pivots and typing morphs.
const common=`
  varying vec3 restPoint;
  uniform float portraitDay;
  uniform float working,blink;
  float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;

const headColour=`
  vec3 skin=diffuseColor.rgb;
  float hair=smoothstep(1.364,1.408,restPoint.y)*(1.-smoothstep(.046,.17,luma(skin)));
  // The short hair at the back is a single continuous scalp mesh. Let
  // texture and fibre direction break up its otherwise uniform highlight.
  float back=1.-smoothstep(.225,.301,restPoint.z);
  back*=smoothstep(1.34,1.414,restPoint.y);
  back=max(back,1.-smoothstep(.161,.185,restPoint.z));
  hair=max(hair,back);
  vec2 neckAxes=mat2(.966,-.259,.259,.966)*(restPoint.xz-vec2(1.1726,.2226));
  float neck=(1.-smoothstep(1.231,1.265,restPoint.y))*(1.-smoothstep(.057,.087,neckAxes.y));
  // The source neck was extruded from a cut, so its UVs sample a single
  // row of pixels. Extend the underlying skin hue up to the jaw instead.
  skin=mix(skin,vec3(.57,.355,.257),neck);
  vec3 skinBalance=mix(vec3(.776,.752,.784),vec3(.86,.812,.80),portraitDay);
  diffuseColor.rgb=skin*mix(skinBalance,vec3(.84,.93,1.08),hair);
`;
const headNormal=`
  // Reconstruct a continuous oval normal on the extension only. Retain the
  // actual facial normals along the jawline, nose, lips and eyes.
  vec2 radius=(restPoint.xz-vec2(1.1726,.2226))/vec2(.050,.058);
  vec3 neckNormal=normalize(vec3(radius.x,.018,radius.y));
  normal=normalize(mix(normal,mat3(viewMatrix)*neckNormal,neck*.95));
  if(softLid>0.){
    vec3 roundLid=vec3(-.26,-.12+.025*y,.96)+vec3(.96,0.,.26)*(.015*x+.118)*side;
    normal=normalize(mix(normal,mat3(viewMatrix)*roundLid,softLid));
  }
  if(cornerRepair>0.){
    vec3 flatLid=normalize(mat3(viewMatrix)*vec3(-.272,-.082,.958));
    normal=normalize(mix(normal,flatLid,cornerRepair));
  }
  roughnessFactor=mix(.64,.52,eyeMask);
`;
const headLight=`
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
  float window=max(0.,dot(n,vec3(.73,.45,-.51)));
  vec3 rim=mix(vec3(.058,.27,.58),vec3(.269,.182,.102),portraitDay);
  // Warm light wraps around the jaw. Attenuate the bounce where the collar
  // and chin occlude it. The hair gets a narrower line of window light.
  vec3 wrap=diffuseColor.rgb*vec3(.091,.069,.063)*(1.-hair);
  // Cool reflected fill on the side turned towards the emissive panel.
  float screen=max(0.,dot(n,vec3(-.768,-.122,.627)));
  float lcd=(1.-hair)*screen*screen*(1.-neck);
  outgoingLight+=lcd*mix(vec3(.019,.030,.051),vec3(.019,.022,.028),portraitDay);
  outgoingLight+=wrap+rim*window*(.21+.54*edge*edge)*mix(.32,.42,hair);
  outgoingLight+=vec3(.30,.352,.389)*irisHighlight;
  // Separate the hair from the dark skyline. Match the warm side to
  // the task lamp and the cool side to the river, even during a glance.
  float contour=edge*edge*edge;
  float warm=max(0.,dot(n,vec3(-.84,.48,-.25)));
  vec3 key=mix(vec3(.035,.21,.45),vec3(.55,.35,.16),portraitDay);
  vec3 lamp=mix(vec3(.25,.10,.033),vec3(.086,.061,.035),portraitDay);
  outgoingLight+=(key*window+lamp*warm)*contour*(.55+.55*hair);
  float detail=1.-smoothstep(.0012,.0037,fwidth(restPoint.y));
  if(back>0.){
    float strand=restPoint.y+restPoint.z*.45-.003*sin(restPoint.z*135.)+.23*restPoint.x;
    float sheen=.028*sin(strand*791.)+.031*sin(strand*1147.+restPoint.z*52.);
    outgoingLight*=mix(1.,.181+detail*sheen,back);
  }
  if(neck>0.){
    // Work along the neck's own axes, so the collar shadow and the two
    // tendons follow the head's slight rotation instead of sliding in view.
    float x=abs(neckAxes.x);
    float y=restPoint.y-1.222;
    float front=normalize(neckAxes).y;
    float collar=y+.015*front+.007*front*front;
    float tendon=1.-smoothstep(.001,.014,abs(x-.023-.50*y));
    float chin=(1.-smoothstep(.015,.064,x))*smoothstep(-.031,.025,y);
    float jaw=1.-smoothstep(.0,.042,abs(.021+.41*x-y));
    vec3 seed=fract(restPoint*vec3(413.13,561.72,164.42));
    seed+=dot(seed,seed.yzx+33.33);
    float grain=fract((seed.x+seed.y)*seed.z)-.5;
    float bounce=.79+.11*tendon-.41*chin-.19*jaw+.019*detail*grain;
    bounce*=.38+.62*smoothstep(-.006,.020,collar);
    outgoingLight*=mix(1.,bounce,neck);
  }
`;

const bodyColour=`
  vec3 texel=diffuseColor.rgb;
  float hand=smoothstep(.095,.31,texel.r)*(1.-smoothstep(1.,1.08,restPoint.y));
  vec3 cloth=min(texel,vec3(.052))*vec3(1.10,1.19,1.25);
  // The jacket catches a cool reflection at the shoulders. Leave the
  // recessed T-shirt and trouser legs a deeper black.
  float jacket=smoothstep(.64,.91,restPoint.y);
  cloth+=vec3(.0055,.007,.009)*(.53+.47*jacket);
  diffuseColor.rgb=mix(cloth,texel*vec3(.676,.588,.550),hand);
  // Both hands are mirrored across the keyboard. Keep nail beds in the
  // original hand coordinates so they follow the animated fingertips.
  float nail=0.;
  float pixel=fwidth(restPoint.y)*1000.;
  if(hand>.1){
    vec2 q=mat2(.64279,-.76604,.76604,.64279)*(restPoint.xz-vec2(.825,.537))*1000.;
    float x=abs(q.x+6.5);
    float h=(restPoint.y-.8485)*1000.;
    // The scan's atlas has a hard seam across the thumb web. Ease it
    // into the surrounding skin while keeping a hint of the knuckle.
    float web=(1.-smoothstep(94.,124.,x))*smoothstep(-8.,21.,q.y);
    vec3 skin=vec3(.665,.411,.308)*vec3(.676,.588,.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,skin,hand*(.22*smoothstep(30.,62.,q.y)+.58*web));
    float joint=1.-smoothstep(3.,15.,abs(h-46.));
    float back=smoothstep(14.,66.,q.y);
    diffuseColor.rgb*=mix(vec3(.89,.84,.86),vec3(.84,.76,.77),joint*back);
    diffuseColor.rgb*=.86+.14*smoothstep(-2.,22.,h);
    if(q.y>39.&&pixel<5.&&h<42.){
      // Thumbnails face each other at a slant. Use the longitudinal
      // and transverse axes of the digit instead of a front decal.
      vec2 delta;
      float front;
      float width=5.4;
      if(x<97.){
        vec3 p=vec3(x,h,q.y)-vec3(78.,22.,49.);
        float along=dot(p,vec3(-.322,-.508,.799));
        float u=dot(p,vec3(.928,0.,.373))-2.;
        float b=dot(p,vec3(-.190,.861,.471))-2.8;
        delta=vec2(.866*u+.50*b,11.4-along);
        front=smoothstep(2.5,7.2,-.50*u+.866*b);
        width=6.35;
      }else{
        vec3 tip=x<137.?vec3(118.,28.,101.):x<166.?vec3(154.,24.,91.):
                 x<188.?vec3(177.,17.,76.):vec3(197.,14.,57.);
        float tilt=x>188.?.36:x>166.?.20:.045;
        delta=vec2(x-tip.x-tilt*(h-tip.y),h-tip.y);
        front=smoothstep(-5.,-1.,q.y-tip.z);
        if(x>188.)width=4.65;
      }
      float aa=clamp(pixel*.62,.48,2.1);
      delta.y+=.024*delta.x*delta.x;
      vec2 d=abs(delta)-vec2(width-4.1,2.4);
      float dist=length(max(d,vec2(0.)))+min(0.,max(d.x,d.y))-4.1;
      front*=1.-smoothstep(2.,5.,pixel);
      nail=(1.-smoothstep(-aa,aa,dist))*front;
      float rim=1.-smoothstep(.0,.55+aa,abs(dist-.16));
      float edge=1.-smoothstep(-6.1,-4.8+aa,delta.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.135,1.035,1.085)+edge*.29,nail)*(1.-.074*rim*front);
    }
  }
`;
const bodyLight=`
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
  float window=max(0.,dot(n,vec3(.73,.45,-.51)));
  vec3 rim=mix(vec3(.029,.13,.276),vec3(.120,.098,.075),portraitDay);
  // A diagonally woven jacket. Resolve it only at portrait distance;
  // the thread contrast disappears before it can alias in the room view.
  #ifdef PORTRAIT_WEAVE
    vec2 threads=vec2(dot(restPoint,vec3(.77,.51,.38)),dot(restPoint,vec3(-.60,.76,.21)))*228.;
    float fibre=1.-smoothstep(.24,.58,max(fwidth(threads.x),fwidth(threads.y)));
    if(fibre>0.){
      vec2 yarn=sin(threads*6.2831853);
      outgoingLight*=1.+(yarn.x+.66*yarn.y)*(.072*fibre*jacket*(1.-hand));
    }
  #endif
  // Broad grazing-angle sheen on wool and a little indirect skin light.
  vec3 wool=vec3(.012,.015,.018)*edge*edge+rim*window*(.13+.53*edge);
  float lcd=max(0.,dot(n,vec3(-.721,.426,.547)));
  outgoingLight+=lcd*lcd*mix(vec3(.009,.015,.027),vec3(.006,.007,.008),portraitDay)*jacket;
  float seam=max(0.,dot(n,vec3(-.75,.60,-.27)));
  vec3 amber=mix(vec3(.092,.041,.018),vec3(.031,.018,.009),portraitDay);
  wool+=jacket*edge*edge*(amber*seam+rim*window*.65);
  outgoingLight+=mix(wool*(.44+.56*jacket),diffuseColor.rgb*vec3(.058,.041,.039),hand);
`;

function tintSurface(material,head,restTransform,day,working,blink){
  material.onBeforeCompile=shader=>{
    shader.uniforms.portraitDay=day;
    shader.uniforms.portraitRest={value:restTransform};
    shader.uniforms.working=working;
    shader.uniforms.blink=blink;
    const hands=material.defines?.STUDIO_HANDS;
    shader.vertexShader=(hands?'attribute vec3 handRest;\n':'')+
      'varying vec3 restPoint;\nuniform mat4 portraitRest;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        restPoint=(portraitRest*vec4(${hands?'handRest':'position'},1.)).xyz;`);
    shader.fragmentShader=common+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+(head?headColour+eyes:bodyColour))
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(head?headNormal:'roughnessFactor=mix(.81,.61,hand)-.18*nail;'))
      .replace('#include <opaque_fragment>',(head?headLight:bodyLight)+'\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=>head?'portrait-head-v1':'portrait-tailoring-v1';
  material.needsUpdate=true;
}

export function finishPortrait(avatar,{mobile,day}){
  const daylight={value:day},working={value:1},blink={value:0};
  avatar.updateMatrixWorld(true);
  const mount=new T.Matrix4().makeTranslation(1.244,.5976,.177).multiply(avatar.matrixWorld.clone().invert());
  avatar.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const m=mesh.material;
    if(m.name.startsWith('Lens')){
      // A translucent lens shouldn't cast a solid shadow on the eye.
      mesh.castShadow=false;
      m.color.setRGB(.19,.145,.115);
      m.opacity=.085;
      m.depthWrite=false;
      m.roughness=.115;
      m.envMapIntensity=.70;
      m.onBeforeCompile=shader=>{
        shader.uniforms.portraitDay=daylight;
        shader.vertexShader='varying float lensHeight;\n'+shader.vertexShader
          .replace('#include <project_vertex>',`#include <project_vertex>
            lensHeight=(modelMatrix*vec4(transformed,1.)).y;`);
        shader.fragmentShader='varying float lensHeight;\nuniform float portraitDay;\n'+shader.fragmentShader
          .replace('#include <opaque_fragment>',`
            float glint=1.-smoothstep(.0,.0052,abs(lensHeight-1.387+.006*normal.x));
            outgoingLight+=mix(vec3(.07,.17,.28),vec3(.21,.25,.32),portraitDay)*glint;
            #include <opaque_fragment>`);
      };
      m.customProgramCacheKey=()=>'portrait-optics-v1';
      m.needsUpdate=true;
    }else if(m.name.startsWith('Acetate')){
      joinFrames(mesh,mount.clone().multiply(mesh.matrixWorld));
      m.color.setRGB(.012,.014,.018);
      m.roughness=.31;
      m.envMapIntensity=.60;
    }else if(m.map){
      const head=m.name==='model.001';
      const rest=mount.clone().multiply(mesh.matrixWorld);
      if(head)refineHead(mesh,rest);
      const surface=mesh.material=m.clone();
      surface.map.anisotropy=mobile?2:4;
      if(!head&&!mobile)surface.defines={...surface.defines,PORTRAIT_WEAVE:1};
      surface.specularIntensity=head ? .31 : .24;
      surface.envMapIntensity=head ? .40 : .50;
      tintSurface(surface,head,rest,daylight,working,blink);
    }
  });
  fitCollar(avatar,mobile);
  return (light,atDesk=true,damping=1,closure=0)=>{
    daylight.value=light;
    blink.value=closure;
    working.value=T.MathUtils.lerp(working.value,atDesk?1:0,damping);
  };
}
