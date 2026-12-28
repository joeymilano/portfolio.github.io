import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDemoState} from '../vw-id-aura/js/demo-state.js';
import {initCabin,createControls,parked,colours,zones} from '../vw-id-aura/js/controls.js';
import {historySeconds,packKWh,sampleDrive,consumption,tractionLimit,recoveryLimit} from '../vw-id-aura/js/drivetrain.js';
import {overview,lightByMode} from '../vw-id-aura/js/panorama.js';
import {skin} from '../vw-id-aura/js/skin.js';

const root=new URL('../vw-id-aura/',import.meta.url);
const read=name=>readFileSync(new URL(name,root));
const json=name=>JSON.parse(read(name));
const road=json('assets/map/route-wolfsburg.geojson').features[0];
const turns=json('assets/map/route-maneuvers.json');
function rig(storage=null) {
  const demo=createDemoState(),s=demo.state;
  initCabin(s,storage);
  demo.configureRoute(road,turns);
  const audio={playing:true,index:1,record:{lights:['#4488ff','#ff1111','#ffffee','#cc6633']}};
  const command=createControls({demo,audio,storage,notify(){},changed(){},navigate:v=>demo.setView(v),scenario:v=>demo.setScenario(v)});
  const run=(seconds,fps=60)=>{
    for(let t=0;t<Math.round(seconds*fps);t++)demo.tick(1/fps);
  };
  return {s,demo,command,run,audio};
}
function near(a,b,e=1e-6){assert.ok(Math.abs(a-b)<=e,`${a} differs from ${b}`);}

test('instrument priority follows the physical crossing, even while editing',()=>{
  const {s,demo,run,audio}=rig();
  demo.setScenario('ARRIVING');
  assert.deepEqual(overview(s,audio),['nav','media']);
  run(5);
  assert.equal(s.assistPhase,'braking');
  assert.ok(s.electric.instant<0);
  s.focusSlot=3;s.app='panorama';
  assert.deepEqual(overview(s,audio),['yield',null]);
  run(4);
  assert.equal(s.assistPhase,'yielding');
  assert.equal(s.speed,0);near(s.crossingDistance,5.5,.023);
  const stoppedAt=s.distance;
  run(5);
  assert.equal(s.distance,stoppedAt);
  assert.ok(s.electric.recovered>0&&s.electric.used>0);
  run(2);
  assert.equal(s.assistPhase,'resuming');assert.ok(s.speed>0);
  run(90);
  assert.equal(s.speed,0);assert.equal(s.routeComplete,true);assert.ok(parked(s));
});

test('drive, auxiliary load and recovery conserve charge independently of display rate',()=>{
  const responses=[15,24,60,120].map(fps=>{
    const {s,demo,run}=rig();
    demo.setScenario('COMMUTE');
    const start=s.soc,at=s.distance;
    assert.equal(consumption(s.electric),null);
    run(73,fps);
    const m=s.electric;
    near((start-s.soc)*packKWh/100,m.used-m.recovered);
    near(m.km,(s.distance-at)/1000);near(m.seconds,73);
    assert.equal(m.samples.length,historySeconds*2);
    assert.ok(Number.isFinite(consumption(m)));
    assert.ok(m.samples.every(v=>v>=-recoveryLimit&&v<=tractionLimit));
    return [s.soc,m.used,m.km,m.peak];
  });
  for(const result of responses)assert.deepEqual(result,responses[0]);
});

test('battery stays inside recovery headroom and traction limit',()=>{
  const {s}=rig();
  s.soc=99.999999;
  sampleDrive(s,28,16,.3,1/60);
  near(s.soc,100);near(s.electric.recovered,.000001*packKWh/100);
  for(let n=0;n<5;n++)sampleDrive(s,30,0,.25,1/60);
  assert.equal(s.soc,100);
  sampleDrive(s,4,30,.3,1/60);
  assert.equal(s.electric.instant,tractionLimit);
});

test('charging stops at the selected limit and changing it never discards energy',()=>{
  const {demo,s,run,command}=rig();
  demo.setScenario('CHARGING');
  const start=s.soc;
  command('limitPreset:80');
  run(1550,10);
  near(s.soc,80);near(s.chargedKwh,(80-start)*packKWh/100);
  assert.equal(s.chargePower,0);assert.equal(s.chargeMinutes,0);
  command('limitPreset:60');run(1);
  near(s.soc,80);
  command('limitPreset:90');run(1);
  assert.ok(s.soc>80&&s.chargePower>0);
});

