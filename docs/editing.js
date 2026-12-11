// Scoped timeline operations. Pure data; usable in browser and Node.
export const frameIndex=(p,t)=>Math.round(t*p.fps);
export const snapTime=(p,t)=>Math.max(0,Math.min(p.duration,frameIndex(p,t)/p.fps));
export function inScope(track,scope){
 return !!scope && track.actor===scope.actor && (scope.joint==null||track.joint===scope.joint);
}
export function scopeFrames(p,scope){
 const keys=scope?.camera?(p.cameraKeys||[]):p.tracks.filter(t=>inScope(t,scope)).flatMap(t=>t.keys);
 return [...new Set(keys.map(k=>frameIndex(p,k[0])))].sort((a,b)=>a-b);
}
export function removeScopedFrame(p,scope,t){
 const f=frameIndex(p,t);let removed=0;
 if(scope?.camera){p.cameraKeys=(p.cameraKeys||[]).filter(k=>{if(frameIndex(p,k[0])!==f)return true;removed++;return false});return removed}
 if(scope?.actor&&(p.studio?.manualLocks||[]).some(l=>l.actor===scope.actor&&l.frame===f)&&p.tracks.some(tr=>inScope(tr,scope)&&tr.keys.some(k=>frameIndex(p,k[0])===f)))throw Error('Key đang được bảo vệ · mở khoá trước khi xoá');
 p.tracks=p.tracks.filter(tr=>{if(!inScope(tr,scope))return true;let n=tr.keys.length;tr.keys=tr.keys.filter(k=>frameIndex(p,k[0])!==f);removed+=n-tr.keys.length;return tr.keys.length>0});return removed;
}
export function writeChannel(p,{actor,joint,axis,value,time,ease,base=0,prior=0,seed=[]}){
 if(!Number.isFinite(value))return false;
 let tr=p.tracks.find(t=>t.actor===actor&&t.joint===joint&&t.axis===axis),t=snapTime(p,time);
 if(!tr){tr={actor,joint,axis,keys:seed.map(k=>k.slice())};p.tracks.push(tr);
  if(!tr.keys.length&&frameIndex(p,t)>0){tr.keys.push([0,base,'hold']);if(frameIndex(p,prior)>0&&frameIndex(p,prior)<frameIndex(p,t))tr.keys.push([snapTime(p,prior),base,'hold'])}}
 tr.keys=tr.keys.filter(k=>frameIndex(p,k[0])!==frameIndex(p,t));tr.keys.push([t,value,ease]);tr.keys.sort((a,b)=>a[0]-b[0]);return true;
}
