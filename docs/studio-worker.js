import {activeRagdoll} from './active-ragdoll.js?v=1.0.0-rc.20.1';
import * as M from './studio-motion.js?v=1.0.0-rc.20.1';
import * as P from './studio-production.js?v=1.0.0-rc.20.1';
import {rigidRagdoll} from './rigid-ragdoll.js';
const actions={rigid:rigidRagdoll,ragdoll:activeRagdoll,ambient:M.ambientMotion,impact:M.impactMotion,ballistic:M.ballisticMotion,match:M.matchMotion,insert:M.insertMatched,script:M.applyMotionScript,joints:M.repairJoints,terrain:M.terrainMotion,grip:M.fitGrip,camera:P.directCamera,world:P.buildWorld,route:P.autoRoute,look:P.lookAtTarget,identity:P.setIdentity,episode:P.setEpisode,multi:P.importMultiPose,pack:P.productionPackage};
self.onmessage=async({data})=>{try{let fn=actions[data.kind];if(!fn)throw Error('Tác vụ không hỗ trợ');let result=await fn(data.project,...data.args);if(data.kind==='match')result=result.map(({clip,...rest})=>rest);if(data.kind==='pack'){let bytes=result.zip();self.postMessage({ok:true,result:{manifest:result.manifest,bytes}},[bytes.buffer]);return}self.postMessage({ok:true,result})}catch(e){self.postMessage({ok:false,error:e?.message||String(e)})}};
