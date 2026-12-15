import * as THREE from 'three';
import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
// Ansichtswürfel wie in Blender: zeigt die Kameraausrichtung, ein Klick auf eine Seite richtet die Ansicht aus.
// Oben = Blender +Z (Three: +Y), Vorne = Blick von Blender -Y (Three: +Z).
const FACES=[
 ['front','translateZ(var(--h))',[0,0,1]],
 ['back','rotateY(180deg) translateZ(var(--h))',[0,0,-1]],
 ['right','rotateY(90deg) translateZ(var(--h))',[1,0,0]],
 ['left','rotateY(-90deg) translateZ(var(--h))',[-1,0,0]],
 ['top','rotateX(90deg) translateZ(var(--h))',[0,1,0]],
 ['bottom','rotateX(-90deg) translateZ(var(--h))',[0,-1,0]]
];
export function mountViewCube(host,cam,controls){
  const wrap=document.createElement('div'); wrap.className='vcube';
  const cube=document.createElement('div'); cube.className='vcube-in';
  wrap.appendChild(cube); host.appendChild(wrap);
  const build=()=>{cube.innerHTML=FACES.map(([k,tr])=>`<div class="vf" data-v="${k}" style="transform:${tr}">${t('view.'+k)}</div>`).join('');};
  build(); on(p=>{if('lang' in p) build();});
  let anim=0;
  function goTo(dir){
    const tg=controls.target,dist=cam.position.distanceTo(tg);
    const from=cam.position.clone().sub(tg).normalize(),q=new THREE.Quaternion().setFromUnitVectors(from,new THREE.Vector3(...dir));
    const t0=performance.now(); cancelAnimationFrame(anim);
    const step=now=>{
      const k=Math.min(1,(now-t0)/250),e=k*k*(3-2*k);
      cam.position.copy(tg).addScaledVector(from.clone().applyQuaternion(new THREE.Quaternion().slerp(q,e)),dist);
      controls.update(); if(k<1) anim=requestAnimationFrame(step);
    };
    anim=requestAnimationFrame(step);
  }
  cube.onclick=e=>{const f=e.target.closest('.vf'); if(f) goTo(FACES.find(x=>x[0]===f.dataset.v)[2]);};
  return {update(){
    const e=cam.matrixWorldInverse.elements,f=[1,-1,1],a=[];
    for(let c=0;c<3;c++){for(let r=0;r<3;r++) a.push(e[c*4+r]*f[r]*f[c]); a.push(0);}
    a.push(0,0,0,1); cube.style.transform=`matrix3d(${a.join(',')})`;
  }};
}
