const FIELDS=[['Transparenz',0,1,0,'opacity'],['Glanz',0,1,.3,'gloss']];
export function mountProperties(el){
  el.innerHTML=`<h2>Material</h2><div class="body">
    <div class="field"><label>Farbe</label><input type="color" value="#c8c8c8"><span></span></div>`+
    FIELDS.map(([l,mn,mx,v,id])=>`<div class="field"><label>${l}</label>
      <input type="range" min="${mn}" max="${mx}" step="0.01" value="${v}" data-o="${id}"><output id="${id}">${v.toFixed(2)}</output></div>`).join('')+`</div>`;
  el.addEventListener('input',e=>{
    const id=e.target.dataset.o; if(id) el.querySelector('#'+id).value=(+e.target.value).toFixed(2);
  });
}
