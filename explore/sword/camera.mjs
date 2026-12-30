import {clamp,flightHeight,sailSpeed,wheelTime} from './duel.mjs?v=20261230-print1';

const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};

// The lens follows the exchange, independently of the direction the hero
// happens to be facing. An overtake must never reverse a live camera move.
export function frameTarget(s,aspect){
 const {p,e}=s,tall=aspect<.93,dist=Math.abs(e.x-p.x);
 // Read a long thrust before the opponent steps into its path. Only
 // the view changes here. The combatant must still cover the distance.
 const stroke=tall&&p.swing?.stroke&&!p.swing.landed&&(e.x-p.x)*p.dir>0;
 const engaged=(e.hp>0&&dist<(stroke?610:510))||s.down>0;
 const weight=engaged?(stroke?1:ease((510-dist)/155))*(s.down?ease(s.down/.34):1):0;
 const away=tall&&(p.x-e.x)*p.dir>0;
 const mark=p.x+(e.x-p.x)*(away?.219:.5);
 const width=tall?Math.max(450,aspect*672):Math.max(720,aspect*454);
 const reach=weight*ease((dist-240)/180);
 const apex=flightHeight(p);
 const flight=tall?0:aspect*(apex+237+30*ease(apex/165))/.848;
 const span=Math.max(flight,width*(1+.29*reach+.115*ease((apex-90)/131)-weight*(tall?.046:.079)));
 const heading=p.speed/sailSpeed;
 const lead=clamp(span*(tall?.114:.119),51,132);
 const turn=p.wheel?1-2*ease(p.wheel/wheelTime):1;
 // Reserve space for the extended arm at the beginning of a lunge.
 // Waiting until the point reaches the edge produces a one-frame pan.
 const point=p.swing?.prepare&&!p.swing.landed;
 const advance=point?clamp(p.swing.travel-p.swing.advance,0,136):0;
 const pending=p.buffer&&!p.swing&&!p.dash&&(p.alight||p.z&&p.vz<0);
 const look=tall?(advance+(point?19:pending?61:0))*.96:advance*.42;
 const center=p.x+lead*(p.dash?p.dashDir:p.dir*.82*turn+heading*.31)+heading*ease(p.z/128)*17+p.dir*look;
 return {x:center+(mark-center)*weight,width:span,tall};
}

