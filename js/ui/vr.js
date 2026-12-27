// VR-Prototyp (WebXR): Szene ansehen und sich darin bewegen, noch ohne Bearbeiten.
// Linker Stick: gehen · rechter Stick: drehen (links/rechts), hoch/runter · Beenden über die Meta-Taste
import * as THREE from 'three';
import {t} from '../core/i18n.js';

export function createVR(renderer,scene,helpers){
  const rig=new THREE.Group(),cam=new THREE.PerspectiveCamera(70,1,.05,500);
  rig.add(cam);
  const ray=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-.6)]);
  [0,1].forEach(i=>{const c=renderer.xr.getController(i); c.add(new THREE.Line(ray,new THREE.LineBasicMaterial({color:0xffa500}))); rig.add(c);});
  const UP=new THREE.Vector3(0,1,0),fwd=new THREE.Vector3(),side=new THREE.Vector3(),head=new THREE.Vector3();
  const dead=v=>Math.abs(v)>.15?v:0;
  let last=0,busy=false;

  async function start(){
    if(busy||renderer.xr.isPresenting) return;
    if(!navigator.xr){alert(t('vr.none')); return;}
    busy=true; let session=null;
    try{
      session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});
      renderer.xr.enabled=true;
      renderer.xr.setReferenceSpaceType('local-floor');
      rig.position.set(0,0,6); rig.rotation.set(0,0,0); scene.add(rig); last=0;
      // Bearbeitungshilfen (Gizmos, Punkte) in VR ausblenden und danach wiederherstellen
      const hidden=helpers().filter(o=>o.visible); hidden.forEach(o=>{o.visible=false;});
      session.addEventListener('end',()=>{hidden.forEach(o=>{o.visible=true;}); scene.remove(rig); renderer.xr.enabled=false;});
      await renderer.xr.setSession(session);
    }catch(err){
      session?.end().catch(()=>{});
      alert(t('vr.none')+' ('+(err.message||err.name)+')');
    }
    busy=false;
  }

  function frame(time){
    const dt=last?Math.min(.05,(time-last)/1000):0; last=time;
    for(const src of renderer.xr.getSession().inputSources){
      const a=src.gamepad?.axes; if(!a||a.length<4) continue;
      const x=dead(a[2]),y=dead(a[3]);
      if(src.handedness==='left'){
        cam.getWorldDirection(fwd); fwd.y=0; fwd.normalize(); side.crossVectors(fwd,UP);
        rig.position.addScaledVector(fwd,-y*2.5*dt).addScaledVector(side,x*2.5*dt);
      }else if(src.handedness==='right'){
        const turn=-x*1.5*dt;   // um den Kopf drehen, nicht um den Startpunkt
        cam.getWorldPosition(head);
        rig.position.sub(head).applyAxisAngle(UP,turn).add(head); rig.rotation.y+=turn;
        rig.position.y-=y*1.5*dt;
      }
    }
    renderer.render(scene,cam);
  }
  return {start,frame};
}
