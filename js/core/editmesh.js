import * as THREE from 'three';
export const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
export class EditMesh{
  constructor(v,f){this.v=v;this.f=f;}
  set(v,f){this.v=v;this.f=f;this._e=null;}
  get edges(){
    if(!this._e){const s=new Set();this.f.forEach(f=>f.forEach((a,i)=>s.add(key(a,f[(i+1)%f.length]))));
      this._e=[...s].map(k=>k.split('_').map(Number));}
    return this._e;
  }
  geometry(){
    const p=[];this.triFace=[];
    this.f.forEach((f,fi)=>{for(let i=1;i<f.length-1;i++){[f[0],f[i],f[i+1]].forEach(j=>p.push(...this.v[j]));this.triFace.push(fi);}});
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();
    return g;
  }
}
export function cube(s=1){
  const h=s/2;
  return new EditMesh(
    [[-h,-h,-h],[h,-h,-h],[h,h,-h],[-h,h,-h],[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]],
    [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]);
}
