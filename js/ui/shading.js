const S='fill="none" stroke="currentColor" stroke-width="1.4"';
const MODES=[
 ['wire','Drahtmodell',`<circle cx="10" cy="10" r="7" ${S}/><ellipse cx="10" cy="10" rx="3" ry="7" ${S}/><path d="M3 10h14" ${S}/>`],
 ['solid','Solid-Ansicht',`<circle cx="10" cy="10" r="7" fill="currentColor"/>`],
 ['material','Material-Vorschau',`<circle cx="10" cy="10" r="7" ${S}/><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/>`],
 ['licht','Mit Lichtquelle',`<circle cx="10" cy="10" r="3.5" fill="currentColor"/><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8" ${S}/>`]
];
export function mountShading(host,onChange){
  const bar=document.createElement('div');
  bar.className='shading'; bar.setAttribute('role','group'); bar.setAttribute('aria-label','Darstellung');
  bar.innerHTML=MODES.map(([id,t,svg])=>
    `<button data-m="${id}" title="${t}" aria-label="${t}"${id==='solid'?' class="active"':''}><svg width="18" height="18" viewBox="0 0 20 20">${svg}</svg></button>`).join('');
  bar.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    bar.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));
    onChange(b.dataset.m);
  });
  host.appendChild(bar);
}
