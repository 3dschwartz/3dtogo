import {state,set} from './state.js';
addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if(e.key==='Tab'){e.preventDefault();const m=state.mode==='edit'?'object':'edit';set(m==='edit'?{mode:m,selObj:true}:{mode:m});}
  else if(state.mode==='edit'&&['1','2','3'].includes(e.key)) set({sel:['vertex','edge','face'][e.key-1]});
});
