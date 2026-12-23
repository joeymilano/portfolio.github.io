import * as THREE from 'three';

// Position is measured along the return of the actual acrylic light guide.
// The middle is the centre line, negative Z is the driver's side.
export function dashGuide(material,edge){
  const sweep={value:new THREE.Vector4()},ink={value:new THREE.Color()};
  material.customProgramCacheKey=()=>'aura-dash-segment-'+edge;
  material.onBeforeCompile=shader=>{
    shader.uniforms.sweep=sweep;shader.uniforms.guideInk=ink;
    shader.vertexShader='varying float station;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nstation=position.z;');
    shader.fragmentShader='varying float station;uniform vec4 sweep;uniform vec3 guideInk;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        float x=abs(station);
        float side=sweep.z==0.?1.:smoothstep(-.055,.13,station*sweep.z);
        float band=1.-smoothstep(.04,sweep.y,abs(x-sweep.x));
        float e=side*band*sweep.w;
        outgoingLight=mix(outgoingLight,guideInk*1.35,e);
        float endCap=smoothstep(${(edge-.022).toFixed(4)},${(edge-.008).toFixed(4)},x);
        outgoingLight=mix(outgoingLight,vec3(.009,.014,.021),endCap);
        #include <opaque_fragment>
      `);
  };
  return cue=>{
    if(!cue){sweep.value.set(0,.1,0,0);return;}
    ink.value.set(cue.color);
    sweep.value.set(cue.centre,cue.spread,cue.side,cue.level);
  };
}
const clamp=n=>Math.max(0,Math.min(1,n));
export function cabinCue(s,direct,parked,tint){
  // Yielding has absolute priority. A disabled mood scene stays off through
  // navigation and temperature changes, with warnings retained on the glass.
  if(s.pedestrian)return {color:'#ff922c',side:0,centre:.35,spread:1.3,level:1,warning:true};
  if(!s.lighting)return null;
  if(!parked&&s.nextTurnMeters<=82&&['left','right'].includes(s.turnDirection)){
    const side=s.turnDirection==='left'?-1:1;
    if(direct)return {color:'#68dfff',side,centre:.45,spread:.47,level:1};
    const t=(s.time/1.55)%1;
    return {color:'#68dfff',side,centre:.08+t*.73,spread:.36,level:Math.sin(Math.PI*t)**.65};
  }
  const pulse=s.climatePulse,age=s.time-pulse?.time;
  if(pulse&&age>=0&&age<1.55){
    const side=s.sync?0:pulse.seat==='driver'?-1:1;
    const color=pulse.warm?'#ff5e37':'#23b9ff';
    const t=direct?1:1-(1-clamp(age/.73))**2;
    return {color,side,centre:.12+.34*t,spread:.47,level:direct?1:clamp((1.55-age)/.56)};
  }
  const since=s.time-Math.max(s.modeAt,s.enteredAt??-10);
  if(!direct&&s.linkMode&&parked&&since>=0&&since<1.35){
    const t=since/1.35;
    return {color:tint,side:0,centre:.88*t,spread:.29,level:.84*Math.sin(Math.PI*t)**.45,welcome:true};
  }
  return null;
}
