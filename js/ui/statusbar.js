import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
export function mountStatusbar(el){
  const draw=()=>{
    const c=state.counts;
    el.innerHTML=`<span>${t('st.object')}: ${state.selObj?t('o.cube'):'–'}</span>`+
      (state.mode==='edit'&&c?`<span>${t('st.verts')} ${c.v}/${c.tv}</span><span>${t('st.edges')} ${c.e}/${c.te}</span><span>${t('st.faces')} ${c.f}/${c.tf}</span>`:'')+
      `<span style="flex:1"></span><span>3dtogo 0.2</span>`;
  };
  draw(); on(draw);
}
