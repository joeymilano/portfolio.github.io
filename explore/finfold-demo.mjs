// Standalone, in-memory Agent preview. No account, storage or network client.
const paths={
 agent:'M3 12Q9 2 19 12Q9 22 3 12M4 12L1 9V15ZM14 10v.1',
 tasks:'M4 6l2 2 4-4M12 6h8M4 12l2 2 4-4M12 12h8M4 18l2 2 4-4M12 18h8',
 write:'M3 21l4-1L21 6l-3-3L4 17zM15 6l3 3M7 2v6M4 5h6M18 14v6M15 17h6',
 files:'M8 3h8l4 4v11H8zM15 3v5h5M4 7v14h13',
 history:'M3 5v5h5M4 10a8.7 8.7 0 1 1 2.6 9M12 7v6l3 2',
 sun:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1',
 moon:'M18 20a9 9 0 1 1-5-17 10 10 0 0 0 5 17Z',
 lang:'M3 6h12M9 3v3M5 9q2 5 7 7M12 6q-1 7-8 11M12 21l5-12 5 12M14 17h6',
 plus:'M12 4v16M4 12h16',right:'M3 12h18m-8-8 8 8-8 8',left:'M21 12H3m8-8-8 8 8 8',
 open:'M5 19 19 5M6 5h13v13',send:'M12 21V3M5 10l7-7 7 7',
 speed:'M4 16a9 9 0 1 1 16 0l-2 3H6ZM12 14l4-6M5 11h1M12 5v1M18 11h1',
 redo:'M3 4v6h6M3 10a9 9 0 1 1 1 7',copy:'M9 9h12v12H9zM15 6V3H3v12h3',
 photo:'M3 7h4l2-3h6l2 3h4v13H3ZM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 music:'M9 17V5l11-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 game:'M7 6h10q4 0 5 11 0 4-6-1H8q-6 5-6 1Q3 6 7 6ZM6 11h4M8 9v4M15 12h.1M18 10h.1',
};
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
const assets=new URL('./assets/finfold/',import.meta.url);
const avatar=`<img alt="" src="${assets}lan.webp">`;
const mark=`<img alt="" src="${assets}favicon-48.png">Finfold`;

