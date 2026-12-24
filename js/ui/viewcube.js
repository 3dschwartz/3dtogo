import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
// Ansichtswürfel wie in Blender: zeigt die Kameraausrichtung, ein Klick auf eine Seite erzeugt eine orthogonale Ansicht.
// Oben = Blender +Z (Three: +Y), Vorne = Blick von Blender -Y (Three: +Z).
const FACES=[
 ['front','translateZ(var(--h))',[0,0,1]],
 ['back','rotateY(180deg) translateZ(var(--h))',[0,0,-1]],
 ['right','rotateY(90deg) translateZ(var(--h))',[1,0,0]],
 ['left','rotateY(-90deg) translateZ(var(--h))',[-1,0,0]],
 ['top','rotateX(90deg) translateZ(var(--h))',[0,1,0]],
 ['bottom','rotateX(-90deg) translateZ(var(--h))',[0,-1,0]]
];
const CAM='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 8h4l1.5-2.5h7L17 8h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>';
export function mountViewCube(host,getCam,api){
  const box=document.createElement('div'); box.className='vbox';
  const wrap=document.createElement('div'); wrap.className='vcube';
  const cube=document.createElement('div'); cube.className='vcube-in';
  const ui=document.createElement('div'); ui.className='vcube-ui';
  wrap.appendChild(cube); box.append(wrap,ui); host.appendChild(box);
  const build=()=>{
    cube.innerHTML=FACES.map(([k,tr])=>`<div class="vf" data-v="${k}" style="transform:${tr}">${t('view.'+k)}</div>`).join('');
    ui.innerHTML=`<button data-v="proj" title="${t('view.proj')}">${CAM}</button><button data-v="lock" title="${t('view.lock')}"></button>`;
    sync();
  };
  const sync=()=>{
    const [p,l]=ui.children; if(!p) return;
    p.classList.toggle('active',!state.ortho);   // Kamera-Symbol leuchtet in der Kameraansicht (Perspektive)
    // Schloss: rot = Ansicht gesperrt (Rahmenauswahl aktiv oder orthogonale Ansicht gesperrt), grün = frei
    const boxLock=state.tool==='select',locked=boxLock||(state.ortho&&state.viewLock);
    l.textContent=locked?'🔒':'🔓'; l.classList.toggle('locked',locked); l.classList.toggle('free',!locked);
    l.disabled=!state.ortho&&!boxLock;
  };
  build(); on(p=>{if('lang' in p) build(); else sync();});
  cube.onclick=e=>{const f=e.target.closest('.vf'); if(f) api.view(FACES.find(x=>x[0]===f.dataset.v)[2]);};
  ui.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.v==='proj') api.toggleProj();
    else if(state.tool!=='select') set({viewLock:!state.viewLock});   // bei aktiver Rahmenauswahl ist die Sperre Sache des Werkzeugs
  };
  return {update(){
    const e=getCam().matrixWorldInverse.elements,f=[1,-1,1],a=[];
    for(let c=0;c<3;c++){for(let r=0;r<3;r++) a.push(e[c*4+r]*f[r]*f[c]); a.push(0);}
    a.push(0,0,0,1); cube.style.transform=`matrix3d(${a.join(',')})`;
  }};
}
