// Ebenen (Layer) als Baum: {id, key|label, n, parent, vis, lock, open}. Objekte verweisen mit .layer auf eine Ebene (null = ohne Ebene).
export const defaultLayers=()=>[];   // Start mit leerer Ebenenliste
const byId=(A,id)=>A.find(l=>l.id===id);
export function chain(A,id){const out=[]; let l=byId(A,id); while(l){out.push(l); l=l.parent==null?null:byId(A,l.parent);} return out;}
export const effVis=(A,id)=>chain(A,id).every(l=>l.vis);     // sichtbar, wenn die Ebene und alle übergeordneten sichtbar sind
export const effLock=(A,id)=>chain(A,id).some(l=>l.lock);    // gesperrt, wenn die Ebene oder eine übergeordnete gesperrt ist
export const layerName=(l,t)=>l.label||t(l.key)+(l.n?'.'+String(l.n).padStart(3,'0'):'');
