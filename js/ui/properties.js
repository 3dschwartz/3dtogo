import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mname=m=>m.label||t(m.key)+(m.n?'.'+String(m.n).padStart(3,'0'):'');
const fmt2=v=>(+v).toFixed(2);
// Material-Panel: Material zuweisen (gemeinsam nutzbar), neu anlegen, umbenennen; Farbe, Transparenz, Glanz und verknüpftes Bild
export function mountProperties(el){
  let rename=false,drag=null;
  const closed={mat:false,mod:false};
  const h2=(p,title)=>`<h2 class="fold" data-p="${p}"><span>${title}</span><span class="caret">${closed[p]?'▸':'▾'}</span></h2>`;
  const fi=document.createElement('input'); fi.type='file'; fi.accept='image/jpeg,image/png,.jpg,.jpeg,.png'; fi.hidden=true; document.body.appendChild(fi);
  fi.onchange=async()=>{await actions.linkImage?.(fi.files[0]); fi.value='';};
  const cur=()=>{const o=state.objects.find(x=>x.id===state.activeId); return o?state.materials.find(m=>m.id===o.mat)||null:null;};
  const solidObj=()=>state.objects.find(x=>x.id===state.activeId);
  const modHtml=()=>{
    const o=solidObj(); if(!o) return '';
    const nr={};
    const head=(m,i,name)=>`<div class="matrow modhead" title="${t('mod.drag')}"><button class="flat caret" data-a="mfold" aria-expanded="${!m.min}">${m.min?'▸':'▾'}</button><span class="imgname">${name}</span>`+
      `<button data-a="mapply">${t('mod.apply')}</button><button data-a="mdel" title="${t('mod.remove')}">✕</button></div>`;
    return h2('mod',t('panel.mod'))+`<div class="body"${closed.mod?' hidden':''}>`+o.mods.map((m,i)=>{
      const n=nr[m.type]??0; nr[m.type]=n+1;
      const name=(m.type==='mirror'?'Mirror':m.type==='solid'?'Solidify':m.type==='array'?'Array':t('mod.bool'))+(n?'.'+String(n).padStart(3,'0'):'');
      return `<div data-x="${i}">`+head(m,i,name)+(m.min?'':m.type==='solid'?solidHtml(m):m.type==='array'?arrHtml(m):m.type==='mirror'?mirHtml(m):boolHtml(m))+`</div>`;
    }).join('')+`<button data-a="sadd">＋ Solidify</button> <button data-a="aadd">＋ Array</button> <button data-a="badd">＋ ${t('mod.bool')}</button> <button data-a="xadd">＋ Mirror</button></div>`;
  };
  const others=()=>state.objects.filter(x=>x.id!==state.activeId);
  const opt=(v,label,cur)=>`<option value="${v}"${v===cur?' selected':''}>${label}</option>`;
  const boolHtml=b=>`<div class="field wide"><label>${t('mod.op')}</label><select data-b="op">${['difference','union','intersect'].map(v=>opt(v,t('mod.'+v),b.op)).join('')}</select></div>
    <div class="field wide"><label>${t('mod.target')}</label><select data-b="target">${opt('','–','')}${others().map(x=>opt(x.id,esc(x.label||t(x.key)+(x.n?'.'+String(x.n).padStart(3,'0'):'')),b.target)).join('')}</select></div>`;
  const solidHtml=s=>`<div class="field"><label>${t('mod.thick')}</label><input type="number" data-s="t" step="0.01" min="0" value="${s.t}"><span>m</span></div>
    <div class="field"><label>${t('mod.dir')}</label><input type="range" min="-1" max="1" step="0.01" data-s="off" value="${s.off}"><output>${fmt2(s.off)}</output></div>`;
  const arrHtml=a=>`<div class="field"><label>${t('mod.count')}</label><input type="number" data-r="n" step="1" min="1" max="100" value="${a.n}"><span></span></div>`+
    ['rel','off'].map(g=>[0,1,2].map(i=>`<div class="field"><label>${t('mod.'+g)} ${'XYZ'[i]}</label><input type="number" data-r="${g}" data-i="${i}" step="0.1" value="${a[g][i]}"><span>${g==='off'?'m':''}</span></div>`).join('')).join('');
  const mirHtml=m=>`<div class="field wide"><label>${t('mod.axis')}</label><span class="checks">${[0,1,2].map(i=>`<label class="ax ax${i}"><input type="checkbox" data-m="axis" data-i="${i}"${m.axis[i]?' checked':''}>${'XYZ'[i]}</label>`).join('')}</span></div>
    <div class="field"><label>${t('mod.merge')}</label><span class="checks"><input type="checkbox" data-m="merge" aria-label="${t('mod.merge')}"${m.merge?' checked':''}></span></div>
    <div class="field"><label>${t('mod.dist')}</label><input type="number" data-m="dist" step="0.001" min="0" value="${m.dist}"><span>m</span></div>`;
  const draw=()=>{
    const m=cur();
    el.innerHTML=h2('mat',t('panel.material'))+`<div class="body"${closed.mat?' hidden':''}>`+(!m?`<div class="hint">${t('mat.none')}</div>`:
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
    if(e.target.dataset.s==='off'){e.target.nextElementSibling.value=fmt2(e.target.value); return;}
    const k=e.target.dataset.k,m=cur(); if(!k||!m||k==='sel') return;
    const v=k==='color'?e.target.value:+e.target.value;
    actions.matSet?.(m.id,{[k]:v});
    if(k!=='color') e.target.nextElementSibling.value=fmt2(v);
  };
  el.onchange=e=>{
    const bk=e.target.dataset.b;
    if(bk){
      const x=+e.target.closest('[data-x]').dataset.x,mod=solidObj()?.mods[x]; if(!mod) return;
      actions.setMod?.(x,{...mod,[bk]:bk==='op'?e.target.value:e.target.value===''?null:+e.target.value}); return;
    }
    const mk=e.target.dataset.m;
    if(mk){
      const x=+e.target.closest('[data-x]').dataset.x,mod=solidObj()?.mods[x]; if(!mod) return;
      const a=structuredClone(mod),v=parseFloat(String(e.target.value).replace(',','.'));
      if(mk==='axis') a.axis[+e.target.dataset.i]=e.target.checked; else if(mk==='merge') a.merge=e.target.checked; else if(Number.isFinite(v)) a.dist=Math.max(0,v); else return;
      actions.setMod?.(x,a); return;
    }
    const sk=e.target.dataset.s,g=e.target.dataset.r;
    if(sk||g){
      const x=+e.target.closest('[data-x]').dataset.x,mod=solidObj()?.mods[x];
      let v=parseFloat(String(e.target.value).replace(',','.'));
      if(!mod||!Number.isFinite(v)) return;
      const a=structuredClone(mod);
      if(sk) a[sk]=sk==='t'?Math.max(0,v):v;
      else if(g==='n') a.n=Math.min(100,Math.max(1,Math.round(v))); else a[g][+e.target.dataset.i]=v;
      actions.setMod?.(x,a); return;
    }
    const k=e.target.dataset.k,m=cur(); if(!k||!m) return;
    if(k==='sel') actions.assignMaterial?.(+e.target.value); else actions.matCommit?.(m.id);
  };
  el.onclick=e=>{
    const p=e.target.closest('h2')?.dataset.p; if(p){closed[p]=!closed[p]; draw(); return;}
    const a=e.target.closest('button')?.dataset.a;
    const x=+e.target.closest('[data-x]')?.dataset.x;
    if(a==='mfold'){actions.foldMod?.(x); return;}
    if(a==='badd'){actions.addMod?.({type:'bool',op:'difference',target:(others().find(o=>o.sel)||others()[0])?.id??null}); return;}
    if(a==='mapply'){actions.applyMod?.(x); return;}
    if(a==='mdel'){actions.removeMod?.(x); return;}
    if(a==='sadd'){actions.addMod?.({type:'solid',t:.05,off:-1}); return;}
    if(a==='xadd'){actions.addMod?.({type:'mirror',axis:[true,false,false],merge:true,dist:.001}); return;}
    if(a==='aadd'){actions.addMod?.({type:'array',n:2,rel:[1,0,0],off:[0,0,0]}); return;}
    if(!a||!cur()) return;
    if(a==='mnew') actions.newMaterial?.();
    else if(a==='mren'){rename=true; draw();}
    else if(a==='mimg'){fi.value=''; fi.click();}
    else if(a==='mimgx') actions.unlinkImage?.();
  };
  // Stapel umsortieren: Kopfzeile anpacken und auf einen anderen Modifikator ziehen
  const marks=()=>el.querySelectorAll('.dropt,.dragging').forEach(n=>n.classList.remove('dropt','dragging'));
  const under=e=>{const n=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-x]'); return n&&el.contains(n)?n:null;};
  el.addEventListener('pointerdown',e=>{
    const h=e.target.closest('.modhead'); if(!h||e.target.closest('button')) return;
    drag={i:+h.parentElement.dataset.x,y:e.clientY,on:false}; h.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{
    if(!drag||(!drag.on&&Math.abs(e.clientY-drag.y)<6)) return;
    drag.on=true; marks(); el.querySelector(`[data-x="${drag.i}"]`)?.classList.add('dragging'); under(e)?.classList.add('dropt');
  });
  const end=e=>{
    if(!drag) return;
    const d=drag,n=under(e); drag=null; marks();
    if(d.on&&n&&e.type==='pointerup') actions.moveMod?.(d.i,+n.dataset.x);
  };
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  el.onkeydown=e=>{
    if(!e.target.classList.contains('rn')) return;
    if(e.key==='Enter') commit(e.target); else if(e.key==='Escape'){rename=false; draw();}
  };
  el.addEventListener('focusout',e=>{if(e.target.classList&&e.target.classList.contains('rn')) commit(e.target);});
  draw(); on(p=>{if('lang' in p||'materials' in p||'activeId' in p||'objects' in p) draw();});
}
