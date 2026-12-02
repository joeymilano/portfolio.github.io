import * as T from 'three';

// The gap between the floating shelves and the window is 1.07 m wide.
// The full tank footprint rests on its own cabinet against the rear wall.
export function createReefTank(scene) {
  const tank=new T.Group();
  tank.name='reef_display';tank.position.set(.078,-.004,-2.07);scene.add(tank);
  const mat=(color,roughness=.6,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const wood=document.createElement('canvas');wood.width=192;wood.height=384;
  const ctx=wood.getContext('2d'),grain=ctx.createImageData(wood.width,wood.height);
  for(let y=0;y<wood.height;y++)for(let x=0;x<wood.width;x++){
    const vein=x+.9*Math.sin(y*.023+x*.058)+1.8*Math.sin(y*.008+x*.13);
    const tone=7*Math.sin(vein*.29)+3*Math.cos(vein*2.3)+1.7*Math.sin(x*4.1+y*.32);
    const i=4*(y*wood.width+x);grain.data[i]=98+tone;grain.data[i+1]=69+tone*.8;
    grain.data[i+2]=49+tone*.64;grain.data[i+3]=255;
  }
  ctx.putImageData(grain,0,0);const veneer=new T.CanvasTexture(wood);veneer.colorSpace=T.SRGBColorSpace;
  const oak=mat(0xaf9a84),walnut=mat(0x988070),trim=mat(0x222b2c,.39,.48),sand=mat(0x98886f);
  oak.map=walnut.map=veneer;
  const glass=new T.MeshPhysicalMaterial({color:0x96d5d2,roughness:.08,metalness:.13,transparent:true,opacity:.13,depthWrite:false});
  const seam=new T.MeshBasicMaterial({color:0x90c2ba,transparent:true,opacity:.46});
  function mesh(name,geometry,material,x,y,z){
    const m=new T.Mesh(geometry,material);m.name=name;m.position.set(x,y,z);tank.add(m);m.userData.item='aquarium';return m;
  }
  const box=(name,w,h,d,x,y,z,material)=>mesh(name,new T.BoxGeometry(w,h,d),material,x,y,z);
  box('recessed plinth',.84,.075,.39,0,.0375,0,trim);
  const cabinet=box('walnut aquarium cabinet',.956,1.015,.51,0,.5825,0,walnut);cabinet.castShadow=cabinet.receiveShadow=true;
  for(const side of [-1,1]){
    box('flush door',.465,.964,.016,side*.235,.573,.259,oak);
    box('inset pull',.12,.009,.005,side*.112,.999,.269,trim);
  }
  box('cabinet top',.97,.026,.54,0,1.103,0,oak);
  box('leveling mat',.934,.013,.496,0,1.1225,0,trim);
  const base=1.129,w=.932,h=.51,d=.494;
  box('substrate',w-.02,.046,d-.018,0,base+.023,0,sand);
  const backing=new T.MeshBasicMaterial({color:0x39727c});
  const tex=new T.TextureLoader().load('/explore/assets/reef/tank.webp',()=>{
    tex.colorSpace=T.SRGBColorSpace;backing.map=tex;backing.color.set(0x77b1b3);backing.needsUpdate=true;
  });
  box('back pane',w,h,.008,0,base+h/2,-d/2,backing);
  for(const side of [-1,1]){
    box('side pane',.006,h,d,side*w/2,base+h/2,0,glass);
    box('polished edge',.005,h,.005,side*w/2,base+h/2,d/2,seam);
    box('lamp riser',.012,.105,.013,side*.36,base+h+.036,-.011,trim);
  }
  box('waterline',w-.012,.003,d-.012,0,base+h-.023,0,glass);
  box('front pane',w,h,.005,0,base+h/2,d/2,glass);
  box('light housing',.80,.022,.069,0,base+h+.091,0,trim);
  box('light strip',.78,.004,.054,0,base+h+.079,0,new T.MeshBasicMaterial({color:0xc7fff5}));
  const stone=new T.IcosahedronGeometry(1,1),rock=mat(0x374d46);
  for(let i=0;i<14;i++){
    const side=i%2?-1:1,f=(i%7)/7;
    const m=mesh('reef rock',stone,rock,side*(.19+f*.22),base+.048,.04+Math.cos(i*1.7)*.098);
    m.scale.set(.096,.055+.074*Math.sin(f*Math.PI),.067);m.rotation.set(i*.7,i*.95,side*.23);
  }
  const stem=new T.CylinderGeometry(.008,.014,1,6),coral=mat(0x9b5b44);
  for(let i=0;i<22;i++){
    const s=i%2?-1:1,height=.05+.082*(.5+.5*Math.cos(i*3.7));
    const m=mesh('branch coral',stem,coral,s*(.25+.085*Math.sin(i*1.4)),base+.11+height*.48,-.01+.06*Math.cos(i));
    m.scale.y=height;m.rotation.z=Math.sin(i*2.1)*.64;
  }
  const fish=[],body=new T.SphereGeometry(1,16,10),tail=new T.ConeGeometry(1,1,3);
  for(const [i,color] of [0xff943d,0x365eb9,0xfad354,0xfea469].entries()){
    const group=new T.Group(),paint=mat(color,.45),b=new T.Mesh(body,paint),fin=new T.Mesh(tail,paint);
    b.scale.set(.044,.022,.013);fin.rotation.z=Math.PI/2;fin.position.x=-.047;fin.scale.set(.018,.025,.006);
    b.userData.item=fin.userData.item='aquarium';group.add(b,fin);tank.add(group);fish.push(group);
  }
  return {anchor:tank.localToWorld(new T.Vector3(0,base+h*.53,d*.5)).toArray(),update(time){
    fish.forEach((f,i)=>{
      const phase=time*.43+i*2.2;
      f.position.set(.29*Math.sin(phase),base+.24+.088*Math.cos(phase*1.7+i),.05+.079*Math.cos(phase));
      f.rotation.y=Math.atan2(.079*Math.sin(phase),.29*Math.cos(phase));
    });
  }};
}
