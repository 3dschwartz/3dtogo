import * as THREE from 'three';
import {EditMesh} from './editmesh.js';
// Boolsche Operation (BSP-CSG): A mit B vereinigen, abziehen oder schneiden. Beide Netze sollten geschlossen sein.
// a, b: {v,f} im selben Koordinatensystem; Ergebnis ist ein neues EditMesh.
const E=1e-5,V3=THREE.Vector3;
const plane=p=>{const n=new V3();
  p.forEach((a,i)=>{const b=p[(i+1)%p.length]; n.x+=(a.y-b.y)*(a.z+b.z); n.y+=(a.z-b.z)*(a.x+b.x); n.z+=(a.x-b.x)*(a.y+b.y);});
  n.normalize(); return {n,w:n.dot(p[0])};};
const convex=(p,n)=>p.every((a,i)=>{const b=p[(i+1)%p.length],c=p[(i+2)%p.length];
  return new V3().subVectors(b,a).cross(new V3().subVectors(c,b)).dot(n)>-1e-9;});
const poly=(p,pl=plane(p))=>({p,n:pl.n,w:pl.w});
function polys(m){
  return m.f.flatMap(f=>{
    const p=f.map(i=>new V3(...m.v[i])),q=poly(p);
    if(!q.n.lengthSq()) return [];
    if(p.every(x=>Math.abs(q.n.dot(x)-q.w)<E)&&convex(p,q.n)) return [q];
    // konkave oder gewölbte Flächen in Dreiecke zerlegen
    const r=new THREE.Quaternion().setFromUnitVectors(q.n,new V3(0,0,1));
    const c=p.map(x=>{const y=x.clone().applyQuaternion(r); return new THREE.Vector2(y.x,y.y);});
    return THREE.ShapeUtils.triangulateShape(c,[]).map(t=>{if(THREE.ShapeUtils.area(t.map(i=>c[i]))<0) t.reverse(); return poly(t.map(i=>p[i]));}).filter(t=>t.n.lengthSq());
  });
}
const flip=q=>({p:[...q.p].reverse(),n:q.n.clone().negate(),w:-q.w});
function split(s,q,cf,cb,f,b){
  const d=q.p.map(x=>s.n.dot(x)-s.w),t=d.map(x=>x<-E?2:x>E?1:0),all=t.reduce((a,x)=>a|x,0);
  if(!all) (s.n.dot(q.n)>0?cf:cb).push(q);
  else if(all===1) f.push(q);
  else if(all===2) b.push(q);
  else{
    const F=[],B=[];
    q.p.forEach((a,i)=>{
      const j=(i+1)%q.p.length;
      if(t[i]!==2) F.push(a);
      if(t[i]!==1) B.push(a);
      if((t[i]|t[j])===3){const x=a.clone().lerp(q.p[j],d[i]/(d[i]-d[j])); F.push(x); B.push(x);}
    });
    if(F.length>2) f.push({p:F,n:q.n,w:q.w});
    if(B.length>2) b.push({p:B,n:q.n,w:q.w});
  }
}
class Node{
  constructor(l){this.s=null; this.front=null; this.back=null; this.q=[]; if(l) this.build(l);}
  build(l){
    if(!l.length) return;
    this.s||=l[0];
    const f=[],b=[];
    l.forEach(q=>split(this.s,q,this.q,this.q,f,b));
    if(f.length) (this.front||=new Node()).build(f);
    if(b.length) (this.back||=new Node()).build(b);
  }
  invert(){
    this.q=this.q.map(flip); if(this.s) this.s=flip(this.s);
    this.front?.invert(); this.back?.invert(); [this.front,this.back]=[this.back,this.front];
  }
  clip(l){
    if(!this.s) return [...l];
    let f=[],b=[];
    l.forEach(q=>split(this.s,q,f,b,f,b));
    if(this.front) f=this.front.clip(f);
    b=this.back?this.back.clip(b):[];
    return f.concat(b);
  }
  clipTo(o){this.q=o.clip(this.q); this.front?.clipTo(o); this.back?.clipTo(o);}
  all(){return this.q.concat(this.front?.all()||[],this.back?.all()||[]);}
}
// Punkte verschweißen, T-Stöße schließen, ebene Teilstücke wieder zu konvexen Flächen zusammenfügen
function toMesh(list){
  const P=[],ids=new Map();
  const id=x=>{const k=x.toArray().map(c=>Math.round(c/(E*4))).join(); if(!ids.has(k)){ids.set(k,P.length); P.push(x);} return ids.get(k);};
  let F=list.map(q=>({i:q.p.map(id).filter((v,k,a)=>v!==a[(k+1)%a.length]),n:q.n,w:q.w})).filter(f=>f.i.length>2);
  const line=new THREE.Line3(),c=new V3();
  F.forEach(f=>{f.i=f.i.flatMap((a,k)=>{
    const b=f.i[(k+1)%f.i.length]; line.set(P[a],P[b]);
    const on=[];
    P.forEach((x,j)=>{if(j===a||j===b) return; const u=line.closestPointToPointParameter(x,true); if(u>0&&u<1&&line.at(u,c).distanceTo(x)<E*4) on.push([u,j]);});
    return [a,...on.sort((p,q)=>p[0]-q[0]).map(p=>p[1])];
  });});
  for(let again=true;again;){
    again=false;
    const edge=new Map();
    F.forEach(f=>f.i.forEach((a,k)=>edge.set(a+'_'+f.i[(k+1)%f.i.length],f)));
    for(const [key,f] of edge){
      const [a,b]=key.split('_').map(Number),g=edge.get(b+'_'+a);
      if(!g||g===f||f.dead||g.dead||f.n.dot(g.n)<.99999||Math.abs(f.w-g.w)>E*4) continue;
      const from=(x,s)=>{const k=x.i.indexOf(s); return [...x.i.slice(k),...x.i.slice(0,k)];};
      const m=[...from(f,b),...from(g,a).slice(1,-1)];
      if(new Set(m).size!==m.length||!convex(m.map(i=>P[i]),f.n)) continue;
      f.dead=g.dead=true; F.push({i:m,n:f.n,w:f.w}); again=true;
    }
    F=F.filter(f=>!f.dead);
  }
  // Punkte entfernen, die in allen Flächen nur mitten auf einer geraden Kante liegen
  const keep=new Set();
  F.forEach(f=>f.i.forEach((b,k)=>{
    const L=f.i.length,u=new V3().subVectors(P[b],P[f.i[(k+L-1)%L]]),v=new V3().subVectors(P[f.i[(k+1)%L]],P[b]);
    if(u.normalize().cross(v.normalize()).length()>1e-4) keep.add(b);
  }));
  const map=new Map(),v=[];
  const f=F.map(x=>x.i.filter(i=>keep.has(i)).map(i=>{if(!map.has(i)){map.set(i,v.length); v.push(P[i].toArray());} return map.get(i);})).filter(x=>x.length>2);
  return new EditMesh(v,f);
}
export function boolean(ma,mb,op){
  const a=new Node(polys(ma)),b=new Node(polys(mb));
  if(!a.s||!b.s) return new EditMesh(ma.v,ma.f,ma.edges);
  if(op==='union'){a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all());}
  else{
    // Differenz = ¬(¬A ∪ B), Schnitt = ¬(¬A ∪ ¬B)
    a.invert(); if(op==='intersect') b.invert();
    a.clipTo(b); b.clipTo(a); b.invert(); b.clipTo(a); b.invert(); a.build(b.all()); a.invert();
  }
  return toMesh(a.all());
}
