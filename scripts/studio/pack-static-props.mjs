// Build in the repository root with a pinned, build-only dependency:
// npm install --prefix /tmp/studio-pack meshoptimizer@1.3.0
// node scripts/studio/pack-static-props.mjs /tmp/studio-pack/node_modules/meshoptimizer/index.js
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {MeshoptDecoder} from '../../explore/vendor/meshopt_decoder.mjs';

const {MeshoptEncoder}=await import(pathToFileURL(resolve(process.argv[2])));
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const assets=new URL('../../explore/assets/',import.meta.url);
const align=n=>(n+3)&~3;
const extension='EXT_meshopt_compression';

function prepareDeck(doc){
 // hi-fi-finish.mjs replaces the plinth before the first frame. Use a scaled
 // copy of the bevelled top plate for its base, keeping the original node.
 const node=name=>doc.nodes.find(n=>n.name===name);
 const body=node('turntable_body'),plate=node('Machined top plate');
 const base=doc.meshes[body.mesh].primitives[0],top=doc.meshes[plate.mesh].primitives[0];
 base.attributes={...top.attributes};
 base.indices=top.indices;
 const extent=doc.accessors[top.attributes.POSITION].max;
 body.scale=[.386,.054,.271].map((r,i)=>r*32767/extent[i]);
 body.translation=[0,.064,0];
 const mat=doc.materials[base.material];
 delete mat.pbrMetallicRoughness.baseColorTexture;
 delete mat.normalTexture;
 mat.pbrMetallicRoughness.baseColorFactor=[.168,.037,.013,1];
 assert.equal(doc.images.length,2);
 for(const key of ['textures','images','samplers']) delete doc[key];
 for(const key of ['extensionsRequired','extensionsUsed']) doc[key]=doc[key].filter(e=>e!=='KHR_texture_basisu');
 // The animated record already uses antialiased procedural grooves.
 const disc=doc.meshes[node('record_disc').mesh];
 disc.primitives=disc.primitives.filter(p=>!doc.materials[p.material].name.startsWith('Pressed concentric'));
 assert.equal(disc.primitives.length,2);
}

function pack(source,name,deck=false){
 const original=readFileSync(new URL(source,assets));
 const headerSize=20+original.readUInt32LE(12);
 const doc=JSON.parse(original.subarray(20,headerSize));
 const data=original.subarray(headerSize+8);
 if(deck)prepareDeck(doc);
 const primitives=doc.meshes.flatMap(m=>m.primitives);
 const accessors=new Set();
 for(const p of primitives){
  const m=doc.materials[p.material],a=p.attributes;
  assert(!p.targets && !doc.animations && !doc.skins);
  // Keep the runtime monitor UVs, all sampled surface UVs, and every
  // lightmap UV. glTF requires contiguous TEXCOORD sets, so untextured
  // baked surfaces can share the same accessor for sets zero and one.
  if(!JSON.stringify(m).includes('Texture')&&!m.name.startsWith('Screen')){
   if(a.TEXCOORD_1!=null)a.TEXCOORD_0=a.TEXCOORD_1;
   else delete a.TEXCOORD_0;
  }
  for(const id of [p.indices,...Object.values(a)])accessors.add(id);
 }
 const retained=[...accessors].sort((a,b)=>a-b);
 doc.accessors=retained.map(i=>doc.accessors[i]);
 for(const p of primitives){
  p.indices=retained.indexOf(p.indices);
  for(const key of Object.keys(p.attributes))p.attributes[key]=retained.indexOf(p.attributes[key]);
 }
 const parts=[],views=[];
 let physical=0,decoded=0;
 const read=v=>data.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
 function append(v,bytes){
  v.byteOffset=physical;
  v.byteLength=bytes.length;
  parts.push(bytes,Buffer.alloc(align(bytes.length)-bytes.length));
  physical+=align(bytes.length);
 }
 // Two room materials use an identical normal map. Keep both names and
 // textures but reference one byte range, directly copied from the source.
 const images=[];
 for(const image of doc.images??[]){
  const view=doc.bufferViews[image.bufferView],bytes=read(view);
  const copy=images.find(i=>i.bytes.equals(bytes));
  if(copy){image.bufferView=copy.id;continue;}
  image.bufferView=views.push(view)-1;
  images.push({bytes,id:image.bufferView});
  append(view,bytes);
 }
 for(const [i,v] of doc.bufferViews.entries()){
  const refs=doc.accessors.filter(a=>a.bufferView===i);
  if(!refs.length)continue;
  const e=v.extensions[extension];
  let bytes=read(e);
  const size=refs.reduce((n,a)=>n+a.count*e.byteStride,0);
  if(size!==v.byteLength){
   // Compact shared streams before the EXPONENTIAL filter. Do not
   // requantize, simplify, reorder vertices or touch any sampled UV.
   const raw=Buffer.alloc(v.byteLength);
   MeshoptDecoder.decodeGltfBuffer(raw,e.count,e.byteStride,bytes,e.mode);
   const kept=Buffer.concat(refs.map(a=>{
    const offset=a.byteOffset??0;
    return raw.subarray(offset,offset+a.count*e.byteStride);
   }));
   assert.equal(size,kept.length);
   let offset=0;
   for(const a of refs){a.byteOffset=offset;offset+=a.count*e.byteStride;}
   v.byteLength=size;
   e.count=size/e.byteStride;
   bytes=MeshoptEncoder.encodeGltfBuffer(kept,e.count,e.byteStride,e.mode);
   const check=Buffer.alloc(size);
   MeshoptDecoder.decodeGltfBuffer(check,e.count,e.byteStride,bytes,e.mode);
   assert(check.equals(kept),'decoded stream changed');
  }
  for(const a of refs)a.bufferView=views.length;
  views.push(v);
  v.byteOffset=decoded;
  decoded+=align(v.byteLength);
  append(e,bytes);
 }
 doc.buffers[0].byteLength=physical;
 doc.buffers[1].byteLength=decoded;
 doc.bufferViews=views;
 const json=Buffer.from(JSON.stringify(doc));
 const header=Buffer.alloc(28+align(json.length),32);
 original.copy(header,0,0,20);
 header.writeUInt32LE(header.length+physical,8);
 header.writeUInt32LE(align(json.length),12);
 json.copy(header,20);
 header.writeUInt32LE(physical,header.length-8);
 header.writeUInt32LE(0x004e4942,header.length-4);
 const packed=Buffer.concat([header,...parts]);
 assert(packed.length<original.length);
 writeFileSync(new URL('compact/'+name,assets),packed);
 console.log(name,original.length,'->',packed.length,'decoded geometry',decoded);
}
pack('turntable-packed-ktx2.glb','turntable-v1.glb',true);
pack('room-lit-packed-ktx2.glb','room-desktop-v1.glb');
pack('../../scripts/studio/fixtures/room-mobile-source.glb','room-v2.glb');
