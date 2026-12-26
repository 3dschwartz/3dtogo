// Undo/Redo: jeder Befehl ist {undo, redo}. actions wird vom Viewport befüllt (del, undo, redo).
const U=[],R=[];
export const history={
  push(c){U.push(c);R.length=0;},
  undo(){const c=U.pop();if(c){c.undo();R.push(c);}},
  redo(){const c=R.pop();if(c){c.redo();U.push(c);}},
  group(f){const n=U.length; f(); if(U.length>n+1){const a=U.splice(n); U.push({undo:()=>[...a].reverse().forEach(c=>c.undo()),redo:()=>a.forEach(c=>c.redo())});}},
  clear(){U.length=0;R.length=0;}
};
export const actions={};
