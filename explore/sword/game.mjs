import {inkTrace} from './ink.mjs?v=20261230-print1';
import {poses} from './motion.mjs?v=20261230-print1';
import {sheets} from './atlas.mjs?v=20261230-print1';
import {journey, retry, tick, STEP, lands, glint, brushCut} from './duel.mjs?v=20261230-print1';
import {painter,coverProof} from './paint.mjs?v=20261230-print1';
import {music} from './music.mjs?v=20261230-print1';

const keymap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyJ:'attack',KeyK:'guard',
 ArrowUp:'jump',KeyW:'jump',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyL:'dash'};
const icons={
 brush:'M9 12 19 2q4-1 3 2L12 15zM9 12q-5-1-5 4t-3 4q11 2 11-5',
 pause:'M8 5v14M16 5v14',tall:'M6 2h12v20H6zM11 19h2',wide:'M2 6h20v12H2zM18 11v2',
 clean:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M6 12h12',
 sound:'M3 10h4l5-5v14l-5-5H3z M16 9q3 3 0 6M19 6q6 6 0 12',
 mute:'M3 10h4l5-5v14l-5-5H3z M16 10l5 5M21 10l-5 5'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
const action=(name,text)=>'<button type="button" data-cmd="'+name+'">'+text+'</button>';
const asset=name=>new URL('art/'+name+'.webp'+(lands.includes(name.replace(/-tall$/,''))?'?v=20261230-print1':''),import.meta.url).href;
const forms={KeyU:[64,-112],KeyI:[164,0],KeyO:[64,112]};
const inkKeys=Object.keys(forms);
const announce=(phase,detail={})=>window.dispatchEvent(new CustomEvent('studio:game',{detail:{phase,...detail}}));
const editions=[['烟雨','Ink'],['ASCII 字拓','ASCII'],['夜渡','Night']];
const styles=['ink','type','night'],preference='sword-afar-art';
export function initialStyle(env=window){
 const direct=styles.indexOf(new URLSearchParams(env.location.search).get('art'));
 if(direct>=0)return direct;
 try{return Math.max(0,styles.indexOf(env.localStorage.getItem(preference)))}catch{return 0}
}
const places=[['江南烟雨','Rainfall'],['风起竹海','Bamboo Gale'],['雪山之巅','Snowline']];
const foes=[['渡口剑客','Ferryman'],['青衣枪客','Green Spear'],['雪山剑客','Frost Blade']];
const bosses=[['断水','River Splitter'],['长风','Long Wind'],['孤峰','Lone Peak']];

export function mountSword(host,language='zh'){
 const root=document.createElement('section'),controller=new AbortController(),{signal}=controller;
 const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal});
 const dialog=host.closest('dialog'),sounds=music();
 let lang=language,game,mode='title',art={},forced=false,clean=false,loading=false,raf=0,last=0,debt=0;
 let taughtClean=false,tip='',tipEnd=0,pending={},pressed=new Set(),touches=new Map(),ended=false,format='';
 let crossing=null,encounter,arrival=0,pen=null,usedStroke=false,toolsAt=0,guardUntil=0;
 let edition=initialStyle();
 const t=(zh,en)=>lang==='zh'?zh:en;
 const local=pair=>pair[lang==='zh'?0:1];
 const touch=matchMedia('(any-pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const find=selector=>root.querySelector(selector);
 root.className='sword-game'+(touch?' touch':'');
 root.innerHTML=`
  <div class="sw-cover">
   <div class="sw-ink"></div>
   <div class="sw-mark"><img draggable="false" fetchpriority="high" alt="仗剑天涯" src="${asset('inscription')}"><span>A SWORD AFAR</span></div>
   <div class="sw-styles" role="group">${styles.map(key=>'<button type="button" data-style="'+key+'"></button>').join('')}</div>
   <canvas class="sw-stroke" aria-hidden="true" hidden></canvas>
   <div class="sw-draw">${action('start','')}<span role="alert" hidden></span></div>
  </div>
  <div class="sw-stage" hidden><div class="sw-frame">
   <canvas tabindex="0"></canvas>
   <div class="sw-hud">
    <div class="sw-fighter"><span></span><i></i><b></b></div>
    <div class="sw-locale"></div>
    <div class="sw-enemy"><span></span><i></i></div>
    <div class="sw-tools">${['brush','sound','format','clean','pause'].map(n=>action(n,'')).join('')}</div>
    <div class="sw-hint" hidden></div>
   </div>
   ${action('restore','')}
   <div class="sw-restore-tip" aria-live="polite"></div>
   <div class="sw-touch">
    ${['left','right','jump','dash','attack','guard'].map(key=>'<button type="button" tabindex="-1" data-hold="'+key+'"></button>').join('')}
   </div>
   <button type="button" class="sw-wait" data-cmd="cross" hidden></button>
   <div class="sw-menu" hidden></div>
  </div></div>`;
 host.append(root);
 const frame=find('.sw-frame'),cover=find('.sw-cover'),stage=find('.sw-stage'),canvas=find('.sw-frame canvas'),menu=find('.sw-menu');
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const brush=painter(canvas,art,reduced);
 const painted=find('.sw-ink');
 const selector=find('.sw-styles');
 const fetching=new Map();
 function loadImage(name){
  if(art[name])return Promise.resolve();
  if(fetching.has(name))return fetching.get(name);
  async function decode(){
   const url=asset(name);
   let im=new Image();
   im.src=url;
   try{await im.decode()}catch(error){
    if(signal.aborted||!/^https?:/.test(url))throw error;
    // A new plate can reach the CDN just after its module. Retry only
    // the missing drawing, leaving the rest of the decoded cast intact.
    await new Promise(resolve=>setTimeout(resolve,320));
    if(signal.aborted)return;
    im=new Image();im.src=url+(url.includes('?')?'&':'?')+'retry=1';await im.decode();
   }
   let frame=im;
   if(poses.includes(name)&&typeof createImageBitmap==='function'){
    // A decoded bitmap lets each hand, hem and reflection reuse the same
    // pixels without decompressing a whole plate at the first sword stroke.
    try{frame=await createImageBitmap(im)}catch{}
   }
   if(signal.aborted)frame.close?.();
   else{
    art[name]=frame;
    if(loading)progress();
   }
  }
  const ready=decode().finally(()=>fetching.delete(name));
  fetching.set(name,ready);return ready;
 }
 const weather=!reduced&&typeof IntersectionObserver==='function'?Promise.all(['weather','lacquer'].map(loadImage)):null;
 const proof=coverProof(painted,art,signal,weather);
 const button=name=>find('[data-cmd="'+name+'"]');
 // Only the river must finish decoding before the first input can play.
 // Load both crops together so a rotation never depends on the network.
 const landKeys=lands.map(n=>[n,n+'-tall']);
 const peak=name=>name.startsWith('peak-');
 landKeys[2].push(...poses.filter(peak));
 const keys=[...landKeys[0],...poses.filter(k=>!peak(k)),...sheets,'foil','glance'];
 const prepare=()=>Promise.all(keys.map(loadImage));
 const later=i=>Promise.all(landKeys[i].map(loadImage));
 function progress(){
  const fraction=keys.filter(k=>art[k]).length/keys.length;
  cover.style.setProperty('--ready',Math.max(.08,fraction));
 }
 function checkCrossing(){
  const next=game.scene+1;
  if(crossing?.pending||!game.transition||landKeys[next].every(n=>art[n]))return;
  const request={pending:true};crossing=request;
  const retry=button('cross');
  retry.disabled=true;retry.hidden=false;retry.textContent=t('研墨中…','Preparing…');
  later(next).then(()=>{
   if(signal.aborted||crossing!==request)return;
   crossing=null;retry.hidden=true;last=0;
  }).catch(()=>{
   if(signal.aborted||crossing!==request)return;
   request.pending=false;
   retry.textContent=t('重试','Retry');retry.disabled=false;
  });
 }
 // The standalone page is a direct game visit. In the studio wait for
 // intent so browsing another project never fetches all the combat plates.
 let preparing=false;
 function warmCover(){
  if(preparing||loading||signal.aborted||mode!=='title'||document.hidden||navigator.connection?.saveData)return;
  preparing=true;
  prepare().then(()=>{
   if(signal.aborted||loading||mode!=='title')return;
   const tall=innerWidth/innerHeight<.93;
   canvas.width=tall?450:800;canvas.height=tall?800:450;
   brush.draw(journey(),0,edition);
  }).catch(()=>{preparing=false});
 }
 if(!dialog){
  const timer=setTimeout(warmCover,110);
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
 }else{
  listen(button('start'),'pointerenter',warmCover);
  listen(button('start'),'focus',warmCover);
 }
 const actorBar=find('.sw-fighter i'),enemyBar=find('.sw-enemy i'),charge=find('.sw-fighter b');
 const hint=find('.sw-hint'),location=find('.sw-locale'),enemyName=find('.sw-enemy span');
 const help=()=>touch?t('轻划出剑　上挑　横刺　下劈','Swipe to rise, thrust or cut'):
  t('A D 行　 W 跃　 L 闪　 J 斩　 K 守　 U 挑　 I 刺　 O 劈','A D  Move　W  Jump　L  Dash　J  Strike　K  Guard　U I O  Rise / thrust / cleave');
 function labels(){
  root.lang=lang;root.setAttribute('aria-label',t('仗剑天涯','A Sword Afar'));
  canvas.setAttribute('aria-label',root.getAttribute('aria-label')+' · '+help());
  button('start').textContent=loading?t('研墨中…','Preparing…'):t('拔剑','Draw sword');
  find('.sw-mark span').hidden=lang==='zh';
  root.dataset.edition=styles[edition];
  painted.dataset.mode=edition;
  selector.setAttribute('aria-label',t('画风','Art style'));
  for(const [i,option] of [...selector.children].entries()){
   option.textContent=local(editions[i]);
   option.setAttribute('aria-pressed',String(i===edition));
   option.title=local(editions[i])+' · B';
   option.disabled=loading;
  }
  if(mode==='title')proof(edition);
  find('.sw-draw span').hidden=true;
  find('.sw-fighter span').textContent=t('无名','Wanderer');
  const names={brush:t('切换至','Switch to ')+local(editions[(edition+1)%styles.length])+' · B',sound:sounds.on?t('静音','Mute'):t('开启声音','Sound on'),clean:t('隐藏界面 · H','Hide controls · H'),
   pause:t('暂停 · Esc','Pause · Esc')+(touch?'':'\n'+help()),format:forced?t('恢复画幅 · V','Auto fit · V'):t('竖屏构图 · V','Portrait · V'),
   restore:t('显示操作','Show controls')};
  for(const [name,label] of Object.entries(names)){
   const el=button(name);el.title=label;el.setAttribute('aria-label',label);
   if(name!=='restore')el.innerHTML=icon(name==='format'?forced?'wide':'tall':name==='sound'&&!sounds.on?'mute':name);
  }
  const names2={left:'‹',right:'›',jump:t('跃','Up'),dash:t('闪','Dash'),attack:t('斩','Cut'),guard:t('守','Guard')};
  for(const el of root.querySelectorAll('[data-hold]'))el.textContent=names2[el.dataset.hold];
 }
 function resize(){
  if(mode==='title')return;
  const w=frame.clientWidth,h=frame.clientHeight;
  if(!w||!h)return;
  const dpr=Math.min(devicePixelRatio||1,2,2100/Math.max(w,h));
  const newFormat=w/h<.93?'tall':'wide';
  if(format!==newFormat||canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
   frame.classList.toggle('tall',newFormat==='tall');
   if(format!==newFormat)release();
   format=newFormat;draw(0);
  }
 }
 const observer=new ResizeObserver(resize);observer.observe(frame);
 function release(){
  pressed.clear();touches.clear();pending={};pen=null;guardUntil=0;
  find('.sw-stroke').hidden=true;
  for(const el of root.querySelectorAll('.pressed'))el.classList.remove('pressed');
 }
 function toggleScreen(fromButton=false){
  clean=!clean;frame.classList.toggle('clean',clean);
  if(clean&&fromButton&&!taughtClean){
   const tip=find('.sw-restore-tip');
   tip.textContent=touch?t('轻触上方恢复','Tap top centre to restore'):t('H 恢复','H to restore');
   tip.classList.add('visible');taughtClean=true;
  }
  if(!clean){find('.sw-restore-tip').classList.remove('visible');canvas.focus({preventScroll:true})}
 }
 function changeFormat(){
  forced=!forced;stage.classList.toggle('portrait',forced);labels();resize();
 }
 function feedback(msg,life=1.88){tip=msg;tipEnd=game.elapsed+life}
 function text(el,val){if(el.textContent!==val)el.textContent=val}
 function hud(){
  const {scene,p,e,down,elapsed}=game;
  const boss=e.chief,road=e.phase==='wait'&&Math.abs(e.x-p.x)>455||!down&&!e.hp;
  if(!road&&e!==encounter){encounter=e;arrival=elapsed}
  frame.classList.toggle('reveal-tools',touch||elapsed<toolsAt||elapsed<2.35);
  const focus=brush.focused()||game.transition>0;
  frame.classList.toggle('binding',focus);
  frame.dataset.scene=lands[scene];frame.dataset.gate=String(game.index+1);
  if(clean)return;
  frame.classList.toggle('introduce',!focus&&!road&&elapsed-arrival<1.88);
  text(location,local(places[scene]));
  text(enemyName,road?'':local((boss?bosses:foes)[scene]));
  actorBar.style.transform='scaleX('+p.hp*.01+')';enemyBar.style.transform='scaleX('+(road?0:e.hp/e.max)+')';
  charge.style.transform='scaleX('+p.charge*.01+')';charge.hidden=scene!==2;
  const cue=glint(e)>0&&!p.swing&&!p.dash;
  frame.classList.toggle('guard-now',cue);
  frame.classList.toggle('strike-now',!p.swing&&!road&&(p.riposte>0||scene===2&&p.charge>=100));
  let msg='';
  if(road){
   if(!p.run&&!down&&!p.swing&&!p.z&&!p.speed&&!p.dash&&!p.alight&&!p.after&&!p.coast)msg=touch?'→':'D　→';
  }else if(!touch&&!p.swing&&!p.stun){
   if(cue&&!game.blocks&&!game.dodges)msg=t('K 守　 L 闪','K  Guard　 L  Dash');
   else if(scene===2&&p.charge>=100)msg=t('J 开天','J  Unleash');
   else if(p.riposte>0)msg=t('J 回锋','J  Riposte');
   else if(!game.index&&game.clock<2.7&&!e.hit&&!p.guard){
    msg=[t('J 斩　 K 守','J  Strike　 K  Guard'),t('W 跃　 J 斩','W  Jump　 J  Dive'),t('J 蓄剑意','J  Charge')][scene];
   }
  }
  if(!usedStroke&&game.blocks+game.dodges>0&&p.riposte>0&&!p.swing&&!p.dash)
   msg=t('划屏回锋','Swipe to counter');
  if(!usedStroke&&touch&&scene===0&&!game.index&&elapsed<1.94&&!p.swing&&!cue&&!p.guard)
   msg=t('划屏出剑','Swipe to strike');
  if(touch&&scene===1&&!game.index&&game.clock<2.4&&!p.swing)msg=t('跃　·　斩','Jump　·　Strike');
  // The takeoff and the heel plant occupy the lower centre of a wide shot.
  // Let the player see both boots once movement has begun.
  if(p.z||p.alight||p.dash||p.after||p.wheel||p.run&&!cue&&!p.riposte)msg='';
  if(elapsed<tipEnd&&!cue)msg=tip;
  if(focus&&!p.riposte)msg='';
  text(hint,msg);hint.hidden=!msg;
 }
 function draw(dt){
  brush.draw(game,dt,edition);
  if(pen?.field&&pen.drag)brush.trace(pen);
  frame.dataset.art=String(edition);hud();
 }
 function changeArt(next=(edition+1)%styles.length){
  if(loading||next<0||next>=styles.length)return;
  edition=next;
  const value=styles[edition];
  try{localStorage.setItem(preference,value)}catch{}
  // Respect shared art links without pinning the old choice after a reload.
  const url=new URL(window.location.href);
  if(url.searchParams.has('art')&&url.searchParams.get('art')!==value){
   url.searchParams.set('art',value);
   try{history.replaceState(history.state,'',url)}catch{}
  }
  labels();
  if(mode==='title')return;
  if(mode==='play')feedback(local(editions[edition]),1.28);
  draw(0);
 }
 function showMenu(){
  const paused=mode==='pause',lost=mode==='lost';
  const title=paused?t('歇脚','Paused'):lost?t('惜败','Fallen'):t('一剑天涯','Beyond the peaks');
  const main=paused?t('继续','Resume'):lost?t('再战','Try again'):t('重来','Again');
  menu.hidden=false;
  const guide=paused?(touch?t('轻划　挑 · 刺 · 劈','Swipe up, across or down'):
   t('U 挑　 I 刺　 O 劈','U Rise　I Thrust　O Cleave')):'';
  menu.innerHTML='<div><h2>'+title+'</h2><div class="sw-choices">'+
   action('resume',main)+action('back',t('收剑','Exit'))+'</div>'+
   (guide?'<span class="sw-guide">'+guide+'</span>':'')+'</div>';
  button('resume').focus({preventScroll:true});
 }
 function setMode(next){
  mode=next;root.dataset.mode=mode;release();last=0;debt=0;
  const current=mode==='play',home=mode==='title';
  find('.sw-hud').inert=!current;
  find('.sw-touch').inert=!current;
  button('restore').disabled=!current;
  stage.hidden=home;cover.hidden=!home;menu.hidden=home||current;
  if(home){crossing=null;button('cross').hidden=true;proof(edition)}
  sounds.pause(!current&&mode!=='won');
  if(dialog)dialog.classList.toggle('dueling',!home);
  if(!current)for(const sheet of frame.querySelectorAll('.sw-opening'))sheet.remove();
  if(current){
   resize();canvas.focus({preventScroll:true});
   cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
  }else{
   cancelAnimationFrame(raf);
   if(!home)showMenu();
   else button('start').focus({preventScroll:true});
  }
 }
 function pause(){if(mode==='play')setMode('pause')}
 function back(){
  if(mode==='title')return;
  if(!ended)announce('end',{result:'exit',scene:game.scene+1});
  setMode('title');announce('collapse');
 }
 // The opening stroke parts the actual title painting. The halves are
 // composited over live combat, so there is no cutscene or input lock.
 function partCover(cut){
  if(!cut||dialog||reduced||!cover.animate)return;
  const {width:w,height:h}=cover.getBoundingClientRect();
  const size=Math.hypot(w,h),a=cut.slope*(cut.dir||1);
  const x=Math.cos(a)*size*1.6,y=Math.sin(a)*size*1.6;
  const ox=w*cut.cx,oy=h*cut.cy;
  const style=getComputedStyle(find('.sw-ink'));
  for(const side of [-1,1]){
   const half=document.createElement('div');
   half.className='sw-opening';half.ariaHidden='true';
   half.style.backgroundImage=style.backgroundImage;
   half.style.backgroundPosition=style.backgroundPosition;
   const print=find('.sw-proof');
   if(print){
    const layer=print.cloneNode();
    layer.getContext('2d').drawImage(print,0,0);
    half.append(layer);
   }
   const u=-y*side,v=x*side;
   const at=(i,j)=>ox+i*x+j*u+'px '+(oy+i*y+j*v)+'px';
   half.style.clipPath='polygon('+[at(-1,0),at(1,0),at(1,1),at(-1,1)].join(',')+')';
   frame.append(half);
   const split=half.animate([
    {transform:'translate(0,0)',opacity:1},
    {transform:'translate('+u*.19+'px,'+v*.19+'px)',opacity:.85,offset:.33},
    {transform:'translate('+u*.58+'px,'+v*.58+'px)',opacity:0}
   ],{duration:285,easing:'cubic-bezier(.15,.56,.32,1)',fill:'forwards'});
   split.onfinish=split.oncancel=()=>half.remove();
  }
 }
 function play(opening=null){
  if(clean)toggleScreen();
  toolsAt=0;usedStroke=false;delete frame.dataset.stroke;
  game=journey();tip='';tipEnd=0;ended=false;brush.reset();sounds.restart();
  announce('expand');announce('start');
  partCover(opening);
  setMode('play');
  if(opening)drawCut(opening);
  // A dropped later request is retried at the crossing, with progress intact.
  later(1).then(()=>{if(!signal.aborted)return later(2)}).catch(()=>{});
 }
 async function start(opening=null){
  if(loading||mode!=='title')return;
  sounds.start();loading=true;progress();cover.classList.add('preparing');labels();
  try{
   await prepare();
   if(!signal.aborted){play(opening);if(document.hidden)pause()}
  }catch(error){
   if(!signal.aborted){
    sounds.pause(true);console.error(error);
    find('.sw-draw span').hidden=false;
    find('.sw-draw span').textContent=t('载入失败，请重试','Could not load. Try again.');
   }
  }finally{
   loading=false;cover.classList.remove('preparing');button('start').textContent=t('拔剑','Draw sword');
   for(const option of selector.children)option.disabled=false;
  }
 }
 function resume(){
  if(mode==='won'){play();return}
  if(mode==='lost'){retry(game);brush.reset();tipEnd=0}
  if(mode==='pause'||mode==='lost')setMode('play');
 }
 function press(action){
  // A tap during the visible warning lasts through blade release. Holding
  // early still uses the ordinary guard and cannot buy a perfect parry.
  if(action==='guard'&&glint(game.e)>0)guardUntil=game.clock+.25;
  if(['jump','dash','attack','guard'].includes(action))pending[action]=true;
 }
 function loop(now){
  // Audio-device startup can predate the first presentation timestamp.
  // Never spend that time on a buffered attack before it has been shown.
  const dt=last?Math.min((now-last)/1000,game.elapsed<=STEP?1/60:.09):STEP;last=now;debt+=dt;
  if(crossing){
   debt=0;raf=requestAnimationFrame(loop);return;
  }
  const held=new Set([...pressed,...touches.values()]);
  while(debt>=STEP&&game.phase==='play'&&!crossing){
   const {p}=game;
   const free=!game.stop;
   const still=pen?.field&&!pen.drag&&(pen.block||game.elapsed-pen.born>.164);
   const input={left:held.has('left'),right:held.has('right'),guard:held.has('guard')||still||guardUntil>game.clock&&glint(game.e)>0,
    attack:held.has('attack')&&!p.guard,...pending};
   tick(game,input);debt-=STEP;
   brush.sample(game);
   if(free)pending={};
   for(const a of game.events){
    brush.event(a,game);sounds.cue(a);
    if(a.kind==='swish')frame.dataset.stroke=a.stroke||a.entry;
    if(['parry','clash','wound','evade','enter'].includes(a.kind))guardUntil=0;
    if(a.kind==='parry'&&game.blocks===1)announce('parry');
    if(a.kind==='leave')checkCrossing();
    if(a.kind==='enter'){
     tipEnd=0;
     if(game.scene===2&&!navigator.connection?.saveData){
      for(const key of ['far','far-tall'])loadImage(key).catch(()=>{});
     }
    }
   }
   game.events.length=0;
  }
  sounds.follow(game);draw(dt);
  if(game.phase!=='play'){
   if(game.phase==='won'){ended=true;announce('end',{result:'won',scene:3})}
   setMode(game.phase);return;
  }
  raf=requestAnimationFrame(loop);
 }
 function cancel(){
  if(mode==='title')return false;
  if(mode==='play')pause();else back();
  return true;
 }
 listen(root,'click',e=>{
  const choice=e.target.closest('[data-style]');
  if(choice&&mode==='title'){changeArt(styles.indexOf(choice.dataset.style));return}
  const cmd=e.target.closest('[data-cmd]')?.dataset.cmd;
  if(!cmd)return;
  const commands={start,pause,resume,back,cross:checkCrossing,brush:changeArt,format:changeFormat,clean:()=>toggleScreen(true),restore:toggleScreen,
   sound:()=>{sounds.toggle();labels()}};
  commands[cmd]();
  if(mode==='play')canvas.focus({preventScroll:true});
 });
 listen(window,'keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='KeyB'&&['title','pause','play'].includes(mode)){
   if(dialog&&mode==='title'&&!dialog.contains(e.target))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat)changeArt();
   return;
  }
  if(mode==='title'){
   if(selector.contains(e.target)&&['Enter','Space'].includes(e.code))return;
   if(!dialog&&!e.repeat&&['KeyJ','Enter','Space'].includes(e.code)){
    e.preventDefault();start();
   }
   return;
  }
  if(e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)cancel();return;
  }
  if(mode==='pause'&&e.code==='KeyP'&&!e.repeat){resume();return}
  if(mode!=='play')return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return;
  if(inkKeys.includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat)drawCut(brushCut(...forms[e.code]));
   return;
  }
  const key=keymap[e.code];
  if(!key&&!['KeyP','KeyV','KeyH'].includes(e.code))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code==='KeyP')pause();
  if(e.code==='KeyV')changeFormat();
  if(e.code==='KeyH')toggleScreen();
  if(key){pressed.add(key);press(key)}
 });
 listen(window,'keyup',e=>{pressed.delete(keymap[e.code])});
 listen(root,'contextmenu',e=>e.preventDefault());
 function drawCut(ink){
  if(mode!=='play'||!ink)return;
  pending.stroke=ink;
  usedStroke=true;
 }
 // A pen or finger can start anywhere on the painting. The six touch
 // buttons use their own captures, so a moving thumb never steals a cut.
 function force(e){return e.pointerType==='pen'?Math.max(.1,e.pressure):.5}
 function beginLine(e,field){
  if(pen||loading||e.button!==0)return;
  e.preventDefault();
  const target=field?canvas:cover;
  target.setPointerCapture(e.pointerId);
  const b=target.getBoundingClientRect();
  const x=e.clientX-b.left,y=e.clientY-b.top;
  pen={field,id:e.pointerId,b,x,y,dx:0,dy:0,drag:false,limit:Math.max(16,Math.min(33,Math.min(b.width,b.height)*.046)),
   points:[{x,y,force:force(e)}],born:game?.elapsed||0,block:field&&glint(game.e)>0};
  if(pen.block)press('guard');
  if(!field){
   const sheet=find('.sw-stroke');
   const density=Math.min(devicePixelRatio||1,2,1920/Math.max(b.width,b.height));
   sheet.width=Math.round(b.width*density);sheet.height=Math.round(b.height*density);
   warmCover();
  }
 }
 function moveLine(e){
  if(!pen||pen.id!==e.pointerId)return;
  const q=pen;
  q.dx=e.clientX-q.b.left-q.x;q.dy=e.clientY-q.b.top-q.y;
  const length=Math.hypot(q.dx,q.dy);
  q.drag=length>=q.limit;
  const x=q.x+q.dx,y=q.y+q.dy,prev=q.points[q.points.length-1];
  if(Math.hypot(x-prev.x,y-prev.y)>=Math.max(2,q.limit*.13)){
   if(q.points.length===65)q.points=q.points.filter((_,i)=>!(i%2));
   q.points.push({x,y,force:force(e)});
  }
  if(!q.field){
   const slash=find('.sw-stroke');
   slash.hidden=!q.drag;
   const ctx=slash.getContext('2d');
   ctx.clearRect(0,0,slash.width,slash.height);
   if(q.drag)inkTrace(ctx,art,q);
  }
 }
 function endLine(e){
  if(!pen||pen.id!==e.pointerId)return;
  if(e.type==='pointerup')moveLine(e);
  const q=pen;
  pen=null;find('.sw-stroke').hidden=true;
  if(e.type!=='pointerup')return;
  if(q.drag){
   const cut=brushCut(q.dx,q.dy);
   if(q.field)drawCut(cut);
   else if(Math.hypot(q.dx,q.dy)>q.limit*1.72){
    start({...cut,cx:(q.x+q.dx*.5)/q.b.width,cy:(q.y+q.dy*.5)/q.b.height});
   }
  }else if(q.field&&mode==='play'&&!q.block&&game.elapsed-q.born<=.164)press('attack');
 }
 listen(cover,'pointerdown',e=>{
  if(mode==='title'&&!e.target.closest('button'))beginLine(e,false);
 });
 listen(canvas,'pointerdown',e=>{
  if(mode!=='play')return;
  if(e.button===2){e.preventDefault();canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,'guard');press('guard')}
  else beginLine(e,true);
 });
 listen(root,'pointermove',e=>{
  if(pen)moveLine(e);
  else if(mode==='title'&&!reduced&&e.pointerType==='mouse'){
   const b=cover.getBoundingClientRect();
   cover.style.setProperty('--pan',(.5-(e.clientX-b.left)/b.width)*.95+'%');
   cover.style.setProperty('--tilt',(.5-(e.clientY-b.top)/b.height)*.92+'%');
  }else if(mode==='play'&&!touch)toolsAt=game.elapsed+2.1;
 });
 listen(root,'pointerdown',e=>{
  const el=e.target.closest('[data-hold]');
  if(mode!=='play'||!el)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,el.dataset.hold);el.classList.add('pressed');press(el.dataset.hold);
 });
 function up(e){
  endLine(e);
  touches.delete(e.pointerId);
  if(![...touches.values()].includes(e.target.dataset.hold))e.target.classList.remove('pressed');
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(root,name,up);
 listen(window,'blur',pause);
 if(touch)listen(matchMedia('(orientation: portrait)'),'change',pause);
 listen(document,'visibilitychange',()=>{if(document.hidden)pause()});
 labels();
 function dispose(){
  if(mode!=='title')back();
  controller.abort();observer.disconnect();cancelAnimationFrame(raf);sounds.dispose();root.remove();
  for(const source of Object.values(art))source.close?.();
 }
 dispose.setLanguage=next=>{lang=next;tipEnd=0;labels();if(!menu.hidden)showMenu();if(mode!=='title')draw(0)};
 dispose.cancel=cancel;
 return dispose;
}
