import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Untere Leiste: Rückgängig/Wiederholen links, rechts Projektname und Speicherstand
export function mountBottomBar(el){
  const clock=ts=>new Date(ts).toLocaleTimeString(state.lang==='de'?'de-DE':'en-GB',{hour:'2-digit',minute:'2-digit'});
  const selName=()=>{
    const o=state.objects.find(x=>x.id===state.activeId);
    if(!o||!(state.mode==='edit'||o.sel)) return '';
    const more=state.mode==='edit'?0:state.objects.filter(x=>x.sel).length-1;
    return (o.label||t(o.key)+(o.n?'.'+String(o.n).padStart(3,'0'):''))+(more>0?' (+'+more+')':'');
  };
  const draw=()=>{
    const p=state.project;
    el.innerHTML=`<span class="hist"><button data-a="undo" title="${t('hdr.undo')}">↶</button><button data-a="redo" title="${t('hdr.redo')}">↷</button></span><span class="selname">${esc(selName())}</span>`+
      `<span class="pstat">${esc(p.name||'')}${p.dirty?' · '+t('proj.unsaved'):p.saved?' · '+t('proj.saved')+' '+clock(p.saved):''}</span>`;
  };
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.a==='undo') actions.undo?.(); else if(b.dataset.a==='redo') actions.redo?.();
  };
  draw(); on(p=>{if(['lang','project','objects','activeId','mode'].some(k=>k in p)) draw();});
}
