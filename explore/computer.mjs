// The desktop lives entirely inside the monitor. Its shadow tree keeps the
// portfolio, Finfold and the game from competing for layout and key events.
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const icons={
 back:icon('<path d="M20 12H4m7-7-7 7 7 7"/>'),
 agent:icon('<path d="M2 14c3.3-6 5.9-5.5 10-1.5s7.9 3.8 9.1-.1c1.7-5.4-4.7-6.6-9.1.1C6.9 20 2 17.1 2 14Z"/>'),
 flight:icon('<path d="M2 11 22 3l-7 18-4-7-9-3Zm9 3L22 3"/>'),
 paint:icon('<path d="M3 16 16 3l5 5L8 21H3Zm10-10 5 5M4 16l4 4"/>')
};

function stylesheet(root,name){
 const link=document.createElement('link');
 link.rel='stylesheet';link.href=new URL('./'+name+'.css?v=20261212-computer1',import.meta.url).href;
 const ready=new Promise((resolve,reject)=>{
  link.onload=resolve;
  link.onerror=()=>{link.remove();reject(new Error(name));};
 });
 root.append(link);return ready;
}

export function mountComputer(host,{lang,mode,close,openProduct,startApp}){
 const zh=lang==='zh',root=host.attachShadow({mode:'open'});
 // On touch devices the software keyboard often changes only the visual
 // viewport. Keep the prompt and send button in the unobscured area.
 const viewport=window.visualViewport;
 function fitKeyboard(){
  const inset=viewport&&viewport.scale===1?window.innerHeight-viewport.height:0;
  const editing=root.activeElement?.tagName==='TEXTAREA';
  if(editing&&inset>100&&host.isConnected){
   host.style.height=Math.min(host.parentElement.clientHeight,viewport.height)+'px';
   host.style.transform='translateY('+viewport.offsetTop+'px)';
  }else{
   host.style.removeProperty('height');host.style.removeProperty('transform');
  }
 }
 viewport?.addEventListener('resize',fitKeyboard);
 viewport?.addEventListener('scroll',fitKeyboard);
 root.addEventListener('focusout',()=>queueMicrotask(fitKeyboard));
 const shell=document.createElement('div');
 const apps=[['agent','Finfold'],['flight',zh?'浦江夜航':'Paper Jet'],['paint',zh?'像素画板':'Pixel art']];
 const home=zh?'回到房间':'Room';
 shell.className='desktop';
 shell.innerHTML=`<header>
  <button class="back" title="${home} (Esc)">${icons.back}<span>${home}</span></button>
  <nav aria-label="${zh?'电脑应用':'Applications'}">${apps.map(([id,label])=>`<button data-app="${id}" aria-pressed="false">${icons[id]}<span>${label}</span></button>`).join('')}</nav>
  <time aria-label="${zh?'上海时间':'Shanghai time'}"></time>
 </header><main></main>`;
 const content=shell.querySelector('main');
 const prompt=document.createElement('slot');root.append(prompt);
 const tabs=Array.from(shell.querySelectorAll('[data-app]'));
 const clock=shell.querySelector('time');
 const locale=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai'});
 function tick(){clock.textContent=locale.format(new Date());}
 tick();const timer=setInterval(tick,15000);
 let current,disposed=false;
 const running=new Map();
 const css=stylesheet(root,'computer');
 const ready=css.then(()=>{if(!disposed)prompt.replaceWith(shell);});
 ready.catch(()=>{
  if(!disposed){
   const wait=host.querySelector('.computer-wait');
   const leave=document.createElement('button');leave.textContent=home;leave.onclick=close;
   wait.replaceChildren(leave);
  }
 });
 async function open(id){
  if(current===id||disposed)return;
  // A flight gets a clean restart when the visitor comes back. Keep their
  // writing and drawing intact when moving between windows in this session.
  const game=running.get('flight');
  if(game){game.dispose?.();game.view.remove();running.delete('flight');}
  current=id;
  for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.app===id));
  for(const [name,app] of running)app.view.hidden=name!==id;
  if(running.has(id))return;
  const view=document.createElement('section');
  view.className='app';view.setAttribute('aria-label',apps.find(([k])=>k===id)[1]);
  const loading=document.createElement('div');loading.className='wait';loading.setAttribute('role','status');
  loading.textContent=zh?'打开中…':'Opening…';view.append(loading);content.append(view);
  const app={view};running.set(id,app);
  const options={lang,mode,onOpenProduct:openProduct,onPlay:()=>open('flight'),close};
  try{
   let mount;
   if(id==='agent'){
    const [module]=await Promise.all([import('./finfold-demo.mjs?v=20261212-computer1'),stylesheet(root,'finfold-demo')]);
    mount=module.mountFinfold;
   }else if(id==='flight')mount=(await import('./desk-game.mjs?v=20261212-computer1')).mountGame;
   else mount=(await import('./pixel-desk.mjs?v=20261212-computer1')).mountPaint;
   await ready;
   if(disposed||app!==running.get(id))return;
   loading.remove();
   app.dispose=mount(view,options);
  }catch(error){
   if(disposed||app!==running.get(id))return;
   console.warn('Computer app unavailable',error);
   const retry=document.createElement('button');
   retry.textContent=zh?'未能打开，点此重试':'Could not open. Try again';
   retry.onclick=()=>{running.delete(id);view.remove();current=null;open(id);};
   loading.replaceChildren(retry);view.replaceChildren(loading);
  }
 }
 shell.querySelector('.back').onclick=close;
 for(const tab of tabs)tab.onclick=()=>open(tab.dataset.app);
 open(startApp==='paint'?'paint':'agent');
 return ()=>{
  disposed=true;clearInterval(timer);
  viewport?.removeEventListener('resize',fitKeyboard);
  viewport?.removeEventListener('scroll',fitKeyboard);
  for(const {dispose} of running.values())dispose?.();
  running.clear();root.replaceChildren();
 };
}
