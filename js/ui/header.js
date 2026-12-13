import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const G={vertex:'●',edge:'╱',face:'■'};
export function mountHeader(el){
  const draw=()=>{
    const e=state.mode==='edit';
    el.innerHTML=`<span class="brand">3dtogo</span>`+
      ['file','edit','view','add'].map(k=>`<button class="flat">${t('menu.'+k)}</button>`).join('')+
      `<select id="mode" aria-label="${t('mode')}"><option value="object"${e?'':' selected'}>${t('mode.object')}</option><option value="edit"${e?' selected':''}>${t('mode.edit')}</option></select>`+
      (e?Object.keys(G).map((k,i)=>`<button data-s="${k}" class="${state.sel===k?'active':''}" title="${t('sel.'+k)} (${i+1})">${G[k]}</button>`).join('')+
         `<button data-a="add" class="${state.add?'active':''}" title="${t('sel.add')}">＋</button>`:'')+
      `<button class="flat" data-a="undo" title="${t('hdr.undo')}">↶</button><button class="flat" data-a="redo" title="${t('hdr.redo')}">↷</button>`+(e?`<button class="flat" data-a="del" title="${t('act.delete')}">🗑</button>`:'')+`<span class="spacer"></span><button class="flat" title="${t('hdr.voice')}">🎤</button><button class="flat" title="${t('hdr.ai')}">KI</button>
       <button class="flat" data-a="lang" title="${t('hdr.lang')}">${state.lang==='de'?'EN':'DE'}</button>
       <button class="flat" data-a="side" title="${t('hdr.side')}">☰</button>`;
  };
  el.onchange=e=>{if(e.target.id==='mode'){const m=e.target.value;set(m==='edit'?{mode:m,selObj:true}:{mode:m});}};
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.s) set({sel:b.dataset.s});
    else if(b.dataset.a==='add') set({add:!state.add});
    else if(b.dataset.a==='lang') set({lang:state.lang==='de'?'en':'de'});
    else if(b.dataset.a==='undo') actions.undo?.();
    else if(b.dataset.a==='redo') actions.redo?.();
    else if(b.dataset.a==='del') actions.del?.();
    else if(b.dataset.a==='side') document.body.classList.toggle('side-open');
  };
  draw(); on(draw);
}
