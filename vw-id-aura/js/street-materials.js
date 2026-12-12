import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// Tiled aggregate, water accumulation and roughness are separate material
// channels in metre UVs. No image of the street is sampled by the shader.
export function randomSequence(seed=27017){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function aggregateTexture(){
  const rng=randomSequence(),n=512,pixels=new Uint8Array(n*n*4);
  const fields=[4,8,16,32,64,128].map(size=>{
    const values=Float32Array.from({length:size*size},rng);
    return (x,y)=>{
      x=x*size/n;y=y*size/n;
      const u=Math.floor(x),v=Math.floor(y),tx=x-u,ty=y-v;
      function at(i,j){return values[(j%size)*size+i%size];}
      return (at(u,v)*(1-tx)+at(u+1,v)*tx)*(1-ty)+(at(u,v+1)*(1-tx)+at(u+1,v+1)*tx)*ty;
    };
  });
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    const base=fields[0](x,y)*.4+fields[1](x,y)*.23+fields[2](x,y)*.18+
      fields[3](x,y)*.09+fields[4](x,y)*.06+fields[5](x,y)*.04;
    pixels[i]=Math.min(255,(base*.26+rng()*.68+fields[5](x,y)*.14)*255);
    pixels[i+1]=Math.round(base*255);
    pixels[i+2]=rng()*255;
    pixels[i+3]=255;
  }
  const t=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;
  t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.needsUpdate=true;
  return t;
}

// A botanical cutout for each individual folded spray. The same fine
// outline is used by the real-time shadow caster and planar reflection.
function compoundLeaves(){
  const sheet=document.createElement('canvas');sheet.width=128;sheet.height=256;
  const c=sheet.getContext('2d');
  c.beginPath();c.moveTo(64,255);c.quadraticCurveTo(58,144,65,30);
  c.lineWidth=3;c.strokeStyle='#adb490';c.stroke();
  function blade(x,y,r,length,w,tone){
    c.save();c.translate(x,y);c.rotate(r);c.scale(w,length);
    const shade=c.createLinearGradient(-1,0,1,0);
    shade.addColorStop(0,'#b6b49a');shade.addColorStop(.45,tone);
    shade.addColorStop(.48,'#fffdd2');shade.addColorStop(.55,'#c4ca8e');shade.addColorStop(1,tone);
    c.fillStyle=shade;c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-1.16,-.3,-1.02,-.58,0,-1);
    c.bezierCurveTo(.84,-.65,1.17,-.29,0,0);c.fill();c.restore();
  }
  blade(62,223,.37,72,17,'#aec48f');
  blade(61,206,-.52,86,19,'#cedb9d');
  blade(62,170,.76,79,24,'#ebebb1');
  blade(60,151,-.82,76,23,'#f8f9df');
  blade(62,127,.56,87,21,'#cad99c');
  blade(62,106,-.48,76,19,'#e3e9c6');
  blade(63,83,.03,81,17,'#fefdda');
  const tex=new THREE.CanvasTexture(sheet);
  tex.anisotropy=2;
  return tex;
}
export function streetMaterials(){
  const aggregate=aggregateTexture();
  const moisture={value:.38};
  const asphalt=new THREE.MeshStandardMaterial({
    color:'#494d51',roughness:.83,metalness:0,bumpMap:aggregate,bumpScale:.018,
    side:THREE.DoubleSide,envMapIntensity:.38
  });
  asphalt.onBeforeCompile=shader=>{
    shader.uniforms.moisture=moisture;
    shader.fragmentShader='uniform float moisture;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 soil=texture2D(bumpMap,vBumpMapUv).rgb;
        float water=texture2D(bumpMap,vBumpMapUv*.22).g;
        float wetness=moisture*smoothstep(.28,.68,soil.g*.4+water*.6);
        diffuseColor.rgb*= (.64+soil.r*.53+soil.g*.25)*(1.-wetness*.34);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-wetness*.69+(soil.b-.5)*.15,.105,.93);
      `);
  };
  const paint=new THREE.MeshStandardMaterial({color:'#e2e1d4',roughness:.78,bumpMap:aggregate,bumpScale:.009,side:THREE.DoubleSide});
  const stone=new THREE.MeshStandardMaterial({color:'#77796e',roughness:.76,bumpMap:aggregate,bumpScale:.023,side:THREE.DoubleSide});
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 tile=vBumpMapUv*vec2(7.,5.);
      float aggregate=texture2D(bumpMap,vBumpMapUv).r;
      vec2 pitch=abs(fract(tile-.5)-.5)/max(vec2(.001),fwidth(tile));
      float grout=1.-min(min(pitch.x,pitch.y),1.);
      float tint=fract(sin(dot(floor(tile),vec2(121.42,361.51)))*16851.29);
      diffuseColor.rgb*=(.72+aggregate*.3+tint*.19)*(1.-.39*grout);
    `);
  };
  const grounds=new THREE.MeshStandardMaterial({color:'#555d43',roughness:.97,side:THREE.DoubleSide,bumpMap:aggregate,bumpScale:.06});
  grounds.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 ground=texture2D(bumpMap,vBumpMapUv).rgb;
      diffuseColor.rgb*=(.21+.7*ground.r+.7*ground.g);
    `);
  };
  const walls=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.78,side:THREE.DoubleSide});
  const metal=new THREE.MeshStandardMaterial({roughness:.38,metalness:.48});
  const trim=new THREE.MeshStandardMaterial({roughness:.67,metalness:.05});
  const glass=new THREE.MeshStandardMaterial({roughness:.18,metalness:.48,envMapIntensity:1.06});
  const glazing=new THREE.MeshStandardMaterial({roughness:.17,metalness:.57,opacity:.66,transparent:true,depthWrite:false});
  const luminous=new THREE.MeshBasicMaterial({color:0xffffff});
  const offices=new THREE.MeshBasicMaterial({color:0xffffff});
  const wind={value:0};
  const foliage=new THREE.MeshStandardMaterial({map:compoundLeaves(),alphaTest:.37,roughness:.96,side:THREE.DoubleSide,vertexColors:true});
  foliage.shadowSide=THREE.FrontSide;
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float sway=sin(instanceMatrix[3].x*.14+instanceMatrix[3].z*.15+1.67*breeze);
      transformed.x+=.016*(position.y+.54)*sway;
      transformed.z+=.009*sin(6.*position.x+3.73*breeze+instanceMatrix[3].z);
    `);
  };
  const water=new THREE.MeshStandardMaterial({color:'#325769',roughness:.16,metalness:.61,bumpMap:aggregate,bumpScale:.026,side:THREE.DoubleSide});
  function environment(index){
    moisture.value=[.35,0,1][index];
    luminous.color.setScalar([3,.62,4.5][index]);
    offices.color.setScalar([.6,.26,.79][index]);
    asphalt.envMapIntensity=[.38,.16,.6][index];
    paint.roughness=[.64,.8,.42][index];
  }
  return {asphalt,paint,stone,grounds,walls,trim,metal,glass,glazing,wind,luminous,offices,foliage,water,aggregate,environment};
}

