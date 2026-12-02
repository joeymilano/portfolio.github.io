import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const three=new URL('../explore/vendor/three-r160.module.min.js',import.meta.url).href;
const hooks=registerHooks({resolve(id,context,next){
  return id==='three'?{url:three,shortCircuit:true}:next(id,context);
}});
const T=await import(three);
const {mapReef,animalHull,placeHull,separateSchool}=await import('../explore/reef-navigation.mjs');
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
