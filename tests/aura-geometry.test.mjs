import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import decoderFactory from '../vw-id-aura/assets/draco/draco_wasm_wrapper.js';

const read=name=>readFileSync(new URL('../vw-id-aura/'+name,import.meta.url));
const manifest=JSON.parse(read('assets/models/aura/vehicle.json'));

// Test the shipped geometry after Draco quantisation, independent of the
// camera, showroom reflection map and Blender authoring environment.
function decodeMesh(file,draco,name='Paint'){
  const jsonEnd=20+file.readUInt32LE(12);
  const gltf=JSON.parse(file.subarray(20,jsonEnd));
  const node=gltf.nodes.find(o=>o.name===name);
  assert.ok(node,'missing '+name);
  const primitive=gltf.meshes[node.mesh].primitives[0];
  const {bufferView,attributes}=primitive.extensions.KHR_draco_mesh_compression;
  const view=gltf.bufferViews[bufferView];
  const data=new Int8Array(file.buffer,file.byteOffset+jsonEnd+8+(view.byteOffset||0),view.byteLength);
  const decoder=new draco.Decoder(),mesh=new draco.Mesh();
  const status=decoder.DecodeArrayToMesh(data,data.length,mesh);
  assert.ok(status.ok(),status.error_msg());
  const vertices=mesh.num_points()*3,indices=mesh.num_faces()*3;
  const ptr=draco._malloc(Math.max(vertices,indices)*4);
  try {
    const position=decoder.GetAttributeByUniqueId(mesh,attributes.POSITION);
    decoder.GetAttributeDataArrayForAllPoints(mesh,position,draco.DT_FLOAT32,4*vertices,ptr);
    const points=new Float32Array(draco.HEAPF32.buffer,ptr,vertices).slice();
    decoder.GetTrianglesUInt32Array(mesh,4*indices,ptr);
    const faces=new Uint32Array(draco.HEAPF32.buffer,ptr,indices).slice();
    return {points,faces};
  }finally{
    draco._free(ptr);draco.destroy(mesh);draco.destroy(decoder);
  }
}
// Sample the outer mesh surface with parallel rays entering from the rear.
// glTF uses X forward, Y up and Z across the car, in metres.
function section({points:p,faces},z,heights){
  const depth=heights.map(()=>-Infinity);
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;
    if(p[a]>-2||z<Math.min(p[a+2],p[b+2],p[c+2])||z>Math.max(p[a+2],p[b+2],p[c+2]))continue;
    const by=p[b+1]-p[a+1],bz=p[b+2]-p[a+2],cy=p[c+1]-p[a+1],cz=p[c+2]-p[a+2];
    const det=by*cz-bz*cy;
    if(Math.abs(det)<1e-12)continue;
    for(let j=0;j<heights.length;j++){
      const y=heights[j]-p[a+1],w=z-p[a+2];
      const u=(y*cz-w*cy)/det,v=(by*w-bz*y)/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)depth[j]=Math.max(depth[j],-(p[a]+u*(p[b]-p[a])+v*(p[c]-p[a])));
    }
  }
  return depth;
}

test('Touring tailgate stays proud of its chord under the light bar at every LOD',async()=>{
  const draco=await decoderFactory({wasmBinary:read('assets/draco/draco_decoder.wasm')});
  // Measure a 300 mm tall section at 10 mm intervals, below the lens
  // aperture and above the bottom of the liftgate.
  const heights=Array.from({length:31},(_,i)=>.501+i*.010);
  const files=Object.values(manifest.touring.levels);
  for(const name of files){
    const paint=decodeMesh(read(name),draco);
    for(const z of [0,.13,.305,.46,.59,.71,.80,.868,.927]){
      const left=section(paint,z,heights);
      const right=section(paint,-z,heights);
      assert.ok(left.every(Number.isFinite)&&right.every(Number.isFinite),name+' has an opening at '+z);
      assert.ok(left[0]>left.at(-1)+.015,name+' returns inwards below the lamps at '+z);
      for(const [i,x] of left.entries()){
        const chord=left[0]+(left.at(-1)-left[0])*i/(left.length-1);
        assert.ok(x>=chord-.001,name+' sinks in at '+[z,heights[i]]);
        assert.ok(Math.abs(x-right[i])<.001,name+' is asymmetric at '+[z,heights[i]]);
      }
    }
  }
});

test('every Touring wheel has a separate steering-mounted brake and a rolling rotor',()=>{
  const hubs=manifest.wheels.map(w=>w.name).sort();
  for(const name of Object.values(manifest.touring.levels)){
    const file=read(name);
    const {nodes}=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    const parts=role=>nodes.map(o=>o.extras).filter(p=>p?.materialRole===role);
    const calipers=parts('Copper oxide'),rotors=parts('Brake rotor');
    assert.deepEqual(calipers.map(p=>p.upright).sort(),hubs,name);
    assert.ok(calipers.every(p=>!p.wheel),name);
    assert.deepEqual(rotors.map(p=>p.wheel).sort(),hubs,name);
    assert.ok(rotors.every(p=>!p.upright),name);
    assert.equal(nodes.filter(o=>o.extras?.highStop).length,1,name);
  }
});

test('Touring showroom, road and mobile meshes use the same wheel centres and door hinges',()=>{
  // Bounds are expressed in metres. The small tolerance allows for millimetre
  // rounding of the physical package and the tyre's raised lettering.
  const {track,wheelbase,wheelRadius,frontOverhang,rearOverhang}=manifest;
  const close=(a,b,message)=>assert.ok(Math.abs(a-b)<.0015,message+' ('+a+' vs '+b+')');
  const body=manifest.touring;
  close(frontOverhang+wheelbase+rearOverhang,body.length,'closed length');
  for(const path of Object.values(body.levels)){
    const file=read(path);
    const g=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
    const bounds=node=>g.accessors[g.meshes[node.mesh].primitives[0].attributes.POSITION];
    const paint=bounds(g.nodes.find(n=>n.name==='Paint'));
    close(paint.max[2]-paint.min[2],body.width,path+' fender width');
    for(const {name,position:[x,y,z]} of manifest.wheels){
      const tyres=g.nodes.filter(n=>n.extras?.wheel===name&&n.extras.materialRole==='Rubber');
      assert.equal(tyres.length,1,path+' '+name);
      const {min,max}=bounds(tyres[0]);
      close(min[1],0,path+' ground contact');
      close((max[1]-min[1])/2,wheelRadius,path+' rolling radius');
      close((max[0]+min[0])/2,x,path+' wheel centre');
      close(y,wheelRadius,path+' axle height');
      close((max[2]+min[2])/2,z,path+' tyre centreline');
      close(Math.abs(x)*2,wheelbase,path+' wheelbase');
      close(Math.abs(z)*2,track,path+' track');
      assert.ok(max[2]<paint.max[2]&&min[2]>paint.min[2],path+' exposed tyre');
    }
    for(const {id,hinge} of manifest.doors){
      const pivot=g.nodes.find(n=>n.extras?.door===id);
      assert.ok(pivot?.children.length,path+' '+id);
      hinge.forEach((v,i)=>close(v,pivot.translation[i],path+' hinge '+id));
    }
  }
});
