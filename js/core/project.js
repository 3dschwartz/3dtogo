import {zipSync,unzipSync,strToU8,strFromU8} from '../../lib/fflate/fflate.js';
// Projektdatei (.3dtogo): ZIP mit project.json (Meter, Blender-Achsen: Z oben) und images/ (Originalbilder unverändert).
// Ebenen, Materialien und Objekte (mit Kanten, auch losen) stehen darin; "animations" ist für später reserviert.
export const FILE_VERSION=1;
const r6=x=>+x.toFixed(6);
const toB=p=>[r6(p[0]),r6(-p[2]),r6(p[1])];   // Three (Y oben) → Blender (Z oben)
const fromB=p=>[p[0],p[2],-p[1]];
// Objektmatrix zwischen Three- und Blender-Achsen umrechnen (spaltenweise)
const conj=(m,into,out)=>[0,1,2].flatMap(j=>{const e=[0,0,0]; e[j]=1; const x=into(e); return out([0,1,2].map(i=>m[i]*x[0]+m[3+i]*x[1]+m[6+i]*x[2]));});
const vec3=a=>[0,1,2].map(k=>Number.isFinite(a?.[k])?a[k]:0);
const ext=mime=>({'image/png':'png','image/jpeg':'jpg'}[mime]||'jpg');
const mimeOf=path=>/\.png$/i.test(path)?'image/png':'image/jpeg';
const autoName=x=>x.label||x.key||'';

// Modifikator-Stapel lesen; ältere Dateien hatten je höchstens ein solidify/array samt modifierOrder
function readMods(o){
  const list=Array.isArray(o.modifiers)?o.modifiers:[...new Set([...(o.modifierOrder||[]),'solid','array'])]
    .map(k=>{const p=k==='solid'?o.solidify:k==='array'?o.array:null; return p&&{...p,type:k};}).filter(Boolean);
  return list.flatMap(m=>m?.type==='solid'&&Number.isFinite(m.t)?[{type:'solid',t:m.t,off:m.off||0}]
    :m?.type==='mirror'?[{type:'mirror',axis:[0,1,2].map(i=>!!m.axis?.[i]),merge:m.merge!==false,dist:Number.isFinite(m.dist)?m.dist:.001}]
    :m?.type==='bool'?[{type:'bool',op:['union','intersect'].includes(m.op)?m.op:'difference',target:m.target??null}]
    :m?.type==='array'&&Number.isFinite(m.n)?[{type:'array',n:m.n,rel:vec3(m.rel),off:vec3(m.off)}]:[]);
}

// P (intern, Three-Achsen) → ZIP-Bytes. names: optionale Funktionen für lesbare Namen (Sprache) je Ebene/Material/Objekt.
export function pack(P,names={}){
  const imgs=new Map(); let n=0;
  const imgPath=img=>{
    if(!img||!img.bytes) return null;
    if(!imgs.has(img.bytes)) imgs.set(img.bytes,`images/img${++n}.${ext(img.mime)}`);   // gleiche Bytes → nur eine Datei
    return imgs.get(img.bytes);
  };
  const nm=(f,x)=>(f||autoName)(x);
  const j={format:'3dtogo',version:FILE_VERSION,units:'m',axes:'blender-z-up',
    layers:P.layers.map(l=>({id:l.id,name:nm(names.layer,l),key:l.key||null,n:l.n||0,label:l.label||null,parent:l.parent??null,visible:l.vis!==false,locked:!!l.lock,open:l.open!==false})),
    activeLayer:P.activeLayer??null,
    materials:P.materials.map(m=>({id:m.id,name:nm(names.material,m),key:m.key||null,n:m.n||0,label:m.label||null,color:m.color,transparency:m.transparency,gloss:m.gloss,image:imgPath(m.image),imageName:m.image?m.image.name:null})),
    objects:P.objects.map(o=>({id:o.id,name:nm(names.object,o),key:o.key||null,n:o.n||0,label:o.label||null,layer:o.layer??null,material:o.mat??null,visible:o.visible!==false,locked:!!o.locked,modifiers:o.mods||[],
      matrix:o.m?conj(o.m,fromB,toB).map(r6):null,
      position:toB(o.pos),rotation:o.rot||[0,0,0],vertices:o.v.map(toB),edges:o.e,faces:o.f})),
    animations:P.animations||[]};
  const files={'project.json':[strToU8(JSON.stringify(j,null,1)),{level:6}]};
  imgs.forEach((path,bytes)=>{files[path]=[bytes,{level:0}];});   // JPG/PNG sind schon komprimiert
  return zipSync(files);
}

function migrate(j){   // ältere Dateiversionen hier auf den aktuellen Stand bringen (derzeit gibt es nur Version 1)
  if(!j.version) j.version=1;
  if(j.version>FILE_VERSION) throw new Error('Die Datei stammt aus einer neueren Version von 3dtogo.');
  return j;
}
function validate(P){
  const ok=(a,n)=>Number.isInteger(a)&&a>=0&&a<n;
  P.objects.forEach(o=>{
    if(!o.v.every(p=>p.length===3&&p.every(Number.isFinite))) throw new Error('Ungültige Punkte in "'+o.id+'"');
    if(!o.f.every(f=>f.length>=3&&f.every(i=>ok(i,o.v.length)))) throw new Error('Ungültige Flächen in "'+o.id+'"');
    if(!o.e.every(e=>e.length===2&&e.every(i=>ok(i,o.v.length)))) throw new Error('Ungültige Kanten in "'+o.id+'"');
  });
}

// ZIP-Bytes → P (intern, Three-Achsen). Wirft bei ungültigen Dateien einen Fehler, ohne die aktuelle Szene anzufassen.
export function unpack(u8){
  const z=unzipSync(u8);
  if(!z['project.json']) throw new Error('project.json fehlt');
  const j=migrate(JSON.parse(strFromU8(z['project.json'])));
  if(j.format!=='3dtogo') throw new Error('Keine 3dtogo-Datei');
  const P={layers:[],activeLayer:j.activeLayer??null,materials:[],objects:[],animations:j.animations||[]};
  (j.layers||[]).forEach(l=>P.layers.push({id:l.id,key:l.key||'l.new',n:l.n||0,label:l.label??(l.key?null:(l.name||null)),parent:l.parent??null,vis:l.visible!==false,lock:!!l.locked,open:l.open!==false}));
  (j.materials||[]).forEach(m=>P.materials.push({id:m.id,key:m.key||'m.new',n:m.n||0,label:m.label??(m.key?null:(m.name||null)),color:m.color||'#c8c8c8',
    transparency:m.transparency||0,gloss:m.gloss??.3,image:m.image&&z[m.image]?{name:m.imageName||m.image,mime:mimeOf(m.image),bytes:z[m.image]}:null}));
  (j.objects||[]).forEach(o=>P.objects.push({id:o.id,key:o.key||'o.cube',n:o.n||0,label:o.label??(o.key?null:(o.name||null)),layer:o.layer??null,mat:o.material??null,
    visible:o.visible!==false,locked:!!o.locked,mods:readMods(o),m:Array.isArray(o.matrix)&&o.matrix.length===9&&o.matrix.every(Number.isFinite)?conj(o.matrix,toB,fromB):null,pos:fromB(o.position||[0,0,0]),rot:Array.isArray(o.rotation)&&o.rotation.length===3&&o.rotation.every(Number.isFinite)?o.rotation:[0,0,0],v:(o.vertices||[]).map(fromB),e:(o.edges||[]).map(e=>[...e]),f:(o.faces||[]).map(f=>[...f])}));
  validate(P);
  return P;
}
