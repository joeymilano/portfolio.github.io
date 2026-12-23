// The optical centre is fixed to the steering axis. Graphics to either side
// change independently, so a turn or a warning never displaces speed.
import {parked} from './controls.js';
import {recoveryLimit,tractionLimit} from './drivetrain.js';
import {skin} from './skin.js';

const ink='#f7fafc',quiet='#bdcbd7',green='#78eed0',amber='#ffbb65';
const pi=Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));

function radial(b,x,y,r,from,to,n,major,color,length=16){
  const {line}=b;
  for(let i=0;i<=n;i++){
    const a=from+(to-from)*i/n;
    const long=!(i%major);
    const ca=Math.cos(a),sa=Math.sin(a),inner=r-(long?length:length*.45);
    line(x+r*ca,y+r*sa,x+inner*ca,y+inner*sa,long?color:color+'85',long?3.8:2.2);
  }
}

function reserve(b,s,tone){
  const {c,line,fill,text}=b;
  const color=s.soc<15?amber:s.charging?green:tone;
  text(s.range,295,157,86,210,ink,'right');
  text('km',311,168,47,98,quiet,'left','Manrope',500);
  const x=130,y=222,n=16;
  for(let i=0;i<n;i++){
    const dx=x+i*16.8;
    fill(dx,y,12,21,'#34404d');
    const k=clamp(s.soc*n/100-i);
    if(k>0)fill(dx,y,k*12,21,color);
  }
  c.beginPath();c.roundRect(x-11,y-10,284,41,9);b.stroke('#9baec1',3);
  line(x+282,y+5,x+282,y+16,quiet,6);
  text(Math.round(s.soc)+'%',432,232,48,109,quiet,'left','Manrope',500);
}

function topCar(b,s,x,y,k){
  const {c,line,place,gradient,glow,shape}=b;
  place(x,y,k,()=>{
    // Glass roof and the two short lamps share the plan view of the GT.
    const body='M0 -99Q44 -99 46 -70L44 71Q43 95 27 98Q0 104 -27 98Q-43 95 -44 71L-46 -70Q-44 -99 0 -99Z';
    const paint=gradient(-46,0,46,0,[s.paint,'#e1e6e9',s.paint,'#e1e6e9',s.paint]);
    if(s.lights){
      glow(0,-100,100,73,'#79beff',.22);
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);
        shape('M16 -95L29 -154L64 -154L38 -87Z',gradient(0,-95,0,-154,['#97dfff66','#97dfff00']));
        c.restore();
      }
    }
    shape(body,paint);shape(body,'#d9e3ea',2.4);
    shape('M-36 -26L-40 -44Q0 -62 40 -44L36 -26L35 58Q0 85 -35 58Z','#0a131f');
    shape('M-32 -18L-37 -42Q0 -58 37 -42L32 -18Q0 -27 -32 -18Z','#354b61');
    shape('M-30 -13Q0 -21 30 -13L28 39Q0 46 -28 39Z','#172737');
    shape('M-29 45Q0 51 29 45L34 59Q0 81 -34 59Z','#354b61');
    for(const [i,id] of ['FL','FR','RL','RR'].entries()){
      const d=i%2?1:-1,a=i<2?-39:10;
      const open=s.doors[id];
      line(44*d,a,(open?83:45)*d,a+(open?28:41),open?amber:'#b8cad9',open?10:5);
    }
    line(-36,-88,36,-88,s.lights?'#ecffff':'#486075',6);
    line(-36,86,36,86,'#ff6d5c',6);
  });
}

function status(b,s,tone,bearing,pedestrian,distance){
  const {text,shape,place,line,glow}=b;
  const count=Object.values(s.doors).filter(Boolean).length;
  if(s.pedestrian){
    pedestrian(b,1160,183,.69,amber);
    text(s.assistPhase==='braking'?'Slowing':'Stopped',1364,178,51,221,amber);
    text('D',1364,250,44,140,quiet);
  }else if(s.charging){
    place(1156,191,.75,()=>shape('M18 -67L-42 8H-7L-21 66L45 -13H5Z',green));
    text(s.chargePower,1328,157,85,230,green);
    text('kW',1334,241,51,158,quiet);
  }else if(parked(s)){
    topCar(b,s,1162,193,.88);
    const label=count?(count===1?'1 open':count+' open'):s.routeComplete?'Arrived':'Ready';
    text(label,1356,177,53,204,count?amber:ink);
    // A tell-tale changes with the actual headlight switch.
    if(!count){
      place(1354,245,.62,()=>{
        const col=s.lights?green:'#526271';
        shape('M-6 -29C59 -49 59 48 -6 29Z',col,6);
        for(let i=-1;i<2;i++)line(-57,i*16+8,-20,i*16-5,col,5);
      });
    }
  }else if(s.pinned&&!s.hudInView&&s.nextTurnMeters<=300){
    bearing(b,1154,195,.44,s,tone);
    text(distance(s.nextTurnMeters),1344,186,69,232,ink);
    text('D',1344,256,38,80,quiet);
  }else{
    const lead=s.leadGap;
    place(1180,197,1,()=>{
      shape('M-61 64L-21 -67M61 64L21 -67','#859baf',5);
      shape('M-23 66L-20 23Q0 10 20 23L23 66Z',ink);
      if(lead!=null){
        const y=-25-Math.min(1,lead/90)*36;
        glow(0,y,37,36,tone,.26);
        line(-10,y,10,y,tone,16);
      }
    });
    text('D',1350,lead==null?189:155,83,120,ink);
    if(lead!=null)text(lead+' m',1350,243,51,182,quiet);
  }
}

