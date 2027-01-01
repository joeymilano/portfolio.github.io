import {currentScreen} from './finfold-screen.mjs?v=20261212-optics1';
import {initLightMode} from './light-mode.mjs?v=20261230-silk1';
import {initAmbient} from './ambient.mjs?v=20270101-voice1';
import {musicArtwork} from './music-artwork.mjs?v=20260927-music1';
import {collectionShelf} from './collections.mjs?v=20260928-turntable1';
import {parseLocation,buildLocation,resolveLanguage,validId} from './state.mjs?v=20270101-studio2';
import {copy,projects,deliveryChaos,gameProjects,featuredWork,tracks,writing,writingPath,contactPath,resumePath} from './content.mjs?v=20270101-voice1';
import {photography} from './photography.mjs?v=20260928-wall12';
import {DISCOVERIES,readDiscoveries,saveDiscovery,localNote,saveLocalNote} from './discoveries.mjs?v=20260929-p2';
const dialog=document.querySelector('#content-panel'),content=document.querySelector('#panel-content'),status=document.querySelector('#scene-status');
let saved;try{saved=localStorage.getItem('lang')}catch{}
let zone;try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone}catch{}
const preferences=[...(navigator.languages||[]),navigator.language];
let state=parseLocation(location.href),language=resolveLanguage(state.language,saved,preferences,zone),selected=null,returnFocus=null,sceneState='loading',revealTimer=0,revealSerial=0,disposeGame=null,workTimer=0;
const t=key=>copy[language][key];
const privateStorage={getItem:key=>{try{return localStorage.getItem(key)}catch{return null}},setItem:(key,value)=>{try{localStorage.setItem(key,value)}catch{throw Error('Storage unavailable')}}};
const emit=(name,detail)=>window.dispatchEvent(new CustomEvent(name,{detail}));
// Tell the scene where the open panel sits so it can keep the chosen object in the free area.
function emitFrame(){if(!dialog.open)return emit('studio:frame',null);const {left,right}=dialog.getBoundingClientRect();emit('studio:frame',{left,right})}
window.addEventListener('resize',()=>{if(dialog.open)emitFrame()});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function link(text,href,cls='panel-link'){if(['/tesserax/','/finfold','/missionget-glasses',deliveryChaos.path].includes(href)&&language==='en')href='/en'+href;const a=el('a',text,cls);a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}return a}
function image(src,alt,cls='cover'){
 const img=el('img',null,cls);
 img.src=src;img.alt=alt;img.loading='lazy';
 return img;
}
function finfoldPreview(){
 const img=el('img',null,'cover');
 // Match TextureLoader's request mode so the same URL is fetched only once.
 img.crossOrigin='anonymous';img.loading='lazy';img.dataset.finfold='';
 img.alt=language==='zh'?'Finfold 智能体工作区':'Finfold Agent workspace';
 img.src=currentScreen();return img;
}
window.addEventListener('studio:lighting',()=>{
 for(const img of content.querySelectorAll('img[data-finfold]'))img.src=currentScreen();
});
function disposeMedia(){content.querySelectorAll('iframe').forEach(frame=>frame.remove())}
function player(type,id){disposeMedia();const box=content.querySelector('#media-player');box.replaceChildren();const frame=el('iframe');frame.title=type==='video'?'CALL ME YAO music video':'NetEase Cloud Music player';frame.allow='fullscreen; encrypted-media';frame.referrerPolicy='strict-origin-when-cross-origin';if(type==='video'){frame.src='https://www.youtube-nocookie.com/embed/FXCQGqpYmto';frame.className='video-player';frame.allowFullscreen=true}else{frame.src=`https://music.163.com/outchain/player?type=2&id=${id}&auto=0&height=66`;frame.height='100'}box.append(frame,el('p',t(type==='video'?'video':'player'),'media-status'));}
function appendContacts(){const row=el('div',null,'contact-actions');row.append(link(t('recruiting'),contactPath('recruiting',language)),link(t('project'),contactPath('project',language)));content.append(row)}
function featuredTitle(item) {
 const label = item.headline?.[language] || item.title;
 const anchor = link(label, item.path, 'featured-title');
 if (item.wordmark) {
  const mark = el('span', null, 'tx-mark');
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', item.title);
  mark.append(el('span', item.title, 'tx-mark-text'));
  anchor.prepend(mark, ' ');
 }
 return anchor;
}
function appendWork(){const featured=el('div',null,'featured-work');for(const item of featuredWork){const card=el('article',null,'featured-card');const visual=link('',item.path,'featured-visual');visual.setAttribute('aria-label',`${t('open')}: ${item.title}`);visual.append(item.path==='/finfold'?finfoldPreview():image(item.image,item.title));const body=el('div',null,'featured-copy');body.append(el('p',item.role[language],'featured-role'),featuredTitle(item),el('p',item.summary[language],'featured-summary'));card.append(visual,body);featured.append(card)}content.append(featured,el('h2',t('otherWork'),'editorial-label'));const list=el('ul',null,'project-list');for(const [title,path] of projects.filter(([,path])=>!featuredWork.some(item=>item.path===path))){const li=el('li');li.append(link(typeof title==='string'?title:title[language],path,''));list.append(li)}content.append(list,el('h2',t('around'),'editorial-label'));const objects=el('nav',null,'object-navigation');objects.setAttribute('aria-label',t('around'));for(const id of ['photography','writing','music','games','aquarium','about','books']){const button=el('button',t(id==='books'?'booksPreview':id),'small-button');button.dataset.open=id;objects.append(button)}content.append(objects)}
function appendWriting(){const list=el('ol',null,'notebook-list');for(const article of writing){const li=el('li');const a=link(article[language],writingPath(article.slug,language),'notebook-title');const date=el('time',article.date.replaceAll('-','.'),'notebook-date');date.dateTime=article.date;li.append(date,a);list.append(li)}content.append(list,link(t('writingFull'),language==='zh'?'/writing/':'/en/writing/','panel-link'))}
function appendPhotography(){
 const wall=el('div',null,'photo-wall');
 for(const [index,photo] of photography.entries()){
  const figure=el('figure',null,'photo-print');
  const img=image(photo.display,photo[language==='zh'?'altZh':'altEn'],'photo-wall-image');
  img.width=photo.width;img.height=photo.height;img.decoding='async';
  const caption=el('figcaption');caption.append(el('span',String(index+1).padStart(2,'0'),'photo-number'),el('span',photo[language==='zh'?'zh':'en']));
  const unavailable=el('p',t('photoUnavailable'),'photo-unavailable');unavailable.hidden=true;
  img.addEventListener('error',()=>{img.hidden=true;unavailable.hidden=false});
  figure.append(img,unavailable,caption);wall.append(figure);
 }
 const credit=link(language==='zh'?'窗景摄影 · King of Hearts':'Window photography · King of Hearts','/explore/assets/skyline/CREDITS.txt');
 credit.target='_blank';credit.rel='noopener';
 content.append(wall,credit);
}
function discoverySection(){const found=readDiscoveries(privateStorage),box=el('section',null,'studio-discovery');box.append(el('h2',t('discoveryTitle'),'editorial-label'),el('p',`${found.length} / ${DISCOVERIES.length} · ${t('discoveryHint')}`));const list=el('ol',null,'discovery-list');for(const id of DISCOVERIES)list.append(el('li',found.includes(id)?t(`discovery_${id}`):t('discoveryHidden'),found.includes(id)?'found':''));box.append(list);if(found.length===DISCOVERIES.length){const art=el('div',null,'studio-reward');art.innerHTML='<div class="reward-sun"></div><div class="reward-window"><i></i><i></i><i></i></div><div class="reward-desk"></div><strong>AFTER HOURS / 2026</strong>';box.append(el('p',t('rewardIntro')),art)}return box}function appendDiscovery(){content.append(discoverySection())}
function discoveryButton(id,label,threshold=1){const button=el('button',id==='monitor'?(language==='zh'?'用用这台电脑':'Use the computer'):t(label),'detail-trigger'),status=el('span','','detail-response');let taps=0,done=false;button.type='button';status.setAttribute('role','status');button.addEventListener('click',()=>{if(id==='monitor'){select('computer',{trigger:button});return}if(done)return;if(++taps<threshold){status.textContent=t('detailAgain');return}done=true;button.setAttribute('aria-disabled','true');status.textContent=t(`discovery_${id}`);emit('studio:discover',{id})});const row=el('div',null,'detail-row');row.append(button,status);return row}
function appendGuestbook(target){const box=el('section',null,'studio-guestbook');box.append(el('h2',t('guestbookTitle'),'editorial-label'),el('p',t('guestbookPrivate')));const note=el('textarea');note.maxLength=500;note.rows=4;note.value=localNote(privateStorage);note.setAttribute('aria-label',t('guestbookTitle'));note.placeholder=t('guestbookPlaceholder');const save=el('button',t('guestbookSave'),'small-button'),status=el('p','','guestbook-status');status.setAttribute('role','status');save.addEventListener('click',()=>{status.textContent=saveLocalNote(privateStorage,note.value)?t('guestbookSaved'):t('guestbookFailed')});box.append(note,save,status);target.append(box)}
async function appendGame(){const host=el('div',null,'sword-host');host.addEventListener('click',()=>pickGame('sword'),true);content.querySelector('#panel-title').after(host);try{const {mountSword}=await import('./sword/game.mjs?v=20261230-print1');if(selected!=='games'||!host.isConnected)return;disposeGame=mountSword(host,language)}catch{host.replaceChildren(el('p',t('gameFailed')));const retry=el('button',t('gameRetry'),'small-button');retry.addEventListener('click',()=>{host.remove();appendGame()});host.append(retry)}}
async function appendAquarium(){
 const host=el('section',null,'reef-host');
 host.setAttribute('aria-label',t('aquarium'));
 host.append(el('p',t('reefLoading'),'reef-loading'));
 content.append(host);
 try {
  const {mountReef}=await import('./reef.mjs?v=20261202-swim');
  if(host.isConnected&&selected==='aquarium')disposeGame=mountReef(host,language);
 } catch {
  if(!host.isConnected)return;
  const retry=el('button',t('reefRetry'),'reef-loading');
  retry.onclick=render;
  host.replaceChildren(retry);
 }
}
// The computer's editor and games are loaded only on a visit to the monitor.
function appendComputer(heading,startApp){
 const zh=language==='zh';
 heading.textContent=zh?'Joey 的电脑':"Joey’s computer";
 const host=el('div',null,'studio-computer');
 const hint=el('span',zh?'正在打开电脑…':'Opening the computer…','computer-wait');
 host.append(hint);content.append(host);
 let closed=false,unmount;
 disposeGame=()=>{closed=true;unmount?.();host.remove()};
 import('./computer.mjs?v=20261212-computer1').then(({mountComputer})=>{
  if(closed)return;
  unmount=mountComputer(host,{
   lang:language,mode:document.documentElement.dataset.lightMode,startApp,
   close:()=>select(null),
   openProduct:()=>window.open('https://www.finfold.app/dashboard','_blank','noopener,noreferrer')
  });
 }).catch(()=>{
  if(closed)return;
  const retry=el('button',zh?'重新打开':'Try again'),leave=el('button',t('close'));
  retry.onclick=render;leave.onclick=()=>select(null);
  hint.replaceChildren(retry,leave);
 });
}
// Mount only when the original About panel opens. The room and profile also work offline.
let disposeCall=null;
function unmountCall(){disposeCall?.();disposeCall=null}
// Remember only a game selection in this tab, never a visitor's words.
let lastGame='sword';
try{lastGame=sessionStorage.getItem('joey-game')||lastGame}catch{}
function pickGame(key){
 lastGame=key;
 try{sessionStorage.setItem('joey-game',key)}catch{}
}
function offerCall(heading){
 const slot=el('section',null,'joey-invite');
 heading.after(slot);
 const lang=language;
 import('./joey/call.mjs?v=20270101-studio2').then(({install})=>{
  if(selected!=='about'||!slot.isConnected||lang!==language)return;
  disposeCall=install(slot,lang,dialog,()=>select(null),emitFrame,lastGame);
 }).catch(()=>slot.remove());
}
function render(startApp){unmountCall();disposeGame?.();disposeGame=null;dialog.dataset.collection=['books','music'].includes(selected)?selected:'';dialog.dataset.panel=selected||'';disposeMedia();content.replaceChildren();const heading=el('h1',t(selected==='work'?'allwork':selected));heading.id='panel-title';heading.tabIndex=-1;content.append(heading);
 if(selected==='computer'){appendComputer(heading,startApp);return;}
 if(selected==='aquarium'){appendAquarium();return;}
 if(selected==='finfold'){content.append(finfoldPreview());for(const [label,body] of [['problem','finfoldProblem'],['roleLabel','finfoldRole'],['decisions','finfoldDecisions']])content.append(el('h2',t(label),'eyebrow'),el('p',t(body)));content.append(link(t('open'),'/finfold'),link(t('product'),'https://www.finfold.app/dashboard'));appendContacts();}
 if(selected==='about'){offerCall(heading);content.append(image('/explore/assets/portrait.png','Joey Zhao','portrait'),el('p',t('aboutbody')),link(t('resume'),resumePath(language)),link(t('contact'),'mailto:super666joey@gmail.com'));appendContacts();appendDiscovery();appendGuestbook(content);}
 if(selected==='work'){appendWork();}
 if(selected==='games'){
  appendGame();
  const grid=el('div',null,'featured-work');
  for(const game of gameProjects){
   const name=game.title[language];
   const card=el('article',null,'featured-card');
   const visual=link('',game.path,'featured-visual');
   visual.setAttribute('aria-label',name);
   visual.append(image(game.image,name));
   const body=el('div',null,'featured-copy');
   const title=link(name,game.path,'featured-title');
   if(game.mark){
    card.classList.add('featured-card--delivery-chaos');
    const mark=image(game.mark,'','delivery-chaos-mark');
    mark.width=1120;
    mark.height=851;
    title.replaceChildren(mark,el('span',name,'delivery-chaos-name'));
   }
   body.append(title,el('p',game.description[language],'featured-summary'));
   card.append(visual,body);
   const key=({'https://modulife.pages.dev/':'modu','/delivery-chaos':'cat','/pleasurecontract':'cards'})[game.path];
   if(key)card.addEventListener('click',event=>{if(event.target.closest('a'))pickGame(key)},true);
   grid.append(card);
  }
  content.append(grid,link(language==='zh'?'武松打虎 · 进入游戏':'Wu Song · Play','https://shadow-lantern-theatre.pages.dev/','featured-title ext-link'));
 }
 if(selected==='books'){content.append(collectionShelf('books',language));}
 if(selected==='writing'){appendWriting();}
 if(selected==='photography'){appendPhotography();}
 if(selected==='music'){
 content.append(el('p',language==='zh'?'原创音乐、翻唱与音乐影像。':'Original music, covers and music videos.','editorial-label'));
 const records=tracks.map(([id,title,meta])=>({id,title,author:`Joey · ${meta}`,cover:musicArtwork[id].cover,href:`https://music.163.com/song?id=${id}`,short:title,color:'#393934',ink:'#eee9df'}));
 records.push({id:'yao',title:'CALL ME YAO',author:language==='zh'?'音乐影像 · MV':'Music video · MV',cover:'/images/yao-cover.jpg',href:'https://www.youtube.com/watch?v=FXCQGqpYmto',short:'CALL ME YAO',color:'#393934',ink:'#eee9df'});
 content.append(collectionShelf('albums',language,{items:records,actionLabel:language==='zh'?'播放':'Play',onChoose:()=>{disposeMedia();content.querySelector('#media-player')?.replaceChildren()},onAction:item=>{player(item.id==='yao'?'video':'music',item.id);content.querySelector('#media-player').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}}));
 const media=el('div');media.id='media-player';content.append(media,el('h2',language==='zh'?'我在听':'ON MY TURNTABLE','editorial-label'),collectionShelf('albums',language));
}
 const details={work:['monitor','detailMonitor',1],finfold:['monitor','detailMonitor',1],music:['record','detailRecord',1],books:['books','detailBooks',1],about:['portrait','detailLamp',3],photography:['photography','detailPhoto',1]};if(details[selected]){const row=discoveryButton(...details[selected]);if(selected==='work')content.querySelector('#panel-title').after(row);else content.append(row)}

}
function syncLanguage(){if(new URLSearchParams(location.search).has('lang'))try{localStorage.setItem('lang',language)}catch{}document.documentElement.lang=language;document.title=t('title');document.querySelectorAll('[data-copy]').forEach(n=>n.textContent=t(n.dataset.copy));const mastheadResume=document.querySelector('#studio-navigation a[data-copy="resume"]');if(mastheadResume)mastheadResume.href=resumePath(language);document.querySelector('#language').textContent=language==='en'?'EN / 中文':'中文 / EN';document.querySelector('#language').setAttribute('aria-label',language==='en'?'Switch to Chinese':'切换为英语');document.querySelector('#panel-close').setAttribute('aria-label',t('close'));document.querySelector('.studio-mode')?.setAttribute('aria-label',t('viewToggle'));document.querySelector('.loading-links')?.setAttribute('aria-label',t('loadingNav'));document.querySelector('.hotspots')?.setAttribute('aria-label',t('hotspotsLabel'));for(const b of document.querySelectorAll('[data-object]')){const key=b.dataset.object;const label=key==='finfold'?(language==='zh'?'用电脑':'Use computer'):t(key);const talk=key==='about'?(language==='zh'?'和 AI Joey 聊聊':'Talk to AI Joey'):null;b.setAttribute('aria-label',talk?label+' · '+talk:label);b.querySelector('span').textContent=talk||label}status.textContent=sceneState==='loading'?'':t(sceneState);document.querySelector('.scene-loader').setAttribute('aria-label',t('loading'));emit('studio:language',{language});}
function select(id,{historyMode='push',trigger=null,app}={}){
 id=validId(id);
 if(id===selected)return;
 clearTimeout(revealTimer);clearTimeout(workTimer);revealTimer=0;
 const previous=selected,serial=++revealSerial;
 if(!dialog.open&&!selected)returnFocus=trigger||document.activeElement;
 unmountCall();selected=id;disposeMedia();disposeGame?.();disposeGame=null;
 const push=historyMode==='push';
 if(push)history.pushState({studio:true},'',buildLocation(location.href,id,language));
 const motion=push&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const computer=id==='computer',screen=computer||id==='work';
 const fromScreen=previous==='work'||previous==='computer';
 const enter=motion&&screen&&!fromScreen&&(!computer||sceneState==='ready');
 if(enter||fromScreen&&!screen&&motion){
  document.body.dataset.workTransition=enter?'enter':'exit';
  if(!enter)workTimer=setTimeout(()=>delete document.body.dataset.workTransition,850);
 }else delete document.body.dataset.workTransition;
 emit('studio:work-transition',{phase:enter||computer?'enter':'exit'});
 emit('studio:select',{id});
 if(id){
  render(app);
  const reveal=()=>{
   revealTimer=0;
   if(serial!==revealSerial||selected!==id)return;
   if(!dialog.open)dialog.showModal();
   emitFrame();content.querySelector('#panel-title')?.focus({preventScroll:true});
   if(screen)delete document.body.dataset.workTransition;
   if(computer)emit('studio:discover',{id:'monitor'});
  };
  if(enter){
   if(dialog.open)dialog.close();
   revealTimer=setTimeout(reveal,computer?740:930);
  }else if(motion&&id==='writing'){
   if(dialog.open)dialog.close();
   revealTimer=setTimeout(reveal,360);
  }else reveal();
 }else{
  if(dialog.open)dialog.close();
  emitFrame();
  if(returnFocus?.isConnected&&returnFocus.matches?.('button,a,[tabindex]:not([tabindex="-1"])')&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});
  else document.querySelector('#studio-navigation [data-open=work]')?.focus({preventScroll:true});
 }
}
document.addEventListener('click',event=>{const trigger=event.target.closest('[data-open]');if(trigger){event.preventDefault();select(trigger.dataset.open,{trigger});}const mode=event.target.closest('a[data-mode]');if(mode){disposeMedia();try{localStorage.setItem('portfolio-mode',mode.dataset.mode)}catch{}}});
document.querySelector('#panel-close').addEventListener('click',()=>select(null));document.addEventListener('keydown',event=>{if(event.key==='Escape'&&revealTimer&&!dialog.open){event.preventDefault();select(null)}});dialog.addEventListener('cancel',event=>{event.preventDefault();if(!disposeGame?.cancel?.())select(null)});dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)select(null)}});
const profile=document.querySelector('#studio-profile');
document.addEventListener('click',event=>{if(profile?.open&&!profile.contains(event.target))profile.open=false});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&profile?.open)profile.open=false});
function translatePanel(){if((selected==='aquarium'||(selected==='games'&&dialog.classList.contains('dueling')))&&disposeGame?.setLanguage)disposeGame.setLanguage(language);else if(selected)render();}
function toggleLanguage(){language=language==='en'?'zh':'en';history.replaceState(history.state,'',buildLocation(location.href,selected,language));syncLanguage();translatePanel();}
document.querySelector('#language').addEventListener('click',toggleLanguage);
window.addEventListener('studio:toggle-language',toggleLanguage);
window.addEventListener('popstate',()=>{const next=parseLocation(location.href);language=resolveLanguage(next.language,language);syncLanguage();if(next.id===selected&&selected)translatePanel();else select(next.id,{historyMode:'none'});if(next.invalidItem)status.textContent=t('overview');});
window.addEventListener('studio:pick',e=>select(e.detail?.id,{app:e.detail?.app}));
window.addEventListener('studio:game',({detail})=>{if(detail?.phase==='parry')emit('studio:discover',{id:'arcade'})});
window.addEventListener('studio:discover',({detail})=>{const result=saveDiscovery(privateStorage,detail?.id);if(!result.new)return;emit('studio:discovery',{id:detail.id,count:result.found.length,complete:result.found.length===DISCOVERIES.length});if(selected==='about')content.querySelector('.studio-discovery')?.replaceWith(discoverySection())});
const loadingBar=document.querySelector('.scene-loader');
let progress=0;
window.addEventListener('studio:progress',({detail})=>{
 if(sceneState==='failure')return;
 progress=Math.max(progress,Math.min(100,Math.round(detail.percent)));
 loadingBar.style.setProperty('--progress',progress/100);
 loadingBar.setAttribute('aria-valuenow',progress);
 loadingBar.querySelector('.loader-number').textContent=String(progress).padStart(2,'0');
});
window.addEventListener('studio:complete',({detail})=>{
 document.body.dataset.loadState='complete';
 loadingBar.setAttribute('aria-hidden','true');
 if(detail.degraded)status.textContent=language==='zh'?'部分物件暂未载入。':'Some objects could not load.';
});
window.addEventListener('studio:ready',()=>{sceneState='ready';document.body.dataset.sceneState=sceneState;status.textContent='';emit('studio:select',{id:selected});if(dialog.open)emitFrame()});
window.addEventListener('studio:failure',()=>{sceneState='failure';document.body.dataset.sceneState=sceneState;document.body.dataset.loadState='failure';loadingBar.setAttribute('aria-hidden','true');status.textContent=t(sceneState)});
window.addEventListener('studio:view',({detail})=>{
 resetViewButton.hidden=!detail.moved;
 if(detail.moved)document.body.dataset.explored='true';
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){const hadPlayer=!!content.querySelector('iframe');disposeMedia();if(hadPlayer){const box=content.querySelector('#media-player');box?.replaceChildren(el('p',t('stopped'),'media-status'))}}});window.addEventListener('pagehide',disposeMedia);
syncLanguage();if(state.id)select(state.id,{historyMode:'none'});if(state.invalidItem)status.textContent=t('overview');

const resetViewButton=document.querySelector('#view-reset');resetViewButton.addEventListener('click',()=>{emit('studio:reset-view',{});document.querySelector('#scene-root canvas')?.focus({preventScroll:true});});
function viewLabels(){const zh=language==='zh';document.querySelector('#view-hint').textContent=zh?'拖动或滚轮，环视工作室':'Drag or scroll to look around';const label=zh?'复位视角':'Reset view';resetViewButton.setAttribute('aria-label',label);resetViewButton.title=label;}
window.addEventListener('studio:language',viewLabels);viewLabels();

initLightMode();initAmbient();
