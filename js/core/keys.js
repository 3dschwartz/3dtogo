import {state,set} from './state.js';
import {actions} from './commands.js';
addEventListener('keydown',e=>{
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(state.mode==='edit'&&mod&&k==='r'){e.preventDefault(); set({tool:'loopcut'});}
  else if(state.mode==='edit'&&!mod&&k==='i') set({tool:'inset'});
  else if(mod&&k==='j'){e.preventDefault(); actions.joinObjects?.();}
  else if(mod&&k==='a'){e.preventDefault(); actions.openApply?.();}
  else if(mod&&k==='z'){e.preventDefault();(e.shiftKey?actions.redo:actions.undo)?.();}
  else if(mod&&k==='y'){e.preventDefault();actions.redo?.();}
  else if(mod&&k==='s'){e.preventDefault();actions.projSave?.();}
  else if(state.mode==='edit'&&e.altKey&&e.code==='KeyA'){e.preventDefault();actions.deselect?.();}
  else if(state.mode==='edit'&&e.shiftKey&&k==='d'){e.preventDefault();actions.duplicate?.();}
  else if(state.mode==='object'&&e.shiftKey&&k==='d'){e.preventDefault();actions.duplicateObjects?.();}
  else if(k==='b') set({tool:state.tool==='select'?'move':'select'});
  else if(state.mode==='edit'&&k==='j') actions.connect?.();
  else if(e.key==='Tab'){e.preventDefault();actions.setMode?.(state.mode==='edit'?'object':'edit');}
  else if(state.mode==='edit'&&['1','2','3'].includes(e.key)) set({sel:['vertex','edge','face'][e.key-1]});
  else if(state.mode==='edit'&&['Delete','Backspace','x'].includes(e.key)) actions.del?.();
  else if(state.mode==='object'&&['Delete','Backspace','x'].includes(e.key)) actions.deleteObject?.();
  else if(state.mode==='edit'&&k==='f') actions.makeFace?.();
  else if(state.mode==='edit'&&k==='e') actions.makeEdge?.();
  else if(k==='g'){const n=performance.now(); set({tool:state.mode==='edit'&&n-(addEventListener.lastG||0)<500?'slide':'move'}); addEventListener.lastG=n;}
  else if(!mod&&k==='r') set({tool:'rotate'});
  else if(!mod&&k==='s') set({tool:'scale'});
});
