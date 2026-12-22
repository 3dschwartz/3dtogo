// Plattformschicht (Web): Projektspeicher in IndexedDB sowie Datei exportieren/importieren.
// In der späteren iOS-/Android-App wird nur dieses Modul gegen native Dateifunktionen getauscht.
const open=()=>new Promise((res,rej)=>{
  const r=indexedDB.open('3dtogo',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('meta',{keyPath:'id'}); r.result.createObjectStore('data');};
  r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);
});
const run=async(stores,mode,fn)=>{
  const db=await open();
  return new Promise((res,rej)=>{
    const tx=db.transaction(stores,mode),out=fn(...stores.map(s=>tx.objectStore(s)));
    tx.oncomplete=()=>{db.close(); res(out&&out.result);};
    tx.onerror=tx.onabort=()=>{db.close(); rej(tx.error);};
  });
};
export const storage={
  put:(meta,bytes)=>run(['meta','data'],'readwrite',(m,d)=>{m.put(meta); d.put(bytes,meta.id);}),
  list:()=>run(['meta'],'readonly',m=>m.getAll()).then(a=>a.sort((x,y)=>y.modified-x.modified)),
  get:async id=>{
    const db=await open();
    return new Promise((res,rej)=>{
      const tx=db.transaction(['meta','data'],'readonly'),a=tx.objectStore('meta').get(id),b=tx.objectStore('data').get(id);
      tx.oncomplete=()=>{db.close(); res(a.result&&b.result?{meta:a.result,bytes:b.result}:null);};
      tx.onerror=()=>{db.close(); rej(tx.error);};
    });
  },
  del:id=>run(['meta','data'],'readwrite',(m,d)=>{m.delete(id); d.delete(id);}),
  // Datei weitergeben: Teilen-Dialog (iPad: "In Dateien sichern"), sonst Download
  async exportFile(name,bytes){
    const file=new File([bytes],name,{type:'application/octet-stream'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:name}); return 'shared';}
      catch(e){if(e.name==='AbortError') return 'cancelled';}
    }
    const url=URL.createObjectURL(file),a=document.createElement('a');
    a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),4000); return 'download';
  },
  // Datei wählen (ohne Typfilter, damit auch ".3dtogo" im iPad-Dateiauswahldialog wählbar ist)
  importFile:()=>new Promise(res=>{
    const i=document.createElement('input'); i.type='file';
    i.onchange=async()=>{const f=i.files[0]; res(f?{name:f.name,bytes:new Uint8Array(await f.arrayBuffer())}:null);};
    i.oncancel=()=>res(null); i.click();
  })
};
