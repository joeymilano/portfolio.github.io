import test from 'node:test';
import assert from 'node:assert/strict';
import {journey, tick, retry, STEP, glint, runStride, walkStride, dashDuration, strideAt, pace, sailSpeed, bladeTime, brushCut} from '../explore/sword/duel.mjs';
import {readFileSync} from 'node:fs';
import {sheets,sprites} from '../explore/sword/atlas.mjs';
import {plate,poses,masterPose} from '../explore/sword/motion.mjs';
import {registration,rig} from '../explore/sword/figures.mjs';
import {lens,backdrop} from '../explore/sword/depth.mjs';
import {initialStyle} from '../explore/sword/game.mjs';
import {swordKnot,inkScreen} from '../explore/sword/ink.mjs';
import {camera} from '../explore/sword/camera.mjs';
import {framing} from '../explore/sword/paint.mjs';

function run(s,input,until,limit=1200){
 for(let i=0;i<limit;i++){
  if(until(s))return;
  tick(s,input(s,i));
 }
 assert.ok(until(s),'Failed to reach expected state');
}
const lateGuard=({e})=>e.phase==='wind'&&e.time<.17||e.phase==='slash'&&!e.hit;
test('A held guard blocks safely. Only the last instant grants a riposte.',()=>{
 const early=journey(),late=journey();
 for(const s of [early,late]){
  run(s,state=>({guard:s===early||lateGuard(state)}),s=>s.events.some(a=>['clash','parry'].includes(a.kind)));
  assert.equal(s.p.hp,100);
 }
 assert.equal(early.blocks,0);
 assert.equal(early.p.riposte,0);
 assert.equal(late.blocks,1);
 assert.equal(late.learned,1);
 run(late,()=>({attack:true}),s=>s.hits===1);
 assert.equal(late.e.hp,2);
 assert.ok(late.events.find(a=>a.art==='reply'));
});
test('Two leaps, then a landing to rearm. Dash has a cooldown.',()=>{
 const s=journey(1);
 tick(s,{jump:true});
 for(let i=0;i<28;i++)tick(s,{});
 tick(s,{jump:true});tick(s,{jump:true});
 assert.equal(s.p.air,0);
 assert.equal(s.events.filter(a=>a.kind==='leap').length,1);
 run(s,()=>({}),s=>!s.p.z);
 assert.equal(s.p.air,1);
 tick(s,{dash:true,right:true});tick(s,{dash:true,right:true});
 assert.equal(s.events.filter(a=>a.kind==='dash').length,1);
});
test('The camera can recompose for portrait during a fight without touching combat state.',()=>{
 const s=journey();
 run(s,()=>({}),s=>s.e.phase==='wind');
 const before=JSON.stringify(s);
 for(const ratio of [16/9,9/16,390/844,844/390,1]){
  const view=framing(s,ratio);
  assert.equal(view.tall,ratio<.93);
  for(const actor of [s.p,s.e])assert.ok(Math.abs(actor.x-view.x)<view.width*.43);
 }
 assert.equal(JSON.stringify(s),before);
});
test('The path is untimed. Defeat and retry preserve the current encounter.',()=>{
 const s=journey();
 run(s,s=>({attack:s.e.hp>0}),s=>s.index===1);
 const x=s.p.x;
 for(let i=0;i<181/STEP;i++)tick(s);
 assert.equal(s.phase,'play');assert.equal(s.p.x,x);
 run(s,s=>({right:s.e.phase==='wait'}),s=>s.phase==='lost',120*60);
 retry(s);
 assert.equal(s.index,1);assert.equal(s.p.hp,100);assert.equal(s.phase,'play');assert.equal(s.deaths,1);
});
test('A continuous journey reaches the summit using only movement, jumps, parries and attacks.',()=>{
 const s=journey(),seen=[];
 run(s,s=>{
  const {e,p,scene}=s,dx=e.x-p.x,d=Math.abs(dx);
  for(const a of s.events)if(a.kind==='learn')seen.push(scene);
  s.events.length=0;
  if(e.phase==='wait'||!e.hp)return {right:true};
  const travel={right:dx>245,left:dx< -245};
  if(scene===1)return {...travel,jump:!p.z&&!p.swing,attack:p.z>90&&d<320};
  const loaded=scene===2&&p.charge===100;
  return {...travel,guard:!loaded&&lateGuard(s),attack:loaded||p.riposte>0||e.phase==='recover'};
 },s=>s.phase==='won',120*135);
 assert.equal(s.scene,2);
 assert.deepEqual(seen,[0,1,2]);
 assert.equal(s.learned,3);assert.equal(s.saves,3);assert.ok(s.blocks>=3);
});

test('Parallax preserves the sword plane and moves the foreground faster than the horizon',()=>{
 for(const [w,h] of [[960,540],[390,844]]){
  const origin=lens(w,h,h*.7,500);
  const next=lens(w,h,h*.7,520,4);
  assert.equal(origin(500,0,0).x,w/2);
  assert.equal(next(520,0,0).y,h*.7);
  const shift=z=>origin(501,0,z).x-next(501,0,z).x;
  assert.ok(shift(-300)>shift(0)&&shift(0)>shift(800));
 }
});
test('The music and sword recordings have local files and source credits',()=>{
 const credits=readFileSync(new URL('../explore/sword/audio/CREDITS.md',import.meta.url),'utf8');
 for(const name of ['river','wind','ridge','clash','metal','air','slash','draw']){
  const file=readFileSync(new URL('../explore/sword/audio/'+name+'.mp3',import.meta.url));
  assert.equal(file.toString('ascii',0,3),'ID3');
  assert.ok(file.length>5000);
  assert.ok(credits.includes(name));
 }
 assert.ok(credits.includes('creativecommons.org/licenses/by/4.0/'));
});

