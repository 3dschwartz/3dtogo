import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
export function mountProperties(el){
  const v={color:'#c8c8c8',opacity:0,gloss:.3};
  const draw=()=>{
    el.innerHTML=`<h2>${t('panel.material')}</h2><div class="body">
      <div class="field"><label>${t('mat.color')}</label><input type="color" data-k="color" value="${v.color}"><span></span></div>`+
      ['opacity','gloss'].map(k=>`<div class="field"><label>${t('mat.'+k)}</label>
        <input type="range" min="0" max="1" step="0.01" data-k="${k}" value="${v[k]}"><output>${(+v[k]).toFixed(2)}</output></div>`).join('')+`</div>`;
  };
  el.oninput=e=>{
    const k=e.target.dataset.k; if(!k) return;
    v[k]=e.target.value; if(k!=='color') e.target.nextElementSibling.value=(+v[k]).toFixed(2);
  };
  draw(); on(p=>{if('lang' in p) draw();});
}
