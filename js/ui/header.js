export function mountHeader(el){
  const menus=['Datei','Bearbeiten','Ansicht','Hinzufügen'];
  el.innerHTML=`<span class="brand">3dtogo</span>`+
    menus.map(m=>`<button class="flat">${m}</button>`).join('')+
    `<select aria-label="Modus"><option>Objektmodus</option><option>Bearbeitungsmodus</option></select>
     <span class="spacer"></span>
     <button class="flat" title="Spracheingabe">🎤</button>
     <button class="flat" title="KI">KI</button>
     <button class="flat" id="sideToggle" title="Seitenleiste">☰</button>`;
  el.querySelector('#sideToggle').onclick=()=>document.body.classList.toggle('side-open');
}