test('Both coats share all twelve pose scales and grip landmarks',()=>{
 for(let i=0;i<12;i++){
  const left=registration(i,true),right=registration(i,false);
  assert.equal(left.height,right.height);
  assert.equal(left.scale,right.scale);
  assert.equal(left.left,right.left);
  assert.ok(Math.hypot(...left.grip.map((v,j)=>v-right.grip[j]))<2);
  assert.ok(left.width*left.scale<210);
  assert.ok(left.x+left.width<=1448&&left.y+left.h<=1086);
 }
 for(const file of ['ebony','ivory','square']){
  const plate=readFileSync(new URL('../explore/sword/art/'+file+'.webp',import.meta.url));
  assert.equal(plate.toString('ascii',8,12),'WEBP');
 }
});

test('Both screens keep room for a finishing lunge and the opponent',()=>{
 const s=journey(2);
 s.e.x=s.p.x+234;
 s.e.hp=0;s.down=.8;s.finish=.5;
 for(const aspect of [16/9,9/16,390/844]){
  const view=framing(s,aspect);
  assert.equal(view.x,(s.p.x+s.e.x)*.5);
  assert.ok(view.width>=234+190);
 }
});

test('Every painted sprite fits its transparent WebP sheet',()=>{
 const sizes=new Map();
 for(const sheet of sheets){
  const file=readFileSync(new URL('../explore/sword/art/'+sheet+'.webp',import.meta.url));
  assert.equal(file.toString('ascii',8,16),'WEBPVP8X');
  assert.ok(file[20]&0x10,sheet+' requires an alpha channel');
  sizes.set(sheet,[file.readUIntLE(24,3)+1,file.readUIntLE(27,3)+1]);
 }
 for(const [key,{sheet,rect:[x,y,width,height]}] of Object.entries(sprites)){
  const [w,h]=sizes.get(sheet);
  assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=w&&y+height<=h,key);
 }
});

test('Running and guard footwork advance with distance and stop at walls and in flight',()=>{
 for(const guard of [true,false]){
  const s=journey(),start=s.p.x;
  for(let i=0;i<28;i++)tick(s,{right:true,guard});
  const travelled=s.p.x-start;
  assert.ok(Math.abs(s.p.step*(guard?walkStride:runStride)-travelled)<.001);
  const prior=s.p.step;
  tick(s,{jump:true,right:true});
  for(let i=0;i<45;i++)tick(s,{right:true});
  assert.ok(s.p.z>0);assert.equal(s.p.step,prior);
 }
 const west=journey();
 west.p.x=20;
 for(let i=0;i<70;i++)tick(west,{left:true});
 assert.equal(west.p.run,0);
 assert.equal(west.p.step,0);
 assert.equal(west.events.filter(a=>a.kind==='step'&&a.dir===1).length,0);
});

test('Guarding on the visible glint puts both edges through the same spark, including hit-stop',()=>{
 for(const scene of [0,1,2])for(const delay of [0,8,18,23]){
  const s=journey(scene);
  run(s,()=>({}),s=>glint(s.e)>0);
  for(let i=0;i<delay;i++)tick(s);
  run(s,()=>({guard:true}),s=>s.blocks||s.wounds||s.events.some(a=>a.kind==='clash'));
  const mark=s.events.find(a=>a.kind==='parry');
  assert.ok(mark,'missed after '+delay+' steps in scene '+scene);
  const frozen=s.clock;
  for(let i=0;i<9;i++){
   for(const a of [s.p,s.e]){
    const {h,dir,angle,reach}=rig(a,a===s.p,s.clock,scene);
    const dx=(mark.x-a.x)*dir-h[0],dy=a.z-mark.z-h[1];
    assert.ok(Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))<1e-6);
    assert.ok(Math.hypot(dx,dy)<reach);
   }
   tick(s,{guard:true});
   assert.equal(s.clock,frozen);
  }
  run(s,()=>({}),s=>!s.p.bind&&!s.e.bind);
  assert.equal(s.blocks,1);
 }
});

test('Crossing the active blade grants one return strike. Retreating grants none.',()=>{
 for(const scene of [0,1,2])for(const retreat of [true,false]){
  const s=journey(scene);
  run(s,()=>({}),s=>glint(s.e)>0);
  tick(s,{dash:true,left:retreat});
  for(let i=0;i<36;i++)tick(s);
  assert.equal(s.p.hp,100);
  const passes=s.events.filter(a=>a.kind==='evade');
  assert.equal(passes.length,retreat?0:1);
  if(!retreat){
   run(s,()=>({attack:true}),s=>s.hits>0);
   assert.equal(s.events.find(a=>a.kind==='impact').art,'reply');
  }else assert.equal(s.p.riposte,0);
 }
});

test('A close riposte opens room for the blade before the hands reach the enemy',()=>{
 for(const scene of [0,1,2])for(const delay of [0,4,10,16,22]){
  const s=journey(scene);
  run(s,()=>({}),s=>glint(s.e)>0);
  for(let i=0;i<delay;i++)tick(s);
  tick(s,{dash:true});
  for(let i=0;i<36;i++)tick(s);
  assert.equal(s.dodges,1);
  run(s,()=>({attack:true}),s=>s.hits>0);
  const {h,dir,reach}=rig(s.p,true,s.clock,scene);
  const gap=(s.e.x-s.p.x)*dir-h[0];
  assert.ok(gap>8&&gap<reach,`scene ${scene}, delay ${delay}, gap ${gap}`);
 }
});

