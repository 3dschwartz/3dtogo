import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const T=[['select','⬚'],['move','✥'],['rotate','⟳'],['scale','⤢']];
const A=[['face','▱','act.face','makeFace'],['edge','⟋','act.edge','makeEdge'],['dup','⧉','act.dup','duplicate'],['extrude','⇪','act.extrude','extrude'],['subdiv','⊞','act.subdiv','subdivide']];
export function mountToolbar(el){
  const draw=()=>{
    el.innerHTML=T.map(([k,i])=>`<button data-k="${k}" title="${t('tool.'+k)}" aria-label="${t('tool.'+k)}"${k===state.tool?' class="active"':''}>${i}</button>`).join('')+
      (state.mode==='edit'?'<hr>'+A.map(([k,i,tt])=>`<button data-a="${k}" title="${t(tt)}" aria-label="${t(tt)}">${i}</button>`).join(''):'');
  };
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.k) set({tool:b.dataset.k});
    else if(b.dataset.a) actions[A.find(x=>x[0]===b.dataset.a)[3]]?.();
  };
  draw(); on(draw);
}
