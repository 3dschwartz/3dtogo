// VR-Prototyp (WebXR): Szene ansehen, sich darin bewegen und im 3D-Modus Objekte verschieben, drehen, skalieren.
// Schalter an der linken Hand: Ansichtswürfel (Blickrichtung wählen), Startansicht, Sperre (Sticks aus), Objekt-/Bearbeitungsmodus, Punkt/Kante/Fläche.
// Bearbeitungsmodus: Element anzielen und Trigger halten = Auswahl verschieben. Objektmodus: Objekt anzielen und Trigger halten: Verschieben = Hand bewegen, Drehen = Hand drehen, Skalieren = hoch/runter.
// Start: Schalter in der oberen Leiste oder in der Adresszeile des Quest-Browsers (offerSession); der 3D-Modus ist sofort aktiv.
// Gizmo an der Auswahl: Achse anzielen und Trigger halten = Verschieben/Drehen/Skalieren nur entlang bzw. um diese Achse.
// Linker Stick: gehen · rechter Stick: schwenken (links/rechts), hoch/runter; Klick wechselt Schwenk um Nullpunkt (Standard) / Kamera · Beenden über die Meta-Taste
import * as THREE from 'three';
import {t} from '../core/i18n.js';
import {state} from '../core/state.js';
import {createPanel} from './vrpanel.js';

