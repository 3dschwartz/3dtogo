import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Untere Leiste: links "Verschieben um" (relativ) und "Position" (absolut) in Metern, rechts Objekt-/Auswahlinfo
const AXN=['X','Y','Z'];
export function mountBottomBar(el){
  const fmt=v=>{const s=(Math.abs(v)<5e-4?0:v).toFixed(3); return state.lang==='de'?s.replace('.',','):s;};
  const grp=(g,label)=>`<span class="grp"><span class="nl">${label}</span>`+
    AXN.map((a,i)=>`<label>${a}<input type="text" inputmode="decimal" data-g="${g}" data-i="${i}" aria-label="${label} ${a}"${g==='d'?' placeholder="0"':''}></label>`).join('')+`<span class="nu">m</span></span>`;
  const upd=force=>{
    const m=state.median,c=state.counts;
    el.querySelectorAll('input').forEach(inp=>{
      inp.disabled=!m;
      if(!m) inp.value='';
      else if(inp.dataset.g==='p'&&(document.activeElement!==inp||force)) inp.value=fmt(m[+inp.dataset.i]);
    });
    el.querySelector('.info').innerHTML=`<span>${t('st.object')}: ${state.selObj?t('o.cube'):'–'}</span>`+
      (state.mode==='edit'&&c?`<span>${t('st.verts')} ${c.v}/${c.tv}</span><span>${t('st.edges')} ${c.e}/${c.te}</span><span>${t('st.faces')} ${c.f}/${c.tf}</span>`:'')+
      `<span>3dtogo 0.3</span>`;
  };
  const build=()=>{
    el.innerHTML=grp('d',t('num.move'))+grp('p',t('num.pos'))+`<span class="info"></span>`;
    upd(true);
  };
  el.onchange=e=>{
    const d=e.target.dataset; if(d.i===undefined) return;
    const v=parseFloat(e.target.value.replace(',','.'));
    if(d.g==='d'){ if(Number.isFinite(v)) actions.moveBy?.(+d.i,v); e.target.value=''; }
    else actions.setMedian?.(+d.i,v);
    upd(true);
  };
  el.onkeydown=e=>{if(e.key==='Enter') e.target.blur();};
  build(); on(p=>{if('lang' in p) build(); else upd();});
}
