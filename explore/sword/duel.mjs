// World coordinates and the combat clock never depend on the display or its frame rate.
export const lands=['jiangnan','zhuhai','xuefeng'];
export const gates=[530,2210,4090];
export const endX=4540;
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export const STEP=1/120;
export const runStride=164,walkStride=86;
export const dashDuration=28*STEP;
export const turnDuration=.175;
const swingTime={cut:[.366,.353,.408],reply:.439,sky:.46,end:.84};
const smooth=u=>u*u*(3-2*u);
// The push takes less time than the glide. Integrate displacement rather
// than adding a frame-dependent impulse when the leading boot lands.
export function strideAt(t){
 const u=clamp(t,0,1);
 return smooth(u)+1.26*u*u*(1-u)*(1-u);
}
function stretch(s,duration,rate){
 s.slow=s.dilation=duration;s.rate=rate;
}
export function pace(s){
 if(s.stop>0)return 0;
 if(!s.slow)return 1;
 const release=clamp((1-s.slow/s.dilation)*1.24-.24,0,1);
 return s.rate+(1-s.rate)*smooth(release);
}
const parryWindow=.26,release=.06;
// Budget two fixed steps for threshold crossing and one for the display.
// From the first glint until weapon release a fresh guard can always parry.
const warning=parryWindow-release-3*STEP;
export function glint(e){
 if(!e.hp||e.hit&&e.phase==='slash'||e.bind||e.stun)return 0;
 if(e.phase==='slash')return Math.max(0,1-(e.duration-e.time)/release);
 if(e.phase!=='wind'||e.time>warning)return 0;
 return .65+.35*Math.sin(Math.PI*e.time/warning);
}
const sign=x=>x<0?-1:1;
const actor=(x,hp,dir)=>({x,hp,max:hp,dir,z:0,vz:0,vx:0,step:0,run:0,stun:0,inv:0,swing:null,
 dash:0,slip:0,bind:null,fall:0,lower:0});
