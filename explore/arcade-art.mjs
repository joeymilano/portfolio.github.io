// The cabinet and the playable round share one hand-pixelled Shanghai skyline.
// Rasterize once. The game composites its lights and viewfinder on top.
const glyphs={
 P:[30,17,17,30,16,16,16],I:[31,4,4,4,4,4,31],X:[17,17,10,4,10,17,17],
 E:[31,16,16,30,16,16,31],L:[16,16,16,16,16,16,31],F:[31,16,16,30,16,16,16],
 R:[30,17,17,30,20,18,17],A:[14,17,17,31,17,17,17],M:[17,27,21,21,17,17,17],
 N:[17,25,25,21,19,19,17],G:[15,16,16,23,17,17,15]
};
export function arcadeArt(title=true){
 const plate=document.createElement('canvas');
 plate.width=240;plate.height=144;
 const c=plate.getContext('2d');
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)};
 const disk=(x,y,r,color)=>{
  for(let i=-r;i<=r;i++){const half=Math.round(Math.sqrt(r*r-i*i));rect(x-half,y+i,half*2+1,1,color);}
 };
 let seed=103;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const sky=c.createLinearGradient(0,0,0,118);
 for(const [offset,rgb] of [[0,'#0a163a'],[.45,'#39327e'],[.75,'#b04a80'],[.93,'#ff915b'],[1,'#fecc87']])sky.addColorStop(offset,rgb);
 rect(0,0,240,144,sky);
 for(let i=0;i<95;i++)rect(random()*240,random()*76,1,1,i%4?'#818ccc':'#ffe9b0');
 for(let i=0;i<16;i++)rect(random()*240,60+random()*36,12+Math.floor(random()*34),1,'#ffd6a527');
 disk(118,98,22,'#ffe18b');
 for(let y=91;y<117;y+=4)rect(95,y,46,1,'#db626d');
 const ink='#121533';
 function blocks(depth){
  const ground=117;
  let x=-2;
  while(x<240){
   const w=5+Math.floor(random()*11),top=ground-Math.round((9+random()*37)*(depth?1:.6)*(.46+Math.abs(x-120)/165));
   const color=depth?ink:'#663565';
   rect(x,top,w,ground-top,color);rect(x+1,top-2,w-4,2,color);
   if(depth)for(let a=x+2;a<x+w-1;a+=3)for(let b=top+3;b<116;b+=4)if(random()>.56)rect(a,b,1,2,random()>.5?'#ffc887':'#7aa7df');
   x+=w+1;
  }
 }
 blocks(0);
 // The Oriental Pearl, World Financial Center and Shanghai Tower.
 rect(36,27,1,55,ink);rect(35,45,3,56,ink);
 for(const [y,r] of [[48,3],[67,7],[94,10]]){
  disk(36,y,r,ink);rect(36-r,y-1,r*2+1,2,'#ff5871');rect(36-r+2,y+2,r*2-3,1,'#74ceed');
 }
 for(let y=94;y<116;y++){
  const dx=Math.round((y-94)*.55);
  for(const side of [-1,1])rect(35+side*dx,y,3,1,ink);
 }
 rect(174,60,14,54,ink);
 for(let i=0;i<10;i++)rect(177-i*.2,63+i,8+Math.round(i*.25),1,'#b05e92');
 rect(184,76,2,32,'#53c9d9');
 for(let y=41;y<115;y++){
  const dx=Math.round(199+3*Math.sin((y-35)/21));
  rect(dx,y,11+Math.round((y-41)*.1),1,ink);rect(dx+2,y,2,1,'#74c1e6');
  if(y%3===0)rect(dx+6,y,5,1,'#6a71c4');
 }
 blocks(1);
 rect(0,116,240,28,'#23234d');rect(0,116,240,1,'#ff9365');
 for(let i=0;i<230;i++){
  const x=random()*240,y=random()*28;
  rect(x,117+y,1+Math.floor(random()*7),1,Math.abs(x-118)<12+y*.6?'#ef8758':i%2?'#834776':'#42427e');
 }
 if(title){
  function letters(text,y,color){
   for(let i=0;i<text.length;i++)glyphs[text[i]].forEach((row,j)=>{
    for(let k=0;k<5;k++)if(row&(16>>k))rect(121-text.length*9+i*18+k*3,y+j*3,3,3,color);
   });
  }
  for(const [label,y,colour] of [['PIXEL',14,'#ffe09a'],['FRAMING',39,'#fffaf1']]){
   letters(label,y+3,'#e04349');letters(label,y,colour);
  }
  for(let i=0;i<144;i+=2)rect(0,i,240,1,'#1114381f');
 }else rect(0,0,240,144,'#07132995');
 return plate;
}
