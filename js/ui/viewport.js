import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {state,set,on} from '../core/state.js';
import {cube,key} from '../core/editmesh.js';
import {history,actions} from '../core/commands.js';
import {mountViewCube} from './viewcube.js';
import {extrude,subdivide} from '../core/meshops.js';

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
  const persp=new THREE.PerspectiveCamera(40,1,.1,500); persp.position.set(6,5,7);
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.1,1000);
  let cam=persp, oh=5;   // cam = aktive Kamera; oh = halbe sichtbare Höhe der orthogonalen Kamera bei Zoom 1
  const grid=new THREE.GridHelper(20,20,0x808080,0x4a4a4a); scene.add(grid);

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
  const orient=new THREE.MeshStandardMaterial({roughness:.7,...po});
  orient.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n    diffuseColor.rgb=gl_FrontFacing?vec3(.02,.1,.9):vec3(.8,.02,.02);');};
  orient.customProgramCacheKey=()=>'orient';
  const obj=new THREE.Mesh(em.geometry(),mat);
  obj.position.y=.5; obj.castShadow=obj.receiveShadow=true; scene.add(obj);

  const mk=c=>{const l=new THREE.LineSegments(buf([]),new THREE.LineBasicMaterial({color:c})); obj.add(l); return l;};
  const outline=mk(0xffa500), wire=mk(0xdddddd), nlines=mk(0x00e5ff);
  const coarse=matchMedia('(pointer:coarse)').matches;
  const lines=new THREE.LineSegments(buf([],[]),new THREE.LineBasicMaterial({vertexColors:true}));
  const pts=new THREE.Points(buf([],[]),new THREE.PointsMaterial({vertexColors:true,size:coarse?11:7,sizeAttenuation:false}));
  const fsel=new THREE.Mesh(buf([]),new THREE.MeshBasicMaterial({color:0xffa500,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const ov=new THREE.Group(); ov.add(lines,pts,fsel); obj.add(ov);
  // Geisterdarstellung: verdeckte Teile der Bearbeitungsansicht blass sichtbar (Durchsicht)
  const ghost={vertexColors:true,transparent:true,opacity:.35,depthFunc:THREE.GreaterDepth,depthWrite:false};
  const glines=new THREE.LineSegments(lines.geometry,new THREE.LineBasicMaterial(ghost));
  const gpts=new THREE.Points(pts.geometry,new THREE.PointsMaterial({...ghost,size:coarse?11:7,sizeAttenuation:false}));
  const gfsel=new THREE.Mesh(fsel.geometry,new THREE.MeshBasicMaterial({color:0xffa500,transparent:true,opacity:.2,depthFunc:THREE.GreaterDepth,depthWrite:false,side:THREE.DoubleSide}));
  ov.add(glines,gpts,gfsel);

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
    glines.geometry=lines.geometry; gpts.geometry=pts.geometry; gfsel.geometry=fsel.geometry;
  }
  function sync(){
    const edit=state.mode==='edit', light=state.shade==='licht'||state.shade==='normal';
    flush(); refresh();
    grid.visible=state.grid;
    ov.visible=edit; pts.visible=gpts.visible=state.sel==='vertex';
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
  // Auswahl als Schnappschuss: jeder Auswahlschritt ist ein eigener Undo-Schritt
  const selSnap=()=>({v:[...S.v],e:[...S.e],f:[...S.f],o:state.selObj});
  const applySel=s=>{S.v=new Set(s.v); S.e=new Set(s.e); S.f=new Set(s.f); set({selObj:s.o,tick:performance.now()});};
  const selStep=fn=>{
    const b=selSnap(); fn(); const a=selSnap();
    if(JSON.stringify(b)===JSON.stringify(a)) return;
    history.push({undo:()=>applySel(b),redo:()=>applySel(a)});
  };
  const record=(fn,keep)=>{
    const sb=selSnap(),before=snap(); fn(); const after=snap();
    if(!keep) clearSel();
    const sa=selSnap(); changed();
    history.push({undo:()=>{restore(before);applySel(sb);},redo:()=>{restore(after);applySel(sa);}});
  };
  const recordOp=op=>{   // Netzoperation (Extrudieren, Unterteilen): liefert die neue Auswahl oder null
    if(state.mode!=='edit') return false;
    const sb=selSnap(),before=snap(),r=op(em,S);
    if(!r) return false;
    S.v=r.v; S.e=r.e; S.f=r.f;
    const after=snap(),sa=selSnap(); changed();
    history.push({undo:()=>{restore(before);applySel(sb);},redo:()=>{restore(after);applySel(sa);}});
    return true;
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
    if(n.dot(cam.getWorldDirection(new THREE.Vector3()))>0) n.negate();   // Vorderseite zur Kamera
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
  actions.duplicate=()=>{   // Umschalt+D: Auswahl kopieren (Punkte, Kanten dazwischen, vollständig gewählte Flächen); Kopie wird gewählt
    if(state.mode!=='edit'||!S.v.size) return;
    const map=new Map(),oldE=em.edges.map(x=>[...x]),oldF=em.f.map(f=>[...f]);
    record(()=>{
      [...S.v].forEach(i=>{map.set(i,em.v.length); em.v.push([...em.v[i]]);});
      const ne=[],nf=[];
      oldE.forEach(([a,b])=>{if(map.has(a)&&map.has(b)){const x=map.get(a),y=map.get(b); em.e.push([Math.min(x,y),Math.max(x,y)]); ne.push(key(x,y));}});
      oldF.forEach(f=>{if(f.every(j=>map.has(j))){nf.push(em.f.length); em.f.push(f.map(j=>map.get(j)));}});
      S.v=new Set(map.values()); S.e=new Set(ne); S.f=new Set(nf);
    },true);
    set({tool:'move'});
  };
  actions.extrude=()=>{if(recordOp(extrude)) set({tool:'move'});};
  actions.subdivide=()=>{recordOp(subdivide);};
  actions.deselect=()=>selStep(()=>{
    if(state.mode==='edit') clearSel(); else set({selObj:false});
    set({tick:performance.now()});
  });

  // Referenzbild (Datei → Bild laden): liegt auf der Bodenebene (Blender XY), z. B. als Vorlage für Grundrisse
  let bg=null;
  const bgUpdate=()=>{
    const im=state.image; if(!bg||!im) return;
    bg.scale.set(im.width,im.width*im.aspect,1); bg.material.opacity=im.opacity;
  };
  const bgClear=()=>{if(bg){scene.remove(bg); bg.material.map.dispose(); bg.material.dispose(); bg.geometry.dispose(); bg=null;}};
  actions.loadImage=file=>{
    if(!file) return;
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      const tex=new THREE.Texture(img); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8; tex.needsUpdate=true;
      bgClear();
      bg=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
      bg.rotation.x=-Math.PI/2; bg.position.y=-.002; bg.renderOrder=-1; scene.add(bg);
      set({image:{name:file.name,aspect:img.height/img.width,width:10,opacity:.7}}); bgUpdate();
      URL.revokeObjectURL(url);
    };
    img.onerror=()=>URL.revokeObjectURL(url);
    img.src=url;
  };
  actions.removeImage=()=>{bgClear(); set({image:null});};
  actions.imageSet=p=>{
    const im=state.image; if(!im) return;
    if(Number.isFinite(p.width)&&p.width>0) im.width=p.width;
    if(Number.isFinite(p.opacity)) im.opacity=p.opacity;
    bgUpdate();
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

  // Rahmenauswahl (Box Select): Ziehen zeichnet einen Rahmen; gewählt wird, was im Rahmen liegt und sichtbar ist
  const boxEl=document.createElement('div'); boxEl.className='boxsel'; boxEl.hidden=true; el.appendChild(boxEl);
  let bx=null;

  // Gleiten (Blender GG): gewählte Punkte wandern entlang einer anliegenden Kante; die Kante folgt der Ziehrichtung
  let sl=null;
  function startSlide(e){
    controls.enabled=false; dom.setPointerCapture(e.pointerId);
    const idx=[...S.v];
    sl={x:e.clientX,y:e.clientY,idx,all:em.v.map(p=>[...p]),moved:false,
        nb:idx.map(i=>em.edges.flatMap(([a,b])=>a===i?[b]:b===i?[a]:[]))};
  }
  function moveSlide(e){
    const dx=e.clientX-sl.x,dy=e.clientY-sl.y;
    if(!sl.moved&&Math.hypot(dx,dy)<6) return;
    sl.moved=true;
    const r=dom.getBoundingClientRect(); obj.updateMatrixWorld();
    const P=v=>{const q=new THREE.Vector3(...v).applyMatrix4(obj.matrixWorld).project(cam); return [(q.x+1)/2*r.width,(1-q.y)/2*r.height];};
    sl.idx.forEach((i,k)=>{
      const o=sl.all[i],p0=P(o); let best=null,bc=0;
      sl.nb[k].forEach(n=>{
        const p1=P(sl.all[n]),ex=p1[0]-p0[0],ey=p1[1]-p0[1],L=Math.hypot(ex,ey)||1;
        const c=(dx*ex+dy*ey)/(L*Math.hypot(dx,dy)||1);
        if(c>bc){bc=c;best={n,f:Math.min(1,Math.max(0,(dx*ex+dy*ey)/(L*L)))};}
      });
      em.v[i]=best?o.map((x,j)=>x+(sl.all[best.n][j]-x)*best.f):[...o];
    });
    changed();
  }
  function endSlide(){
    controls.enabled=true; const s=sl; sl=null;
    if(!s||!s.moved) return false;
    const idx=s.idx,a=idx.map(i=>[...s.all[i]]),b=idx.map(i=>[...em.v[i]]);
    history.push({undo:()=>{idx.forEach((i,k)=>{em.v[i]=[...a[k]];}); changed();},redo:()=>{idx.forEach((i,k)=>{em.v[i]=[...b[k]];}); changed();}});
    return true;
  }
  function startBox(e){
    controls.enabled=false; dom.setPointerCapture(e.pointerId);
    const r=dom.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    bx={x0:x,y0:y,x1:x,y1:y,add:e.shiftKey||e.ctrlKey||e.metaKey||state.add};
  }
  function moveBox(e){
    const r=dom.getBoundingClientRect(); bx.x1=e.clientX-r.left; bx.y1=e.clientY-r.top;
    if(Math.hypot(bx.x1-bx.x0,bx.y1-bx.y0)<6) return;
    boxEl.hidden=false;
    Object.assign(boxEl.style,{left:Math.min(bx.x0,bx.x1)+'px',top:Math.min(bx.y0,bx.y1)+'px',width:Math.abs(bx.x1-bx.x0)+'px',height:Math.abs(bx.y1-bx.y0)+'px'});
  }
  function endBox(){
    controls.enabled=true; const b=bx; bx=null; boxEl.hidden=true;
    if(!b||Math.hypot(b.x1-b.x0,b.y1-b.y0)<6) return false;
    selStep(()=>applyBox(b)); return true;
  }
  function applyBox(b){
    const r=dom.getBoundingClientRect(),x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1);
    obj.updateMatrixWorld();
    const P=v=>{const w=new THREE.Vector3(...v).applyMatrix4(obj.matrixWorld),q=w.clone().project(cam);
      return {w,ok:q.z<1,x:(q.x+1)/2*r.width,y:(1-q.y)/2*r.height};};
    const inside=p=>p.ok&&p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;
    const hitSeg=(A,B)=>{   // Strecke schneidet oder liegt im Rahmen (Liang-Barsky)
      if(!A.ok||!B.ok) return false; if(inside(A)||inside(B)) return true;
      let t0=0,t1=1; const dx=B.x-A.x,dy=B.y-A.y;
      for(const [p,q] of [[-dx,A.x-x0],[dx,x1-A.x],[-dy,A.y-y0],[dy,y1-A.y]]){
        if(p===0){if(q<0) return false;}
        else{const k=q/p; if(p<0){if(k>t1) return false; if(k>t0) t0=k;} else {if(k<t0) return false; if(k<t1) t1=k;}}
      }
      return true;
    };
    const sm=state.sel,cur=sm==='vertex'?S.v:sm==='edge'?S.e:S.f,Pv=em.v.map(P);
    if(!b.add) cur.clear();
    if(sm==='vertex') Pv.forEach((p,i)=>{if(inside(p)) cur.add(i);});
    else if(sm==='edge') em.edges.forEach(([a,c])=>{if(hitSeg(Pv[a],Pv[c])) cur.add(key(a,c));});
    else em.f.forEach((f,i)=>{
      const w=f.reduce((s,j)=>s.add(Pv[j].w),new THREE.Vector3()).divideScalar(f.length),q=w.clone().project(cam);
      const p={ok:q.z<1,x:(q.x+1)/2*r.width,y:(1-q.y)/2*r.height};
      if(inside(p)) cur.add(i);
    });
    set({tick:performance.now()});
  }
  dom.addEventListener('pointerdown',e=>{
    down=(e.isPrimary&&e.button===0)?{x:e.clientX,y:e.clientY,t:performance.now()}:null;
    if(!down) return;
    if(!gz.visible){
      if(state.tool==='slide'&&state.mode==='edit'&&S.v.size){ startSlide(e); return; }
      if(state.box&&state.mode==='edit') startBox(e);
      return;
    }
    const r=dom.getBoundingClientRect();
    rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
    gz.updateMatrixWorld(true);
    const h=rc.intersectObject(gz,true)[0]; if(!h){ if(state.box&&state.mode==='edit') startBox(e); return; }
    down=null; controls.enabled=false; dom.setPointerCapture(e.pointerId);
    const edit=state.mode==='edit', idx=edit?[...S.v]:null;
    drag={axis:h.object.userData.axis,x:e.clientX,y:e.clientY,idx,orig:edit?idx.map(i=>[...em.v[i]]):obj.position.clone(),total:0,c:gz.position.clone()};
  });
  dom.addEventListener('pointermove',e=>{
    if(!drag){ if(sl) moveSlide(e); else if(bx) moveBox(e); return; }
    const r=dom.getBoundingClientRect(),a=AX[drag.axis];
    const P=w=>{const q=w.clone().project(cam); return [(q.x+1)/2*r.width,(1-q.y)/2*r.height];};
    const s0=P(drag.c),s1=P(drag.c.clone().add(a)),sx=s1[0]-s0[0],sy=s1[1]-s0[1];
    const t=((e.clientX-drag.x)*sx+(e.clientY-drag.y)*sy)/((sx*sx+sy*sy)||1);
    drag.total=t;
    if(drag.idx){drag.idx.forEach((i,k)=>{em.v[i]=drag.orig[k].map((x,j)=>x+a.getComponent(j)*t);}); changed();}
    else{obj.position.copy(drag.orig).addScaledVector(a,t); set({tick:performance.now()});}
  });
  dom.addEventListener('pointercancel',()=>{endDrag(); if(sl) endSlide(); if(bx){bx=null; boxEl.hidden=true; controls.enabled=true;}});
  dom.addEventListener('pointerup',e=>{
    if(drag){endDrag(); return;}
    if(sl&&endSlide()){down=null; return;}
    if(bx&&endBox()){down=null; return;}
    const d=down; down=null;
    if(d&&e.isPrimary&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6&&performance.now()-d.t<400) selStep(()=>click(e));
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
    if(sm==='face'){const h=rc.intersectObject(obj,false)[0]; if(h) hit=em.triFace[h.faceIndex];}
    else{
      const cand=[];   // Durchsicht: auch verdeckte Elemente sind wählbar; bei gleichem Abstand gewinnt das nähere
      if(sm==='vertex') em.v.forEach((v,i)=>{const p=P(v); cand.push({h:i,d:Math.hypot(p.x-x,p.y-y),z:p.w.distanceTo(cam.position)});});
      else em.edges.forEach(([a,b2])=>{
        const A=P(em.v[a]),B=P(em.v[b2]),dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy||1;
        const u=Math.max(0,Math.min(1,((x-A.x)*dx+(y-A.y)*dy)/l2));
        cand.push({h:key(a,b2),d:Math.hypot(A.x+u*dx-x,A.y+u*dy-y),z:A.w.clone().lerp(B.w,.5).distanceTo(cam.position)});
      });
      const md=Math.min(...cand.map(o=>o.d));
      if(md<th) hit=cand.filter(o=>o.d<=md+2).sort((p,q)=>p.z-q.z)[0].h;
    }
    const cur=sm==='vertex'?S.v:sm==='edge'?S.e:S.f;
    if(hit===null){ if(!add) cur.clear(); }
    else if(add){ cur.has(hit)?cur.delete(hit):cur.add(hit); }
    else{ cur.clear(); cur.add(hit); }
    set({tick:performance.now()});
  }

  const controls=new OrbitControls(cam,dom); controls.enableDamping=true;
  // Orthogonale Ansicht: Würfel/Schalter erzeugen sie; gesperrt = keine Drehung (Ziehen verschiebt), Zoomen/Verschieben bleiben orthogonal.
  // Ungesperrt führt Drehen zurück in die Perspektive (Kameraansicht).
  let animating=false,animId=0; const lastQ=new THREE.Quaternion();
  function setOrthoFrustum(){
    const a=el.clientWidth/Math.max(1,el.clientHeight);
    ortho.left=-oh*a; ortho.right=oh*a; ortho.top=oh; ortho.bottom=-oh; ortho.updateProjectionMatrix();
  }
  function setOrtho(on){
    if(on===state.ortho) return;
    const tg=controls.target,th=Math.tan(THREE.MathUtils.degToRad(persp.fov/2));
    if(on){
      oh=persp.position.distanceTo(tg)*th;
      ortho.position.copy(persp.position); ortho.quaternion.copy(persp.quaternion); ortho.zoom=1; setOrthoFrustum(); cam=ortho;
    }else{
      const dir=ortho.position.clone().sub(tg).normalize();
      persp.position.copy(tg).addScaledVector(dir,oh/ortho.zoom/th); persp.quaternion.copy(ortho.quaternion); cam=persp;
    }
    controls.object=cam; controls.update(); lastQ.copy(cam.quaternion);
    set(on?{ortho:true}:{ortho:false,viewLock:false});
  }
  function viewTo(dir){
    setOrtho(true);
    const tg=controls.target,dist=cam.position.distanceTo(tg),from=cam.position.clone().sub(tg).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(from,new THREE.Vector3(...dir));
    const t0=performance.now(); animating=true; cancelAnimationFrame(animId);
    const step=now=>{
      const k=Math.min(1,(now-t0)/250),e=k*k*(3-2*k);
      cam.position.copy(tg).addScaledVector(from.clone().applyQuaternion(new THREE.Quaternion().slerp(q,e)),dist);
      controls.update();
      if(k<1) animId=requestAnimationFrame(step); else {animating=false; lastQ.copy(cam.quaternion);}
    };
    animId=requestAnimationFrame(step);
  }
  const vc=mountViewCube(el,()=>cam,{view:viewTo,toggleProj:()=>setOrtho(!state.ortho)});
  const applyView=()=>{
    const lk=state.ortho&&state.viewLock;
    controls.enableRotate=!lk;
    controls.mouseButtons.LEFT=lk?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;
    controls.touches.ONE=lk?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;
  };
  on(applyView); applyView();
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight; renderer.setSize(w,h,false); persp.aspect=w/h; persp.updateProjectionMatrix(); setOrthoFrustum();};
  new ResizeObserver(resize).observe(el); resize();
  renderer.setAnimationLoop(()=>{
    controls.update();
    if(state.ortho&&!state.viewLock&&!animating&&cam.quaternion.angleTo(lastQ)>1e-4) setOrtho(false);   // Drehen → Kameraansicht
    lastQ.copy(cam.quaternion);
    if(gz.visible) gz.scale.setScalar(cam.isOrthographicCamera?oh/cam.zoom*.41:cam.position.distanceTo(gz.position)*.15);
    renderer.render(scene,cam);
    vc.update();
  });
}
