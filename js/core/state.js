import {defaultLayers} from './layers.js';
const subs=new Set();
export const state={mode:'object',tool:'move',menu:false,ortho:false,fmenu:false,amenu:false,objects:[],materials:[],project:{id:null,name:'',saved:null,dirty:false},projects:[],activeId:null,layers:defaultLayers(),activeLayer:null,grid:true,gridTransp:.4,viewLock:false,median:null,dims:null,sel:'vertex',add:false,selObj:false,shade:'solid',counts:null,lang:localStorage.getItem('lang')||'de'};
export const on=f=>subs.add(f);
export function set(p){
  Object.assign(state,p);
  if(p.lang){localStorage.setItem('lang',p.lang);document.documentElement.lang=p.lang;}
  subs.forEach(f=>f(p));
}
document.documentElement.lang=state.lang;
