// Paper Jet · a 30-second flight along the Huangpu. All art is drawn locally.
const duration=30, bestKey='joey-paper-jet-best-v1';
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

function pixels(g){
  const rect=(c,x,y,w=1,h=1)=>{
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  const disk=(c,x,y,r)=>{
    r=Math.round(r);
    for(let i=-r;i<=r;i++){
      const span=Math.round(Math.sqrt(r*r-i*i));
      rect(c,x-span,y+i,2*span+1);
    }
  };
  const glow=(c,x,y,r)=>{
    const light=g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,c);light.addColorStop(1,c.slice(0,7)+'00');
    rect(light,x-r,y-r,r*2,r*2);
  };
  return {rect,disk,glow};
}

// One low-resolution panorama per viewport. Windows, clouds and their
// reflections are painted once, not procedurally rebuilt during the flight.
function shanghai(w,h,night){
  const scene=document.createElement('canvas');
  scene.width=Math.ceil(w*1.25);scene.height=h;
  const g=scene.getContext('2d'),{rect,disk,glow}=pixels(g);
  const width=scene.width,vertical=w<h,bank=Math.round(h*.783);
  let seed=328;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const sky=g.createLinearGradient(0,0,0,bank);
  const colours=night?['#091030','#202058','#4e3989','#d2629d','#ffb78f']:['#131944','#353487','#9553a4','#ff8984','#ffce8e'];
  colours.forEach((c,i)=>sky.addColorStop([0,.33,.62,.83,1][i],c));
  rect(sky,0,0,width,h);
  for(let i=0;i<width*.39;i++){
    const x=rand()*width,y=rand()*bank*.8;
    rect(i%2?'#fbd7b494':'#f1fcff72',x,y);
    if(i%15===0){rect('#fff6e4',x-1,y,3);rect('#fff6e4',x,y-1,1,3);glow('#ffbcda5c',x,y,5);}
  }
  const sunX=Math.round(w*(vertical?.70:.76)),sunY=Math.round(h*(vertical?.535:.392)),sunR=Math.round(Math.min(w*.157,h*.154));
  glow(night?'#88b9ff5c':'#ff987794',sunX,sunY,sunR*2.25);
  const disc=g.createLinearGradient(0,sunY-sunR,0,sunY+sunR);
  disc.addColorStop(0,night?'#ecfaff':'#fff7bf');
  disc.addColorStop(1,night?'#8aaafa':'#ffa879');
  disk(disc,sunX,sunY,sunR);
  for(let j=0;j<17;j++){
    const x=j===0?sunX-sunR:rand()*width,y=j===0?sunY+sunR*.62:h*(.33+.38*rand());
    const l=(.16+.24*rand())*h;
    g.globalAlpha=.24;
    for(let i=0;i<9;i++)rect(night?'#947dc8':'#ffa6aa',x+l*rand()*.75,y-Math.floor(rand()*4)*2,l*(.14+.33*rand()),2+rand()*3);
    rect('#ffe3c2',x-l*.18,y+2,l*1.45);
    g.globalAlpha=1;
  }
  const lamp=['#ffc486','#f6899a','#72b7ff','#ffefc4','#a78ccc'];
  function blocks(y0,extent,palette,windows){
    for(let x=-3;x<width;){
      const b=5+Math.floor(rand()*13),e=Math.floor((.2+rand())*extent),c=palette[Math.floor(rand()*palette.length)];
      const y=y0-e;
      rect(c,x,y,b,e+1);
      rect(c,x+2,y-2,b-4,3);
      if(rand()<.33){rect(c,x+3,y-8,1,7);rect('#ff9a90',x+3,y-8);}
      rect('#15143748',x,y,b*.3,e);
      for(let i=x+1;i<x+b-1;i+=3){
        for(let j=y+2;j<y0-1;j+=3){
          if(rand()<windows)rect(lamp[Math.floor(rand()*5)],i,j,rand()<.2?2:1);
        }
      }
      x+=b+Math.floor(rand()*3)-1;
    }
  }
  blocks(bank,h*.125,['#974e83','#784580','#b55d85'],.07);
  blocks(bank,h*.087,['#503472','#55326b','#6c3d7d'],.19);
  // Landmark proportions are measured from the waterline.
  const u=Math.min(h/(vertical?315:242),w/150),X=vertical?.45:.655;
  g.save();g.translate(Math.round(w*X),bank);g.scale(u,u);
  const steel='#20234f',shade='#141740',neon='#ff6c94',edge='#f9b6b0',blue='#6a97ec';
  // Shanghai World Financial Center, with a trapezoidal aperture.
  for(let i=0;i<88;i++){
    const k=Math.floor((88-i)/12);
    rect(steel,34-k,-i,15+k*2);
    rect(blue,34-k,-i);
    rect('#a1c6fa',48+k,-i);
    if(i<74)rect(i%3?'#444586':'#7461af',37-k,-i,9+2*k);
    else if(i<85)rect('#d68aaa',36+(i-74)*.23,-i,11-(i-74)*.46);
  }
  // Stepped Jin Mao crown and twisting Shanghai Tower.
  rect(steel,22,-95,2,95);rect(edge,22,-96,2);
  for(let i=0;i<10;i++){
    rect(steel,12+i,-(i+1)*8,22-i*2,9);
    rect('#f9af96',12+i,-(i+1)*8,22-i*2);
    for(let x=14+i;x<33-i;x+=3)rect('#a36c9c',x,-(i+1)*8+2,1,5);
  }
  for(let i=0;i<120;i++){
    const x=51+Math.round(6*Math.sin(i*.028)),b=29-Math.floor(i*.11);
    rect(steel,x,-i,b);rect('#8385c5',x,-i);
    rect('#e592b4',x+b-1,-i);
    const fold=Math.round((.48+.33*Math.sin(i*.038))*b);
    rect(i%3?'#444886':'#7565a9',x+1,-i,fold);
    if(i%4===0)rect('#8ebdff',x+fold+2,-i,b-fold-4);
  }
  rect(blue,56,-121,15,2);rect('#ccf5ff',58,-122,10);
  // Oriental Pearl, with separate truss legs, illuminated rings and needle.
  for(let i=0;i<37;i++){
    const k=Math.floor(i*.39);
    for(const side of [-1,1]){
      rect(shade,side*k-2,i-36,5);
      rect('#ed819e',side*k-2,i-36);
    }
  }
  rect(steel,-4,-103,9,103);
  for(let i=-4;i<5;i+=4)rect('#db89ac',i,-102,1,70);
  rect(shade,-1,-132,3,45);rect(edge,0,-141,1,24);
  for(const [y,r] of [[-40,13],[-93,10],[-116,4]]){
    glow('#ff5e8e90',0,y,r*2.2);
    disk(steel,0,y,r+1);disk('#ab386e',0,y,r);
    disk('#ef678b',-r*.22,y-r*.15,r*.72);
    rect(edge,-r+2,y-3,2*r-3,2);rect(shade,-r-1,y,2*r+3,3);
    for(let i=-r;i<r;i+=3)rect('#ffbf7c',i,y+1,2);
    rect(neon,-r+2,y+5,2*r-3);
  }
  glow('#ff679e',0,-141,6);rect('#fff5bb',0,-142,1,2);
  g.restore();
  blocks(bank,h*.061,['#171838','#242149','#14173b'],.42);
  rect('#ffb988',0,bank,width);
  const river=g.createLinearGradient(0,bank,0,h);
  river.addColorStop(0,'#4b3779');river.addColorStop(1,'#0a1031');
  rect(river,0,bank+1,width,h-bank);
  for(let y=1;y<h-bank;y++){
    g.globalAlpha=.56*(1-y/(h-bank));
    g.drawImage(scene,0,bank-Math.floor(y*1.8),width,1,Math.round((rand()-.5)*6),bank+y,width,1);
    for(let j=0;j<width/17;j++){
      const x=rand()*width;
      rect(Math.abs(x-X*w)<13?neon:lamp[j%5],x,bank+y,rand()*7);
    }
  }
  g.globalAlpha=1;
  const fade=g.createLinearGradient(0,bank-6,0,h);
  fade.addColorStop(0,'#0a102c00');fade.addColorStop(1,'#070d28e0');
  rect(fade,0,bank-6,width,h-bank+6);
  return scene;
}

