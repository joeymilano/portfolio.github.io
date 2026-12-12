// Only the sixteen-by-sixteen palette indices persist, never user HTML or URLs.
export const colours=['#f6f0dc','#262238','#c84d49','#ff9160','#ffd26b','#fffdf9','#8cd2be','#366f74','#679be2','#544895','#db8fbd','#946049'];
const key='studio-pixel-print-v1';
export const validPrint=s=>typeof s==='string'&&/^[0-9ab]{256}$/.test(s);
export function readPrint(){
 try{const value=localStorage.getItem(key);return validPrint(value)?value:null;}catch{return null;}
}
export function storePrint(value){
 if(value!==null&&!validPrint(value))return false;
 try{
  if(value===null)localStorage.removeItem(key);
  else localStorage.setItem(key,value);
  return true;
 }catch{return false;}
}
export function drawCells(ctx,value,x,y,pitch){
 for(let i=0;i<256;i++){
  ctx.fillStyle=colours[parseInt(value[i],16)];
  ctx.fillRect(x+i%16*pitch,y+Math.floor(i/16)*pitch,pitch,pitch);
 }
}
