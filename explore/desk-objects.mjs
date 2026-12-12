import * as THREE from 'three';

// Cross sections of a rounded binding, in metres. All the folded signatures
// share one indexed mesh, including the slight recess between paper sections.
function binding(width,height,depth,radius,bevel,pages=false) {
  const positions=[],normals=[],uv=[],colors=[],indices=[];
  const segments=pages?3:4, count=4*(segments+1), half=height/2;
  function ring(y,inset,ny,shade=1){
    const start=positions.length/3;
    const side=Math.sqrt(1-ny*ny);
    for(let corner=0;corner<4;corner++){
      const cx=(corner===0||corner===3?1:-1)*(width/2-radius);
      const cz=(corner<2?1:-1)*(depth/2-radius);
      for(let j=0;j<=segments;j++){
        const angle=(corner+j/segments)*Math.PI/2;
        const dx=Math.cos(angle),dz=Math.sin(angle);
        const x=cx+dx*(radius-inset), z=cz+dz*(radius-inset);
        positions.push(x,y,z);
        normals.push(dx*side,ny,dz*side);
        uv.push(x/width+.5,ny<0?.99:.5-z/depth);
        if(pages) colors.push(shade,shade,shade);
      }
    }
    if(start)for(let i=0;i<count;i++){
      const a=start+i,b=start+(i+1)%count;
      indices.push(a-count,a,b-count,b-count,a,b);
    }
  }
  ring(-half,bevel,-1);
  ring(-half+bevel*.3,bevel*.3,-.707);
  ring(-half+bevel,0,0,pages?.56:1);
  if(pages){
    for (const split of [-.28,-.04,.24]) {
      const y=height*split;
      ring(y-.0007,0,0,.84);
      ring(y,.00012,0,.53);
      ring(y+.0007,0,0,.93);
    }
  }
  ring(half-bevel,0,0,pages?.64:1);
  ring(half-bevel*.3,bevel*.3,.707);
  ring(half,bevel,1);
  const end=positions.length/3-count;
  for(let i=1;i<count-1;i++)indices.push(0,i,i+1,end,end+i+1,end+i);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  if(pages)geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  return geometry;
}

// Two small, mipmapped sheets per cover. The second packs the press depth,
// roughness and foil mask into RGB so the lettering responds to the task lamp.
function jacket(notebook) {
  const w=notebook?320:384,h=notebook?360:544;
  function sheet(surface){
    const canvas=document.createElement('canvas');
    // Keep the print legible on high-DPI displays. The surface response
    // tolerates a half-resolution mask, one quarter the texture footprint.
    const scale=surface ? .5 : 1;
    canvas.width=w*scale;canvas.height=h*scale;
    const c=canvas.getContext('2d');
    c.scale?.(scale,scale);
    const ink=(albedo,properties)=>{c.fillStyle=surface?properties:albedo};
    ink(notebook?'#153d3a':'#d6c4a6','#80c600');
    c.fillRect(0,0,w,h);
    // Warp and weft, with staggered threads to avoid a moiré at grazing angles.
    for(let i=0;i<h;i+=3){
      ink(i%2?'#1a0c0015':'#ffffea0e',i%2?'#10000022':'#ffdc0033');
      c.fillRect(0,i,w,1);
      if(i<w)c.fillRect(i,0,1,h);
    }
    ink(notebook?'#0d302e':'#293732','#70aa00');
    c.fillRect(0,0,23,h);
    ink('#00000065','#16cb00');c.fillRect(23,0,4,h);
    ink('#ffffff3b','#adc500');c.fillRect(27,0,2,h);
    if(notebook){
      ink('#ab9267','#5c8600');
      for(let y=15;y<h-12;y+=8)c.fillRect(w-11,y,2.2,4.6);
      for(let x=35;x<w-12;x+=8){
        c.fillRect(x,11,4.6,2.2);c.fillRect(x,h-12,4.6,2.2);
      }
      c.textAlign='center';
      c.font='bold 38px Georgia,serif';
      ink('#031b18','#248c00');c.fillText('WRITING',w/2,h*.48+2);
      ink('#f1ce8c','#3843b8');c.fillText('WRITING',w/2,h*.48);
      c.fillRect(w/2-22,h*.54,44,2);
    }else{
      ink('#202a25','#45b500');
      c.font='bold 58px "Helvetica Neue",Arial,sans-serif';
      c.fillText('SELECTED',47,108);
      c.font='bold 86px "Helvetica Neue",Arial,sans-serif';
      c.fillText('WORK',44,191);
      ink('#b94419','#648400');c.fillRect(48,220,60,9);
      ink('#343b33','#638500');c.fillRect(48,h-37,w-78,2);
    }
    const texture=new THREE.CanvasTexture(canvas);
    if(!surface) texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    return texture;
  }
  const relief=sheet(true);
  return new THREE.MeshStandardMaterial({
    map:sheet(false),bumpMap:relief,bumpScale:.0005,roughnessMap:relief,
    metalness:1,metalnessMap:relief,envMapIntensity:.7
  });
}