const glyphs={
 P:[30,17,17,30,16,16,16], A:[14,17,17,31,17,17,17], E:[31,16,16,30,16,16,31],
 R:[30,17,17,30,20,18,17], J:[31,2,2,2,2,18,12], T:[31,4,4,4,4,4,4],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],
 4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],6:[14,16,16,30,17,17,14],
 7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14]
};
function lettering(g,str,x,y,size){
  g.save();g.translate(x,y);g.transform(size,0,-size*.2,size,size,0);
  for(const [dy,color] of [[1.38,'#171332'],[.86,'#ef5b70'],[.42,'#ffab78'],[0,'#fff3d0']]){
    g.fillStyle=color;
    for(let i=0;i<str.length;i++)glyphs[str[i]]?.forEach((row,j)=>{
      for(let bit=0;bit<5;bit++)if(row&(16>>bit))g.fillRect(i*6+bit,j+dy,1.16,1.06);
    });
  }
  g.restore();
}
function plane(g,x,y,unit,pitch){
  g.save();g.translate(x,y);g.rotate(pitch);g.scale(unit,unit);
  const panel=(c,...points)=>{
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fillStyle=c;g.fill();
  };
  panel('#182550',-16,-7,20,-5,-10,11,-8,3);
  panel('#fff4d2',-16,-8,19,-5,-7,3);
  panel('#f27761',-13,-7,-10,-7,-4,1,-6,2);
  panel('#7081c9',-8,2,19,-5,-10,10);
  panel('#fffef7',-5,3,19,-5,0,7);
  panel('#f08c69',-10,10,-5,3,-4,4);
  panel('#d1d8fb',-8,2,19,-5,-4,1);
  g.restore();
}
function star(g,x,y,r){
  g.save();g.translate(x,y);g.scale(r/6,r/6);
  const {glow,rect}=pixels(g);
  glow('#ffc946aa',0,0,13);
  for(let i=-6;i<=6;i++){
    const n=[6,4,2,1,1,0,0][Math.abs(i)];
    rect(i>0?'#ffae46':'#ffdf70',-n,i,2*n+1);
  }
  rect('#fffdea',-3,0,7);rect('#fffdea',0,-3,1,7);rect('#fffdea',-1,-1,3,3);
  g.restore();
}

