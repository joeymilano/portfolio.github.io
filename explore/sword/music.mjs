// All voices are licensed audio files. The same mixer feeds the game and the
// offline gameplay capture, so blade contact stays locked to the simulation.
const tracks=['river','wind','ridge'];
const samples=['air','metal','draw','clash','slash'];
const file=name=>new URL('audio/'+name+'.mp3',import.meta.url).href;
export async function library(ctx,signal){
 const bank={};
 await Promise.all([...samples,...tracks].map(async key=>{
  const response=await fetch(file(key),{signal});
  if(!response.ok)throw new Error('Audio file unavailable: '+key);
  bank[key]=await ctx.decodeAudioData(await response.arrayBuffer());
 }));
 return bank;
}
export function ensemble(ctx,bank){
 const master=ctx.createGain(),bed=ctx.createGain(),limit=ctx.createDynamicsCompressor();
 limit.threshold.value=-10;limit.knee.value=7;limit.ratio.value=8;
 limit.attack.value=.003;limit.release.value=.145;
 master.gain.value=.82;bed.connect(master);master.connect(limit);limit.connect(ctx.destination);
 let current,scene=-1;
 // Every layer starts from a recording. Offsets account for the lead-in on
 // the blade and air takes. The impact itself must land on the contact frame.
 function play(key,level,at,rate=1,options={}){
  const {loop=false,pan=0,to=pan,offset=0,lowpass,fade}=options;
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=bank[key];source.loop=loop;source.playbackRate.value=rate;
  gain.gain.setValueAtTime(level,at);
  let node=source;
  if(lowpass){
   const filter=ctx.createBiquadFilter();filter.type='lowpass';
   filter.frequency.value=lowpass;filter.Q.value=.45;
   node.connect(filter);node=filter;
  }
  if((pan||to)&&ctx.createStereoPanner){
   const field=ctx.createStereoPanner();
   field.pan.setValueAtTime(pan,at);
   if(pan!==to)field.pan.linearRampToValueAtTime(to,at+.162);
   node.connect(field);node=field;
  }
  node.connect(gain);gain.connect(loop?bed:master);
  if(offset){gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level,at+.004)}
  if(fade){
   gain.gain.setValueAtTime(level,at+fade*.47);
   gain.gain.exponentialRampToValueAtTime(.0001,at+fade);
  }
  source.start(at,offset);
  if(fade)source.stop(at+fade+.008);
  return {source,gain};
 }
 function accent(at,depth,hold=.064){
  const g=bed.gain;
  g.cancelScheduledValues(at);
  g.setTargetAtTime(depth,at,.008);
  g.setTargetAtTime(1,at+hold,.087);
 }
 function move(index,at=ctx.currentTime,restart=false){
  if(scene===index&&!restart)return;
  if(current){
   current.gain.gain.cancelScheduledValues(at);
   current.gain.gain.setValueAtTime(.67,at);
   current.gain.gain.linearRampToValueAtTime(0,at+.44);
   current.source.stop(at+.46);
  }
  scene=index;
  current=play(tracks[index],.003,at,1,{loop:true});
  current.gain.gain.linearRampToValueAtTime(.67,at+(index?.38:.13));
  play('draw',.44,at,1-index*.085);
 }
 function cue(a,at=ctx.currentTime){
  const dir=a.dir||1,pan=dir*.165;
  switch(a.kind){
   case 'parry':
    accent(at,.49,.121);
    play('clash',.52,at,1.06);
    play('metal',.285,at+.011,1.19,{offset:.158,pan:-pan,to:pan});
    break;
   case 'evade':
    play('air',.41,at,1.26,{offset:.059,pan,to:dir*.48});
    play('metal',.188,at+.019,1.28,{offset:.196,pan:dir*.27,fade:.37});
    break;
   case 'clash':
    play('clash',.355,at,.91,{pan,fade:.41});break;
   case 'wound':
    play('slash',.54,at,.71,{pan,lowpass:1850});break;
   case 'impact':{
    const end=a.art==='end',reply=a.art==='reply',heavy=a.final||end||reply||a.art==='sky';
    const pitch=end?.72:a.stroke?{rise:1.19,pierce:.94,fall:.741}[a.stroke]:
     reply?.89:a.art==='sky'?.81:[1.12,1,.82][a.side||0];
    accent(at,end?.38:heavy?.62:a.breakGuard?.68:.86,end?.164:.064);
    play('slash',heavy?.61:.52,at,pitch,{pan});
    if(a.breakGuard)play('clash',.32,at+.012,.76,{pan:-pan,fade:.295});
    if(a.stroke==='rise')play('metal',.18,at+.024,1.37,{offset:.195,pan,to:-pan,fade:.293});
    if(heavy||a.side===2||a.stroke==='fall'){
     play('clash',.44,at,end?.34:.46,{pan,lowpass:end?590:830,fade:end?.32:.203});
     play('metal',end?.251:.15,at+.016,end?.8:1.18,{offset:.17,pan,to:-pan*.7,fade:end?.89:.366});
    }
    break;
   }
   case 'dash':
    play('air',.73,at,.81,{offset:.035,pan:-dir*.51,to:dir*.52});break;
   case 'jump':
    play('air',.28,at+.026,.82,{offset:.036,pan:-pan,to:pan*.6,lowpass:3640});
    break;
   case 'leap':
    play('air',.38,at,1.06,{offset:.045,pan:-pan,to:pan});
    play('metal',.081,at+.018,1.31,{offset:.237,pan,fade:.334});
    break;
   case 'skim':
    accent(at,.68);
    play('air',.42,at,.56,{offset:.072,pan:-dir*.44,to:dir*.41,fade:.31});
    break;
   case 'salute':
    play('draw',.236,at,1.27,{offset:.039,pan:-pan,to:pan,fade:.467});
    break;
   case 'land':
    if(!a.soft){
     play('slash',a.plunge?.212:.15,at,a.plunge?.46:.56,{lowpass:522,fade:.159});
     if(Math.abs(a.speed)>100)play('air',.13,at+.015,.68,{offset:.084,pan,to:-pan,fade:.204});
    }
    break;
   case 'enemy':
    play('air',.47,at,1.1,{offset:.06,pan:-pan,to:pan});break;
   case 'drop':
    play('air',.612,at,1.24,{offset:.045,pan:-dir*.34,to:dir*.33});break;
   case 'swish':{
    if(a.art==='end')break;
    if(a.plunge){
     play('air',.236,at,.608,{offset:.03,pan:-pan,fade:.22});break;
    }
    if(a.stroke){
     const thrust=a.stroke==='pierce',fall=a.stroke==='fall';
     const travel=dir*(thrust?.43:.24);
     play('air',fall?.61:.536,at,thrust?1.38:fall?.736:1.12,{offset:.042,pan:-travel,to:travel});
     if(thrust)play('draw',.135,at,1.41,{offset:.073,pan:-pan,to:pan,fade:.22});
     break;
    }
    const reply=a.art==='reply',thrust=['run','land'].includes(a.entry);
    const speed=reply?.842:thrust?1.274:[1.04,1.23,.961][a.side||0];
    play('air',reply?.69:.564,at,speed,{offset:.035,pan:-dir*.32,to:dir*.21});
    break;
   }
   case 'tell':play('draw',.175,at,1.43,{pan:-pan});break;
   case 'gather':
    accent(at,.57);play('metal',.355,at,.8,{offset:.116});
    play('air',.59,at+.103,.7,{pan:-dir*.49,to:dir*.48});break;
   case 'leave':
    play('air',.38,at,.57,{offset:.05,pan:.62,to:-.57,fade:.55});
    break;
   case 'won':play('draw',.55,at,.68);break;
  }
 }
 return {master,move,cue};
}
export function music(){
 let ctx,band,on=true,paused=false,loading,scene=0,active=false;
 const controller=new AbortController();
 function update(){
  if(!ctx||!band)return;
  band.master.gain.setTargetAtTime(on&&!paused?.82:0,ctx.currentTime,.023);
 }
 function start(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio){on=false;return}
  if(!ctx)ctx=new Audio();
  ctx.resume().catch(()=>{});
  if(!loading){
   loading=library(ctx,controller.signal).then(bank=>{
    if(controller.signal.aborted)return;
    band=ensemble(ctx,bank);if(active)band.move(scene);update();
   }).catch(error=>{
    if(controller.signal.aborted)return;
    console.warn('Unable to load Sword Afar audio',error);loading=null;on=false;
   });
  }
 }
 return {
  get on(){return on},
  start,
  restart(){active=true;scene=0;band?.move(0,ctx.currentTime,true)},
  pause(value){
   paused=value;update();
   if(!ctx)return;
   if(value)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{});
  },
  toggle(){on=!on;if(on)start();update()},
  cue(a){if(on)band?.cue(a)},
  follow(s){if(s.scene!==scene){scene=s.scene;band?.move(scene)}},
  dispose(){controller.abort();ctx?.close()}
 };
}