export function createVR(renderer,scene,helpers,edit){
  const rig=new THREE.Group(),cam=new THREE.PerspectiveCamera(70,1,.05,500);
  rig.add(cam);
  const ray=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-.6)]);
  const panel=createPanel(),rc=new THREE.Raycaster(),box=new THREE.Box3Helper(new THREE.Box3(),0xffa500);
  let on=false,tool='move',grab=null,sel=null,locked=false,orbit=true,clicked=false;
  const redraw=()=>panel.draw(on,tool,locked);
  const controllers=[0,1].map(i=>{
    const c=renderer.xr.getController(i),line=new THREE.Line(ray,new THREE.LineBasicMaterial({color:0xffa500}));
    c.add(line); c.userData.line=line; rig.add(c);
    c.addEventListener('connected',e=>{
      if(e.data.handedness!=='left') return;
      c.add(panel.group); panel.group.position.set(0,.2,-.02); panel.group.rotation.set(-.4,0,0);
    });
    c.addEventListener('selectstart',()=>press(c));
    c.addEventListener('selectend',()=>{if(grab?.c===c) release();});
    return c;
  });
  // Zeigerstrahl und Handhaltung eines Controllers in Weltkoordinaten
  function pose(c){
    c.updateWorldMatrix(true,true);
    const pos=new THREE.Vector3().setFromMatrixPosition(c.matrixWorld),q=c.getWorldQuaternion(new THREE.Quaternion());
    rc.set(pos,new THREE.Vector3(0,0,-1).applyQuaternion(q));
    return {pos,q,dir:rc.ray.direction.clone()};
  }
  function press(c){
    if(grab) return;
    const p=pose(c),b=panel.hit(rc);
    if(b){
      const id=b.id;
      if(id==='toggle') on=!on;
      else if(id==='undo') edit.undo();
      else if(id==='view') look(b.dir);
      else if(id==='home') home();
      else if(id==='lock') locked=!locked;
      else if(id==='object'||id==='edit'){edit.mode(id); tool='move';}
      else if(id==='vertex'||id==='edge'||id==='face') edit.selMode(id);
      else tool=id;
      redraw(); return;
    }
    if(!on) return;
    const z=edit.pickGizmo(rc,tool,cam.getWorldPosition(head));
    if(z){
      grab={c,tool,axis:z.axis,size:z.size,dist:z.distance,p,at:rc.ray.at(z.distance,new THREE.Vector3()),g:z.g,moved:false};
      if(z.axis){grab.s0=along(z.g.c,z.axis); grab.a0=around(z.g.c,z.axis);}
      return;
    }
    const em=state.mode==='edit',h=em?edit.pickElement(rc):edit.pick(rc);
    if(!em){sel=h?h.rec:null; if(!h) edit.none();}
    if(!h) return;
    const g=em?edit.beginElement(h):edit.begin(h.rec);
    if(g) grab={c,tool:em?'move':tool,dist:h.distance,p,at:rc.ray.at(h.distance,new THREE.Vector3()),g,moved:false};
  }
  // Achse durch c mit Richtung A: nächster Punkt zum Zeigerstrahl (Strecke) bzw. Winkel des Treffpunkts um die Achse
  function along(c,A){
    const w=c.clone().sub(rc.ray.origin),d=rc.ray.direction,b=A.dot(d),n=1-b*b;
    return n<.02?null:(b*d.dot(w)-A.dot(w))/n;
  }
  function around(c,A){
    const x=rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(A,c),new THREE.Vector3()); if(!x) return null;
    const u=new THREE.Vector3(A.y,A.z,A.x),v=new THREE.Vector3().crossVectors(A,u); x.sub(c);
    return Math.atan2(x.dot(v),x.dot(u));
  }
  const home=()=>{rig.position.set(0,0,6); rig.rotation.set(0,0,0);};
  // Würfelseite gewählt: den Standpunkt so versetzen, dass der Kopf aus dieser Richtung auf die Auswahl blickt
  function look(dir){
    const target=edit.center(),d=new THREE.Vector3(...dir),h=cam.getWorldPosition(new THREE.Vector3());
    const dist=Math.min(8,Math.max(2,h.distanceTo(target)));
    const r=new THREE.Vector3(1,0,0).applyQuaternion(cam.quaternion);   // Kopfdrehung innerhalb des Standpunkts
    const yaw=(d.y?0:Math.atan2(d.x,d.z))-Math.atan2(-r.z,r.x);   // oben/unten: Blender +Y zeigt nach vorn
    rig.rotation.set(0,yaw,0);
    rig.position.copy(target).addScaledVector(d,dist).sub(cam.position.clone().applyAxisAngle(UP,yaw));
    rig.updateMatrixWorld(true);
  }
  function drag(){
    const d=grab,p=pose(d.c);
    let a=null,xf=null,dq=null,amount;
    if(d.axis){   // an einer Gizmo-Achse
      const A=d.axis;
      if(d.tool==='rotate'){
        const w=around(d.g.c,A); if(w===null||d.a0===null) return;
        const an=Math.atan2(Math.sin(w-d.a0),Math.cos(w-d.a0));
        dq=new THREE.Quaternion().setFromAxisAngle(A,an); xf=v=>v.applyQuaternion(dq); amount=Math.abs(an)/.02;
      }else{
        const s=along(d.g.c,A); if(s===null||d.s0===null) return;
        const k=s-d.s0;
        if(d.tool==='move'){a=A.clone().multiplyScalar(k); amount=Math.abs(k)/.01;}
        else{const f=Math.max(.05,1+k/d.size); xf=v=>v.addScaledVector(A,A.dot(v)*(f-1)); amount=Math.abs(f-1)/.02;}
      }
    }
    else if(d.tool==='move'){a=rc.ray.at(d.dist,new THREE.Vector3()).sub(d.at); amount=a.length()/.01;}
    else if(d.tool==='rotate'){
      dq=p.q.clone().multiply(d.p.q.clone().invert()); xf=v=>v.applyQuaternion(dq);
      amount=p.q.angleTo(d.p.q)/.02;
    }else{
      const f=Math.min(20,Math.max(.05,Math.exp(2*(p.dir.y-d.p.dir.y+p.pos.y-d.p.pos.y))));
      xf=v=>v.multiplyScalar(f); amount=Math.abs(f-1)/.02;
    }
    if(!d.moved&&amount<1) return;   // Totzone: reines Antippen wählt nur aus
    d.moved=true; edit.apply(d.g,xf,a,dq);   // Bearbeitungsmodus: immer Verschieben (a)
  }
  function release(){
    if(!grab) return;
    if(grab.moved) edit.end(grab.g);
    grab=null;
  }
  const UP=new THREE.Vector3(0,1,0),fwd=new THREE.Vector3(),side=new THREE.Vector3(),head=new THREE.Vector3();
  const dead=v=>Math.abs(v)>.15?v:0;
  let last=0,busy=false;

  const OPTS={optionalFeatures:['local-floor']};
  // VR-Schalter in der Adresszeile anbieten (Quest-Browser); andere Browser kennen offerSession nicht
  function offer(){
    navigator.xr?.offerSession?.('immersive-vr',OPTS).then(start).catch(()=>{});
  }
  // offered = Session aus der Adresszeile; ohne = Schalter in der oberen Leiste
  async function start(offered){
    if(busy||renderer.xr.isPresenting) return;
    if(!navigator.xr){alert(t('vr.none')); return;}
    busy=true; let session=null;
    try{
      session=offered||await navigator.xr.requestSession('immersive-vr',OPTS);
      edit.ensure();   // leere Szene: Würfel zum Ausprobieren
      renderer.xr.enabled=true;
      renderer.xr.setReferenceSpaceType('local-floor');
      rig.position.set(0,0,6); rig.rotation.set(0,0,0); scene.add(rig,box); last=0;
      on=true; tool='move'; orbit=true; clicked=false; grab=null; sel=null; locked=false; box.visible=false; redraw();
      if(!panel.group.parent){rig.add(panel.group); panel.group.position.set(-.3,1.2,-.6);}   // Ersatz, bis die linke Hand erkannt ist
      // Bearbeitungshilfen (Gizmos, Punkte) in VR ausblenden und danach wiederherstellen
      const hidden=helpers().filter(o=>o.visible); hidden.forEach(o=>{o.visible=false;});
      session.addEventListener('end',()=>{release(); hidden.forEach(o=>{o.visible=true;}); scene.remove(rig,box); renderer.xr.enabled=false; edit.exit(); setTimeout(offer,500);});
      await renderer.xr.setSession(session);
    }catch(err){
      session?.end().catch(()=>{});
      alert(t('vr.none')+' ('+(err.message||err.name)+')');
    }
    busy=false;
  }

  function frame(time){
    const dt=last?Math.min(.05,(time-last)/1000):0; last=time;
    for(const src of locked?[]:renderer.xr.getSession().inputSources){
      const a=src.gamepad?.axes; if(!a||a.length<4) continue;
      const x=dead(a[2]),y=dead(a[3]);
      if(src.handedness==='left'){
        cam.getWorldDirection(fwd); fwd.y=0; fwd.normalize(); side.crossVectors(fwd,UP);
        rig.position.addScaledVector(fwd,-y*2.5*dt).addScaledVector(side,x*2.5*dt);
      }else if(src.handedness==='right'){
        const click=!!src.gamepad.buttons[3]?.pressed;
        if(click&&!clicked){orbit=!orbit; src.gamepad.hapticActuators?.[0]?.pulse(.5,40);}
        clicked=click;
        const turn=(orbit?x:-x)*1.5*dt;
        if(orbit) head.set(0,0,0); else cam.getWorldPosition(head);   // Drehpunkt: Nullpunkt bzw. Kopf
        rig.position.sub(head).applyAxisAngle(UP,turn).add(head); rig.rotation.y+=turn;
        rig.position.y-=y*1.5*dt;
      }
    }
    if(grab) drag();
    panel.orient();
    controllers.forEach(c=>{
      pose(c);
      const h=panel.hit(rc)||(on?edit.pickGizmo(rc,tool,cam.getWorldPosition(head))||edit.pick(rc):null);
      c.userData.line.scale.z=grab?.c===c?grab.dist/.6:h?h.distance/.6:on?5:1;   // Strahl endet am Ziel
    });
    helpers().forEach(o=>{o.visible=false;});   // Änderungen am Objekt blenden sonst die Gizmos wieder ein
    edit.gizmo(on?tool:null,cam.getWorldPosition(head));
    edit.overlay(on);   // Punkte/Kanten/Flächen im Bearbeitungsmodus
    box.visible=on&&state.mode!=='edit'&&!!sel&&edit.exists(sel);
    if(box.visible){sel.mesh.geometry.computeBoundingBox(); box.box.copy(sel.mesh.geometry.boundingBox).applyMatrix4(sel.mesh.matrixWorld);}
    renderer.render(scene,cam);
  }
  offer();
  return {start:()=>start(),frame};
}
