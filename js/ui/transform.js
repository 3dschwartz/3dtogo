import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
// Transformieren-Panel (wie Blenders N-Panel, unten in der rechten Leiste, ausklappbar). Werte in Blender-Achsen (Z oben).
// Objektmodus: Position, Drehung (Gesamtdrehung des aktiven Objekts, wird gemerkt) und Abmessungen sind absolut, Verschieben/Skalieren relativ.
// Bearbeitungsmodus: Drehen um … wirkt relativ auf die gewählten Punkte.
const ROWS=[['mv','tf.move','0'],['pos','tf.pos',''],['rot','tf.rot','0'],['scl','tf.scale','1'],['dim','tf.dim','']];
export function mountTransform(el){
  let open=true;
  const absRot=()=>state.mode!=='edit';
  const fmt=v=>{const s=(Math.abs(v)<5e-4?0:v).toFixed(3); return state.lang==='de'?s.replace('.',','):s;};
  const upd=force=>{
    const m=state.median,d=state.dims,r=state.rot;
    el.querySelectorAll('input').forEach(inp=>{
      const k=inp.dataset.k,i=+inp.dataset.i;
      inp.disabled=!m;
      if(!m){inp.value=''; return;}
      if(document.activeElement===inp&&!force) return;
      if(k==='pos') inp.value=fmt(m[i]); else if(k==='dim') inp.value=d?fmt(d[i]):'';
      else if(k==='rot'&&absRot()) inp.value=r?fmt(r[i]):'';
    });
  };
  const build=()=>{
    el.innerHTML=`<h2 class="tfh" data-a="tf"><span>${t('tf.title')}</span><span>${open?'▾':'▴'}</span></h2><div class="body"${open?'':' hidden'}>`+
      ROWS.map(([k,lab,ph])=>{
        const abs=k==='rot'&&absRot(),label=abs?'tf.rotabs':lab,pl=abs?'':ph;
        return `<div class="trow"><span class="lab">${t(label)}</span><div class="x3">`+
          ['X','Y','Z'].map((a,i)=>`<label><input type="text" inputmode="decimal" data-k="${k}" data-i="${i}" aria-label="${t(label)} ${a}"${pl!==''?` placeholder="${pl}"`:''}><span class="ax ax${i}">${a}</span></label>`).join('')+`</div></div>`;
      }).join('')+`</div>`;
    upd(true);
  };
  el.onclick=e=>{if(e.target.closest('[data-a="tf"]')){open=!open; build();}};
  el.onchange=e=>{
    const d=e.target.dataset; if(d.k===undefined) return;
    const v=parseFloat(e.target.value.replace(',','.')),i=+d.i;
    if(d.k==='mv'){if(Number.isFinite(v)) actions.moveBy?.(i,v); e.target.value='';}
    else if(d.k==='pos') actions.setMedian?.(i,v);
    else if(d.k==='rot'){
      if(absRot()) actions.setRotation?.(i,v);
      else{if(Number.isFinite(v)) actions.rotateBy?.(i,v); e.target.value='';}
    }
    else if(d.k==='scl'){if(Number.isFinite(v)) actions.scaleBy?.(i,v); e.target.value='';}
    else if(d.k==='dim') actions.setDimension?.(i,v);
    upd(true);
  };
  el.onkeydown=e=>{if(e.key==='Enter') e.target.blur();};
  build(); on(p=>{if('lang' in p||'mode' in p) build(); else upd();});
}