// One strip folds over the ends of the front board. The bookmark uses
// the same profile with a V cut, leaving the underside on the tabletop.
function tape(width,path){
  const vertices=[],indices=[];
  for (const [y,z,notch=0] of path){
    const i=vertices.length/3;
    vertices.push(-width/2,y,z,0,y+.00022,z-notch,width/2,y,z);
    if(i)indices.push(i-3,i,i-2,i-2,i,i+1,i-2,i+1,i-1,i-1,i+1,i+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createDeskObjects(scene, room, coverTexture) {
  room.getObjectByName('Closed_notebook')?.removeFromParent();
  const paper=new THREE.MeshStandardMaterial({color:0xeadbc2,roughness:.91,vertexColors:true});
  function build(id,width,depth,position) {
    const notebook=id==='writing',radius=notebook?.012:.006;
    const group=new THREE.Group();
    group.name=`desk_${id}`;
    group.position.set(...position);
    // Same tabletop footprint, with the binding along the long edge.
    group.rotation.y=Math.PI/2-.92;
    scene.add(group);
    function add(name,geometry,material,pos,parent=group){
      const mesh=new THREE.Mesh(geometry,material);
      mesh.name=name;
      mesh.position.set(...pos);
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData.item=id;
      parent.add(mesh);
      return mesh;
    }
    const board=binding(width,.006,depth,radius,.0024);
    const cloth=new THREE.MeshStandardMaterial({color:notebook?0x133632:0x293732,roughness:.67});
    const back=notebook?cloth:new THREE.MeshStandardMaterial({color:0xb2a287,roughness:.83});
    add(id+'_back',board,back,[0,.003,0]);
    add(id+'_pages',binding(width-.011,.019,depth-.011,radius-.002,.0007,true),paper,[0,.0155,0]);
    const spine=add(id+'_spine',binding(.031,.012,depth,.005,.004),cloth,[-width/2,.0155,0]);
    spine.rotation.z=Math.PI/2;
    const hinge=new THREE.Group();
    hinge.position.set(-width/2,.0282,0);
    group.add(hinge);
    const cover=add(id+'_cover',board,jacket(notebook),[width/2,0,0],hinge);
    if(notebook){
      // The elastic stays with the moving cover. A woven marker trails out
      // between the pages and drops to meet the desk.
      const silk=new THREE.MeshStandardMaterial({color:0xc05425,roughness:.68,side:THREE.DoubleSide});
      const d=depth/2;
      const elastic=tape(.012,[
        [-.002,-d+.003],[-.002,-d-.0005],[.001,-d-.0008],[.0035,-d+.0004],[.004,-d+.003],
        [.004,d-.003],[.0035,d-.0004],[.001,d+.0008],[-.002,d+.0005],[-.002,d-.003]
      ]);
      add('writing_elastic',elastic,silk,[width*.38,0,0],cover).castShadow=false;
      const ribbon=tape(.014,[[.014,-.013],[.014,0],[.013,.006],[.005,.017],[.001,.024],[.001,.045,.006]]);
      const bookmark=add('writing_ribbon',ribbon,silk,[width*.18,0,d]);
      bookmark.rotation.y=-.19;
      bookmark.castShadow=false;
    }else if(coverTexture){
      coverTexture.colorSpace=THREE.SRGBColorSpace;
      const ratio=coverTexture.image.width/coverTexture.image.height;
      const h=Math.min(depth*.37,width*.80/ratio);
      const photo=add('work_print',new THREE.PlaneGeometry(h*ratio,h),
        new THREE.MeshStandardMaterial({map:coverTexture,roughness:.47}),[.006,.0036,depth*.18],cover);
      photo.rotation.x=-Math.PI/2;
      photo.castShadow=false;
    }
    return {id,hinge,anchor:position.map((v,i)=>i===1?v+.035:v)};
  }
  const objects=[build('writing',.24,.27,[.72,.814,1.07]),build('work',.28,.40,[1.08,.814,1.36])];
  return {
    anchors:Object.fromEntries(objects.map(o=>[o.id,o.anchor])),
    update(selected,hovered,damping,reduced){
      for(const o of objects){
        const angle=reduced?0:selected===o.id?(o.id==='work'?.66:1.32):hovered===o.id?.12:0;
        o.hinge.rotation.z=THREE.MathUtils.lerp(o.hinge.rotation.z,angle,damping);
      }
    },
  };
}
