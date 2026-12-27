import {records,cropArt,albumArt} from './art.js';
import {peaks} from './peaks.js';
const elapsed=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
function wave(p,x,y,w,h,ink,tint){
  const {rect,audio,area}=p;
  const bins=peaks[audio.record.id];
  if(!bins){
    // The embedded player supplies time, never raw samples. Use a ruled
    // timeline with major ticks every half-minute for the external track.
    const seconds=audio.duration;
    rect(x,y-1.5,w,3,ink+'44',2);
    rect(x,y-1.5,w*audio.progress,3,tint,2);
    for(let i=0;i<=seconds;i+=5){
      const half=i%30===0?13:5;
      rect(x+w*i/seconds,y-half,2,2*half,i/seconds<=audio.progress?tint:ink+'99',1);
    }
  }else bins.forEach((v,i)=>{
    const span=w/bins.length;
    const height=Math.max(2,h*v/255);
    rect(x+i*span,y-height*.5,Math.max(1,span*.62),height,i/bins.length<=audio.progress?tint:ink+'66',1.5);
  });
  rect(x+w*audio.progress-2,y-h*.54,4,h*1.08,tint,2);
  area('seek','Playback position',x,y-h/2-8,w,h+16,audio.progress,'range');
}
// Pull the primary and secondary light-guide colours from each recording.
// Keep the waveform contrast stable across covers and the daylight finish.
function well(p,x,y,w,h){
  const {c,rect,audio}=p;
  const [a,b]=audio.record.lights;
  c.save();c.beginPath();c.roundRect(x,y,w,h,16);c.clip();
  rect(x,y,w,h,'#090f18');
  const g=c.createRadialGradient(x+w*.21,y+h*.26,0,x+w*.21,y+h*.26,w*.65);
  g.addColorStop(0,a+'90');g.addColorStop(.53,a+'34');g.addColorStop(1,a+'00');
  rect(x,y,w,h,g);
  const rim=c.createLinearGradient(x+w*.52,y+h,x+w,y);
  rim.addColorStop(0,b+'00');rim.addColorStop(1,b+'38');
  rect(x,y,w,h,rim);
  c.restore();
}
function transport(p,x,y,w,r,compact=false){
  const {audio,icon,area,rect}=p;
  const color=audio.record.lights[1];
  function ctl(id,name,g,cx,diam,active=false){
    const main=id==='play';
    if(main)rect(cx-diam/2,y-diam/2,diam,diam,'#f9fbff',diam/2);
    icon(g,cx+(main&&!audio.playing?2:0),y,main?diam*.54:diam*.55,main?'#0d1725':active?color:'#fffef9');
    const d=Math.max(diam,56);
    area(id,name,cx-d/2,y-d/2,d,d,undefined,'button',active);
  }
  ctl('play',audio.playing?'Pause':'Play',audio.playing?'pause':'play',x+w*.5,r,audio.playing);
  const dx=compact ? .258 : .237;
  ctl('previous','Previous track','skip-back',x+w*(.5-dx),r*.85);
  ctl('next','Next track','skip-forward',x+w*(.5+dx),r*.85);
  if(!compact){
    ctl('shuffle','Shuffle queue','auto-shuffle',x+19,58,audio.shuffle);
    ctl('repeat','Repeat current track',audio.repeat?'auto-repeat-once':'auto-repeat',x+w-19,58,audio.repeat);
  }
}
export function drawPlayer(p){
  const {c,s,audio,rect,icon,text,area,portrait:m,ink,muted,accent,chip,x,y,w,h}=p;
  const a=audio.record,liked=audio.liked.includes(audio.index),clr=a.lights[1];
  const span=m?w:Math.floor(w*.657),cardH=m?428:h-70;
  const d=m?202:302,X=x+21,Y=y+21,tx=X+d+(m?20:30),tw=x+span-tx-26;
  well(p,x,y,span,cardH);
  const slide=audio.transition&&!s.reducedMotion?Math.max(0,1-(performance.now()-audio.transition)/400):0;
  c.save();c.translate(14*slide*slide,0);c.globalAlpha=1-slide*.8;
  c.shadowColor='#09030787';c.shadowBlur=16;c.shadowOffsetY=9;
  rect(X,Y,d,d,'#261d25',5);
  c.shadowBlur=0;c.shadowOffsetY=0;
  const drag=p.coverDrag||0;
  if(drag){
    const list=audio.queue.length?audio.queue:records.map((_,i)=>i);
    const i=list.indexOf(audio.index);
    const j=i<0?(drag>0?list.length-1:0):(i+(drag>0?-1:1)+list.length)%list.length;
    c.beginPath();c.roundRect(X,Y,d,d,5);c.clip();
    cropArt(c,albumArt(list[j]),X+d*(drag-Math.sign(drag)),Y,d,d,5);
  }
  cropArt(c,albumArt(audio.index),X+d*drag,Y,d,d,5);
  c.restore();
  area('play','Play or pause the record, swipe to change tracks',X,Y,d,d,undefined,'record',audio.playing);
  const col='#f8fbff';
  text(audio.error?'Audio unavailable':audio.pending?'Connecting':audio.phase==='waiting'?'Press play':audio.playing?(audio.muted||audio.volume===0?'Muted':'Now playing'):'Paused',tx,Y+19,21,audio.error?'#ffd3ab':clr,'left',600,tw-55);
  icon(liked?'auto-heart':'auto-heart-outline',tx+tw-17,Y+19,36,liked?a.lights[0]:col);
  area('like',liked?'Remove from favourites':'Add to favourites',tx+tw-48,Y-9,60,58,undefined,'button',liked);
  text(a.title,tx,Y+75,m?41:47,col,'left',650,tw);
  text(a.artist,tx,Y+123,26,col,'left',600,tw);
  text(a.collection,tx,Y+165,22,'#c1d3e6','left',500,tw);
  const wx=m?X+5:tx,ww=m?span-52:tw,wy=Y+(m?239:227);
  wave(p,wx,wy,ww,56,col,clr);
  text(elapsed(audio.elapsed),wx,wy+50,19,col);
  text(elapsed(Math.round(audio.duration||a.duration)),wx+ww,wy+50,19,col,'right');
  const controlsW=m?span-98:span-235;
  transport(p,x+(span-controlsW)/2,y+cardH-64,controlsW,m?78:85);
  const cy=y+cardH+42;
  const vw=m?span-248:span*.45;
  icon(audio.muted?'auto-volume-off':'auto-volume-high',x+22,cy,34,ink);
  area('mute',audio.muted?'Unmute':'Mute',x-9,cy-(m?37:30),66,m?74:60,undefined,'button',audio.muted);
  const length=vw-142;
  rect(x+64,cy-4,length,8,chip,4);
  rect(x+64,cy-4,length*audio.volume,8,accent,4);
  rect(x+53+length*audio.volume,cy-11,22,22,ink,11);
  text(Math.round(audio.volume*100)+'%',x+vw-7,cy,20,ink,'right');
  area('volume','Music volume',x+64,cy-(m?37:30),length,m?74:60,audio.volume,'range');
  const ex=x+vw+8,ew=(span-vw-16)/2;
  const tool=(id,title,label,g,left,active,tint)=>{
    const color=active?'#061622':ink,hh=m?63:54;
    rect(left,cy-hh/2,ew,hh,active?tint:chip,7);
    if(!m)icon(g,left+29,cy,29,color);
    text(label,left+(m?ew/2:53),cy,m?23:21,color,m?'center':'left',600,ew-(m?12:62));
    area(id,title,left,cy-(m?37:28),ew,m?74:56,undefined,'button',active);
  };
  const following=audio.tones[(audio.tones.indexOf(audio.tone)+1)%audio.tones.length];
  if(a.soundcloud)tool('player','Open SoundCloud player','Player','auto-music',ex,false);
  else tool('tone:'+following,'Sound profile. Switch to '+following,audio.tone,'auto-tune',ex,audio.tone!=='Studio','#81c9ff');
  tool('albumLight','Use the album colours in the cabin','Art light','auto-ambient',ex+ew+8,s.albumLight,a.lights[0]);
  const listX=m?x:x+span+32,listY=m?y+522:y,sw=m?w:w-span-32;
  const headerH=m?55:66;
  const eq=audio.layout==='eq',covers=audio.layout==='covers';
  const side=m?84:64,tab=(sw-side*2)/2;
  for(const [i,k,label] of [[0,'all','Queue'],[1,'saved','Liked']]){
    const left=listX+i*tab,selected=!eq&&audio.savedOnly===!!i;
    text(label,left+4,listY+23,m?26:24,selected?ink:muted,'left',selected?600:500);
    if(m)text(String(i?audio.liked.length:records.length).padStart(2,'0'),left+115,listY+24,18,selected?accent:muted,'right');
    if(selected)rect(left+4,listY+47,i?64:74,3,accent,2);
    area('library:'+k,i?'Favourites':label,left,listY-(m?17:0),tab,m?72:51,undefined,'button',selected);
  }
  for(const [k,caption,g,offset,active] of [
    ['covers',covers?'Show playlist':'Browse album covers',covers?'auto-playlist-play':'auto-view-dashboard',side*1.5,covers],
    ['eq','Sound equalizer','equalizer',side*.5,eq]]){
    const mid=listX+sw-offset,d=m?63:52,base=listY+(m?17:24);
    rect(mid-d/2,base-d/2,d,d,active?accent:chip,7);
    icon(g,mid,base,m?36:30,active?p.bg:ink);
    area('layout:'+k,caption,mid-side/2,base-(m?37:30),side,m?74:60,undefined,'button',active);
  }
  if(eq)return drawSound(p,listX,listY+headerH,sw,m?228:h-headerH);
  const list=audio.queue,rows=Math.ceil(Math.max(6,list.length)/(m?2:1));
  const rh=(m?228:h-headerH)/rows,cw=m?(sw-8)/2:sw;
  if(!list.length){
    icon('auto-heart-outline',listX+sw/2,listY+headerH+74,56,accent);
    text('Tap a heart to save a track',listX+sw/2,listY+headerH+140,23,muted,'center',500,sw);
  }
  if(covers&&list.length){
    const cols=m&&list.length>6?4:m?3:2,step=sw/cols,row=(m?226:h-headerH)/Math.ceil(Math.max(6,list.length)/cols);
    list.forEach((id,i)=>{
      const left=listX+(i%cols)*step,top=listY+headerH+Math.floor(i/cols)*row;
      const tw=step-8,th=row-9,playing=id===audio.index;
      rect(left,top,tw,th,playing?accent:chip,15);
      const margin=playing?4:0;
      cropArt(c,albumArt(id),left+margin,top+margin,tw-2*margin,th-2*margin,13,.36);
      const shade=c.createLinearGradient(0,top,0,top+th);
      shade.addColorStop(0,'#0d041006');shade.addColorStop(.45,'#0d041013');shade.addColorStop(1,'#0d0410ec');
      rect(left+margin,top+margin,tw-2*margin,th-2*margin,shade,13);
      text(records[id].title,left+12,top+th-20,19,'#fffdfc','left',660,tw-25);
      if(playing){
        rect(left+11,top+10,35,35,'#1c131bbe',18);
        icon(audio.playing?'auto-volume-high':'auto-music',left+28,top+27,23,'#fff');
      }
      area('track:'+id,'Play '+records[id].title,left,top,tw,th,undefined,'button',playing);
    });
    return;
  }
  list.forEach((id,i)=>{
    const r=records[id],selected=id===audio.index;
    const aX=listX+(m?i%2:0)*(cw+8),aY=listY+headerH+(m?Math.floor(i/2):i)*rh;
    const size=rh-18;
    if(selected)rect(aX,aY,cw,rh-4,accent+'19',14);
    cropArt(c,albumArt(id),aX+8,aY+7,size,size,9);
    if(selected&&audio.playing){
      rect(aX+8,aY+7,size,size,'#0a040879',9);
      const vals=s.reducedMotion?null:audio.levels(8);
      for(let k=0;k<5;k++){
        const v=vals?.[k]??.68;
        rect(aX+8+size*.5-16+k*7,aY+rh*.5-4-12*v,4,24*v+6,'#ffffff',2);
      }
    }
    text(r.title,aX+size+22,aY+rh*.31,22,selected?accent:ink,'left',650,cw-size-(m?35:97));
    text(r.artist,aX+size+22,aY+rh*.69,17,muted,'left',500,cw-size-70);
    if(!m)text(elapsed(r.duration),aX+cw-9,aY+rh*.46,18,muted,'right');
    if(audio.liked.includes(id))icon('auto-heart',aX+cw-(m?22:73),aY+rh*(m?.68:.47),20,accent);
    area('track:'+id,'Play '+r.title,aX,aY,cw,rh-3,undefined,'button',selected);
  });
}

