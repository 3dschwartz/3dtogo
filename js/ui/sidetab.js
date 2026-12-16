import {on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {toggleSide,sideOpen} from '../core/side.js';
// Griff an der Kante der rechten Leiste zum Ein- und Ausfahren
export function mountSideTab(main){
  const b=document.createElement('button'); b.id='sidetab'; main.appendChild(b);
  const upd=()=>{b.textContent=sideOpen()?'›':'‹'; b.title=t('hdr.side'); b.setAttribute('aria-expanded',String(sideOpen()));};
  b.onclick=()=>{toggleSide(); upd();};
  new MutationObserver(upd).observe(document.body,{attributes:true,attributeFilter:['class']});
  matchMedia('(max-width:760px)').addEventListener('change',upd);
  on(p=>{if('lang' in p) upd();}); upd();
}
