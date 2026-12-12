import {CanvasTexture,SRGBColorSpace,Vector4} from 'three';

// The two text strips and both icons fit into one 512 × 64 atlas. It is
// allocated only when the monitor is first animated, never for still views.
function lettering(lang){
 const zh=lang==='zh';
 const request=zh?'帮我写一篇小红书笔记，介绍我的新作品集。':'Write a post introducing my new portfolio.';
 const thinking=zh?'岚正在构思':'Lan is drafting';
 const sheet=document.createElement('canvas');
 sheet.width=512;sheet.height=64;
 const pen=sheet.getContext('2d');
 if(!pen)return null;
 pen.font='400 17px system-ui, sans-serif';
 pen.fillStyle='#fff';
 pen.fillText(request,4,22);
 pen.fillText(thinking,4,54);
 const cuts=[0];
 for(let i=1;i<=request.length;i++)cuts.push(pen.measureText(request.slice(0,i)).width);
 const end=pen.measureText(thinking).width;
 // A reversible send icon and an outlined pointer retain contrast against
 // the different LCD themes, even at a shallow viewing angle.
 pen.lineWidth=2;pen.strokeStyle='#fff';pen.lineJoin=pen.lineCap='round';
 pen.beginPath();pen.moveTo(304,56);pen.lineTo(304,40);
 pen.moveTo(297,47);pen.lineTo(304,40);pen.lineTo(311,47);pen.stroke();
 pen.translate(466,10);
 pen.beginPath();
 for(const [x,y] of [[0,0],[1,32],[9,24],[16,38],[23,35],[16,21],[28,21]])pen.lineTo(x,y);
 pen.closePath();
 pen.fillStyle='#14191a';pen.shadowColor='#0007';pen.shadowBlur=3;pen.shadowOffsetY=2;
 pen.fill();pen.shadowBlur=pen.shadowOffsetY=0;pen.lineWidth=2.5;pen.stroke();
 const texture=new CanvasTexture(sheet);
 texture.colorSpace=SRGBColorSpace;texture.flipY=false;
 return {texture,cuts,end};
}

// Work in the original capture's pixel coordinates. The English description
// wraps onto a second line, moving the composer 20 px down and Lan 4 px up.
const fragment=`
uniform sampler2D lcdAtlas;
uniform vec4 lcdState;   // seconds, English layout, night theme, typed width
uniform vec4 lcdArrow;   // tip, opacity, width of the thinking label
float lcdBand(float d,float r,float aa){return 1.-smoothstep(r-aa,r+aa,d);}
vec3 livePanel(vec3 src,vec2 uv){
 float t=lcdState.x;
 if(t<=0.)return src;
 vec2 p=uv*vec2(1280.,800.);
 // Derivatives inside a pixel-dependent branch can select the coarsest
 // mip on the branch boundary. Take them before cropping each sprite.
 #if __VERSION__ >= 300
  vec2 dxPanel=dFdx(p)/vec2(512.,64.),dyPanel=dFdy(p)/vec2(512.,64.);
  #define lcdSample(coord) textureGrad(lcdAtlas,(coord)/vec2(512.,64.),dxPanel,dyPanel)
  float aa=clamp(length(fwidth(p))*.43,.65,4.);
 #else
  #define lcdSample(coord) texture2D(lcdAtlas,(coord)/vec2(512.,64.))
  float aa=1.;
 #endif
 vec2 q=p-vec2(0.,20.*lcdState.y);
 vec3 paper=mix(vec3(1.),vec3(.01444,.016,.01764),lcdState.z);
 vec3 ink=mix(vec3(.014,.018,.02),vec3(.86,.9,.907),lcdState.z);
 vec3 sage=mix(vec3(.035,.224,.191),vec3(.283,.735,.601),lcdState.z);
 float waiting=smoothstep(6.14,6.43,t);
 float focus=smoothstep(1.4,1.59,t)*(1.-smoothstep(9.45,9.97,t));
 float pulse=.5-.5*cos((t-6.2)*4.);
 vec3 col=src;

 if(focus>0.){
  // The original field remains visible. Replace only its placeholder and
  // disabled send button while the demonstration is in progress.
  vec2 box=abs(q-vec2(748.,533.5))-vec2(336.,56.);
  float edge=length(max(box,0.))+min(max(box.x,box.y),0.)-24.;
  col=mix(col,sage,.63*lcdBand(abs(edge),1.6,aa));
  col=mix(col,sage,.095*lcdBand(abs(edge),4.,aa*2.));
  vec2 linePos=q-vec2(401.,467.);
  if(linePos.x>=0. && linePos.x<440. && linePos.y>=0. && linePos.y<32.){
   float typed=lcdSample(linePos).a;
   typed*=1.-smoothstep(3.5,4.5,linePos.x-lcdState.w);
   float caret=lcdBand(abs(linePos.x-lcdState.w-5.),1.,aa)*lcdBand(abs(linePos.y-16.),11.,aa);
   caret*=.22+.78*smoothstep(-.35,.12,cos((t-1.6)*7.));
   float dots=lcdSample(linePos+vec2(0.,32.)).a;
   dots*=1.-step(lcdArrow.w+7.,linePos.x);
   float dx=(linePos.x-lcdArrow.w-14.)/10.;
   float dotIndex=clamp(floor(dx+.5),0.,2.);
   float lift=.5+.5*sin(7.*t-dotIndex*1.1);
   float dist=length(vec2((dx-dotIndex)*10.,linePos.y-19.+lift*4.));
   dots+=lcdBand(dist,2.5,aa)*(.42+.58*lift);
   col=mix(paper,ink,mix(max(typed,caret),dots,waiting));
  }

  vec2 send=q-vec2(1075.,581.);
  if(max(abs(send.x),abs(send.y))<27.){
   float enabled=smoothstep(1.99,2.16,t)*(1.-waiting);
   float icon=lcdSample(send+vec2(304.,48.)).a;
   col=mix(col,mix(ink,paper,icon),enabled*lcdBand(length(send),20.,aa));
  }
  if(waiting>0.){
   float r=length(p-vec2(748.,172.-4.*lcdState.y));
   float halo=lcdBand(abs(r-61.-pulse*4.),1.8,aa);
   float glow=1.-smoothstep(56.,77.+pulse*12.,r);
   col=mix(col,sage,waiting*(.74*halo+.22*glow*step(56.,r))*(.64+.36*pulse));
  }
  col=mix(src,col,focus);
 }
 if(lcdArrow.z>0.){
  vec2 pointer=q-lcdArrow.xy;
  float age=t-(t<4.?1.4:6.05);
  if(age>0.&&age<.53){
   float d=abs(length(pointer)-8.-age*73.);
   col=mix(col,sage,lcdBand(d,2.,aa)*.7*(1.-age/.53));
  }
  vec2 iconPos=pointer*(1.+.16*lcdBand(abs(age-.08),.035,.062))+vec2(10.);
  if(all(greaterThan(iconPos,vec2(0.)))&&all(lessThan(iconPos,vec2(51.,60.)))){
   vec4 cursor=lcdSample(iconPos+vec2(456.,0.));
   col=mix(col,cursor.rgb,cursor.a*lcdArrow.z);
  }
 }
 return col;
}
#undef lcdSample
`;

