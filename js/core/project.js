// Projektformat (JSON), noch nicht angebunden. Animation ist von Anfang an vorgesehen:
// animations: [{id,name,fps,duration,tracks:[{obj,prop:'pos|rot|scale|visible|color|opacity',keys:[{t,v,ease}]}]}]
export const newProject=()=>({version:1,units:'m',layers:[],materials:[],objects:[],components:[],animations:[]});