test('The pose library fits its alpha plates and the grip remains inside the art',()=>{
 const seen=new Set();
 for(let i=0;i<204;i++)for(const [hero,master] of [[true,false],[false,false],[false,true]]){
  if(i>=192?hero:i>=60&&(master||hero!==(i<96||i>=108)))continue;
  const n=master?masterPose(i):i,key=plate(n,hero,master);
  assert.ok(poses.includes(key));
  if(!seen.has(key)){
   const data=readFileSync(new URL('../explore/sword/art/'+key+'.webp',import.meta.url));
   assert.equal(data.toString('ascii',8,16),'WEBPVP8X');
   assert.equal(data[20]&16,16);
   assert.deepEqual([data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1],[1448,1086]);
   seen.add(key);
  }
  const f=registration(n,hero,master);
  assert.ok(f.x>=0&&f.y>=0&&f.x+f.width<=1448&&f.y+f.h<=1086);
  assert.ok(f.grip[0]>f.left&&f.grip[0]<f.left+f.width*f.scale);
  assert.ok(f.grip[1]<0&&f.grip[1]>-f.height);
  if(i>=12&&i<60&&!hero&&!master){
   const a=registration(i,true);
   assert.ok(Math.hypot(a.grip[0]-f.grip[0],a.grip[1]+a.pad-f.grip[1]-f.pad)<6.1);
  }
 }
 assert.equal(seen.size,poses.length);
});

test('Each cut has its own poses and mirrored sword, and a defeated master takes a knee',()=>{
 const choice=[];
 for(const [type,side] of [['cut',0],['cut',1],['cut',2],['reply',0],['sky',1],['end',2]]){
  const {p}=journey(2),motion=new Set();
  for(let i=0;i<=49;i++){
   p.swing={type,side,t:i/50,duration:1};
   const a=rig(p,true,i/50,0),b=rig({...p,dir:-1},true,i/50,0);
   assert.equal(a.n,b.n);
   assert.ok(Math.abs(a.tip[0]+b.tip[0]-2*p.x)<.0001);
   assert.ok(Number.isFinite(a.tip[1])&&a.tip[1]===b.tip[1]);
   motion.add(a.n);
  }
  assert.ok(motion.size>=7);
  choice.push([...motion].join());
 }
 assert.equal(new Set(choice).size,6);
 const enemy={...journey(2).e,chief:true,hp:0};
 const fall=[0,.22,.34,.58].map(fall=>rig({...enemy,fall},false,fall,2));
 assert.deepEqual(fall.map(f=>f.n),[44,45,46,47]);
 assert.ok(Math.abs(fall.at(-1).tip[1])<7);
});

test('Music attribution stays with the files and out of the combat menus',()=>{
 const src=readFileSync(new URL('../explore/sword/game.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(src,/sw-credit|CC BY|PeriTune|留影|sw-keys|MediaRecorder/);
 for(const path of ['../explore/index.html','../explore/sword/index.html']){
  assert.match(readFileSync(new URL(path,import.meta.url),'utf8'),/audio\/CREDITS\.md/);
 }
 for(const name of ['river','wind','ridge']){
  const song=readFileSync(new URL('../explore/sword/audio/'+name+'.mp3',import.meta.url));
  assert.ok(song.includes('PeriTune')&&song.includes('creativecommons.org/licenses/by/4.0/'));
 }
});

test('A retreat glides to a stop, keeps the blade facing the threat and cannot earn a counter',()=>{
 for(const side of [-1,1]){
  const s=journey();
  s.p.x=520;s.e.x=s.p.x+side*200;
  const {p}=s,from=p.x,steps=Math.round(dashDuration/STEP),poses=new Set(),distance=[];
  for(let i=1;i<=steps;i++){
   tick(s,{dash:i===1,left:side===1,right:side===-1});
   const f=rig(p,true,s.clock,s.scene);
   poses.add(f.n);assert.equal(f.dir,side);
   const d=(from-p.x)*side;
   assert.ok(Math.abs(d-219*strideAt(i/steps))<1e-6);
   distance.push(d);
  }
  assert.deepEqual([...poses].slice(0,8),[84,85,86,87,88,89,90,91]);
  const speed=distance.map((x,i)=>x-(distance[i-1]||0));
  assert.ok(Math.min(...speed)>0);
  assert.ok(speed[0]<speed[11]*.13&&speed.at(-1)<speed[11]*.09);
  assert.equal(s.dodges,0);assert.equal(p.riposte,0);
 }
});

test('Every glint accepts an early or delayed reverse cut on either side of all three weapons',()=>{
 for(const scene of [0,1,2])for(const facing of [-1,1]){
  const cue=journey(scene);
  run(cue,()=>({}),s=>glint(s.e)>0);
  if(facing<0){cue.p.x=2*cue.e.x-cue.p.x;cue.p.dir=-1;cue.e.dir=1}
  for(let delay=0;delay<=25;delay++){
   for(let tap=0;tap<=36;tap++){
    const s=structuredClone(cue);
    for(let i=0;i<100&&!s.hits;i++)tick(s,{dash:i===0,attack:i===tap});
    const hit=s.events.find(e=>e.kind==='impact');
    const trace=[scene,facing,delay,tap].join('/');
    assert.equal(hit?.art,'reply',trace);
    assert.equal(s.dodges,1,trace);assert.equal(s.wounds,0,trace);
    const {h,dir,angle,reach}=rig(s.p,true,s.clock,scene);
    const dx=(hit.x-s.p.x)*dir-h[0],dy=s.p.z-hit.z-h[1];
    assert.ok(dx>7&&Math.hypot(dx,dy)<=reach,trace);
    assert.ok(Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))<1e-6,trace);
   }
   tick(cue);
  }
 }
});

