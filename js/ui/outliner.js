const TREE=[
  {n:'Gebäude',c:[
    {n:'EG',c:[{n:'Wände'},{n:'Decke'}]},
    {n:'1. OG',c:[{n:'Wände'},{n:'Decke'}]},
    {n:'Dach'}]},
  {n:'Möbel',c:[{n:'Schrank',c:[{n:'Korpus'},{n:'Fronten'}]}]}
];
function rows(nodes,d=0){
  return nodes.map(x=>`<div class="row" style="--d:${d}">
    <button class="flat" data-a="fold">${x.c?'▾':'·'}</button>
    <span class="name">${x.n}</span>
    <button class="flat" data-a="vis" title="Sichtbar">👁</button>
    <button class="flat" data-a="lock" title="Sperren">🔓</button></div>`+(x.c?rows(x.c,d+1):'')).join('');
}
export function mountOutliner(el){
  el.innerHTML=`<h2>Ebenen</h2><div class="body">${rows(TREE)}</div>`;
  el.addEventListener('click',e=>{
    const b=e.target.closest('button'), r=e.target.closest('.row'); if(!r) return;
    if(b?.dataset.a==='vis'){r.classList.toggle('hidden');b.style.opacity=r.classList.contains('hidden')?.35:1;}
    else if(b?.dataset.a==='lock'){b.textContent=b.textContent==='🔓'?'🔒':'🔓';}
    else if(!b){el.querySelectorAll('.row.sel').forEach(x=>x.classList.remove('sel'));r.classList.add('sel');}
  });
}
