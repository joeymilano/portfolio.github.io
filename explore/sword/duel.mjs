// World coordinates and the combat clock never depend on the display or its frame rate.
export const lands=['jiangnan','zhuhai','xuefeng'];
export const gates=[530,2210,4090];
export const endX=4540;
export const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export const STEP=1/120;
export const runStride=164;
export const walkStride=86;
export const touchTime=.192;
export const riseTime=.079;
export const sailSpeed=363;
export const flourishTime=.635;
export const wheelTime=.121;
export const followTime=.106;
const pressWindow=.137;
// Resolve in screen space. The world camera is free to move between touch
// down and release. Direction selects a technique, not a hit or a target.
export function brushCut(dx,dy){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<1)return null;
 const angle=Math.atan2(dy,Math.abs(dx));
 return {form:Math.abs(angle)<.52?'pierce':dy<0?'rise':'fall',
  slope:clamp(angle,-1.26,1.26),dir:Math.abs(dx)>Math.abs(dy)*.28?Math.sign(dx):0};
}
export const dashDuration=28*STEP;
export const turnDuration=.175;
// Active blade drawings for the three freehand cuts are held between
// .28 and .36. The point works across the width of the torso. A missed
// stroke must not score when the foe walks into the recovering wrist.
const forms={
 rise:{prepare:.114,recover:.282,span:119,room:152,side:1,damage:13,level:121},
 pierce:{prepare:.091,recover:.248,span:178,room:173,side:2,damage:15,level:120},
 fall:{prepare:.168,recover:.335,span:96,room:149,side:0,damage:18,level:96}
};
const swingTime={cut:[.366,.353,.408],reply:.439,sky:.46,end:.84};
const smooth=u=>u*u*(3-2*u);
// The push takes less time than the glide. Integrate displacement rather
// than adding a frame-dependent impulse when the leading boot lands.
export function strideAt(t){
 const u=clamp(t,0,1);
 return smooth(u)+1.26*u*u*(1-u)*(1-u);
}
// Gravity eases for the instant when the body changes direction. There is
// no lock at the apex. The player can steer, step again or cut throughout.
function gravity(v){
 return 1620*(.422+.578*smooth(clamp(Math.abs(v)/247,0,1)));
}
export function flightHeight(p){
 const v=Math.max(0,p.vz);
 return p.z+v*v/3240+6.3*smooth(clamp(v/230,0,1));
}
// The travel to a target varies with height. The actual cutting edge and
// the recovery on the far side keep their authored cadence.
export function bladeTime(a){
 const {t,duration,prepare}=a;
 if(!prepare)return t/duration;
 return t<prepare?.28*t/prepare:.28+.72*(t-prepare)/(duration-prepare);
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
  reach:scene===1?277:223,posture:0,hit:false,crack:0,
  gaze:0,duck:0,swivel:0,clearance:0});
}
export function journey(scene=0){
 return {scene,index:0,p:Object.assign(actor(232,100,1),{guard:false,guardAge:1,charge:0,
  cd:0,settle:0,air:1,combo:0,chain:0,riposte:0,guardCD:0,buffer:0,ink:null,
  pivot:0,passing:false,retreat:false,dashDir:1,dashSpan:0,
  speed:0,runTime:0,coast:0,queueJump:0,launch:0,flight:0,alight:0,after:0,vault:0,ready:0,wheel:0,heelTurn:false}),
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
 if(p===attacker)p.swing.deflected={x,z,at:bladeTime({...p.swing,t:p.swing.t+until-s.clock})};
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
  signal(s,'step',a.x+a.dir*((walk?37:57)-drift),0,a.dir,{soft:walk});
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
 // A tap just above the floor belongs to the landing. A simultaneous
 // leap and cut must show the toe leaving the ground before the dive.
 if(p.z&&p.vz<0&&p.z<Math.min(54,-p.vz*.087+5))return;
 if(p.launch>0||p.alight>touchTime-.026)return;
 // When two cuts connect, the last third of the return is already the
 // preparation for the next. A whiff still has to recover fully.
 if(last&&(!last.landed||last.type==='end'||last.type==='sky'||
  last.t/last.duration<(last.type==='reply'?.61:last.side===2?.71:.64)))return;
 const pivot=p.pivot>turnDuration*.36;
 const guarded=p.guard||p.lower>0;
 p.buffer=0;p.guard=false;p.pivot=0;p.slip=0;
 const dx=e.x-p.x,dist=Math.abs(dx);
 const approach=p.dir,ink=p.ink;
 p.ink=null;
 if(e.hp&&dist<490)p.dir=sign(dx);
 else if(ink?.dir)p.dir=ink.dir;
 const aerial=p.z>0;
 const ultimate=s.scene===2&&p.charge>=100&&e.hp&&dist<490;
 const counter=p.riposte>0;
 const art=ultimate?'end':counter?'reply':aerial&&s.scene>0?'sky':'cut';
 const plunge=aerial&&!ultimate;
 // In flight the downward line already belongs to the dive. The drawn
 // angle still drives the cut through the painted ground on contact.
 const stroke=ink&&!plunge&&!ultimate?ink.form:null;
 // When the leap will carry us past the shoulder, complete the crossing
 // and cut back. The hero travels on the old line while the torso turns.
 if(plunge&&e.hp&&dist<52&&p.speed*approach>120)p.dir=-approach;
 // A cut can take over a rotation already in progress. If the player
 // turns back again, unwind from the same pose instead of flipping across it.
 const turning=p.wheel>0;
 const turnStart=turning?(p.dir===approach?1-p.wheel/wheelTime:p.wheel/wheelTime):0;
 const reverse=plunge&&(p.dir!==approach||turning&&turnStart<.72);
 const carry=Math.max(0,p.speed*p.dir);
 const landing=p.alight>0;
 const entry=pivot?'pivot':plunge?'air':last?'link':guarded?'guard':landing?'land':
  carry>87||p.run===1?'run':'rest';
 const rush=entry==='run'||entry==='land';
 p.combo=art==='cut'&&p.chain>0&&!plunge&&!rush?(p.combo+1)%3:0;
 const form=forms[stroke];
 if(form)p.combo=form.side;
 p.chain=.685;
 const runningCut=rush&&art==='cut';
 const turnBack=(runningCut||!!stroke)&&(approach!==p.dir||turning&&turnStart<.72);
 const prepare=form?form.prepare+(turnBack?.056:0):plunge?(reverse?.149:.115)+clamp(p.z/280,0,1)*.104:turnBack?.157:runningCut?.098:0;
 const duration=form?prepare+form.recover:plunge?prepare+.281:runningCut?prepare+.258:art==='cut'?swingTime.cut[p.combo]:swingTime[art];
 const span=form?form.span:art==='end'?530:plunge?206:art==='reply'?157:runningCut?115:[67,61,96][p.combo];
 const room=form?form.room:art==='end'?185:plunge?164:art==='reply'?152:runningCut?165:[142,145,166][p.combo];
 p.swing={type:art,t:0,duration,prepare,landed:false,dir:p.dir,side:p.combo,entry,
  stroke,slope:ink?.slope,plunge,reverse,turnBack,turnStart,carry,room,span,tracking:!!e.hp&&dist<490,
  travel:e.hp&&dist<490?clamp(dist-room,-123,span):span,advance:0,z0:p.z,v0:p.vz};
 p.speed=0;p.alight=0;p.settle=0;p.after=0;p.coast=0;p.wheel=0;
 if(art==='end'){
  learn(s);p.charge=0;p.inv=1.1;p.vz=0;s.finish=1.05;
  signal(s,'gather');
 }else if(plunge){
  if(s.scene===1)learn(s);
  if(art==='reply')p.riposte=0;
  p.inv=Math.max(p.inv,art==='cut'?.093:prepare+.113);
 }else if(art==='reply'){p.riposte=0;p.inv=.33}
 signal(s,'swish',p.x,p.z,p.dir,{art,entry,prepare,plunge,side:p.combo,stroke,slope:ink?.slope});
}
// Start on the tangent of the current jump and disappear down the
// diagonal. The sole reaches the ground a fraction after the blade.
function divePath(p,a){
 const span=a.prepare+(a.reverse?.015:.026),u=clamp(a.t/span,0,1);
 const tangent=clamp(a.v0*span,-a.z0*1.65,Math.min(42,a.z0*.78));
 // A reverse cut stays high until the shoulders have passed one another.
 // Differentiate the same curve for camera anticipation and dash cancels.
 const turn=a.reverse&&a.z0>117?.76:0;
 const v=u*(1-turn+turn*u),rate=1-turn+2*turn*u;
 p.z=Math.max(0,a.z0*(1-smooth(v))+tangent*u*(1-u)**2);
 p.vz=u<1?(6*a.z0*v*(v-1)*rate+tangent*(1-u)*(1-3*u))/span:-1;
}
function strike(s,k){
 const {p,e}=s,a=p.swing;
 const special=a.type==='end',sky=a.type==='sky',reply=a.type==='reply';
 if(a.plunge&&p.z>0)divePath(p,a);
 if(k<.42&&!a.landed){
  // A foe can step into the thrust during its wind-up. Keep the shoulder
  // behind the point by shortening the last part of the approach.
  if(a.tracking&&a.prepare&&e.hp){
   const remaining=(e.x-p.x)*p.dir+a.advance-a.room;
   a.travel=clamp(remaining,a.reverse?-219:-148,a.span);
  }
  const close=a.travel<0;
  const t=clamp(k/(close?.26:.293),0,1);
  const lead=a.carry&&(a.entry==='run'||a.entry==='land'||a.plunge)?
   clamp(a.carry*a.prepare/Math.max(a.travel,1),0,.93):0;
  const progress=close?strideAt(t):lead?smooth(t)+lead*t*(1-t)**2:smooth(t*t*(1.7-.7*t));
  const step=a.travel*progress;
  p.x+=p.dir*(step-a.advance);
  a.advance=step;
  if(special){
   const drop=clamp(k/.34,0,1);
   const ceiling=Math.max(0,a.z0*(1-smooth(drop)));
   p.z=Math.min(p.z,ceiling);
  }
 }
 const dist=Math.abs(e.x-p.x);
 const form=forms[a.stroke];
 if(a.landed||k<.28||k>(form?.36:.7)||!e.hp||e.inv>0)return;
 const range=form?209:special?530:sky?263:reply?272:222;
 if(dist>range||(e.x-p.x)*p.dir< -28||Math.abs(p.z-e.z)>(sky||special?360:134))return;
 a.landed=true;
 // Chiefs deflect pressure after two consecutive cuts, then return a quick thrust.
 if(e.chief&&!special&&!sky&&!reply&&!a.reverse&&e.crack<=0&&e.phase==='recover'&&e.posture===1){
  e.posture=0;e.dir=sign(p.x-e.x);e.move=2;e.turn++;e.vx=-e.dir*295;
  nextState(e,'wind',.54);p.vx=-p.dir*252;
  cross(s,'clash',p);signal(s,'tell',e.x,135,e.dir);
  s.stop=.063;return;
 }
 const breakGuard=a.stroke==='fall'&&e.phase==='wind'&&!e.crack;
 const guarded=!breakGuard&&!special&&!sky&&!reply&&!(a.reverse&&p.dir===e.dir)&&e.phase!=='recover'&&e.crack<=0&&
    (e.phase==='wind'||(e.chief&&e.phase==='approach'))&&(p.combo!==2||a.stroke==='pierce');
 if(guarded){
  e.posture+=1;
  if(e.posture<3){
   cross(s,'clash',p);s.stop=.044;p.charge=Math.min(100,p.charge+6);
   return;
  }
 }
 e.posture=e.chief&& !sky&&!reply&&!special&&e.phase==='recover'?1:0;
 const dmg=special?82:reply?36:sky?26:breakGuard?24:form?form.damage:p.combo===2?19:12;
 s.hits++;e.hp=Math.max(0,e.hp-dmg);
 if(!special)p.charge=Math.min(100,p.charge+(reply?25:sky?24:14));
 if(e.chief&&s.scene===2&&e.hp>0&&e.hp<=49&&!special)p.charge=100;
 e.inv=.17;e.stun=e.chief&&e.phase==='slash'&&!reply&&!sky&&!special?0:special?.57:reply?.32:.14;
 e.vx=p.dir*(special?640:reply?382:sky?332:[144,171,308][a.side]);
 const lift=a.stroke==='rise'&&e.stun>0;
 if(lift)e.stun=Math.max(e.stun,.39);
 if(breakGuard){e.posture=0;e.stun=.27}
 const behind=p.dir===e.dir;
 const reaction=lift?'lift':behind||sky||a.side===2?'body':a.side===1||special?'lift':'high';
 if(e.stun||!e.hp){
  e.reaction={kind:reaction,born:s.clock,duration:reply||special?.305:sky?.216:.188};
  if(reaction==='lift')e.vz=lift?(reply?583:491):special?195:138;
 }
 if((e.phase!=='wind'||reply||sky||special||guarded||breakGuard)&&!(e.chief&&e.phase==='slash'&&!e.hit&&!special&&!sky&&!reply)){
  nextState(e,'recover',special?.87:.46);
  if(sky||reply||breakGuard)e.crack=.6;
 }
 // A quarter beat of edge contact precedes the follow-through. Aim at
 // the same point as the ink strike, even when descending from a jump.
 if(form){
  const line=clamp(dist,117,184);
  const pitch=a.stroke==='pierce'?clamp(Math.tan(a.slope)*(line-94),-24,24):0;
  const level=clamp(form.level-pitch,e.z+59,e.z+149);
  a.target={x:p.x+line*p.dir,z:level,at:k};
 }else a.target={x:e.x,z:e.z+(a.plunge?86:special?108:reply?96:[118,107,94][a.side]),at:k};
 signal(s,'impact',a.target.x,a.target.z,p.dir,{art:a.type,side:a.side,entry:a.entry,plunge:a.plunge,stroke:a.stroke,slope:a.slope,breakGuard,final:!e.hp});
 s.stop=special?.139:reply?.079:sky||a.plunge?.061:[.036,.041,.055][a.side];
 if(a.stroke==='pierce'&&reply)a.follow=true;
 if(breakGuard){s.stop=.078;stretch(s,.167,.48)}
 if(special||reply||sky||a.plunge)stretch(s,special?.46:reply?.204:.154,special?.266:.46);
 if(e.hp===0){
  p.ready=1;s.down=.88;stretch(s,special?.56:.364,special?.22:.32);s.stop=special?.15:.093;s.cleared=s.index===2;
  signal(s,'defeat',e.x,78,p.dir);
  if(s.index===1){s.saves++;signal(s,'rescue',e.x+173)}
  p.hp=Math.min(100,p.hp+16);
 }
}
function takeHit(s){
 const {p,e}=s,dx=p.x-e.x;
 if(e.hit||Math.abs(dx)>e.reach+12)return;
 const clearance=p.z-e.z-(e.move===1?66:141);
 if(clearance>0){
  // A blade that has already swept under the feet cannot cut again on
  // descent. Only a close pass gets a breath of slow time, never a parry.
  if(!p.dash&&dx*e.dir>=0&&Math.abs(dx)<e.reach-15){
   e.hit=true;
   if(clearance<54&&!p.swing&&!p.vault&&!p.inv){
    p.vault=.29;stretch(s,.156,.57);
    signal(s,'skim',p.x,p.z,p.dir);
   }
  }
  return;
 }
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
  p.stun=.245;p.inv=.66;p.swing=null;p.vx=e.dir*380;p.chain=0;p.buffer=0;p.pivot=0;p.speed=0;p.queueJump=0;p.after=0;
  e.target={x:p.x,z:p.z+90,at:1-e.time/e.duration};
  signal(s,'wound',e.target.x,e.target.z,e.dir);s.stop=.07;
  if(!p.hp)s.phase='lost';
 }
}
function body(a,dt,drag){
 a.x+=a.vx*dt;a.vx*=Math.exp(-drag*dt);
 if(a.z>0||a.vz!==0){
  if(a.swing?.plunge&&a.z>0)return false;
  // The push-off loads the front leg for a few frames. Keep the first
  // millimetres of clearance in the simulation, not a second visual clock.
  const load=a.launch>0&&a.air?smooth(clamp((riseTime-a.launch+dt)/.063,0,1)):1;
  const g=a.speed==null?1620:gravity(a.vz)*(a.dash?.31:1);
  a.vz-=g*dt*load;a.z+=a.vz*dt*load;
  if(a.z<=0){a.vz=0;a.z=0;return true}
 }
 return false;
}
function dash(s,dir){
 const {p,e}=s;
 p.dashStart=p.x;p.dash=dashDuration;p.slip=.272;p.cd=.61;
 p.inv=Math.max(p.inv,p.slip);p.dir=p.dashDir=dir||p.dir;p.pivot=0;
 p.swing=null;p.vx=0;p.vz=p.z?clamp(p.vz*.26,-97,126):0;p.chain=0;
 p.speed=p.launch=p.alight=p.after=p.coast=p.runTime=p.queueJump=p.wheel=0;
 // A passing step brakes just beyond the opposing shoulder. Retreats and
 // open-road dashes have a fixed length, regardless of the current target.
 const gap=(e.x-p.x)*p.dir;
 p.passing=!!e.hp&&gap>0&&gap<294;
 p.retreat=!!e.hp&&!p.z&&gap<0&&gap> -410;
 p.dashSpan=p.passing?clamp(gap+78,206,336):219;
 signal(s,'dash');
}
function launch(s){
 const {p}=s,again=p.z>0;
 if(again)p.air--;
 p.vz=again?s.scene===1?620:524:798;
 p.flight=p.queueJump=p.pivot=p.alight=p.after=p.settle=p.coast=p.vault=0;
 if(p.wheel)p.heelTurn=!again;
 p.launch=riseTime;
 p.inv=Math.max(p.inv,.1);
 const heel=again?34:Math.abs(p.speed)>175?46:15;
 signal(s,again?'leap':'jump',p.x-heel*p.dir,p.z,p.dir,{speed:p.speed});
}
// Steering is quick on the ground. In flight, letting go of the key
// leaves a little momentum. A deliberate reversal can still redirect it.
function steer(p,dir,dt){
 const air=p.z>0||p.vz>0;
 const action=p.swing;
 const progress=action?bladeTime(action):0;
 const target=p.stun?0:action?progress<.39?0:progress<.74?96:254:p.guard?117:sailSpeed;
 const brake=air&&!dir?1740:air?2910:dir&&p.speed*dir<0?8100:4630;
 const was=p.speed;
 p.speed+=clamp(dir*target-p.speed,-dt*brake,dt*brake);
 if(was&&!dir&&!air&&!action&&!p.guard&&!p.stun&&!p.coast)p.coast=.162;
 if(dir||p.guard||action||air)p.coast=0;
 if(action)action.runningOut=!!dir&&p.dir===dir;
 else if(!air&&!p.guard&&!p.stun&&dir&&!p.pivot&&was*dir<0&&dir*p.speed<=0)p.runTime=0;
 return p.speed;
}
function moveHero(s,input,dt){
 const {p,e}=s,wasGuarding=p.guard;
 decay(p,['inv','stun','slip','cd','settle','chain','riposte','guardCD','buffer','lower','pivot',
  'queueJump','launch','alight','after','coast','vault','wheel'],dt);
 const dir=Number(!!input.right)-Number(!!input.left);
 if(!p.buffer)p.ink=null;
 if(input.attack&&!p.ink)p.buffer=p.dash||input.dash?dashDuration+.097:.19;
 if(input.jump&&(!p.z||p.air||p.vz<0&&p.z<47))p.queueJump=pressWindow;
 if(input.guard&&p.swing?.type==='cut'&&!p.swing.plunge&&p.swing.t>.18){p.swing=null;p.buffer=0}
 if(!p.stun){
  if(input.dash&&!p.cd&&p.swing?.type!=='end')dash(s,dir);
  // A connected cut can spring into the next leap on the return stroke.
  if(p.queueJump&&p.swing?.landed&&p.swing.type!=='end'&&bladeTime(p.swing)>.64&&!p.z){
   p.swing=null;p.buffer=0;
  }
  if(!p.dash&&!p.swing){
   // Finish the shoulder turn even if forward is still held on a touch pad.
   // A fresh input in the opposite direction can take over immediately.
   if(dir&&!p.buffer&&!input.guard&&!(p.pivot>turnDuration*.36&&dir===p.dashDir)){
    if(p.dir!==dir&&!p.pivot){
     // A turn that will finish on the floor starts on the leading boot.
     // Carry it through contact, including a reversal on the landing tick.
     if(!p.wheel)p.heelTurn=!!(p.alight||p.launch&&p.air||p.vz<0&&p.z<(110-p.vz)*wheelTime);
     p.wheel=wheelTime-p.wheel;
    }
    p.dir=dir;p.pivot=0;
   }
   if(p.queueJump&&(!p.z||p.air))launch(s);
   if(input.guard&&!p.guard&&!p.guardCD){p.guardAge=0;p.guardCD=.36}
   if(Math.abs(e.x-p.x)<390&&e.hp>0&&input.guard)p.dir=sign(e.x-p.x);
  }
  if(p.buffer>0&&(!input.guard||p.riposte))beginCut(s);
 }
 p.guard=!!input.guard&&!p.stun&&!p.swing&&!p.dash;
 if(wasGuarding&&!p.guard)p.lower=.125;
 if(p.dash||p.stun||p.swing&&!p.bind?.attacking)p.bind=null;
 p.guardAge+=dt;
 const from=p.x,walking=!p.vz&&!p.z&&!p.dash&&!p.swing&&!p.stun;
 if(p.dash){
  p.dash=Math.max(0,p.dash-dt);
  if(p.dash<1e-8)p.dash=0;
  p.x=p.dashStart+p.dashDir*p.dashSpan*strideAt(1-p.dash/dashDuration);
  if(!p.dash&&p.retreat){p.dir=-p.dashDir;p.settle=.068}
  if(!p.dash&&p.passing&&(e.x-p.x)*p.dashDir<0){
   p.pivot=turnDuration;p.dir=-p.dashDir;
  }
 }else p.x+=steer(p,dir,dt)*dt;
 const follow=p.swing;
 if(p.swing){
  const a=p.swing;a.t+=dt;
  if(a.plunge&&a.t>=a.prepare-.073&&!a.released){
   signal(s,'drop');a.released=true;
  }
  strike(s,bladeTime(a));
  // A level riposte carries the swordsman through the opening. Never
  // grant the crossing on a whiff or on contact with a guarded blade.
  if(a.follow&&bladeTime(a)>=.414&&!p.stun){
   dash(s,p.dir);
   p.passing=true;
   p.dashSpan=clamp((e.x-p.x)*p.dir+97,206,336);
  }else if(a.t>=a.duration){
   p.swing=null;
   if(a.runningOut){
    p.runTime=.09;
    // The outstretched boot becomes the next contact, not a restart.
    p.step=Math.floor(p.step)+.013;
   }
  }
 }
 const plunge=!!p.swing?.plunge;
 if(body(p,dt,8)){
  p.air=1;p.launch=0;p.flight=0;
  if(p.wheel)p.heelTurn=true;
  p.alight=p.swing||p.dash?0:touchTime;
  if(p.alight&&p.speed)p.step=Math.floor(p.step)+.108;
  signal(s,'land',p.x+p.dir*(plunge?57:40),0,p.dir,{speed:p.speed,plunge});
 }else if(p.z>0)p.flight+=dt;
 const start=s.index?gates[s.index-1]-165:20;
 p.x=clamp(p.x,start,e.hp>0?gates[s.index]+375:endX+10);
 const travel=walking&&p.speed?sign(p.speed)*clamp((p.x-from)*sign(p.speed),0,Math.abs(p.speed*dt)):0;
 footwork(s,p,travel,p.guard);
 if(walking&&!travel&&dir)p.speed=0;
 // Do not flash an upright idle drawing for one tick between the point
 // and the next stride. The distance tracker resumes on the next tick.
 if(follow&&!p.swing&&follow.runningOut&&!p.z&&p.speed*dir>0)p.run=1;
 if(p.run===1&&dir)p.runTime+=dt;
 else if(!p.z&&!p.alight&&!p.speed)p.runTime=0;
 // The salute is entirely interruptible, including on the very first tick.
 const still=!dir&&!p.buffer&&!p.guard&&!p.dash&&!p.z&&!p.stun&&!p.swing&&!p.queueJump;
 if(!still)p.after=0;
 else if(p.after<=flourishTime*.509&&p.after+dt>flourishTime*.509)signal(s,'salute');
 if(p.ready&&!p.swing){
  p.ready=0;
  if(still){p.after=flourishTime;signal(s,'flourish')}
 }
}
// Read the flying swordsman's height without changing the attack clock,
// reach, or committed facing. The eyes move first, then the knees give.
function watchFlight(e,p,oldDir,dt){
 const gap=Math.abs(p.x-e.x),high=p.z-e.z;
 const near=smooth(clamp((362-gap)/101,0,1));
 const arc=Math.atan2(Math.max(0,high-14),Math.max(18,gap));
 const gaze=near*smooth(clamp((high-14)/66,0,1))*Math.min(1,.183+arc*.664);
 const duck=smooth(clamp((174-gap)/112,0,1))*smooth(clamp((high-68)/69,0,1));
 e.gaze+=(gaze-e.gaze)*(1-Math.exp(-dt*(gaze>e.gaze?27:18)));
 e.duck+=(duck-e.duck)*(1-Math.exp(-dt*22));
 e.clearance=high;
 e.swivel=Math.max(0,e.swivel-dt);
 if(oldDir!==e.dir&&high>99&&e.gaze>.35)e.swivel=followTime;
 // Straighten to pivot on the planted heel. Sink again only after turning.
 if(e.swivel)e.duck=Math.min(e.duck,.24);
}
function enemy(s,dt){
 const {p,e,scene}=s,dx=p.x-e.x,d=Math.abs(dx);
 decay(e,['inv','stun','crack'],dt);
 if(body(e,dt,8))signal(s,'land',e.x,0,e.dir,{soft:true});
 e.run=0;
 if(e.stun){e.gaze=e.duck=e.swivel=0;return}
 const oldDir=e.dir;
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
 watchFlight(e,p,oldDir,dt);
 e.x=clamp(e.x,25,gates[s.index]+360);
 if(d<88&&p.z<55&&!p.dash&&p.inv<=0){
  // Ease out of a shared footprint over several ticks. Snapping each
  // fighter half a body width on the first low frame also jars the lens.
  const arriving=p.z&&p.vz<0?dx+p.speed*Math.min(.093,p.z/-p.vz):dx;
  const push=Math.min((88-d)*.5,dt*306)*sign(arriving);
  p.x=Math.max(20,p.x+push);e.x=Math.max(18,e.x-push);
 }
}
// Buttons are edge-triggered except direction and guard. The caller consumes the
// events after each simulation step so audio and marks are driven by actual hits.
export function tick(s,input={},dt=STEP){
 if(s.phase!=='play')return;
 s.elapsed+=dt;
 if(input.stroke){
  s.p.ink=input.stroke;
  s.p.buffer=s.p.dash?dashDuration+.126:input.guard&&glint(s.e)>.001?.369:.268;
 }
 if(s.stop>0){
  s.stop=Math.max(0,s.stop-dt);
  if(input.attack&&!s.p.ink)s.p.buffer=.17;
  if(input.jump)s.p.queueJump=pressWindow;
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
   else if(s.scene===2){
    if(!s.p.after){s.phase='won';signal(s,'won')}
   }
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
