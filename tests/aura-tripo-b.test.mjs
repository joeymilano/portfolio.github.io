import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {MeshoptDecoder} from '../vw-id-aura/vendor/meshopt_decoder.js';

const read=name=>readFileSync(new URL('../vw-id-aura/'+name,import.meta.url));
const manifest=JSON.parse(read('assets/models/aura/vehicle.json'));
const spec=manifest.fastbackExterior;
const file=read(spec.model);
const end=20+file.readUInt32LE(12);
const gltf=JSON.parse(file.subarray(20,end));
const binary=file.subarray(end+8);
const exterior=gltf.nodes.filter(n=>n.extras?.tripoB);
const mesh=n=>gltf.meshes[n.mesh].primitives[0];
const children=n=>n.children.map(i=>gltf.nodes[i]);
const parent=n=>gltf.nodes.find(p=>p.children?.includes(gltf.nodes.indexOf(n)));

function decode(index){
  const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView];
  const ext=v.extensions.EXT_meshopt_compression;
  const bytes=Buffer.alloc(v.byteLength);
  const source=binary.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength);
  MeshoptDecoder.decodeGltfBuffer(bytes,ext.count,ext.byteStride,source,ext.mode,ext.filter);
  return bytes;
}

test('Tripo B retains the original body, wheel arches and hinged panels',async()=>{
  await MeshoptDecoder.ready;
  assert.equal(spec.source,'76eed6e05da3af9c1aab79d11ba66eb3471086dae5e81727d86962f3efd20817');
  assert.equal(gltf.asset.extras.sourceSHA256,spec.source);
  assert.equal(file.readUInt32LE(8),file.length);
  assert.ok(file.length<25*1024*1024);
  const hash=createHash('sha256');
  let triangles=0;
  const panels=exterior.filter(n=>!n.extras.sourcePart.startsWith('Wheel'));
  assert.equal(panels.length,12);
  for(const node of panels){
    const pivot=parent(node)?.translation||[0,0,0];
    const offset=[-spec.scale*spec.wheelMidpoint,spec.scale*.1337476223707199,-spec.scale*spec.centerline];
    for(let i=0;i<3;i++){
      assert.equal(node.scale[i],spec.scale);
      assert.ok(Math.abs(node.translation[i]+pivot[i]-offset[i])<1e-7,node.name);
    }
    assert.equal(node.matrix??node.rotation,undefined);
    const p=mesh(node);
    assert.equal(p.targets,undefined);
    for(const key of ['POSITION','TEXCOORD_0']){
      assert.equal(gltf.accessors[p.attributes[key]].componentType,5126);
      hash.update(decode(p.attributes[key]));
    }
    const indices=decode(p.indices);
    const format=gltf.accessors[p.indices].componentType===5123?Uint16Array:Uint32Array;
    const count=gltf.accessors[p.attributes.POSITION].count;
    const used=new Uint8Array(count);
    for(const i of new format(indices.buffer,indices.byteOffset,indices.byteLength/format.BYTES_PER_ELEMENT)){
      assert.ok(i<count);used[i]=1;
    }
    assert.ok(used.every(Boolean));
    triangles+=gltf.accessors[p.indices].count/3;
  }
  assert.equal(triangles,559483);
  // Baseline decoded from the GT16 asset before truing the wheels. Includes
  // all the positions and UVs along the original wheel and door openings.
  assert.equal(hash.digest('hex'),'a74f4f9f8a42bd7a18a442fd92a47dd0756552d431f4af4410e885e60ad237cc');
});

test('Each B door carries its window and inner trim, each wheel has an independent axle',()=>{
  const doors=gltf.nodes.filter(n=>n.extras?.door);
  const axles=gltf.nodes.filter(n=>n.extras?.axle);
  assert.equal(doors.length,4);
  assert.equal(axles.length,4);
  for(const {id} of manifest.doors){
    const pivot=doors.find(n=>n.extras.door===id);
    assert.deepEqual(pivot.translation,spec.hinges[id]);
    const parts=children(pivot).map(n=>n.extras);
    assert.ok(parts.some(t=>t.tripoB&&t.action==='door-'+id));
    assert.ok(parts.some(t=>t.sourcePart===id+' glass'));
    assert.ok(parts.some(t=>t.ambient===id));
    if(id[0]==='F')assert.ok(parts.some(t=>t.sourcePart===id+' mirror'&&t.rearView));
  }
  for(const {name} of manifest.wheels){
    const axle=axles.find(n=>n.extras.axle===name);
    assert.deepEqual(axle.translation,spec.axles[name]);
    assert.equal(axle.extras.radius,spec.radius);
    assert.equal(axle.translation[1],spec.radius);
    const spin=children(axle).find(o=>o.extras?.spin===name);
    assert.ok(spin);
    assert.equal(spin.matrix??spin.translation??spin.rotation??spin.scale,undefined);
    const rolling=children(spin);
    assert.ok(rolling.every(o=>o.extras.wheel===name&&!o.extras.upright));
    assert.ok(rolling.some(o=>o.extras.spokeFinish==='face'));
    assert.equal(rolling.filter(o=>o.extras.rotor).length,1);
    const fixed=children(axle).filter(o=>o!==spin);
    assert.ok(fixed.every(o=>o.extras.upright===name&&!o.extras.wheel));
    assert.equal(fixed.filter(o=>o.extras.caliper===name).length,1);
    assert.ok(fixed.some(o=>o.extras.brakeSkin&&o.extras.tripoB));
  }
  assert.ok(exterior.some(o=>o.extras.sourcePart==='Shell'&&!parent(o)));
});

