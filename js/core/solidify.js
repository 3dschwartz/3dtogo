import {EditMesh,key} from './editmesh.js';
// Solidify-Modifikator: liefert ein neues Netz (Schale + Rand), das Grundnetz bleibt unverändert.
// off wie Blenders Offset: -1 nach innen, 0 mittig, 1 nach außen (bezogen auf die Flächennormalen).
export function solidify(em,{t,off}){
  if(!t||!em.f.length) return em;
  const fn=em.f.map(f=>{
    const n=[0,0,0];
    f.forEach((a,i)=>{const p=em.v[a],q=em.v[f[(i+1)%f.length]];
      n[0]+=(p[1]-q[1])*(p[2]+q[2]); n[1]+=(p[2]-q[2])*(p[0]+q[0]); n[2]+=(p[0]-q[0])*(p[1]+q[1]);});
    const l=Math.hypot(...n)||1; return n.map(x=>x/l);
  });
  const vf=em.v.map(()=>[]); em.f.forEach((f,i)=>f.forEach(j=>vf[j].push(fn[i])));
  // Punktnormale mit Ausgleich, damit die Wandstärke auch an Ecken stimmt (begrenzt bei sehr spitzen Winkeln)
  const vn=vf.map(N=>{
    const s=[0,1,2].map(k=>N.reduce((a,n)=>a+n[k],0)),l=Math.hypot(...s)||1,u=s.map(x=>x/l);
    const c=N.reduce((a,n)=>a+n[0]*u[0]+n[1]*u[1]+n[2]*u[2],0)/(N.length||1);
    return u.map(x=>x/Math.max(c,.25));
  });
  const n=em.v.length,hi=t*(off+1)/2,lo=hi-t;
  const at=d=>em.v.map((p,i)=>p.map((x,k)=>x+vn[i][k]*d));
  const v=[...at(hi),...at(lo)];
  const f=[...em.f.map(x=>[...x]),...em.f.map(x=>x.map(i=>i+n).reverse())];
  const cnt=new Map();
  em.f.forEach(x=>x.forEach((a,i)=>{const k=key(a,x[(i+1)%x.length]); cnt.set(k,(cnt.get(k)||0)+1);}));
  em.f.forEach(x=>x.forEach((a,i)=>{const b=x[(i+1)%x.length]; if(cnt.get(key(a,b))===1) f.push([b,a,a+n,b+n]);}));
  return new EditMesh(v,f);
}
