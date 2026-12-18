import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
import {shadingHtml} from './shading.js';
import {toggleSide} from '../core/side.js';
const G={vertex:'●',edge:'╱',face:'■'};
const DEL=['vert','edge','face','onlyfaces'];
export function mountHeader(el){
  const fileInput=document.createElement('input'); fileInput.type='file'; fileInput.accept='image/jpeg,image/png,.jpg,.jpeg,.png'; fileInput.hidden=true; document.body.appendChild(fileInput);
  fileInput.onchange=()=>{actions.loadImage?.(fileInput.files[0]); fileInput.value='';};
  const draw=()=>{
    const e=state.mode==='edit';
    el.innerHTML=`<span class="brand">3dtogo</span>`+
      `<span class="relwrap"><button class="flat" data-a="file">${t('menu.file')}</button>${state.fmenu?'<div class="delmenu fmenu" role="menu"><button class="flat" data-f="img">'+t('file.img')+'</button>'+(state.image?'<button class="flat" data-f="imgrm">'+t('file.imgrm')+'</button>':'')+'</div>':''}</span>`+
      ['edit','view'].map(k=>`<button class="flat">${t('menu.'+k)}</button>`).join('')+
      `<span class="relwrap"><button class="flat" data-a="addm">${t('menu.add')}</button>${state.amenu?'<div class="delmenu fmenu" role="menu">'+['plane','circle','cube'].map(k=>`<button class="flat" data-o="${k}"${state.mode==='edit'?' disabled':''}>${t('o.'+k)}</button>`).join('')+'</div>':''}</span>`+
      `<select id="mode" aria-label="${t('mode')}"><option value="object"${e?'':' selected'}>${t('mode.object')}</option><option value="edit"${e?' selected':''}>${t('mode.edit')}</option></select>`+
      (e?Object.keys(G).map((k,i)=>`<button data-s="${k}" class="${state.sel===k?'active':''}" title="${t('sel.'+k)} (${i+1})">${G[k]}</button>`).join('')+
         `<button data-a="add" class="${state.add?'active':''}" title="${t('sel.add')}">＋</button><button data-a="box" class="${state.box?'active':''}" title="${t('sel.box')} (B)">⬚</button>`:'')+
      (e?`
        <button class="flat" data-a="desel" title="${t('act.desel')}">⊘</button><span class="relwrap"><button class="flat" data-a="del" title="${t('act.delete')}">🗑</button>${state.menu?'<div class="delmenu" role="menu">'+DEL.map(k=>`<button class="flat" data-d="${k}">${t('del.'+k)}</button>`).join('')+'</div>':''}</span>`:'')+
      (!e&&state.selObj?`<button class="flat" data-a="odel" title="${t('out.delete')}">🗑</button>`:'')+
      `<span class="spacer"></span>`+shadingHtml()+
      `<button class="flat" title="${t('hdr.voice')}">🎤</button><button class="flat" title="${t('hdr.ai')}">KI</button>
       <button class="flat" data-a="lang" title="${t('hdr.lang')}">${state.lang==='de'?'EN':'DE'}</button>
       <button class="flat" data-a="side" title="${t('hdr.side')}">☰</button>`;
  };
  el.onchange=e=>{if(e.target.id==='mode'){const m=e.target.value; if(m==='edit'&&!state.objects.length){set({tick:0}); return;} set(m==='edit'?{mode:m,selObj:true}:{mode:m});}};
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    const d=b.dataset;
    if(d.o){actions.addObject?.(d.o); set({amenu:false});}
    else if(d.f){if(d.f==='img') fileInput.click(); else actions.removeImage?.(); set({fmenu:false});}
    else if(d.d){actions.delMenu?.(d.d);set({menu:false});}
    else if(d.m) set({shade:d.m});
    else if(d.g==='grid') set({grid:!state.grid});
    else if(d.s) set({sel:d.s});
    else if(d.a==='add') set({add:!state.add});
    else if(d.a==='box') set({box:!state.box});
    else if(d.a==='lang') set({lang:state.lang==='de'?'en':'de'});
    else if(d.a==='undo') actions.undo?.();
    else if(d.a==='redo') actions.redo?.();
    else if(d.a==='desel') actions.deselect?.();
    else if(d.a==='odel') actions.deleteObject?.();
    else if(d.a==='file') set({fmenu:!state.fmenu,menu:false,amenu:false});
    else if(d.a==='addm') set({amenu:!state.amenu,fmenu:false,menu:false});
    else if(d.a==='del') set({menu:!state.menu,fmenu:false,amenu:false});
    else if(d.a==='face') actions.makeFace?.();
    else if(d.a==='edge') actions.makeEdge?.();
    else if(d.a==='side') toggleSide();
  };
  draw(); on(draw);
  document.addEventListener('pointerdown',e=>{if((state.menu||state.fmenu||state.amenu)&&!e.target.closest('.relwrap')) set({menu:false,fmenu:false,amenu:false});});
}