export function mountGame(host,{lang='en',mode='night'}={}){
  const zh=lang==='zh',strings=(cn,en)=>zh?cn:en;
  const title=strings('浦江夜航','Paper Jet'),guide=strings('按住上升，松开滑翔，30 秒内尽量多收星星。','Hold to climb, release to glide. Catch stars for 30 seconds.');
  const root=document.createElement('div'),canvas=document.createElement('canvas'),action=document.createElement('button');
  root.style.cssText='position:relative;overflow:hidden;width:100%;height:100%;isolation:isolate;user-select:none;touch-action:none;background:#101432;color:white';
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:pointer;outline:none';
  canvas.tabIndex=0;canvas.setAttribute('aria-label',title+' · '+guide);
  action.type='button';
  root.append(canvas,action);host.append(root);
  const g=canvas.getContext('2d',{alpha:false});
  const abort=new AbortController(),listen=(el,k,f)=>el.addEventListener(k,f,{signal:abort.signal});
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let w=0,h=0,scene,vertical,small,scale,raf=0,last=0,phase='ready',best=0,record=false;
  let assisted=false,elapsed=0,v=0,y=.48,chain=0,points=0,pressed=false,pointer=null,starList=[],sparks=[],trail=[];
  try{best=Math.max(0,parseInt(localStorage.getItem(bestKey),10)||0)}catch{}
  function label(text,x,y,size,color='#fff5e1',align='left',weight=600){
    g.font=weight+' '+size+'px Arial,"PingFang SC",sans-serif';g.textAlign=align;g.textBaseline='middle';
    g.fillStyle='#0c102fba';g.fillText(text,x,y+1.5);
    g.fillStyle=color;g.fillText(text,x,y);
  }
  function updateAction(){
    const playing=phase==='play',bh=clamp(.082*h,38,54);
    const tx=playing?strings('暂停','Pause'):phase==='ready'?strings('起飞','Take off'):phase==='pause'?strings('继续','Resume'):strings('再飞一次','Fly again');
    action.textContent=playing?'Ⅱ':'▶  '+tx;
    action.setAttribute('aria-label',tx);
    action.style.cssText='position:absolute;cursor:pointer;touch-action:none;white-space:pre;font:700 '+(playing?17:clamp(.028*h,14,19))+'px Arial,"PingFang SC",sans-serif;border:0;margin:0;padding:0;'+
      (playing?'right:8px;top:6px;width:42px;height:42px;background:transparent;color:#fff9e0':
       'height:'+bh+'px;width:'+clamp(.266*h,132,182)+'px;left:'+(vertical?'50%':'6.5%')+';top:'+(vertical?'85%':'89%')+';transform:translate('+(vertical?'-50%':'0')+',-50%);background:#ffdb82;color:#23173b;box-shadow:inset 0 3px #fff3bd,0 4px #d36952,0 7px #11122e;border-radius:4px');
  }
  const speed=()=>vertical?.43:.325;
  const planeX=()=>vertical?.214:.23;
  function draw(){
    if(!w||!h)return;
    g.imageSmoothingEnabled=false;
    g.drawImage(scene,-Math.floor(w*elapsed/duration*.21),0,Math.round(scene.width/scale),h);
    const r=clamp(Math.min(w,h)*.024,9,17),pad=vertical?18:.065*w;
    const textSize=clamp(.027*h,13,18),top=small?22:Math.max(29,h*.074);
    if(phase==='ready'){
      label(strings('上海   /   浦江夜航','SHANGHAI   /   NIGHT FLIGHT'),pad,top,textSize*.85,'#ffce9a');
      label(strings('最佳  ','BEST  ')+best,w-pad,top,textSize*.86,'#fff4d3','right');
      const s=Math.min(w*(vertical?.868:.54)/54,h*.023);
      lettering(g,'PAPER JET',pad,h*(vertical?.14:.16),s);
      const yy=h*(vertical?.344:.53),xx=planeX()*w;
      for(let i=1;i<45;i++){
        const a=i/44;
        g.globalAlpha=1-a;
        g.fillStyle='#ffe8bd';
        g.fillRect(xx-(i*3+19)*r*.17,yy+Math.sin(a*5)*r*.84+r*.4,r*.26,r*.145);
      }
      g.globalAlpha=1;
      plane(g,xx,yy,r*.185,-.13);
      for(let i=0;i<3;i++)star(g,w*((vertical?.415:.365)+i*(vertical?.135:.072)),yy-r*(1+Math.sin(i*.91)*1.5),r*.92);
    }else if(phase==='play'){
      const xx=planeX()*w;
      if(!still.matches){
        // Sparse glints break up the reflections without repainting the skyline.
        for(let i=0;i<40;i++){
          const level=.5+.5*Math.sin(3.8*elapsed+i*3.79);
          g.globalAlpha=.4*level;
          g.fillStyle=i%3?'#ffcd96':'#a7ddff';
          g.fillRect(w*((i*.371)%1),h*(.797+.082*((i*.271)%1)),r*(.2+level*.65),2);
        }
        g.globalAlpha=1;
      }
      for(const bit of trail){
        const life=1-bit.age/.63;
        g.globalAlpha=life*.88;g.fillStyle=bit.c;
        g.fillRect(xx-bit.age*w*speed()-r,bit.y*h,r*.36*life+1,r*.23*life+1);
      }
      g.globalAlpha=1;
      for(const s of starList){
        const x=xx+(s.at-elapsed)*w*speed();
        if(s.gone||x>w+r||x<-r)continue;
        star(g,x,s.y*h,r*(1+.085*Math.cos(7*elapsed+s.at)));
      }
      plane(g,xx,y*h,r*.108,v*.66+.12);
      for(const bit of sparks){
        g.globalAlpha=Math.max(0,1-bit.age/.52);
        if(bit.text)label(bit.text,bit.x,bit.y,textSize*1.16,'#fff7ad','center',800);
        else{g.fillStyle=bit.c;g.fillRect(bit.x,bit.y,bit.size,bit.size);}
      }
      g.globalAlpha=1;
      const left=vertical?18:30,mid=vertical?w*.46:w*.5;
      star(g,left,top,r*.78);
      label(String(points),left+r*1.44,top,textSize*1.33,'#ffedaf','left',800);
      if(chain>=4)label('×'+Math.min(3,1+Math.floor(chain/4)),left+r*1.44,top+textSize*1.3,textSize,'#ffb389');
      const length=Math.min(w*.25,212),start=mid-length*.5;
      g.fillStyle='#fef0d333';g.fillRect(start,top-2,length,4);
      g.fillStyle=elapsed>25?'#ff936c':'#ffdfa3';g.fillRect(start,top-2,length*(1-elapsed/duration),4);
      label(Math.ceil(duration-elapsed)+'s',start+length+10,top,textSize);
      if(elapsed<3){
        label(strings('按住上升   ·   松开滑翔','Hold to climb   ·   Release to glide'),w*.5,h*.916,textSize,'#fff6d7','center');
      }
      return;
    }else{
      g.fillStyle='#0a103363';g.fillRect(0,0,w,h);
      const headline=phase==='pause'?strings('已暂停','Paused'):record?strings('新纪录！','New best!'):strings('夜航结束','Flight complete');
      label(headline,pad,h*.198,textSize*1.35,'#ffe9ac');
      const s=Math.min(w*.024,h*.028);
      lettering(g,String(points).padStart(3,'0'),pad,h*.286,s);
      label(strings('最佳  ','BEST  ')+best,pad,h*.59,textSize*1.16);
    }
    const hint=strings('按住上升，松开滑翔  ·  30 秒收集星光',vertical?'Hold ↑  Release ↓  ·  Catch stars in 30s':'Hold to climb, release to glide  ·  Catch stars in 30s');
    label(hint,vertical?w/2:pad+clamp(.266*h,132,182)+w*.03,h*(vertical?.94:.89),Math.min(textSize,vertical?w/23:w/39),'#fff2df',vertical?'center':'left');
  }
  function resize(){
    const width=root.clientWidth,height=root.clientHeight;
    if(!width||!height||w===width&&h===height)return;
    w=width;h=height;vertical=w<h*1.02;small=h<400;
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1850000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    scale=Math.min(1,(vertical?290:238)/h);
    scene=shanghai(Math.ceil(w*scale),Math.ceil(h*scale),mode==='night');
    sparks=[];updateAction();draw();
  }
  function collect(s){
    s.gone=true;chain++;
    const bonus=10*Math.min(3,1+Math.floor(chain/4));
    points+=bonus;
    const x=planeX()*w,y=s.y*h;
    sparks.push({x,y:y-14,vx:0,vy:-74,age:0,text:'+'+bonus});
    if(still.matches)return;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      sparks.push({x,y,vx:Math.cos(a)*104,vy:Math.sin(a)*104,size:2+i%4,age:0,c:i%2?'#fff6b7':'#ffbb65'});
    }
  }
  function step(dt){
    elapsed=Math.min(duration,elapsed+dt);
    if(pressed&&elapsed>.12)assisted=false;
    v=assisted&&elapsed<1.32?0:clamp(v+((pressed?-2.48:1.43)-v*2.15)*dt,-.57,.56);
    y+=v*dt;
    if(y<.148||y>.833){y=clamp(y,.148,.833);v*=-.21;}
    const radius=clamp(Math.min(w,h)*.024,9,17);
    for(const s of starList){
      const dx=(s.at-elapsed)*speed()*w;
      if(dx>w+radius)break;
      if(s.gone)continue;
      if(Math.abs(dx)<radius*2.6&&Math.abs(s.y-y)<.067+radius*.73/h)collect(s);
      else if(dx<-radius*2.6){s.gone=true;chain=0;}
    }
    for(const bit of sparks){bit.age+=dt;bit.x+=bit.vx*dt;bit.y+=bit.vy*dt;}
    sparks=sparks.filter(bit=>bit.age<.52);
    for(const bit of trail)bit.age+=dt;
    if(!trail.length||trail[trail.length-1].age>.024)trail.push({age:0,y,c:pressed?'#ffd487':'#d3e1fc'});
    if(trail[0].age>.63)trail.shift();
  }
  function frame(now){
    raf=0;
    if(phase!=='play')return;
    let dt=Math.min(.1,(now-last)/1000);last=now;
    while(dt>0){const stepTime=Math.min(1/90,dt);step(stepTime);dt-=stepTime;}
    if(elapsed>=duration){
      phase='end';pressed=false;record=points>best;
      if(record){best=points;try{localStorage.setItem(bestKey,String(best))}catch{}}
      updateAction();
      canvas.setAttribute('aria-label',title+' · '+points+' · '+strings('最佳 ','Best ')+best);
    }else raf=requestAnimationFrame(frame);
    draw();
  }
  function fly(lift=true){
    const first=phase==='ready'||phase==='end';
    if(phase!=='play'){
      if(phase!=='pause'){
        elapsed=v=points=chain=0;assisted=true;y=.49;starList=[];sparks=[];trail=[];
        for(let at=1.35;at<duration-.13;at+=.56-.005*at){
          const t=at-1.35;
          starList.push({at,y:.483-.205*Math.sin(t*1.09)-.079*Math.sin(t*1.87)});
        }
      }
      phase='play';last=performance.now();updateAction();
      canvas.setAttribute('aria-label',title+' · '+guide);canvas.focus({preventScroll:true});
      raf=requestAnimationFrame(frame);
    }
    if(lift&&!pressed){
      pressed=true;
      if(!first){assisted=false;v=Math.min(v-.23,-.25);}
    }
  }
  function pause(){
    if(phase!=='play')return;
    phase='pause';pressed=false;pointer=null;cancelAnimationFrame(raf);updateAction();draw();
  }
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();canvas.focus({preventScroll:true});pointer=e.pointerId;canvas.setPointerCapture(pointer);fly();
  });
  const release=e=>{if(e.pointerId===pointer){pressed=false;pointer=null;}};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,event,release);
  listen(action,'click',()=>{
    if(phase==='play')pause();
    else fly(false);
  });
  listen(root,'keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.target===action){if(e.code==='Space'||e.code==='Enter')e.stopPropagation();return;}
    if(!['Space','ArrowUp','KeyW','Enter','KeyP'].includes(e.code))return;
    e.preventDefault();e.stopPropagation();if(e.repeat)return;
    if(e.code==='KeyP'){if(phase==='play')pause();else if(phase==='pause')fly(false);}
    else fly();
  });
  listen(root,'keyup',e=>{if(['Space','ArrowUp','KeyW','Enter'].includes(e.code))pressed=false;});
  listen(canvas,'blur',()=>{pressed=false;});
  listen(window,'blur',pause);
  listen(document,'visibilitychange',()=>{if(document.hidden)pause();});
  const size=new ResizeObserver(resize);size.observe(root);
  resize();canvas.focus({preventScroll:true});
  return ()=>{abort.abort();cancelAnimationFrame(raf);size.disconnect();root.remove();};
}
