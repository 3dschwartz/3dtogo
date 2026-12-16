import {key} from './editmesh.js';
// Netzoperationen auf dem Edit-Mesh (em) mit der Auswahl S={v,e,f}. Rückgabe: neue Auswahl oder null (nichts geändert).
const fk=f=>f.map((a,i)=>key(a,f[(i+1)%f.length]));
const un=k=>k.split('_').map(Number);
const eq=x=>key(x[0],x[1]);
const mp=(p,q)=>p.map((x,i)=>(x+q[i])/2);
const avg=P=>P[0].map((_,i)=>P.reduce((s,p)=>s+p[i],0)/P.length);

// Extrudieren (wie Blender: Flächen → Region mit Seitenflächen, Kanten → Kante + Fläche, Punkte → Punkt + Kante)
export function extrude(em,S){
  if(S.f.size){
    const faces=[...S.f],cnt=new Map(),V=new Set(),B=new Set(),side=[];
    faces.forEach(i=>{fk(em.f[i]).forEach(k=>cnt.set(k,(cnt.get(k)||0)+1)); em.f[i].forEach(j=>V.add(j));});
    faces.forEach(i=>{const f=em.f[i]; f.forEach((a,k)=>{const b=f[(k+1)%f.length]; if(cnt.get(key(a,b))===1){B.add(a);B.add(b);side.push([a,b]);}});});
    if(!side.length) return null;
    const map=new Map();
    V.forEach(j=>{if(B.has(j)){map.set(j,em.v.length); em.v.push([...em.v[j]]);} else map.set(j,j);});   // innere Punkte wandern mit
    side.forEach(([a,b])=>em.f.push([a,b,map.get(b),map.get(a)]));
    faces.forEach(i=>{em.f[i]=em.f[i].map(j=>map.get(j));});
    const used=new Set(); em.f.forEach((f,i)=>{if(!S.f.has(i)) fk(f).forEach(k=>used.add(k));});
    const drop=new Set([...cnt].filter(([k,c])=>c>1&&!used.has(k)).map(([k])=>k));   // alte innere Kanten entfallen
    em.e=em.e.filter(x=>!drop.has(eq(x)));
    const have=new Set(em.e.map(eq)),capE=new Set();
    const add=(a,b)=>{const k=key(a,b); if(!have.has(k)){have.add(k); em.e.push([Math.min(a,b),Math.max(a,b)]);}};
    faces.forEach(i=>fk(em.f[i]).forEach(k=>{capE.add(k); const [a,b]=un(k); add(a,b);}));
    B.forEach(j=>add(j,map.get(j)));
    return {v:new Set([...V].map(j=>map.get(j))),e:capE,f:new Set(S.f)};
  }
  if(S.e.size){
    const E=[...S.e].map(un),map=new Map(),ne=new Set();
    E.forEach(([a,b])=>[a,b].forEach(j=>{if(!map.has(j)){map.set(j,em.v.length); em.v.push([...em.v[j]]);}}));
    const have=new Set(em.e.map(eq));
    const add=(a,b)=>{const k=key(a,b); if(!have.has(k)){have.add(k); em.e.push([Math.min(a,b),Math.max(a,b)]);}};
    E.forEach(([a,b])=>{em.f.push([a,b,map.get(b),map.get(a)]); add(map.get(a),map.get(b)); ne.add(key(map.get(a),map.get(b)));});
    map.forEach((n,j)=>add(j,n));
    return {v:new Set(map.values()),e:ne,f:new Set()};
  }
  if(S.v.size){
    const nv=new Set();
    [...S.v].forEach(j=>{const n=em.v.length; em.v.push([...em.v[j]]); em.e.push([j,n]); nv.add(n);});
    return {v:nv,e:new Set(),f:new Set()};
  }
  return null;
}

// Unterteilen (1 Schnitt): gewählte Kanten werden halbiert; Flächen, deren Kanten alle gewählt sind, werden
// in Vierecke (Dreiecke → 4 Dreiecke) zerlegt, übrige Nachbarflächen erhalten den Mittelpunkt in ihrem Umriss.
export function subdivide(em,S){
  const split=new Set(S.e); if(!split.size) return null;
  const mid=new Map();
  split.forEach(k=>{const [a,b]=un(k); mid.set(k,em.v.length); em.v.push(mp(em.v[a],em.v[b]));});
  const nf=[],selF=new Set(),selV=new Set(S.v);
  mid.forEach(m=>selV.add(m));
  em.f.forEach(f=>{
    const n=f.length,ks=fk(f);
    if(ks.every(k=>split.has(k))){
      const M=ks.map(k=>mid.get(k)),push=x=>{selF.add(nf.length); nf.push(x);};
      if(n===3){push([f[0],M[0],M[2]]); push([M[0],f[1],M[1]]); push([M[2],M[1],f[2]]); push([M[0],M[1],M[2]]);}
      else{const c=em.v.length; em.v.push(avg(f.map(j=>em.v[j]))); selV.add(c); f.forEach((a,i)=>push([a,M[i],c,M[(i+n-1)%n]]));}
    }else{
      const loop=[]; f.forEach((a,i)=>{loop.push(a); if(split.has(ks[i])) loop.push(mid.get(ks[i]));}); nf.push(loop);
    }
  });
  const seen=new Set(),ne=[],selE=new Set();
  const addE=(a,b)=>{const k=key(a,b); if(!seen.has(k)){seen.add(k); ne.push([Math.min(a,b),Math.max(a,b)]);}};
  em.e.forEach(([a,b])=>{
    const m=mid.get(key(a,b));
    if(m===undefined) addE(a,b); else {addE(a,m); addE(m,b); selE.add(key(a,m)); selE.add(key(m,b));}
  });
  nf.forEach(f=>fk(f).forEach(k=>{const [a,b]=un(k); addE(a,b);}));
  selF.forEach(i=>fk(nf[i]).forEach(k=>selE.add(k)));
  em.f=nf; em.e=ne;
  return {v:selV,e:selE,f:selF};
}
