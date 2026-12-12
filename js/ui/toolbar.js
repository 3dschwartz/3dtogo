const TOOLS=[['Auswählen','⬚'],['Verschieben','✥'],['Drehen','⟳'],['Skalieren','⤢']];
export function mountToolbar(el){
  el.innerHTML=TOOLS.map(([t,i],n)=>`<button title="${t}" aria-label="${t}"${n?'':' class="active"'}>${i}</button>`).join('');
  el.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    el.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));
  });
}
