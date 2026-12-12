// Two continuous rockers mounted below the centre display. Dimensions are
// millimetres in the panel frame. The pivot, grip and legends move as one.
import * as THREE from 'three';

function roundRect(w,h,r){
  const s=new THREE.Shape(),x=w/2-r,y=h/2-r;
  for(const [i,a,b] of [[0,x,y],[1,-x,y],[2,-x,-y],[3,x,-y]]){
    s.absarc(a,b,r,i*Math.PI/2,(i+1)*Math.PI/2,false);
  }
  s.closePath();return s;
}
function body(w,h,r,start,end,bevel){
  return new THREE.ExtrudeGeometry(roundRect(w,h,r),{
    depth:end-start-bevel*2,steps:1,bevelSize:bevel,bevelThickness:bevel,
    bevelSegments:5,curveSegments:10
  }).translate(0,0,start+bevel);
}
function finish(name,color,metalness,roughness,light){
  return new THREE.MeshStandardMaterial({name,color,metalness,roughness,envMapIntensity:light});
}
// A shallow concave key face with a projecting finger rest. Round the ends
// in section as well as in elevation. Surface normals follow the rolled edge.
function sweep(half,r,profile,edgeBand=-1){
  const verts=[],uv=[],index=[],highlight=[];
  const n=profile.length,steps=14;
  for(let i=0;i<=2*steps+1;i++){
    const side=i<=steps?-1:1;
    const a=side*(i<=steps?steps-i:i-steps-1)*Math.PI/(2*steps);
    for(let j=0;j<n;j++){
      const [y,z,taper=0]=profile[j];
      const x=side*(half-r-taper)+Math.sin(a)*r;
      verts.push(x,y,z-(1-Math.cos(a))*r);
      uv.push(x/(2*half)+.5,(y+6)/16);
      if(i&&j){
        const k=i*n+j;
        (j===edgeBand?highlight:index).push(k-n-1,k-1,k,k-n-1,k,k-n);
      }
    }
  }
  // Cap the two cut ends with independent normals, including the return
  // below the ledge. The edge finish shares vertices with the satin band.
  const cap=THREE.ShapeUtils.triangulateShape(profile.map(([y,z])=>new THREE.Vector2(y,z)),[]);
  for(const sign of [-1,1]){
    const base=verts.length/3;
    for(const [y,z,taper=0] of profile){
      verts.push(sign*(half-taper),y,z-r);
      uv.push(sign<0?0:1,(y+6)/16);
    }
    for(const [a,b,c] of cap)index.push(base+a,base+(sign>0?b:c),base+(sign>0?c:b));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  if(highlight.length){
    g.addGroup(0,index.length,0);g.addGroup(index.length,highlight.length,1);
  }
  g.setIndex(index.concat(highlight));g.computeVertexNormals();return g;
}
function brushed(){
  const m=finish('Pale titanium · satin',0xd3cabc,.83,.37,1.18);
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 toolP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntoolP=position;');
    shader.fragmentShader='varying vec3 toolP;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float y=toolP.y*14.+toolP.z*10.+toolP.x*.03;
      float grain=(fract(sin(floor(y)*12.9898)*4375.545)-.5)/(1.+fwidth(y));
      roughnessFactor+=grain*.13;
      diffuseColor.rgb*=1.+grain*.24;
    `);
  };
  return m;
}
// The emissive mask is mapped onto the compound face itself. It cannot
// change the silhouette, depth or specular response of the underlying metal.
function legend(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=320;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const m=finish('Smoke ceramic · light through',0x28292c,.34,.29,.54);
  m.emissiveMap=map;m.emissive.set(0xffffff);m.toneMapped=false;
  let previous;
  function write(temp,held){
    const value=temp.toFixed(1),loaded=document.fonts.check('500 148px Manrope');
    const key=value+'/'+held+'/'+loaded;
    if(key===previous)return;
    previous=key;
    ctx.fillStyle='black';ctx.fillRect(0,0,2048,320);
    ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.fillStyle='#eef0f2';ctx.font='500 148px Manrope, sans-serif';
    const w=ctx.measureText(value).width;
    ctx.fillText(value,1000,165);
    ctx.beginPath();ctx.arc(1000+w/2+37,123,17,0,Math.PI*2);
    ctx.lineWidth=10;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
    for(const d of [-1,1]){
      const x=1024+d*724;
      ctx.strokeStyle=d===held?(d>0?'#ffc6a2':'#a3d5fc'):'#bec4c9';
      ctx.lineWidth=18;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(x-72,161);ctx.lineTo(x+72,161);
      if(d>0){ctx.moveTo(x,89);ctx.lineTo(x,233);}
      ctx.stroke();
    }
    map.needsUpdate=true;
  }
  return {material:m,write};
}

export function installThermals(panel){
  const root=new THREE.Group();
  root.position.y=-.155;root.scale.setScalar(.001);
  root.name='Climatronic · floating rockers';panel.add(root);
  const satin=brushed(),polished=finish('Cut edge',0xcec7bf,.92,.2,1.35);
  const black=finish('Graphite shoulder',0x242528,.52,.36,.62);
  const carbon=finish('Elastomer seal',0x08080a,.08,.71,.28);
  const back=body(103.3,20.4,4.22,-7.6,1.46,.48);
  const top=sweep(51.2,2.4,[[-6,3.49],[-5.5,3.22],[-4,2.77],[-2,2.48],[1,2.31],[4,2.18],[6.48,2.11],[7.7,2.1,.19],[8.9,2.07,.88],[9.6,1.87,1.75],[9.94,1.59,2.56],[10.1,1.28,3.42]]);
  const grip=sweep(51.2,2.4,[[-9.47,1.53,1.8],[-9.4,4.4,1.2],[-9.28,5.76,.8],
    [-8.98,6.37,.47],[-8.46,6.71,.15],[-7.25,6.71,0],[-6.94,6.56,0],[-6.74,6.32],
    [-6.34,5.3],[-5.96,3.75],[-5.85,3.37],[-5.85,1.42]],6);
  const stem=body(99.7,3,1.24,.68,5.25,.44).translate(0,-8.05,0);
  const seatSeal=body(105,22.05,4.8,-11,-9.7,.2);
  const anchors=new Map(),arms=new Map();
  for(const [seat,dir] of [['driver',-1],['passenger',1]]){
    const pivot=new THREE.Group();
    pivot.position.x=156*dir;pivot.name=seat+' · rocker';root.add(pivot);
    const legendFace=legend();
    function add(geometry,material,name){
      const part=new THREE.Mesh(geometry,material);
      part.name=seat+' · '+name;part.userData.rocker=seat;pivot.add(part);
    }
    const well=new THREE.Mesh(seatSeal,carbon);
    well.position.x=156*dir;well.name=seat+' · seal';root.add(well);
    add(back,black,'carrier');add(top,legendFace.material,'temperature');
    add(stem,black,'support');add(grip,[satin,polished],'finger rest');
    arms.set(seat,{pivot,legendFace,held:0,at:-1,dir:0,tilt:0});
    for(const [op,x] of [['up',36.2],['down',-36.2],['roll',0]]){
      anchors.set(seat+'-'+op,{node:pivot,point:[x,2,2.28]});
    }
  }
  return {anchors,
    pick(seat,point){
      const {pivot}=arms.get(seat);
      const p=pivot.worldToLocal(point.clone());
      const op=p.x< -21?'down':p.x>21?'up':'roll';
      return {action:seat+'-'+op,direction:p.y>=2?1:-1};
    },
    hold(id,on){
      for(const [seat,a] of arms)a.held=!on?0:id===seat+'-up'?1:id===seat+'-down'?-1:0;
    },
    move(seat,direction,t,centre){
      const a=arms.get(seat);
      a.at=t;a.dir=centre?0:direction;a.tilt=centre?direction:0;
    },
    update(s,dt,instant){
      const k=instant||s.reducedMotion?1:1-Math.exp(-dt*38);
      for(const [seat,a] of arms){
        const pulse=s.climatePulse,age=pulse?.seat===seat?s.time-pulse.time:Infinity;
        const d=a.held||(age<.18?(pulse.warm?1:-1):0);
        const release=THREE.MathUtils.clamp(1-(s.time-a.at)/.18,0,1);
        const spring=a.held||release*a.dir;
        a.pivot.rotation.y+=(.026*spring-a.pivot.rotation.y)*k;
        a.pivot.rotation.x+=(-release*a.tilt*.056-a.pivot.rotation.x)*k;
        a.legendFace.material.emissiveIntensity=.57*(.32+.68*s.brightness);
        a.legendFace.write(s[seat+'Temp'],d);
      }
    }
  };
}
