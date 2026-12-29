import {state,set,on} from './state.js';
import {actions,history} from './commands.js';
import {pack,unpack} from './project.js';
import {storage} from '../platform/storage.js';
import {t} from './i18n.js';
// Projektverwaltung: Autosave in der App (IndexedDB), Projektliste, Datei exportieren/importieren, beim Start das letzte Projekt öffnen.
let timer=0,lastKey='',handle=null,busy=false;
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const nm=x=>x.label||t(x.key)+(x.n?'.'+String(x.n).padStart(3,'0'):'');
const names={layer:nm,material:nm,object:nm};
const keyOf=P=>JSON.stringify(P,(k,v)=>k==='bytes'?(v?v.length:0):v);
const setProj=p=>set({project:{...state.project,...p}});
const refresh=()=>storage.list().then(projects=>set({projects})).catch(()=>{});
const fileName=()=>(state.project.name||'3dtogo').replace(/[\\/:*?"<>|]/g,'_')+'.3dtogo';

async function write(){   // schreibt nur, wenn sich der Inhalt geändert hat
  if(!state.project.id) return;
  const P=actions.getProject(),key=keyOf(P);
  if(key===lastKey){setProj({dirty:false}); return;}
  const bytes=pack(P,names);
  await storage.put({id:state.project.id,name:state.project.name,modified:Date.now(),size:bytes.length},bytes);
  localStorage.setItem('lastProject',state.project.id); lastKey=key; setProj({saved:Date.now(),dirty:false}); refresh();
}
const flush=()=>{clearTimeout(timer); return write().catch(e=>console.warn(e));};
const schedule=()=>{
  clearTimeout(timer);
  if(!state.project.dirty) setProj({dirty:true});
  timer=setTimeout(()=>write().catch(e=>console.warn(e)),2500);
};
const fail=e=>alert(t('proj.err')+' '+(e&&e.message||e));

const START_URL='https://raw.githubusercontent.com/3dschwartz/3Dtogo_data/main/Test.3dtogo';

async function loadBytes(bytes,meta,remember=true){
  const P=unpack(bytes);   // wirft bei ungültigen Dateien, bevor die Szene verändert wird
  busy=true;
  try{
    await actions.setProject(P); history.clear(); handle=null;
    setProj({id:meta.id,name:meta.name,dirty:false,saved:meta.modified||null});
    if(remember) localStorage.setItem('lastProject',meta.id); lastKey=keyOf(actions.getProject());
  }finally{busy=false;}
}

export async function initSession(){
  on(p=>{if(!busy&&('tick' in p||'layers' in p||'objects' in p||'materials' in p||'activeLayer' in p)) schedule();});
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist();}catch(e){console.warn(e);}
  await refresh();
  // Startdatei von GitHub; in der App gespeichert wird sie erst nach einer Änderung (als eigenes Projekt)
  try{
    const r=await fetch(START_URL,{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!r.ok) throw new Error('HTTP '+r.status);
    await loadBytes(new Uint8Array(await r.arrayBuffer()),{id:newId(),name:'Test'},false); return;
  }catch(e){console.warn(e);}   // offline: letztes Projekt öffnen
  const id=localStorage.getItem('lastProject');
  try{const rec=id&&await storage.get(id); if(rec){await loadBytes(rec.bytes,rec.meta); return;}}catch(e){console.warn(e);}
  const nid=newId(); setProj({id:nid,name:t('proj.untitled'),dirty:false,saved:null}); localStorage.setItem('lastProject',nid); lastKey=''; schedule();
}

actions.projList=()=>storage.list();
actions.projDelete=async id=>{
  await storage.del(id);
  if(id===state.project.id){const nid=newId(); setProj({id:nid}); localStorage.setItem('lastProject',nid); lastKey=''; schedule();}
  refresh();
};
actions.projLoad=async id=>{
  await flush();
  try{const rec=await storage.get(id); if(rec) await loadBytes(rec.bytes,rec.meta);}catch(e){fail(e);}
};
actions.projNew=async()=>{
  await flush(); busy=true;
  try{await actions.newProject(); history.clear(); handle=null;}finally{busy=false;}
  const id=newId(); setProj({id,name:t('proj.untitled'),dirty:false,saved:null}); localStorage.setItem('lastProject',id); lastKey=''; schedule();
};
actions.projSave=async()=>{   // Strg+S: in der App speichern und, falls eine Datei verknüpft ist (Desktop), auch dorthin
  await flush();
  if(handle){try{const w=await handle.createWritable(); await w.write(pack(actions.getProject(),names)); await w.close();}catch(e){fail(e);}}
};
actions.projExport=async()=>{
  await flush();
  const bytes=pack(actions.getProject(),names);
  try{
    if(window.showSaveFilePicker){   // Desktop (Chrome/Edge): echte Datei, späteres Speichern schreibt dorthin zurück
      handle=await window.showSaveFilePicker({suggestedName:fileName(),types:[{description:'3dtogo',accept:{'application/octet-stream':['.3dtogo']}}]});
      const w=await handle.createWritable(); await w.write(bytes); await w.close();
    }else await storage.exportFile(fileName(),bytes);
  }catch(e){if(e.name!=='AbortError') fail(e);}
};
actions.projImport=async()=>{
  const f=await storage.importFile(); if(!f) return;
  await flush();
  try{
    await loadBytes(f.bytes,{id:newId(),name:f.name.replace(/\.[^.]+$/,''),modified:Date.now()});
    lastKey=''; await write();   // als eigenes Projekt in der App ablegen
  }catch(e){fail(e);}
};
actions.projRename=()=>{
  const n=prompt(t('proj.rename'),state.project.name);
  if(n&&n.trim()){setProj({name:n.trim()}); lastKey=''; schedule();}
};
