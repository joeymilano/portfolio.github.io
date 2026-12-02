// The licensed recording streams only while a visitor is in the aquarium.
export function soundtrack(host,button,signal,label){
  const audio=document.createElement('audio');
  audio.loop=true;audio.preload='none';audio.volume=.36;
  host.append(audio);
  let enabled=true,blocked=false,closed=false;
  try{enabled=(localStorage.getItem('reef-music')??localStorage.getItem('studio-sound'))!=='off';}catch{}
  function sync(){
    const playing=!audio.paused&&!audio.ended;
    button.setAttribute('aria-pressed',String(playing));
    button.title=label(playing);button.setAttribute('aria-label',button.title);
  }
  async function play(){
    if(closed||!enabled||document.hidden)return;
    if(!audio.hasAttribute('src'))audio.src='/explore/assets/audio/reef-decoherence.m4a';
    try{await audio.play();blocked=false;}catch{blocked=true;}
    sync();
  }
  button.onclick=()=>{
    enabled=audio.paused;
    try{localStorage.setItem('reef-music',enabled?'on':'off');}catch{}
    if(enabled)play();else{blocked=false;audio.pause();sync();}
  };
  function unlock(e){if(blocked&&enabled&&!e.target.closest('.reef-music'))play();}
  host.addEventListener('pointerdown',unlock,{signal});host.addEventListener('keydown',unlock,{signal});
  audio.addEventListener('playing',sync,{signal});audio.addEventListener('pause',sync,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else play();},{signal});
  window.addEventListener('pagehide',()=>audio.pause(),{signal});
  window.addEventListener('pageshow',()=>play(),{signal});
  signal.addEventListener('abort',()=>{closed=true;audio.pause();audio.removeAttribute('src');audio.load();audio.remove();},{once:true});
  sync();play();
  return sync;
}
