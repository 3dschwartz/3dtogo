// VR-Schaltfelder (an der linken Hand): Ansichtswürfel mit Startansicht und Sperre, 3D-Modus ein/aus, Objekt-/Bearbeitungsmodus,
// Punkt/Kante/Fläche, Verschieben/Drehen/Skalieren, Rückgängig
import * as THREE from 'three';
import {t} from '../core/i18n.js';
import {state} from '../core/state.js';

const W=.16,H=.038,GAP=.005;
const ROWS=[['toggle'],['object','edit'],['vertex','edge','face'],['move'],['rotate'],['scale'],['undo']];
const LABEL={object:'vr.object',edit:'vr.edit',vertex:'sel.vertex',edge:'sel.edge',face:'sel.face',home:'vr.home'};
// Würfelseiten in der Reihenfolge von BoxGeometry (+X, -X, +Y, -Y, +Z, -Z), Richtungen wie im Ansichtswürfel am Bildschirm
const FACES=[['right',[1,0,0]],['left',[-1,0,0]],['top',[0,1,0]],['bottom',[0,-1,0]],['front',[0,0,1]],['back',[0,0,-1]]];
export function createPanel(){
  const group=new THREE.Group();
  const button=(id,w,h)=>{
    const c=document.createElement('canvas'); c.width=Math.round(512*w/W); c.height=Math.round(122*h/H);
    const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
    const b=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,depthTest:false,transparent:true}));
    b.renderOrder=1000; b.userData={id,c,tex}; group.add(b); return b;
  };
  const rows=ROWS.map(ids=>{
    const w=(W-GAP*(ids.length-1))/ids.length;
    return ids.map((id,k)=>{const b=button(id,w,H); b.position.x=-W/2+w/2+k*(w+GAP); return b;});
  });
  const home=button('home',.042,.032),lock=button('lock',.042,.032);
  home.position.set(-.064,.075,0); lock.position.set(.064,.075,0);
  const faceTex=FACES.map(([k])=>{
    const c=document.createElement('canvas'); c.width=c.height=128;
    const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; return {k,c,tex};
  });
  // Ohne Tiefentest: beim konvexen Würfel reicht das Ausblenden der Rückseiten
  const cube=new THREE.Mesh(new THREE.BoxGeometry(.045,.045,.045),faceTex.map(f=>new THREE.MeshBasicMaterial({map:f.tex,depthTest:false,transparent:true})));
  cube.position.set(0,.075,0); cube.renderOrder=1001; group.add(cube);
  const buttons=[...rows.flat(),home,lock];
  const paint=(c,tex,fill,text,size)=>{
    const g=c.getContext('2d');
    g.fillStyle=fill; g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#fff'; g.font=size+'px sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(text,c.width/2,c.height/2,c.width-12); tex.needsUpdate=true;
  };
  // on = 3D-Modus aktiv; dann sind auch Modus und Werkzeuge sichtbar (Punkt/Kante/Fläche nur im Bearbeitungsmodus)
  function draw(on,tool,locked,plane){
    const edit=state.mode==='edit';
    let y=0;
    rows.forEach(row=>{
      const id0=row[0].userData.id,show=id0==='toggle'||(on&&!(id0==='vertex'&&!edit)&&!(edit&&(id0==='rotate'||id0==='scale')));
      row.forEach(b=>{b.visible=show; b.position.y=y;});
      if(show) y-=H+GAP;
    });
    buttons.forEach(b=>{
      const {id,c,tex}=b.userData;
      if(id==='lock') return paint(c,tex,locked?'#a33a32':'#3c7a3c',locked?'🔒 '+plane:'🔓',56);
      const active=id===tool||(id==='toggle'&&on)||(id==='object'&&!edit)||(id==='edit'&&edit)||id===state.sel;
      paint(c,tex,active?'#4772b3':'#2b2b2b',id==='toggle'?t(on?'vr.3don':'vr.3doff'):t(LABEL[id]||'vr.'+id),id==='home'?40:52);
    });
    faceTex.forEach(({k,c,tex})=>{
      paint(c,tex,'#8a8a8a',t('view.'+k),30);
      const g=c.getContext('2d'); g.strokeStyle='#2b2b2b'; g.lineWidth=8; g.strokeRect(0,0,c.width,c.height);
    });
  }
  // Würfel an den Weltachsen ausrichten (unabhängig von der Handhaltung)
  const orient=()=>{group.getWorldQuaternion(cube.quaternion).invert();};
  // Treffer: {id} einer Schaltfläche oder {id:'view',dir} einer Würfelseite
  function hit(ray){
    const h=ray.intersectObjects([cube,...buttons.filter(b=>b.visible)],false)[0];
    if(!h) return null;
    return h.object===cube?{id:'view',dir:FACES[h.face.materialIndex][1],distance:h.distance}:{id:h.object.userData.id,distance:h.distance};
  }
  return {group,draw,hit,orient};
}
