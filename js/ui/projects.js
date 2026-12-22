import {state} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const size=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
// Dialog "Projekte": gespeicherte Projekte der App öffnen oder löschen
export function mountProjects(){
  actions.projOpen=async()=>{
    const list=await actions.projList(),loc=state.lang==='de'?'de-DE':'en-GB';
    const d=document.createElement('div'); d.className='dlg-back';
    d.innerHTML=`<div class="dlg"><h2>${t('proj.title')}</h2><div class="dlist">`+(list.length?list.map(p=>
      `<div class="drow" data-id="${p.id}"><span class="dname">${esc(p.name)}${p.id===state.project.id?' ●':''}</span>
       <span class="dmeta">${new Date(p.modified).toLocaleString(loc,{dateStyle:'short',timeStyle:'short'})} · ${size(p.size)}</span>
       <button data-a="del" title="${t('out.delete')}">🗑</button></div>`).join(''):`<div class="hint">${t('proj.none')}</div>`)+
      `</div><div class="dbtns"><button data-a="close">${t('proj.close')}</button></div></div>`;
    d.onclick=async e=>{
      if(e.target===d||e.target.closest('[data-a="close"]')){d.remove(); return;}
      const row=e.target.closest('.drow'); if(!row) return;
      if(e.target.closest('[data-a="del"]')){
        if(confirm(t('proj.confirmDel'))){await actions.projDelete(row.dataset.id); row.remove();}
        return;
      }
      d.remove(); actions.projLoad(row.dataset.id);
    };
    document.body.appendChild(d);
  };
}