test('A deflection checks the wrist. Only contact allows an early link.',()=>{
 const s=journey();
 run(s,()=>({}),s=>s.e.phase==='wind');
 tick(s,{attack:true});
 run(s,()=>({}),s=>s.p.bind);
 const blocked=s.p.swing;
 assert.ok(blocked.deflected);assert.equal(s.hits,0);
 const f=rig(s.p,true,s.clock,0);
 run(s,()=>({}),s=>!s.p.bind);
 const free=rig(s.p,true,s.clock,0);
 assert.ok(Math.abs(f.angle-free.angle)<.2);
 run(s,()=>({attack:true}),s=>s.p.swing!==blocked);
 assert.equal(s.p.swing.entry,'link');assert.equal(s.p.swing.side,1);
 assert.ok(blocked.t<blocked.duration*.68);
 const empty=journey();
 empty.e.x=1200;tick(empty,{attack:true});
 const miss=empty.p.swing;
 run(empty,()=>({attack:true}),s=>s.p.swing!==miss);
 assert.ok(!miss.landed&&miss.t>=miss.duration);
 assert.equal(empty.hits,0);
});

test('The bind freezes body time while the lens follows the original direction of the strike',()=>{
 const s=journey();
 run(s,late=>({guard:lateGuard(late)}),s=>s.blocks);
 const mark=s.events.find(e=>e.kind==='parry');
 const normal=camera(),still=camera(true);
 function frame(lens){
  return lens.frame(s,16/9,rig(s.p,true,s.clock,s.scene),rig(s.e,false,s.clock,s.scene),STEP);
 }
 const frozen=s.clock;
 normal.event(mark,s);still.event(mark,s);
 s.p.dir=-mark.dir;
 for(let i=0;i<9;i++){
  tick(s);const shot=frame(normal),quiet=frame(still);
  assert.equal(s.clock,frozen);assert.equal(pace(s),0);
  assert.ok(shot.bank*mark.dir>0&&shot.light>0&&shot.zoom<1);
  assert.equal(quiet.bank,0);assert.equal(quiet.shift,0);
  assert.equal(quiet.light,0);assert.equal(quiet.zoom,1);
 }
 let last=0;
 while(s.stop||s.slow){
  tick(s);
  assert.ok(pace(s)>=last&&pace(s)<=1);
  last=pace(s);
 }
 assert.equal(last,1);
});

function road(scene=0){
 const s=journey(scene);
 s.index=1;s.p.x=710;s.e.x=2210;
 return s;
}
test('A run builds speed, brakes into a turn, then stops on the lead foot',()=>{
 const s=road(),p=s.p;
 tick(s,{right:true});
 assert.ok(p.speed>0&&p.speed<sailSpeed*.24);
 for(let i=0;i<24;i++)tick(s,{right:true});
 assert.equal(p.speed,sailSpeed);
 const turn=new Set();
 for(let i=0;i<19;i++){
  tick(s,{left:true});
  turn.add(rig(p,true,s.clock,0).n);
 }
 for(const n of [184,185,186,187])assert.ok(turn.has(n));
 assert.equal(p.speed,-sailSpeed);
 const release=p.x;
 for(let i=0;i<23;i++)tick(s);
 assert.ok(p.x<release-5&&p.x>release-22);
 assert.equal(p.speed,0);
 assert.equal(p.run,0);
 assert.equal(p.coast,0);
 assert.ok(rig(p,true,s.clock,0).n>=176);
});

test('Takeoff, silent apex, leading heel and compression carry forward into the run',()=>{
 const s=road(),p=s.p;
 for(let i=0;i<42;i++)tick(s,{right:true});
 const from=p.x,step=p.step,frames=new Set();
 tick(s,{right:true,jump:true});
 let previous=p.vz,crest=0,clearance=0;
 run(s,()=>{
  const f=rig(p,true,s.clock,0);
  frames.add(f.n);
  assert.ok(f.tip[1]>0);
  assert.ok(p.vz<=previous);previous=p.vz;
  assert.equal(p.step,step);
  if(Math.abs(p.vz)<90)crest++;
  clearance=Math.max(clearance,p.z);
  return {right:true};
 },()=>!p.z);
 assert.ok(crest>=20&&crest<=40);
 assert.ok(clearance>192&&clearance<210);
 assert.ok(p.x-from>405&&p.x-from<442);
 assert.ok(frames.size>=14);
 assert.equal(s.events.filter(a=>a.kind==='land').length,1);
 const landing=new Set();
 for(let i=0;i<30;i++){
  landing.add(rig(p,true,s.clock,0).n);
  tick(s,{right:true});
 }
 for(const n of [124,125,126,127,128])assert.ok(landing.has(n));
 assert.ok(!p.alight&&p.run===1&&p.speed===sailSpeed);
 assert.ok(!landing.has(176)&&!landing.has(177)&&!landing.has(178)&&!landing.has(179));
});

