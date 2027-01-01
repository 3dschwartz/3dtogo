import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
import {layerName} from '../core/layers.js';
// Ebenen als Baum, Objekte darin (ohne Ebene: darunter auf oberster Stufe).
// ＋ neue Ebene, ✎ umbenennen, 🗑 löschen (wirkt auf das zuletzt Angetippte). Objekte am Symbol ▣ anpacken und auf eine Ebene fallen lassen.
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const oname=o=>o.label||t(o.key)+(o.n?'.'+String(o.n).padStart(3,'0'):'');
export function mountOutliner(el){
  let kind='layer',edit=null,dnd=null,suppress=false,closed=false;
  const L=()=>state.layers;
  const upd=(id,f)=>set({layers:L().map(l=>l.id===id?{...l,...f(l)}:l)});
  const nameHtml=(k,id,text)=>edit&&edit.k===k&&edit.id===id
    ?`<input type="text" class="rn" value="${text}">`:`<span class="name" data-nm="${k}" data-id="${id}">${text}</span>`;
  const objRow=(o,d)=>`<div class="row${o.sel?' sel':''}${o.act?' act':''}" data-oid="${o.id}" style="--d:${d}"><span class="oi" title="${t('out.grab')}">▣</span>${nameHtml('o',o.id,esc(oname(o)))}
    <button class="flat" data-a="ovis" title="${t('vis')}" style="opacity:${o.visible?1:.35}">👁</button>
    <button class="flat" data-a="olock" title="${t('lock')}">${o.locked?'🔒':'🔓'}</button></div>`;
  const kids=l=>L().some(x=>x.parent===l.id)||state.objects.some(o=>o.layer===l.id);
  const layerRow=(l,d)=>`<div class="row${l.id===state.activeLayer&&kind==='layer'?' sel':''}" data-lid="${l.id}" style="--d:${d}">
    ${kids(l)?`<button class="flat" data-a="fold">${l.open?'▾':'▸'}</button>`:'<span class="fsp"></span>'}${nameHtml('l',l.id,esc(layerName(l,t)))}
    <button class="flat" data-a="lvis" title="${t('vis')}" style="opacity:${l.vis?1:.35}">👁</button>
    <button class="flat" data-a="llock" title="${t('lock')}">${l.lock?'🔒':'🔓'}</button></div>`;
  const tree=(parent,d)=>L().filter(l=>l.parent===parent).map(l=>layerRow(l,d)+
    (l.open?tree(l.id,d+1)+state.objects.filter(o=>o.layer===l.id).map(o=>objRow(o,d+1)).join(''):'')).join('');
  const rootObjs=()=>state.objects.filter(o=>o.layer==null||!L().some(l=>l.id===o.layer));
  const draw=()=>{
    el.innerHTML=`<h2 class="fold"><span>${t('panel.layers')}</span><span class="caret">${closed?'▸':'▾'}</span></h2><div${closed?' hidden':''}><div class="ltools">
      <button data-a="ladd" title="${t('out.add')}">＋</button><button data-a="rename" title="${t('out.rename')}">✎</button><button data-a="del" title="${t('out.delete')}">🗑</button></div>
      <div class="body">${L().length?'':`<div class="hint">${t('out.empty')}</div>`}${tree(null,0)}${rootObjs().map(o=>objRow(o,0)).join('')}</div></div>`;
    const i=el.querySelector('.rn'); if(i){i.focus(); i.select();}
  };
  const commit=inp=>{
    if(!edit) return;
    const {k,id}=edit,v=inp.value.trim(); edit=null;
    if(k==='o') actions.renameObject?.(id,v); else upd(id,()=>({label:v||null}));
    draw();
  };
  const delLayer=id=>{
    const l=L().find(x=>x.id===id); if(!l) return;
    const to=l.parent??null;
    actions.moveObjectsLayer?.(id,to);
    set({layers:L().filter(x=>x.id!==id).map(x=>x.parent===id?{...x,parent:l.parent}:x),activeLayer:to});
  };
  el.onclick=e=>{
    if(suppress){suppress=false; return;}
    if(e.target.classList.contains('rn')) return;
    if(e.target.closest('h2')){closed=!closed; draw(); return;}
    const b=e.target.closest('button'),a=b?.dataset.a,row=e.target.closest('.row');
    if(b&&!row){
      if(a==='ladd'){
        const id=Math.max(0,...L().map(l=>l.id))+1,n=L().filter(l=>l.key==='l.new').length;
        set({layers:[...L().map(l=>l.id===state.activeLayer?{...l,open:true}:l),{id,key:'l.new',n,label:null,parent:state.activeLayer,vis:true,lock:false,open:true}],activeLayer:id});
        kind='layer'; draw();
      }else if(a==='rename'){
        if(kind==='object'&&state.activeId!=null) edit={k:'o',id:state.activeId};
        else if(state.activeLayer!=null) edit={k:'l',id:state.activeLayer};
        draw();
      }else if(a==='del'){
        if(kind==='object') actions.deleteObject?.(); else if(state.activeLayer!=null) delLayer(state.activeLayer);
      }
      return;
    }
    if(!row) return;
    if(row.dataset.oid){
      const id=+row.dataset.oid; kind='object';
      if(a==='ovis') actions.objToggle?.(id,'visible');
      else if(a==='olock') actions.objToggle?.(id,'locked');
      else actions.selectObject?.(id,e.shiftKey||e.ctrlKey||e.metaKey||state.add);
      draw(); return;
    }
    const id=+row.dataset.lid;
    if(a==='fold') upd(id,l=>({open:!l.open}));
    else if(a==='lvis') upd(id,l=>({vis:!l.vis}));
    else if(a==='llock') upd(id,l=>({lock:!l.lock}));
    else {kind='layer'; set({activeLayer:state.activeLayer===id?null:id});}   // erneutes Antippen hebt die aktive Ebene auf
    draw();
  };
  el.ondblclick=e=>{const n=e.target.closest('[data-nm]'); if(n){edit={k:n.dataset.nm,id:+n.dataset.id}; draw();}};
  el.onkeydown=e=>{
    if(!e.target.classList.contains('rn')) return;
    if(e.key==='Enter') commit(e.target); else if(e.key==='Escape'){edit=null; draw();}
  };
  el.addEventListener('focusout',e=>{if(e.target.classList&&e.target.classList.contains('rn')) commit(e.target);});

  // Anpacken und Fallenlassen: Ziel null = ohne Ebene, Zahl = Ebene, undefined = kein Ziel
  const dropTarget=x=>{
    if(!x||!el.contains(x)) return undefined;
    const r=x.closest('.row');
    if(r&&r.dataset.lid) return +r.dataset.lid;
    if(r&&r.dataset.oid){const o=state.objects.find(q=>q.id===+r.dataset.oid); return o&&o.layer!=null?o.layer:null;}
    return x.closest('.body')?null:undefined;
  };
  const clearMarks=()=>el.querySelectorAll('.dropt').forEach(n=>n.classList.remove('dropt'));
  el.addEventListener('pointerdown',e=>{
    const h=e.target.closest('.oi'); if(!h||edit) return;
    dnd={id:+h.closest('.row').dataset.oid,x:e.clientX,y:e.clientY,on:false,ghost:null};
    h.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{
    if(!dnd) return;
    if(!dnd.on){
      if(Math.hypot(e.clientX-dnd.x,e.clientY-dnd.y)<8) return;
      dnd.on=true; dnd.ghost=document.createElement('div'); dnd.ghost.className='dndghost';
      const o=state.objects.find(q=>q.id===dnd.id),n=o&&o.sel?state.objects.filter(q=>q.sel).length:1;
      dnd.ghost.textContent=n>1?`▣ × ${n}`:'▣ '+(o?oname(o):''); document.body.appendChild(dnd.ghost);
    }
    dnd.ghost.style.left=e.clientX+14+'px'; dnd.ghost.style.top=e.clientY+10+'px';
    clearMarks();
    const x=document.elementFromPoint(e.clientX,e.clientY),tg=dropTarget(x);
    if(tg===undefined) return;
    (tg===null?x.closest('.body'):el.querySelector(`.row[data-lid="${tg}"]`))?.classList.add('dropt');
  });
  const endDnd=e=>{
    if(!dnd) return;
    const d=dnd; dnd=null; if(d.ghost) d.ghost.remove(); clearMarks();
    if(!d.on) return;
    suppress=true; setTimeout(()=>{suppress=false;},0);
    const tg=dropTarget(document.elementFromPoint(e.clientX,e.clientY)); if(tg===undefined) return;
    const o=state.objects.find(q=>q.id===d.id),ids=o&&o.sel?state.objects.filter(q=>q.sel).map(q=>q.id):[d.id];
    actions.moveToLayer?.(ids,tg);
    if(tg!=null) upd(tg,()=>({open:true}));
  };
  el.addEventListener('pointerup',endDnd); el.addEventListener('pointercancel',endDnd);
  draw(); on(p=>{if('lang' in p||'objects' in p||'activeId' in p||'selObj' in p||'layers' in p||'activeLayer' in p||'mode' in p) draw();});
}
