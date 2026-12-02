import * as T from 'three';

// Quantized glTF vertices are unpacked before applying scan orientation and physical scale.
export function worldGeometry(mesh,rotation){
  const g=mesh.geometry.clone();
  for(const name of ['position','normal']){
    const a=g.getAttribute(name);if(!a)continue;
    const f=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){f[i*3]=a.getX(i);f[i*3+1]=a.getY(i);f[i*3+2]=a.getZ(i);}
    g.setAttribute(name,new T.BufferAttribute(f,3));
  }
  if(!g.hasAttribute('normal'))g.computeVertexNormals();
  g.applyMatrix4(mesh.matrixWorld);
  if(rotation)g.applyQuaternion(new T.Quaternion(...rotation));
  return g;
}