test('A running strike or a buffered landing strike flows into the next running step',()=>{
 for(const land of [true,false]){
  const s=road(),p=s.p;
  for(let i=0;i<30;i++)tick(s,{right:true});
  if(land){
   tick(s,{right:true,jump:true});
   run(s,()=>({right:true}),()=>p.vz<0&&p.z<39);
  }
  tick(s,{right:true,attack:true});
  run(s,()=>({right:true}),()=>!!p.swing);
  assert.equal(p.swing.entry,land?'land':'run');
  assert.equal(p.z,0);
  const poses=new Set();
  run(s,()=>{
   poses.add(rig(p,true,s.clock,s.scene).n);
   return {right:true};
  },()=>!p.swing);
  assert.ok(poses.has(161)&&poses.has(166)&&poses.has(167));
  assert.equal(s.events.filter(a=>a.kind==='swish').length,1);
  assert.equal(p.run,1);assert.equal(rig(p,true,s.clock,0).n,108);
  assert.ok(p.speed>200);
 }
});

test('The spear passes under the boots only once. A close clearance gives no free counter.',()=>{
 const s=journey(1),p=s.p;
 tick(s,{jump:true});
 for(let i=1;i<200&&p.z;i++)tick(s,{jump:i===29});
 assert.equal(s.events.filter(a=>a.kind==='skim').length,1);
 assert.equal(s.dodges+s.wounds+s.blocks+p.riposte,0);
 assert.equal(p.hp,100);
 assert.equal(p.z,0);
 const distant=road(1);
 distant.e.phase='slash';distant.e.time=.17;distant.e.duration=.27;
 distant.p.z=83;
 tick(distant);assert.equal(distant.p.vault,0);
});

test('A single tap survives a running leap, a crossing, a double leap or the last millimetres before landing',()=>{
 // A stationary training partner isolates the approach and wrist geometry
 // from enemy reactions. Exercise every 60 Hz input time against a 120 Hz world.
 const entries=new Set();
 for(const scene of [0,1,2])for(const side of [-1,1])for(const again of [false,true]){
  for(const running of [false,true])for(let delay=0;delay<200;delay+=2){
   const s=road(scene),{p,e}=s;
   e.x=1340;e.phase='recover';e.time=e.duration=5;
   p.dir=side;e.dir=-side;p.x=e.x-side*(running?295:192);
   const key=[scene,side,again,running,delay].join('/');
   let struck=false;
   for(let i=0;i<delay+80&&!struck;i++){
    const travel=running&&i<delay;
    tick(s,{right:travel&&side===1,left:travel&&side===-1,
     jump:i===0||again&&i===39&&delay>39,attack:i===delay});
    if(p.swing){
     const f=rig(p,true,s.clock,scene);
     assert.ok(f.tip[1]>=0,key);
     assert.ok(bladeTime(p.swing)>=0&&bladeTime(p.swing)<=1,key);
    }
    for(const a of s.events)if(a.kind==='impact'){
     const f=rig(p,true,s.clock,scene);
     const dx=(a.x-p.x)*f.dir-f.h[0],dy=p.z-a.z-f.h[1];
     assert.ok(dx>3&&Math.hypot(dx,dy)<f.reach+1,key);
     assert.ok(Math.abs(dx*Math.sin(f.angle)-dy*Math.cos(f.angle))<1e-5,key);
     entries.add(a.entry);struck=true;
    }
    s.events.length=0;
   }
   assert.ok(struck,key);
  }
 }
 assert.deepEqual([...entries].sort(),['air','land','rest','run']);
});

test('The portrait lens protects the sword tip during a reverse dive and a last-frame landing turn',()=>{
 for(const delay of [71,93,110,130,140,150])for(const side of [-1,1]){
  const s=road(),{p,e}=s,lens=camera();
  e.x=1340;e.phase='recover';e.time=e.duration=5;
  p.x=e.x-side*295;p.dir=side;e.dir=-side;
  let last;
  for(let i=0;i<delay+70;i++){
   tick(s,{right:side>0&&i<delay,left:side<0&&i<delay,jump:i===0,attack:i===delay});
   for(const event of s.events)lens.event(event,s);
   s.events.length=0;
   if(i%2)continue;
   const f=rig(p,true,s.clock,0),g=rig(e,false,s.clock,0);
   const shot=lens.frame(s,9/16,f,g,1/60);
   assert.ok(Math.abs(f.tip[0]-shot.cam)<shot.w/2-10);
   assert.ok(shot.base>Math.max(f.tip[1],p.z+f.f.height+f.lift));
   if(last)assert.ok(Math.abs(last.cam-shot.cam)<41);
   last=shot;
  }
 }
});

test('A jump can cancel a connected return stroke. The post-duel flourish never locks movement.',()=>{
 const s=road(),{p,e}=s;
 e.x=p.x+170;
 tick(s,{attack:true});
 run(s,()=>({}),()=>p.swing?.landed&&!s.stop&&bladeTime(p.swing)>.52);
 tick(s,{jump:true});
 run(s,()=>({}),()=>!!p.z,12);
 assert.equal(p.swing,null);
 const victory=road();
 victory.e.x=victory.p.x+170;victory.e.hp=1;
 tick(victory,{attack:true});
 run(victory,()=>({}),()=>victory.p.after>0);
 const still=structuredClone(victory);
 for(const input of [{right:true},{jump:true},{dash:true},{guard:true}]){
  const copy=structuredClone(still);
  tick(copy,input);
  assert.equal(copy.p.after,0);
  assert.ok(copy.p.speed||copy.p.z||copy.p.dash||copy.p.guard);
 }
 run(victory,()=>({}),()=>!victory.p.after);
 assert.equal(victory.events.filter(a=>a.kind==='salute').length,1);
});

