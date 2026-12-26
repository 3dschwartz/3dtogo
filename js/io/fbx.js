// Minimaler FBX-7.4-Schreiber (binär, damit auch Blender ihn liest): Netze mit N-Gons, Position, einfachem Material.
// Knoten = [Name, Werte, Kinder]; Werte = [Typ, Wert]
const enc=new TextEncoder();
const S=v=>['S',v],I=v=>['I',v],L=v=>['L',v],D=v=>['D',v];
const bytes=(n,f)=>{const b=new Uint8Array(n); f(new DataView(b.buffer)); return b;};
const u32=(...a)=>bytes(a.length*4,d=>a.forEach((x,i)=>d.setUint32(i*4,x,true)));
function prop([t,v]){
  const head=enc.encode(t);
  if(t==='S'){const s=enc.encode(v); return [head,u32(s.length),s];}
  if(t==='I') return [head,bytes(4,d=>d.setInt32(0,v,true))];
  if(t==='L') return [head,bytes(8,d=>d.setBigInt64(0,BigInt(v),true))];
  if(t==='D') return [head,bytes(8,d=>d.setFloat64(0,v,true))];
  const w=t==='d'?8:4;   // Felder: 'd' double, 'i' int32 (unkomprimiert)
  return [head,u32(v.length,0,v.length*w),bytes(v.length*w,d=>v.forEach((x,i)=>t==='d'?d.setFloat64(i*8,x,true):d.setInt32(i*4,x,true)))];
}
const len=a=>a.reduce((n,x)=>n+x.length,0);
function node([name,props=[],kids=[]],start){
  const nm=enc.encode(name),pb=props.flatMap(prop),body=[];
  let pos=start+13+nm.length+len(pb);
  kids.forEach(k=>{const c=node(k,pos); pos+=len(c); body.push(...c);});
  if(kids.length||!props.length){body.push(new Uint8Array(13)); pos+=13;}
  return [u32(pos,props.length,len(pb)),new Uint8Array([nm.length]),nm,...pb,...body];
}
const P=(n,type,label,...v)=>['P',[S(n),S(type),S(label),S(''),...v]];
const obj=(kind,id,name,sub,kids)=>[kind,[L(id),S(name+'\u0000\u0001'+kind),S(sub)],kids];
const int=(n,v)=>[n,[I(v)]];

export function toFbx(list){
  const objects=[],con=[];
  const link=(a,b)=>con.push(['C',[S('OO'),L(a),L(b)]]);
  list.forEach((o,i)=>{
    const g=1000+i*3,m=g+1,mat=g+2,tr=o.mat.transparency;
    const c=[1,3,5].map(k=>D(parseInt(o.mat.color.slice(k,k+2),16)/255));
    objects.push(obj('Geometry',g,o.name,'Mesh',[
      ['Vertices',[['d',o.mesh.v.flat()]]],
      ['PolygonVertexIndex',[['i',o.mesh.f.flatMap(f=>f.map((v,k)=>k===f.length-1?-v-1:v))]]],
      int('GeometryVersion',124),
      ['LayerElementMaterial',[I(0)],[['MappingInformationType',[S('AllSame')]],['ReferenceInformationType',[S('IndexToDirect')]],['Materials',[['i',[0]]]]]],
      ['Layer',[I(0)],[['LayerElement',[],[['Type',[S('LayerElementMaterial')]],int('TypedIndex',0)]]]]]),
    obj('Model',m,o.name,'Mesh',[int('Version',232),['Properties70',[],[P('Lcl Translation','Lcl Translation','',...o.pos.map(D))]]]),
    obj('Material',mat,o.name,'',[int('Version',102),['ShadingModel',[S('phong')]],['Properties70',[],[
      P('DiffuseColor','Color','',...c),P('Opacity','double','Number',D(1-tr)),P('TransparencyFactor','double','Number',D(tr)),P('Shininess','double','Number',D(o.mat.gloss*100))]]]));
    link(m,0); link(g,m); link(mat,m);
  });
  const axes={UpAxis:1,UpAxisSign:1,FrontAxis:2,FrontAxisSign:1,CoordAxis:0,CoordAxisSign:1};
  const top=[
    ['FBXHeaderExtension',[],[int('FBXHeaderVersion',1003),int('FBXVersion',7400)]],
    ['GlobalSettings',[],[int('Version',1000),['Properties70',[],[...Object.entries(axes).map(([n,v])=>P(n,'int','Integer',I(v))),P('UnitScaleFactor','double','Number',D(100))]]]],
    ['Definitions',[],[int('Version',100),int('Count',objects.length)]],
    ['Objects',[],objects],
    ['Connections',[],con]];
  const out=[enc.encode('Kaydara FBX Binary  \u0000\u001a\u0000'),u32(7400)];
  let pos=len(out);
  top.forEach(n=>{const c=node(n,pos); pos+=len(c); out.push(...c);});
  out.push(new Uint8Array(13),new Uint8Array(160));   // Abschluss
  const all=new Uint8Array(len(out)); let at=0;
  out.forEach(x=>{all.set(x,at); at+=x.length;});
  return all;
}