function opponent(scene,index){
 const chief=index===2,rank=scene+index;
 const a=actor(gates[index],(chief?84:38)+rank*12,-1);
 return Object.assign(a,{phase:'wait',time:0,duration:1,turn:0,move:0,chief,
  reach:scene===1?277:223,posture:0,hit:false,crack:0});
}
export function journey(scene=0){
 return {scene,index:0,p:Object.assign(actor(232,100,1),{guard:false,guardAge:1,charge:0,
  cd:0,settle:0,air:1,combo:0,chain:0,riposte:0,guardCD:0,buffer:0,
  pivot:0,passing:false,retreat:false,dashDir:1,dashSpan:0}),
  e:opponent(scene,0),clock:0,elapsed:0,down:0,cleared:false,phase:'play',transition:0,
  hits:0,blocks:0,dodges:0,saves:0,wounds:0,deaths:0,learned:0,events:[],stop:0,slow:0,dilation:0,rate:1,finish:0};
}
function signal(s,kind,x=s.p.x,z=s.p.z,dir=s.p.dir,extra={}){
 s.events.push({kind,x,z,dir,...extra});
}
// The hands, the two edges and the sound all refer to this world-space point.
// During hit-stop the combat clock stands still, keeping the blades in contact.
function cross(s,kind,attacker){
 const {p,e}=s,front=sign(e.x-p.x);
 const x=(p.x+e.x)*.5,z=(kind==='parry'?152:142)+p.z*.39;
 const until=s.clock+(kind==='parry'?.068:.038);
 p.bind={x,z,until,dir:front,attacking:p===attacker};
 if(p===attacker)p.swing.deflected={x,z,at:(p.swing.t+until-s.clock)/p.swing.duration};
 e.bind={x,z,until,dir:-front,attacking:e===attacker};
 signal(s,kind,x,z,front);
}
// One unit of stride phase is a single heel plant. A wall, recoil, dash
// or a flight through the air cannot run the walking cycle in place.
function footwork(s,a,distance,walk){
 a.run=distance===0?0:walk?.5:1;
 if(!a.run)return;
 const stride=walk?walkStride:runStride;
 const prior=Math.floor(a.step);
 a.step+=distance*a.dir/stride;
 if(Math.floor(a.step)!==prior){
  const drift=stride*(a.step-Math.round(a.step));
  signal(s,'step',a.x+a.dir*((walk?37:62)-drift),0,a.dir,{soft:walk});
 }
}
function nextState(e,phase,duration){
 e.phase=phase;e.duration=duration;e.time=duration;e.target=null;
}
function decay(a,keys,dt){
 for(const key of keys)a[key]=Math.max(0,a[key]-dt);
}
function learn(s){
 if(s.learned<=s.scene){
  s.learned=s.scene+1;signal(s,'learn');
 }
}
function beginCut(s){
 const {p,e}=s;
 const last=p.swing;
 if(p.stun||p.dash||p.bind&&!p.bind.attacking||!e.hp&&s.down)return;
 // The glint can lead an enemy's collision by one tick more than a dash.
 // Let that crossing resolve before consuming a buffered counter.
 if(p.pivot&&p.slip&&glint(e)>0)return;
 // When two cuts connect, the last third of the return is already the
 // preparation for the next. A whiff still has to recover fully.
 if(last&&(!last.landed||last.type==='end'||last.type==='sky'||
  last.t/last.duration<(last.type==='reply'?.61:last.side===2?.71:.64)))return;
 const pivot=p.pivot>turnDuration*.36;
 const guarded=p.guard||p.lower>0;
 p.buffer=0;p.guard=false;p.pivot=0;p.slip=0;
 const dx=e.x-p.x,dist=Math.abs(dx);
 if(e.hp&&dist<490)p.dir=sign(dx);
 const sky=p.z>20;
 const ultimate=s.scene===2&&p.charge>=100&&e.hp&&dist<490;
 const counter=p.riposte>0;
 const art=ultimate?'end':sky&&s.scene>0?'sky':counter?'reply':'cut';
 p.combo=art==='cut'&&p.chain>0?(p.combo+1)%3:0;
 p.chain=.685;
 const speed=art==='cut'?swingTime.cut[p.combo]:swingTime[art];
 const entry=pivot?'pivot':last?'link':guarded?'guard':p.run?'run':'rest';
 const span=art==='end'?530:art==='sky'?190:art==='reply'?157:[67,61,96][p.combo];
 const room=art==='end'?185:art==='sky'?155:art==='reply'?152:[142,145,166][p.combo];
 p.swing={type:art,t:0,duration:speed,landed:false,dir:p.dir,side:p.combo,entry,
  travel:e.hp&&dist<490?clamp(dist-room,-123,span):span,advance:0,z0:p.z};
 if(art==='end'){
  learn(s);p.charge=0;p.inv=1.1;p.vz=0;p.z=Math.max(p.z,35);p.swing.z0=p.z;s.finish=1.05;
  signal(s,'gather');
 }else if(art==='sky'){
  if(s.scene===1)learn(s);
  p.vz=Math.min(p.vz,-100);p.inv=.26;
 }else if(art==='reply'){p.riposte=0;p.inv=.33}
 signal(s,'swish',p.x,p.z,p.dir,{art,entry,side:p.combo});
}
function strike(s,k){
 const {p,e}=s,a=p.swing;
 const special=a.type==='end',sky=a.type==='sky',reply=a.type==='reply';
 if(k<.42&&!a.landed){
  const close=a.travel<0;
  const t=clamp(k/(close?.26:.293),0,1);
  const progress=close?strideAt(t):smooth(t*t*(1.7-.7*t));
  const step=a.travel*progress;
  p.x+=p.dir*(step-a.advance);
  a.advance=step;
  if(sky||special){
   const drop=clamp(k/.34,0,1);
   const ceiling=Math.max(0,a.z0*(1-smooth(drop)));
   p.z=Math.min(p.z,ceiling);
  }
 }
 const dist=Math.abs(e.x-p.x);
 if(a.landed||k<.28||k>.7||!e.hp||e.inv>0)return;
 const range=special?530:sky?302:reply?272:222;
 if(dist>range||(e.x-p.x)*p.dir< -28||Math.abs(p.z-e.z)>(sky||special?360:134))return;
 a.landed=true;
 // Chiefs deflect pressure after two consecutive cuts, then return a quick thrust.
 if(e.chief&&!special&&!sky&&!reply&&e.crack<=0&&e.phase==='recover'&&e.posture===1){
  e.posture=0;e.dir=sign(p.x-e.x);e.move=2;e.turn++;e.vx=-e.dir*295;
  nextState(e,'wind',.54);p.vx=-p.dir*252;
  cross(s,'clash',p);signal(s,'tell',e.x,135,e.dir);
  s.stop=.063;return;
 }
 const guarded=!special&&!sky&&!reply&&e.phase!=='recover'&&e.crack<=0&&
    (e.phase==='wind'||(e.chief&&e.phase==='approach'))&&p.combo!==2;
 if(guarded){
  e.posture+=1;
  if(e.posture<3){
   cross(s,'clash',p);s.stop=.044;p.charge=Math.min(100,p.charge+6);
   return;
  }
 }
 e.posture=e.chief&& !sky&&!reply&&!special&&e.phase==='recover'?1:0;
 const dmg=special?82:reply?36:sky?26:p.combo===2?19:12;
 s.hits++;e.hp=Math.max(0,e.hp-dmg);
 if(!special)p.charge=Math.min(100,p.charge+(reply?25:sky?24:14));
 if(e.chief&&s.scene===2&&e.hp>0&&e.hp<=49&&!special)p.charge=100;
 e.inv=.17;e.stun=e.chief&&e.phase==='slash'&&!reply&&!sky&&!special?0:special?.57:reply?.32:.14;
 e.vx=p.dir*(special?640:reply?382:sky?332:[144,171,308][a.side]);
 const behind=p.dir===e.dir;
 const reaction=behind||sky||a.side===2?'body':a.side===1||special?'lift':'high';
 if(e.stun||!e.hp){
  e.reaction={kind:reaction,born:s.clock,duration:reply||special?.305:sky?.216:.188};
  if(reaction==='lift')e.vz=special?195:138;
 }
 if((e.phase!=='wind'||reply||sky||special||guarded)&&!(e.chief&&e.phase==='slash'&&!e.hit&&!special&&!sky&&!reply)){
  nextState(e,'recover',special?.87:.46);
  if(sky||reply)e.crack=.6;
 }
 // A quarter beat of edge contact precedes the follow-through. Aim at
 // the same point as the ink strike, even when descending from a jump.
 a.target={x:e.x,z:e.z+(sky?81:special?108:reply?96:[118,107,94][a.side]),at:k};
 signal(s,'impact',a.target.x,a.target.z,p.dir,{art:a.type,side:a.side,entry:a.entry,final:!e.hp});
 s.stop=special?.139:reply?.079:sky?.061:[.036,.041,.055][a.side];
 if(special||reply||sky)stretch(s,special?.46:reply?.204:.154,special?.266:.46);
 if(e.hp===0){
  s.down=.88;stretch(s,special?.56:.364,special?.22:.32);s.stop=special?.15:.093;s.cleared=s.index===2;
  signal(s,'defeat',e.x,78,p.dir);
  if(s.index===1){s.saves++;signal(s,'rescue',e.x+173)}
  p.hp=Math.min(100,p.hp+16);
 }
}
function takeHit(s){
 const {p,e}=s,dx=p.x-e.x;
 if(e.hit||Math.abs(dx)>e.reach+12||Math.abs(p.z-e.z)>(e.move===1?66:141))return;
 // Passing through the live edge is risky. Dashing away or jumping safely
 // over a low sweep cannot pay out a free riposte.
 if(p.slip&&p.dashDir===-e.dir&&(p.dashStart-e.x)*e.dir>0&&dx*e.dir<=0){
  e.hit=true;p.slip=0;s.dodges++;p.riposte=1.01;p.charge=Math.min(100,p.charge+28);
  stretch(s,.215,.46);signal(s,'evade',p.x,p.z,p.dashDir);return;
 }
 if(dx*e.dir< -29||p.inv)return;
 e.hit=true;
 if(p.guard){
  const precise=p.guardAge<=parryWindow;
  if(precise){
   s.blocks++;if(s.scene===0)learn(s);p.riposte=1.38;p.charge=Math.min(100,p.charge+48);
   nextState(e,'recover',1.17);e.crack=1.22;e.vx=e.dir*-110;
   s.stop=.096;stretch(s,.338,.316);p.inv=.45;cross(s,'parry',e);
  }else{
   p.vx=e.dir*200;p.inv=.29;s.stop=.049;cross(s,'clash',e);
  }
 }else{
  p.hp=Math.max(0,p.hp-10-2*s.scene-(e.chief?4:0));s.wounds++;
  p.stun=.245;p.inv=.66;p.swing=null;p.vx=e.dir*380;p.chain=0;p.buffer=0;p.pivot=0;
  e.target={x:p.x,z:p.z+90,at:1-e.time/e.duration};
  signal(s,'wound',e.target.x,e.target.z,e.dir);s.stop=.07;
  if(!p.hp)s.phase='lost';
 }
}
function body(a,dt,drag){
 a.x+=a.vx*dt;a.vx*=Math.exp(-drag*dt);
 if(a.z>0||a.vz!==0){
  a.vz-=1620*dt;a.z+=a.vz*dt;
  if(a.z<=0){a.vz=0;a.z=0;return true}
 }
 return false;
}
function dash(s,dir){
 const {p,e}=s;
 p.dashStart=p.x;p.dash=dashDuration;p.slip=.272;p.cd=.61;
 p.inv=Math.max(p.inv,p.slip);p.dir=p.dashDir=dir||p.dir;p.pivot=0;
 p.swing=null;p.vx=0;p.vz=p.z?56:0;p.chain=0;
 // A passing step brakes just beyond the opposing shoulder. Retreats and
 // open-road dashes have a fixed length, regardless of the current target.
 const gap=(e.x-p.x)*p.dir;
 p.passing=!!e.hp&&gap>0&&gap<294;
 p.retreat=!!e.hp&&!p.z&&gap<0&&gap> -410;
 p.dashSpan=p.passing?clamp(gap+78,206,336):219;
 signal(s,'dash');
}
function moveHero(s,input,dt){
 const {p,e}=s,wasGuarding=p.guard;
 decay(p,['inv','stun','slip','cd','settle','chain','riposte','guardCD','buffer','lower','pivot'],dt);
 const dir=Number(!!input.right)-Number(!!input.left);
 if(input.attack)p.buffer=p.dash||input.dash?dashDuration+.097:.19;
 if(input.guard&&p.swing?.type==='cut'&&p.swing.t>.18){p.swing=null;p.buffer=0}
 if(!p.stun){
  if(input.dash&&!p.cd&&p.swing?.type!=='end')dash(s,dir);
  if(!p.dash&&!p.swing){
   // Finish the shoulder turn even if forward is still held on a touch pad.
   // A fresh input in the opposite direction can take over immediately.
   if(dir&&!p.buffer&&!(p.pivot>turnDuration*.36&&dir===p.dashDir)){p.dir=dir;p.pivot=0}
   if(input.jump&&(p.z===0||p.air>0)){
    const again=p.z>0;
    if(again)p.air--;
    p.vz=again?530:684;p.pivot=0;
    if(s.scene===1&&again)p.vz=642;
    p.inv=Math.max(p.inv,.1);signal(s,again?'leap':'jump');
   }
   if(input.guard&&!p.guard&&!p.guardCD){p.guardAge=0;p.guardCD=.36}
   if(Math.abs(e.x-p.x)<390&&e.hp>0&&input.guard)p.dir=sign(e.x-p.x);
  }
  if(p.buffer>0&&(!input.guard||p.riposte))beginCut(s);
 }
 p.guard=!!input.guard&&!p.stun&&!p.swing&&!p.dash;
 if(wasGuarding&&!p.guard)p.lower=.125;
 if(p.dash||p.stun||p.swing&&!p.bind?.attacking)p.bind=null;
 p.guardAge+=dt;
 const speed=dir*(p.stun?0:p.guard?117:p.swing?p.swing.t/p.swing.duration<.35?0:96:326);
 const from=p.x,walking=!p.vz&&!p.z&&!p.dash&&!p.swing;
 if(p.dash){
  p.dash=Math.max(0,p.dash-dt);
  if(p.dash<1e-8)p.dash=0;
  p.x=p.dashStart+p.dashDir*p.dashSpan*strideAt(1-p.dash/dashDuration);
  if(!p.dash&&p.retreat){p.dir=-p.dashDir;p.settle=.068}
  if(!p.dash&&p.passing&&(e.x-p.x)*p.dashDir<0){
   p.pivot=turnDuration;p.dir=-p.dashDir;
  }
 }else p.x+=speed*dt;
 if(p.swing){
  const a=p.swing;a.t+=dt;strike(s,a.t/a.duration);
  if(a.t>=a.duration)p.swing=null;
 }
 if(body(p,dt,8)){
  p.air=1;p.settle=.14;signal(s,'land');
 }
 const start=s.index?gates[s.index-1]-165:20;
 p.x=clamp(p.x,start,e.hp>0?gates[s.index]+375:endX+10);
 const travel=walking&&speed?sign(speed)*clamp((p.x-from)*sign(speed),0,Math.abs(speed*dt)):0;
 footwork(s,p,travel,p.guard);
}
function enemy(s,dt){
 const {p,e,scene}=s,dx=p.x-e.x,d=Math.abs(dx);
 decay(e,['inv','stun','crack'],dt);
 if(body(e,dt,8))signal(s,'land',e.x,0,e.dir,{soft:true});
 e.run=0;
 if(e.stun)return;
 e.time-=dt;
 if(e.phase==='wait'){
  if(d<455)nextState(e,'approach',.32);
 }else if(e.phase==='approach'){
  e.dir=sign(dx);
  if(d>e.reach-25){
   const step=155+scene*20+(e.chief?36:0);
   const from=e.x;
   e.x=clamp(e.x+step*e.dir*dt,25,gates[s.index]+360);
   footwork(s,e,e.x-from,true);
  }else if(e.time<=0){
   e.turn++;e.move=(e.turn+(scene===0?2:0))%3;
   if(scene===1&&e.turn===1)e.move=1;
   const wind=(e.chief?.71:.86)-scene*.065+(scene===2&&e.move===2?.36:0);
   nextState(e,'wind',wind);
   signal(s,'tell',e.x,127,e.dir);
  }
 }else if(e.phase==='wind'){
  if(e.time>e.duration*.36)e.dir=sign(dx);
  if(e.time<=0){
   e.hit=false;nextState(e,'slash',.27);signal(s,'enemy',e.x,85,e.dir);
  }
 }else if(e.phase==='slash'){
  if(e.time>.16)e.x+=e.dir*dt*575;
  if(e.duration-e.time>release)takeHit(s);
  if(e.phase==='slash'&&e.time<=0)nextState(e,'recover',e.chief?.49:.67);
 }else if(e.time<=0){
  if(e.turn%3===0&&d<190)e.vx=-e.dir*460;
  nextState(e,'approach',.19);
 }
 e.x=clamp(e.x,25,gates[s.index]+360);
 if(d<88&&p.z<55&&!p.dash&&p.inv<=0){
  const push=(88-d)*.5*sign(dx);
  p.x=Math.max(20,p.x+push);e.x=Math.max(18,e.x-push);
 }
}
// Buttons are edge-triggered except direction and guard. The caller consumes the
// events after each simulation step so audio and marks are driven by actual hits.
export function tick(s,input={},dt=STEP){
 if(s.phase!=='play')return;
 s.elapsed+=dt;
 if(s.stop>0){
  s.stop=Math.max(0,s.stop-dt);
  if(input.attack)s.p.buffer=.17;
  return;
 }
 const time=dt*pace(s);
 decay(s,['slow','finish'],dt);
 s.clock+=time;
 if(s.p.bind&&s.clock>=s.p.bind.until)s.p.bind=null;
 if(s.e.bind&&s.clock>=s.e.bind.until)s.e.bind=null;
 if(s.transition>0){
  s.transition=Math.max(0,s.transition-dt);
  if(!s.transition){
   const next=journey(s.scene+1);
   Object.assign(s,{...next,elapsed:s.elapsed,hits:s.hits,blocks:s.blocks,dodges:s.dodges,saves:s.saves,wounds:s.wounds,
     deaths:s.deaths,learned:Math.max(s.learned,s.scene+1)});
   s.p.charge=s.scene===2?56:0;
   signal(s,'enter');
  }
  return;
 }
 moveHero(s,input,time);
 if(s.e.hp>0)enemy(s,time);
 else{
  s.down=Math.max(0,s.down-time);s.e.fall=.88-s.down;
  if(body(s.e,time,6))signal(s,'land',s.e.x,0,s.e.dir,{soft:true});
  if(!s.down){
   if(s.index<2){s.e=opponent(s.scene,++s.index);if(s.scene===2&&s.e.chief)s.p.charge=Math.max(28,s.p.charge)}
   else if(s.scene===2){s.phase='won';signal(s,'won')}
   else if(s.p.x>=endX-70){s.transition=.58;signal(s,'leave')}
  }
 }
}
export function retry(s){
 const fresh=journey(s.scene);
 Object.assign(s,{p:fresh.p,e:opponent(s.scene,s.index),down:0,cleared:false,phase:'play',events:[],
  stop:0,finish:0,slow:0,transition:0,deaths:s.deaths+1});
 s.p.x=gates[s.index]-298;
 if(s.scene===2)s.p.charge=56;
}
