// Portrait materials for both packed avatar sizes. The body atlas contains the
// two hands, shirt and jacket, and the head atlas contains hair and skin.
// Separate their responses inside the existing PBR passes, keeping the original
// albedo detail, optical frames, UVs, motion pivots and typing morphs.
const common=`
  varying vec3 restPoint;
  uniform float portraitDay;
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
  float neck=1.-smoothstep(1.232,1.267,restPoint.y);
  // The source neck was extruded from a cut, so its UVs sample a single
  // row of pixels. Extend the underlying skin hue up to the jaw instead.
  skin=mix(skin,vec3(.57,.355,.257),neck);
  vec3 skinBalance=mix(vec3(.776,.752,.784),vec3(.86,.812,.80),portraitDay);
  diffuseColor.rgb=skin*mix(skinBalance,vec3(.84,.93,1.08),hair);
`;
const headNormal=`
  // Reconstruct a continuous oval normal on the extension only. Retain the
  // actual facial normals along the jawline, nose, lips and eyes.
  vec2 radius=(restPoint.xz-vec2(1.181,.215))/vec2(.077,.068);
  vec3 neckNormal=normalize(vec3(radius.x,.018,radius.y));
  normal=normalize(mix(normal,mat3(viewMatrix)*neckNormal,neck*.95));
  roughnessFactor=mix(.64,.62,hair);
`;
const headLight=`
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
  float window=max(0.,dot(n,vec3(.73,.45,-.51)));
  vec3 rim=mix(vec3(.122,.188,.304),vec3(.269,.182,.102),portraitDay);
  // Warm light wraps around the jaw. Attenuate the bounce where the collar
  // and chin occlude it. The hair gets a narrower line of window light.
  vec3 wrap=diffuseColor.rgb*vec3(.091,.069,.063)*(1.-hair);
  // Cool reflected fill on the side turned towards the emissive panel.
  float screen=max(0.,dot(n,vec3(-.768,-.122,.627)));
  float lcd=(1.-hair)*screen*screen*(1.-neck);
  outgoingLight+=lcd*mix(vec3(.019,.030,.051),vec3(.019,.022,.028),portraitDay);
  outgoingLight+=wrap+rim*window*(.21+.54*edge*edge)*mix(.32,.42,hair);
  float detail=1.-smoothstep(.0012,.0037,fwidth(restPoint.y));
  if(back>0.){
    float strand=restPoint.y+restPoint.z*.45-.003*sin(restPoint.z*135.)+.23*restPoint.x;
    float sheen=.028*sin(strand*791.)+.031*sin(strand*1147.+restPoint.z*52.);
    outgoingLight*=mix(1.,.181+detail*sheen,back);
  }
  if(neck>0.){
    // Work along the neck's own axes, so the collar shadow and the two
    // tendons follow the head's slight rotation instead of sliding in view.
    vec2 xy=mat2(.966,-.259,.259,.966)*(restPoint.xz-vec2(1.181,.215));
    float x=abs(xy.x);
    float y=restPoint.y-1.168;
    float collar=y-7.7*x*x-.44*max(0.,.063-xy.y);
    float tendon=1.-smoothstep(.002,.017,abs(x-.007-.54*y));
    float chin=(1.-smoothstep(.018,.077,x))*smoothstep(.025,.076,y)*(1.-smoothstep(.067,.116,xy.y));
    float bounce=.896+.116*tendon-.55*chin;
    bounce*=.36+.64*smoothstep(0.,.025,collar);
    outgoingLight*=mix(1.,bounce,neck);
    vec3 ribbing=vec3(.017,.019,.022)*(.88+.12*detail*sin(xy.x*620.));
    outgoingLight=mix(outgoingLight,ribbing,neck*(1.-smoothstep(-.002,.001,collar)));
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
`;
const bodyLight=`
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
  float window=max(0.,dot(n,vec3(.73,.45,-.51)));
  vec3 rim=mix(vec3(.042,.069,.116),vec3(.120,.098,.075),portraitDay);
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
  outgoingLight+=mix(wool*(.44+.56*jacket),diffuseColor.rgb*vec3(.058,.041,.039),hand);
`;

function tintSurface(material,head,restTransform,day){
  material.onBeforeCompile=shader=>{
    shader.uniforms.portraitDay=day;
    shader.uniforms.portraitRest={value:restTransform};
    shader.vertexShader='varying vec3 restPoint;\nuniform mat4 portraitRest;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        restPoint=(portraitRest*vec4(position,1.)).xyz;`);
    shader.fragmentShader=common+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+(head?headColour:bodyColour))
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(head?headNormal:'roughnessFactor=mix(.81,.61,hand);'))
      .replace('#include <opaque_fragment>',(head?headLight:bodyLight)+'\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=>head?'portrait-head-v1':'portrait-tailoring-v1';
  material.needsUpdate=true;
}

export function finishPortrait(avatar,{mobile,day}){
  const daylight={value:day};
  avatar.updateMatrixWorld(true);
  avatar.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const m=mesh.material;
    if(m.name.startsWith('Lens')){
      // A translucent lens shouldn't cast a solid shadow on the eye.
      mesh.castShadow=false;
      m.color.setRGB(.19,.145,.115);
      m.opacity=.19;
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
      m.color.setRGB(.012,.014,.018);
      m.roughness=.31;
      m.envMapIntensity=.60;
    }else if(m.map){
      const head=m.name==='model.001';
      const surface=mesh.material=m.clone();
      surface.map.anisotropy=mobile?2:4;
      if(!head&&!mobile)surface.defines={...surface.defines,PORTRAIT_WEAVE:1};
      surface.specularIntensity=head ? .31 : .24;
      surface.envMapIntensity=head ? .40 : .50;
      tintSurface(surface,head,mesh.matrixWorld.clone(),daylight);
    }
  });
  return light=>{daylight.value=light;};
}
