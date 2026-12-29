import {key} from './editmesh.js';
import {extrude} from './meshops.js';
// Inset Faces (I) und Loop Cut (Strg+R). Rückgabe wie in meshops: neue Auswahl oder null.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1; return a.map(x=>x/l);};
const normal=(V,f)=>unit(f.reduce((n,a,i)=>{const A=V[a],B=V[f[(i+1)%f.length]]; return [n[0]+(A[1]-B[1])*(A[2]+B[2]),n[1]+(A[2]-B[2])*(A[0]+B[0]),n[2]+(A[0]-B[0])*(A[1]+B[1])];},[0,0,0]));

// gewählte Flächenregion um die Breite t (Objektkoordinaten) nach innen versetzen
export function inset(em,S,t){
  const fk=f=>f.map((a,i)=>[a,f[(i+1)%f.length]]),cnt=new Map();
  S.f.forEach(i=>fk(em.f[i]).forEach(([a,b])=>cnt.set(key(a,b),(cnt.get(key(a,b))||0)+1)));
  const dirs=new Map(); let max=Infinity;
  S.f.forEach(i=>{const n=normal(em.v,em.f[i]); fk(em.f[i]).forEach(([a,b])=>{
    if(cnt.get(key(a,b))!==1) return;
    const d=sub(em.v[b],em.v[a]),inw=unit(cross(n,d)); max=Math.min(max,Math.hypot(...d)*.49);
    [a,b].forEach(j=>{if(!dirs.has(j)) dirs.set(j,[]); dirs.get(j).push(inw);});
  });});
  const sides=[...cnt.values()].filter(c=>c===1).length;
  const res=sides&&extrude(em,S); if(!res) return null;
  const w=Math.max(0,Math.min(t,max));
  em.f.slice(-sides).forEach(([a,,,n])=>{
    const L=dirs.get(a),sum=[0,1,2].map(k=>L.reduce((s,d)=>s+d[k],0));
    const den=L.length===2?Math.max(.1,1+dot(L[0],L[1])):L.length;
    em.v[n]=em.v[a].map((x,k)=>x+sum[k]/den*w);
  });
  return res;
}

// Schnittring ab Kante [a,b] durch alle anschließenden Vierecke; pos (0..1) = Lage von a nach b
export function loopCut(em,[a,b],pos){
  const ring=new Map([[key(a,b),[a,b]]]),quads=new Map(),queue=[[a,b]];
  while(queue.length){
    const [p,q]=queue.pop();
    em.f.forEach((f,fi)=>{
      if(f.length!==4||quads.has(fi)) return;
      const i=f.findIndex((x,k)=>key(x,f[(k+1)%4])===key(p,q)); if(i<0) return;
      quads.set(fi,i);
      const o=f[i]===p?[f[(i+3)%4],f[(i+2)%4]]:[f[(i+2)%4],f[(i+3)%4]],k=key(...o);
      if(!ring.has(k)){ring.set(k,o); queue.push(o);}
    });
  }
  if(!quads.size) return null;
  const mid=new Map();
  ring.forEach(([p,q],k)=>{mid.set(k,em.v.length); em.v.push(em.v[p].map((x,j)=>x+(em.v[q][j]-x)*pos));});
  const E=[],selE=new Set(),add=(x,y)=>E.push([Math.min(x,y),Math.max(x,y)]);
  em.e.forEach(([x,y])=>{const m=mid.get(key(x,y)); if(m===undefined) add(x,y); else {add(x,m); add(m,y);}});
  const extra=[];
  em.f.forEach((f,fi)=>{
    if(quads.has(fi)){
      const i=quads.get(fi),g=[0,1,2,3].map(k=>f[(i+k)%4]),m=mid.get(key(g[0],g[1])),n=mid.get(key(g[2],g[3]));
      em.f[fi]=[m,g[1],g[2],n]; extra.push([n,g[3],g[0],m]); add(m,n); selE.add(key(m,n));
    }else em.f[fi]=f.flatMap((x,k)=>{const m=mid.get(key(x,f[(k+1)%f.length])); return m===undefined?[x]:[x,m];});
  });
  em.f.push(...extra); em.e=E;
  return {v:new Set(mid.values()),e:selE,f:new Set()};
}
