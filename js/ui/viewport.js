import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {state,set,on} from '../core/state.js';
import {cube,key} from '../core/editmesh.js';
import {history,actions} from '../core/commands.js';

const IDLE=[.1,.1,.1],SEL=[1,.65,0];
// Achsen wie in Blender (Z oben, Y = Tiefe), abgebildet auf Three.js (Y oben): X→X, Y→-Z, Z→Y
const AX=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0)];
const toB=a=>a&&[a[0]+0,-a[2]+0,a[1]];
const buf=(p,c)=>{const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  if(c) g.setAttribute('color',new THREE.Float32BufferAttribute(c,3)); return g;};

export function mountViewport(el){
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  const dom=renderer.domElement; el.appendChild(dom);

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x3d3d3d);
  const cam=new THREE.PerspectiveCamera(40,1,.1,500); cam.position.set(6,5,7);
  scene.add(new THREE.GridHelper(20,20,0x808080,0x4a4a4a));

  const studio=new THREE.Group();
  studio.add(new THREE.HemisphereLight(0xffffff,0x444444,1.6));
  const head=new THREE.DirectionalLight(0xffffff,1.2); head.position.set(4,8,5); studio.add(head);
  scene.add(studio);
  const lit=new THREE.Group();
  lit.add(new THREE.AmbientLight(0xffffff,.3));
  const sun=new THREE.DirectionalLight(0xfff2dd,3); sun.position.set(-4,8,3); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:30});
  sun.shadow.mapSize.set(1024,1024); sun.shadow.normalBias=.02; lit.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.4}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; lit.add(floor);
  scene.add(lit);

  // Objekt + Edit-Mesh
  const em=cube(1);
  const po={polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,side:THREE.DoubleSide};
  const mat=new THREE.MeshStandardMaterial({color:0xc8c8c8,roughness:.7,...po});
  const solid=new THREE.MeshStandardMaterial({color:0xbfbfbf,roughness:.8,...po});
  // Flächenausrichtung: blau = Vorderseite, rot = Rückseite (zeigt, wohin die Normalen weisen)
  const orient=new THREE.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'void main(){gl_FragColor=gl_FrontFacing?vec4(.15,.35,.95,1.):vec4(.9,.15,.15,1.);}',
    side:THREE.DoubleSide,...po});
  const obj=new THREE.Mesh(em.geometry(),mat);
  obj.position.y=.5; obj.castShadow=obj.receiveShadow=true; scene.add(obj);

  const mk=c=>{const l=new THREE.LineSegments(buf([]),new THREE.LineBasicMaterial({color:c})); obj.add(l); return l;};
  const outline=mk(0xffa500), wire=mk(0xdddddd), nlines=mk(0x00e5ff);
  const coarse=matchMedia('(pointer:coarse)').matches;
  const lines=new THREE.LineSegments(buf([],[]),new THREE.LineBasicMaterial({vertexColors:true}));
  const pts=new THREE.Points(buf([],[]),new THREE.PointsMaterial({vertexColors:true,size:coarse?11:7,sizeAttenuation:false}));
  const fsel=new THREE.Mesh(buf([]),new THREE.MeshBasicMaterial({color:0xffa500,transparent:true,opacity:.4,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const ov=new THREE.Group(); ov.add(lines,pts,fsel); obj.add(ov);

  // Verschieben-Gizmo (Achsenpfeile)
  const gz=new THREE.Group(); const hr=coarse?.12:.06;   // sichtbar sehr dünn, Trefferfläche (unsichtbar) größer
  [0xe5473a,0x6dbb3a,0x3a7be5].forEach((c,i)=>{
    const m=new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true});
    const g=new THREE.Group();
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.88,6),m); sh.position.y=.44;
    const co=new THREE.Mesh(new THREE.ConeGeometry(.035,.14,10),m); co.position.y=.95;
    const hit=new THREE.Mesh(new THREE.CylinderGeometry(hr,hr,1,6),new THREE.MeshBasicMaterial({visible:false})); hit.position.y=.5;
    sh.userData.axis=co.userData.axis=hit.userData.axis=i; sh.renderOrder=co.renderOrder=999;
    g.add(sh,co,hit); g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),AX[i]); gz.add(g);
  });
  gz.visible=false; scene.add(gz);

  // Normalen-Striche: je Fläche vom Mittelpunkt in Normalenrichtung (Newell-Verfahren)
  const normalLines=()=>{
    const out=[];
    em.f.forEach(f=>{
      const c=[0,0,0],n=[0,0,0];
      f.forEach((a,i)=>{
        const p=em.v[a],q=em.v[f[(i+1)%f.length]];
        for(let k=0;k<3;k++) c[k]+=p[k]/f.length;
        n[0]+=(p[1]-q[1])*(p[2]+q[2]); n[1]+=(p[2]-q[2])*(p[0]+q[0]); n[2]+=(p[0]-q[0])*(p[1]+q[1]);
      });
      const l=Math.hypot(n[0],n[1],n[2])||1;
      out.push(...c,c[0]+n[0]/l*.25,c[1]+n[1]/l*.25,c[2]+n[2]/l*.25);
    });
    return out;
  };
  const medianOf=()=>{const c=new THREE.Vector3(); S.v.forEach(i=>c.add(new THREE.Vector3(...em.v[i]))); return c.divideScalar(S.v.size).add(obj.position).toArray();};
  // Mesh neu aufbauen
  function rebuildGeo(){
    obj.geometry.dispose(); obj.geometry=em.geometry();
    const ep=em.edges.flatMap(([a,b])=>[...em.v[a],...em.v[b]]);
    [outline,wire].forEach(l=>{l.geometry.dispose(); l.geometry=buf(ep);});
    nlines.geometry.dispose(); nlines.geometry=buf(normalLines());
  }
  const changed=()=>{rebuildGeo(); set({tick:performance.now()});};

  // Auswahl: S.v/S.e/S.f; die Mengen der anderen Modi werden daraus abgeleitet
  const S={v:new Set(),e:new Set(),f:new Set()};
  const clearSel=()=>{S.v.clear();S.e.clear();S.f.clear();};
  const fe=f=>f.map((a,i)=>key(a,f[(i+1)%f.length]));
  function flush(){
    if(state.sel==='vertex'){
      S.e=new Set(em.edges.map(([a,b])=>key(a,b)).filter(k=>k.split('_').every(i=>S.v.has(+i))));
      S.f=new Set(em.f.map((_,i)=>i).filter(i=>em.f[i].every(j=>S.v.has(j))));
    }else if(state.sel==='edge'){
      S.v=new Set([...S.e].flatMap(k=>k.split('_').map(Number)));
      S.f=new Set(em.f.map((_,i)=>i).filter(i=>fe(em.f[i]).every(k=>S.e.has(k))));
    }else{
      S.v=new Set(); S.e=new Set();
      S.f.forEach(i=>{em.f[i].forEach(j=>S.v.add(j)); fe(em.f[i]).forEach(k=>S.e.add(k));});
    }
  }
  function refresh(){
    const V=em.v,lp=[],lc=[],pc=[],fp=[];
    em.edges.forEach(([a,b])=>{lp.push(...V[a],...V[b]); const c=S.e.has(key(a,b))?SEL:IDLE; lc.push(...c,...c);});
    V.forEach((_,i)=>pc.push(...(S.v.has(i)?SEL:IDLE)));
    S.f.forEach(i=>{const f=em.f[i]; for(let k=1;k<f.length-1;k++) fp.push(...V[f[0]],...V[f[k]],...V[f[k+1]]);});
    [[lines,lp,lc],[pts,V.flat(),pc],[fsel,fp]].forEach(([o,p,c])=>{o.geometry.dispose(); o.geometry=buf(p,c);});
  }
  function sync(){
    const edit=state.mode==='edit', light=state.shade==='licht';
    flush(); refresh();
    ov.visible=edit; pts.visible=state.sel==='vertex';
    outline.visible=!edit&&state.selObj; wire.visible=state.shade==='wire';
    studio.visible=!light; lit.visible=light;
    const nm=state.shade==='normal';
    obj.material=nm?orient:(state.shade==='solid'||state.shade==='wire')?solid:mat;
    obj.material.visible=state.shade!=='wire'; nlines.visible=nm;
    state.counts={v:S.v.size,e:S.e.size,f:S.f.size,tv:em.v.length,te:em.edges.length,tf:em.f.length};
    gz.visible=state.tool==='move'&&(edit?S.v.size>0:state.selObj);
    state.median=toB(edit?(S.v.size?medianOf():null):(state.selObj?obj.position.toArray():null));   // Blender-Koordinaten
    if(gz.visible){
      if(edit){const c=new THREE.Vector3(); S.v.forEach(i=>c.add(new THREE.Vector3(...em.v[i]))); gz.position.copy(c.divideScalar(S.v.size).add(obj.position));}
      else gz.position.copy(obj.position);
    }
  }
  on(sync); sync(); rebuildGeo(); sync();

  // Löschen und Fläche erzeugen (Mesh hat eigene Kantenliste, lose Punkte/Kanten sind möglich)
  const snap=()=>({v:em.v.map(p=>[...p]),f:em.f.map(f=>[...f]),e:em.edges.map(x=>[...x])});
  const restore=s=>{em.set(s.v.map(p=>[...p]),s.f.map(f=>[...f]),s.e.map(x=>[...x])); clearSel(); changed();};
  const record=(fn,keep)=>{
    const before=snap(); fn(); const after=snap();
    if(!keep) clearSel(); changed();
    history.push({undo:()=>restore(before),redo:()=>restore(after)});
  };
  const doDelete=kind=>{
    if(state.mode!=='edit') return;
    const n=kind==='vert'?S.v.size:kind==='edge'?S.e.size:S.f.size;
    if(n) record(()=>em.delete(kind,S));
  };
  actions.del=()=>doDelete(state.sel==='vertex'?'vert':state.sel==='edge'?'edge':'onlyfaces');
  actions.delMenu=doDelete;
  actions.makeFace=()=>{
    if(state.mode!=='edit'||S.v.size<3) return;
    const idx=[...S.v];
    if(em.f.some(f=>f.length===idx.length&&f.every(j=>S.v.has(j)))) return;
    const P=idx.map(i=>new THREE.Vector3(...em.v[i]));
    const c=P.reduce((a,p)=>a.add(p),new THREE.Vector3()).divideScalar(P.length);
    const u=P[0].clone().sub(c); let n=new THREE.Vector3();
    P.forEach(p=>{const x=u.clone().cross(p.clone().sub(c)); if(x.lengthSq()>n.lengthSq()) n=x;});
    if(n.lengthSq()<1e-12) return;
    n.normalize();
    if(n.dot(cam.position.clone().sub(c.clone().add(obj.position)))<0) n.negate();   // Vorderseite zur Kamera
    const v=u.clone().normalize(),w=n.clone().cross(v);
    const order=idx.map((i,k)=>{const d=P[k].clone().sub(c); return {i,a:Math.atan2(d.dot(w),d.dot(v))};})
      .sort((a,b)=>a.a-b.a).map(o=>o.i);
    record(()=>{
      em.f.push(order);
      const have=new Set(em.edges.map(([a,b])=>key(a,b)));
      order.forEach((a,k)=>{const b=order[(k+1)%order.length]; if(!have.has(key(a,b))){em.e.push([Math.min(a,b),Math.max(a,b)]); have.add(key(a,b));}});
    },true);
  };
  actions.makeEdge=()=>{   // verbindet die gewählten Punkte der Reihe nach (Auswahlreihenfolge)
    if(state.mode!=='edit'||S.v.size<2) return;
    const idx=[...S.v],have=new Set(em.edges.map(([a,b])=>key(a,b))),add=[];
    for(let k=0;k<idx.length-1;k++){
      const a=idx[k],b=idx[k+1],kk=key(a,b);
      if(!have.has(kk)){have.add(kk); add.push([Math.min(a,b),Math.max(a,b)]);}
    }
    if(add.length) record(()=>add.forEach(x=>em.e.push(x)),true);
  };
  actions.setMedian=(axis,val)=>{   // Zahleneingabe: Auswahlmittelpunkt auf Weltkoordinate setzen
    const m=state.median; if(!m||!Number.isFinite(val)) return;
    actions.moveBy(axis,val-m[axis]);
  };
  actions.moveBy=(axis,t)=>{   // Verschieben um einen Betrag (Meter) entlang einer Weltachse
    if(!state.median||!Number.isFinite(t)||Math.abs(t)<1e-9) return;
    const a=AX[axis],idx=state.mode==='edit'?[...S.v]:null;
    shift(idx,a,t); history.push({undo:()=>shift(idx,a,-t),redo:()=>shift(idx,a,t)});
  };
  actions.undo=()=>history.undo();
  actions.redo=()=>history.redo();

  // Verschieben entlang einer Achse
  const shift=(idx,a,t)=>{
    if(idx) idx.forEach(i=>{for(let j=0;j<3;j++) em.v[i][j]+=a.getComponent(j)*t;});
    else obj.position.addScaledVector(a,t);
    idx?changed():set({tick:performance.now()});
  };
  let drag=null;
  const endDrag=()=>{
    if(!drag) return;
    controls.enabled=true; const d=drag; drag=null;
    if(Math.abs(d.total)>1e-6){const a=AX[d.axis],t=d.total,idx=d.idx; history.push({undo:()=>shift(idx,a,-t),redo:()=>shift(idx,a,t)});}
  };

  // Klick/Tippen (kein Ziehen, keine Mehrfingergeste)
  const rc=new THREE.Raycaster();
  let down=null;
  dom.addEventListener('pointerdown',e=>{
    down=(e.isPrimary&&e.button===0)?{x:e.clientX,y:e.clientY,t:performance.now()}:null;
    if(!down||!gz.visible) return;
    const r=dom.getBoundingClientRect();
    rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
    gz.updateMatrixWorld(true);
    const h=rc.intersectObject(gz,true)[0]; if(!h) return;
    down=null; controls.enabled=false; dom.setPointerCapture(e.pointerId);
    const edit=state.mode==='edit', idx=edit?[...S.v]:null;
    drag={axis:h.object.userData.axis,x:e.clientX,y:e.clientY,idx,orig:edit?idx.map(i=>[...em.v[i]]):obj.position.clone(),total:0,c:gz.position.clone()};
  });
  dom.addEventListener('pointermove',e=>{
    if(!drag) return;
    const r=dom.getBoundingClientRect(),a=AX[drag.axis];
    const P=w=>{const q=w.clone().project(cam); return [(q.x+1)/2*r.width,(1-q.y)/2*r.height];};
    const s0=P(drag.c),s1=P(drag.c.clone().add(a)),sx=s1[0]-s0[0],sy=s1[1]-s0[1];
    const t=((e.clientX-drag.x)*sx+(e.clientY-drag.y)*sy)/((sx*sx+sy*sy)||1);
    drag.total=t;
    if(drag.idx){drag.idx.forEach((i,k)=>{em.v[i]=drag.orig[k].map((x,j)=>x+a.getComponent(j)*t);}); changed();}
    else{obj.position.copy(drag.orig).addScaledVector(a,t); set({tick:performance.now()});}
  });
  dom.addEventListener('pointercancel',endDrag);
  dom.addEventListener('pointerup',e=>{
    if(drag){endDrag(); return;}
    const d=down; down=null;
    if(d&&e.isPrimary&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6&&performance.now()-d.t<400) click(e);
  });
  function click(e){
    const r=dom.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const add=e.shiftKey||e.ctrlKey||e.metaKey||state.add;
    obj.updateMatrixWorld();
    rc.setFromCamera(new THREE.Vector2(x/r.width*2-1,1-y/r.height*2),cam);
    if(state.mode==='object'){
      const hit=rc.intersectObject(obj,false)[0];
      if(hit||!add) set({selObj:!!hit});
      return;
    }
    const th=coarse?26:12, sm=state.sel; let hit=null;
    const P=v=>{const w=new THREE.Vector3(...v).applyMatrix4(obj.matrixWorld),q=w.clone().project(cam);
      return {w,x:(q.x+1)/2*r.width,y:(1-q.y)/2*r.height};};
    const vis=p=>{const d=p.clone().sub(cam.position),L=d.length();
      rc.set(cam.position,d.normalize()); const h=rc.intersectObject(obj,false)[0]; return !h||h.distance>L-1e-3;};
    if(sm==='face'){const h=rc.intersectObject(obj,false)[0]; if(h) hit=em.triFace[h.faceIndex];}
    else if(sm==='vertex'){
      let b=th;
      em.v.forEach((v,i)=>{const p=P(v),d=Math.hypot(p.x-x,p.y-y); if(d<b&&vis(p.w)){b=d;hit=i;}});
    }else{
      let b=th;
      em.edges.forEach(([a,c])=>{
        const A=P(em.v[a]),B=P(em.v[c]),dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy||1;
        const u=Math.max(0,Math.min(1,((x-A.x)*dx+(y-A.y)*dy)/l2));
        const d=Math.hypot(A.x+u*dx-x,A.y+u*dy-y);
        if(d<b&&vis(A.w.clone().lerp(B.w,.5))){b=d;hit=key(a,c);}
      });
    }
    const cur=sm==='vertex'?S.v:sm==='edge'?S.e:S.f;
    if(hit===null){ if(!add) cur.clear(); }
    else if(add){ cur.has(hit)?cur.delete(hit):cur.add(hit); }
    else{ cur.clear(); cur.add(hit); }
    set({tick:performance.now()});
  }

  const controls=new OrbitControls(cam,dom); controls.enableDamping=true;
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight; renderer.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();};
  new ResizeObserver(resize).observe(el); resize();
  renderer.setAnimationLoop(()=>{
    controls.update();
    if(gz.visible) gz.scale.setScalar(cam.position.distanceTo(gz.position)*.15);
    renderer.render(scene,cam);
  });
}