function draftPair(prompt,zh,variant){
 const lines=prompt.replace(zh?/^(?:请)?(?:帮我)?(?:写|介绍|发布|宣传|推广)(?:一篇|一下|一个|一条)?[：:\s]*/:/^(?:please )?(?:write|draft|create) (?:a |an )?(?:post |story )?(?:about |for )?/i,'')
  .split(zh?/[。！？\n]+/:/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
 const first=lines.shift()||prompt;
 const title=first.replace(/[.!?。！？]+$/,'')||first;
 const body=lines.join(zh?'。':' ');
 const subject=Array.from(title).slice(0,zh?24:70).join('');
 const more=body?(zh?'\n\n'+body+'。':'\n\n'+body):'';
 const tag=/(作品集|portfolio)/i.test(prompt)?4:/(摄影|街拍|照片|photo|camera)/i.test(prompt)?0:/(游戏|试玩|game|playthrough)/i.test(prompt)?1:/(音乐|歌|专辑|music|album|song)/i.test(prompt)?2:3;
 const [question,topic]=zh?[
  ['哪一张让你想停下来多看一会儿？','摄影日记'],['第一局，你会怎么选？','独立游戏'],
  ['你会在哪个时刻听这首歌？','独立音乐'],['哪个细节让你印象最深？','创作日记'],['走进来，你会先点哪里？','作品集']
 ][tag]:[
  ['Which frame makes you pause?','Photography'],['What would you try on your first playthrough?','IndieGame'],
  ['When would you put this on repeat?','IndieMusic'],['Which detail stands out to you?','WorkInProgress'],['Where would you click first?','Portfolio']
 ][tag];
 const opening=zh?['从相册里挑了几张，想给你们看看。','想找几位朋友当第一批玩家。','戴上耳机，给我几分钟。','给朋友们看个新东西。','邀请大家来我的工作室坐坐。'][tag]:
  ['A few frames from behind the lens.','I’m looking for a few playtesters.','A small update from the recording desk.','A little update from my studio.','Consider this an invitation to my studio.'][tag];
 const story=zh?[
  [opening,'看完记得告诉我第一感觉。'],['从一个小念头开始。','你会把它分享给谁？'],['','你注意到的第一个细节是什么？']
 ][variant]:[
  [opening,'I’d love to hear your first impression.'],['It started with a small idea.','Who would you share it with?'],['','Tell me the first detail you noticed.']
 ][variant];
 const full=title+(zh?'。':'.')+more;
 return [
  [full+'\n\n'+question+'  #'+topic,question+'\n\n'+full,title+'\n\n#'+topic][variant],
  variant===2?title+'\n\n'+story[1]:story[0]+'\n\n'+full+'\n\n'+story[1],
  zh?['给「'+subject+'」选一张封面','检查标题、署名和链接','分别核对小红书和朋友圈的预览']:
   ['Choose a cover for “'+subject+'”','Check the headline, credits and links','Preview both Threads and LinkedIn posts']
 ];
}

export function mountFinfold(host,{lang='en',mode='day',onOpenProduct}={}){
 const root=document.createElement('div');
 root.className='fd-demo';
 host.append(root);
 let zh=lang==='zh',dark=mode==='night',folded=false,page='home',previous='home',prompt='',sample=0,tone=0,tab=0,current=null;
 const library=[];
 const t=(cn,en)=>zh?cn:en;
 const find=s=>root.querySelector(s);
 const action=(name,label,symbol,cls='',show=true)=>`<button type="button" data-act="${name}" class="${cls}" aria-label="${label}" title="${label}">${symbol?icon(symbol):''}${show?`<span>${label}</span>`:''}</button>`;
 const tool=(name,label,symbol,cls='')=>action(name,label,symbol,cls,false);
 const examples=()=>zh?[
  '我把作品集做成了一间可以逛的 3D 工作室。点开桌上的电脑能试玩，唱片机里还藏着我的歌。',
  '我用相机记录了上海雨后的凌晨。十二张街拍里，只有最后一张出现了行人。',
  '我做了一款只有一分钟的独立游戏。你要在末班车开走前，决定带哪件行李。',
  '新歌《晚班车》写好啦。开头的鼓点来自昨晚录下的地铁关门声。'
 ]:[
  'I turned my portfolio into a 3D studio. Play a game on the computer or put one of my songs on the turntable.',
  'I photographed Shanghai after a night of rain. Twelve frames, and the first person appears in the very last one.',
  'I made a one-minute game about catching the last train. There’s only room for one piece of luggage.',
  'I finished a new song called Last Train. The opening beat comes from the sound of the subway doors closing.'
 ];
 const theme=()=>tool('language',t('English','中文'),'lang')+tool('theme',dark?t('浅色','Light mode'):t('深色','Dark mode'),dark?'sun':'moon');
 const hint=()=>t('本地演示 · 离线生成，不会发布','Local demo · Offline drafts, no publishing');
 const product=()=>t('打开 Finfold','Open Finfold');
 function home(){
  return `<div class="fd-welcome">
   <div class="fd-intro"><div class="fd-face"><div>${avatar}</div></div><h2>${t('今天想做点什么？','What are we working on today?')}</h2></div>
   <div class="fd-call"><div><strong>${t('先试写两篇发布草稿','Try writing your first two posts')}</strong>
    <p>${t('写下你的想法，或用作品集示例试试。两篇都能直接改。','Share an idea or try the portfolio example for two editable drafts.')}</p></div>
    <button type="button" class="fd-primary" data-act="try">${t('去试写','Start')}${icon('right')}</button>
   </div>
   <div class="fd-input">
    <textarea aria-label="${t('输入你的想法','Describe your idea')}" maxlength="600" placeholder="${t('比如：把我的新作品介绍给大家…','e.g. Introduce my latest project…')}"></textarea>
    <div class="fd-row">${tool('sample',t('换个示例','Next example'),'plus')}${action('tone',zh?['快速','提问','简短'][tone]:['Quick','Question','Short'][tone],'speed','fd-tone')}
    ${tool('send',t('生成两篇草稿','Write two drafts'),'send','fd-primary fd-send')}</div>
   </div>
   <div class="fd-examples">${['photo','game','music'].map((s,i)=>action('example'+i,zh?['摄影发布','游戏上新','新歌分享'][i]:['Photos','Game','Song'][i],s)).join('')}</div>
  </div>`;
 }
 function results(){
  const labels=current.zh?['小红书','朋友圈']:['Threads','LinkedIn'];
  labels.push(t('待办','Tasks'));
  return `<div class="fd-result">
   <div class="fd-row fd-result-top">${action('home',t('返回','Back'),'left')}<strong>${t('两篇发布草稿','Your two drafts')}</strong>${action('new',t('新建','New'),'plus')}</div>
   <div class="fd-tabs">${labels.map((label,i)=>action('tab'+i,label,null,i===tab?'fd-active':'')).join('')}</div>
   <div class="fd-input fd-editor">${tab===2?current.tasks.map((_,i)=>`<label><input type="checkbox" data-task="${i}" ${current.done[i]?'checked':''}><span></span></label>`).join(''):
    `<textarea aria-label="${labels[tab]}" maxlength="2000"></textarea>`}
    <div class="fd-row">
    ${tab===2?'<span class="fd-count"></span>':action('rewrite',t('换个写法','Rewrite'),'redo')+tool('undo',t('撤回改写','Undo rewrite'),'left','fd-undo')}
    <span class="fd-info" role="status"></span>${action('copy',t('复制','Copy'),'copy','fd-primary')}</div>
   </div>
  </div>`;
 }
 function history(){
  return `<div class="fd-result"><div class="fd-row fd-result-top">${action('back',t('返回','Back'),'left')}<strong>${t('本次体验的草稿','Drafts this session')}</strong>${action('new',t('新建','New'),'plus')}</div>
   <div class="fd-history">${library.length?library.map((_,i)=>action('batch'+i,'','files')).join(''):`<p>${t('这里会保留你这次体验写下的草稿。','Your drafts will appear here during this visit.')}</p>${action('try',t('试写两篇','Try two drafts'),'write','fd-primary')}`}</div></div>`;
 }
 function render(){
  root.lang=zh?'zh-CN':'en';
  root.dataset.theme=dark?'night':'day';
  root.dataset.fold=String(folded);
  root.innerHTML=`<div class="fd-shell">
   <aside class="fd-side">
    <div class="fd-mark">${mark}</div>
    <div class="fd-tools">${theme()}</div>
    ${action('home',t('智能体','Agent'),'agent',page==='home'?'fd-active':'')}
    ${action('new',t('新建草稿','New draft'),'write')}
    ${action('tasks',t('任务','Tasks'),'tasks',page==='result'&&tab===2?'fd-active':'')}
    ${action('library',t('内容库','Library'),'files',page==='history'?'fd-active':'')}
    ${action('open',product(),'open','fd-product')}
    ${action('fold',folded?t('展开侧栏','Expand'):t('收起侧栏','Collapse'),folded?'right':'left')}
   </aside>
   <div class="fd-stage">
    <div class="fd-top"><div class="fd-agent">${avatar}${t('岚','Lan')}</div>
    <button type="button" class="fd-mark" data-act="open" aria-label="${product()}">${mark}${icon('open')}</button>
    <div class="fd-mini">${theme()}</div>${tool('library',t('历史草稿','Draft history'),'history')}</div>
    <div class="fd-scroll">${page==='home'?home():page==='history'?history():results()}</div>
    <div class="fd-notice">${hint()}</div>
   </div></div>`;
  if(page==='home'){
   find('textarea').value=prompt;
   find('.fd-send').disabled=!prompt.trim();
  }else if(page==='history'){
   root.querySelectorAll('.fd-history button[data-act^=batch]').forEach((button,i)=>{
    button.querySelector('span').textContent=library[i].prompt;
    button.removeAttribute('title');button.removeAttribute('aria-label');
   });
  }else if(tab===2){
   root.querySelectorAll('label span').forEach((node,i)=>node.textContent=current.tasks[i]);
   count();
  }else{
   find('textarea').value=current.drafts[tab];
   find('.fd-undo').hidden=!current.undo[tab];
  }
 }
 function count(){find('.fd-count').textContent=current.done.filter(Boolean).length+' / 3';}
 function create(source){
  const [a,b,tasks]=draftPair(source,zh,tone);
  current={prompt:source,zh,drafts:[a,b],tasks,done:[false,false,false],versions:[tone,tone],undo:[]};
  library.unshift(current);
 }
 function generate(source){
  if(!source.trim())return;
  prompt=source.trim();create(prompt);
  tab=0;page='result';render();
 }
 function copy(){
  const text=tab===2?current.tasks.map((s,i)=>(current.done[i]?'☑ ':'☐ ')+s).join('\n'):current.drafts[tab];
  const field=find('textarea')||document.createElement('textarea');
  if(tab===2){
   field.className='fd-copy-field';field.readOnly=true;field.value=text;root.append(field);
  }
  field.focus({preventScroll:true});field.select();
  let ok=false;
  try{ok=document.execCommand('copy');}catch{}
  if(ok){
   if(tab===2)field.remove();else field.setSelectionRange(0,0);
   find('[data-act=copy]').focus({preventScroll:true});
  }else if(tab===2){
   field.className='fd-manual';field.onblur=()=>field.remove();
  }
  find('.fd-info').textContent=ok?t('已复制','Copied'):t('请手动复制','Copy manually');
 }
 function click(e){
  const button=e.target.closest('button[data-act]');
  if(!button)return;
  const key=button.dataset.act;
  let focus='';
  if(key==='open')return onOpenProduct?.();
  if(key==='send')return generate(prompt);
  if(key==='try')return generate(prompt.trim()||examples()[0]);
  if(key==='copy')return copy();
  if(key==='theme')dark=!dark;
  if(key==='language')zh=!zh;
  if(key==='fold')folded=!folded;
  if(key==='home'||key==='new'){
   page='home';
   if(key==='new'){prompt='';focus='textarea';}
  }
  if(key==='library'||key==='back'){
   if(page==='history')page=previous;
   else {previous=page;page='history';}
  }
  if(key==='tasks'){
   if(!current||(page==='home'&&prompt.trim()&&prompt.trim()!==current.prompt)){
    prompt=prompt.trim()||examples()[0];create(prompt);
   }
   page='result';tab=2;
  }
  if(key.startsWith('batch')){
   current=library[Number(key.slice(5))];prompt=current.prompt;page='result';tab=0;
  }
  if(key.startsWith('tab'))tab=Number(key.slice(3));
  if(key==='sample'||key.startsWith('example')){
   sample=key==='sample'?(sample+1)%4:Number(key.slice(-1))+1;
   prompt=examples()[sample];focus='textarea';
  }
  if(key==='tone')tone=(tone+1)%3;
  if(key==='rewrite'){
   current.undo[tab]=[current.drafts[tab],current.versions[tab]];
   const v=current.versions[tab]=(current.versions[tab]+1)%3;
   current.drafts[tab]=draftPair(current.prompt,current.zh,v)[tab];
  }
  if(key==='undo'){
   [current.drafts[tab],current.versions[tab]]=current.undo[tab];current.undo[tab]=null;
  }
  render();
  if(focus)find(focus)?.focus();
  else if(!e.detail){
   const candidates=[...root.querySelectorAll(`[data-act="${key}"]`)];
   candidates.find(b=>b.offsetWidth)?.focus();
  }
 }
 function input(e){
  if(e.target.matches('[data-task]')){
   current.done[Number(e.target.dataset.task)]=e.target.checked;count();
  }else if(page==='home'){
   prompt=e.target.value;find('.fd-send').disabled=!prompt.trim();
  }else if(tab<2)current.drafts[tab]=e.target.value;
  if(find('.fd-info'))find('.fd-info').textContent='';
 }
 function keys(e){
  if(e.key!=='Escape')e.stopPropagation();
  if(page==='home'&&e.target.matches('textarea')&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
   e.preventDefault();generate(prompt);
  }
 }
 root.addEventListener('click',click);
 root.addEventListener('input',input);
 root.addEventListener('keydown',keys);
 render();
 return ()=>{root.removeEventListener('click',click);root.removeEventListener('input',input);root.removeEventListener('keydown',keys);root.remove();};
}
