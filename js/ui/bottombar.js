import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Untere Leiste: nur noch Rückgängig/Wiederholen links (die Zahleneingabe steht im Transformieren-Panel rechts unten)
export function mountBottomBar(el){
  const draw=()=>{el.innerHTML=`<span class="hist"><button data-a="undo" title="${t('hdr.undo')}">↶</button><button data-a="redo" title="${t('hdr.redo')}">↷</button></span>`;};
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.a==='undo') actions.undo?.(); else if(b.dataset.a==='redo') actions.redo?.();
  };
  draw(); on(p=>{if('lang' in p) draw();});
}
