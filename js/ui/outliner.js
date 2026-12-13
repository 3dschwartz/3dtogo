import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
const TREE=[
  {k:'building',c:[{k:'ground',c:[{k:'walls'},{k:'ceiling'}]},{k:'first',c:[{k:'walls'},{k:'ceiling'}]},{k:'roof'}]},
  {k:'furniture',c:[{k:'cabinet',c:[{k:'carcass'},{k:'fronts'}]}]}
];
export function mountOutliner(el){
  let n,selId=null; const hid=new Set(),lk=new Set();
  const rows=(a,d=0)=>a.map(x=>{const id=n++;
    return `<div class="row${id===selId?' sel':''}" data-id="${id}" style="--d:${d}"><button class="flat">${x.c?'▾':'·'}</button>
      <span class="name">${t('l.'+x.k)}</span>
      <button class="flat" data-a="vis" title="${t('vis')}" style="opacity:${hid.has(id)?.35:1}">👁</button>
      <button class="flat" data-a="lock" title="${t('lock')}">${lk.has(id)?'🔒':'🔓'}</button></div>`+(x.c?rows(x.c,d+1):'');}).join('');
  const draw=()=>{n=0; el.innerHTML=`<h2>${t('panel.layers')}</h2><div class="body">${rows(TREE)}</div>`;};
  el.onclick=e=>{
    const r=e.target.closest('.row'); if(!r) return;
    const id=+r.dataset.id,a=e.target.closest('button')?.dataset.a;
    if(a==='vis') hid.has(id)?hid.delete(id):hid.add(id);
    else if(a==='lock') lk.has(id)?lk.delete(id):lk.add(id);
    else selId=id;
    draw();
  };
  draw(); on(p=>{if('lang' in p) draw();});
}
