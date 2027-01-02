import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {LineSegments2} from 'three/addons/lines/LineSegments2.js';
import {LineSegmentsGeometry} from 'three/addons/lines/LineSegmentsGeometry.js';
import {LineMaterial} from 'three/addons/lines/LineMaterial.js';
import {state,set,on} from '../core/state.js';
import {key,EditMesh} from '../core/editmesh.js';
import {cube,plane,circle} from '../core/primitives.js';
import {history,actions} from '../core/commands.js';
import {mountViewCube} from './viewcube.js';
import {extrude,subdivide,connect} from '../core/meshops.js';
import {inset,loopCut} from '../core/loopinset.js';
import {applyOne,evalMods,setResolver,depSig} from '../core/modifiers.js';
import {effVis,effLock} from '../core/layers.js';
import {createVR} from './vr.js';
import {t} from '../core/i18n.js';

// Farben nach Blender-Vorgabe: Elemente orange, aktives Element weiß; Objektumriss dunkelorange, aktives Objekt hellorange
const IDLE=[.1,.1,.1],SEL=[1,.65,0],SELV=[1,.52,0],WHITE=[1,1,1];
const OBJ_SEL=[.93,.34,0],OBJ_ACT=[1,.67,.25];
// Achsen wie in Blender (Z oben, Y = Tiefe), abgebildet auf Three.js (Y oben): X→X, Y→-Z, Z→Y
const AX=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0)];
const GC=[0xe5473a,0x6dbb3a,0x3a7be5];
const toB=a=>a&&[a[0]+0,-a[2]+0,a[1]];
// Drehwert eines Objekts (Gesamtdrehung seit dem Anlegen) als Euler-Winkel in Blender-Achsen (XYZ, Grad); Quaternion liegt in Three-Achsen
const q2b=q=>new THREE.Quaternion(q.x,-q.z,q.y,q.w);
const b2q=q=>new THREE.Quaternion(q.x,q.z,-q.y,q.w);
const eulerDeg=q=>{const e=new THREE.Euler().setFromQuaternion(q2b(q),'ZYX'); return [e.x,e.y,e.z].map(a=>+(a*180/Math.PI).toFixed(6));};
const quatFromDeg=d=>b2q(new THREE.Quaternion().setFromEuler(new THREE.Euler(d[0]*Math.PI/180,d[1]*Math.PI/180,d[2]*Math.PI/180,'ZYX')));
const buf=(p,c)=>{const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  if(c) g.setAttribute('color',new THREE.Float32BufferAttribute(c,3)); return g;};
const PRIM={plane:()=>plane(1),circle:()=>circle(32,.5),cube:()=>cube(1)};
const PRIM_Y={plane:0,circle:0,cube:.5};
// Normalen-Striche: je Fläche vom Mittelpunkt in Normalenrichtung (Newell-Verfahren)
const normalLines=em=>{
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

export function mountViewport(el){
  const renderer=new THREE.WebGLRenderer({antialias:true});
  const dpr=Math.min(devicePixelRatio,2);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled=true;
  const dom=renderer.domElement; el.appendChild(dom);
  const coarse=matchMedia('(pointer:coarse)').matches;
  const tapPx=coarse?14:6,tapMs=coarse?700:400;   // Tippen mit dem Finger wackelt mehr als die Maus

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x3d3d3d);
  const persp=new THREE.PerspectiveCamera(40,1,.1,500); persp.position.set(6,5,7);
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,.1,1000);
  let cam=persp, oh=5;   // cam = aktive Kamera; oh = halbe sichtbare Höhe der orthogonalen Kamera bei Zoom 1
  const grid=new THREE.GridHelper(20,20,0x4a4a4a,0x4a4a4a);
  grid.material.depthWrite=false; grid.material.transparent=true; grid.renderOrder=-1; scene.add(grid);
  // Koordinatenachsen farbig wie in Blender: X rot, Y grün (die Y-Achse liegt in Three auf der Z-Linie)
  const axisLine=(pts,c)=>{
    const l=new LineSegments2(new LineSegmentsGeometry().setPositions(pts),new LineMaterial({color:c,linewidth:.9*dpr,transparent:true,depthWrite:false}));
    l.renderOrder=-1; scene.add(l); return l;
  };
  const axX=axisLine([0,.002,0,10,.002,0],0xe5473a),axY=axisLine([0,.002,0,0,.002,-10],0x6dbb3a);   // nur +X und +Y
  actions.setGridAlpha=tr=>{const o=1-tr; grid.material.opacity=o; axX.material.opacity=axY.material.opacity=o;};
  actions.setGridAlpha(state.gridTransp);

  const studio=new THREE.Group();
  studio.add(new THREE.HemisphereLight(0xffffff,0x444444,1.6));
  const head=new THREE.DirectionalLight(0xffffff,1.2); head.position.set(4,8,5); studio.add(head);
  scene.add(studio);
  const lit=new THREE.Group();
  const amb=new THREE.AmbientLight(0xffffff,.3); lit.add(amb);
  const sun=new THREE.DirectionalLight(0xfff2dd,3); sun.position.set(-4,8,3); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:30});
  sun.shadow.mapSize.setScalar(coarse?1024:2048); sun.shadow.normalBias=.02; lit.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.4}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; lit.add(floor);
  scene.add(lit);

  // Rendered-Ansicht (Eevee-ähnlich): prozedurale Studio-Umgebung für Reflexionen und indirektes Licht, erst bei Bedarf erzeugt
  let envTex=null;
  const envMap=()=>{
    if(envTex) return envTex;
    const s=new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,
      vertexShader:'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec3 p; void main(){float h=normalize(p).y; vec3 c=h>0.?mix(vec3(.75,.78,.82),vec3(.25,.4,.7),sqrt(h)):mix(vec3(.3,.27,.24),vec3(.08),sqrt(-h)); gl_FragColor=vec4(c,1.);}'})));
    [[-12,18,9,6],[20,8,-6,3],[-6,6,-20,2]].forEach(([x,y,z,i])=>{   // Softboxen
      const m=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshBasicMaterial({color:new THREE.Color(i,i,i),side:THREE.DoubleSide}));
      m.position.set(x,y,z); m.lookAt(0,0,0); s.add(m);
    });
    const g=new THREE.PMREMGenerator(renderer); envTex=g.fromScene(s,.03).texture; g.dispose();
    return envTex;
  };

  // Materialien: solid (einheitlich grau), orient (Normalen: blau = Vorderseite, rot = Rückseite, beleuchtet), je Objekt ein eigenes
  const po={polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,side:THREE.DoubleSide};
  const solid=new THREE.MeshStandardMaterial({color:0xbfbfbf,roughness:.8,...po});   // Solid-Ansicht: einheitlich hellgrau
  const orient=new THREE.MeshStandardMaterial({roughness:.7,...po});
  orient.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n    diffuseColor.rgb=gl_FrontFacing?vec3(.02,.1,.9):vec3(.8,.02,.02);');};
  orient.customProgramCacheKey=()=>'orient';

  // Bearbeitungs-Overlay (hängt am aktiven Objekt): Kanten als Linien mit fester Pixelbreite (auf dem iPad sonst kaum sichtbar),
  // Geisterdarstellung für verdeckte Teile (Durchsicht), weiße Markierung für das aktive Element
  const lmat=new LineMaterial({linewidth:1.6*dpr,vertexColors:true});
  const glmat=new LineMaterial({linewidth:1.6*dpr,vertexColors:true,transparent:true,opacity:.35,depthFunc:THREE.GreaterDepth,depthWrite:false});
  const lines=new LineSegments2(new LineSegmentsGeometry(),lmat);
  const glines=new LineSegments2(lines.geometry,glmat);
  let hasLines=false;
  const pts=new THREE.Points(buf([],[]),new THREE.PointsMaterial({vertexColors:true,size:coarse?11:7,sizeAttenuation:false}));
  const fsel=new THREE.Mesh(buf([]),new THREE.MeshBasicMaterial({color:0xffa500,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const fact=new THREE.Mesh(buf([]),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const ghost={vertexColors:true,transparent:true,opacity:.35,depthFunc:THREE.GreaterDepth,depthWrite:false};
  const gpts=new THREE.Points(pts.geometry,new THREE.PointsMaterial({...ghost,size:coarse?11:7,sizeAttenuation:false}));
  const gfsel=new THREE.Mesh(fsel.geometry,new THREE.MeshBasicMaterial({color:0xffa500,transparent:true,opacity:.2,depthFunc:THREE.GreaterDepth,depthWrite:false,side:THREE.DoubleSide}));
  const ov=new THREE.Group(); ov.add(lines,pts,fsel,fact,glines,gpts,gfsel);

  // Objekt-Ursprünge der gewählten Objekte (orange Punkte wie in Blender)
  const originPts=new THREE.Points(buf([],[]),new THREE.PointsMaterial({vertexColors:true,size:coarse?10:7,sizeAttenuation:false,depthTest:false,transparent:true}));
  originPts.renderOrder=998; originPts.frustumCulled=false; scene.add(originPts);

  // Gizmos: Verschieben (Pfeile), Drehen (Ringe), Skalieren (Pfeile mit Würfeln + Mitte für gleichmäßig); sichtbar sehr dünn, Trefferfläche größer
  const hr=coarse?.12:.06;
  const gmat=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true});
  const hmat=()=>new THREE.MeshBasicMaterial({visible:false});
  const tag=(i,...ms)=>ms.forEach(m=>{m.userData.axis=i; m.renderOrder=999;});
  const mkGizmo=build=>{
    const g=new THREE.Group();
    GC.forEach((c,i)=>{const a=new THREE.Group(); build(a,c,i); a.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),AX[i]); g.add(a);});
    g.visible=false; scene.add(g); return g;
  };
  const arrow=(g,c,i,tip)=>{
    const m=gmat(c);
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.9,6),m); sh.position.y=.45;
    const co=new THREE.Mesh(tip,m); co.position.y=.96;
    const hit=new THREE.Mesh(new THREE.CylinderGeometry(hr,hr,1,6),hmat()); hit.position.y=.5;
    tag(i,sh,co,hit); g.add(sh,co,hit);
  };
  const gzM=mkGizmo((g,c,i)=>arrow(g,c,i,new THREE.ConeGeometry(.02,.09,10)));
  const gzS=mkGizmo((g,c,i)=>arrow(g,c,i,new THREE.BoxGeometry(.045,.045,.045)));
  const gzR=mkGizmo((g,c,i)=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.85,.004,6,64),gmat(c)); ring.rotation.x=Math.PI/2;
    const hit=new THREE.Mesh(new THREE.TorusGeometry(.85,hr,6,32),hmat()); hit.rotation.x=Math.PI/2;
    tag(i,ring,hit); g.add(ring,hit);
  });
  const cen=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.07),gmat(0xcccccc));
  const cenHit=new THREE.Mesh(new THREE.SphereGeometry(hr*1.6,8,8),hmat());
  tag(3,cen,cenHit); gzS.add(cen,cenHit);
  const cenM=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),gmat(0xdddddd));
  const cenMHit=new THREE.Mesh(new THREE.SphereGeometry(hr*1.6,8,8),hmat());
  tag(3,cenM,cenMHit); gzM.add(cenM,cenMHit);
  let gzA=null;   // aktuell sichtbares Gizmo

  // Objekt-Umriss (Blender-Konvention): Silhouette der gewählten Objekte per Maske + Kantenerkennung, unabhängig von der Pixeldichte
  const rt=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true});
  rt.texture.minFilter=rt.texture.magFilter=THREE.NearestFilter;
  const mRed=new THREE.MeshBasicMaterial({color:0xff0000,side:THREE.DoubleSide});
  const mGreen=new THREE.MeshBasicMaterial({color:0x00ff00,side:THREE.DoubleSide});
  const quadMat=new THREE.ShaderMaterial({
    uniforms:{tex:{value:rt.texture},px:{value:new THREE.Vector2(1,1)},rad:{value:dpr*1.2}},
    transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D tex; uniform vec2 px; uniform float rad; varying vec2 vUv;
      void main(){
        vec4 c=texture2D(tex,vUv);
        if(c.r+c.g>.5) discard;
        float s=0.,a=0.;
        for(int i=0;i<8;i++){
          float t=6.2831853*float(i)/8.;
          for(int k=1;k<=2;k++){
            vec4 n=texture2D(tex,vUv+vec2(cos(t),sin(t))*px*rad*float(k));
            s=max(s,n.r); a=max(a,n.g);
          }
        }
        if(s+a<.5) discard;
        gl_FragColor=a>.5?vec4(1.,.67,.25,1.):vec4(.93,.34,0.,1.);
      }`});
  const quadMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),quadMat); quadMesh.frustumCulled=false;
  const quadScene=new THREE.Scene(); quadScene.add(quadMesh);
  const quadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

  // Objekte: jedes hat ein Edit-Mesh (em), ein Three-Mesh und eigene Linien; "active" ist das bearbeitete bzw. zuletzt gewählte Objekt,
  // o.sel markiert die gewählten Objekte (Mehrfachauswahl)
  const objs=[]; let active=null,em=null,obj=null,uid=0; const counts={};
  setResolver(id=>objs.find(o=>o.id===id));
  const S={v:new Set(),e:new Set(),f:new Set()};
  const act={v:null,e:null,f:null};   // aktives Element (zuletzt gewählt), wird weiß dargestellt
  const clearSel=()=>{S.v.clear();S.e.clear();S.f.clear(); act.v=act.e=act.f=null;};
  const selRecs=()=>objs.filter(o=>o.sel);
  // Modifikator nur in der Anzeige; das bearbeitete Objekt zeigt im Bearbeitungsmodus das Grundnetz (Auswahl/Picking)
  const wantSolid=r=>r.mods.length>0&&!(state.mode==='edit'&&r===active);
  function rebuildGeo(r){
    r.shown=wantSolid(r); r.sig=r.shown?depSig(r):'';
    let src=r.em;
    if(r.shown) src=evalMods(src,r);
    r.base.geometry.dispose(); r.base.geometry=buf(r.shown?r.em.edges.flatMap(([a,b])=>[...r.em.v[a],...r.em.v[b]]):[]);   // Ursprungsnetz
    r.mesh.geometry.dispose(); r.mesh.geometry=src.geometry();
    const ep=src.edges.flatMap(([a,b])=>[...src.v[a],...src.v[b]]);
    r.wire.geometry.dispose(); r.wire.geometry=buf(ep);
    r.nlines.geometry.dispose(); r.nlines.geometry=buf(normalLines(src));
  }
  const changed=(r=active)=>{rebuildGeo(r); set({tick:performance.now()});};
  function syncList(){   // Objektliste für das Ebenen-Fenster; setzt auch selObj (irgendein Objekt gewählt)
    set({objects:objs.map(o=>({id:o.id,key:o.key,n:o.n,label:o.label,layer:o.layer,visible:o.visible,locked:o.locked,sel:o.sel,act:o===active,mat:o.matId,mods:o.mods})),
         activeId:active?active.id:null,selObj:objs.some(o=>o.sel)});
  }
  // Materialien (gemeinsam nutzbar): Farbe, Transparenz, Glanz und optional ein verknüpftes Bild (einfache Auto-Projektion, kein aufwendiges Mapping).
  // three = Material für Material-Vorschau/Licht (die Solid-Ansicht nutzt ein einheitliches Hellgrau)
  const mats=new Map(); let mid=0,mcount=-1;
  const matOf=o=>mats.get(o.matId);
  const syncMats=()=>set({materials:[...mats.values()].map(m=>({id:m.id,key:m.key,n:m.n,label:m.label,color:m.color,transparency:m.transparency,gloss:m.gloss,image:m.image}))});
  function applyMat(m){
    const t=m.three,had=!!t.map;
    t.color.set(m.color);
    t.roughness=Math.min(1,Math.max(0,1-m.gloss));
    t.opacity=1-m.transparency; t.transparent=m.transparency>.001; t.depthWrite=!t.transparent;
    t.map=m.tex;
    if(had!==!!m.tex) t.needsUpdate=true;
  }
  function newMaterial(init={}){
    const m={id:++mid,key:'m.new',n:mcount=mcount+1,label:null,color:'#c8c8c8',transparency:0,gloss:.3,image:null,tex:null,...init};
    m.three=new THREE.MeshStandardMaterial({...po});
    applyMat(m); mats.set(m.id,m); syncMats(); return m;
  }
  function makeObject(k,emesh,pos,matId,meta){
    const m=matId!=null?mats.get(matId):newMaterial();
    const mesh=new THREE.Mesh(emesh.geometry(),m.three);
    mesh.castShadow=mesh.receiveShadow=true; mesh.position.copy(pos); mesh.layers.enable(1);
    const mkL=c=>{const l=new THREE.LineSegments(buf([]),new THREE.LineBasicMaterial({color:c})); mesh.add(l); return l;};
    const r={id:++uid,layer:state.activeLayer,label:null,key:k,n:counts[k]=(counts[k]??-1)+1,em:emesh,mesh,matId:m.id,q:new THREE.Quaternion(),wire:mkL(0xdddddd),nlines:mkL(0x00e5ff),base:mkL(0xff8c1a),visible:true,locked:false,sel:false,mods:[],m:null};
    r.base.material.depthTest=false; r.base.renderOrder=2;
    if(meta) Object.assign(r,meta);
    r.m=r.m?[...r.m]:mat9(r.q); mesh.userData.rec=r; rebuildGeo(r); return r;
  }
  function activate(r){
    if(active===r) return;
    clearSel();
    active=r; em=r?r.em:null; obj=r?r.mesh:null;
    if(r) r.mesh.add(ov); else if(ov.parent) ov.parent.remove(ov);
    syncList();
  }
  function attach(r){scene.add(r.mesh); if(!objs.includes(r)) objs.push(r); syncList();}
  function detach(r){
    scene.remove(r.mesh); const i=objs.indexOf(r); if(i>=0) objs.splice(i,1);
    if(active===r) activate(objs[objs.length-1]||null); else syncList();
  }
  const pickable=o=>o.visible&&!o.locked&&effVis(state.layers,o.layer)&&!effLock(state.layers,o.layer);
  const first=makeObject('o.cube',cube(1),new THREE.Vector3(0,PRIM_Y.cube,0)); attach(first); activate(first);
  // Auswahl im Objektmodus (Blender): Klick ersetzt; mit Umschalt/＋ erweitert: bereits gewähltes → aktiv, aktives → abwählen
  function pickObj(rec,add){
    if(!rec){ if(!add) objs.forEach(o=>{o.sel=false;}); syncList(); return; }
    if(add){
      if(rec.sel&&rec!==active) activate(rec);
      else if(rec.sel){rec.sel=false; const o=selRecs().pop(); if(o) activate(o);}
      else{rec.sel=true; activate(rec);}
    }else{objs.forEach(o=>{o.sel=o===rec;}); activate(rec);}
    syncList();
  }

  // Auswahl im Bearbeitungsmodus: S.v/S.e/S.f; die Mengen der anderen Modi werden daraus abgeleitet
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
    const V=em.v,lp=[],lc=[],pc=[],fp=[],fa=[];
    em.edges.forEach(([a,b])=>{
      const k=key(a,b),c=S.e.has(k)?(k===act.e?WHITE:SEL):IDLE; lp.push(...V[a],...V[b]); lc.push(...c,...c);
    });
    V.forEach((_,i)=>pc.push(...(S.v.has(i)?(i===act.v?WHITE:SELV):IDLE)));
    S.f.forEach(i=>{const f=em.f[i]; for(let k=1;k<f.length-1;k++){const t3=[...V[f[0]],...V[f[k]],...V[f[k+1]]]; fp.push(...t3); if(i===act.f) fa.push(...t3);}});
    hasLines=lp.length>0;
    if(hasLines){lines.geometry.dispose(); lines.geometry=new LineSegmentsGeometry().setPositions(lp).setColors(lc); glines.geometry=lines.geometry;}
    [[pts,V.flat(),pc],[fsel,fp],[fact,fa]].forEach(([o,p,c])=>{o.geometry.dispose(); o.geometry=buf(p,c);});
    gpts.geometry=pts.geometry; gfsel.geometry=fsel.geometry;
  }
  const centerW=()=>{const c=new THREE.Vector3(); S.v.forEach(i=>c.add(new THREE.Vector3(...em.v[i]))); return c.divideScalar(S.v.size).add(obj.position);};
  // Schwerpunkt des Ursprungsnetzes (flächengewichtet, ohne Flächen: Punktmittel)
  const centroid=m=>{
    const s=new THREE.Vector3(),tri=new THREE.Triangle(),mid=new THREE.Vector3(); let area=0;
    m.f.forEach(f=>{for(let i=1;i<f.length-1;i++){
      tri.set(...[f[0],f[i],f[i+1]].map(j=>new THREE.Vector3(...m.v[j])));
      const a=tri.getArea(); s.addScaledVector(tri.getMidpoint(mid),a); area+=a;
    }});
    if(area>1e-12) return s.divideScalar(area);
    m.v.forEach(p=>s.add(mid.set(...p))); return s.divideScalar(m.v.length||1);
  };
  // Drehpunkt je Objekt: Ursprung, mit Array der Schwerpunkt des Ursprungsobjekts
  const pivotOf=o=>o.mods.some(x=>x.type==='array')?centroid(o.em).add(o.mesh.position):o.mesh.position;
  const centerObjs=rs=>rs.reduce((c,o)=>c.add(pivotOf(o)),new THREE.Vector3()).divideScalar(rs.length);
  function mat9(q){return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).toArray();}
  // Eingelesene Bilder sind in jeder Ansicht als Bild sichtbar (außer Material/Licht: unbeleuchtet); ausblenden über Ebene oder 👁
  function flatOf(m){
    const f=m.flat||(m.flat=new THREE.MeshBasicMaterial({...po,toneMapped:false}));
    if(f.map!==m.tex){f.map=m.tex; f.needsUpdate=true;}
    f.color.set(m.color); f.opacity=m.three.opacity; f.transparent=m.three.transparent; f.depthWrite=m.three.depthWrite;
    return f;
  }
  function sync(){
    const edit=state.mode==='edit'&&!!active, nm=state.shade==='normal', sw=state.shade==='wire', so=state.shade==='solid', ee=state.shade==='eevee';
    if(active){flush(); refresh();}
    grid.visible=axX.visible=axY.visible=state.grid;
    ov.visible=edit&&active.mesh.visible; pts.visible=gpts.visible=state.sel==='vertex'; lines.visible=glines.visible=hasLines;
    studio.visible=!(state.shade==='licht'||nm||ee); lit.visible=!studio.visible;
    scene.environment=ee?envMap():null;
    renderer.toneMapping=ee?THREE.AgXToneMapping:THREE.NoToneMapping; renderer.toneMappingExposure=1.2;
    amb.intensity=ee?0:.3; sun.intensity=ee?2.5:3; sun.shadow.radius=ee?4:1;
    // Overlays (Linien, Punkte, Gizmos) behalten ihre Farben
    scene.traverse(x=>{if(x.material&&(x.isLine||x.isPoints||x.isLineSegments2||x.material.isMeshBasicMaterial)) x.material.toneMapped=false;});
    objs.forEach(o=>{
      if(wantSolid(o)!==o.shown||(o.shown&&depSig(o)!==o.sig)) rebuildGeo(o);
      o.mesh.visible=o.visible&&effVis(state.layers,o.layer);
      o.wire.visible=sw; o.base.visible=sw; o.nlines.visible=nm;
      const mt=matOf(o),img=o.key==='o.image'&&!!mt.tex;
      o.mesh.material=img?(nm||so||sw?flatOf(mt):mt.three):nm?orient:(so||sw)?solid:mt.three; o.mesh.material.visible=img||!sw;
    });
    const sr=selRecs(),op=[],oc=[];
    if(!edit) sr.forEach(o=>{op.push(...o.mesh.position.toArray()); oc.push(...(o===active?OBJ_ACT:OBJ_SEL));});
    originPts.geometry.dispose(); originPts.geometry=buf(op,oc);
    state.counts=active?{v:S.v.size,e:S.e.size,f:S.f.size,tv:em.v.length,te:em.edges.length,tf:em.f.length}:null;
    const has=!!active&&(edit?S.v.size>0:sr.length>0), tool=state.tool;
    gzM.visible=gzR.visible=gzS.visible=false; gzA=null;
    const pivot=has?(edit?centerW():centerObjs(sr)):null;
    if(has&&(tool==='move'||tool==='rotate'||tool==='scale')){
      gzA=tool==='move'?gzM:tool==='rotate'?gzR:gzS; gzA.visible=true; gzA.position.copy(pivot);
    }
    let dm=null;   // Abmessungen der Auswahl (Blender-Achsen X, Y = Three Z, Z = Three Y)
    if(has){
      const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
      const grow=(r,idx)=>idx.forEach(i=>{const p=r.em.v[i],o=r.mesh.position; for(let k=0;k<3;k++){const x=p[k]+o.getComponent(k); if(x<mn[k]) mn[k]=x; if(x>mx[k]) mx[k]=x;}});
      if(edit) grow(active,[...S.v]); else sr.forEach(o=>grow(o,o.em.v.map((_,i)=>i)));
      dm=[mx[0]-mn[0],mx[2]-mn[2],mx[1]-mn[1]];
    }
    state.dims=dm;
    state.rot=(!edit&&active&&sr.length)?eulerDeg(active.q):null;   // Drehwert des aktiven Objekts (Blender-Achsen, Grad)
    state.median=has?toB(pivot.toArray()):null;   // Blender-Koordinaten
  }
  on(sync); sync();

  // Undo-Schritte: Auswahl (aktives Objekt, gewählte Objekte, Elemente) und Netzänderungen
  const selSnap=()=>({a:active?active.id:null,os:selRecs().map(o=>o.id),v:[...S.v],e:[...S.e],f:[...S.f]});
  const applySel=s=>{
    const r=objs.find(x=>x.id===s.a); if(r&&r!==active) activate(r);
    objs.forEach(o=>{o.sel=s.os.includes(o.id);});
    S.v=new Set(s.v); S.e=new Set(s.e); S.f=new Set(s.f); act.v=act.e=act.f=null;
    syncList();
  };
  const selStep=fn=>{
    const b=selSnap(); fn(); const a=selSnap();
    if(JSON.stringify(b)===JSON.stringify(a)) return;
    history.push({undo:()=>applySel(b),redo:()=>applySel(a)});
  };
  const snap=r=>({v:r.em.v.map(p=>[...p]),f:r.em.f.map(f=>[...f]),e:r.em.edges.map(x=>[...x])});
  const restore=(r,s)=>{r.em.set(s.v.map(p=>[...p]),s.f.map(f=>[...f]),s.e.map(x=>[...x])); clearSel(); changed(r);};
  const setPos=(r,idx,arr)=>{idx.forEach((i,k)=>{r.em.v[i]=[...arr[k]];}); changed(r);};
  const restoreT=(c,p,v,q,m)=>{c.r.mesh.position.copy(p); if(q) c.r.q.copy(q); if(m) c.r.m=[...m]; c.idx.forEach((i,k)=>{c.r.em.v[i]=[...v[k]];}); rebuildGeo(c.r); set({tick:performance.now()});};
  const shift=(r,idx,a,t)=>{
    if(idx){idx.forEach(i=>{for(let j=0;j<3;j++) r.em.v[i][j]+=a.getComponent(j)*t;}); changed(r);}
    else{r.mesh.position.addScaledVector(a,t); set({tick:performance.now()});}
  };
  const record=(fn,keep)=>{
    const r=active,sb=selSnap(),before=snap(r); fn(); const after=snap(r);
    if(!keep) clearSel();
    const sa=selSnap(); changed(r);
    history.push({undo:()=>{restore(r,before);applySel(sb);},redo:()=>{restore(r,after);applySel(sa);}});
  };
  const recordOp=op=>{   // Netzoperation (Extrudieren, Unterteilen): liefert die neue Auswahl oder null
    if(state.mode!=='edit'||!active) return false;
    const r=active,sb=selSnap(),before=snap(r),res=op(em,S);
    if(!res) return false;
    S.v=res.v; S.e=res.e; S.f=res.f; act.v=act.e=act.f=null;
    const after=snap(r),sa=selSnap(); changed(r);
    history.push({undo:()=>{restore(r,before);applySel(sb);},redo:()=>{restore(r,after);applySel(sa);}});
    return true;
  };

  // Gleiten (Blender GG): gewählte Punkte wandern entlang einer anliegenden Kante; die Kante folgt der Ziehrichtung
  let sl=null;
  function startSlide(e){
    controls.enabled=false; dom.setPointerCapture(e.pointerId);
    const idx=[...S.v];
    sl={r:active,x:e.clientX,y:e.clientY,idx,all:em.v.map(p=>[...p]),moved:false,
        nb:idx.map(i=>em.edges.flatMap(([a,b])=>a===i?[b]:b===i?[a]:[]))};
  }
  function moveSlide(e){
    const dx=e.clientX-sl.x,dy=e.clientY-sl.y;
    if(!sl.moved&&Math.hypot(dx,dy)<tapPx) return;
    sl.moved=true;
    const rr=dom.getBoundingClientRect(); sl.r.mesh.updateMatrixWorld();
    const P=v=>{const q=new THREE.Vector3(...v).applyMatrix4(sl.r.mesh.matrixWorld).project(cam); return [(q.x+1)/2*rr.width,(1-q.y)/2*rr.height];};
    sl.idx.forEach((i,k)=>{
      const o=sl.all[i],p0=P(o); let best=null,bc=0;
      sl.nb[k].forEach(n=>{
        const p1=P(sl.all[n]),ex=p1[0]-p0[0],ey=p1[1]-p0[1],L=Math.hypot(ex,ey)||1;
        const c=(dx*ex+dy*ey)/(L*Math.hypot(dx,dy)||1);
        if(c>bc){bc=c;best={n,f:Math.min(1,Math.max(0,(dx*ex+dy*ey)/(L*L)))};}
      });
      sl.r.em.v[i]=best?o.map((x,j)=>x+(sl.all[best.n][j]-x)*best.f):[...o];
    });
    changed(sl.r);
  }
  function endSlide(){
    controls.enabled=true; const s=sl; sl=null;
    if(!s||!s.moved) return false;
    const r=s.r,idx=s.idx,a=idx.map(i=>[...s.all[i]]),b=idx.map(i=>[...r.em.v[i]]);
    history.push({undo:()=>setPos(r,idx,a),redo:()=>setPos(r,idx,b)});
    return true;
  }

  // Inset (Breite ziehen) und Loop Cut (Kante antippen, ziehen verschiebt den Schnitt); Loslassen = ein Undo-Schritt
  let op=null;
  function startOp(e){
    const rr=dom.getBoundingClientRect(),x=e.clientX-rr.left,y=e.clientY-rr.top; obj.updateMatrixWorld(); cam.updateMatrixWorld();
    const P=v=>{const q=new THREE.Vector3(...v).applyMatrix4(obj.matrixWorld).project(cam); return [(q.x+1)/2*rr.width,(1-q.y)/2*rr.height];};
    const o={tool:state.tool,r:active,x:e.clientX,y:e.clientY,before:snap(active),sb:selSnap(),done:false};
    if(o.tool==='inset'){
      if(!S.f.size) return false;
      const c=centerW(),right=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0);
      const a=P(obj.worldToLocal(c.clone()).toArray()),b=P(obj.worldToLocal(c.clone().add(right)).toArray());
      o.unit=1/(Math.hypot(b[0]-a[0],b[1]-a[1])||1);   // Meter je Pixel am Auswahlmittelpunkt
    }else{
      let best=coarse?26:14;
      em.edges.forEach(([a,b])=>{
        const A=P(em.v[a]),B=P(em.v[b]),dx=B[0]-A[0],dy=B[1]-A[1],l2=dx*dx+dy*dy||1;
        const u=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/l2)),d=Math.hypot(A[0]+u*dx-x,A[1]+u*dy-y);
        if(d<best){best=d; o.edge=[a,b]; o.dir=[dx/l2,dy/l2];}
      });
      if(!o.edge||!applyOp(o,.5)) return false;
    }
    op=o; controls.enabled=false; dom.setPointerCapture(e.pointerId); return true;
  }
  function applyOp(o,val){
    restore(o.r,o.before); applySel(o.sb);
    const res=o.tool==='inset'?inset(em,S,val):loopCut(em,o.edge,val);
    if(res){S.v=res.v; S.e=res.e; S.f=res.f; act.v=act.e=act.f=null; o.done=true; changed(o.r);}
    return !!res;
  }
  function moveOp(e){
    const dx=e.clientX-op.x,dy=e.clientY-op.y;
    if(Math.hypot(dx,dy)<tapPx) return;
    applyOp(op,op.tool==='inset'?Math.hypot(dx,dy)*op.unit:Math.max(.02,Math.min(.98,.5+dx*op.dir[0]+dy*op.dir[1])));
  }
  function endOp(cancel){
    const o=op; op=null; controls.enabled=true;
    if(!o.done) return false;
    if(cancel){restore(o.r,o.before); applySel(o.sb); return true;}
    const r=o.r,after=snap(r),sa=selSnap();
    history.push({undo:()=>{restore(r,o.before);applySel(o.sb);},redo:()=>{restore(r,after);applySel(sa);}});
    return true;
  }

  // Gizmo-Ziehen: Verschieben (Achse), Drehen (Ring), Skalieren (Achse oder Mitte = gleichmäßig).
  // Objektmodus: alle gewählten Objekte (Drehpunkt = Mittelwert ihrer Ursprünge); Bearbeitungsmodus: gewählte Punkte um ihren Mittelpunkt.
  let drag=null;
  const ang=(c,x,y)=>{
    const rr=dom.getBoundingClientRect(),q=c.clone().project(cam);
    return Math.atan2(-(y-rr.top-(1-q.y)/2*rr.height),x-rr.left-(q.x+1)/2*rr.width);
  };
  const planeHit=(x,y,pl)=>{   // Zeigerstrahl mit einer Ebene schneiden
    const r=dom.getBoundingClientRect();
    rc.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),cam);
    return rc.ray.intersectPlane(pl,new THREE.Vector3());
  };
  const wholeOf=r=>({r,idx:r.em.v.map((_,i)=>i)});
  const getTargets=()=>snapTargets(state.mode==='edit'?[{r:active,idx:[...S.v]}]:selRecs().map(wholeOf));
  const snapTargets=list=>list
    .map(t=>({r:t.r,idx:t.idx,q:t.r.q.clone(),m:[...t.r.m],p:t.r.mesh.position.clone(),v:t.idx.map(i=>[...t.r.em.v[i]])}));
  // Wendet eine Transformation auf die Ziele an: Verschieben (a,t) oder xf (Drehen/Skalieren um den Drehpunkt c)
  function applyTargets(ts,c,edit,xf,a,t,dq){
    const V3=THREE.Vector3;
    ts.forEach(q=>{
      const pv=edit?c.clone().sub(q.p):new V3();   // Drehpunkt für die Punkte (Objektkoordinaten)
      if(!edit&&dq) q.r.q.copy(q.q).premultiply(dq);   // Objekt merkt sich die Gesamtdrehung
      if(!edit&&xf) q.r.m=[[1,0,0],[0,1,0],[0,0,1]].flatMap((_,j)=>xf(new V3(...q.m.slice(j*3,j*3+3))).toArray());
      if(!edit) q.r.mesh.position.copy(xf?c.clone().add(xf(q.p.clone().sub(c))):q.p.clone().addScaledVector(a,t));
      if(xf) q.idx.forEach((i,k)=>{q.r.em.v[i]=xf(new V3(...q.v[k]).sub(pv)).add(pv).toArray();});
      else if(edit) q.idx.forEach((i,k)=>{q.r.em.v[i]=q.v[k].map((x,j)=>x+a.getComponent(j)*t);});
      if(xf||edit) rebuildGeo(q.r);
    });
    set({tick:performance.now()});
  }
  function startDrag(e,h){
    down=null; controls.enabled=false; dom.setPointerCapture(e.pointerId);
    drag={tool:state.tool,edit:state.mode==='edit',axis:h.object.userData.axis,ts:getTargets(),x:e.clientX,y:e.clientY,total:0,c:gzA.position.clone(),L:gzA.scale.x,acc:0,last:0};
    if(drag.tool==='rotate') drag.last=ang(drag.c,e.clientX,e.clientY);
    if(drag.tool==='move'&&drag.axis===3){   // frei verschieben: in der Bildschirmebene (Draufsicht = XY-Ebene)
      drag.plane=new THREE.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new THREE.Vector3()),drag.c);
      drag.p0=planeHit(e.clientX,e.clientY,drag.plane);
    }
  }
  function doDrag(e){
    const d=drag,rr=dom.getBoundingClientRect(),V3=THREE.Vector3;
    const P=w=>{const q=w.clone().project(cam); return [(q.x+1)/2*rr.width,(1-q.y)/2*rr.height];};
    let t=0,a=null,xf=null,dq=null;
    if(d.tool==='move'&&d.axis===3){
      const hit=planeHit(e.clientX,e.clientY,d.plane); if(!hit||!d.p0) return;
      a=hit.sub(d.p0); t=1; d.total=a.length();
    }else if(d.tool==='move'){
      a=AX[d.axis]; const s0=P(d.c),s1=P(d.c.clone().add(a)),sx=s1[0]-s0[0],sy=s1[1]-s0[1];
      t=((e.clientX-d.x)*sx+(e.clientY-d.y)*sy)/((sx*sx+sy*sy)||1); d.total=t;
    }else if(d.tool==='rotate'){
      const ax=AX[d.axis],th=ang(d.c,e.clientX,e.clientY);
      let dd=th-d.last; dd=Math.atan2(Math.sin(dd),Math.cos(dd)); d.acc+=dd; d.last=th;
      const toCam=cam.isOrthographicCamera?cam.getWorldDirection(new V3()).negate():cam.position.clone().sub(d.c).normalize();
      const an=d.acc*(ax.dot(toCam)>=0?1:-1); d.total=an;
      const q=new THREE.Quaternion().setFromAxisAngle(ax,an); xf=v=>v.applyQuaternion(q); dq=q;
    }else{
      let f; const ax=d.axis===3?null:AX[d.axis];
      if(!ax) f=Math.exp(((e.clientX-d.x)-(e.clientY-d.y))/200);
      else{
        const s0=P(d.c),s1=P(d.c.clone().add(ax)),sx=s1[0]-s0[0],sy=s1[1]-s0[1];
        f=Math.max(.01,1+((e.clientX-d.x)*sx+(e.clientY-d.y)*sy)/((sx*sx+sy*sy)||1)/d.L);
      }
      d.total=f-1; xf=v=>{if(ax) v.addScaledVector(ax,ax.dot(v)*(f-1)); else v.multiplyScalar(f); return v;};
    }
    applyTargets(d.ts,d.c,d.edit,xf,a,t,dq);
  }
  const endDrag=()=>{
    if(!drag) return;
    controls.enabled=true; const d=drag; drag=null;
    if(Math.abs(d.total)<1e-6) return;
    pushTransform(d.ts);
  };
  const pushTransform=ts=>{
    const after=ts.map(c=>({p:c.r.mesh.position.clone(),q:c.r.q.clone(),m:[...c.r.m],v:c.idx.map(i=>[...c.r.em.v[i]])}));
    history.push({undo:()=>ts.forEach(c=>restoreT(c,c.p,c.v,c.q,c.m)),redo:()=>ts.forEach((c,k)=>restoreT(c,after[k].p,after[k].v,after[k].q,after[k].m))});
  };
  // VR: nächstes Element des aktiven Objekts am Zeigerstrahl (Toleranz als Winkel; auch verdeckte, bei Gleichstand das nähere)
  function vrElement(ray){
    if(!active||!pickable(active)||!obj.visible) return null;
    obj.updateMatrixWorld();
    const sm=state.sel;
    if(sm==='face'){const h=ray.intersectObject(obj,false)[0]; return h?{h:em.triFace[h.faceIndex],distance:h.distance}:null;}
    const W3=i=>new THREE.Vector3(...em.v[i]).applyMatrix4(obj.matrixWorld),o=ray.ray.origin,onRay=new THREE.Vector3(),cand=[];
    if(sm==='vertex') em.v.forEach((_,i)=>{
      const p=W3(i),dist=ray.ray.closestPointToPoint(p,onRay).distanceTo(o);
      cand.push({h:i,a:onRay.distanceTo(p)/(dist||1),distance:dist});
    });
    else em.edges.forEach(([a,b])=>{
      const d=Math.sqrt(Math.max(0,ray.ray.distanceSqToSegment(W3(a),W3(b),onRay))),dist=onRay.distanceTo(o);
      cand.push({h:key(a,b),a:d/(dist||1),distance:dist});
    });
    const min=cand.reduce((m,c)=>Math.min(m,c.a),Infinity);
    return min<.03?cand.filter(c=>c.a<=min+.004).sort((p,q)=>p.distance-q.distance)[0]:null;
  }
  // VR: 3D-Modus; Objektmodus wirkt auf ganze Objekte, Bearbeitungsmodus auf Punkte/Kanten/Flächen (wie am Bildschirm)
  // VR-Gizmo: zum Werkzeug passend an der Auswahl anzeigen (Größe nach Abstand zum Kopf)
  function vrGizmo(tool,head,lockN){   // lockN = Normalenachse der gesperrten 2D-Ebene (Three: 0/1/2) oder null
    gzM.visible=gzR.visible=gzS.visible=false;
    const edit=state.mode==='edit',has=!!active&&(edit?S.v.size>0:selRecs().length>0);
    const g={move:gzM,rotate:gzR,scale:gzS}[tool]; if(!g||!has) return null;
    g.position.copy(edit?centerW():centerObjs(selRecs())); g.scale.setScalar(head.distanceTo(g.position)*.15);
    // in der 2D-Ebene: keine Pfeile in Normalenrichtung, beim Drehen nur der Ring um die Normale
    g.children.slice(0,3).forEach((c,i)=>{const n=lockN!=null&&Math.abs(AX[i].getComponent(lockN))>.5; c.visible=lockN==null||(tool==='rotate'?n:!n);});
    g.visible=true; g.updateMatrixWorld(true); return g;
  }
  const vrEdit={
    gizmo:vrGizmo,
    pickGizmo:(ray,tool,head,lockN)=>{
      const g=vrGizmo(tool,head,lockN); if(!g) return null;
      const hs=ray.intersectObject(g,true).filter(x=>x.object.userData.axis===3||x.object.parent.visible),h=hs.find(x=>x.object.userData.axis===3)||hs[0]; if(!h) return null;
      const i=h.object.userData.axis;
      return {distance:h.distance,axis:i===3?null:AX[i].clone(),size:g.scale.x,g:{ts:getTargets(),c:g.position.clone(),edit:state.mode==='edit'}};
    },
    none:()=>pickObj(null,false),
    mode:m=>actions.setMode(m),
    selMode:m=>set({sel:m}),
    pickElement:ray=>{
      const h=vrElement(ray);
      if(!h&&active&&!state.add) selStep(()=>{clearSel(); set({tick:performance.now()});});   // ins Leere = Auswahl aufheben
      return h;
    },
    // Markieren (Zeigefinger): an-/abwählen, auch mehrere; verschoben wird erst nach der Bestätigung
    markElement:({h})=>{
      const k=state.sel==='vertex'?'v':state.sel==='edge'?'e':'f';
      selStep(()=>{
        const cur=S[k];
        if(cur.has(h)){cur.delete(h); if(act[k]===h) act[k]=null;} else {cur.add(h); act[k]=h;}
        set({tick:performance.now()});
      });
    },
    isMarked:({h})=>(state.sel==='vertex'?S.v:state.sel==='edge'?S.e:S.f).has(h),
    markObject:r=>selStep(()=>{r.sel=!r.sel; if(r.sel) activate(r); else if(r===active){const o=selRecs().pop(); if(o) activate(o);} syncList();}),
    marked:()=>selRecs().filter(o=>o.mesh.visible),
    hasMarked:()=>state.mode==='edit'?!!active&&S.v.size>0:selRecs().length>0,
    begin:()=>state.mode==='edit'?{ts:snapTargets([{r:active,idx:[...S.v]}]),c:centerW(),edit:true}:{ts:snapTargets(selRecs().map(wholeOf)),c:centerObjs(selRecs())},
    center:()=>state.mode==='edit'&&active&&S.v.size?centerW():active?new THREE.Box3().setFromObject(active.mesh).getCenter(new THREE.Vector3()):new THREE.Vector3(),
    overlay:show=>{ov.visible=show&&state.mode==='edit'&&!!active&&active.mesh.visible;},
    pick:ray=>{const h=ray.intersectObjects(objs.filter(pickable).map(o=>o.mesh),false)[0]; return h?{rec:h.object.userData.rec,distance:h.distance}:null;},
    exists:r=>objs.includes(r)&&r.mesh.visible,
    apply:(g,xf,a,dq)=>applyTargets(g.ts,g.c,!!g.edit,xf,a,1,dq),
    end:g=>pushTransform(g.ts),
    undo:()=>history.undo(),
    ensure:()=>{if(!objs.length) actions.addObject('cube');},
    exit:()=>{[gzM,gzR,gzS].forEach(g=>g.children.forEach(c=>{c.visible=true;})); set({tick:performance.now()});}
  };

  // Rahmenauswahl (Box Select): Ziehen zeichnet einen Rahmen, die Ansicht bleibt dabei stehen; gewählt wird alles im Rahmen, auch Verdecktes
  const rc=new THREE.Raycaster();
  let down=null,bx=null;
  const boxEl=document.createElement('div'); boxEl.className='boxsel'; boxEl.hidden=true; el.appendChild(boxEl);
  function startBox(e){
    dom.setPointerCapture(e.pointerId);
    const r=dom.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    bx={x0:x,y0:y,x1:x,y1:y,add:e.shiftKey||e.ctrlKey||e.metaKey||state.add};
  }
  function moveBox(e){
    const r=dom.getBoundingClientRect(); bx.x1=e.clientX-r.left; bx.y1=e.clientY-r.top;
    if(Math.hypot(bx.x1-bx.x0,bx.y1-bx.y0)<tapPx) return;
    boxEl.hidden=false;
    Object.assign(boxEl.style,{left:Math.min(bx.x0,bx.x1)+'px',top:Math.min(bx.y0,bx.y1)+'px',width:Math.abs(bx.x1-bx.x0)+'px',height:Math.abs(bx.y1-bx.y0)+'px'});
  }
  function endBox(){
    controls.enabled=true; const b=bx; bx=null; boxEl.hidden=true;
    if(!b||Math.hypot(b.x1-b.x0,b.y1-b.y0)<tapPx) return false;
    selStep(()=>applyBox(b)); return true;
  }
  function applyBox(b){
    const r=dom.getBoundingClientRect(),x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1);
    const P=(m,v)=>{const w=new THREE.Vector3(...v).applyMatrix4(m.matrixWorld),q=w.clone().project(cam);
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
    if(state.mode!=='edit'||!active){   // Objektmodus: Objekte, die den Rahmen berühren
      const hits=objs.filter(pickable).filter(o=>{
        o.mesh.updateMatrixWorld(); const Pv=o.em.v.map(v=>P(o.mesh,v));
        return Pv.some(inside)||o.em.edges.some(([a,c])=>hitSeg(Pv[a],Pv[c]));
      });
      if(!b.add) objs.forEach(o=>{o.sel=false;});
      hits.forEach(o=>{o.sel=true;});
      if(hits.length) activate(hits[hits.length-1]);
      syncList(); return;
    }
    obj.updateMatrixWorld();
    const sm=state.sel,cur=sm==='vertex'?S.v:sm==='edge'?S.e:S.f,Pv=em.v.map(v=>P(obj,v));
    if(!b.add){cur.clear(); act.v=act.e=act.f=null;}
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
    if(!e.isPrimary&&bx){bx=null; boxEl.hidden=true;}   // zweiter Finger: Rahmen abbrechen, Zoomen/Verschieben mit zwei Fingern
    if(!e.isPrimary&&op) endOp(true);
    down=(e.isPrimary&&e.button===0)?{x:e.clientX,y:e.clientY,t:performance.now()}:null;
    if(!down) return;
    if(gzA){
      const r=dom.getBoundingClientRect();
      rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
      gzA.updateMatrixWorld(true);
      const hs=rc.intersectObject(gzA,true),h=hs.find(x=>x.object.userData.axis===3)||hs[0];   // Mitte hat Vorrang
      if(h){startDrag(e,h); return;}
    }
    if(state.tool==='slide'&&state.mode==='edit'&&active&&S.v.size){startSlide(e); return;}
    if((state.tool==='inset'||state.tool==='loopcut')&&state.mode==='edit'&&active&&startOp(e)) return;
    if(state.tool==='select') startBox(e);   // Zaunselect: Ziehen zeichnet den Rahmen (die Drehung der Ansicht ist in diesem Werkzeug gesperrt)
  });
  dom.addEventListener('pointermove',e=>{
    if(!drag){ if(op) moveOp(e); else if(sl) moveSlide(e); else if(bx) moveBox(e); return; }
    doDrag(e);
  });
  dom.addEventListener('pointercancel',()=>{if(op) endOp(true); endDrag(); if(sl) endSlide(); if(bx){bx=null; boxEl.hidden=true; controls.enabled=true;}});
  dom.addEventListener('pointerup',e=>{
    if(drag){endDrag(); return;}
    if(op&&endOp()){down=null; return;}
    if(sl&&endSlide()){down=null; return;}
    if(bx&&endBox()){down=null; return;}
    const d=down; down=null;
    if(d&&e.isPrimary&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<tapPx&&performance.now()-d.t<tapMs) selStep(()=>click(e));
  });
  // Touch/Stift: Doppeltipp ins Leere hebt die Auswahl auf, auch bei aktivem „Auswahl erweitern“
  let emptyTap=null;
  function doubleEmpty(e,empty){
    const p=emptyTap; emptyTap=empty&&e.pointerType!=='mouse'?{x:e.clientX,y:e.clientY,t:performance.now()}:null;
    if(!emptyTap||!p||emptyTap.t-p.t>500||Math.hypot(p.x-emptyTap.x,p.y-emptyTap.y)>50) return false;
    emptyTap=null; return true;
  }
  function click(e){
    const r=dom.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const add=e.shiftKey||e.ctrlKey||e.metaKey||state.add;
    rc.setFromCamera(new THREE.Vector2(x/r.width*2-1,1-y/r.height*2),cam);
    if(state.mode==='object'||!active){
      const list=objs.filter(pickable).map(o=>o.mesh);
      list.forEach(m=>m.updateMatrixWorld());
      const hit=rc.intersectObjects(list,false)[0];
      pickObj(hit?hit.object.userData.rec:null,add);
      if(doubleEmpty(e,!hit)){objs.forEach(o=>{o.sel=false;}); syncList();}
      return;
    }
    obj.updateMatrixWorld();
    const th=coarse?26:12,sm=state.sel; let hit=null;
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
      if(cand.length){
        const md=Math.min(...cand.map(o=>o.d));
        if(md<th) hit=cand.filter(o=>o.d<=md+2).sort((p,q)=>p.z-q.z)[0].h;
      }
    }
    const kk=sm==='vertex'?'v':sm==='edge'?'e':'f',cur=sm==='vertex'?S.v:sm==='edge'?S.e:S.f;
    if(doubleEmpty(e,hit===null)) clearSel();
    else if(hit===null){ if(!add){cur.clear(); act[kk]=null;} }
    else if(add){ if(cur.has(hit)){cur.delete(hit); if(act[kk]===hit) act[kk]=null;} else {cur.add(hit); act[kk]=hit;} }
    else{ cur.clear(); cur.add(hit); act[kk]=hit; }
    set({tick:performance.now()});
  }

  // Aktionen
  actions.setMode=m=>{
    if(m==='edit'){
      if(!active) return;
      if(!active.sel) objs.forEach(o=>{o.sel=o===active;});   // Bearbeiten wirkt auf das aktive Objekt
      set({mode:'edit'}); syncList();
    }else set({mode:'object'});
  };
  const doDelete=kind=>{
    if(state.mode!=='edit'||!active) return;
    const n=kind==='vert'?S.v.size:kind==='edge'?S.e.size:S.f.size;
    if(n) record(()=>em.delete(kind,S));
  };
  actions.del=()=>doDelete(state.sel==='vertex'?'vert':state.sel==='edge'?'edge':'onlyfaces');
  actions.delMenu=doDelete;
  actions.makeFace=()=>{
    if(state.mode!=='edit'||!active||S.v.size<3) return;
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
    if(state.mode!=='edit'||!active||S.v.size<2) return;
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
    const a=AX[axis];
    if(state.mode==='edit'){
      const r=active,idx=[...S.v];
      shift(r,idx,a,t); history.push({undo:()=>shift(r,idx,a,-t),redo:()=>shift(r,idx,a,t)});
    }else{
      const rs=selRecs();
      rs.forEach(r=>shift(r,null,a,t));
      history.push({undo:()=>rs.forEach(r=>shift(r,null,a,-t)),redo:()=>rs.forEach(r=>shift(r,null,a,t))});
    }
  };
  actions.duplicate=()=>{   // Umschalt+D: Auswahl kopieren (Punkte, Kanten dazwischen, vollständig gewählte Flächen); Kopie wird gewählt
    if(state.mode!=='edit'||!active||!S.v.size) return;
    const map=new Map(),oldE=em.edges.map(x=>[...x]),oldF=em.f.map(f=>[...f]);
    record(()=>{
      [...S.v].forEach(i=>{map.set(i,em.v.length); em.v.push([...em.v[i]]);});
      const ne=[],nf=[];
      oldE.forEach(([a,b])=>{if(map.has(a)&&map.has(b)){const x=map.get(a),y=map.get(b); em.e.push([Math.min(x,y),Math.max(x,y)]); ne.push(key(x,y));}});
      oldF.forEach(f=>{if(f.every(j=>map.has(j))){nf.push(em.f.length); em.f.push(f.map(j=>map.get(j)));}});
      S.v=new Set(map.values()); S.e=new Set(ne); S.f=new Set(nf); act.v=act.e=act.f=null;
    },true);
    set({tool:'move'});
  };
  actions.extrude=()=>{if(recordOp(extrude)) set({tool:'move'});};
  actions.connect=()=>{
    recordOp((m,s)=>{
      cam.updateMatrixWorld(); const V3=THREE.Vector3;
      return connect(m,s,{R:new V3().setFromMatrixColumn(cam.matrixWorld,0).toArray(),U:new V3().setFromMatrixColumn(cam.matrixWorld,1).toArray(),fwd:cam.getWorldDirection(new V3()).toArray()});
    });
  };
  actions.subdivide=()=>{recordOp(subdivide);};
  // Zahleneingabe (Transformieren-Panel): relativ drehen/skalieren, Abmessungen setzen; Drehpunkt = Mittelpunkt der Auswahl
  const xfAct=(xf,dq)=>{
    if(!state.median) return;
    const edit=state.mode==='edit',ts=getTargets();
    applyTargets(ts,edit?centerW():centerObjs(selRecs()),edit,xf,null,0,dq);
    const after=ts.map(c=>({p:c.r.mesh.position.clone(),q:c.r.q.clone(),m:[...c.r.m],v:c.idx.map(i=>[...c.r.em.v[i]])}));
    history.push({undo:()=>ts.forEach(c=>restoreT(c,c.p,c.v,c.q,c.m)),redo:()=>ts.forEach((c,k)=>restoreT(c,after[k].p,after[k].v,after[k].q,after[k].m))});
  };
  actions.rotateBy=(axis,deg)=>{
    if(!Number.isFinite(deg)||Math.abs(deg)<1e-9) return;
    const q=new THREE.Quaternion().setFromAxisAngle(AX[axis],deg*Math.PI/180); xfAct(v=>v.applyQuaternion(q),q);
  };
  actions.scaleBy=(axis,f)=>{
    if(!Number.isFinite(f)||f<=0||Math.abs(f-1)<1e-9) return;
    const ax=AX[axis]; xfAct(v=>{v.addScaledVector(ax,ax.dot(v)*(f-1)); return v;});
  };
  actions.setRotation=(axis,deg)=>{   // Objektmodus: Drehwert des aktiven Objekts absolut setzen (alle gewählten Objekte drehen um denselben Betrag)
    if(state.mode==='edit'||!active||!Number.isFinite(deg)) return;
    const cur=eulerDeg(active.q); cur[axis]=deg;
    const delta=quatFromDeg(cur).multiply(active.q.clone().invert()).normalize();   // delta · aktuell = Ziel
    if(Math.abs(delta.w)>1-1e-12) return;
    xfAct(v=>v.applyQuaternion(delta),delta);
  };
  actions.setDimension=(axis,val)=>{
    const d=state.dims&&state.dims[axis];
    if(!d||d<1e-9||!(val>0)) return;
    actions.scaleBy(axis,val/d);
  };
  actions.deselect=()=>selStep(()=>{
    if(state.mode==='edit'){clearSel(); set({tick:performance.now()});}
    else{objs.forEach(o=>{o.sel=false;}); syncList();}
  });
  actions.addObject=kind=>{   // Hinzufügen im Objektmodus: Ebene, Kreis, Würfel (am Ursprung, wie Blenders 3D-Cursor); das neue Objekt ist gewählt
    if(state.mode==='edit'||!PRIM[kind]) return;
    const sb=selSnap(),r=makeObject('o.'+kind,PRIM[kind](),new THREE.Vector3(0,PRIM_Y[kind],0));
    objs.forEach(o=>{o.sel=false;}); r.sel=true; attach(r); activate(r); syncList();
    const sa=selSnap();
    history.push({undo:()=>{detach(r); applySel(sb);},redo:()=>{attach(r); applySel(sa);}});
  };
  actions.deleteObject=()=>{   // Entf im Objektmodus: alle gewählten Objekte löschen (Undo bringt sie zurück)
    if(state.mode==='edit') return;
    const rs=selRecs(); if(!rs.length) return;
    const sb=selSnap();
    rs.forEach(detach); objs.forEach(o=>{o.sel=false;}); syncList();
    const sa=selSnap();
    history.push({undo:()=>{rs.forEach(attach); applySel(sb);},redo:()=>{rs.forEach(detach); applySel(sa);}});
  };
  actions.renameObject=(id,name)=>{
    const r=objs.find(x=>x.id===id); if(!r) return;
    const old=r.label,nv=(name||'').trim()||null; if(nv===old) return;
    r.label=nv; syncList();
    history.push({undo:()=>{r.label=old; syncList();},redo:()=>{r.label=nv; syncList();}});
  };
  actions.moveToLayer=(ids,lid)=>{   // Objekte in eine Ebene fallen lassen (lid = null: ohne Ebene)
    const rs=objs.filter(o=>ids.includes(o.id)&&o.layer!==lid); if(!rs.length) return;
    const old=rs.map(r=>r.layer),chg=ls=>{rs.forEach((r,i)=>{r.layer=ls[i];}); syncList();};
    chg(rs.map(()=>lid)); history.push({undo:()=>chg(old),redo:()=>chg(rs.map(()=>lid))});
  };
  actions.moveObjectsLayer=(from,to)=>{objs.forEach(o=>{if(o.layer===from) o.layer=to;}); syncList();};
  actions.selectObject=(id,add)=>{
    if(state.mode==='edit') return;
    const r=objs.find(x=>x.id===id); if(!r||!pickable(r)) return;
    selStep(()=>pickObj(r,add));
  };
  actions.objToggle=(id,p)=>{
    const r=objs.find(x=>x.id===id); if(!r) return;
    r[p]=!r[p];
    if(!r.visible||r.locked) r.sel=false;
    syncList();
  };

  // Objekte kopieren (Umschalt+D im Objektmodus): Kopie am selben Ort, teilt das Material, wird gewählt; danach Verschieben-Werkzeug
  actions.duplicateObjects=()=>{
    if(state.mode==='edit') return;
    const rs=selRecs(); if(!rs.length) return;
    const sb=selSnap(),used=new Set(objs.map(o=>o.label).filter(Boolean));
    const nextLabel=l=>{
      const base=l.replace(/\.\d{3}$/,''); let k=1;
      while(used.has(`${base}.${String(k).padStart(3,'0')}`)) k++;
      const nl=`${base}.${String(k).padStart(3,'0')}`; used.add(nl); return nl;
    };
    const cs=rs.map(r=>{
      const c=makeObject(r.key,new EditMesh(r.em.v.map(p=>[...p]),r.em.f.map(f=>[...f]),r.em.edges.map(x=>[...x])),r.mesh.position,r.matId,
        {q:r.q.clone(),m:r.m,mods:structuredClone(r.mods)});
      c.layer=r.layer; if(r.label) c.label=nextLabel(r.label); return c;
    });
    objs.forEach(o=>{o.sel=false;}); cs.forEach(c=>{c.sel=true; attach(c);}); activate(cs[cs.length-1]); syncList();
    set({tool:'move'});
    const sa=selSnap();
    history.push({undo:()=>{cs.forEach(detach); applySel(sb);},redo:()=>{cs.forEach(attach); applySel(sa);}});
  };

  // Objekte zusammenfassen (wie Blender Strg+J): alle gewählten gehen in das aktive; Name, Ebene, Material, Modifikator vom aktiven
  actions.joinObjects=()=>{
    const t=active,rs=selRecs().filter(r=>r!==t);
    if(state.mode==='edit'||!t||!t.sel||!rs.length) return;
    const sb=selSnap(),before=snap(t),m=snap(t);
    rs.forEach(r=>{
      const n=m.v.length,d=r.mesh.position.clone().sub(t.mesh.position).toArray();
      r.em.v.forEach(p=>m.v.push(p.map((x,k)=>x+d[k])));
      r.em.f.forEach(f=>m.f.push(f.map(i=>i+n)));
      r.em.edges.forEach(e=>m.e.push(e.map(i=>i+n)));
    });
    const run=()=>{rs.forEach(detach); restore(t,m); objs.forEach(o=>{o.sel=o===t;}); activate(t); syncList();};
    run(); const sa=selSnap();
    history.push({undo:()=>{rs.forEach(attach); restore(t,before); applySel(sb);},redo:()=>{run(); applySel(sa);}});
  };
  // Transformation anwenden (wie Blender Strg+A): loc = Ursprung nach 0/0/0, rot = Drehwert auf 0; das Netz bleibt sichtbar am Platz
  actions.applyTransform=kind=>{
    if(state.mode==='edit') return;
    const cs=selRecs().map(r=>{
      const c={r,idx:r.em.v.map((_,i)=>i)},p=r.mesh.position,q=r.q;
      const b={p:p.clone(),q:q.clone(),m:[...r.m],v:r.em.v.map(x=>[...x])},a={p:p.clone(),q:q.clone(),m:[...r.m],v:b.v};
      if(kind!=='rot'){a.v=b.v.map(x=>x.map((n,k)=>n+p.getComponent(k))); a.p.set(0,0,0);}
      if(kind==='rot') a.m=new THREE.Matrix3().fromArray(mat9(q)).invert().multiply(new THREE.Matrix3().fromArray(r.m)).toArray();   // Skalierung bleibt
      if(kind==='all') a.m=mat9(new THREE.Quaternion());
      if(kind!=='loc') a.q.identity();
      return {c,a,b};
    });
    if(!cs.length) return;
    const put=k=>cs.forEach(x=>restoreT(x.c,x[k].p,x[k].v,x[k].q,x[k].m));
    put('a'); history.push({undo:()=>put('b'),redo:()=>put('a')});
  };
  const putMods=(r,list)=>{r.mods=structuredClone(list); rebuildGeo(r); syncList(); set({tick:performance.now()});};
  const editMods=fn=>{   // ändert den Stapel des aktiven Objekts als ein Undo-Schritt
    const r=active; if(!r) return;
    const old=structuredClone(r.mods),nv=structuredClone(r.mods);
    if(fn(nv)===false||JSON.stringify(old)===JSON.stringify(nv)) return;
    putMods(r,nv); history.push({undo:()=>putMods(r,old),redo:()=>putMods(r,nv)});
  };
  actions.addMod=mod=>editMods(l=>{l.push(mod);});   // neuer Modifikator kommt ans Ende (wie Blender)
  actions.setMod=(i,mod)=>editMods(l=>{if(!l[i]) return false; l[i]=mod;});
  actions.removeMod=i=>editMods(l=>{l.splice(i,1);});
  actions.moveMod=(i,j)=>editMods(l=>{if(!l[i]||!l[j]) return false; l.splice(j,0,l.splice(i,1)[0]);});
  actions.foldMod=i=>{const m=active?.mods[i]; if(m){m.min=!m.min; syncList();}};   // nur Anzeige, kein Undo-Schritt
  // Anwenden: das Ergebnis dieses Modifikators wird zum Grundnetz, der Modifikator entfällt
  actions.applyMod=i=>{
    const r=active; if(!r||!r.mods[i]) return;
    const sb=selSnap(),before=snap(r),list=structuredClone(r.mods),res=applyOne(r.em,list[i],r),rest=list.filter((_,k)=>k!==i);
    const after={v:res.v.map(p=>[...p]),f:res.f.map(f=>[...f]),e:res.edges.map(x=>[...x])};
    const run=()=>{r.mods=structuredClone(rest); restore(r,after); syncList();};
    run(); const sa=selSnap();
    history.push({undo:()=>{r.mods=structuredClone(list); restore(r,before); syncList(); applySel(sb);},redo:()=>{run(); applySel(sa);}});
  };
  // Normalen wenden: Umlaufrichtung umkehren. Bearbeitungsmodus: gewählte Flächen (ohne Auswahl alle), Objektmodus: gewählte Objekte
  actions.flipNormals=()=>{
    if(state.mode==='edit'){
      if(active&&em.f.length) record(()=>em.f.forEach((f,i)=>{if(!S.f.size||S.f.has(i)) f.reverse();}),true);
      return;
    }
    const rs=selRecs(); if(!rs.length) return;
    const flip=()=>{rs.forEach(r=>{r.em.f.forEach(f=>f.reverse()); rebuildGeo(r);}); set({tick:performance.now()});};
    flip(); history.push({undo:flip,redo:flip});
  };
  // Ursprung in den Schwerpunkt; das Netz bleibt sichtbar am Platz
  actions.centerOrigin=()=>{
    const cs=(state.mode==='edit'?(active?[active]:[]):selRecs()).map(r=>{
      const c={r,idx:r.em.v.map((_,i)=>i)},s=centroid(r.em);
      const b={p:r.mesh.position.clone(),v:r.em.v.map(x=>[...x])};
      const a={p:b.p.clone().add(s),v:b.v.map(x=>x.map((n,k)=>n-s.getComponent(k)))};
      return {c,a,b};
    });
    if(!cs.length) return;
    const put=k=>cs.forEach(x=>restoreT(x.c,x[k].p,x[k].v));
    put('a'); history.push({undo:()=>put('b'),redo:()=>put('a')});
  };

  // Material zuweisen / bearbeiten (Material-Panel). Regler wirken live, der Undo-Schritt entsteht beim Loslassen.
  actions.matSet=(id,p)=>{
    const m=mats.get(id); if(!m) return;
    if(!m._before) m._before={color:m.color,transparency:m.transparency,gloss:m.gloss};
    Object.assign(m,p); applyMat(m);
    const e=state.materials.find(x=>x.id===id); if(e) Object.assign(e,p);
    set({tick:performance.now()});
  };
  actions.matCommit=id=>{
    const m=mats.get(id); if(!m||!m._before) return;
    const b=m._before,a={color:m.color,transparency:m.transparency,gloss:m.gloss}; m._before=null;
    if(JSON.stringify(a)===JSON.stringify(b)) return;
    const put=v=>{Object.assign(m,v); applyMat(m); syncMats(); set({tick:performance.now()});};
    history.push({undo:()=>put(b),redo:()=>put(a)});
  };
  const matTargets=()=>{const rs=selRecs(); return rs.length?rs:(active?[active]:[]);};
  const setMats=(rs,ids)=>{rs.forEach((r,i)=>{r.matId=ids[i];}); syncList(); set({tick:performance.now()});};
  actions.assignMaterial=id=>{
    const rs=matTargets(); if(!mats.has(id)||!rs.length) return;
    const old=rs.map(r=>r.matId); if(old.every(x=>x===id)) return;
    setMats(rs,rs.map(()=>id)); history.push({undo:()=>setMats(rs,old),redo:()=>setMats(rs,rs.map(()=>id))});
  };
  actions.newMaterial=()=>{   // Kopie des Materials des aktiven Objekts, den gewählten Objekten zugewiesen
    const rs=matTargets(); if(!rs.length) return;
    const src=matOf(active||rs[0]),old=rs.map(r=>r.matId);
    const m=newMaterial({color:src.color,transparency:src.transparency,gloss:src.gloss,image:src.image,tex:src.tex,imgBytes:src.imgBytes,imgMime:src.imgMime});
    setMats(rs,rs.map(()=>m.id)); history.push({undo:()=>setMats(rs,old),redo:()=>setMats(rs,rs.map(()=>m.id))});
  };
  actions.renameMaterial=(id,name)=>{
    const m=mats.get(id); if(!m) return;
    const old=m.label,nv=(name||'').trim()||null; if(nv===old) return;
    const put=l=>{m.label=l; syncMats();};
    put(nv); history.push({undo:()=>put(old),redo:()=>put(nv)});
  };
  const texFromBlob=(blob,name)=>new Promise(res=>{
    const url=URL.createObjectURL(blob),img=new Image();
    img.onload=()=>{
      const tex=new THREE.Texture(img); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8; tex.needsUpdate=true;
      URL.revokeObjectURL(url); res({tex,aspect:img.height/img.width,name});
    };
    img.onerror=()=>{URL.revokeObjectURL(url); res(null);};
    img.src=url;
  });
  const loadTexture=async file=>{   // behält die Originalbytes, damit das Bild unverändert in der Projektdatei landet
    try{
      let bytes=new Uint8Array(await file.arrayBuffer()),mime=file.type||'image/jpeg';
      let r=await texFromBlob(new Blob([bytes],{type:mime}),file.name);
      if(!r) throw new Error('decode');
      // Handyfotos sprengen oft Textur- und Speichergrenzen: verkleinern (auch fremde Formate wie HEIC → JPG)
      const img=r.tex.image,max=coarse?2048:4096,k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
      if(k<1||!/^image\/(jpeg|png)$/.test(mime)){
        const c=document.createElement('canvas'); c.width=Math.round(img.naturalWidth*k); c.height=Math.round(img.naturalHeight*k);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        mime=mime==='image/png'?'image/png':'image/jpeg';
        const small=await new Promise(res=>c.toBlob(res,mime,.9));
        bytes=new Uint8Array(await small.arrayBuffer()); r.tex.dispose();
        r=await texFromBlob(small,file.name); if(!r) throw new Error('decode');
      }
      return {...r,bytes,mime};
    }catch(err){alert(t('img.err')+' '+(err.message||err.name)); return null;}
  };
  const setImg=(m,tex,name,color,bytes,mime)=>{
    m.tex=tex; m.image=name; m.imgBytes=bytes||null; m.imgMime=mime||null; if(color) m.color=color;
    applyMat(m); syncMats(); set({tick:performance.now()});
  };
  actions.linkImage=async file=>{   // Bild mit dem Material des aktiven Objekts verknüpfen (Farbe wird dabei weiß, damit das Bild nicht abgedunkelt wird)
    if(!file||!active) return;
    const m=matOf(active),res=await loadTexture(file); if(!res) return;
    const old={tex:m.tex,image:m.image,color:m.color,bytes:m.imgBytes,mime:m.imgMime};
    setImg(m,res.tex,res.name,'#ffffff',res.bytes,res.mime);
    history.push({undo:()=>setImg(m,old.tex,old.image,old.color,old.bytes,old.mime),redo:()=>setImg(m,res.tex,res.name,'#ffffff',res.bytes,res.mime)});
  };
  actions.unlinkImage=()=>{
    if(!active) return;
    const m=matOf(active); if(!m.tex) return;
    const old={tex:m.tex,image:m.image,bytes:m.imgBytes,mime:m.imgMime};
    setImg(m,null,null,null,null,null);
    history.push({undo:()=>setImg(m,old.tex,old.image,null,old.bytes,old.mime),redo:()=>setImg(m,null,null,null,null,null)});
  };
  actions.loadImage=async file=>{   // Datei → Bild laden: das Bild wird auf eine Fläche projiziert, die wie jedes Objekt behandelt wird
    if(!file) return;
    if(state.mode==='edit') actions.setMode('object');
    const res=await loadTexture(file); if(!res) return;
    const W=10,H=W*res.aspect,base=file.name.replace(/\.[^.]+$/,'');
    const sb=selSnap(),m=newMaterial({color:'#ffffff',label:base,image:res.name,tex:res.tex,imgBytes:res.bytes,imgMime:res.mime});
    const r=makeObject('o.image',new EditMesh([[-W/2,0,-H/2],[W/2,0,-H/2],[W/2,0,H/2],[-W/2,0,H/2]],[[0,3,2,1]]),new THREE.Vector3(0,0,0),m.id);
    r.label=base;
    objs.forEach(o=>{o.sel=false;}); r.sel=true; attach(r); activate(r); syncList();
    const sa=selSnap();
    history.push({undo:()=>{detach(r); applySel(sb);},redo:()=>{attach(r); applySel(sa);}});
  };

  actions.addMeshes=list=>{   // Import: Netze als neue Objekte mit einfachem Material, ein Undo-Schritt
    const sb=selSnap();
    const cs=list.map(d=>{
      const c=new THREE.Box3().setFromPoints(d.v.map(p=>new THREE.Vector3(...p))).getCenter(new THREE.Vector3());
      const m=newMaterial({label:d.name,color:d.color,transparency:d.transparency,gloss:d.gloss});
      const r=makeObject('o.cube',new EditMesh(d.v.map(p=>[p[0]-c.x,p[1]-c.y,p[2]-c.z]),d.f),c,m.id);
      r.label=d.name; return r;
    });
    objs.forEach(o=>{o.sel=false;}); cs.forEach(r=>{r.sel=true; attach(r);}); activate(cs[cs.length-1]); syncList();
    const sa=selSnap();
    history.push({undo:()=>{cs.forEach(detach); applySel(sb);},redo:()=>{cs.forEach(attach); applySel(sa);}});
  };

  // Projekt lesen/setzen (Datei, Autosave): interne Form = Three-Achsen; die Umrechnung auf Blender-Achsen macht core/project.js
  const defaultData=()=>{
    const c=cube(1);
    return {layers:[],activeLayer:null,
      materials:[{id:1,key:'m.new',n:0,label:null,color:'#c8c8c8',transparency:0,gloss:.3,image:null}],
      objects:[{id:1,key:'o.cube',n:0,label:null,layer:null,mat:1,visible:true,locked:false,pos:[0,PRIM_Y.cube,0],v:c.v.map(p=>[...p]),e:c.edges.map(x=>[...x]),f:c.f.map(f=>[...f])}]};
  };
  actions.getProject=()=>({
    layers:state.layers.map(l=>({...l})),activeLayer:state.activeLayer,animations:[],
    materials:[...mats.values()].map(m=>({id:m.id,key:m.key,n:m.n,label:m.label,color:m.color,transparency:m.transparency,gloss:m.gloss,
      image:m.image&&m.imgBytes?{name:m.image,mime:m.imgMime,bytes:m.imgBytes}:null})),
    objects:objs.map(o=>({id:o.id,key:o.key,n:o.n,label:o.label,layer:o.layer,mat:o.matId,visible:o.visible,locked:o.locked,mods:structuredClone(o.mods),m:[...o.m],
      pos:o.mesh.position.toArray(),rot:eulerDeg(o.q),v:o.em.v.map(p=>[...p]),e:o.em.edges.map(x=>[...x]),f:o.em.f.map(f=>[...f])}))
  });
  actions.setProject=async P=>{
    objs.forEach(r=>{scene.remove(r.mesh); r.mesh.geometry.dispose();}); objs.length=0;
    active=null; em=null; obj=null; clearSel(); if(ov.parent) ov.parent.remove(ov);
    mats.clear(); Object.keys(counts).forEach(k=>{delete counts[k];});
    P.materials.forEach(d=>{
      const m={...d,image:d.image?d.image.name:null,imgBytes:d.image?d.image.bytes:null,imgMime:d.image?d.image.mime:null,tex:null};
      m.three=new THREE.MeshStandardMaterial({...po});
      applyMat(m); mats.set(m.id,m);
    });
    mid=Math.max(0,...P.materials.map(m=>m.id));
    mcount=Math.max(-1,...P.materials.filter(m=>m.key==='m.new').map(m=>m.n));
    P.objects.forEach(d=>{
      const emesh=new EditMesh(d.v.map(p=>[...p]),d.f.map(f=>[...f]),d.e.map(x=>[...x]));
      const r=makeObject(d.key,emesh,new THREE.Vector3(...d.pos),mats.has(d.mat)?d.mat:undefined,{id:d.id,n:d.n,label:d.label,layer:d.layer,visible:d.visible,locked:d.locked,mods:structuredClone(d.mods||[]),m:d.m||null,q:quatFromDeg(d.rot||[0,0,0])});
      counts[d.key]=Math.max(counts[d.key]??-1,d.n); scene.add(r.mesh); objs.push(r);
    });
    uid=Math.max(0,...P.objects.map(o=>o.id));
    set({layers:P.layers.map(l=>({...l})),activeLayer:P.activeLayer,mode:'object',selObj:false});
    activate(objs[objs.length-1]||null);
    syncMats(); syncList();
    await Promise.all([...mats.values()].filter(m=>m.imgBytes).map(async m=>{
      const r=await texFromBlob(new Blob([m.imgBytes],{type:m.imgMime||'image/jpeg'}),m.image);
      if(r){m.tex=r.tex; applyMat(m);}
    }));
    set({tick:performance.now()});
  };
  actions.newProject=()=>actions.setProject(defaultData());
  actions.undo=()=>history.undo();
  actions.redo=()=>history.redo();

  // Mausrad: Standardrichtung (zum Umkehren INVERT_WHEEL auf true stellen); Pinch auf dem iPad bleibt unverändert
  const INVERT_WHEEL=false;
  dom.addEventListener('wheel',e=>{
    if(!INVERT_WHEEL||e.inv) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const ev=new WheelEvent('wheel',{deltaX:-e.deltaX,deltaY:-e.deltaY,deltaZ:e.deltaZ,deltaMode:e.deltaMode,clientX:e.clientX,clientY:e.clientY,
      ctrlKey:e.ctrlKey,shiftKey:e.shiftKey,altKey:e.altKey,metaKey:e.metaKey,bubbles:true,cancelable:true});
    ev.inv=true; dom.dispatchEvent(ev);
  },{capture:true,passive:false});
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
    // exakte Zielrichtung; Ober-/Unteransicht mit minimalem Versatz nach +Z (Three), damit "oben" auf dem Bildschirm eindeutig ist
    const end=new THREE.Vector3(...dir);
    if(Math.abs(end.y)>.5) end.set(0,Math.sign(end.y)*Math.cos(1e-4),Math.sin(1e-4));
    const tg=controls.target,dist=cam.position.distanceTo(tg),from=cam.position.clone().sub(tg).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(from,end);
    controls.enableDamping=false; controls.update();   // Restträgheit der Drehung abschalten, sonst bleibt die Ansicht schief
    const t0=performance.now(); animating=true; cancelAnimationFrame(animId);
    const step=now=>{
      const k=Math.min(1,(now-t0)/250),ease=k*k*(3-2*k);
      const d=k>=1?end:from.clone().applyQuaternion(new THREE.Quaternion().slerp(q,ease));
      cam.position.copy(tg).addScaledVector(d,dist);
      controls.update();
      if(k<1) animId=requestAnimationFrame(step);
      else {animating=false; controls.enableDamping=true; lastQ.copy(cam.quaternion);}
    };
    animId=requestAnimationFrame(step);
  }
  const vc=mountViewCube(el,()=>cam,{view:viewTo,toggleProj:()=>setOrtho(!state.ortho)});
  const applyView=()=>{
    const lk=state.ortho&&state.viewLock,bt=state.tool==='select';   // Rahmenauswahl: ein Finger/linke Maustaste zeichnet nur den Rahmen
    controls.enableRotate=!(lk||bt);
    controls.mouseButtons.LEFT=bt?null:lk?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;
    controls.touches.ONE=bt?null:lk?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;
  };
  on(applyView); applyView();

  function outlinePass(){   // Umriss der gewählten Objekte (nur im Objektmodus)
    if(state.mode==='edit') return;
    const sr=selRecs().filter(o=>o.mesh.visible); if(!sr.length) return;
    const saved=objs.map(o=>[o.mesh.material,o.mesh.visible]);
    objs.forEach(o=>{if(o.sel) o.mesh.material=o===active?mGreen:mRed; else o.mesh.visible=false;});
    const bgSave=scene.background; scene.background=null;
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(rt); renderer.clear();
    cam.layers.set(1); renderer.render(scene,cam); cam.layers.set(0);
    renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate=true; scene.background=bgSave;
    objs.forEach((o,i)=>{[o.mesh.material,o.mesh.visible]=saved[i];});
    renderer.autoClear=false; renderer.render(quadScene,quadCam); renderer.autoClear=true;
  }
  const resize=()=>{
    const w=el.clientWidth,h=el.clientHeight; renderer.setSize(w,h,false);
    persp.aspect=w/h; persp.updateProjectionMatrix(); setOrthoFrustum();
    const s=renderer.getDrawingBufferSize(new THREE.Vector2());
    rt.setSize(s.x,s.y); quadMat.uniforms.px.value.set(1/s.x,1/s.y);
    lmat.resolution.copy(s); glmat.resolution.copy(s); axX.material.resolution.copy(s); axY.material.resolution.copy(s);
  };
  new ResizeObserver(resize).observe(el); resize();
  const vr=createVR(renderer,scene,()=>[ov,originPts,gzM,gzS,gzR],vrEdit);
  actions.startVR=vr.start;
  renderer.setAnimationLoop(time=>{
    if(renderer.xr.isPresenting){vr.frame(time); return;}
    controls.update();
    if(state.ortho&&!state.viewLock&&!animating&&cam.quaternion.angleTo(lastQ)>1e-4) setOrtho(false);   // Drehen → Kameraansicht
    lastQ.copy(cam.quaternion);
    if(gzA) gzA.scale.setScalar(cam.isOrthographicCamera?oh/cam.zoom*.3:cam.position.distanceTo(gzA.position)*.11);
    renderer.render(scene,cam);
    outlinePass();
    vc.update();
  });
}
