import {EditMesh,cube} from './editmesh.js';
// Grundkörper als Edit-Mesh (Meter, Three-Achsen: Y oben). Ebene und Kreis liegen auf dem Boden, Normale nach oben.
export {cube};
export const plane=(s=1)=>{const h=s/2; return new EditMesh([[-h,0,-h],[h,0,-h],[h,0,h],[-h,0,h]],[[0,3,2,1]]);};
export const circle=(n=32,r=.5)=>{
  const v=[]; for(let k=0;k<n;k++){const a=k/n*Math.PI*2; v.push([r*Math.cos(a),0,-r*Math.sin(a)]);}
  return new EditMesh(v,[v.map((_,i)=>i)]);
};