test('An unopposed low point reserves portrait space before the arm straightens',()=>{
 const s=road(),lens=camera();
 let last,cut=false;
 for(let i=0;i<242;i++){
  const {p,e}=s;
  tick(s,{right:true,jump:i===0,attack:p.z>0&&p.z<34&&p.vz<0});
  if(p.swing?.entry==='land')cut=true;
  if(i%2)continue;
  const pose=rig(p,true,s.clock,0);
  const shot=lens.frame(s,9/16,pose,rig(e,false,s.clock,0),1/60);
  assert.ok(Math.abs(pose.tip[0]-shot.cam)+17<shot.w/2);
  if(last)assert.ok(Math.abs(last.cam-shot.cam)<36);
  last=shot;
 }
 assert.equal(cut,true);
});

test('The summit master can meet a rooted finisher without the lens following every raised wrist',()=>{
 const s=journey(2),lens=camera();
 s.index=2;retry(s);
 let last,hit=false;
 for(let i=0;i<342;i++){
  const {p,e}=s;
  const ready=p.charge===100;
  tick(s,{guard:!ready&&lateGuard(s),attack:ready});
  assert.equal(p.z,0);
  for(const event of s.events){
   lens.event(event,s);
   if(event.kind==='impact'&&event.art==='end')hit=true;
  }
  s.events.length=0;
  if(i%2)continue;
  const pose=rig(p,true,s.clock,2);
  const shot=lens.frame(s,16/9,pose,rig(e,false,s.clock,2),1/60);
  const horizon=shot.base/shot.h;
  if(last)assert.ok(Math.abs(last-horizon)<.02);
  assert.ok(shot.base-pose.tip[1]>10);
  last=horizon;
 }
 assert.ok(hit);
});

test('Turning on the landing foot carries the point across the body, including a turn just before touchdown',()=>{
 for(const side of [-1,1])for(const delay of [-8,-1,0,1,5,9,16]){
  const s=road(),{p}=s;
  p.x=1420;
  p.dir=side;
  const forward={right:side===1,left:side===-1},back={right:side===-1,left:side===1};
  for(let i=0;i<30;i++)tick(s,forward);
  const warm=structuredClone(s);
  tick(warm,{...forward,jump:true});
  let land=0;
  while(warm.p.z&&land<200){tick(warm,forward);land++}
  const turn=land+delay,frames=new Set();
  let previous;
  for(let i=0;i<=turn+22;i++){
   tick(s,{...(i<turn?forward:back),jump:i===0});
   const pose=rig(p,true,s.clock,0);
   if(i>=turn&&p.wheel){
    frames.add(pose.n);
    assert.ok(Math.hypot(pose.tip[0]-previous[0],pose.tip[1]-previous[1])<115);
   }
   previous=pose.tip;
  }
  for(const n of [129,186,185,187])assert.ok(frames.has(n));
  assert.equal(s.events.filter(a=>a.kind==='land').length,1);
  assert.equal(p.dir,-side);
  assert.equal(p.speed,-side*sailSpeed);
 }
});

test('A landing pivot can feed a cut or a new jump without resetting to the starting side',()=>{
 for(const action of ['attack','jump']){
  const s=road(),{p}=s;
  tick(s,{right:true,jump:true});
  run(s,()=>({right:true}),()=>p.alight>0);
  for(let i=0;i<5;i++)tick(s,{left:true});
  const wrist=rig(p,true,s.clock,0);
  tick(s,{left:true,[action]:true});
  const follow=rig(p,true,s.clock,0);
  assert.ok(Math.hypot(follow.tip[0]-wrist.tip[0],follow.tip[1]-wrist.tip[1])<120);
  if(action==='attack'){
   assert.equal(p.swing.entry,'land');
   assert.ok(p.swing.turnStart>0&&p.swing.turnBack);
   assert.equal(s.events.filter(a=>a.kind==='swish').length,1);
  }else{
   assert.ok(p.z>0&&p.wheel>0);
   assert.equal(s.events.filter(a=>a.kind==='jump').length,2);
  }
 }
});

test('Guards read a high crossing and reclaim their wind-up without changing reach or release time',()=>{
 for(const scene of [0,1,2])for(const move of [0,1,2])for(const side of [-1,1]){
  const s=journey(scene);s.index=2;retry(s);
  const {p,e}=s,base=scene===2?204:192;
  p.x=e.x-side*172;p.dir=side;
  e.dir=-side;e.move=move;e.phase='wind';e.duration=e.time=1.28;
  const reach=e.reach,drawings=new Set();
  let turned=false,projected=false,previous;
  for(let i=0;i<175;i++){
   tick(s,{jump:i===0,left:side===-1,right:side===1});
   const pose=rig(e,false,s.clock,scene);
   assert.equal(e.reach,reach);
   if(e.phase==='slash'){
    assert.ok(s.clock>=1.28&&s.clock<1.28+STEP);
    assert.equal(pose.reach,scene===1?202:124);
    break;
   }
   if(pose.n>=base){
    drawings.add(pose.n-base);
    assert.equal(plate(pose.n,false,pose.master),scene===2?'peak-watch':'watch');
    if(p.z>172)assert.ok(pose.tip[1]<p.z);
   }
   if(previous)assert.ok(Math.hypot(pose.tip[0]-previous[0],pose.tip[1]-previous[1])<155);
   previous=pose.tip;
   if(e.dir===side)turned=true;
   if(pose.projection<.3)projected=true;
  }
  for(const n of [0,1,6,8,9,10,11])assert.ok(drawings.has(n));
  assert.ok(turned&&projected);
  assert.equal(e.phase,'slash');
  assert.equal(s.events.filter(a=>a.kind==='enemy').length,1);
 }
});

