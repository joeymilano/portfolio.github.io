import {records} from './art.js';
// Local library. The analyser and EQ sit on the actual playback graph.
const presets={Studio:[0,0,0],Bass:[5,0,1],Voice:[-3,4,-1],Air:[-1,1,4]};
const key='aura.music.3';
export function createAudio(){
  const audio=new Audio(),apiListeners=new Set();
  audio.preload='metadata';
  let ctx,analyser,freq,filters,gain,storage,balance,unlock;
  let bands=presets.Studio.slice(),pan=0,layout='list';
  let index=3,repeat=false,shuffle=false,tone='Studio',liked=[],onlyLikes=false;
  let order=records.map((_,i)=>i),generation=0,transition=0;
  // Some mobile engines keep media.volume at 1. The audio graph supplies
  // the level there and EQ headroom everywhere, never amplifying the input.
  let level=.22,softwareLevel=false;
  function setLevel(v){
    level=Math.max(0,Math.min(1,v));
    try{audio.volume=level;}catch{/* Hardware volume is read-only. */}
    softwareLevel=Math.abs(audio.volume-level)>.001;
    if(gain)equalize();
  }
  try{
    if(!new URLSearchParams(location.search).has('capture'))storage=localStorage;
    const old=JSON.parse(storage?.getItem(key)||'{}');
    if(Number.isInteger(old.index)&&records[old.index])index=old.index;
    if(Object.hasOwn(presets,old.tone)){tone=old.tone;bands=presets[tone].slice();}
    if(old.tone==='Custom'&&Array.isArray(old.bands)&&old.bands.length===3&&old.bands.every(n=>Number.isInteger(n)&&Math.abs(n)<=6)){
      tone='Custom';bands=old.bands;
    }
    if(Number.isFinite(old.pan)&&Math.abs(old.pan)<=1)pan=old.pan;
    if(Array.isArray(old.liked))liked=records.map((_,i)=>i).filter(i=>old.liked.includes(i));
    if(Number.isFinite(old.volume))level=Math.max(0,Math.min(1,old.volume));
    repeat=old.repeat===true;shuffle=old.shuffle===true;
  }catch{}
  setLevel(level);
  const emit=()=>apiListeners.forEach(fn=>fn());
  function save(){
    try{storage?.setItem(key,JSON.stringify({index,repeat,shuffle,tone,bands,pan,liked,volume:level}));}catch{}
  }
  function setOrder(){
    order=records.map((_,i)=>i);
    if(shuffle){
      order.splice(index,1);
      for(let i=order.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];
      }
      order.unshift(index);
    }
  }
  function load(){
    const item=records[index];
    audio.src='assets/audio/library/'+item.id+'.mp3';audio.load();
    if('mediaSession' in navigator&&window.MediaMetadata){
      navigator.mediaSession.metadata=new MediaMetadata({title:item.title,album:item.collection,artist:item.artist,
        artwork:[{src:new URL('assets/mood/'+item.art+'.jpg',document.baseURI).href,type:'image/jpeg'}]});
    }
  }
  function equalize(initial=false){
    if(!filters)return;
    filters.forEach((f,i)=>f.gain.setTargetAtTime(bands[i],ctx.currentTime,.045));
    const output=(softwareLevel?level:1)*10**(-Math.max(0,...bands)/20);
    if(initial)gain.gain.value=output;
    else gain.gain.setTargetAtTime(output,ctx.currentTime,.025);
    balance?.pan.setTargetAtTime(pan,ctx.currentTime,.045);
  }
  function connectGraph(){
    // Keep native playback audible until the Web Audio output is running.
    if(filters||ctx.state!=='running')return;
    analyser=ctx.createAnalyser();analyser.fftSize=512;
    freq=new Uint8Array(analyser.frequencyBinCount);
    const input=ctx.createMediaElementSource(audio);
    filters=[['lowshelf',145],['peaking',1100],['highshelf',6500]].map(([type,hz])=>{
      const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=hz;return f;
    });
    gain=ctx.createGain();
    balance=ctx.createStereoPanner?.();equalize(true);
    filters.reduce((a,b)=>a.connect(b),input).connect(gain).connect(analyser);
    if(balance)analyser.connect(balance).connect(ctx.destination);
    else analyser.connect(ctx.destination);
  }
  function disarm(){
    unlock?.abort();unlock=null;
  }
  function onInteraction(){
    if(unlock)return;
    unlock=new AbortController();
    function retry(e){
      // The sound button handles its own click. For 3D switches the
      // pointerup handler has already run before this bubbling listener.
      if(!e.isTrusted||e.target.closest?.('#sound,[data-id="play"]')||
        e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.isPrimary===false)return;
      disarm();
      if(audio.paused)start(true);
      else if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
    }
    for(const event of ['pointerup','click','keydown']){
      window.addEventListener(event,retry,{signal:unlock.signal});
    }
  }
  async function start(automatic){
    const request=++generation;
    try{
      // A suspended context may wait indefinitely for a gesture. Ask the
      // media element for playback immediately, inside the activation event.
      const playing=audio.play();
      if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
      await playing;
    }catch(err){
      if(request!==generation||err.name==='AbortError')return;
      if(automatic&&err.name==='NotAllowedError')onInteraction();
      emit();return false;
    }
    if(request!==generation||audio.paused)return;
    if(!ctx&&window.AudioContext){
      try{
        ctx=new AudioContext();
        ctx.addEventListener('statechange',connectGraph);
        connectGraph();
      }catch{/* Native playback can continue without EQ. */}
    }
    if(ctx?.state==='suspended')onInteraction();
    return true;
  }
  function play(){disarm();return start(false);}
  function pause(){disarm();++generation;audio.pause();}
  function select(i,autoplay=!audio.paused){
    if(!Number.isInteger(i)||!records[i])return;
    ++generation;index=i;transition=performance.now();load();save();emit();
    if(autoplay)return play();
  }
  function skip(step,autoplay){
    // An empty favourites list leaves the full transport usable.
    const queue=onlyLikes&&liked.length?api.queue:order;
    const i=queue.indexOf(index);
    const j=i<0?(step>0?0:queue.length-1):(i+step+queue.length)%queue.length;
    return select(queue[j],autoplay);
  }
  const api={
    onUpdate(cb){apiListeners.add(cb);return ()=>apiListeners.delete(cb);},
    autoplay:()=>start(true),play,pause,toggle:()=>audio.paused?play():pause(),
    next:()=>skip(1),prev:()=>skip(-1),select,
    currentName:()=>records[index].title,currentArtist:()=>records[index].artist,
    get record(){return records[index];},get tracks(){return records.map(t=>t.title);},get index(){return index;},
    get playing(){return !audio.paused;},get error(){return !!audio.error;},
    get volume(){return level;},set volume(v){if(!Number.isFinite(v))return;setLevel(v);audio.muted=false;save();emit();},
    get muted(){return audio.muted;},get progress(){return audio.duration?audio.currentTime/audio.duration:0;},
    get duration(){return audio.duration||0;},get elapsed(){return audio.currentTime;},
    get repeat(){return repeat;},get shuffle(){return shuffle;},get tone(){return tone;},
    get tones(){return Object.keys(presets);},get liked(){return [...liked];},get savedOnly(){return onlyLikes;},
    get queue(){return onlyLikes?order.filter(i=>liked.includes(i)):order.slice();},
    get transition(){return transition;},
    get layout(){return layout;},get bands(){return bands.slice();},get pan(){return pan;},
    adjust(id,value){
      if(!Number.isFinite(value))return;
      const v=Math.max(-1,Math.min(1,2*value-1));
      if(id==='pan')pan=Math.round(v*50)/50;
      else if(['0','1','2'].includes(id)){tone='Custom';bands[+id]=Math.round(v*6);}
      else return;
      equalize();save();emit();
    },
    action(name,value){
      if(name==='like'){
        const i=value==null?index:Number(value);if(!records[i])return;
        if(liked.includes(i))liked=liked.filter(n=>n!==i);else liked.push(i);
      }else if(name==='library'){
        onlyLikes=value==='saved';if(layout==='eq')layout='list';
      }else if(name==='layout'){
        layout=layout===value?'list':value;
      }else if(name==='resetSound'){
        tone='Studio';pan=0;bands=presets.Studio.slice();equalize();
      }
      else if(name==='shuffle'){shuffle=!shuffle;setOrder();}
      else if(name==='repeat')repeat=!repeat;
      else if(name==='mute')audio.muted=!audio.muted;
      else if(name==='tone'&&Object.hasOwn(presets,value)){tone=value;bands=presets[tone].slice();equalize();}
      save();emit();
    },
    seek(value){if(audio.duration)audio.currentTime=audio.duration*Math.max(0,Math.min(1,value));},
    levels(n){
      if(!analyser||audio.paused||audio.muted)return null;
      analyser.getByteFrequencyData(freq);
      return Array.from({length:n},(_,i)=>freq[Math.round(i*(freq.length*.65/n))]/255);
    }
  };
  audio.addEventListener('ended',()=>{if(repeat){audio.currentTime=0;play();}else skip(1,true);});
  for(const event of ['play','pause','loadedmetadata','error','volumechange'])audio.addEventListener(event,emit);
  if('mediaSession' in navigator)for(const [a,fn] of Object.entries({play,pause:api.pause,
    previoustrack:()=>skip(-1,true),nexttrack:()=>skip(1,true),seekto:e=>api.seek(e.seekTime/audio.duration)})){
    try{navigator.mediaSession.setActionHandler(a,fn);}catch{}
  }
  setOrder();load();return api;
}
