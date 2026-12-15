import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Untere Leiste: links Undo/Redo, dann "Verschieben um" (relativ) und "Position" (absolut) in Metern
const AXN=['X','Y','Z'];
export function mountBottomBar(el){
  const fmt=v=>{const s=(Math.abs(v)<5e-4?0:v).toFixed(3); return state.lang==='de'?s.replace('.',','):s;};
  const grp=(g,label)=>`<span class="grp"><span class="nl">${label}</span><span class="nu">m</span>`+
    AXN.map((a,i)=>`<label><input type="text" inputmode="decimal" data-g="${g}" data-i="${i}" aria-label="${label} ${a}"${g==='d'?' placeholder="0"':''}>${a}</label>`).join('')+`</span>`;
  const upd=force=>{
    const m=state.median;
    el.querySelectorAll('input').forEach(inp=>{
      inp.disabled=!m;
      if(!m) inp.value='';
      else if(inp.dataset.g==='p'&&(document.activeElement!==inp||force)) inp.value=fmt(m[+inp.dataset.i]);
    });
  };
  const build=()=>{
    el.innerHTML=`<span class="hist"><button data-a="undo" title="${t('hdr.undo')}">↶</button><button data-a="redo" title="${t('hdr.redo')}">↷</button></span>`+
      grp('d',t('num.move'))+grp('p',t('num.pos'));
    upd(true);
  };
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.a==='undo') actions.undo?.(); else if(b.dataset.a==='redo') actions.redo?.();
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
