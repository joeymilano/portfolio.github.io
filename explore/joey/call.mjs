import {Turns,intent} from './tour.mjs?v=20270101-voice1'
const api='https://joey-studio-90-7m4p.super666joey.workers.dev/api/'
const stylesheet=new URL('./stage.css?v=20270101-voice1',import.meta.url).href
let styles
function loadStyles(){
 if(!styles)styles=new Promise(resolve=>{
  const link=document.createElement('link');link.rel='stylesheet';link.href=stylesheet
  link.onload=()=>resolve(true)
  link.onerror=()=>{link.remove();styles=null;resolve(false)}
  document.head.append(link)
 })
 return styles
}

export function install(slot,language,modal,exit,emitFrame){
 const zh=language==='zh',t=(cn,en)=>zh?cn:en
 const life=new AbortController(),{signal}=life
 let disposed=false,previousLight=null,available=false,pending=false
 const shell=document.createElement('dialog')
 shell.id='joey-cinema'
 shell.setAttribute('aria-label',t('与 AI Joey 对话','Talk to AI Joey'))
 const terms='<a href="https://vivix.ai/terms-of-service" target="_blank" rel="noopener">'+t('服务条款','terms')+'</a>'
 const privacy='<a href="https://vivix.ai/privacy-policy" target="_blank" rel="noopener">'+t('隐私政策','privacy policy')+'</a>'
 slot.innerHTML=`
 <div class="joey-heading"><i class="joey-bars" aria-hidden="true"></i><strong>${t('和 AI Joey 聊聊','Talk to AI Joey')}</strong><small>01:30</small></div>
 <p>${t('问我《魔都人生》怎么玩，或打断我说「想听歌」。','Ask about my Shanghai game. Interrupt me with “Play something you wrote.”')}</p>
 <div id="choices" hidden>
 <p>${t('中文预录问候后由 AI 实时回答。90 秒含连接和结尾 4 秒作品展示。不开摄像头。','A recorded Mandarin hello leads into live AI replies in English or Chinese. The 90 seconds include connection time and a 4-second outro. No camera.')}</p>
 <label><input type="checkbox" id="agree"><span>${t('我已满 18 岁，接受 '+terms+' 并了解'+privacy+'。同意 Vivix 和腾讯云 TRTC 处理文字或语音（可能含声纹）。本站不保存对话，Vivix 可能留存数据用于模型改进。','I’m 18+, accept the '+terms+', have read the '+privacy+' and agree to Vivix and Tencent TRTC processing my text or voice, including possible voiceprints. This site does not save chats. Vivix may retain data for model improvement.')}</span></label>
 <div class="joey-actions"><button id="voice" type="button" disabled>${t('开麦聊聊','Start voice chat')}</button><button id="typing" type="button" disabled>${t('只用文字','Use text')}</button></div>
 </div>
 <div role="status" id="notice"></div>`
 shell.innerHTML=`
 <section id="dialogue" data-step="chat" data-view="room">
 <div id="liveview"></div><video playsinline preload="none" id="intro" disablepictureinpicture></video>
 <div class="veil"></div>
 <div class="mast"><div id="autograph"></div><span>SHANGHAI &nbsp; / &nbsp; AI STUDIO</span></div>
 <div class="bar"><button id="skip" hidden>${t('返回工作室','Back to studio')}</button><span id="seconds">01:30</span><button id="leave">${t('结束对话 ×','End call ×')}</button></div>
 <div id="project" hidden>
 <p class="eyeline" id="location"></p>
 <h2 id="artifact"></h2><p id="detail"></p>
 <div class="actions"><button id="spin" hidden>${t('播放试听','Play sample')}</button><a id="visit" rel="noopener" target="_blank"></a></div>
 <div id="track" hidden><i></i></div></div>
 <div id="deck">
 <nav id="views" aria-label="${t('选择镜头','Change camera')}"><button data-to="joey">01　Joey</button><button data-to="games">02　${t('街机','Arcade')}</button><button data-to="music">03　${t('唱片机','Vinyl')}</button></nav>
 <div id="chat">
 <div id="caps" aria-live="polite"></div>
 <div class="state"><b></b><span id="status" role="status"></span><button id="resume" hidden>${t('点一下听声音','Tap for sound')}</button></div>
 <div id="ask"><button id="mic" type="button" aria-pressed="false">${t('开麦','Mic on')}</button><input id="line" autocomplete="off" aria-label="${t('问 AI Joey','Ask AI Joey')}" placeholder="${t('随时插话，或打字提问…','Interrupt or type a question…')}" maxlength="160"><button id="submit" aria-label="${t('发送','Send')}" type="button">↑</button></div>
 </div>
 <div id="recap" hidden><strong id="result"></strong><span id="receipt" role="status"></span><button id="backToRoom">${t('继续逛工作室 ↗','Explore the room ↗')}</button></div>
 </div></section>`
 const elements=new Map([...shell.querySelectorAll('[id]'),...slot.querySelectorAll('[id]')].map(x=>[x.id,x]))
 const $=id=>elements.get(id)
 const el=$('dialogue'),intro=$('intro')
 function enter(){
  previousLight=document.documentElement.dataset.lightMode
  document.documentElement.dataset.lightMode='day'
  document.body.dataset.joey='active'
  window.dispatchEvent(new CustomEvent('joey:call',{detail:true}))
  modal.close();emitFrame()
  document.body.append(shell);shell.showModal();$('leave').focus({preventScroll:true})
 }
 function dispose(){
  if(disposed)return
  disposed=true
  life.abort()
  if(started&&!ended)finish(t('下次见。','See you.'))
  clearTimeout(cutTimer);clearTimeout(pendingShot);clearTimeout(entryTimer);clearInterval(clock);clearTimeout(duckTimer)
  sceneChange++;cutRecord(true);release()
  intro.pause();intro.removeAttribute('src');intro.load()
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{})
  if(previousLight){
   delete document.body.dataset.joey
   document.documentElement.dataset.lightMode=previousLight
   window.dispatchEvent(new CustomEvent('studio:tour',{detail:{id:'room'}}))
   window.dispatchEvent(new CustomEvent('joey:call',{detail:false}))
  }
  shell.close();shell.remove()
  slot.replaceChildren()
 }

