import {solidify} from './solidify.js';
import {array} from './array.js';
// Modifikator-Stapel: r.mods = Liste {type:'solid'|'array', ...Parameter} (oben nach unten, beliebig oft), r.m = Objektmatrix (Drehung + Skalierung)
export const applyOne=(em,mod,m)=>mod.type==='solid'?solidify(em,mod):array(em,mod,m);
export const evalMods=(em,r)=>(r.mods||[]).reduce((src,mod)=>applyOne(src,mod,r.m),em);
