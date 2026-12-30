import {clamp} from './duel.mjs?v=20261230-flow1';

const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};

// The lens follows the exchange, independently of the direction the hero
// happens to be facing. An overtake must never reverse a live camera move.
export function frameTarget(s,aspect){
 const {p,e}=s,tall=aspect<.93,dist=Math.abs(e.x-p.x);
 const engaged=(e.hp>0&&dist<510)||s.down>0;
 const weight=engaged?ease((510-dist)/155):0;
 const mark=(p.x+e.x)*.5;
 const width=tall?Math.max(450,aspect*672):Math.max(720,aspect*454);
 const reach=weight*ease((dist-240)/180);
 const apex=p.z+Math.max(0,p.vz)**2/3240;
 const flight=tall?0:aspect*(apex+233)/.848;
 const span=Math.max(flight,width*(1+.29*reach+.115*ease((apex-90)/131)-weight*(tall?.046:.079)));
 const center=p.x+clamp(span*.129,51,132);
 return {x:center+(mark-center)*weight,width:span,tall};
}

// Millisecond-scale recoil is separate from the slow advance into a bind.
// Each envelope has an attack, a short hold and a smooth return to neutral.
const moves={
 parry:[.184,.142,.186,.486,9.2],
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
function pulse(age,rise,hold,fall){
 if(age<rise)return ease(age/rise);
 return 1-ease((age-rise-hold)/fall);
}
export function camera(reduced=false){
 let view=null,beats=[];
 function reset(){view=null;beats.length=0}
 function event(a,s){
  if(reduced)return;
  const key=a.kind==='impact'?a.art==='cut'&&a.final?'final':a.art:a.kind;
  const move=moves[key];if(!move)return;
  const [zoom,rise,hold,fall,kick]=move;
  beats.push({born:s.elapsed,x:a.x,dir:a.dir,zoom,rise,hold,fall,kick:key==='cut'?kick*[.72,.86,1.26][a.side||0]:kick});
 }
 function frame(s,aspect,pose,other,dt){
  const {e,p}=s,target=frameTarget(s,aspect),tall=target.tall;
  const follow=(v,to,n)=>v+(to-v)*(1-Math.exp(-n*dt));
  if(!view||tall!==view.tall||Math.abs(view.aspect-aspect)>.08){
   view={...target,aspect,bank:0,lift:0,watch:0,anchor:0};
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
  view.x=follow(view.x,target.x,p.dash?15:s.down&&tall?16:10);
  const dist=Math.abs(e.x-p.x);
  const room=tall&&(s.down||e.hp&&dist<360)?Math.min(548,dist+(s.down||s.finish?262:193)):0;
  const high=Math.max(p.z+pose.lift+pose.f.height,pose.tip[1],e.hp&&dist<540?other.tip[1]:0);
  const headroom=(Math.max(high,296)+22)*aspect/(tall?.68:.903);
  const width=Math.max(room,headroom,target.width*zoom);
  view.width=Math.max((high+18)*aspect/(tall?.68:.909),follow(view.width,width,p.vz>0||s.down?14:zoomIn>.03?12:7));
  const w=view.width,h=w/aspect;
  view.x=clamp(view.x,p.x-w*.33,p.x+w*.33);
  const lift=tall?0:clamp((p.z+Math.max(0,p.vz)*.083)/172,0,1);
  view.lift=follow(view.lift,lift,13);
  const floor=Math.max(high+18,h*(tall?.688:.812+.068*view.lift));
  const base=floor+ky,cam=view.x+view.anchor+kx;
  return {tall,w,h,base,cam,bank:view.bank,zoom,light,shift:cam-view.x};
 }
 return {reset,event,frame};
}
