import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Numerische Eingabe: Mittelpunkt der Auswahl (Bearbeitungsmodus) bzw. Objektposition, in Metern (Weltkoordinaten)
export function mountNumbar(el){
  const fmt=v=>{const s=v.toFixed(3); return state.lang==='de'?s.replace('.',','):s;};
  const upd=force=>{
    const m=state.median;
    el.querySelectorAll('input').forEach((inp,i)=>{
      inp.disabled=!m;
      if(document.activeElement!==inp||force) inp.value=m?fmt(m[i]):'';
    });
  };
  const build=()=>{
    el.innerHTML=`<span class="nl">${t('num.pos')}</span>`+
      ['X','Y','Z'].map((a,i)=>`<label>${a}<input type="text" inputmode="decimal" data-i="${i}" aria-label="${a}"></label>`).join('')+`<span class="nu">m</span>`;
    upd(true);
  };
  el.onchange=e=>{
    const i=e.target.dataset.i; if(i===undefined) return;
    actions.setMedian?.(+i,parseFloat(e.target.value.replace(',','.')));
    upd(true);
  };
  el.onkeydown=e=>{if(e.key==='Enter') e.target.blur();};
  build(); on(p=>{if('lang' in p) build(); else upd();});
}
