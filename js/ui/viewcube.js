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
export function mountViewCube(host,getCam,api){
  const box=document.createElement('div'); box.className='vbox';
  const wrap=document.createElement('div'); wrap.className='vcube';
  const cube=document.createElement('div'); cube.className='vcube-in';
  const ui=document.createElement('div'); ui.className='vcube-ui';
  wrap.appendChild(cube); box.append(wrap,ui); host.appendChild(box);
  const build=()=>{
    cube.innerHTML=FACES.map(([k,tr])=>`<div class="vf" data-v="${k}" style="transform:${tr}">${t('view.'+k)}</div>`).join('');
    ui.innerHTML=`<button data-v="proj" title="${t('view.proj')}"></button><button data-v="lock" title="${t('view.lock')}"></button>`;
    sync();
  };
  const sync=()=>{   // Schalterzustand: ▭ = orthogonal, ◇ = Perspektive; Sperre nur in der orthogonalen Ansicht
    const [p,l]=ui.children; if(!p) return;
    p.textContent=state.ortho?'▭':'◇'; p.classList.toggle('active',state.ortho);
    l.textContent=state.viewLock?'🔒':'🔓'; l.classList.toggle('active',state.viewLock); l.disabled=!state.ortho;
  };
  build(); on(p=>{if('lang' in p) build(); else sync();});
  cube.onclick=e=>{const f=e.target.closest('.vf'); if(f) api.view(FACES.find(x=>x[0]===f.dataset.v)[2]);};
  ui.onclick=e=>{
    const b=e.target.closest('button'); if(!b||b.disabled) return;
    if(b.dataset.v==='proj') api.toggleProj(); else set({viewLock:!state.viewLock});
  };
  return {update(){
    const e=getCam().matrixWorldInverse.elements,f=[1,-1,1],a=[];
    for(let c=0;c<3;c++){for(let r=0;r<3;r++) a.push(e[c*4+r]*f[r]*f[c]); a.push(0);}
    a.push(0,0,0,1); cube.style.transform=`matrix3d(${a.join(',')})`;
  }};
}