// The reflective layer shares the carriageway mesh, so the horizon, traffic,
// pedestrian and architecture remain coherent through a turn or camera orbit.
export function surfaceWater(roadGeometry,aggregate,high){
  const size=high?1024:640;
  const mirror=new Reflector(roadGeometry,{
    textureWidth:size,textureHeight:size,multisample:0,clipBias:.0001,
    shader:{
      name:'Wet road',
      uniforms:{...Reflector.ReflectorShader.uniforms,aggregate:{value:null}},
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 projection;
        varying vec2 at;
        varying vec3 eye;
        void main(){
          at=uv;projection=textureMatrix*vec4(position,1.);
          vec4 world=modelMatrix*vec4(position,1.);
          eye=cameraPosition-world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform sampler2D tDiffuse;
        uniform sampler2D aggregate;
        varying vec4 projection;
        varying vec2 at;
        varying vec3 eye;
        void main(){
          vec3 grit=texture2D(aggregate,at).rgb;
          float pools=smoothstep(.28,.68,grit.g*.4+texture2D(aggregate,at*.22).g*.6);
          vec2 coord=projection.xy/projection.w+(grit.rb-.5)*vec2(.012,.028);
          vec3 reflection=vec3(0.);
          for(int i=-2;i<=2;i++) reflection+=texture2D(tDiffuse,coord+vec2(0.,float(i)*.0025)).rgb*.2;
          float grazing=pow(1.-abs(normalize(eye).y),3.);
          float opacity=(.05+.34*grazing)*pools*(1.-smoothstep(35.,112.,length(eye)));
          gl_FragColor=vec4(reflection,opacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  mirror.material.uniforms.aggregate.value=aggregate;
  mirror.material.transparent=true;mirror.material.depthWrite=false;
  mirror.rotation.x=-Math.PI/2;mirror.position.y=.003;
  mirror.renderOrder=-1;mirror.visible=false;
  return mirror;
}
