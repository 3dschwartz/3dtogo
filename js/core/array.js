import {Matrix3,Vector3} from 'three';
import {EditMesh} from './editmesh.js';
// Array-Modifikator: n Kopien; rel = Faktor der Objektgröße, off = fester Abstand in m (beide in Blender-Achsen X, Y, Z)
// m: Objektmatrix (9 Werte, spaltenweise). Versatz und Größe gelten im Objektraum, so drehen und skalieren die Kopien mit.
export function array(em,{n,rel,off},m9){
  if(n<2||!em.v.length) return em;
  const M=new Matrix3(); if(m9) M.fromArray(m9);
  const inv=M.clone().invert(),P=new Vector3(),loc=em.v.map(p=>P.set(...p).applyMatrix3(inv).toArray());
  const size=[0,1,2].map(k=>{let a=Infinity,b=-Infinity; loc.forEach(p=>{a=Math.min(a,p[k]); b=Math.max(b,p[k]);}); return b-a;});
  // Three-Achsen: X = Blender X, Y = Blender Z, Z = Blender -Y
  const d=[rel[0]*size[0]+off[0], rel[2]*size[1]+off[2], -(rel[1]*size[2]+off[1])];
  const w=new Vector3(...d).applyMatrix3(M).toArray();
  const v=[],f=[],e=[],m=em.v.length;
  for(let i=0;i<n;i++){
    em.v.forEach(p=>v.push(p.map((x,k)=>x+w[k]*i)));
    em.f.forEach(x=>f.push(x.map(j=>j+i*m)));
    em.edges.forEach(x=>e.push(x.map(j=>j+i*m)));
  }
  return new EditMesh(v,f,e);
}
