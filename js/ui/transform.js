import {state,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions,history} from '../core/commands.js';
// Transformieren-Panel (wie Blenders N-Panel, unten in der rechten Leiste, ausklappbar). Werte in Blender-Achsen (Z oben).
// Objektmodus: Position, Drehung (Gesamtdrehung des aktiven Objekts, wird gemerkt) und Abmessungen sind absolut, Verschieben/Skalieren relativ.
// Bearbeitungsmodus: Drehen um … wirkt relativ auf die gewählten Punkte.
const KEY={mv:'M',rot:'R',scl:'S'};
const ROWS=[['pos','tf.pos',''],['mv','tf.move','0'],['rot','tf.rot','0'],['scl','tf.scale','1'],['dim','tf.dim','']];
export function mountTransform(el){
  let open=true,link=false;   // link: eine Eingabe gilt für X, Y und Z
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
    el.innerHTML=`<h2 class="tfh fold" data-a="tf"><span>${t('tf.title')}</span><span class="caret">${open?'▾':'▴'}</span></h2><div class="body"${open?'':' hidden'}>`+
      `<div class="tfbar"><button data-a="xyz" class="${link?'active':''}" aria-pressed="${link}" title="${t('tf.link')}">XYZ</button><select data-ap aria-label="${t('tf.applyt')}" title="${t('tf.applyt')}"${state.mode==='edit'?' disabled':''}><option value="">${t('tf.apply')}</option>${[['loc','tf.aloc'],['rot','tf.arot'],['all','tf.aall']].map(([v,k])=>`<option value="${v}">${t(k)}</option>`).join('')}</select></div>`+
      ROWS.map(([k,lab,ph])=>{
        const abs=k==='rot'&&absRot(),label=abs?'tf.rotabs':lab,pl=abs?'':ph;
        return `<div class="trow"><span class="lab">${KEY[k]?`<b class="tkey">${KEY[k]}</b> `:''}${t(label)}</span><div class="x3">`+
          ['X','Y','Z'].map((a,i)=>`<label><input type="text" inputmode="decimal" data-k="${k}" data-i="${i}" aria-label="${t(label)} ${a}"${pl!==''?` placeholder="${pl}"`:''}><span class="ax ax${i}">${a}</span></label>`).join('')+`</div></div>`;
      }).join('')+`</div>`;
    upd(true);
  };
  el.onclick=e=>{
    if(e.target.closest('[data-a="tf"]')){open=!open; build();}
    else if(e.target.closest('[data-a="xyz"]')){link=!link; build();}
  };
  actions.openApply=()=>{   // Strg+A
    if(state.mode==='edit') return;
    open=true; build();
    const s=el.querySelector('[data-ap]'); s.focus(); try{s.showPicker();}catch(err){}
  };
  el.onchange=e=>{
    if('ap' in e.target.dataset){if(e.target.value) actions.applyTransform?.(e.target.value); e.target.value=''; e.target.blur(); return;}
    const d=e.target.dataset; if(d.k===undefined) return;
    const v=parseFloat(e.target.value.replace(',','.')),i=+d.i,k=d.k;
    const one=a=>{
      if(k==='mv') actions.moveBy?.(a,v);
      else if(k==='pos') actions.setMedian?.(a,v);
      else if(k==='rot') (absRot()?actions.setRotation:actions.rotateBy)?.(a,v);
      else if(k==='scl') actions.scaleBy?.(a,v);
      else if(k==='dim') actions.setDimension?.(a,v);
    };
    if(Number.isFinite(v)) history.group(()=>(link?[0,1,2]:[i]).forEach(one));
    if(k==='mv'||k==='scl'||(k==='rot'&&!absRot())) e.target.value='';
    upd(true);
  };
  el.onkeydown=e=>{if(e.key==='Enter') e.target.blur();};
  build(); on(p=>{if('lang' in p||'mode' in p) build(); else upd();});
}
