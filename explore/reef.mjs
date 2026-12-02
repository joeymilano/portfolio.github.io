import {soundtrack} from './reef-sound.mjs?v=20261201-dive2';
import {sites,species} from './reef-life.mjs?v=20261201-reef1';
import {createDive} from './reef-dive.mjs?v=20261202-fauna';

const icons={
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m2-9a9 9 0 0 1 0 12"/><path class="reef-mute-mark" d="m3 3 18 18"/>',
  book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',
  feed:'<path d="M3 16q4 4 8 0t9 0"/><circle cx="6" cy="9" r="1"/><circle cx="14" cy="5" r="1"/><circle cx="13" cy="12" r="1"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.2.8-1.5 1.2-1.5 2.5M12 16.5v.2"/>',
  near:'<path d="M5 12h14M12 5v14"/>',far:'<path d="M5 12h14"/>',
  observe:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="3"/>',
  left:'<path d="m14.5 5-7 7 7 7"/>',right:'<path d="m9.5 5 7 7-7 7"/>'
};
function iconButton(cls,icon,label){
  return '<button class="'+cls+'" aria-label="'+label+'" title="'+label+'"><svg aria-hidden="true" viewBox="0 0 24 24">'+icons[icon]+'</svg></button>';
}

export function mountReef(host,language){
  let zh=language==='zh';const tr=(en,cn)=>zh?cn:en;
  const name=key=>species[key][zh?1:0];
  const abort=new AbortController(),options={signal:abort.signal};
  host.innerHTML=`<div class="reef-water" tabindex="0" role="region" aria-label="${tr('Dive. Drag to orbit, scroll to swim closer.','海底漫游。拖动环视，滚动或双指缩放靠近。')}"><canvas aria-hidden="true"></canvas></div>
  <div class="reef-tools">${iconButton('reef-music','sound',tr('Music','音乐'))}${iconButton('reef-help-toggle','help',tr('Controls','操作说明'))}${iconButton('reef-feed','feed',tr('Feed fish','投喂'))}${iconButton('reef-guide-toggle','book',tr('Field guide','鱼类图鉴'))}</div>
  <div class="reef-help" hidden><span></span><div>${iconButton('reef-near','near',tr('Zoom in','拉近'))}${iconButton('reef-far','far',tr('Zoom out','拉远'))}<button class="reef-language"></button><a target="_blank" rel="noopener" href="/explore/assets/reef/models/CREDITS.txt"></a></div></div>
  <nav class="reef-route" aria-label="${tr('Dive sites','潜点')}">${iconButton('reef-prev','left',tr('Previous site','上一个潜点'))}<h2 aria-live="polite"><button class="reef-encounter" disabled aria-pressed="false"><span></span><svg aria-hidden="true" viewBox="0 0 24 24">${icons.observe}</svg></button></h2>${iconButton('reef-next','right',tr('Next site','下一个潜点'))}</nav>
  <section class="reef-guide" hidden></section><span class="reef-load" role="status">${tr('Diving…','下潜中…')}</span>`;
  const $=s=>host.querySelector(s);
  const water=$('.reef-water'),guide=$('.reef-guide'),guideToggle=$('.reef-guide-toggle'),help=$('.reef-help'),load=$('.reef-load');
  let canvas=$('canvas'),dive=null,site=0,guideOrigin=guideToggle,dragged=false,guideKey=null,failed=false,watching=false;
  const observe=$('.reef-encounter');
  const pointers=new Map();
  function syncObserve(){
    const labels=[tr('Approach the giant clam','靠近砗磲'),tr('Follow the eagle ray','跟随鹰鳐'),tr('Light up the jellyfish','点亮水母')];
    const label=watching?tr('Return to the reef','回到全景'):labels[site];
    observe.title=failed?'':label;observe.setAttribute('aria-label',failed?sites[site][language]:sites[site][language]+' · '+label);
    observe.setAttribute('aria-pressed',String(watching));
  }
  function showSite(i){site=i;
    for(const [variable,suffix] of [['--reef-view',''],['--reef-portrait','-portrait']]){
      water.style.setProperty(variable,'url("/explore/assets/reef/view-'+sites[i].key+suffix+'-1.webp")');
    }
    observe.querySelector('span').textContent=sites[i][language];syncObserve();}
  function toggleEncounter(){closeGuide(false);dive?.encounter();}
  observe.onclick=toggleEncounter;
  $('.reef-near').onclick=()=>dive?.magnify(.82);$('.reef-far').onclick=()=>dive?.magnify(1/.82);
  function failure(){
    failed=true;watching=false;host.classList.remove('reef-entering');host.classList.add('reef-still');syncHelp();dive=null;observe.disabled=true;showSite(site);
    load.hidden=false;load.textContent=tr('Still view','静态预览');
    const retry=document.createElement('button');retry.textContent=tr('Reload 3D','重试 3D');retry.onclick=()=>{dive?.dispose();const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;start();};load.append(retry);
  }
  function start(){
    const initialSite=site;
    failed=false;host.classList.remove('reef-still');host.classList.add('reef-entering');syncHelp();
    observe.disabled=true;load.hidden=false;load.textContent=tr('Diving…','下潜中…');
    try{dive=createDive(canvas,{site:showSite,watching(value){watching=value;syncObserve();},ready(){host.classList.remove('reef-entering');observe.disabled=false;load.hidden=true;if(guideKey){guide.querySelector('.reef-still-fish')?.remove();dive.inspect(guideKey);}},error:failure},abort.signal,initialSite);}
    catch(e){console.error('Reef renderer',e);failure();}
  }
  function go(i){closeGuide(false);const next=(i+sites.length)%sites.length;if(failed)showSite(next);else dive?.selectSite(next);}
  $('.reef-next').onclick=()=>go(site+1);$('.reef-prev').onclick=()=>go(site-1);
  $('.reef-feed').onclick=()=>{closeGuide(false);dive?.feed();};
  const helpToggle=$('.reef-help-toggle');
  helpToggle.setAttribute('aria-expanded','false');
  helpToggle.onclick=()=>{if(help.hidden)closeGuide(false);help.hidden=!help.hidden;helpToggle.setAttribute('aria-expanded',String(!help.hidden));};
  function closeGuide(restore=true){
    if(guide.hidden)return;
    guide.hidden=true;guideKey=null;guideToggle.setAttribute('aria-expanded','false');host.classList.remove('inspecting');dive?.leaveFocus();
    if(restore)guideOrigin.focus({preventScroll:true});
  }
  function openGuide(key=null,origin=guideToggle,tapped=false){
    if(guide.hidden)guideOrigin=origin;
    guideKey=key;guide.hidden=false;help.hidden=true;helpToggle.setAttribute('aria-expanded','false');guideToggle.setAttribute('aria-expanded','true');
    guide.replaceChildren();host.classList.toggle('inspecting',!!key);
    const close=document.createElement('button');close.className='reef-guide-close';close.textContent='×';close.setAttribute('aria-label',tr('Close field guide','收起图鉴'));close.onclick=()=>closeGuide();
    if(key){
      if(!failed)dive?.inspect(key,tapped);
      const entry=species[key];guide.innerHTML='<div class="reef-plate"><h3>'+name(key)+'</h3><em>'+entry[2]+'</em><details><summary>'+tr('Field notes','辨认特征')+'</summary><p>'+entry[zh?4:3]+'</p></details></div>';
      if(failed){const plate=document.createElement('img');plate.className='reef-still-fish';plate.alt='';plate.src='/explore/assets/reef/'+key+'.webp';guide.querySelector('.reef-plate').prepend(plate);}
      guide.prepend(close);
    }else{
      dive?.leaveFocus();
      const header=document.createElement('div');header.className='reef-guide-head';header.textContent=tr('Field guide','鱼类图鉴');header.append(close);guide.append(header);
      const grid=document.createElement('div');grid.className='reef-index';
      for(const k of Object.keys(species)){
        const b=document.createElement('button');b.innerHTML='<img alt="" src="/explore/assets/reef/'+k+'.webp"><span>'+name(k)+'</span>';b.onclick=()=>openGuide(k);grid.append(b);
      }
      guide.append(grid);
    }
    close.focus({preventScroll:true});
  }
  guideToggle.setAttribute('aria-expanded','false');
  guideToggle.onclick=()=>guide.hidden||guideKey?openGuide():closeGuide();
  function dismissDetail(e){
    if(guide.hidden&&help.hidden&&!watching)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!guide.hidden)closeGuide();else if(!help.hidden)helpToggle.click();else dive?.leaveFocus();
  }
  const dialog=host.closest('dialog');
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape')dismissDetail(e);},{...options,capture:true});
  dialog.addEventListener('cancel',dismissDetail,{...options,capture:true});
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);};
  let pinched=false;
  water.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    water.focus({preventScroll:true});water.setPointerCapture(e.pointerId);
    if(!pointers.size){dragged=false;pinched=false;}
    else {dragged=true;pinched=true;}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
  },options);
  water.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const before=pointers.size===2?distance():0,dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(pinched){
      if(before>8&&distance()>8)dive?.magnify(before/distance());
      return;
    }
    if(Math.hypot(p.x-p.startX,p.y-p.startY)>(e.pointerType==='mouse'?4:9))dragged=true;
    if(dragged)dive?.rotate(dx,dy);
  },options);
  water.addEventListener('pointerup',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    if(!dragged&&!pinched&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<=(e.pointerType==='mouse'?4:9)){
      if(!help.hidden)helpToggle.click();
      else if(!guide.hidden)closeGuide();
      else {
        const key=dive?.pick(e.clientX,e.clientY);
        if(key==='encounter')dive.react();
        else if(key)openGuide(key,water,true);else dive?.feed(e.clientX,e.clientY);
      }
    }
    pointers.delete(e.pointerId);
  },options);
  for(const type of ['pointercancel','lostpointercapture'])water.addEventListener(type,e=>{
    if(pointers.delete(e.pointerId)){dragged=true;}
  },options);
  water.addEventListener('wheel',e=>{
    e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?water.clientHeight:1;
    dive?.magnify(Math.exp(Math.max(-.45,Math.min(.45,e.deltaY*unit*(e.ctrlKey?.012:.0015)))));
  },{...options,passive:false});
  water.addEventListener('keydown',e=>{
    const key=e.key.toLowerCase();
    if(!['arrowleft','arrowright','arrowup','arrowdown','w','s','e',' '].includes(key))return;
    e.preventDefault();
    if(key==='arrowleft'||key==='arrowright')dive?.rotate(key==='arrowleft'?24:-24,0);
    else if(key==='e'){if(!e.repeat)toggleEncounter();}
    else if(key===' '){if(watching)dive?.react();else dive?.feed();}
    else dive?.magnify(['w','arrowup'].includes(key)?.88:1/.88);
  },options);
  const syncMusic=soundtrack(host,$('.reef-music'),abort.signal,playing=>playing?tr('Mute music','关闭音乐'):tr('Play music','播放音乐'));
  $('.reef-language').onclick=()=>window.dispatchEvent(new Event('studio:toggle-language'));
  function syncHelp(){
    help.querySelector('span').textContent=failed?tr('Choose a site or open the field guide','切换潜点，或打开鱼类图鉴'):matchMedia('(pointer: coarse)').matches?
      tr('Drag to look · Pinch to zoom · Tap the site name to approach','拖动环视 · 双指缩放 · 点潜点名称靠近观察'):
      tr('Drag to look · Scroll to zoom · E to observe · Space to interact','拖动环视 · 滚动缩放 · E 观察 · 空格互动');
  }
  function setLanguage(next){
    language=next;zh=next==='zh';showSite(site);
    syncHelp();
    help.querySelector('a').textContent=tr('Credits','素材署名');$('.reef-language').textContent=tr('中文','English');
    water.setAttribute('aria-label',tr('Dive. Drag to orbit, scroll to swim closer.','海底漫游。拖动环视，滚动或双指缩放靠近。'));
    $('.reef-route').setAttribute('aria-label',tr('Dive sites','潜点'));
    for(const [cls,label] of [['.reef-near',tr('Zoom in','拉近')],['.reef-far',tr('Zoom out','拉远')],['.reef-help-toggle',tr('Controls','操作说明')],['.reef-feed',tr('Feed fish','投喂')],['.reef-guide-toggle',tr('Field guide','鱼类图鉴')],['.reef-prev',tr('Previous site','上一个潜点')],['.reef-next',tr('Next site','下一个潜点')]]){
      $(cls).title=label;$(cls).setAttribute('aria-label',label);
    }
    syncMusic();if(!guide.hidden)openGuide(guideKey,guideOrigin);
    if(failed)failure();else if(!load.hidden)load.textContent=tr('Diving…','下潜中…');
  }
  setLanguage(language);start();
  const dispose=()=>{abort.abort();dive?.dispose();};
  dispose.setLanguage=setLanguage;return dispose;
}
