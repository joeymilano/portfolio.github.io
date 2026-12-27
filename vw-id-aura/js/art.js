import {contourArt} from './contour.js';

// Art, audio and the four guide colours are keyed by the same recording.
// Original cover provenance and the three ID.AURA sleeves are in ASSET-CREDITS.md.
export const records=[
  ['machina','Machina','Scott Buckley','Electronic','ember',291,['#ff8856','#ffac72','#ce5860','#ffac84']],
  ['signal','Signal to Noise','Scott Buckley','Ambient','signal',353,['#c187ff','#709eff','#fc69d4','#96bcff']],
  ['solstice','Solstice','Scott Buckley','Cinematic','solstice',189,['#ffbf85','#6ad0c5','#fc8a84','#8ed1ff']],
  ['night','Night Life','HoliznaCC0','Waves of Nostalgia II','night',224,['#ef8fc2','#89d5fc','#de85ff','#81cefc']],
  ['still','Still Life','HoliznaCC0','Public Domain Lo-Fi','still',135,['#f09dba','#d29dff','#ffd385','#ae96ff']],
  ['pop','Retro Synths','HoliznaCC0','Power Pop!','pop',223,['#fd7885','#a57cff','#ff99c1','#ef7bfa']],
  // Keep existing on-device IDs and favourite indices stable. The display
  // uses the gallery's landscape photo. Cover art stays in the widget.
  ['apart','A Moment Apart','ODESZA','Forza Horizon 4 · Bass Arena','orchid',234,['#f8a597','#92c7f5','#aba8ff','#ffa890'],341471474]
].map(([id,title,artist,collection,art,duration,lights,soundcloud])=>({id,title,artist,collection,art,duration,lights,soundcloud}));
const images=new Map();
export function imageFor(src){
  if(!src||typeof Image==='undefined')return null;
  if(!images.has(src)){
    const img=new Image();img.src=src;images.set(src,img);
  }
  const img=images.get(src);return img.complete&&img.naturalWidth?img:null;
}
export function plate(key){return key==='contour'?contourArt():imageFor('assets/mood/'+key+'.jpg');}
export function albumArt(i){return records[i]?plate(records[i].art):null;}
export function cropArt(c,img,x,y,w,h,r=0,focus=.5){
  if(!img)return false;
  const scale=Math.max(w/img.width,h/img.height),sw=w/scale,sh=h/scale;
  c.save();
  if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.clip();}
  c.drawImage(img,(img.width-sw)*.5,(img.height-sh)*focus,sw,sh,x,y,w,h);
  c.restore();return true;
}
export function preloadArt(){
  const art=new Set([...records.map(t=>t.art),'dune','jade','orchid','motion']);
  return Promise.all([...art].map(k=>{
    plate(k);return images.get('assets/mood/'+k+'.jpg')?.decode().catch(()=>{});
  }));
}
