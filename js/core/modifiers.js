import {solidify} from './solidify.js';
import {array} from './array.js';
// Modifikator-Stapel: r.solid / r.array = Parameter, r.order = Reihenfolge (oben nach unten), r.m = Objektmatrix (Drehung + Skalierung)
export const ORDER=['solid','array'];
export const fullOrder=r=>[...new Set([...(r.order||[]),...ORDER])].filter(k=>ORDER.includes(k));
export const modKeys=r=>fullOrder(r).filter(k=>r[k]);
export const applyOne=(em,r,k)=>k==='solid'?solidify(em,r.solid):array(em,r.array,r.m);
export const evalMods=(em,r)=>modKeys(r).reduce((src,k)=>applyOne(src,r,k),em);