test('A late vault cannot retarget an attack that has already committed',()=>{
 for(const scene of [0,1,2]){
  const s=journey(scene),{p,e}=s;
  p.x=e.x-61;p.speed=sailSpeed;
  e.phase='wind';e.duration=.85;e.time=.288;
  run(s,(_,i)=>{
   assert.equal(e.dir,-1);
   assert.equal(e.swivel,0);
   return {right:true,jump:i===0};
  },()=>e.phase==='recover',180);
  assert.ok(p.x>e.x);
  assert.equal(p.hp,100);
  assert.equal(e.dir,-1);
 }
});

test('Freehand cuts use screen slope on both sides, including nearly vertical gestures',()=>{
 for(const dir of [1,-1]){
  assert.equal(brushCut(dir*100,-54).form,'pierce');
  assert.equal(brushCut(dir*100,-63).form,'rise');
  assert.equal(brushCut(dir*100,80).form,'fall');
  assert.equal(brushCut(dir*100,33).dir,dir);
  assert.equal(brushCut(0,dir*230).dir,0);
  assert.equal(brushCut(0,dir*230).slope,dir*1.26);
 }
 for(const input of [[0,0],[0,.1],[Infinity,1],[NaN,0]])assert.equal(brushCut(...input),null);
});

function training(scene,dir,dist,phase='recover'){
 const s=journey(scene);
 s.index=1;
 s.p.x=1480;s.p.dir=dir;
 Object.assign(s.e,{x:s.p.x+dir*dist,dir:-dir,phase,time:1.2,duration:1.2});
 return s;
}
test('A cut connects only while the active drawing can physically reach the target',()=>{
 const counts={rise:0,pierce:0,fall:0};
 for(const dir of [1,-1])for(const turn of [true,false])for(const reply of [true,false])
 for(const dy of [-140,-43,0,41,126])for(let dist=72;dist<=468;dist+=9){
  const s=training(0,dir,dist);
  const {p,e}=s;
  if(turn)p.dir*=-1;
  if(reply)p.riposte=.81;
  const stroke=brushCut(108*dir,dy);
  tick(s,{stroke});
  // The opponent takes the first recoil step after contact in this tick.
  let contact=e.x;
  run(s,()=>{contact=e.x;return {}},()=>!p.swing||s.hits);
  const hit=s.events.find(a=>a.kind==='impact');
  if(!hit){
   assert.ok(dist>290,stroke.form+' short at '+dist);
   assert.equal(p.dash,0);
   continue;
  }
  counts[stroke.form]++;
  const f=rig(p,true,s.clock,0);
  const x=(hit.x-p.x)*dir-f.h[0],y=p.z-hit.z-f.h[1];
  assert.equal(f.dir,dir);
  assert.equal(hit.slope,stroke.slope);
  assert.ok(Math.abs(hit.x-contact)<=25.01);
  assert.ok(x>3&&Math.hypot(x,y)<=f.reach+.01);
  assert.ok(Math.abs(x*Math.sin(f.angle)-y*Math.cos(f.angle))<.01);
  assert.ok(bladeTime(p.swing)>=.28&&bladeTime(p.swing)<=.36);
  if(!dy)assert.ok(Math.abs(f.angle)<.017);
  if(stroke.form==='rise')assert.ok(e.vz>0&&f.angle<0);
  if(stroke.form==='fall')assert.ok(f.angle>0);
 }
 for(const n of Object.values(counts))assert.ok(n>135);
});
test('Guarded thrusts rebound. Cleaving the preparation opens the guard. Neither is a free crossing.',()=>{
 for(const scene of [0,1,2])for(const dir of [-1,1])for(const dy of [0,121]){
  const s=training(scene,dir,207,'wind');
  const {p,e}=s;
  tick(s,{stroke:brushCut(dir*85,dy)});
  run(s,()=>({}),()=>s.hits||p.bind);
  if(!dy){
   assert.ok(s.events.some(a=>a.kind==='clash'));
   assert.equal(e.hp,e.max);
   assert.ok(p.swing.deflected);
  }else{
   assert.ok(s.events.some(a=>a.kind==='impact'&&a.breakGuard));
   assert.equal(e.hp,e.max-24);
   assert.ok(e.stun>0&&e.crack>0);
  }
  run(s,()=>({}),()=>!p.swing);
  assert.equal(p.dash,0);
  assert.ok((e.x-p.x)*dir>0);
 }
});
test('A swipe can begin on the glint or during hit-stop. A level reply alone crosses and turns.',()=>{
 for(const scene of [0,1,2])for(const dir of [1,-1])for(const dy of [-110,0,110])for(const late of [false,true]){
  const s=training(scene,dir,298,'wait'),{p,e}=s;
  const stroke=brushCut(dir*90,dy);
  run(s,()=>({}),()=>glint(e)>0);
  tick(s,{guard:true,stroke:late?null:stroke});
  run(s,()=>({guard:true}),()=>s.blocks===1);
  assert.ok(s.stop>0);
  if(late)tick(s,{stroke});
  run(s,()=>({}),()=>s.hits>0);
  const impact=s.events.find(a=>a.kind==='impact');
  assert.equal(impact.art,'reply');assert.equal(impact.stroke,stroke.form);
  assert.equal(p.ink,null);
  assert.equal(p.riposte,0);
  run(s,()=>({}),()=>!p.swing&&!p.dash);
  assert.equal(s.events.filter(a=>a.kind==='swish').length,1);
  assert.equal(s.events.some(a=>a.kind==='dash'),!dy);
  assert.equal(p.dir,dy?dir:-dir);
  assert.ok((e.x-p.x)*p.dir>0);
  assert.equal(s.wounds,0);
 }
});
test('Freehand input buffered on the heel, in flight, and during a retry keeps the right motion',()=>{
 const s=training(1,1,228);
 const {p}=s;
 tick(s,{jump:true});
 run(s,()=>({}),()=>p.z>106);
 tick(s,{stroke:brushCut(13,99)});
 assert.ok(p.swing.plunge);
 assert.equal(p.swing.stroke,null);
 assert.equal(p.swing.type,'sky');
 run(s,()=>({}),()=>!p.z&&!p.swing);
 p.z=14;p.vz=-389;
 tick(s,{stroke:brushCut(88,0)});
 run(s,()=>({}),()=>p.swing);
 assert.equal(p.swing.entry,'land');
 assert.equal(p.swing.stroke,'pierce');
 s.stop=.06;tick(s,{stroke:brushCut(13,-99)});
 retry(s);
 assert.equal(s.p.ink,null);
 for(let i=0;i<32;i++)tick(s);
 assert.equal(s.p.swing,null);
});
test('The knot stays on the projected pommel through running, reversal, flight and impact',()=>{
 const s=journey(),knot=swordKnot(),{p}=s;
 for(let n=0;n<523;n++){
  tick(s,{right:n<84,left:n>132&&n<216,jump:[34,86].includes(n),dash:n===213,attack:n===122||n===274});
  const f=rig(p,true,s.clock,s.scene),grip=29*(f.projection??1);
  knot.sample(p,f,s.clock);
  const q=knot.points();
  assert.equal(q.length,11);
  assert.ok(Math.abs(q[0].x-p.x-f.dir*(f.h[0]-grip*Math.cos(f.angle)))<.01);
  assert.ok(Math.abs(q[0].y+p.z-f.h[1]+grip*Math.sin(f.angle))<.01);
  for(let j=1;j<q.length;j++){
   assert.ok(Math.hypot(q[j].x-q[j-1].x,q[j].y-q[j-1].y)<=5.901);
   assert.ok(q[j].y<0);
  }
  const tip=q.at(-1).x;
  knot.sample(p,f,s.clock);
  assert.equal(q.at(-1).x,tip);
 }
 knot.reset();assert.equal(knot.points().length,0);
});
test('Cut-ins stay out of flight, respect reduced motion and clear on a new scene',()=>{
 const s=journey(),off=inkScreen({},true),on=inkScreen({});
 s.p.z=135;on.event({kind:'evade'},s);assert.ok(!on.focused());
 s.p.z=0;
 off.event({kind:'parry'},s);assert.ok(!off.focused());
 on.event({kind:'parry'},s);assert.ok(on.focused());
 on.event({kind:'clash'},s);assert.ok(!on.focused());
 on.event({kind:'impact',art:'reply'},s);assert.ok(on.focused());
 on.event({kind:'enter'},s);assert.ok(!on.focused());
});

