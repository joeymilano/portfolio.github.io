import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshoptDecoder} from '../explore/vendor/meshopt_decoder.mjs';

await MeshoptDecoder.ready;
function readAsset(name){
 const bytes=readFileSync(new URL('../explore/assets/'+name+'.glb',import.meta.url));
 const end=20+bytes.readUInt32LE(12);
 const doc=JSON.parse(bytes.subarray(20,end));
 const bin=bytes.subarray(end+8);
 assert.equal(bytes.readUInt32LE(8),bytes.length);
 const slice=v=>bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
 const images=doc.images?.map(img=>slice(doc.bufferViews[img.bufferView]));
 const views=doc.bufferViews.map(v=>{
  const e=v.extensions?.EXT_meshopt_compression;
  if(!e)return;
  const stream=Buffer.alloc(v.byteLength);
  MeshoptDecoder.decodeGltfBuffer(stream,e.count,e.byteStride,slice(e),e.mode,e.filter);
  return stream;
 });
 function stream(id){
  const a=doc.accessors[id],offset=a.byteOffset??0;
  const stride=doc.bufferViews[a.bufferView].extensions.EXT_meshopt_compression.byteStride;
  return views[a.bufferView].subarray(offset,offset+a.count*stride);
 }
 return {doc,images,stream,size:bytes.length};
}

for(const [source,packed,limit] of [
 ['room-lit-packed-ktx2','room-desktop-v1',1_160_000],
 ['../../scripts/studio/fixtures/room-mobile-source','room-v2',530_000],
 ['turntable-packed-ktx2','turntable-v1',42_000],
]){
 test(packed+' preserves the visible mesh streams, transforms and sampled UVs',()=>{
  const before=readAsset(source),after=readAsset('compact/'+packed);
  assert.ok(after.size<limit);
  const deck=packed.startsWith('turntable');
  const stable=doc=>doc.nodes.filter(n=>n.name!=='turntable_body');
  assert.deepEqual(stable(after.doc),stable(before.doc));
  if(deck){
   assert.ok(after.doc.nodes.some(n=>n.name==='turntable_body'&&n.mesh!=null));
   assert.equal(after.images,undefined);
  }else{
   assert.deepEqual(after.doc.materials,before.doc.materials);
   assert.deepEqual(after.doc.textures,before.doc.textures);
   assert.deepEqual(after.images,before.images);
  }
  for(const node of stable(before.doc)){
   if(node.mesh==null)continue;
   const original=before.doc.meshes[node.mesh].primitives.filter(p=>
    !before.doc.materials[p.material].name.startsWith('Pressed concentric'));
   const compressed=after.doc.meshes[node.mesh].primitives;
   assert.equal(compressed.length,original.length);
   for(const [index,p] of original.entries()){
    const q=compressed[index],mat=before.doc.materials[p.material];
    assert.deepEqual(after.doc.materials[q.material],mat);
    assert.ok(after.stream(q.indices).equals(before.stream(p.indices)),node.name);
    for(const [key,id] of Object.entries(p.attributes)){
     if(key==='TEXCOORD_0'&&!JSON.stringify(mat).includes('Texture')&&!mat.name.startsWith('Screen'))continue;
     assert.ok(after.stream(q.attributes[key]).equals(before.stream(id)),node.name+' '+key);
    }
   }
  }
 });
}
