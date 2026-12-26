import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mname=m=>m.label||t(m.key)+(m.n?'.'+String(m.n).padStart(3,'0'):'');
const fmt2=v=>(+v).toFixed(2);
// Material-Panel: Material zuweisen (gemeinsam nutzbar), neu anlegen, umbenennen; Farbe, Transparenz, Glanz und verknüpftes Bild
export function mountProperties(el){
  let rename=false;
  const fi=document.createElement('input'); fi.type='file'; fi.accept='image/jpeg,image/png,.jpg,.jpeg,.png'; fi.hidden=true; document.body.appendChild(fi);
  fi.onchange=()=>{actions.linkImage?.(fi.files[0]); fi.value='';};
  const cur=()=>{const o=state.objects.find(x=>x.id===state.activeId); return o?state.materials.find(m=>m.id===o.mat)||null:null;};
  const solidObj=()=>state.objects.find(x=>x.id===state.activeId);
  const modHtml=()=>{
    const o=solidObj(); if(!o) return '';
    const s=o.solid;
    return `<h2>${t('panel.mod')}</h2><div class="body">`+(!s?`<button data-a="sadd">＋ Solidify</button>`:
      `<div class="matrow"><span class="imgname">Solidify</span><button data-a="sdel" title="${t('mod.remove')}">✕</button></div>
      <div class="field"><label>${t('mod.thick')}</label><input type="number" data-s="t" step="0.01" min="0" value="${s.t}"><span>m</span></div>
      <div class="field"><label>${t('mod.dir')}</label><select data-s="off">${[[-1,'mod.in'],[0,'mod.mid'],[1,'mod.out']].map(([v,k])=>`<option value="${v}"${s.off===v?' selected':''}>${t(k)}</option>`).join('')}</select><span></span></div>`)+`</div>`;
  };
  const draw=()=>{
    const m=cur();
    el.innerHTML=`<h2>${t('panel.material')}</h2><div class="body">`+(!m?`<div class="hint">${t('mat.none')}</div>`:
      `<div class="matrow">${rename?`<input type="text" class="rn" value="${esc(mname(m))}">`
        :`<select data-k="sel" aria-label="${t('panel.material')}">${state.materials.map(x=>`<option value="${x.id}"${x.id===m.id?' selected':''}>${esc(mname(x))}</option>`).join('')}</select>`}
        <button data-a="mnew" title="${t('mat.new')}">＋</button><button data-a="mren" title="${t('mat.rename')}">✎</button></div>
      <div class="field"><label>${t('mat.color')}</label><input type="color" data-k="color" value="${m.color}"><span></span></div>`+
      ['transparency','gloss'].map(k=>`<div class="field"><label>${t(k==='gloss'?'mat.gloss':'mat.opacity')}</label>
        <input type="range" min="0" max="1" step="0.01" data-k="${k}" value="${m[k]}"><output>${fmt2(m[k])}</output></div>`).join('')+
      `<div class="imgrow"><label>${t('mat.image')}</label><span class="imgname">${m.image?esc(m.image):'–'}</span>
        <button data-a="mimg" title="${t('mat.link')}">…</button>${m.image?`<button data-a="mimgx" title="${t('mat.unlink')}">✕</button>`:''}</div>`)+`</div>`+modHtml();
    const i=el.querySelector('.rn'); if(i){i.focus(); i.select();}
  };
  const commit=inp=>{
    if(!rename) return;
    rename=false; const m=cur(); if(m) actions.renameMaterial?.(m.id,inp.value); draw();
  };
  el.oninput=e=>{   // Regler wirken sofort; Undo-Schritt entsteht erst beim Loslassen (change)
    const k=e.target.dataset.k,m=cur(); if(!k||!m||k==='sel') return;
    const v=k==='color'?e.target.value:+e.target.value;
    actions.matSet?.(m.id,{[k]:v});
    if(k!=='color') e.target.nextElementSibling.value=fmt2(v);
  };
  el.onchange=e=>{
    const sk=e.target.dataset.s,o=solidObj();
    if(sk){
      const v=parseFloat(String(e.target.value).replace(',','.'));
      if(o?.solid&&Number.isFinite(v)) actions.setSolid?.({...o.solid,[sk]:sk==='t'?Math.max(0,v):v});
      return;
    }
    const k=e.target.dataset.k,m=cur(); if(!k||!m) return;
    if(k==='sel') actions.assignMaterial?.(+e.target.value); else actions.matCommit?.(m.id);
  };
  el.onclick=e=>{
    const a=e.target.closest('button')?.dataset.a;
    if(a==='sadd'){actions.setSolid?.({t:.05,off:-1}); return;}
    if(a==='sdel'){actions.setSolid?.(null); return;}
    if(!a||!cur()) return;
    if(a==='mnew') actions.newMaterial?.();
    else if(a==='mren'){rename=true; draw();}
    else if(a==='mimg') fi.click();
    else if(a==='mimgx') actions.unlinkImage?.();
  };
  el.onkeydown=e=>{
    if(!e.target.classList.contains('rn')) return;
    if(e.key==='Enter') commit(e.target); else if(e.key==='Escape'){rename=false; draw();}
  };
  el.addEventListener('focusout',e=>{if(e.target.classList&&e.target.classList.contains('rn')) commit(e.target);});
  draw(); on(p=>{if('lang' in p||'materials' in p||'activeId' in p||'objects' in p) draw();});
}
