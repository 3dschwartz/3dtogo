import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Ebenen (Beispielstruktur) und darunter die echten Objekte der Szene
const TREE=[
  {k:'building',c:[{k:'ground',c:[{k:'walls'},{k:'ceiling'}]},{k:'first',c:[{k:'walls'},{k:'ceiling'}]},{k:'roof'}]},
  {k:'furniture',c:[{k:'cabinet',c:[{k:'carcass'},{k:'fronts'}]}]}
];
const oname=o=>t(o.key)+(o.n?'.'+String(o.n).padStart(3,'0'):'');
export function mountOutliner(el){
  let n,selId=null; const hid=new Set(),lk=new Set();
  const rows=(a,d=0)=>a.map(x=>{const id=n++;
    return `<div class="row${id===selId?' sel':''}" data-id="${id}" style="--d:${d}"><button class="flat">${x.c?'▾':'·'}</button>
      <span class="name">${t('l.'+x.k)}</span>
      <button class="flat" data-a="vis" title="${t('vis')}" style="opacity:${hid.has(id)?.35:1}">👁</button>
      <button class="flat" data-a="lock" title="${t('lock')}">${lk.has(id)?'🔒':'🔓'}</button></div>`+(x.c?rows(x.c,d+1):'');}).join('');
  const objRows=()=>state.objects.map(o=>`<div class="row${o.id===state.activeId&&state.selObj?' sel':''}" data-oid="${o.id}" style="--d:0">
      <span class="oi">▣</span><span class="name">${oname(o)}</span>
      <button class="flat" data-a="ovis" title="${t('vis')}" style="opacity:${o.visible?1:.35}">👁</button>
      <button class="flat" data-a="olock" title="${t('lock')}">${o.locked?'🔒':'🔓'}</button></div>`).join('');
  const draw=()=>{
    n=0;
    el.innerHTML=`<h2>${t('panel.layers')}</h2><div class="body">${rows(TREE)}</div><h2>${t('panel.objects')}</h2><div class="body">${objRows()}</div>`;
  };
  el.onclick=e=>{
    const r=e.target.closest('.row'); if(!r) return;
    const a=e.target.closest('button')?.dataset.a;
    if(r.dataset.oid){
      const id=+r.dataset.oid;
      if(a==='ovis') actions.objToggle?.(id,'visible');
      else if(a==='olock') actions.objToggle?.(id,'locked');
      else actions.selectObject?.(id);
      return;
    }
    const id=+r.dataset.id;
    if(a==='vis') hid.has(id)?hid.delete(id):hid.add(id);
    else if(a==='lock') lk.has(id)?lk.delete(id):lk.add(id);
    else selId=id;
    draw();
  };
  draw(); on(p=>{if('lang' in p||'objects' in p||'activeId' in p||'selObj' in p) draw();});
}