test('climate feedback returns to music, and individual zone commands break sync',()=>{
  const {s,command,run,audio}=rig();
  command('driver-up');assert.equal(s.passengerTemp,22);
  command('passenger-down');assert.equal(s.driverTemp,22);assert.equal(s.passengerTemp,21.5);assert.equal(s.sync,false);
  assert.deepEqual(overview(s,audio),['nav','climate']);
  run(2);assert.deepEqual(overview(s,audio),['nav','media']);
  audio.playing=false;assert.deepEqual(overview(s,audio),['nav','time']);
  command('temperature:driver',1.42);assert.equal(s.driverTemp,28);
  command('temperature:driver',-.2);assert.equal(s.driverTemp,16);
  command('sync');assert.equal(s.passengerTemp,16);
});

test('the showroom presents the petrol blue Fastback as its only body style',()=>{
  const {s}=rig();
  assert.equal(s.bodyStyle,'fastback');
  assert.equal(s.paint,'#165566');
  assert.equal(skin(s).id,'dune');
  const html=read('index.html').toString();
  const label=html.match(/<div id="coachwork">([\s\S]*?)<\/div>/)[1];
  assert.equal(label.replace(/<[^>]*>/g,'').trim(),'Fastback');
  assert.doesNotMatch(label,/<button|role="button"/);
  assert.doesNotMatch(html,/data-style=|Compare the Touring/);
});

test('a manually saved lighting scene wins over the body and mode presets',()=>{
  const prefs=new Map(),storage={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
  const {s,command}=rig(storage);
  s.bodyStyle='touring';lightByMode(s,colours,zones);
  assert.equal(skin(s).id,'contour');
  assert.equal(s.lamps.doors.colour,'#ffa550');
  command('zone:doors');command('colour:6');command('level',.33);command('save');
  const custom=structuredClone(s.lamps);
  command('albumLight');assert.notDeepEqual(s.lamps,custom);
  command('mirrorMode:camera');command('finish:jade');
  const restored=rig(storage).s;
  assert.equal(restored.albumLight,false);assert.deepEqual(restored.lamps,custom);
  assert.equal(skin(restored).id,'jade');assert.equal(restored.mirrorMode,'camera');
  command('albumLight');command('mode:gt');s.bodyStyle='fastback';
  lightByMode(s,colours,zones);assert.deepEqual(s.lamps,custom);
});

test('door, screen, and mirror controls reflect parked state',()=>{
  const {s,command,demo}=rig();
  command('door-FL');command('door-RR');
  assert.ok(s.doors.RR&&s.doors.FL);command('closeAll');assert.ok(!s.doors.RR&&!s.doors.FL);
  command('aim:left',[2,-2]);assert.deepEqual(s.mirrorAim.left,[1,-1]);
  demo.setScenario('NIGHT');
  command('door-RR');command('aim:left',[0,0]);
  command('app:clock');
  assert.equal(s.app,'home');assert.ok(!s.doors.RR);
  assert.deepEqual(s.mirrorAim.left,[1,-1]);assert.deepEqual(s.mirrorAim.right,[0,0]);
});

test('each Touring LOD carries ribbed inserts, four doors and a clear roof',()=>{
  const manifest=json('assets/models/aura/vehicle.json');
  assert.ok(manifest.touring.height>manifest.height);
  const glb=path=>{
    const file=read(path);
    assert.equal(file.readUInt32LE(8),file.length);
    return JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
  };
  for(const level of ['HIGH','MID','LOW']){
    const model=glb(manifest.touring.levels[level]);
    const tags=model.nodes.map(n=>n.extras||{});
    const names=k=>tags.map(o=>o[k]).filter(Boolean).sort();
    assert.deepEqual(names('door'),['FL','FR','RL','RR']);
    assert.deepEqual(names('rearView'),['left','right']);
    assert.deepEqual(names('fluted'),names('door'));
    for(const k of ['carrier','roofCarrier','roofLid','strutBase','strutEnd','caseLight'])assert.deepEqual(names(k),[]);
    assert.ok(!model.nodes.some(n=>/carrier|luggage|^Rack$/i.test(n.name)));
    assert.equal(names('highStop').length,1);
    assert.equal(new Set(names('wheel')).size,4);
    for(const node of model.nodes.filter(n=>n.extras?.fluted)){
      const mesh=model.meshes[node.mesh];
      assert.ok(mesh.primitives.every(p=>p.attributes.TEXCOORD_0!==undefined));
    }
  }
  const fastback=glb(manifest.fastbackExterior.model);
  assert.ok(!fastback.nodes.some(n=>n.extras?.carrier));
});
