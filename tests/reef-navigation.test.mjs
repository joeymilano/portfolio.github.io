import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const three=new URL('../explore/vendor/three-r160.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,context,next){
  return id==='three'?{url:three,shortCircuit:true}:next(id,context);
}});
const T=await import(three);
const {mapReef,animalHull,placeHull,separateSchool,cruiseProfile,trafficChannel}=await import('../explore/reef-navigation.mjs');
const {initSwimmer,swimResidents}=await import('../explore/reef-steering.mjs');
hooks.deregister();

test('fish can swim under a roof while clearing the coral below and both faces of the roof',()=>{
  const group=new T.Group(),shape=new T.BoxGeometry(3,.5,3),floor=()=>-1;
  const reef=new T.InstancedMesh(shape,new T.MeshBasicMaterial(),1);
  reef.setMatrixAt(0,new T.Matrix4().makeTranslation(0,.5,0));group.add(reef);
  const roof=new T.Mesh(shape);roof.position.y=5;group.add(roof);
  const mapped=mapReef(group,0,floor);
  assert.ok(mapped(0,0,.4,2)<1);
  assert.ok(mapped(0,0,.4,5)>5.25);
  assert.ok(mapped(0,0,.4,2)>.75);
});

test('multiple fish feeding in the same space clear moving fins, other fish and the reef',()=>{
  const floor=(x,z)=>x>.6&&z<1.3?1.7:.3;
  const swimmers=Array.from({length:16},(_,i)=>({body:new T.Object3D(),radius:.28+i%3*.055}));
  const shark=new T.Object3D(),hull=animalHull('shark');
  const food=new T.Vector3(.1,.7,-.2);
  for(let i=0;i<180;i++){
    shark.position.set(Math.sin(i*.03)*2,2.8,-1.2);shark.rotation.y=i*.025;
    placeHull(shark,hull,floor);
    for(const f of swimmers)f.body.position.lerp(food,.09);
    separateSchool(swimmers,floor,hull);
    for(let j=0;j<swimmers.length;j++){
      const {body:{position:p},radius}=swimmers[j];
      assert.ok(p.y>=floor(p.x,p.z)+radius-.0001);
      for(const h of hull)assert.ok(h.world.distanceToPoint(p)>=radius-.0001);
      for(const other of swimmers.slice(0,j))assert.ok(p.distanceTo(other.body.position)>=other.radius+radius-.0001);
    }
  }
});

test('a rough clearance map gives a smooth cyclic flight over the reef',()=>{
  const samples=Array.from({length:128},(_,i)=>i===85?6.7:4.2);
  const height=cruiseProfile(samples,.16);
  assert.ok(height(85/128)>=6.69);
  assert.ok(Math.abs(height(1)-height(0))<1e-8);
  for(let i=0;i<2000;i++){
    const phase=i/2000,d=1/2000;
    assert.ok(Math.abs(height(phase+d)-height(phase))<.011);
    assert.ok(Math.abs(height(phase+d)-2*height(phase)+height(phase-d))<.001);
  }
});

test('a feeding swimmer changes course through bounded forward motion across frame rates',()=>{
  for(const fps of [20,30,60]){
    const f={key:'tang',body:new T.Object3D(),radius:.48,scale:.9,seed:0,n:0,seat:0};
    f.body.position.set(0,3,0);initSwimmer(f);
    const food=new T.Vector3(3.8,3,.4),floor=()=>0;
    const start=f.body.position.distanceTo(food),step=1/fps,prev=new T.Vector3(),lastVelocity=new T.Vector3();
    for(let i=0;i<5*fps;i++){
      const t=i*step,heading=f.body.rotation.y;prev.copy(f.body.position);lastVelocity.copy(f.velocity);
      swimResidents([f],floor,[],[],t,step,food,5.6-t);
      assert.ok(prev.distanceTo(f.body.position)<2*f.cruise*step);
      assert.ok(Math.abs(f.body.rotation.y-heading)<1.7*step);
      assert.ok(f.velocity.distanceTo(lastVelocity)<=3.1*step+.00001);
    }
    assert.ok(f.body.position.distanceTo(food)<start-.6);
    prev.copy(f.body.position);const heading=f.body.rotation.y;
    swimResidents([f],floor,[],[],200,0,food,0);
    assert.deepEqual(f.body.position,prev);assert.equal(f.body.rotation.y,heading);
  }
});

test('a resident can sense a passing lane overhead and seek water beneath it',()=>{
  const channel=trafficChannel(0);channel.reserve(-1,3,-1,1,5,1);
  const chart=channel.combine(()=>0),dir=new T.Vector3();
  assert.equal(chart(0,0,.35,2.5),0);
  assert.ok(chart(0,0,.35,2.8)>=5);
  assert.ok(chart.trafficNormal(new T.Vector3(0,2.55,0),.35,dir)<.12);
  assert.ok(dir.y<0);
  assert.equal(chart(0,0,.35,5.5),0);
});
