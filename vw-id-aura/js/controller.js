import * as THREE from 'three';

// The encoder and the stationary face occupy the same centre as the milled
// parts in the GT cabin file. Only the knurl turns. The legend stays upright.
export function installEncoder(group,actions){
  const body=actions.filter(a=>a.node.userData.action==='volumeDial');
  if(!body.length)return;
  const centre=new THREE.Vector3(.147,.725,-.034),pivot=new THREE.Group();
  pivot.name='Audio · encoder sleeve';pivot.position.copy(centre);group.add(pivot);
  group.updateMatrixWorld(true);
  for(const a of body){
    const node=a.node;
    if(node.userData.backlight){node.visible=false;delete node.userData.legend;continue;}
    if(node.userData.materialRole==='Silk aluminium'||node.userData.materialRole==='Satin aluminium'){
      pivot.attach(node);
      a.initial.copy(node.position);
    }
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d'),map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const glass=new THREE.MeshPhysicalMaterial({color:0x090e15,metalness:.31,roughness:.38,clearcoat:.5,clearcoatRoughness:.21,
    envMapIntensity:.25,emissive:0xffffff,emissiveMap:map,emissiveIntensity:1,toneMapped:false});
  const face=new THREE.Mesh(new THREE.CircleGeometry(.03386,96),glass);
  face.name='Audio · level indicator';face.userData.action='volumeDial';
  face.position.set(.147,.75438,-.034);
  face.rotation.order='YXZ';face.rotation.set(-Math.PI/2,-Math.PI/2,0);
  group.add(face);
  const plate={node:face,initial:face.position.clone(),bridge:true};
  actions.push(plate);
  let last='',rot;
  return (s,dt,direct,tint)=>{
    const v=s.mediaVolume??.22,muted=s.mediaMuted,n=Math.round(v*100);
    const turn=-4.71*(v-.5);
    rot=direct||rot==null?turn:THREE.MathUtils.lerp(rot,turn,1-Math.exp(-dt*22));
    pivot.rotation.y=rot;
    const stamp=[n,muted,tint].join('/');
    if(last===stamp)return;
    last=stamp;
    c.save();c.fillStyle='#05080e';c.fillRect(0,0,512,512);
    c.translate(256,256);
    const hot=muted?'#ffb88a':tint;
    c.lineCap='round';
    for(let i=0;i<=40;i++){
      const a=(.75+i/40*1.5)*Math.PI;
      c.strokeStyle=!muted&&v>0&&i<=v*40?hot:'#434e5c';
      c.lineWidth=i%5===0?6:3;
      const r=i%5===0?182:198;
      c.beginPath();c.moveTo(r*Math.cos(a),r*Math.sin(a));c.lineTo(215*Math.cos(a),215*Math.sin(a));c.stroke();
    }
    if(!muted){
      const alpha=(.75+1.5*v)*Math.PI;
      c.fillStyle=hot;c.beginPath();c.arc(164*Math.cos(alpha),164*Math.sin(alpha),8,0,Math.PI*2);c.fill();
    }
    c.textAlign='center';c.textBaseline='middle';
    c.font='500 116px Manrope, sans-serif';c.fillStyle='#eff9ff';
    c.fillText(muted?'– –':n,0,-5);
    c.strokeStyle=muted?hot:'#b3c1ce';c.lineWidth=7;c.lineJoin='round';
    c.stroke(new Path2D('M-40 169L-40 147L-23 147L-4 131L-4 185L-23 169Z'));
    c.stroke(new Path2D(muted||v===0?'M14 145L38 171M38 145L14 171':'M14 146Q24 158 14 170M28 136Q48 158 28 180'));
    c.restore();map.needsUpdate=true;
  };
}