const views=[...$('views').querySelectorAll('[data-to]')],turns=new Turns(), resumes=new Set()
const signature=document.querySelector('svg.signature')?.cloneNode(true)
if(signature){signature.querySelector('title')?.remove();signature.removeAttribute('aria-labelledby');signature.setAttribute('aria-hidden','true')}
if(signature)$('autograph').append(signature)
const status=t=>$('status').textContent=t, caption=t=>$('caps').textContent=t
const event=(type,value)=>window.dispatchEvent(new CustomEvent('joey:state',{detail:{type,value}}))
const tell=(msg)=>$('notice').textContent=msg
let view='room',started=false,ended=false,owner,clock,deadline,watchdog,requesting=false
let upstreamEnd=Infinity,closingShot=false,rtc,ws,pub,ctx,raw,tx,hold,feed,joined=false,ready=false,video=false,busy=false,queued='',waiting,answer='',cutTimer,entryTimer,pendingShot,sceneChange=0,sdk
const song=new Audio()
song.preload='none';song.src='/explore/joey/silk.mp3'
let musicBus,songBuffer,recording,recordAt=0,offset=0,soundToken=0,ducking=false,duckTimer
const state=()=>{if(ready&&!ended)status(raw?t('正在听 · 可以随时打断','Listening · Interrupt anytime'):t('文字对话 · 麦克风已关闭','Text chat · Mic off'))}
const emit=()=>window.dispatchEvent(new CustomEvent('studio:tour',{detail:{id:view,playing:!!recording}}))
function audio(){
 if(!ctx){
  ctx=new AudioContext()
  const opening=ctx.createMediaElementSource(intro);opening.connect(ctx.destination)
  musicBus=ctx.createGain();musicBus.gain.value=.56;musicBus.connect(ctx.destination)
 }
 if(ctx.state!=='running')ctx.resume().catch(()=>{$('resume').hidden=false})
}
function loadSong(){
 return songBuffer??=fetch(song.src).then(r=>r.arrayBuffer()).then(x=>ctx.decodeAudioData(x)).catch(()=>{songBuffer=null;return null})
}
function duck(on){
 ducking=on;clearTimeout(duckTimer)
 if(musicBus&&ctx.state!=='closed')musicBus.gain.setTargetAtTime(on?.095:.60,ctx.currentTime,on?.045:.28)
 if(on)duckTimer=setTimeout(()=>duck(false),7300)
}
function cutRecord(reset=false){
 soundToken++
 if(recording){offset+=ctx.currentTime-recordAt;recording.onended=null;recording.stop();recording.disconnect();recording=null;emit()}
 if(reset||offset>=27.95)offset=0
 $('spin').textContent=offset?t('继续播放','Resume'):t('播放试听','Play sample')
 $('track').firstElementChild.style.width=offset/28*100+'%'
}
async function spin(){
 if(disposed||recording||view!=='music')return
 const token=++soundToken
 audio()
 const buffer=await loadSong()
 if(view!=='music'||token!==soundToken)return
 if(!buffer||ctx.state!=='running'){$('spin').textContent=t('点此试听','Tap to play');return}
 recording=ctx.createBufferSource();recording.buffer=buffer;recording.connect(musicBus)
 recordAt=ctx.currentTime;recording.onended=()=>cutRecord(true)
 recording.start(0,offset);$('spin').textContent=t('暂停试听','Pause')
 event('record');emit()
 function progress(){if(recording&&token===soundToken){$('track').firstElementChild.style.width=Math.min(100,(offset+ctx.currentTime-recordAt)/buffer.duration*100)+'%';requestAnimationFrame(progress)}}
 progress()
}
$('spin').onclick=()=>recording?cutRecord():spin()
function project(id){
 const game=id==='games'
 $('project').hidden=!game&&id!=='music'
 if($('project').hidden)return
 $('location').textContent=game?'02　/　ARCADE · 1992':'03　/　VINYL · 00:28'
 $('artifact').textContent=game?t('魔都人生','Modu Life'):t('丝电回路','Silk Circuit')
 $('detail').textContent=game?t('十八岁，五张牌。你会在上海过怎样的一生？','Shanghai, age 18. What will you do with five cards?'):'Silk Circuit　/　Joey Zhao'
 $('visit').textContent=game?t('进入游戏 ↗','Play ↗'):t('听完整版 ↗','Full track ↗')
 $('visit').href=game?'https://modulife.pages.dev/':'https://music.163.com/#/song?id=3428818648'
 $('spin').hidden=$('track').hidden=game
}
function move(id,play=false){
 if(disposed)return
 clearTimeout(pendingShot);clearTimeout(cutTimer)
 const epoch=++sceneChange
 if(id!=='music')cutRecord(true)
 view=id;el.dataset.view=view;emit();event('view',id)
 views.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.to===id)))
 $('project').hidden=true
 if(view!=='joey'){delete el.dataset.live;stopIntro()}
 if(view==='games'||view==='music'){
  setTimeout(()=>{if(epoch===sceneChange)project(id)},matchMedia('(prefers-reduced-motion: reduce)').matches?0:410)
  if(view==='music'&&play&&!recording){
   const token=++soundToken
   setTimeout(()=>{if(token===soundToken&&epoch===sceneChange)spin()},660)
  }
 }else if(view==='joey'&&ready&&!ended){
  cutTimer=setTimeout(()=>{if(epoch===sceneChange&&!ended)el.dataset.live=''},540)
 }
}
function gate(on){
 if(!rtc||!pub)return
 try{rtc.setRemoteAudioVolume(pub,on?100:0)}catch{}
 event(on?'audible':'gated')
}
function stopIntro(){
 clearTimeout(entryTimer);intro.pause();delete el.dataset.intro
 if(!disposed&&ready&&!ended&&view==='joey')el.dataset.live=''
}
function interrupt(id,manual=false){
 clearTimeout(pendingShot)
 if(manual&&turns.active&&busy)send({type:'response.cancel',response_id:turns.active})
 turns.interrupt(id);waiting=null;answer='';busy=false;gate(false);stopIntro();caption('')
}
function direct(text){
 const action=intent(text,view)
 if(action==='pause'){cutRecord();return}
 if(!action)return
 if(action==='games'&&/1992|一九九二/.test(text)&&view==='joey'){
  const epoch=turns.epoch
  pendingShot=setTimeout(()=>{if(turns.epoch===epoch&&!ended)move('games')},3650)
 }else if(action!==view||action==='music')move(action,true)
}
views.forEach(button=>button.onclick=()=>{
 if(started&&!ended){queued='';interrupt(null,true);duck(false);if(ready)state();else status(t('正在连接…','Connecting…'))}
 if(button.dataset.to==='joey'&&(!started||ended)){move('desk');button.setAttribute('aria-pressed','true')}
 else move(button.dataset.to,true)
})
function micUI(){
 $('mic').textContent=raw?t('关麦','Mute'):t('开麦','Mic on');$('mic').setAttribute('aria-pressed',String(!!raw))
}
let permission=0
function release(){
 permission++;requesting=false
 raw?.getTracks().forEach(t=>t.stop());raw=null
 tx?.getTracks().forEach(t=>t.stop());tx=null
 feed?.disconnect();hold?.disconnect();feed=null;hold=null
 if(joined&&rtc)rtc.stopLocalAudio().catch(()=>{})
 micUI()
}
async function publish(){
 if(!joined||!raw||!rtc||ended||document.hidden)return
 const tag=permission
 try{
  await rtc.startLocalAudio({option:{audioTrack:(tx||raw).getAudioTracks()[0],profile:'standard'}})
  if(tag!==permission||ended)return
  hold?.port.postMessage('open');event('publishing');state()
 }catch{if(tag===permission){release();status(t('开麦失败，可以打字提问','Mic unavailable. Type instead.'))}}
}
async function capture(){
 const tag=++permission
 requesting=true
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})
  if(tag!==permission||ended||document.hidden){stream.getTracks().forEach(t=>t.stop());return false}
  raw=stream;micUI()
  raw.getAudioTracks()[0].onended=()=>{if(raw===stream){release();state()}}
  try{
   await ctx.audioWorklet.addModule('/explore/joey/hold.js')
   if(tag!==permission)return false
   feed=ctx.createMediaStreamSource(raw)
   hold=new AudioWorkletNode(ctx,'first-words',{outputChannelCount:[1]})
   const dest=ctx.createMediaStreamDestination()
   tx=dest.stream
   feed.connect(hold).connect(dest)
   hold.port.onmessage=()=>{if(tag===permission&&!ready&&!ended){stopIntro();status(t('听到你了 · 正在接通','I hear you · Connecting'))}}
  }catch{hold=null;tx=null}
  if(tag!==permission)return false
  await publish()
  return true
 }catch{return false}
 finally{if(tag===permission)requesting=false}
}
$('mic').onclick=async()=>{
 if(ended)return
 if(raw||requesting){release();if(ready)state();else status(t('正在连接 · 麦克风已关闭','Connecting · Mic off'));return}
 audio();status(t('请允许麦克风','Allow microphone access'))
 if(!await capture()&&!ended)status(t('麦克风不可用，可以打字提问','Mic unavailable. Type instead.'))
}
function send(obj){if(!ended&&ws?.readyState===1)ws.send(JSON.stringify(obj))}
function ask(text){
 if(!text||ended)return
 interrupt(null,true);direct(text);caption(t('你　','You　')+text)
 if(!ready){queued=text;status(t('接通后发送','Sending when connected'));return}
 const id='ask_'+crypto.randomUUID().slice(0,12)
 waiting=id;queued='';status(t('Joey 正在想…','Joey is thinking…'))
 send({type:'conversation.item.create',item:{type:'message',id,role:'user',content:[{type:'input_text',text}]}})
}
$('submit').onclick=e=>{e.preventDefault();const text=$('line').value.trim();if(text){$('line').value='';ask(text)}}
$('line').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();$('submit').click()}}
function message(e){
 if(ended)return
 let d;try{d=JSON.parse(e.data)}catch{return}
 const id=d.response_id||d.response?.id
 switch(d.type){
 case 'conversation.item.created':
  if(waiting&&d.item?.id===waiting){waiting=null;send({type:'response.create'});busy=true}
  break
 case 'input_audio.speech_started':
  if(!raw)return
  queued='';interrupt(d.item_id);duck(true);status(t('听你说…','Listening…'));event('listening');break
 case 'conversation.item.input_audio_transcription.completed':
  if(turns.accepts(d.item_id)&&d.transcript&&raw){const speech=intent(d.transcript,view)==='games'?d.transcript.replace(/接机|阶机|街基|街鸡/g,'街机'):d.transcript;caption(t('你　','You　')+speech);direct(speech);event('heard');status(t('Joey 正在想…','Joey is thinking…'))}
  break
 case 'response.created':
  if(turns.response(id)){busy=true;answer=''}break
 case 'response.output_text.delta':
  if(turns.acceptsResponse(id)){answer+=d.delta||'';caption(answer)}break
 case 'response.output_text.done':
  if(turns.acceptsResponse(id)){answer=d.text||answer;caption(answer)};break
 case 'response.render.started':
  if(turns.acceptsResponse(id)){stopIntro();gate(true);duck(true);status(raw?t('AI Joey · 随时可以打断','AI Joey · Interrupt anytime'):t('AI Joey · 麦克风已关闭','AI Joey · Mic off'));event('render')}
  break
 case 'response.done':
  if(d.response?.status==='cancelled')event('cancelled')
  if(turns.acceptsResponse(id)){
   busy=false
   if(d.response?.status==='cancelled'){gate(false);turns.interrupt()}
   clearTimeout(duckTimer);duckTimer=setTimeout(()=>duck(false),480);state()
   if(d.response?.status!=='cancelled'&&!answer.trim())status(t('没听到回复？可以换个问法','No reply? Try asking another way.'))
  }
  break
 case 'error':waiting=null;busy=false;state();break
 case 'session.closed':disconnect();break
 }
}
async function post(path){
 const r=await fetch(api+path,{credentials:'omit',referrerPolicy:'no-referrer',method:'POST',headers:{'Content-Type':'application/json','X-Studio-Client':'studio-v2'},body:JSON.stringify({owner,consent:'2027-01-a'}),keepalive:path==='close',cache:'no-store'})
 const obj=await r.json()
 if(!r.ok)throw Error(obj.state||'error')
 return obj
}
function explore(title){
 $('deck').hidden=false;$('chat').hidden=true;$('recap').hidden=false;$('leave').hidden=$('seconds').hidden=true;$('skip').hidden=false
 el.dataset.step='done';$('result').textContent=title
 if(view==='joey'||view==='room')move('desk')
 for(const b of views)b.setAttribute('aria-pressed',String(b.dataset.to===(view==='desk'?'joey':view)))
}
function disconnect(){
 if(ended)return
 if(upstreamEnd!==Infinity&&deadline-Date.now()<=5500)finish(t('谢谢你来。','Thanks for visiting.'),true)
 else finish(t('连线已结束','Disconnected'))
}
function lastFrame(){
 clearInterval(clock);closingShot=false;cutRecord()
 $('seconds').hidden=true;$('leave').hidden=true;$('skip').hidden=false
 $('result').textContent=t('90 秒到了，下次见。','Time’s up. See you soon.');event('ended')
}
async function finish(title,tail=false){
 if(ended||!started)return
 ended=true;closingShot=tail
 if(!tail)clearInterval(clock)
 clearTimeout(watchdog);clearTimeout(cutTimer);clearTimeout(pendingShot)
 stopIntro();delete el.dataset.live;gate(false);release();if(!tail)cutRecord();duck(false)
 try{ws?.close()}catch{}
 if(rtc){const client=rtc;rtc=null;client.exitRoom().catch(()=>{}).finally(()=>client.destroy())}
 ws=null;resumes.clear();$('liveview').replaceChildren();intro.removeAttribute('src');intro.load()
 caption('');$('line').value='';turns.interrupt();turns.items.clear()
 explore(title);$('receipt').textContent=t('正在确认关闭…','Closing…')
 if(tail){
   $('seconds').hidden=false;$('skip').hidden=true;$('leave').hidden=false
   $('leave').textContent=t('结束 ×','End ×');$('leave').onclick=()=>{lastFrame();exit()}
 }else event('ended')
 let res=await post('close').catch(()=>({state:'unknown'}))
 for(let i=0;res.state==='closing'&&i<3;i++){
  await new Promise(resolve=>setTimeout(resolve,1900))
  res=await post('close').catch(()=>({state:'unknown'}))
 }
 $('receipt').textContent=res.state==='closed'?t('会话已关闭','Session closed'):res.state==='idle'?t('没有活跃会话','No open session'):t('已断开，等待服务器回收','Disconnected · Closing on server')
 event('closed',res.state)
}
$('leave').onclick=()=>{finish(t('下次见。','See you soon.'));exit()}
$('visit').onclick=()=>{cutRecord();finish(t('下次见。','See you soon.'));exit()}
$('resume').onclick=async()=>{
 try{audio();await Promise.all([...resumes].map(resume=>resume()));resumes.clear();$('resume').hidden=true}
 catch{status(t('请允许播放声音','Enable audio playback'))}
}
function reveal(){
 if(!video||!joined||ws?.readyState!==1||ended||ready)return
 ready=true;clearTimeout(watchdog);event('ready')
 if(intro.paused||intro.ended)stopIntro()
 if(queued)ask(queued)
 else if(!intro.paused)status(t('预录问候 · 已接通，随时插话','Recorded hello · Connected, speak anytime'))
 else state()
}
function tick(){
 const left=Math.ceil((deadline-Date.now())/1000)
 $('seconds').textContent='0'+Math.floor(Math.max(0,left)/60)+':'+String(Math.max(0,left)%60).padStart(2,'0')
 $('seconds').classList.toggle('urgent',left<=10)
 if(left<=0){if(closingShot)lastFrame();else finish(t('90 秒到了，下次见。','Time’s up. See you soon.'))}
 else if(!ended&&Date.now()>=upstreamEnd)finish(t('谢谢你来。','Thanks for visiting.'),true)
}
function prepare(){
 sdk??=import('./trtc-5.22.1.js').catch(()=>null)
 if(!intro.hasAttribute('src')){intro.src='/explore/joey/welcome.mp4';intro.preload='auto';intro.load()}
}
async function connect(withMic){
 if(disposed||started||requesting||pending||!available||!$('agree').checked)return
 if(!window.AudioContext||!window.RTCPeerConnection||!window.WebSocket){tell(t('此浏览器暂不支持实时对话，请用新版 Chrome 或 Safari 打开。','Use a recent version of Chrome or Safari.'));return}
 try{audio();prepare();loadStyles()}catch{tell(t('声音初始化失败，换个浏览器再试。','Audio unavailable. Try another browser.'));return}
 if(withMic){
  tell(t('先允许使用麦克风，接通前不会计时。','Allow your microphone. The timer starts after approval.'))
  $('voice').disabled=true
  if(!await capture()){
   if(disposed||started)return
   $('voice').disabled=!$('agree').checked;tell(t('未打开麦克风。可以只用文字，或允许后再试。','Microphone off. Use text or allow access and retry.'));return
  }
 }
 if(disposed||started||!modal.open||!$('agree').checked||document.hidden){if(!started)release();return}
 pending=true;enabled()
 const [lib,styled]=await Promise.all([sdk,loadStyles()])
 pending=false
 if(disposed)return
 enabled()
 if(!lib||!styled||ctx.state==='closed'){release();tell(t('播放器加载失败，请刷新后重试。','Player unavailable. Reload to retry.'));return}
 if(disposed||started||!modal.open||document.hidden||!$('agree').checked){if(!started)release();return}
 started=true;owner=crypto.randomUUID();enter()
 el.dataset.step='chat';$('skip').hidden=true;$('deck').hidden=$('leave').hidden=$('seconds').hidden=false
 status(t('预录问候 · 正在连接','Recorded hello · Connecting'));micUI()
 intro.onended=()=>{stopIntro();if(!ready)status(t('正在连接 · ','Connecting · ')+(raw&&hold?t('可以先说','You can speak now'):t('可以先输入问题','Type a question')));else state()}
 intro.onplaying=()=>event('intro')
 move('joey');event('begin')
 entryTimer=setTimeout(()=>{if(!ended&&!intro.paused&&view==='joey')el.dataset.intro=''},620)
 intro.play().catch(()=>{if(!ended){stopIntro();if(!ready)status(t('正在连接，请稍候','Connecting…'));if(ctx?.state==='suspended')$('resume').hidden=false}})
 deadline=Date.now()+90000
 clock=setInterval(tick,160);watchdog=setTimeout(()=>{if(!ready)finish(t('连接超时，先看看作品。','Connection timed out. Explore the work below.'))},18500)
 try{
  const [s,module]=await Promise.all([post('start'),sdk])
  if(ended){post('close').catch(()=>{});return}
  if(!module)throw Error('sdk')
  if(s.outro===4)upstreamEnd=Math.min(deadline-4000,Date.now()+s.remaining)
  else deadline=Math.min(deadline,Date.now()+s.remaining)
  if(!Number.isFinite(deadline)||deadline<Date.now())throw Error('late')
  const T=module.default,m=s.m;T.setLogLevel?.(5,false)
  pub=m.publisher_user_id
  rtc=T.create()
  rtc.on(T.EVENT.REMOTE_VIDEO_AVAILABLE,({userId,streamType})=>{
   if(!ended&&userId===pub)rtc.startRemoteVideo({userId,streamType,view:'liveview'}).catch(()=>finish(t('视频未能播放','Video unavailable')))
  })
  rtc.on(T.EVENT.FIRST_VIDEO_FRAME,({userId})=>{if(userId===pub){video=true;reveal()}})
  rtc.on(T.EVENT.AUTOPLAY_FAILED,e=>{resumes.add(e.resume);$('resume').hidden=false})
  rtc.on(T.EVENT.KICKED_OUT,disconnect)
  const u=new URL(s.control.url);u.searchParams.set('token',s.control.client_secret)
  ws=new WebSocket(u);ws.onmessage=message;ws.onopen=reveal;ws.onclose=ws.onerror=disconnect
  await rtc.enterRoom({sdkAppId:Number(m.sdk_app_id),userId:m.user_id,userSig:m.user_sig,strRoomId:m.room_id,scene:T.TYPE.SCENE_RTC,autoReceiveVideo:false})
  if(ended)return
  joined=true;reveal();await publish()
  if(!ended)loadSong()
 }catch(e){finish(({busy:t('有人正在聊，先看看作品。','Someone is chatting. Explore the work below.'),full:t('本轮试玩已满。','Preview sessions are full.')})[e.message]||t('这次没有接通。','Couldn’t connect this time.'))}
}
function enabled(){
 const can=available&&document.body.dataset.sceneState==='ready'&&$('agree').checked
 $('voice').disabled=!can||requesting||pending
 $('typing').disabled=!can||pending
}
$('voice').onclick=()=>connect(true)
$('typing').onclick=()=>{if(requesting)release();connect(false)}
$('agree').onchange=()=>{if(!$('agree').checked)release();else loadStyles();enabled()}
$('skip').onclick=$('backToRoom').onclick=exit
shell.oncancel=e=>{e.preventDefault();exit()}
window.addEventListener('pagehide',()=>{if(!disposed){if(started)exit();else release()}},{signal})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(requesting||raw){release();enabled();status(t('已关闭麦克风 · 点开麦继续','Mic off · Tap Mic on to resume'))}
  cutRecord()
 }
},{signal})
window.addEventListener('studio:ready',()=>{enabled();if(available)tell('')},{signal})
window.addEventListener('studio:failure',()=>{if(started)exit();else{available=false;enabled();tell(t('当前设备无法加载 3D 画面。','3D is unavailable on this device.'))}},{signal})
function checkSeats(){
 tell(t('查看试玩名额…','Checking availability…'))
 fetch(api+'seats',{signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.json()).catch(()=>({state:'offline'})).then(a=>{
  if(disposed||started)return
  available=a.state==='ok'
  $('choices').hidden=!available
  enabled()
  const loading=document.body.dataset.sceneState!=='ready'
  tell(available?(loading?t('正在加载工作室…','Opening the studio…'):''):a.state==='busy'?t('有人正在聊，稍后再试。','Someone is chatting. Try again shortly.'):a.state==='full'?t('本轮试玩已满，仍可自由逛工作室。','This preview is full. You can still explore the studio.'):t('实时对话暂不可用。','Voice chat is temporarily unavailable.'))
  if(!available&&a.state!=='full'){
   const retry=document.createElement('button')
   retry.textContent=t('重新查看','Check again');retry.type='button';retry.onclick=checkSeats;$('notice').append(' ',retry)
  }
 })
}
checkSeats()
return dispose
}