function drawSound(p,x,y,w,h){
  const {audio,portrait:m,rect,icon,text,area,ink,chip,accent,muted}=p;
  if(audio.record.soundcloud){
    const left=x+w/2,mid=y+h/2;
    text('SoundCloud',left,mid-63,25,ink,'center',650);
    text('EQ is available for local tracks.',left,mid-23,21,muted,'center',500,w-12);
    rect(x+8,mid+12,w-16,56,chip,15);
    text('Open player',left,mid+40,23,ink,'center',600);
    area('player','Open SoundCloud player',x+8,mid+12,w-16,56);
    return;
  }
  const bars=audio.levels(35);
  if(!m){
    rect(x,y+3,w,78,chip,18);
    text(audio.tone,x+17,y+42,23,ink,'left',650);
    if(bars&&!p.s.reducedMotion){
      bars.forEach((v,i)=>rect(x+130+i*6.45,y+66-v*48,4,3+v*48,accent,2));
    }else text('Stereo',x+w-18,y+42,21,muted,'right',600);
  }
  const bands=[...audio.bands,Math.round(audio.pan*100)];
  const tw=m?(w-24)/2:w,step=m?81:74;
  bands.forEach((value,i)=>{
    const left=x+(m&&i%2?tw+24:0),top=y+(m?Math.floor(i/2)*step:95+i*step);
    const balance=i===3,max=balance?100:6;
    const str=balance?(value===0?'Centre':(value<0?'L  ':'R  ')+Math.abs(value)+'%'):(value>0?'+':'')+value+' dB';
    const f=.5+value/(2*max),line=tw-24,tx=left+12,ty=top+51;
    text(['Bass','Midrange','Treble','Balance'][i],left+2,top+15,22,ink,'left',620);
    text(str,left+tw,top+15,20,muted,'right',550);
    rect(tx,ty-3,line,6,chip,3);
    rect(tx+line*Math.min(f,.5),ty-3,line*Math.abs(f-.5),6,accent,3);
    rect(tx+line*.5-1,ty-9,2,18,muted,1);
    rect(tx+line*f-11,ty-12,23,24,accent,12);
    area('eq:'+(balance?'pan':i),['Bass','Midrange','Treble','Stereo balance'][i],tx,ty-29,line,58,f,'range');
  });
  const by=y+h-53;
  rect(x,by,w,53,chip,27);
  icon('auto-rotate',x+w/2-83,by+27,25,ink);
  text('Reset sound',x+w/2+17,by+27,22,ink,'center',600);
  area('resetSound','Reset sound',x,by,w,53);
}
