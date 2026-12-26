import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {state} from '../core/state.js';
import {actions} from '../core/commands.js';
import {EditMesh} from '../core/editmesh.js';
import {evalMods} from '../core/modifiers.js';
import {effVis} from '../core/layers.js';
import {storage} from '../platform/storage.js';
import {t} from '../core/i18n.js';
import {toFbx} from './fbx.js';
// Austausch mit GLB, STL, FBX. Intern Meter, Y oben; STL wird wie in Blender mit Z oben gelesen/geschrieben.
const fail=e=>alert(t('proj.err')+' '+(e&&e.message||e));

// GLB-Leser mit Decodern für komprimierte Netze (Draco, Meshopt), lokal und damit offline
const draco=new DRACOLoader().setDecoderPath(new URL('../../lib/three/addons/libs/draco/gltf/',import.meta.url).href);
const gltf=new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);

// three-Objektbaum → einfache Netze; gleiche Punkte werden verschweißt
function collect(root,name){
  const out=[]; root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh) return;
    const p=o.geometry.attributes.position,ix=o.geometry.index,v=[],f=[],seen=new Map(),q=new THREE.Vector3();
    const id=[...Array(p.count).keys()].map(i=>{
      q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      const a=q.toArray(),k=a.map(x=>Math.round(x*1e5)).join();
      if(!seen.has(k)){seen.set(k,v.length); v.push(a);}
      return seen.get(k);
    });
    const flip=o.matrixWorld.determinant()<0,n=ix?ix.count:p.count;
    for(let i=0;i+2<n;i+=3){
      const tri=[0,1,2].map(k=>id[ix?ix.getX(i+k):i+k]);
      if(new Set(tri).size===3) f.push(flip?tri.reverse():tri);
    }
    const m=[].concat(o.material)[0]||{};   // nur das erste Material je Netz
    if(f.length) out.push({name:o.name||name,v,f,color:m.color?'#'+m.color.getHexString():'#c8c8c8',
      transparency:m.transparent?1-m.opacity:0,gloss:m.roughness!=null?1-m.roughness:.3});
  });
  return out;
}

actions.projImp3d=async()=>{
  if(state.mode==='edit') return;
  const file=await storage.importFile(); if(!file) return;
  try{
    const ext=file.name.split('.').pop().toLowerCase(),name=file.name.replace(/\.[^.]+$/,''),buf=file.bytes.buffer;
    let root;
    if(ext==='glb') root=(await gltf.parseAsync(buf,'')).scene;
    else if(ext==='fbx'){
      const g=new FBXLoader().parse(buf,'');
      root=new THREE.Group(); root.add(g); root.scale.setScalar((g.userData.unitScaleFactor||1)/100);
    }else if(ext==='stl'){
      root=new THREE.Mesh(new STLLoader().parse(buf)); root.material.color.set('#c8c8c8'); root.rotation.x=-Math.PI/2;
    }else throw new Error(t('io.type'));
    const list=collect(root,name);
    if(!list.length) throw new Error(t('io.empty'));
    actions.addMeshes(list);
  }catch(e){fail(e);}
};

// Sichtbare Objekte mit angewendeten Modifikatoren, in Weltkoordinaten
function visible(){
  const P=actions.getProject();
  return P.objects.filter(o=>o.visible!==false&&effVis(state.layers,o.layer)).map(o=>{
    const mesh=evalMods(new EditMesh(o.v,o.f,o.e),o);
    const mat=P.materials.find(m=>m.id===o.mat)||{color:'#c8c8c8',transparency:0,gloss:.3};
    return {name:o.label||t(o.key)+(o.n?'.'+String(o.n).padStart(3,'0'):''),mesh,pos:o.pos,mat};
  }).filter(o=>o.mesh.f.length);
}
function group(list){
  const g=new THREE.Group();
  list.forEach(o=>{
    const {color,transparency,gloss}=o.mat;
    const m=new THREE.Mesh(o.mesh.geometry(),new THREE.MeshStandardMaterial({color,roughness:1-gloss,metalness:0,opacity:1-transparency,transparent:transparency>0}));
    m.name=o.name; m.position.fromArray(o.pos); g.add(m);
  });
  return g;
}
async function save(ext,make){
  try{
    const list=visible(); if(!list.length) throw new Error(t('io.empty'));
    const name=(state.project.name||'3dtogo').replace(/[\\/:*?"<>|]/g,'_');
    await storage.exportFile(name+'.'+ext,await make(list));
  }catch(e){fail(e);}
}
actions.projExpglb=()=>save('glb',l=>new GLTFExporter().parseAsync(group(l),{binary:true}));
actions.projExpstl=()=>save('stl',l=>{
  const g=group(l); g.rotation.x=Math.PI/2; g.updateMatrixWorld(true);
  return new STLExporter().parse(g,{binary:true});
});
actions.projExpfbx=()=>save('fbx',toFbx);
