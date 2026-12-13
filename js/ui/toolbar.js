import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
const T=[['select','⬚'],['move','✥'],['rotate','⟳'],['scale','⤢']];
export function mountToolbar(el){
  let a=0;
  const draw=()=>{el.innerHTML=T.map(([k,i],n)=>`<button data-n="${n}" title="${t('tool.'+k)}" aria-label="${t('tool.'+k)}"${n===a?' class="active"':''}>${i}</button>`).join('');};
  el.onclick=e=>{const b=e.target.closest('button'); if(b){a=+b.dataset.n; draw();}};
  draw(); on(p=>{if('lang' in p) draw();});
}
