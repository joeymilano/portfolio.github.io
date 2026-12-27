import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudio} from '../vw-id-aura/js/audio.js';

// The widget owns the actual recording. Drive only its public event contract
// here, without external media, permissions, a DOM library or a network.
function rig(t,preferences={}){
  const previous=new Map();
  function install(k,value){
    previous.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
    Object.defineProperty(globalThis,k,{value,writable:true,configurable:true});
  }
  let saved=preferences,media,frame;
  const handlers={},created=[],events=['READY','ERROR','PLAY','PAUSE','PLAY_PROGRESS','SEEK','FINISH'];
  const widget={
    plays:0,pauses:0,level:null,position:null,
    bind(event,fn){handlers[event]=fn;},
    getDuration(fn){fn(234292);},
    setVolume(n){this.level=n;},seekTo(ms){this.position=ms;},
    play(){this.plays++;},pause(){this.pauses++;}
  };
  function Widget(el){assert.equal(el,frame);return widget;}
  Widget.Events=Object.fromEntries(events.map(k=>[k,k]));
  install('window',Object.assign(new EventTarget(),{SC:{Widget}}));
  install('navigator',{});
  install('location',{search:''});
  install('localStorage',{getItem:()=>JSON.stringify(saved),setItem:(_,data)=>{saved=JSON.parse(data);}});
  install('document',{
    createElement(name){created.push(name);return {remove(){frame=null;}};},
    querySelector(sel){
      assert.equal(sel,'#score-widget');
      return {replaceChildren(el){frame=el;}};
    }
  });
  install('Audio',class extends EventTarget{
    constructor(){super();media=this;this.volume=1;this.muted=false;this.paused=true;this.currentTime=0;}
    hasAttribute(k){return k in this;}
    removeAttribute(k){delete this[k];}
    load(){this.paused=true;this.currentTime=0;this.duration=this.src?210:NaN;}
    play(){this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
  });
  t.after(()=>{
    if(handlers.ERROR)handlers.ERROR();
    for(const [k,d] of previous)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
  });
  const audio=createAudio();
  const fire=(name,pos)=>handlers[name]({currentPosition:pos});
  return {audio,fire,created,widget,media,get frame(){return frame;},get saved(){return saved;}};
}

test('the opening track is the original from ODESZA and a rejected autoplay stays paused',async t=>{
  const r=rig(t,{index:3,volume:.19,liked:[1,3],tone:'Air'});
  const {audio,widget,media,fire}=r;
  assert.equal(audio.currentName(),'A Moment Apart');
  assert.equal(audio.currentArtist(),'ODESZA');
  assert.equal(media.src,undefined);
  assert.deepEqual(r.created,[]);
  await audio.autoplay();
  const url=new URL(r.frame.src);
  assert.equal(url.origin,'https://w.soundcloud.com');
  assert.equal(url.searchParams.get('url'),'https://api.soundcloud.com/tracks/341471474');
  assert.equal(url.searchParams.get('auto_play'),'false'); // volume must be set before play
  fire('READY');fire('PLAY');fire('PAUSE');
  assert.equal(widget.plays,1);assert.equal(widget.level,19);
  assert.equal(audio.playing,false);assert.equal(audio.phase,'waiting');
  await audio.toggle();fire('PLAY');fire('PLAY_PROGRESS',1520);
  assert.equal(audio.elapsed,1.52);assert.equal(audio.playing,true);
  assert.equal(audio.duration,234.292);
  assert.equal(audio.tone,'Air');assert.deepEqual(audio.liked,[1,3]);
  audio.pause();fire('PLAY_PROGRESS',2060);
  assert.equal(audio.playing,false);
  assert.equal(audio.elapsed,1.52);
});

test('seek, mute, volume, full-track looping and manual skip use one transport',async t=>{
  const r=rig(t);
  const {audio,widget,media,fire}=r;
  await audio.autoplay();fire('READY');fire('PLAY');fire('PLAY_PROGRESS',2521);
  assert.equal(audio.levels(5),null);
  audio.seek(.5);assert.equal(widget.position,117146);
  audio.action('mute');assert.equal(widget.level,0);
  audio.volume=.31;assert.equal(widget.level,31);assert.equal(audio.muted,false);
  assert.equal(audio.repeat,true);
  fire('FINISH');
  assert.equal(widget.plays,2);assert.equal(widget.position,0);assert.ok(media.paused);
  fire('PLAY');fire('PLAY_PROGRESS',438);
  assert.equal(audio.elapsed,.438);
  audio.action('repeat');fire('FINISH');
  assert.equal(media.src,'assets/audio/library/machina.mp3');
  assert.ok(!media.paused);assert.equal(audio.source,'Library');
  fire('PLAY');fire('PLAY_PROGRESS',12300);fire('FINISH');
  assert.equal(audio.currentName(),'Machina');
  assert.equal(audio.elapsed,0);
  await audio.prev();
  assert.equal(audio.currentName(),'A Moment Apart');
  assert.equal(media.src,undefined);assert.ok(media.paused);
  assert.deepEqual(r.created,['iframe']);
  assert.equal(audio.repeat,false);assert.equal(widget.plays,3);
});

test('a late widget connection cannot interrupt a local track or lose library preferences',async t=>{
  const {audio,fire,widget,media}=rig(t,{liked:[3,2],pan:.3,repeat:false});
  await audio.autoplay();await audio.select(3,true);
  fire('READY');fire('PLAY_PROGRESS',4321);
  assert.equal(widget.plays,0);assert.ok(!media.paused);
  assert.equal(audio.currentName(),'Night Life');
  assert.equal(audio.repeat,false);assert.equal(audio.pan,.3);
  audio.action('library','saved');
  assert.deepEqual(audio.queue,[2,3]);
  await audio.next();assert.equal(audio.currentName(),'Solstice');
});

test('offline failure is visible, manual retry keeps the same source, and shuffle has no duplicates',async t=>{
  const r=rig(t);
  const {audio,fire,media}=r;
  await audio.autoplay();fire('ERROR');
  assert.equal(audio.phase,'unavailable');assert.ok(!audio.playing&&media.paused);
  assert.equal(r.frame,null);
  await audio.feature();fire('READY');fire('PLAY');fire('PLAY_PROGRESS',600);
  assert.ok(audio.playing&&!audio.error);
  audio.action('shuffle');
  assert.equal(audio.queue[0],audio.index);
  assert.equal(new Set(audio.queue).size,audio.tracks.length);
  audio.action('like');assert.ok(r.saved.liked.includes(audio.index));
  assert.equal(r.saved.track,'apart');
  audio.pause();
});