// A sweep from blue-white to jade straddles the zero notch. Charging uses
// the same area for state of charge. Its target is a fixed index on the arc.
function arcDial(b,s,tone){
  const {c,arc,line,glow}=b,from=pi*.88,to=pi*2.12,span=to-from;

  const zero=s.charging?from:from+span*.25;
  const n=s.charging?s.soc/100:s.power<0?-.25*clamp(-s.power/recoveryLimit):.75*clamp(s.power/tractionLimit);
  const end=zero+n*span;
  const hue=s.power<0||s.charging?green:tone;
  c.save();c.translate(793,215);c.scale(1.226,1);
  glow(0,0,218,172,hue,.115);
  arc(0,0,161,from,to,'#293543',7);
  arc(0,0,154,from,to,'#71808e',1.6);
  radial(b,0,0,143,from,to,40,5,'#95a5b5',13);
  if(!s.charging)arc(0,0,161,from,zero,'#24544c',6);
  if(n!==0)arc(0,0,161,Math.min(end,zero),Math.max(end,zero),hue,8);
  const index=s.charging?from+span*s.chargeTarget/100:zero;
  line(Math.cos(index)*151,Math.sin(index)*151,Math.cos(index)*171,Math.sin(index)*171,ink,4);
  const x=Math.cos(end),y=Math.sin(end);
  glow(x*160,y*160,40,40,hue,.42);line(x*155,y*155,x*168,y*168,hue,8);
  c.restore();
}
function gt(b,s,tone){
  const {c,text,line,arc,dot,glow,gradient}=b;
  const parkedNow=parked(s);
  // Sweep across two counters at the same radius. The needles stop precisely
  // at the selected scale positions, including the negative power quadrant.
  const counter=(x,labels,t,zero,colour,caption,reading)=>{
    const f=.83*pi,a=1.34*pi,z=f+zero*a,v=f+t*a;
    c.save();c.translate(x,192);
    glow(0,6,183,183,colour,.15);
    arc(0,0,154,0,2*pi,gradient(0,-155,0,155,['#afb6c1','#414b55','#151c21','#75838a']),3.6);
    arc(0,0,145,f,f+a,'#3d4550',7);
    radial(b,0,0,137,f,f+a,30,5,'#d4dce5',17);
    if(z!==v)arc(0,0,145,Math.min(z,v),Math.max(z,v),colour,7);
    labels.forEach((label,i)=>{
      if(label===null)return;
      const an=f+i*a/6;
      text(label,101*Math.cos(an),101*Math.sin(an),24,57,quiet);
    });
    c.save();c.rotate(v);
    b.shape('M-25 -6L126 -2L144 0L126 2L-25 6Z',colour);
    line(56,0,127,0,'#fff2df',2);
    c.restore();
    dot(0,0,15,'#8b96a0');dot(0,0,11,'#181c20');
    text(reading,0,75,39,116,ink);
    text(caption,0,reading!==''?111:89,reading!==''?22:29,153,quiet);
    c.restore();
  };
  counter(303,['0','40','80','120','160','200','240'],clamp(s.speed/240),0,tone,'km/h','');
  counter(1262,['−100','−50','0','50','100','150','200'],clamp((s.power+recoveryLimit)/(recoveryLimit+tractionLimit)),1/3,s.power<0?green:tone,'kW',s.power>0?'+'+s.power:s.power);
  text(parkedNow?'P':Math.round(s.speed),787,172,150,315,ink);
  text(parkedNow?Math.round(s.soc)+'%   ·   '+s.range+' km':'D   ·   km/h',787,290,45,394,quiet);
  text('GT',787,57,37,90,tone,'center','Technor');
}
export function driver(b,s,{bearing,pedestrian,distance}){
  const stopped=parked(s),open=Object.values(s.doors).some(Boolean);
  const {text,glow}=b;
  const tone=skin(s).glow;
  if(s.mode==='gt'&&!s.charging&&!open&&!s.pedestrian){gt(b,s,tone);return;}
  const pure=s.mode==='pure'&&!s.charging;
  if(!pure)arcDial(b,s,tone);
  if(pure){
    text(s.range+' km',289,195,71,352,quiet);
  }else reserve(b,s,tone);
  const value=stopped?'P':String(Math.round(s.speed));
  text(value,793,stopped?187:178,stopped?153:145,325,ink,'center','Manrope',500);
  if(!stopped)text('km/h',793,280,46,193,quiet,'center','Manrope',500);
  if(s.mode==='energy'&&!s.charging&&!s.pedestrian&&!open){
    const power=s.power;
    text((power>0?'+':'')+power,1261,158,93,248,power<0?green:ink);
    text(power<0?'Regen  ·  kW':stopped?'Parked  ·  kW':'D  ·  kW',1260,248,46,315,quiet);
  }else if(!pure||s.pedestrian||open)status(b,s,tone,bearing,pedestrian,distance);
  else if(!stopped&&s.pinned){
    bearing(b,1148,192,.49,s,tone);text(distance(s.nextTurnMeters),1353,194,66,219,ink);
  }else text(s.clock,1283,194,74,255,quiet);
  if(!stopped&&s.turnDirection!=='straight'&&s.nextTurnMeters<50&&!s.pedestrian){
    const left=s.turnDirection==='left';
    if(s.reducedMotion||s.time%1<.52){
      b.place(left?545:1040,93,left?.76:-.76,()=>{
        glow(0,0,62,61,green,.3);
        b.shape('M-38 0L-6 -30V-12H33V12H-6V30Z',green);
      });
    }
  }
}
