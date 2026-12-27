// VR-Schaltfelder (an der linken Hand): 3D-Modus ein/aus, Verschieben/Drehen/Skalieren, Rückgängig
import * as THREE from 'three';
import {t} from '../core/i18n.js';

const W=.16,H=.038;
export function createPanel(){
  const group=new THREE.Group();
  const geo=new THREE.PlaneGeometry(W,H);
  const buttons=['toggle','move','rotate','scale','undo'].map((id,i)=>{
    const c=document.createElement('canvas'); c.width=512; c.height=122;
    const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
    const b=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex,depthTest:false,transparent:true}));
    b.position.y=-i*(H+.005); b.renderOrder=1000; b.userData={id,c,tex}; group.add(b); return b;
  });
  // on = 3D-Modus aktiv; dann sind auch die Werkzeuge sichtbar
  function draw(on,tool){
    buttons.forEach(b=>{
      const {id,c,tex}=b.userData,g=c.getContext('2d');
      b.visible=id==='toggle'||on;
      g.fillStyle=id===tool||(id==='toggle'&&on)?'#4772b3':'#2b2b2b'; g.fillRect(0,0,c.width,c.height);
      g.fillStyle='#fff'; g.font='56px sans-serif'; g.textAlign='center'; g.textBaseline='middle';
      g.fillText(id==='toggle'?t(on?'vr.3don':'vr.3doff'):t('vr.'+id),c.width/2,c.height/2);
      tex.needsUpdate=true;
    });
  }
  const hit=ray=>ray.intersectObjects(buttons.filter(b=>b.visible),false)[0];
  return {group,draw,hit};
}
