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

// Punkte verbinden (Blender J, "Vertex Connect Path"): die gewählten Punkte werden in Auswahlreihenfolge paarweise verbunden.
// Teilen zwei Punkte eine Fläche, wird sie durch eine Kante zerschnitten. Sonst läuft der Schnitt gerade (in der aktuellen Ansicht)
// quer durch die dazwischen liegenden Flächen: an jeder gekreuzten Kante entsteht ein neuer Punkt, jede Fläche wird zerschnitten.
const sub2=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cr=(a,b)=>a[0]*b[1]-a[1]*b[0];
const adj=(f,x,y)=>{const d=Math.abs(f.indexOf(x)-f.indexOf(y)); return d===1||d===f.length-1;};
function splitFace(F,E,fi,x,y,newE){
  const f=F[fi],n=f.length,ia=f.indexOf(x),ib=f.indexOf(y),f1=[],f2=[];
  for(let i=ia;;i=(i+1)%n){f1.push(f[i]); if(i===ib) break;}
  for(let i=ib;;i=(i+1)%n){f2.push(f[i]); if(i===ia) break;}
  F[fi]=f1; F.push(f2); E.push([Math.min(x,y),Math.max(x,y)]); newE.add(key(x,y));
}
// view: {R,U,fwd} = Bildschirm-rechts, Bildschirm-oben und Blickrichtung (Objektkoordinaten); nur der Kamera zugewandte Flächen zählen
function cutPath(em,a,b,view,newV,newE){
  const V=em.v.map(p=>[...p]),F=em.f.map(f=>[...f]),E=em.e.map(x=>[...x]),tmpV=[],tmpE=new Set();
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
  const P=i=>[dot(V[i],view.R),dot(V[i],view.U)];
  const front=f=>{
    const n=[0,0,0];
    f.forEach((p,i)=>{const A=V[p],B=V[f[(i+1)%f.length]]; n[0]+=(A[1]-B[1])*(A[2]+B[2]); n[1]+=(A[2]-B[2])*(A[0]+B[0]); n[2]+=(A[0]-B[0])*(A[1]+B[1]);});
    return dot(n,view.fwd)<0;
  };
  const TAU=2*Math.PI,ang=v=>Math.atan2(v[1],v[0]),md=x=>((x%TAU)+TAU)%TAU;
  let cur=a;
  for(let guard=0;cur!==b&&guard<256;guard++){
    const pc=P(cur),d=sub2(P(b),pc);
    let fi=-1;   // Fläche, in deren Winkel bei cur die Richtung zu b liegt
    for(let i=0;i<F.length&&fi<0;i++){
      const f=F[i],ic=f.indexOf(cur); if(ic<0||!front(f)) continue;
      const n=f.length,dn=sub2(P(f[(ic+1)%n]),pc),dp=sub2(P(f[(ic+n-1)%n]),pc);
      const inter=md(ang(dp)-ang(dn)),rel=md(ang(d)-ang(dn));
      if(rel>1e-9&&rel<inter-1e-9) fi=i;
    }
    if(fi<0) return false;
    const f=F[fi];
    if(f.includes(b)){ if(!adj(f,cur,b)) splitFace(F,E,fi,cur,b,tmpE); cur=b; break; }
    let best=null;   // Austrittskante: erster Schnitt des Strahls mit einer Kante, die cur nicht berührt
    for(let i=0;i<f.length;i++){
      const p=f[i],q=f[(i+1)%f.length]; if(p===cur||q===cur) continue;
      const pp=P(p),eq=sub2(P(q),pp),den=cr(d,eq); if(Math.abs(den)<1e-12) continue;
      const pq=sub2(pp,pc),t=cr(pq,eq)/den,s=cr(pq,d)/den;
      if(t>1e-9&&s>=-1e-9&&s<=1+1e-9&&(!best||t<best.t)) best={p,q,s,t};
    }
    if(!best) return false;
    let w;
    if(best.s<1e-6) w=best.p; else if(best.s>1-1e-6) w=best.q;
    else{
      w=V.length; V.push(V[best.p].map((x,k)=>x+(V[best.q][k]-x)*best.s)); tmpV.push(w);
      F.forEach(g=>{for(let i=0;i<g.length;i++){const x=g[i],y=g[(i+1)%g.length]; if((x===best.p&&y===best.q)||(x===best.q&&y===best.p)){g.splice(i+1,0,w); break;}}});
      const k=E.findIndex(x=>(x[0]===best.p&&x[1]===best.q)||(x[0]===best.q&&x[1]===best.p));
      if(k>=0) E.splice(k,1,[Math.min(best.p,w),Math.max(best.p,w)],[Math.min(w,best.q),Math.max(w,best.q)]);
    }
    if(!adj(F[fi],cur,w)) splitFace(F,E,fi,cur,w,tmpE);
    cur=w;
  }
  if(cur!==b) return false;
  em.set(V,F,E); tmpV.forEach(v=>newV.add(v)); tmpE.forEach(k=>newE.add(k)); return true;
}
export function connect(em,S,view){
  const order=[...S.v]; if(order.length<2) return null;
  const newV=new Set(),newE=new Set(); let did=false;
  for(let k=0;k<order.length-1;k++){
    const a=order[k],b=order[k+1]; if(a===b) continue;
    if(new Set(em.e.map(eq)).has(key(a,b))) continue;
    const fi=em.f.findIndex(f=>{const ia=f.indexOf(a),ib=f.indexOf(b); if(ia<0||ib<0) return false; const d=Math.abs(ia-ib); return d>1&&d<f.length-1;});
    if(fi>=0){splitFace(em.f,em.e,fi,a,b,newE); did=true;}
    else if(view&&cutPath(em,a,b,view,newV,newE)) did=true;
  }
  return did?{v:new Set([...S.v,...newV]),e:new Set([...S.e,...newE]),f:new Set(S.f)}:null;
}