function ease(t,start,end){
 const x=Math.max(0,Math.min(1,(t-start)/(end-start)));
 return x*x*(3-2*x);
}

export function createLivePanel(material,lang,mode){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey;
 const cacheKey=key.call(material)+'|finfold-panel-v1';
 const state=new Vector4(0,lang==='en'?1:0,mode==='night'?1:0,0);
 const arrow=new Vector4(),atlas={value:null};
 let sheet,elapsed=0,disposed=false;
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  Object.assign(shader.uniforms,{lcdAtlas:atlas,lcdState:{value:state},lcdArrow:{value:arrow}});
  shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\ndiffuseColor.rgb=livePanel(diffuseColor.rgb,vMapUv);');
 };
 material.customProgramCacheKey=()=>cacheKey;
 material.needsUpdate=true;
 function set(nextLang,nextMode){
  if(disposed)return;
  if(nextLang!==lang){
   sheet?.texture.dispose();sheet=undefined;atlas.value=null;
   lang=nextLang;
  }
  state.set(0,lang==='en'?1:0,nextMode==='night'?1:0,0);
  elapsed=0;
 }
 function update(dt,visible){
  if(disposed)return;
  if(!visible){elapsed=state.x=0;return;}
  if(sheet===undefined){
   sheet=lettering(lang);
   if(sheet)atlas.value=sheet.texture;
  }
  if(!sheet)return;
  elapsed=(elapsed+dt)%11.45;
  const t=elapsed;
  // Ease into each target, holding the tip still through the click.
  const a=ease(t,.22,1.34),b=ease(t,1.68,2.55);
  const c=ease(t,5.14,5.96),d=ease(t,6.32,7.29);
  arrow.set(1152-681*a+416*b+188*c+64*d,661-178*a+54*b+44*c+94*d
   -84*a*(1-a)+108*b*(1-b)-78*c*(1-c),
   ease(t,.08,.36)*(1-ease(t,6.67,7.3)),sheet.end);
  const progress=Math.max(0,Math.min(1,(t-1.93)/2.94));
  const type=progress+.018*Math.sin(17*progress)*Math.sin(Math.PI*progress);
  state.x=t>=9.97?0:t;
  state.w=sheet.cuts[Math.floor(type*(sheet.cuts.length-1))];
 }
 function dispose(){
  if(disposed)return;
  disposed=true;
  sheet?.texture.dispose();atlas.value=null;
  material.onBeforeCompile=previous;material.customProgramCacheKey=key;
  material.needsUpdate=true;
 }
 return {set,update,dispose};
}
