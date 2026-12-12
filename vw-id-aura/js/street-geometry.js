import {plaza} from './street-furniture.js?v=gt4k';
import * as THREE from 'three';
import {foliageGeometry} from './street-foliage.js?v=gt4k';
import {randomSequence,streetMaterials,surfaceWater} from './street-materials.js?v=gt4k';
import {roadFrame} from './route.js?v=gt4k';

function groundMesh(polygons,material,y=0){
  const vertices=[],uv=[],indices=[];
  for(const [outer,...holes] of polygons){
    const toRing=ring=>ring.map(([x,z])=>new THREE.Vector2(x,z));
    const base=vertices.length/3;
    const shell=toRing(outer),rings=holes.map(toRing);
    const triangles=THREE.ShapeUtils.triangulateShape(shell,rings);
    for(const ring of [shell,...rings])for(const {x,y:z} of ring){
      vertices.push(x,-z,0);uv.push(x/4,z/4);
    }
    for(const [a,b,c] of triangles)indices.push(base+a,base+c,base+b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  const object=new THREE.Mesh(g,material);
  object.rotation.x=-Math.PI/2;object.position.y=y;object.receiveShadow=true;
  return object;
}

// Group nearby components by material and shape. Only visible districts are
// submitted to the GPU. All dimensions are metres, colours are authored sRGB.
function builder(root){
  const types={
    box:new THREE.BoxGeometry(),
    pane:new THREE.PlaneGeometry().rotateY(Math.PI),
    post:new THREE.CylinderGeometry(.45,.5,1,9),
    crown:foliageGeometry(false),branch:foliageGeometry(true),
    twig:new THREE.CylinderGeometry(.28,.5,1,5)
  };
  const batches=new Map();
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3();
  function add(material,color,x,y,z,w,h,d,yaw=0,shape='box',pitch=0,roll=0){
    // Separate opaque structural members from fine trims. A window
    // mullion must not cause an entire district to enter the shadow pass.
    const isTree=shape==='crown'||shape==='branch';
    const shadow=!material.isMeshBasicMaterial&&(isTree||shape==='post'||shape==='twig'||
      (shape==='box'&&((h>2&&w>.72&&d>.22)||(d>.32&&w>1.6&&h>.11))));
    const cellSize=isTree?54:104;
    const cell=Math.floor((x+8)/cellSize)+':'+Math.floor((z+18)/cellSize);
    const id=cell+':'+material.id+':'+shape+':'+shadow;
    let batch=batches.get(id);
    if(!batch){
      batch={mat:material,geo:types[shape],parts:[],shadow};batches.set(id,batch);
    }
    q.setFromEuler(e.set(pitch,yaw,roll,'YXZ'));
    matrix.compose(v.set(x,y,z),q,s.set(w,h,d));
    batch.parts.push([matrix.clone(),color]);
  }
  function finish(){
    const tint=new THREE.Color();
    for(const {geo,mat,parts,shadow} of batches.values()){
      const mesh=new THREE.InstancedMesh(geo,mat,parts.length);
      mesh.userData.vegetation=geo===types.crown||geo===types.branch;
      mesh.userData.detailed=geo===types.branch;
      mesh.castShadow=shadow;
      mesh.receiveShadow=true;
      parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.set(c));});
      mesh.computeBoundingSphere();root.add(mesh);
    }
    batches.clear();
  }
  return {add,finish,high:types.branch,low:types.crown};
}

