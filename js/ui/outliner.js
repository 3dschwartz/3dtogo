import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
import {layerName} from '../core/layers.js';
// Ebenen als Baum, darin die Objekte. ＋ neue Ebene, ✎ umbenennen, 🗑 löschen (wirkt auf das zuletzt Angetippte: Ebene oder Objekt),
// ⤵ in einer Ebenenzeile ordnet das gewählte Objekt dieser Ebene zu.
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const oname=o=>o.label||t(o.key)+(o.n?'.'+String(o.n).padStart(3,'0'):'');
export function mountOutliner(el){
  let kind='layer',edit=null;   // kind: zuletzt angetippt ('layer'|'object'); edit: {k,id} beim Umbenennen
  const L=()=>state.layers;
  const upd=(id,f)=>set({layers:L().map(l=>l.id===id?{...l,...f(l)}:l)});
  const nameHtml=(k,id,text)=>edit&&edit.k===k&&edit.id===id
    ?`<input type="text" class="rn" value="${text}">`:`<span class="name" data-nm="${k}" data-id="${id}">${text}</span>`;
  const objRow=(o,d)=>`<div class="row${o.id===state.activeId&&state.selObj?' sel':''}" data-oid="${o.id}" style="--d:${d}"><span class="oi">▣</span>${nameHtml('o',o.id,esc(oname(o)))}
    <button class="flat" data-a="ovis" title="${t('vis')}" style="opacity:${o.visible?1:.35}">👁</button>
    <button class="flat" data-a="olock" title="${t('lock')}">${o.locked?'🔒':'🔓'}</button></div>`;
  const layerRow=(l,d)=>`<div class="row${l.id===state.activeLayer&&kind==='layer'?' sel':''}" data-lid="${l.id}" style="--d:${d}">
    <button class="flat" data-a="fold">${l.open?'▾':'▸'}</button>${nameHtml('l',l.id,esc(layerName(l,t)))}
    <button class="flat" data-a="assign" title="${t('out.assign')}"${state.selObj&&state.mode==='object'?'':' disabled'}>⤵</button>
    <button class="flat" data-a="lvis" title="${t('vis')}" style="opacity:${l.vis?1:.35}">👁</button>
    <button class="flat" data-a="llock" title="${t('lock')}">${l.lock?'🔒':'🔓'}</button></div>`;
  const tree=(parent,d)=>L().filter(l=>l.parent===parent).map(l=>layerRow(l,d)+
    (l.open?tree(l.id,d+1)+state.objects.filter(o=>o.layer===l.id).map(o=>objRow(o,d+1)).join(''):'')).join('');
  const draw=()=>{
    el.innerHTML=`<h2>${t('panel.layers')}</h2><div class="ltools">
      <button data-a="ladd" title="${t('out.add')}">＋</button><button data-a="rename" title="${t('out.rename')}">✎</button><button data-a="del" title="${t('out.delete')}">🗑</button></div>
      <div class="body">${tree(null,0)}</div>`;
    const i=el.querySelector('.rn'); if(i){i.focus(); i.select();}
  };
  const commit=inp=>{
    if(!edit) return;
    const {k,id}=edit,v=inp.value.trim(); edit=null;
    if(k==='o') actions.renameObject?.(id,v); else upd(id,()=>({label:v||null}));
    draw();
  };
  const delLayer=id=>{
    const l=L().find(x=>x.id===id); if(!l||id===1) return;   // die Standardebene bleibt
    const to=l.parent??1;
    actions.moveObjectsLayer?.(id,to);
    set({layers:L().filter(x=>x.id!==id).map(x=>x.parent===id?{...x,parent:l.parent}:x),activeLayer:to});
  };
  el.onclick=e=>{
    if(e.target.classList.contains('rn')) return;
    const b=e.target.closest('button'),a=b?.dataset.a,row=e.target.closest('.row');
    if(b&&!row){
      if(a==='ladd'){
        const id=Math.max(0,...L().map(l=>l.id))+1,n=L().filter(l=>l.key==='l.new').length;
        set({layers:[...L().map(l=>l.id===state.activeLayer?{...l,open:true}:l),{id,key:'l.new',n,label:null,parent:state.activeLayer,vis:true,lock:false,open:true}],activeLayer:id});
        kind='layer'; draw();
      }else if(a==='rename'){
        edit=kind==='object'&&state.selObj?{k:'o',id:state.activeId}:{k:'l',id:state.activeLayer}; draw();
      }else if(a==='del'){
        if(kind==='object') actions.deleteObject?.(); else delLayer(state.activeLayer);
      }
      return;
    }
    if(!row) return;
    if(row.dataset.oid){
      const id=+row.dataset.oid; kind='object';
      if(a==='ovis') actions.objToggle?.(id,'visible');
      else if(a==='olock') actions.objToggle?.(id,'locked');
      else actions.selectObject?.(id);
      draw(); return;
    }
    const id=+row.dataset.lid;
    if(a==='fold') upd(id,l=>({open:!l.open}));
    else if(a==='lvis') upd(id,l=>({vis:!l.vis}));
    else if(a==='llock') upd(id,l=>({lock:!l.lock}));
    else if(a==='assign') actions.assignLayer?.(id);
    else {kind='layer'; set({activeLayer:id});}
    draw();
  };
  el.ondblclick=e=>{const n=e.target.closest('[data-nm]'); if(n){edit={k:n.dataset.nm,id:+n.dataset.id}; draw();}};
  el.onkeydown=e=>{
    if(!e.target.classList.contains('rn')) return;
    if(e.key==='Enter') commit(e.target); else if(e.key==='Escape'){edit=null; draw();}
  };
  el.addEventListener('focusout',e=>{if(e.target.classList&&e.target.classList.contains('rn')) commit(e.target);});
  draw(); on(p=>{if('lang' in p||'objects' in p||'activeId' in p||'selObj' in p||'layers' in p||'activeLayer' in p||'mode' in p) draw();});
}