// Millisecond-scale recoil is separate from the slow advance into a bind.
// Each envelope has an attack, a short hold and a smooth return to neutral.
const moves={
 parry:[.184,.142,.186,.486,9.2],
 skim:[.078,.097,.068,.282,0],
 plunge:[.113,.068,.094,.318,6.8],
 running:[.07,.052,.045,.235,5.7],
 evade:[.107,.102,.128,.36,0],
 gather:[.139,.226,.154,.49,0],
 end:[.206,.086,.212,.567,13.8],
 reply:[.151,.087,.123,.394,8.4],
 sky:[.104,.074,.087,.345,6.5],
 final:[.133,.086,.109,.437,7.7],
 cut:[.047,.061,.038,.249,4.6],
 clash:[.025,.068,.016,.205,2.8],
 wound:[.041,.063,.035,.36,5.4],
};
// Integrate a critically damped focus pull. At take-off the predicted
// height changes within one tick, but the lens starts moving from rest.
function dolly(view,destination,rate,dt){
 const delta=view.width-destination;
 const v=view.zoomSpeed+rate*delta,damp=Math.exp(-rate*dt);
 view.zoomSpeed=(view.zoomSpeed-rate*v*dt)*damp;
 return destination+(delta+v*dt)*damp;
}
function pulse(age,rise,hold,fall){
 if(age<rise)return ease(age/rise);
 return 1-ease((age-rise-hold)/fall);
}
export function camera(reduced=false){
 let view=null,beats=[];
 function reset(){view=null;beats.length=0}
 function event(a,s){
  if(reduced)return;
  let key=a.kind;
  if(a.kind==='impact'){
   key=a.art;
   if(a.plunge)key='plunge';
   else if(a.art==='cut'&&a.entry==='run')key='running';
   if(a.art==='cut'&&a.final)key='final';
  }
  const move=moves[key];if(!move)return;
  const [zoom,rise,hold,fall,kick]=move;
  beats.push({born:s.elapsed,x:a.x,dir:a.dir,zoom,rise,hold,fall,kick:key==='cut'?kick*[.72,.86,1.26][a.side||0]:kick});
 }
 function frame(s,aspect,pose,other,dt){
  const {e,p}=s,target=frameTarget(s,aspect),tall=target.tall;
  const follow=(v,to,n)=>v+(to-v)*(1-Math.exp(-n*dt));
  if(!view||tall!==view.tall||Math.abs(view.aspect-aspect)>.08){
   view={...target,aspect,bank:0,lift:0,watch:0,anchor:0,trim:0,zoomSpeed:0};
  }
  view.aspect=aspect;
  let zoomIn=0,bank=0,kx=0,ky=0,anchor=0,light=0;
  beats=beats.filter(b=>s.elapsed-b.born<b.rise+b.hold+b.fall);
  for(const b of beats){
   const t=s.elapsed-b.born,weight=b.zoom*pulse(t,b.rise,b.hold,b.fall);
   if(weight>zoomIn){
    zoomIn=weight;bank=b.dir*weight*230;
    anchor=clamp(b.x-target.x,-92,92)*weight*.79;
   }
   if(!b.kick)continue;
   // A push along the blade, then a smaller rebound. Never random jitter.
   const q=b.kick*(1-Math.exp(-92*t))*Math.exp(-16*t);
   kx+=b.dir*q*Math.cos(40*t-1.03);
   ky-=q*.42*Math.sin(36*t);
   light=Math.max(light,b.kick/13*Math.exp(-13*t));
  }
  const wind=!reduced&&e.phase==='wind'&&Math.abs(e.x-p.x)<355;
  view.watch=follow(view.watch,wind?.068*ease(1-e.time/e.duration):0,wind?6:4);
  const zoom=1-Math.max(view.watch,zoomIn*(tall?.65:1));
  view.bank=follow(view.bank,bank,10);
  view.anchor=follow(view.anchor,anchor,11);
  const reaching=tall&&p.swing?.prepare&&!p.swing.landed;
  view.x=follow(view.x,target.x,p.dash?15:reaching?16:s.down&&tall?14:10);
  const dist=Math.abs(e.x-p.x);
  const room=tall&&(s.down||e.hp&&dist<360)?Math.min(548,dist+(s.down||s.finish?262:193)):0;
  const high=Math.max(p.z+pose.lift+pose.f.height,pose.tip[1],e.hp&&dist<540?other.tip[1]:0);
  const raised=p.swing?.type==='end'&&!p.swing.landed;
  const headroom=(Math.max(high,296)+18)*aspect/(tall?.68:.852);
  const width=Math.max(room,headroom,target.width*zoom,raised&&!tall?aspect*382:0);
  const minimum=(high+18)*aspect/(tall?.68:.905);
  const next=dolly(view,width,p.vz>0?11.8:raised?23:zoomIn>.03?18:12,dt);
  view.width=Math.max(minimum,next);
  if(next<minimum)view.zoomSpeed=Math.max(0,view.zoomSpeed);
  const w=view.width,h=w/aspect;
  view.x=clamp(view.x,p.x-w*.33,p.x+w*.33);
  const crossed=!tall&&(p.bind||p.riposte||p.swing&&!p.swing.landed||wind);
  const hold=raised&&!tall?.735:crossed?.42:0;
  const lift=clamp((p.z+Math.max(0,p.vz)*.063)/172,hold,1);
  view.lift=follow(view.lift,lift,raised?16:11);
  const horizon=tall?.688+.047*view.lift:.825+.059*view.lift;
  view.inset=Math.max((high+18)/h,follow(view.inset||horizon,horizon,17));
  const floor=h*view.inset;
  const base=floor+ky;
  // Protect the end of a backward thrust on narrow phones. Approach the
  // edge gently before clamping, so the blade is never the camera motor.
  let cam=view.x+view.anchor+kx;
  if(tall){
   const margin=Math.min(w*.083,29);
   const far=p.x+(pose.tip[0]-p.x)*1.025;
   const low=Math.max(far,p.x+68)-w*.5+margin,high=Math.min(far,p.x-68)+w*.5-margin;
   const adjusted=clamp(cam+follow(view.trim,0,11),low,Math.max(low,high));
   view.trim=adjusted-cam;cam=adjusted;
  }
  return {tall,w,h,base,cam,bank:view.bank,zoom,light,shift:cam-view.x};
 }
 return {reset,event,frame};
}
