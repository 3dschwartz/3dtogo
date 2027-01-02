import {Matrix3,Vector3} from 'three';
import {EditMesh,key} from './editmesh.js';
// Mirror-Modifikator (wie Blender): spiegelt am Objektursprung im Objektraum. axis = [X,Y,Z] in Blender-Achsen,
// merge = Punkte, deren Abstand zum Spiegelbild höchstens dist ist, werden auf der Spiegelebene verschmolzen.
const K=[0,2,1];   // Blender X, Y, Z → Three-Komponente
export function mirror(em,{axis,merge,dist},m9){
  const M=new Matrix3(); if(m9) M.fromArray(m9);
  const inv=M.clone().invert(),P=new Vector3();
  let out=em;
  axis.forEach((use,a)=>{
    if(!use||!out.v.length) return;
    const k=K[a],loc=out.v.map(p=>P.set(...p).applyMatrix3(inv).toArray()),v=out.v.map(p=>[...p]);
    const on=loc.map(q=>merge&&2*Math.abs(q[k])<=dist+1e-9);
    const map=loc.map((q,i)=>{
      const r=[...q];
      if(on[i]){r[k]=0; v[i]=P.set(...r).applyMatrix3(M).toArray(); return i;}
      r[k]=-r[k]; return v.push(P.set(...r).applyMatrix3(M).toArray())-1;
    });
    const f=out.f.map(x=>[...x]);
    out.f.forEach(x=>{if(!x.every(j=>on[j])) f.push(x.map(j=>map[j]).reverse());});
    const e=out.edges.map(x=>[...x]),have=new Set(e.map(([i,j])=>key(i,j)));
    out.edges.forEach(([i,j])=>{const x=map[i],y=map[j]; if(!have.has(key(x,y))){have.add(key(x,y)); e.push([Math.min(x,y),Math.max(x,y)]);}});
    out=new EditMesh(v,f,e);
  });
  return out;
}
