import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
const T=[['select','⬚'],['move','✥'],['rotate','⟳'],['scale','⤢']];
export function mountToolbar(el){
  const draw=()=>{el.innerHTML=T.map(([k,i])=>`<button data-k="${k}" title="${t('tool.'+k)}" aria-label="${t('tool.'+k)}"${k===state.tool?' class="active"':''}>${i}</button>`).join('');};
  el.onclick=e=>{const b=e.target.closest('button'); if(b) set({tool:b.dataset.k});};
  draw(); on(draw);
}
