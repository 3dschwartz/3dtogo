import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
export function mountProperties(el){
  const v={color:'#c8c8c8',opacity:0,gloss:.3};
  const fmt=n=>{const s=String(+n.toFixed(3)); return state.lang==='de'?s.replace('.',','):s;};
  const draw=()=>{
    const im=state.image;
    el.innerHTML=`<h2>${t('panel.material')}</h2><div class="body">
      <div class="field"><label>${t('mat.color')}</label><input type="color" data-k="color" value="${v.color}"><span></span></div>`+
      ['opacity','gloss'].map(k=>`<div class="field"><label>${t('mat.'+k)}</label>
        <input type="range" min="0" max="1" step="0.01" data-k="${k}" value="${v[k]}"><output>${(+v[k]).toFixed(2)}</output></div>`).join('')+`</div>`+
      (im?`<h2>${t('panel.image')}</h2><div class="body">
        <div class="field"><label>${t('img.width')}</label><input type="text" inputmode="decimal" data-i="width" value="${fmt(im.width)}"><span>m</span></div>
        <div class="field"><label>${t('img.opacity')}</label><input type="range" min="0.05" max="1" step="0.01" data-i="opacity" value="${im.opacity}"><output>${im.opacity.toFixed(2)}</output></div></div>`:'');
  };
  el.oninput=e=>{
    const d=e.target.dataset;
    if(d.k){v[d.k]=e.target.value; if(d.k!=='color') e.target.nextElementSibling.value=(+v[d.k]).toFixed(2);}
    else if(d.i==='opacity'){actions.imageSet?.({opacity:+e.target.value}); e.target.nextElementSibling.value=(+e.target.value).toFixed(2);}
  };
  el.onchange=e=>{
    if(e.target.dataset.i==='width'){actions.imageSet?.({width:parseFloat(e.target.value.replace(',','.'))}); draw();}
  };
  el.onkeydown=e=>{if(e.key==='Enter'&&e.target.dataset.i) e.target.blur();};
  draw(); on(p=>{if('lang' in p||'image' in p) draw();});
}
