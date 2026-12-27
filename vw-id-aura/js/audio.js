import {records} from './art.js';
import {createStream} from './soundcloud.js';
// A single queue and transport. Only local recordings pass through Web Audio.
const featured=records.findIndex(r=>r.soundcloud);
const defaultOrder=[featured,...records.map((_,i)=>i).filter(i=>i!==featured)];
const presets={Studio:[0,0,0],Bass:[5,0,1],Voice:[-3,4,-1],Air:[-1,1,4]};
const key='aura.music.3';
export function createAudio(){
  const audio=new Audio(),apiListeners=new Set();
  audio.preload='metadata';
  let ctx,analyser,freq,filters,gain,storage,balance,unlock;
  let bands=presets.Studio.slice(),pan=0,layout='list';
  let stream,station,index=featured,repeat=false,repeatFeature=true,shuffle=false,tone='Studio',liked=[],onlyLikes=false;
  let order,generation=0,transition=0;
  // Some mobile engines keep media.volume at 1. The audio graph supplies
  // the level there and EQ headroom everywhere, never amplifying the input.
  let level=.22,softwareLevel=false;
  function setLevel(v){
    level=Math.max(0,Math.min(1,v));
    try{audio.volume=level;}catch{/* Hardware volume is read-only. */}
    softwareLevel=Math.abs(audio.volume-level)>.001;
    if(gain)equalize();
    stream?.setLevel();
  }
  try{
    if(!new URLSearchParams(location.search).has('capture'))storage=localStorage;
    const old=JSON.parse(storage?.getItem(key)||'{}');
    // Start the new soundtrack once on upgrade. Subsequent visits keep the
    // listener's selection, even if the library order changes.
    const selected=records.findIndex(r=>r.id===old.track);
    if(selected>=0)index=selected;
    repeat=old.repeat===true;repeatFeature=old.repeatFeature!==false;
    if(Object.hasOwn(presets,old.tone)){tone=old.tone;bands=presets[tone].slice();}
    if(old.tone==='Custom'&&Array.isArray(old.bands)&&old.bands.length===3&&old.bands.every(n=>Number.isInteger(n)&&Math.abs(n)<=6)){
      tone='Custom';bands=old.bands;
    }
    if(Number.isFinite(old.pan)&&Math.abs(old.pan)<=1)pan=old.pan;
    if(Array.isArray(old.liked))liked=records.map((_,i)=>i).filter(i=>old.liked.includes(i));
    if(Number.isFinite(old.volume))level=Math.max(0,Math.min(1,old.volume));
    shuffle=old.shuffle===true;
  }catch{}
  setLevel(level);
  const emit=()=>apiListeners.forEach(fn=>fn());
  function save(){
    try{storage?.setItem(key,JSON.stringify({track:records[index].id,index,repeat,repeatFeature,shuffle,tone,bands,pan,liked,volume:level}));}catch{}
  }
  function setOrder(){
    order=defaultOrder.slice();
    if(shuffle){
      order.splice(order.indexOf(index),1);
      for(let i=order.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];
      }
      order.unshift(index);
    }
  }
  function load(){
    const item=records[index];
    // Retain the authorised player when changing tracks. Replacing the
    // frame would make the browser require another user activation.
    if(stream){
      const previous=stream;stream=null;
      previous.pause();previous.seek(0);
    }
    if(item.soundcloud){
      if(audio.hasAttribute('src')){audio.pause();audio.removeAttribute('src');audio.load();}
      station??=createStream(item,{
        active:()=>!!stream,
        update(){if(stream?.phase==='playing')disarm();emit();},
        ended,volume:()=>audio.muted?0:level
      });
      stream=station;stream.setLevel();
    }else{
      audio.src='assets/audio/library/'+item.id+'.mp3';audio.load();
    }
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
      if(!e.isTrusted||e.target.closest?.('#sound,#score-panel,#score-toggle,[data-id="play"],a')||
        e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.isPrimary===false)return;
      // A tap during the initial download cannot activate an iframe
      // that has not yet connected. Keep the next gesture available.
      if(stream?.phase==='loading')return;
      disarm();
      if(stream){
        if(!api.playing)stream.play();
      }else if(audio.paused)start(true);
      else if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
    }
    for(const event of ['pointerup','click','keydown']){
      window.addEventListener(event,retry,{signal:unlock.signal});
    }
  }
  async function start(automatic){
    const request=++generation;
    if(stream){
      if(automatic)onInteraction();
      stream.play();
      return;
    }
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
  function pause(){disarm();++generation;if(stream)stream.pause();else audio.pause();}
  function select(i,autoplay=api.playing||api.pending){
    if(!Number.isInteger(i)||!records[i])return;
    disarm();++generation;index=i;transition=performance.now();load();save();emit();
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
    autoplay:()=>start(true),play,pause,toggle:()=>api.playing?pause():play(),
    next:()=>skip(1),prev:()=>skip(-1),select,feature:()=>select(featured,true),
    currentName:()=>records[index].title,currentArtist:()=>records[index].artist,
    get record(){return records[index];},get tracks(){return records.map(t=>t.title);},get index(){return index;},
    get playing(){return stream?stream.phase==='playing':!audio.paused;},
    get pending(){return stream?.phase==='starting'||stream?.phase==='loading';},
    get source(){return stream?'SoundCloud':'Library';},
    get phase(){return stream?.phase||(audio.error?'unavailable':audio.paused?'paused':'playing');},
    get error(){return api.phase==='unavailable';},
    get volume(){return level;},set volume(v){if(!Number.isFinite(v))return;audio.muted=false;setLevel(v);save();emit();},
    get muted(){return audio.muted;},get progress(){return api.duration?Math.min(1,api.elapsed/api.duration):0;},
    get duration(){return stream?.duration||audio.duration||0;},get elapsed(){return stream?.elapsed??audio.currentTime;},
    get repeat(){return stream?repeatFeature:repeat;},get shuffle(){return shuffle;},get tone(){return tone;},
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
      else if(name==='repeat'){
        if(stream)repeatFeature=!repeatFeature;else repeat=!repeat;
      }
      else if(name==='mute'){audio.muted=!audio.muted;stream?.setLevel();}
      else if(name==='tone'&&Object.hasOwn(presets,value)){tone=value;bands=presets[tone].slice();equalize();}
      save();emit();
    },
    seek(value){
      if(!api.duration||!Number.isFinite(value))return;
      const time=api.duration*Math.max(0,Math.min(1,value));
      if(stream)stream.seek(time);else audio.currentTime=time;
    },
    levels(n){
      if(stream||!analyser||audio.paused||audio.muted)return null;
      analyser.getByteFrequencyData(freq);
      return Array.from({length:n},(_,i)=>freq[Math.round(i*(freq.length*.65/n))]/255);
    }
  };
  function ended(){if(api.repeat){api.seek(0);play();}else skip(1,true);}
  audio.addEventListener('ended',()=>{if(!stream)ended();});
  for(const event of ['play','pause','loadedmetadata','error','volumechange'])audio.addEventListener(event,emit);
  if('mediaSession' in navigator)for(const [a,fn] of Object.entries({play,pause:api.pause,
    previoustrack:()=>skip(-1,true),nexttrack:()=>skip(1,true),seekto:e=>api.seek(e.seekTime/api.duration)})){
    try{navigator.mediaSession.setActionHandler(a,fn);}catch{}
  }
  setOrder();load();return api;
}
