// Audio stays inside the artist's SoundCloud widget. Only its documented
// transport, volume and playback events cross into the car.
let sdk;
function widgetAPI(){
  if(window.SC?.Widget)return Promise.resolve(window.SC.Widget);
  if(!sdk)sdk=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.async=true;
    script.src='https://w.soundcloud.com/player/api.js';
    script.onload=()=>window.SC?.Widget?resolve(window.SC.Widget):reject();
    script.onerror=reject;
    document.head.append(script);
  }).catch(()=>{sdk=null;throw new Error('SoundCloud unavailable');});
  return sdk;
}

export function createStream(item,{active,update,ended,volume}){
  let frame,widget,timeout,ready=false,wanted=false,candidate=false;
  let phase='idle',elapsed=0,duration=item.duration,seekTo=null;
  const set=value=>{if(phase!==value){phase=value;if(active())update();}};
  function setLevel(){if(ready)widget.setVolume(Math.round(volume()*100));}
  function dispose(){
    clearTimeout(timeout);
    const player=widget,el=frame;
    frame=widget=null;
    if(ready)player.pause();
    el?.remove();
    wanted=candidate=ready=false;
  }
  function failed(){
    dispose();
    set('unavailable');
  }
  function playNow(){
    clearTimeout(timeout);
    setLevel();
    set('starting');
    // Some engines report PLAY followed immediately by PAUSE when a
    // gesture is required. Only advancing playback can light the button.
    timeout=setTimeout(()=>{if(phase==='starting')set('waiting');},6500);
    widget.play();
  }
  async function open(){
    set('loading');
    const el=document.createElement('iframe');
    frame=el;
    el.title=item.title+' by '+item.artist+' on SoundCloud';
    el.allow='autoplay; encrypted-media';
    el.referrerPolicy='strict-origin-when-cross-origin';
    el.width='100%';el.height='166';
    el.src='https://w.soundcloud.com/player/?'+new URLSearchParams({
      url:'https://api.soundcloud.com/tracks/'+item.soundcloud,
      color:'#815d40',auto_play:false,visual:false,show_artwork:false,show_user:true,
      show_comments:false,show_playcount:false,show_reposts:false,show_teaser:false,
      buying:false,sharing:false,download:false
    });
    document.querySelector('#score-widget').replaceChildren(el);
    timeout=setTimeout(failed,22000);
    let Widget;
    try{Widget=await widgetAPI();}
    catch{if(frame===el)failed();return;}
    if(frame!==el)return;
    const player=widget=Widget(el);
    const bind=(key,callback)=>player.bind(Widget.Events[key],data=>{
      if(frame===el)callback(data);
    });
    bind('ERROR',failed);
    bind('READY',()=>{
      clearTimeout(timeout);
      ready=true;
      setLevel();
      player.getDuration(ms=>{if(ms>0&&frame===el)duration=ms/1000;});
      if(seekTo!==null){player.seekTo(seekTo*1000);seekTo=null;}
      if(wanted)playNow();else set('paused');
    });
    bind('PLAY',()=>{
      if(!active()){player.pause();return;}
      candidate=true;
    });
    bind('PLAY_PROGRESS',({currentPosition})=>{
      if(!active()||!candidate||!Number.isFinite(currentPosition)||currentPosition<=0)return;
      clearTimeout(timeout);
      // An HLS segment change can briefly deliver an older time. Explicit
      // backwards skips are handled by SEEK, including the repeat point.
      elapsed=Math.max(elapsed,currentPosition/1000);
      wanted=true;
      set('playing');
    });
    bind('SEEK',data=>{
      if(active()&&Number.isFinite(data?.currentPosition))elapsed=data.currentPosition/1000;
    });
    bind('PAUSE',()=>{
      candidate=false;
      if(phase==='playing'||!wanted){wanted=false;set('paused');}
      else if(phase==='starting')set('waiting');
    });
    bind('FINISH',()=>{
      wanted=candidate=false;
      elapsed=0;set('paused');
      if(active())ended();
    });
  }
  return {
    get phase(){return phase;},
    get elapsed(){return elapsed;},
    get duration(){return duration;},
    play(){
      wanted=true;
      if(ready)playNow();
      else if(!frame)open();
    },
    pause(){
      wanted=candidate=false;
      if(ready){clearTimeout(timeout);widget.pause();}
      set('paused');
    },
    seek(seconds){
      if(!Number.isFinite(seconds))return;
      elapsed=seconds;
      if(ready)widget.seekTo(seconds*1000);else seekTo=seconds;
    },
    setLevel
  };
}
