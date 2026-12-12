import * as T from 'three';

// ANSI stagger. Both room assets use a 15-unit keyboard, facing local +Z.
const rows=[
 [['Esc',1],...'1234567890-=', ['⌫',2]],
 [['Tab',1.5],...'QWERTYUIOP[]',['\\',1.5]],
 [['Caps',1.75],..."ASDFGHJKL;'",['Enter',2.25]],
 [['Shift',2.25],...'ZXCVBNM,./',['Shift',1.75],'↑'],
 [['Ctrl',1.25],['Alt',1.25],['Cmd',1.25],['',6.25],'Cmd','Fn','←','↓','→']
];

function legend(ctx,x,y,w,h,label){
 const mod=label.length>1||label==='⌫'||!label;
 const arrow='←↑↓→'.includes(label)&&!!label;
 ctx.fillStyle=label==='Esc'?'#c5592e':mod||arrow?'#25292b':'#363b3e';
 ctx.fillRect(x,y,w+1,h+1);
 if(!label)return;
 ctx.fillStyle='#f8f2de';
 ctx.textAlign=arrow?'center':'left';
 ctx.textBaseline='middle';
 ctx.font='500 '+(h*(arrow ? .39 : label.length>1 ? .213 : .28))+'px "Helvetica Neue", Arial, sans-serif';
 ctx.fillText(label,x+(arrow ? w*.5 : h*.235),y+h*(arrow||mod ? .5 : .392),w-h*.4);
 const digit='1234567890-='.indexOf(label);
 if(digit>=0){
  ctx.font='500 '+h*.198+'px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('!@#$%^&*()_+'[digit],x+w*.54,y+h*.39);
 }
 if(label==='F'||label==='J'){
  ctx.fillStyle='#969b9d';
  ctx.fillRect(x+w*.4,y+h*.69,w*.2,h*.033);
 }
}

export function addKeycaps(scene,room,mobile){
 // The compact GLB puts the quantization transform on an unnamed child.
 // Build in the original mesh's coordinates to keep the fingertip plane exact.
 const node=room.getObjectByName('keyboard_keys');
 const mesh=node?.isMesh?node:node?.getObjectByProperty('isMesh',true);
 if(!mesh||mesh.geometry.name==='sculpted_keycaps')return;
 mesh.geometry.computeBoundingBox();
 const {min,max}=mesh.geometry.boundingBox;
 const pitch=(max.x-min.x)/15,depth=(max.z-min.z)/5,height=max.y-min.y;
 const canvas=document.createElement('canvas'),unit=mobile?48:64;
 canvas.width=15*unit;canvas.height=5*unit;
 const ctx=canvas.getContext('2d');
 const pos=[],norm=[],uv=[],color=[],index=[];
 const steps=mobile?1:2,count=4*(steps+1),arc=[];
 for(let corner=0;corner<4;corner++){
  for(let part=0;part<=steps;part++){
   const angle=(corner+part/steps)*Math.PI/2;
   arc.push([corner===0||corner===3?1:-1,corner<2?1:-1,Math.cos(angle),Math.sin(angle)]);
  }
 }
 function vertex(x,y,z,nx,ny,nz,shade){
  pos.push(x,y,z);norm.push(nx,ny,nz);color.push(shade,shade,shade);
  uv.push((x-min.x)/(max.x-min.x),(max.z-z)/(max.z-min.z));
 }
 for(const [row,keys] of rows.entries()){
  let cursor=0;
  for(const key of keys){
   const [label,width]=Array.isArray(key)?key:[key,1];
   legend(ctx,cursor*unit,row*unit,width*unit,unit,label);
   const x=min.x+(cursor+width*.5)*pitch,z=min.z+(row+.5)*depth;
   cursor+=width;
   // Shadowed skirt, sloped sides, rolled shoulder and the lip of the dish.
   function ring(h,inset,radius,up,shade){
    const start=pos.length/3,r=radius*depth,side=Math.sqrt(1-up*up);
    const halfX=pitch*width*.5-inset*depth-r,halfZ=depth*(.5-inset)-r;
    for(const [sx,sz,dx,dz] of arc){
     vertex(x+sx*halfX+dx*r,min.y+h*height,z+sz*halfZ+dz*r,dx*side,up,dz*side,shade);
    }
    if(!h)return;
    for(let i=0;i<count;i++){
     const a=start+i,b=start+(i+1)%count;
     index.push(a-count,a,b-count,b-count,a,b);
    }
   }
   ring(0,.042,.097,.04,.22);
   ring(.77,.087,.094,.16,.76);
   ring(.95,.119,.086,.73,.94);
   ring(1,.153,.069,1,1);
   const center=pos.length/3;
   vertex(x,max.y-(label ? .047 : .008)*height,z,0,1,0,.96);
   for(let i=0;i<count;i++)index.push(center,center-count+(i+1)%count,center-count+i);
  }
 }
 // A recessed switch plate shades the gaps, using the spacebar's unprinted UV.
 const plate=pos.length/3;
 for(const [x,z] of [[min.x,min.z],[min.x,max.z],[max.x,max.z],[max.x,min.z]]){
  pos.push(x,min.y+height*.16,z);
  norm.push(0,1,0);color.push(.15,.15,.15);uv.push(.45,.1);
 }
 index.push(plate,plate+1,plate+2,plate,plate+2,plate+3);
 const geo=new T.BufferGeometry();
 geo.name='sculpted_keycaps';
 geo.setIndex(index);
 for(const [attr,values] of Object.entries({position:pos,normal:norm,color,uv})){
  geo.setAttribute(attr,new T.Float32BufferAttribute(values,attr==='uv'?2:3));
 }
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=mobile?2:4;
 const mat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.59,metalness:.01,envMapIntensity:.38});
 mesh.geometry.dispose();
 mesh.geometry=geo;
 mesh.material=mat;
}