test('The stone bridge, roof and far bank stay on a single registered landscape',()=>{
 for(const key of ['bridge','temple','pavilion','grave'])assert.ok(!(key in sprites),key);
 assert.equal(sprites.ferry.sheet,'journey');
 for(const [w,h] of [[1280,752],[390,844],[844,390],[768,1024],[1024,768]]){
  const tall=w/h<.93,image=tall?{width:900,height:1600}:{width:1600,height:900};
  for(let scene=0;scene<3;scene++){
   for(const zoom of [.81,.96,1]){
    const view={tall,w,h,base:h*(tall?.688:.825),cam:2680,zoom};
    const plate=backdrop(image,scene,view);
    assert.ok(plate.top<=0&&plate.left<=0&&plate.left+plate.width>=w);
    assert.ok(Math.abs(plate.top+plate.height*plate.horizon-view.base)<1e-8);
    // Turning towards an enemy and waiting in the open must have no
    // independent effect on any part of the painted bank.
    for(const t of [0,3.2,27,180]){
     assert.deepEqual(backdrop(image,scene,{...view,t,bank:t*.47,duel:1,shift:-26}),plate);
    }
    const arch=tall?.691:.71,eave=tall?.43:.35;
    const interval=frame=>(frame.left+frame.width*arch)-(frame.left+frame.width*eave);
    let previous=Infinity;
    for(const cam of [0,210,1320,2160,2444,2624,2796,3390,4350,4540]){
     const moved=backdrop(image,scene,{...view,cam});
     assert.ok(Math.abs(interval(plate)-interval(moved))<1e-8);
     assert.ok(moved.left<=previous&&moved.left>=w-moved.width);
     previous=moved.left;
    }
   }
  }
 }
});
test('Shared style links override a saved edition and unavailable storage still permits ASCII',()=>{
 const env=(search,art)=>({location:{search},localStorage:{getItem:key=>key==='sword-afar-art'?art:null}});
 for(const [n,value] of ['ink','type','night'].entries()){
  assert.equal(initialStyle(env('?lang=zh',value)),n);
  assert.equal(initialStyle(env('?art=unknown',value)),n);
  assert.equal(initialStyle(env('?item=games&art='+value,'night')),n);
 }
 assert.equal(initialStyle(env('','obsolete')),0);
 const blocked={location:{search:'?art=type'},get localStorage(){throw Error('disabled')}};
 assert.equal(initialStyle(blocked),1);
 blocked.location.search='';
 assert.equal(initialStyle(blocked),0);
});
