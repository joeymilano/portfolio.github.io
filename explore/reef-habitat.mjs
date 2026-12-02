import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const TAU=Math.PI*2;
export const centres=[0,35,70];
export const seabed=(x,z)=>-.8+.33*Math.sin(z*.24+x*.055)+.24*Math.cos(x*.36-z*.11)+.11*Math.sin(x*.9+z*.7);
function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}

export function waterLight(material,clock,motion='still',gait=null){
  material.onBeforeCompile=s=>{
    s.uniforms.reefClock=clock;
    s.vertexShader='varying vec3 reefPoint; uniform float reefClock;\n'+s.vertexShader;
    if(gait){
      s.uniforms.swimGait=gait;
      s.vertexShader='uniform vec2 swimGait;\n'+s.vertexShader;
      s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float tail=1.-smoothstep(-.50,.33,position.x);
        float wave=swimGait.x+position.x*6.;
        transformed.z+=sin(wave)*tail*tail*.115*swimGait.y;
        transformed.y+=cos(wave*.5)*tail*.005*swimGait.y;`);
    }
    if(motion==='current')s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float bend=max(0.,position.y)*max(0.,position.y);
      float flow=reefClock*1.25+instanceMatrix[3].x*.68+instanceMatrix[3].z*.43;
      transformed.x+=bend*(.13*sin(flow)+.07*sin(flow*1.63+position.x*2.3));
      transformed.z+=bend*.067*cos(flow*.86+position.z);`);
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 rp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      rp=instanceMatrix*rp;
      #endif
      reefPoint=(modelMatrix*rp).xyz;`);
    s.fragmentShader='varying vec3 reefPoint; uniform float reefClock;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=reefPoint.xz*.89+reefPoint.y*vec2(.27,.14);
      p+=.48*vec2(sin(p.y*1.7+reefClock*.27),sin(p.x*1.24-reefClock*.23));
      float a=sin(p.x*4.2+p.y*.53+reefClock*.29)+cos(p.y*4.8-p.x*.72+reefClock*.34);
      float b=sin(p.x*5.4-p.y*2.-reefClock*.24)+cos(p.y*3.1+p.x*1.5-reefClock*.20);
      float ribbons=pow(max(0.,1.-abs(a)*1.65),6.)*.70+pow(max(0.,1.-abs(b)*1.53),7.)*.31;
      float sun=.58+.42*sin(reefPoint.x*.49+reefPoint.z*.21+reefClock*.12);
      vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
      float exposed=smoothstep(-.16,.74,dot(worldNormal,normalize(vec3(-.42,.88,.20))));
      outgoingLight*=vec3(.94,.985,1.)+ribbons*sun*exposed*vec3(.70,.91,.75);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>'reef-light-tide3-'+motion;
  return material;
}

function fanGeometry(rand){
  const parts=[],up=new T.Vector3(0,1,0);
  function twig(start,angle,len,r,level){
    const end=start.clone().add(new T.Vector3(Math.sin(angle)*len,Math.cos(angle)*len,(rand()-.5)*len*.48));
    const dir=end.clone().sub(start);
    const stem=new T.CylinderGeometry(r*.58,r,dir.length(),5,2);
    stem.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    stem.translate(...start.clone().lerp(end,.5).toArray());parts.push(stem);
    if(level>0){
      twig(end,angle*.83-.17-rand()*.29,len*(.65+.18*rand()),r*.72,level-1);
      twig(end,angle*.83+.17+rand()*.29,len*(.62+.19*rand()),r*.70,level-1);
    }
  }
  for(let i=-2;i<=2;i++)twig(new T.Vector3(),i*.39,.58,.048,6);
  const result=mergeGeometries(parts);parts.forEach(g=>g.dispose());return result;
}

function anemoneGeometry(rand){
  const parts=[];
  for(let i=0;i<94;i++){
    const a=i*2.4,r=Math.sqrt(i/94)*.72,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.24+rand()*.37;
    const path=new T.CatmullRomCurve3([new T.Vector3(x,0,z),new T.Vector3(x*1.07,h*.54,z*1.07),new T.Vector3(x*1.3+.1*Math.sin(i),h,z*1.3)]);
    const g=new T.TubeGeometry(path,6,.036+rand()*.012,6,false);parts.push(g);
    const tip=new T.SphereGeometry(.049,7,5);tip.translate(...path.getPoint(1).toArray());parts.push(tip);
  }
  const result=mergeGeometries(parts);parts.forEach(g=>g.dispose());return result;
}

function grassGeometry(rand){
  const pos=[],colors=[],indices=[],color=new T.Color();
  for(let k=0;k<17;k++){
    const a=rand()*TAU,bx=Math.cos(a)*rand()*.24,bz=Math.sin(a)*rand()*.24;
    const height=.24+rand()*.53,width=.018+rand()*.024,first=pos.length/3;
    for(let j=0;j<=7;j++){
      const v=j/7,r=.035*v+.24*v*v,blade=width*Math.sin((.07+v*.93)*Math.PI)**.63;
      for(const side of [-1,1]){
        pos.push(bx+Math.cos(a)*r+side*Math.sin(a)*blade,height*v,bz+Math.sin(a)*r-side*Math.cos(a)*blade);
        color.setRGB(.042+v*.13,.14+v*.25,.07+v*.107).toArray(colors,colors.length);
      }
      const n=first+j*2;if(j<7)indices.push(n,n+2,n+1,n+1,n+2,n+3);
    }
  }
  const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

function makeAnchor(parent,clock){
  const parts=[],up=new T.Vector3(0,1,0);
  const point=(x,y,z)=>new T.Vector3(x,y,z);
  function rod(from,to,r1,r2){
    const delta=to.clone().sub(from),g=new T.CylinderGeometry(r2,r1,delta.length(),12);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
    g.translate(...from.clone().lerp(to,.5).toArray());parts.push(g);
  }
  rod(point(0,0,0),point(0,1.62,0),.087,.056);
  rod(point(-.54,1.21,0),point(.54,1.21,0),.057,.053);
  for(const side of [-1,1]){
    const bend=new T.CatmullRomCurve3([point(0,.035,0),point(.20*side,.06,0),point(.47*side,.18,0),point(.62*side,.40,0)]);
    parts.push(new T.TubeGeometry(bend,14,.065,10,false));
    const tip=new T.ConeGeometry(.18,.42,4);tip.scale(1,1,.68);tip.rotateZ(-side*.39);tip.translate(.65*side,.46,0);parts.push(tip);
  }
  const shackle=new T.TorusGeometry(.102,.033,9,26);shackle.translate(0,1.69,0);parts.push(shackle);
  // Stock, shank and flukes lean into the sand with the cable leading aft.
  const mount=new T.Matrix4().compose(point(33.65,seabed(33.65,.55)-.055,.55),
    new T.Quaternion().setFromEuler(new T.Euler(-.69,-.38,-.72)),new T.Vector3(1.18,1.18,1.18));
  parts.forEach(g=>g.applyMatrix4(mount));
  const start=point(0,1.78,0).applyMatrix4(mount);
  const chain=new T.CatmullRomCurve3([start,point(start.x+.54,.20,start.z-.50),point(35.19,seabed(35.19,-1.3)+.08,-1.30),point(35.76,seabed(35.76,-3.3)+.08,-3.3),point(36.92,.75,-5.4),point(37.05,2.8,-5.7)]);
  const count=Math.ceil(chain.getLength()/.14),center=new T.Vector3(),direction=new T.Vector3();
  for(let i=0;i<=count;i++){
    const u=i/count;chain.getPointAt(u,center);chain.getTangentAt(u,direction);
    const link=new T.TorusGeometry(.069,.018,6,14);link.scale(.86,1.58,1);link.rotateY(i%2?1.25:-.13);
    link.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,direction));link.translate(...center.toArray());parts.push(link);
  }
  const anchor=mergeGeometries(parts);parts.forEach(g=>g.dispose());
  const p=anchor.attributes.position,c=new T.Color(),colors=[],iron=new T.Color(0x393d3b),oxide=new T.Color(0xa35b36);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const rust=.5+.5*Math.sin(x*14+Math.cos(y*22-z*8))*Math.cos(z*11+y*19);
    c.copy(iron).lerp(oxide,rust**2).toArray(colors,i*3);
  }
  anchor.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mesh=new T.Mesh(anchor,waterLight(new T.MeshStandardMaterial({vertexColors:true,roughness:.80,metalness:.26}),clock));
  mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
}

export function makeHabitat(scene,assets,clock,mobile){
  const rand=random(79),stamp=new T.Object3D(),batches=new Map(),groups=centres.map(()=>new T.Group());
  scene.add(...groups);
  const textures=assets.sand;
  for(const t of textures){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(28,24);t.anisotropy=4;}
  textures[0].colorSpace=T.SRGBColorSpace;
  const ground=new T.PlaneGeometry(165,120,180,145);ground.rotateX(-Math.PI/2);ground.translate(35,0,0);
  const gp=ground.attributes.position;
  for(let i=0;i<gp.count;i++)gp.setY(i,seabed(gp.getX(i),gp.getZ(i)));
  ground.computeVertexNormals();
  const floor=new T.Mesh(ground,waterLight(new T.MeshStandardMaterial({color:0xfff4d4,map:textures[0],normalMap:textures[1],normalScale:new T.Vector2(.67,.67),roughness:.9}),clock));
  floor.receiveShadow=true;scene.add(floor);
  const rock=assets.props.get('RockA'),rockB=assets.props.get('RockB'),crag=assets.props.get('boulder'),cliff=assets.props.get('cliff');
  const plant=(g,color,motion)=>({geometry:g,material:waterLight(new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.76}),clock,motion)});
  const fan=plant(fanGeometry(rand),0xffb08e),anemone=plant(anemoneGeometry(rand),0xffbbaa,'current');
  const grass={geometry:grassGeometry(rand),material:waterLight(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64}),clock,'current')};
  const [boulder,table,brain,branch,lace,plate,lichen]=assets.corals;
  for(const prop of [rock,rockB,crag,cliff,boulder,branch,lace,table,brain,plate,lichen])waterLight(prop.material,clock);
  function place(zone,prop,x,y,z,sx,sy,sz,ry,color=0xffffff,rz=0,rx=0){
    if(prop.distant&&(mobile?z<0||Math.abs(x-centres[zone])>4:z< -4||Math.abs(x-centres[zone])>7))prop=prop.distant;
    let b=batches.get(prop);if(!b)batches.set(prop,b=[[],[],[]]);
    stamp.position.set(x,y,z);stamp.rotation.set(rx,ry,rz);stamp.scale.set(sx,sy,sz);stamp.updateMatrix();
    b[zone].push([stamp.matrix.clone(),new T.Color(color)]);
  }
  const tints=[0xc899ee,0xfa8765,0xf6bb87,0x81c2b3,0xc783aa,0xf5ca83];
  const support=new T.Mesh(crag.geometry,crag.material),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  function colony(zone,prop,x,y,z,s,ry,tint){place(zone,prop,x,y,z,s,s*(.8+rand()*.31),s,ry,tint);}

  function knoll(zone,x,z,r,h){
    const base=seabed(x,z)-.13;
    const heading=rand()*TAU;
    place(zone,crag,x,base,z,r,h,r*.84,heading,0xaeb3a6);
    support.position.set(x,base,z);support.rotation.y=heading;support.scale.set(r,h,r*.84);support.updateMatrixWorld();
    for(let k=0;k<(mobile?14:20);k++){
      const a=k*2.4,rad=Math.sqrt((k+.8)/20)*r*.47;
      const px=x+Math.cos(a)*rad,pz=z+Math.sin(a)*rad;
      ray.set(new T.Vector3(px,base+h+1,pz),down);
      const top=ray.intersectObject(support,false)[0];
      const py=(top?.point.y??seabed(px,pz))-.065;
      const choices=[branch,plate,lace,fan,anemone,brain,lichen,branch,boulder,table];
      const prop=choices[k%choices.length];
      const l=(prop===branch?1.65:prop===lace?1.45:prop===table?2.0:prop===brain?1.12:.84)*(.71+rand()*.69);
      if(prop===plate||prop===lichen){
        const scale=(1.45+rand()*.75)*l;
        place(zone,prop,px,py-.09,pz,scale,scale,scale,rand()*TAU);
      }else colony(zone,prop,px,py,pz,l,rand()*TAU,tints[(k+zone*2)%tints.length]);
    }
  }
  centres.forEach((cx,zone)=>{
    // Frame a sand channel with reef spurs; no intervening wall on the camera's approach.
    const spurs=[[-5,3,5.4,2.3],[5.4,1.6,5.9,2.7],[-3.4,-3.3,4.3,1.7],[3.6,-5,4.3,2.5],[-7,-9,7,3.8],[7,-12,8,4.2],[-2,-15,6.2,3.2]];
    spurs.forEach(([x,z,r,h])=>knoll(zone,cx+x,z,r,h));
    for(let i=0;i<29;i++){
      const x=cx+(rand()-.5)*29,z=rand()*36-25;
      if(Math.abs(x-cx)<3&&z>-10)continue;
      const s=.5+rand()*2.4;place(zone,i%2?rock:crag.distant,x,seabed(x,z)-.22,z,s,s*(.21+rand()*.26),s*.9,rand()*TAU,0xabb6a6);
    }
    for(let i=0;i<(mobile?46:78);i++){
      const bank=i%2?1:-1,z=rand()*15-7,x=cx+bank*(1.9+1.55*Math.sin(z*.57)+rand()*1.5);
      const size=(.36+rand()*.63)*(zone===2?.58:1);
      place(zone,grass,x,seabed(x,z)-.035,z,size,size,size,rand()*TAU);
    }
    for(let i=0;i<16;i++){
      const a=rand()*TAU,r=15+rand()*20,x=cx+Math.cos(a)*r,z=Math.sin(a)*r-5;
      const s=7+rand()*8,bed=seabed(x,z),tall=s*(.24+rand()*.49),heading=rand()*TAU;
      // A one-sided cliff scan belongs on the far wall. Rounded outcrops
      // keep the nearer banks convincing when a swimmer turns all the way around.
      const formation=z < -16?cliff:crag.distant;
      place(zone,formation,x,bed-1.5,z,s,tall,s*.86,heading,0x78999d);
      if(formation===cliff)place(zone,crag.distant,x,bed-.65,z+s*.23,s*.69,tall*.51,s*.46,heading+.73,0x81999a);
    }
  });
  // Living colonies retain their measured proportions and underwater colour.
  for(const [shape,x,z,size,heading] of [[plate,-2.08,1.63,1.31,.86],[lichen,.62,.98,1.30,-1.13]]){
    const bed=seabed(x,z);
    place(0,crag.distant,x,bed-.15,z,size*1.13,.35,size*.93,heading,0x919381);
    place(0,shape,x,bed+.12,z,size,size*.88,size,heading);
  }
  const ship=assets.ship;ship.scale.setScalar(.65);ship.rotation.set(.075,1.02,-.16);ship.position.set(35.5,-.75,-8.7);
  ship.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.material.color.multiplyScalar(.75);waterLight(o.material,clock);}});groups[1].add(ship);makeAnchor(groups[1],clock);
  // Curved limestone buttresses meet above the blue cavern, leaving a clear central opening.
  const archStone={...crag,distant:null};
  for(let i=0;i<19;i++){
    const a=i/18*Math.PI,x=70+Math.cos(a)*8.1,y=Math.sin(a)*8.4,z=-6+Math.sin(a*3)*1.25;
    place(2,archStone,x,y-1.5,z,5.8,3.6+rand(),5.5,rand()*Math.PI,0x728990,a*.7);
  }
  for(const [source,lists] of batches)lists.forEach((items,zone)=>{
    if(!items.length)return;
    const m=new T.InstancedMesh(source.geometry,source.material,items.length);
    if(source===archStone)m.userData.overhang=true;
    items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color);});
    m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=[rock,rockB,crag,archStone,cliff,branch,table,brain].includes(source);
    groups[zone].add(m);
  });
  return groups;
}
