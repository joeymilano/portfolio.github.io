// Source rectangles are in original WebP pixels. Keep the alpha gutters out
// of neighbouring sprites; landscape washes feather into the paper at edges.
const entries={
 lacquer:{
  silk:[0,50,1536,224],goldLine:[0,293,1536,236],
  inkBand:[0,535,1536,224],bristles:[0,768,1536,256]
 },
 groves:{
  willow:[0,0,561,510],reeds:[572,0,550,501],bough:[0,513,560,456],
  grove:[564,511,558,461],pine:[0,975,576,354],crag:[580,1018,542,383]
 },
 journey:{
  ferry:[0,80,600,316],bridge:[613,0,641,408],pavilion:[0,408,625,430],
  cane:[627,410,627,410],grave:[0,849,613,405],temple:[614,828,640,426]
 },
 details:{
  traveller:[35,0,348,424],swallows:[425,13,401,387],wings:[650,62,171,129],
  leaf:[965,71,192,327],sprig:[852,38,162,303],
  ripple:[4,595,412,90],water:[420,473,412,343],powder:[834,467,420,318],
  foot:[10,1027,393,85],sumi:[425,929,389,264],mist:[826,891,428,334],
 },
 weather:{
  shower:[35,173,664,126],rain:[797,187,655,111],
  flake:[54,508,242,239],snow:[421,606,157,160],spray:[797,660,337,211]
 },
 brushwork:{
  rising:[7,5,751,375],falling:[770,3,762,392],
  point:[2,385,756,283],wake:[771,403,761,255],
  gale:[6,670,752,349],ice:[771,668,759,351]
 },
 steel:{
  jian:[14,12,1512,146],shaft:[15,202,1508,135],
  thrust:[8,342,1518,150],silver:[7,516,1511,126],
  sweep:[21,659,834,354],flash:[859,649,670,373]
 }
};
export const sheets=Object.keys(entries);
export const sprites=Object.fromEntries(sheets.flatMap(sheet=>
 Object.entries(entries[sheet]).map(([key,rect])=>[key,{sheet,rect}])));
const tiles=new WeakMap();
function tile(image,key,mode){
 const {sheet,rect}=sprites[key];
 const [x,y,w,h]=rect;
 const scenery=sheet==='groves'||sheet==='journey'||key==='traveller'||key==='cane';
 // Only the natural scenery changes tone. Steel, water and sparks retain
 // their highlights against both the white paper and the indigo sky.
 const grade=scenery?mode:0;
 const id=key+grade;
 let map=tiles.get(image);
 if(!map){map=new Map();tiles.set(image,map)}
 if(map.has(id))return map.get(id);
 const surface=document.createElement('canvas');
 // Grade the cached crop, including its alpha feather, instead of reading
 // and decoding the entire landscape sheet again when the style changes.
 if(grade){
  const base=tile(image,key,0);
  surface.width=base.width;surface.height=base.height;
  const g=surface.getContext('2d',{willReadFrequently:true});
  g.drawImage(base,0,0);
  const data=g.getImageData(0,0,base.width,base.height),p=data.data;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3])continue;
   const l=(p[i]*.27+p[i+1]*.62+p[i+2]*.11)/255;
   if(grade===2){
    const k=l*l;
    p[i]=3+k*88;p[i+1]=10+k*131;p[i+2]=17+k*136;
   }else{
    p[i]=21+l*220;p[i+1]=22+l*211;p[i+2]=21+l*190;
   }
  }
  g.putImageData(data,0,0);
  map.set(id,surface);return surface;
 }
 // Filter the large sheets once before rotating tiny particles and blades.
 // Repeated two-to-one reductions preserve the hairline silver edge.
 surface.width=w;surface.height=h;
 const g=surface.getContext('2d');
 g.drawImage(image,x,y,w,h,0,0,w,h);
 if(sheet==='journey'||sheet==='groves'||sheet==='brushwork'||key==='mist'||key==='powder'||key==='sweep'){
  const edge=sheet==='journey'?.087:.039;
  g.globalCompositeOperation='destination-in';
  for(const vertical of [false,true]){
   const fade=g.createLinearGradient(0,0,vertical?0:w,vertical?h:0);
   fade.addColorStop(0,'transparent');fade.addColorStop(edge,'black');
   fade.addColorStop(1-edge,'black');fade.addColorStop(1,'transparent');
   g.fillStyle=fade;g.fillRect(0,0,w,h);
  }
 }
 const target={goldLine:996,silk:816,inkBand:1024,bristles:1024,jian:384,shaft:600,leaf:42,sprig:64,shower:76,rain:81,
  swallows:156,wings:79,flake:32,snow:32,traveller:274,foot:308,flash:420}[key];
 let result=surface;
 if(target){
  while(result.width>target){
   const level=document.createElement('canvas');
   level.width=Math.max(target,Math.round(result.width*.5));
   level.height=Math.round(h*level.width/w);
   const down=level.getContext('2d');
   down.imageSmoothingQuality='high';
   down.drawImage(result,0,0,level.width,level.height);
   result=level;
  }
 }
 map.set(id,result);return result;
}
// Anchors are normalized to the sprite. Height may be omitted to preserve
// the painted aspect ratio. Rotation and reflection are applied by callers.
export function sprite(c,art,key,x,y,width,height,ax=.5,ay=.5,mode=0){
 const cell=tile(art[sprites[key].sheet],key,mode);
 const h=height??width*cell.height/cell.width;
 c.drawImage(cell,x-width*ax,y-h*ay,width,h);
}
