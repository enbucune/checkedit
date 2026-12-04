// Run expensive pure-data operations away from rendering and the timeline UI.
import {scanCollisionRange,scanSceneCollisions,bakeAvoidance} from './motion-polish.js';
self.onmessage=({data})=>{try{const {kind,project,id,a,b,options}=data;if(kind==='scanAll'){self.postMessage({ok:true,result:scanSceneCollisions(project,a,b,options)});return}const fn=kind==='scan'?scanCollisionRange:kind==='avoid'?bakeAvoidance:null;if(!fn)throw Error('Tác vụ không hợp lệ');self.postMessage({ok:true,result:fn(project,id,a,b,options)})}catch(e){self.postMessage({ok:false,error:e?.message||String(e)})}};
