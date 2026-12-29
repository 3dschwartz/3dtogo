import {state,set,on} from '../core/state.js';
import {t} from '../core/i18n.js';
import {actions} from '../core/commands.js';
const T=[['move','✥'],['rotate','⟳'],['scale','⤢']];
const E=[['slide','⇆'],['inset','▣'],['loopcut','⊟']];   // Werkzeug nur im Bearbeitungsmodus
const A=[['face','▱','act.face','makeFace'],['edge','⟋','act.edge','makeEdge'],['dup','⧉','act.dup','duplicate'],
         ['extrude','⇪','act.extrude','extrude'],['subdiv','⊞','act.subdiv','subdivide'],['connect','⟍','act.connect','connect'],['flip','⇅','act.flip','flipNormals']];
const O=[['odup','⧉','act.odup','duplicateObjects'],['join','⧓','act.join','joinObjects'],['flip','⇅','act.flip','flipNormals']];   // Aktionen im Objektmodus
// Linke Leiste: der Griff » klappt die Namen aus und wieder ein (kein automatisches Einklappen)
export function mountToolbar(el){
  let open=false;
  const btn=(attr,icon,label,act)=>`<button ${attr} aria-label="${label}"${act?' class="active"':''}><span class="ic">${icon}</span><span class="lb">${label}</span></button>`;
  const acts=L=>L.map(([k,i,tt])=>btn(`data-a="${k}"`,i,t(tt))).join('');
  const draw=()=>{
    el.classList.toggle('open',open);
    el.innerHTML='<div class="tbin">'+btn('data-a="tb"',open?'«':'»',t(open?'tb.hide':'tb.names'))+'<hr>'+
      T.map(([k,i])=>btn(`data-k="${k}"`,i,t('tool.'+k),k===state.tool)).join('')+
      (state.mode==='edit'?'<hr>'+E.map(([k,i])=>btn(`data-k="${k}"`,i,t('tool.'+k),k===state.tool)).join('')+acts(A):'<hr>'+acts(O))+(state.mode==='edit'?'':'<hr>'+btn('data-a="center"','◎',t('act.center')))+'</div>';
  };
  el.onclick=e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.a==='tb'){open=!open; draw(); return;}
    if(b.dataset.a==='center') actions.centerOrigin?.();
    else if(b.dataset.k) set({tool:b.dataset.k});
    else if(b.dataset.a) actions[[...A,...O].find(x=>x[0]===b.dataset.a)[3]]?.();
  };
  draw(); on(draw);
}