test('The B paint, glazing and original light guides have embedded maps',()=>{
  for(const n of exterior){
    const m=gltf.materials[mesh(n).material],pbr=m.pbrMetallicRoughness;
    for(const {index} of [pbr.baseColorTexture,pbr.metallicRoughnessTexture,m.emissiveTexture]){
      const t=gltf.textures[index];
      const img=gltf.images[t.source??t.extensions.EXT_texture_webp.source];
      assert.ok(gltf.bufferViews[img.bufferView].byteLength>0);
    }
  }
});


test('The B tread rolls concentrically about local Z with less than 0.01 mm runout',async()=>{
  await MeshoptDecoder.ready;
  for(const {name} of manifest.wheels){
    const spin=gltf.nodes.find(n=>n.extras?.spin===name);
    const tread=children(spin).filter(n=>n.extras.contact);
    assert.equal(tread.length,1);
    const node=tread[0];
    assert.equal(node.matrix??node.translation??node.rotation??node.scale,undefined);
    const bytes=decode(mesh(node).attributes.POSITION);
    const points=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
    const angles=[];
    for(let j=0;j<points.length;j+=3){
      const [x,y]=[points[j],points[j+1]];
      const r=Math.hypot(x,y);
      assert.ok(r<=spec.radius+1e-7);
      if(r>=spec.radius-1e-7)angles.push(Math.atan2(y,x));
    }
    // Bound the worst contact height between adjacent crown samples, even
    // at angles that never occur in a frame of the animation.
    assert.ok(angles.length>0);
    angles.sort((a,b)=>a-b);
    let gap=angles[0]+2*Math.PI-angles.at(-1);
    for(let j=1;j<angles.length;j++)gap=Math.max(gap,angles[j]-angles[j-1]);
    assert.ok(spec.radius+1e-7-(spec.radius-1e-7)*Math.cos(gap/2)<1e-5,name);
  }
});

function vectors(node,attribute){
  const accessor=mesh(node).attributes[attribute];
  assert.equal(gltf.accessors[accessor].componentType,5126);
  const bytes=decode(accessor);
  return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
}

test('B blades, bevels and returns repeat at 72 degrees including their surface normals',async()=>{
  await MeshoptDecoder.ready;
  for(const {name} of manifest.wheels){
    const parts=children(gltf.nodes.find(o=>o.extras?.spin===name)).filter(o=>o.extras.spokeFinish);
    assert.deepEqual(parts.map(p=>p.extras.spokeFinish).sort(),['dark','edge','face']);
    assert.equal(new Set(parts.map(p=>mesh(p).material)).size,3);
    for(const n of parts){
      assert.equal(n.extras.spokeCount,5);
      assert.equal(n.matrix??n.translation??n.rotation??n.scale,undefined);
      for(const attr of ['POSITION','NORMAL']){
        const a=vectors(n,attr),stride=a.length/5;
        assert.ok(stride>0&&stride%3===0);
        for(let k=1;k<5;k++){
          const angle=k*Math.PI*2/5,c=Math.cos(angle),s=Math.sin(angle);
          for(let i=0;i<stride;i+=3){
            const j=i+stride*k;
            assert.ok(Math.abs(a[j]-(a[i]*c-a[i+1]*s))<1e-6,n.name);
            assert.ok(Math.abs(a[j+1]-(a[i]*s+a[i+1]*c))<1e-6,n.name);
            assert.ok(Math.abs(a[j+2]-a[i+2])<1e-6,n.name);
          }
        }
      }
    }
  }
});

test('B calipers have clearance behind the full swept blade profile',async()=>{
  await MeshoptDecoder.ready;
  for(const {name} of manifest.wheels){
    const axle=gltf.nodes.find(o=>o.extras?.axle===name);
    const sign=Math.sign(axle.translation[2]);
    const clamp=children(axle).find(o=>o.extras.caliper===name);
    const spin=children(axle).find(o=>o.extras.spin===name);
    const p=vectors(clamp,'POSITION');
    let inner=Infinity,outer=0,depth=-Infinity;
    for(let i=0;i<p.length;i+=3){
      const r=Math.hypot(p[i],p[i+1]);
      inner=Math.min(inner,r);outer=Math.max(outer,r);
      depth=Math.max(depth,p[i+2]*sign);
    }
    assert.ok(inner>.12&&outer<.26&&depth>.08);
    for(const blade of children(spin).filter(n=>n.extras.spokeFinish)){
      const q=vectors(blade,'POSITION');
      let count=0;
      for(let j=0;j<q.length;j+=3){
        const r=Math.hypot(q[j],q[j+1]);
        if(r<inner-.012||r>outer+.012)continue;
        assert.ok(q[j+2]*sign-depth>.009,blade.name);
        count++;
      }
      assert.ok(count>0);
    }
  }
});

test('The B running gear retains the four centres and original wheelbase in all views',()=>{
  const axles=gltf.nodes.filter(o=>o.extras?.axle);
  assert.equal(axles.length,4);
  for(const {translation:[x,y,z]} of axles){
    assert.equal(Math.abs(x)*2,manifest.wheelbase);
    assert.equal(y,spec.radius);
    const mirror=axles.find(o=>o.translation[0]===x&&o.translation[2]===-z);
    assert.ok(mirror);
  }
  assert.equal(manifest.levels,undefined);
  assert.equal(spec.model,'assets/models/aura/aura-tripo-b.glb');
});