function buildArchitecture(root,blocks,add,m,rng){
  const roofs=[];
  const facade=['#a18d79','#9b9b98','#707883','#cbc9bf','#7d5545','#b9b4a8'];
  const dark=['#16293a','#243749','#202a32','#394656','#1f3443'];
  const lit=['#ffcf91','#ffd9af','#ffe7c8','#ece6d5','#b9d1de'];
  const choose=arr=>arr[Math.floor(rng()*arr.length)];
  for(const [ring,h,name,near] of blocks){
    const museum=name==='phaeno',tower=name==='Nordkopf Tower';
    const levels=Math.max(1,Math.round(h/3.6));
    const stone=museum?'#b9b9ae':tower?'#566977':choose(facade);
    const detail=near<65;
    const podium=museum?6:0;
    const height=(h-podium)/(museum?2:levels);
    roofs.push([ring,h]);
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[endX,endZ]=ring[(i+1)%ring.length];
      const length=Math.hypot(endX-x,endZ-z);
      if(length<.06)continue;
      const dx=(endX-x)/length,dz=(endZ-z)/length;
      const yaw=Math.atan2(-dz,dx);
      const segment=(mat,color,u,y,out,w,H,depth)=>{
        const pane=mat===m.glass||mat===m.glazing||mat===m.offices||depth<=.025;
        // A pane is bounded by a separate 3D metal frame. Its wall-facing
        // back and four unseen narrow side faces are not submitted.
        if(pane)out+=depth*.5;
        add(mat,color,x+u*dx+out*dz,y,z+u*dz-out*dx,w,H,depth,yaw,pane?'pane':'box');
      };
      const deep=detail&&length>3&&near<40;
      segment(m.trim,stone,length/2,(h+podium)/2,deep?-1.58:-.16,length+.01,h-podium,.32);
      if(deep){
        for(const u of [.08,length-.08])segment(m.trim,stone,u,(h+podium)/2,-.72,.18,h-podium,1.64);
        segment(m.trim,stone,length/2,h-.23,-.72,length,.53,1.64);
      }
      if(length<1.5)continue;
      segment(m.metal,'#64707a',length/2,h+.08,.015,length+.08,.16,.26);
      if(museum){
        for(let d=5;d<length;d+=19){
          add(m.trim,'#b3b3aa',x+dx*d-3*dz,3,z+dz*d+3*dx,5,6,5,0,'post');
        }
      }
      if(!detail){
        for(let row=0;row<levels;row++){
          segment(rng()<.16?m.offices:m.glass,rng()<.18?'#d5ba93':'#263544',
            length/2,row*height+height*.58,.035,length*.89,height*.54,.075);
        }
        continue;
      }
      const count=Math.max(1,Math.floor(length/(tower?1.9:museum?3.8:2.65)));
      const width=length/count;
      for(let row=0;row<(museum?2:levels);row++){
        const base=podium+row*height;
        const sill=row===0?.22:tower?.44:.82;
        const paneHeight=height-sill-(tower?.28:.48);
        const mid=base+sill+paneHeight/2;
        const inset=tower?.1:museum?.6:.29;
        segment(m.trim,stone,length/2,base+.04,.095,length+.05,.17,.44);
        if(row===0&&!museum)segment(m.metal,'#41474a',length/2,height-.06,.41,length,.16,.86);
        for(let col=0;col<count;col++){
          const u=width*(col+.5);
          const glowing=rng()<(row===0?.49:.18);
          const tint=choose(lit);
          if(deep){
            segment(m.trim,stone,u,base+sill*.5,-.63,width,sill,1.31);
            segment(m.trim,stone,u,base+height-.19,-.63,width,.45,1.32);
            segment(m.trim,stone,u-width/2,mid,-.68,inset,paneHeight+.22,1.43);
            segment(m.trim,'#313437',u,base+sill+.03,.12,width-inset,.075,.15);
          }
          if(deep&&glowing){
            segment(m.offices,tint,u,mid,-1.28,width-inset+.05,paneHeight,.05);
            segment(m.trim,'#574539',u,base+sill+.29,-1.13,width*.8,.58,.27);
            segment(m.luminous,'#ffe6c5',u,mid+paneHeight*.43,-.54,width*.64,.035,.1);
            if(rng()<.45)segment(m.trim,'#343539',u+.13,base+sill+.84,-.84,.54,.36,.075);
            segment(m.glazing,'#87a7c3',u,mid,.031,width-inset,paneHeight,.055);
          }else segment(glowing?m.offices:m.glass,glowing?tint:choose(dark),
            u,mid,.031,width-inset,paneHeight,.07);
          segment(m.metal,'#393e40',u,mid,.11,.05,paneHeight,.12);
          if(rng()<.38){
            const drop=paneHeight*(.08+.53*rng());
            segment(m.trim,'#807e76',u,mid+paneHeight/2-drop/2,.086,width-inset,drop,.02);
          }
          if(row===0&&col%4===0){
            segment(m.metal,'#5f6565',u,mid+.73,.14,width-inset,.08,.06);
            segment(m.metal,'#d1c5a1',u+.12,.98,.16,.036,.45,.04);
          }
        }
      }
      if(!museum)for(let k=0;k<=count;k++){
        segment(tower?m.metal:m.trim,tower?'#485357':stone,k*width,h/2,.07,tower?.12:.18,h,.32);
      }
    }
  }
  const positions=[];
  for(const [ring,height] of roofs){
    const pts=ring.map(([x,z])=>new THREE.Vector2(x,z));
    for(const tri of THREE.ShapeUtils.triangulateShape(pts,[])){
      for(const id of tri)positions.push(pts[id].x,height,pts[id].y);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();
  const roof=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#676f75',roughness:.86,side:THREE.DoubleSide}));
  roof.castShadow=true;root.add(roof);
}

function streetscape(data,add,m,rng){
  for(const [x,z,yaw,side] of data.lamps){
    const shift=d=>[x-Math.cos(yaw)*d*side,z+Math.sin(yaw)*d*side];
    const [u,v]=shift(1.04),[a,b]=shift(2.12);
    add(m.metal,'#44494d',x,3.76,z,.141,7.52,.141,0,'post');
    add(m.metal,'#393e43',x,.47,z,.22,.94,.22,0,'post');
    add(m.metal,'#565b5b',u,7.52,v,2.18,.085,.1,yaw);
    add(m.metal,'#404748',a,7.52,b,.73,.14,.32,yaw);
    add(m.luminous,'#ffe5bf',a,7.44,b,.63,.04,.25,yaw);
  }
  // Trunks, bifurcating branches and irregular individual crown clusters.
  for(const [x,z] of data.trees){
    const scale=.75+rng()*.46;
    add(m.trim,'#594838',x,1.87*scale,z,.3*scale,3.74*scale,.3*scale,0,'post');
    add(m.metal,'#383c37',x,.13,z,1.32,.05,1.32);
    const detailed=Math.abs(x)<104&&Math.abs(z)<56;
    const count=6+Math.floor(rng()*4);
    for(let n=0;n<count;n++){
      const a=n*2.4+rng()*.55;
      const r=(.65+rng()*.95)*scale;
      const y=scale*(4.24+rng()*2.35);
      const tint=['#556933','#849653','#617837','#88994e','#566c3d'][Math.floor(rng()*5)];
      add(m.trim,'#4c3b2c',x+r*.45*Math.sin(a),scale*3.45,z+r*.45*Math.cos(a),.13,2.68*scale,.13,a,'twig',.44);
      add(m.foliage,tint,x+r*Math.sin(a),y,z+r*Math.cos(a),
          scale*(2.2+rng()),scale*(2.9+rng()),scale*(2.3+rng()),a,detailed?'branch':'crown',rng()*.66);
    }
  }
}

function streetSigns(root,route,s,add,m){
  const crossing=roadFrame(route,s.crossingAt);
  function local(x,z){
    return [crossing.x+x*Math.cos(crossing.yaw)+z*Math.sin(crossing.yaw),
            crossing.z-x*Math.sin(crossing.yaw)+z*Math.cos(crossing.yaw)];
  }
  function stripe(x,z,w,d){
    const [u,v]=local(x,z);
    add(m.paint,'#dbdcd7',u,.008,v,w,.008,d,crossing.yaw);
  }
  for(let i=0;i<11;i++)stripe(-5.14+i*.805,0,.405,2.85);
  stripe(.74,3.03,4.45,.31);
  stripe(-3.6,-3.03,3.4,.31);
  // Signs are painted on solid plates supported by posts. Real 3D fixtures
  // are visible from the back and cast shadows, including in the hero orbit.
  const cv=document.createElement('canvas');cv.width=cv.height=256;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#ecece7';ctx.fillRect(0,0,256,256);
  ctx.fillStyle='#104989';ctx.fillRect(7,7,242,242);
  ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(128,28);ctx.lineTo(229,211);ctx.lineTo(27,211);ctx.fill();
  ctx.fillStyle='#182331';ctx.beginPath();ctx.arc(120,94,11,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#182331';ctx.lineWidth=10;ctx.lineCap='round';
  for(const seq of [[[122,112],[116,137],[99,175]],[[117,137],[147,174]],[[99,143],[122,113],[147,135]]]){
    ctx.beginPath();for(const p of seq)ctx.lineTo(...p);ctx.stroke();
  }
  for(let i=0;i<6;i++)ctx.fillRect(64+i*23,186,13,11);
  const texture=new THREE.CanvasTexture(cv);texture.colorSpace=THREE.SRGBColorSpace;
  const plateMat=new THREE.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffffff',emissiveIntensity:.22});
  const points=[];
  for(const side of [-1,1]){
    const [x,z]=local(side>0?3.98:-6.2,side*1.92);
    const yaw=crossing.yaw+(side>0?0:Math.PI);
    add(m.metal,'#737676',x,1.49,z,.085,2.98,.085,0,'post');
    add(m.metal,'#585d61',x,2.79,z,.77,.77,.09,yaw);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(.756,.756),plateMat);
    face.position.set(x+.049*Math.sin(yaw),2.79,z+.049*Math.cos(yaw));face.rotation.y=yaw;root.add(face);
    add(m.luminous,'#fff1cb',x,3.19,z,.77,.04,.14,yaw);
    points.push([x,z]);
    for(const dz of [-4,-2,2,4]){
      const [a,b]=local(side>0?3.76:-5.95,dz);
      add(m.metal,'#484d4f',a,.53,b,.135,1.06,.135,0,'post');
      add(m.luminous,'#ede4bc',a,.94,b,.14,.06,.14,0,'post');
    }
  }
  return points;
}

export function createStreetWorld(root,data,route,state,quality){
  const m=streetMaterials(),rng=randomSequence(),{add,finish,high,low}=builder(root);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(7800,5400),m.grounds);
  const terrainUV=ground.geometry.attributes.uv;
  for(let i=0;i<terrainUV.count;i++)terrainUV.setXY(i,terrainUV.getX(i)*390,terrainUV.getY(i)*270);
  ground.rotation.x=-Math.PI/2;ground.position.y=-.07;ground.receiveShadow=true;
  const asphalt=groundMesh(data.roads,m.asphalt);
  const pavement=groundMesh(data.walks,m.stone,.125);
  const water=groundMesh(data.water,m.water,-.035);
  root.add(ground,asphalt,pavement,water);
  // Curbs are vertical faces, including the returned edges into intersecting streets.
  for(const polygon of data.roads)for(const ring of polygon)for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    const len=Math.hypot(u-x,v-z);
    if(len<.17)continue;
    add(m.trim,'#a4a59d',(x+u)/2,.054,(z+v)/2,len+.01,.15,.16,Math.atan2(z-v,u-x));
  }
  for(let d=3;d<route.total-2;d+=8){
    if(Math.abs(d-state.crossingAt)<4.5||Math.abs(d-state.turnAt)<10)continue;
    const {x,z,yaw}=roadFrame(route,d,-1.8);
    add(m.paint,'#dfe0df',x,.007,z,.117,.008,3,yaw);
  }
  buildArchitecture(root,data.buildings,add,m,rng);
  streetscape(data,add,m,rng);
  const crossings=streetSigns(root,route,state,add,m);
  plaza(root,add,m);
  finish();
  const capture=new URLSearchParams(location.search).get('capture')==='1';
  const mirror=surfaceWater(asphalt.geometry,m.aggregate,capture||innerWidth>=1280);root.add(mirror);
  const lamps=data.lamps.map(([x,z,yaw,side])=>[x-2.12*side*Math.cos(yaw),z+2.12*side*Math.sin(yaw),7.1]);
  for(const [x,z] of crossings)lamps.push([x,z,3.3]);
  const lights=Array.from({length:4},()=>{
    const light=new THREE.PointLight('#ffdbac',0,20,2);
    root.add(light);return light;
  });
  const vegetation=root.children.filter(node=>node.userData.vegetation);
  let lastMode;
  return function update(frame,environment,time){
    m.wind.value=time;
    const compact=!capture&&(quality?.tier||document.body.dataset.quality)==='LOW';
    for(const tree of vegetation){
      const {center,radius}=tree.boundingSphere;
      const distance=Math.hypot(frame.x-center.x,frame.z-center.z);
      tree.visible=distance-radius<152;
      tree.castShadow=!compact&&distance-radius<27;
      const detailed=capture?tree.userData.detailed:!compact&&distance<55;
      tree.geometry=detailed?high:low;
    }
    if(environment!==lastMode){
      m.environment(environment);lastMode=environment;
    }
    mirror.visible=environment===2&&!compact;
    // Select the closest sources in world space, fading before reassignment.
    const nearest=[];
    for(const [x,z,y] of lamps){
      const d=Math.hypot(x-frame.x,z-frame.z);
      if(nearest.length===5&&d>=nearest[4].d)continue;
      let j=nearest.length;
      while(j>0&&d<nearest[j-1].d)j--;
      nearest.splice(j,0,{x,z,y,d});
      if(nearest.length>5)nearest.pop();
    }
    lights.forEach((light,i)=>{
      const {x,z,y,d}=nearest[i];
      light.position.set(x,y,z);
      light.intensity=(environment===1?0:y>6?128:38)*Math.min(1,(nearest[4].d-d)/7);
    });
  };
}
