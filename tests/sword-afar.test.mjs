import test from 'node:test';
import assert from 'node:assert/strict';
import {journey, tick, retry, STEP, glint, runStride, walkStride, dashDuration, strideAt, pace} from '../explore/sword/duel.mjs';
import {readFileSync} from 'node:fs';
import {sheets,sprites} from '../explore/sword/atlas.mjs';
import {plate,poses,masterPose} from '../explore/sword/motion.mjs';
import {registration,rig} from '../explore/sword/figures.mjs';
import {lens} from '../explore/sword/depth.mjs';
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
 for(let i=0;i<108;i++)for(const [hero,master] of [[true,false],[false,false],[false,true]]){
  if(i>=60&&(master||hero!==(i<96)))continue;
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
