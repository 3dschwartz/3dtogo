import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
import {shadingHtml} from './shading.js';
import {toggleSide} from '../core/side.js';
const VERSION='v34';
const FILE_ITEMS=['new','open','save','export','import','imp3d','expglb','expstl','expfbx','rename','img'];
import '../io/exchange.js';
const G={vertex:'●',edge:'╱',face:'■'};
const DEL=['vert','edge','face','onlyfaces'];
export function mountHeader(el){
  const fileInput=document.createElement('input'); fileInput.type='file'; fileInput.accept='image/jpeg,image/png,.jpg,.jpeg,.png'; fileInput.hidden=true; document.body.appendChild(fileInput);
  fileInput.onchange=async()=>{await actions.loadImage?.(fileInput.files[0]); fileInput.value='';};   // erst nach dem Lesen leeren (mobil)
  const draw=()=>{
    const e=state.mode==='edit';
    el.innerHTML=`<span class="brand">3dtogo</span><span class="ver">${VERSION}</span>`+
      `<span class="relwrap"><button class="flat" data-a="file">${t('menu.file')}</button>${state.fmenu?'<div class="delmenu fmenu" role="menu">'+FILE_ITEMS.map(k=>`<button class="flat" data-f="${k}">${t('file.'+k)}</button>`).join('')+'</div>':''}</span>`+
      `<span class="relwrap"><button class="flat" data-a="addm">${t('menu.add')}</button>${state.amenu?'<div class="delmenu fmenu" role="menu">'+['plane','circle','cube'].map(k=>`<button class="flat" data-o="${k}"${e?' disabled':''}>${t('o.'+k)}</button>`).join('')+'</div>':''}</span>`+
      `<select id="mode" aria-label="${t('mode')}"><option value="object"${e?'':' selected'}>${t('mode.object')}</option><option value="edit"${e?' selected':''}>${t('mode.edit')}</option></select>`+
      (e?Object.keys(G).map((k,i)=>`<button data-s="${k}" class="${state.sel===k?'active':''}" title="${t('sel.'+k)} (${i+1})">${G[k]}</button>`).join(''):'')+
      `<button data-a="add" class="${state.add?'active':''}" title="${t('sel.add')}">＋</button><button data-a="box" class="${state.tool==='select'?'active':''}" title="${t('sel.box')} (B)">⬚</button>`+
      (e?`<button data-a="desel" title="${t('act.desel')}">⊘</button><span class="relwrap trashwrap"><button data-a="del" title="${t('act.delete')}">🗑</button>${state.menu?'<div class="delmenu" role="menu">'+DEL.map(k=>`<button class="flat" data-d="${k}">${t('del.'+k)}</button>`).join('')+'</div>':''}</span>`
        :(state.selObj?`<button data-a="desel" title="${t('act.desel')}">⊘</button><button class="trash" data-a="odel" title="${t('out.delete')}">🗑</button>`:''))+
      `<span class="spacer"></span>`+shadingHtml()+
      `<button class="flat" title="${t('hdr.voice')}">🎤</button><button class="flat" title="${t('hdr.ai')}">KI</button>
       <button class="flat" data-a="lang" title="${t('hdr.lang')}">${state.lang==='de'?'EN':'DE'}</button>
       <button class="flat" data-a="vr" title="${t('hdr.vr')}">${t('vr.start')}</button>
       <button class="flat" data-a="side" title="${t('hdr.side')}">☰</button>`;
  };
  el.onchange=e=>{
    if(e.target.id!=='mode') return;
    const before=state.mode; actions.setMode?.(e.target.value);
    if(state.mode===before) set({tick:0});   // nicht möglich (z. B. kein Objekt): Auswahlfeld zurücksetzen
  };
  el.oninput=e=>{   // Raster-Transparenz: wirkt sofort, ohne die Kopfzeile neu zu zeichnen (sonst bricht das Ziehen ab)
    if(e.target.dataset.g==='alpha'){state.gridTransp=+e.target.value; actions.setGridAlpha?.(state.gridTransp);}
  };
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    const d=b.dataset;
    if(d.o){actions.addObject?.(d.o); set({amenu:false});}
    else if(d.f){if(d.f==='img'){fileInput.value=''; fileInput.click();} else actions['proj'+d.f[0].toUpperCase()+d.f.slice(1)]?.(); set({fmenu:false});}
    else if(d.d){actions.delMenu?.(d.d); set({menu:false});}
    else if(d.m) set({shade:d.m});
    else if(d.g==='grid') set({grid:!state.grid});
    else if(d.s) set({sel:d.s});
    else if(d.a==='add') set({add:!state.add});
    else if(d.a==='box') set({tool:state.tool==='select'?'move':'select'});
    else if(d.a==='lang') set({lang:state.lang==='de'?'en':'de'});
    else if(d.a==='desel') actions.deselect?.();
    else if(d.a==='odel') actions.deleteObject?.();
    else if(d.a==='file') set({fmenu:!state.fmenu,menu:false,amenu:false});
    else if(d.a==='addm') set({amenu:!state.amenu,fmenu:false,menu:false});
    else if(d.a==='del') set({menu:!state.menu,fmenu:false,amenu:false});
    else if(d.a==='side') toggleSide();
    else if(d.a==='vr') actions.startVR?.();
  };
  draw(); on(draw);
  document.addEventListener('pointerdown',e=>{if((state.menu||state.fmenu||state.amenu)&&!e.target.closest('.relwrap')) set({menu:false,fmenu:false,amenu:false});});
}
