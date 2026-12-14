import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
import {shadingHtml} from './shading.js';
const G={vertex:'●',edge:'╱',face:'■'};
const DEL=['vert','edge','face','onlyfaces'];
export function mountHeader(el){
  const draw=()=>{
    const e=state.mode==='edit';
    el.innerHTML=`<span class="brand">3dtogo</span>`+
      ['file','edit','view','add'].map(k=>`<button class="flat">${t('menu.'+k)}</button>`).join('')+
      `<select id="mode" aria-label="${t('mode')}"><option value="object"${e?'':' selected'}>${t('mode.object')}</option><option value="edit"${e?' selected':''}>${t('mode.edit')}</option></select>`+
      (e?Object.keys(G).map((k,i)=>`<button data-s="${k}" class="${state.sel===k?'active':''}" title="${t('sel.'+k)} (${i+1})">${G[k]}</button>`).join('')+
         `<button data-a="add" class="${state.add?'active':''}" title="${t('sel.add')}">＋</button>`:'')+
      `<button class="flat" data-a="undo" title="${t('hdr.undo')}">↶</button><button class="flat" data-a="redo" title="${t('hdr.redo')}">↷</button>`+
      (e?`<button class="flat" data-a="face" title="${t('act.face')}">▱</button><button class="flat" data-a="edge" title="${t('act.edge')}">⟋</button>
        <span class="relwrap"><button class="flat" data-a="del" title="${t('act.delete')}">🗑</button>${state.menu?'<div class="delmenu" role="menu">'+DEL.map(k=>`<button class="flat" data-d="${k}">${t('del.'+k)}</button>`).join('')+'</div>':''}</span>`:'')+
      `<span class="spacer"></span>`+shadingHtml()+
      `<button class="flat" title="${t('hdr.voice')}">🎤</button><button class="flat" title="${t('hdr.ai')}">KI</button>
       <button class="flat" data-a="lang" title="${t('hdr.lang')}">${state.lang==='de'?'EN':'DE'}</button>
       <button class="flat" data-a="side" title="${t('hdr.side')}">☰</button>`;
  };
  el.onchange=e=>{if(e.target.id==='mode'){const m=e.target.value;set(m==='edit'?{mode:m,selObj:true}:{mode:m});}};
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    const d=b.dataset;
    if(d.d){actions.delMenu?.(d.d);set({menu:false});}
    else if(d.m) set({shade:d.m});
    else if(d.s) set({sel:d.s});
    else if(d.a==='add') set({add:!state.add});
    else if(d.a==='lang') set({lang:state.lang==='de'?'en':'de'});
    else if(d.a==='undo') actions.undo?.();
    else if(d.a==='redo') actions.redo?.();
    else if(d.a==='del') set({menu:!state.menu});
    else if(d.a==='face') actions.makeFace?.();
    else if(d.a==='edge') actions.makeEdge?.();
    else if(d.a==='side') document.body.classList.toggle('side-open');
  };
  draw(); on(draw);
  document.addEventListener('pointerdown',e=>{if(state.menu&&!e.target.closest('.relwrap')) set({menu:false});});
}
