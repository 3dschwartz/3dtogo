import * as THREE from 'three';
export const key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const fk=f=>f.map((a,i)=>key(a,f[(i+1)%f.length]));

// Punkte (v), eigene Kantenliste (e, auch lose Kanten) und Flächen (f)
export class EditMesh{
  constructor(v,f,e){this.v=v;this.f=f;this.e=e||EditMesh.derive(f);}
  static derive(f){const s=new Set();f.forEach(x=>fk(x).forEach(k=>s.add(k)));return [...s].map(k=>k.split('_').map(Number));}
  get edges(){return this.e;}
  set(v,f,e){this.v=v;this.f=f;this.e=e;}
  geometry(){
    const p=[];this.triFace=[];
    this.f.forEach((f,fi)=>{for(let i=1;i<f.length-1;i++){[f[0],f[i],f[i+1]].forEach(j=>p.push(...this.v[j]));this.triFace.push(fi);}});
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();
    return g;
  }
  // kind: vert (Punkte) | edge (Kanten) | face (Flächen, verwaiste Kanten/Punkte entfallen) | onlyfaces (nur Flächen)
  delete(kind,S){
    const K=x=>key(x[0],x[1]),rv=new Set(),re=new Set(),rf=new Set();
    if(kind==='vert'){
      S.v.forEach(i=>rv.add(i));
      this.e.forEach(x=>{if(rv.has(x[0])||rv.has(x[1]))re.add(K(x));});
      this.f.forEach((f,i)=>{if(f.some(j=>rv.has(j)))rf.add(i);});
    }else if(kind==='edge'){
      S.e.forEach(k=>re.add(k));
      this.f.forEach((f,i)=>{if(fk(f).some(k=>re.has(k)))rf.add(i);});
    }else{
      S.f.forEach(i=>rf.add(i));
      if(kind==='face'){
        const ue=new Set(),uv=new Set(),loose=new Set(this.e.map(K));
        this.f.forEach((f,i)=>{fk(f).forEach(k=>loose.delete(k)); if(!rf.has(i)){fk(f).forEach(k=>ue.add(k));f.forEach(j=>uv.add(j));}});
        this.e.forEach(x=>{const k=K(x); if(!ue.has(k)&&!loose.has(k)) re.add(k);});
        this.e.forEach(x=>{if(!re.has(K(x))){uv.add(x[0]);uv.add(x[1]);}});
        rf.forEach(i=>this.f[i].forEach(j=>{if(!uv.has(j))rv.add(j);}));
      }
    }
    const nf=this.f.filter((_,i)=>!rf.has(i)),ne=this.e.filter(x=>!re.has(K(x)));
    const map=new Map(),nv=[];
    this.v.forEach((p,i)=>{if(!rv.has(i)){map.set(i,nv.length);nv.push(p);}});
    this.set(nv,nf.map(f=>f.map(j=>map.get(j))),ne.map(x=>[map.get(x[0]),map.get(x[1])]));
  }
}
export function cube(s=1){
  const h=s/2;
  return new EditMesh(
    [[-h,-h,-h],[h,-h,-h],[h,h,-h],[-h,h,-h],[-h,-h,h],[h,-h,h],[h,h,h],[-h,h,h]],
    [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]);
}
