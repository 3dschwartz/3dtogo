import {solidify} from './solidify.js';
import {array} from './array.js';
import {boolean} from './boolean.js';
import {mirror} from './mirror.js';
// Modifikator-Stapel: r.mods = Liste {type:'solid'|'array'|'bool'|'mirror', ...Parameter} (oben nach unten, beliebig oft), r.m = Objektmatrix (Drehung + Skalierung)
let find=()=>null;   // Objekt zu einer id (Ziel der Boolschen Operation)
export const setResolver=f=>{find=f;};
function boolMod(em,mod,r,seen){
  const o=find(mod.target); if(!o||o===r||seen.has(o)) return em;
  const src=evalMods(o.em,o,new Set(seen).add(r)),d=o.mesh.position.clone().sub(r.mesh.position).toArray();
  return boolean(em,{v:src.v.map(p=>p.map((x,k)=>x+d[k])),f:src.f},mod.op);
}
export const applyOne=(em,mod,r,seen=new Set())=>mod.type==='solid'?solidify(em,mod):mod.type==='array'?array(em,mod,r.m):mod.type==='mirror'?mirror(em,mod,r.m):boolMod(em,mod,r,seen);
export const evalMods=(em,r,seen=new Set())=>(r.mods||[]).reduce((src,mod)=>applyOne(src,mod,r,seen),em);
// Fingerabdruck aller Abhängigkeiten: ändert er sich, muss das Netz neu berechnet werden
export const depSig=(r,seen=new Set())=>(r.mods||[]).map(mod=>{
  const o=mod.type==='bool'&&find(mod.target); if(!o||seen.has(o)) return '';
  return JSON.stringify([r.mesh.position,mod.op,o.mesh.position,o.em.v,o.em.f,o.mods,o.m])+depSig(o,new Set(seen).add(r));
}).join('');
