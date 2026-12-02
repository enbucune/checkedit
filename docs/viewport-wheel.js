// Normalize mouse wheels and trackpads, including Firefox line/page events.
export function viewportWheel(e,height=600){
 const scale=e.deltaMode===1?16:e.deltaMode===2?Math.max(1,height):1;
 const clamp=v=>Math.max(-300,Math.min(300,Number.isFinite(v)?v:0));
 const x=clamp(e.deltaX*scale),y=clamp(e.deltaY*scale);
 if(e.ctrlKey||e.metaKey)return {action:'zoom',dx:0,dy:y};
 if(e.shiftKey)return {action:'pan',dx:x||y,dy:x?y:0};
 if(e.altKey)return {action:'orbit',dx:-x,dy:-y};
 if(Math.abs(x)>Math.abs(y)*1.5)return {action:'orbit',dx:-x,dy:0};
 return {action:'zoom',dx:0,dy:y};
}
export function wheelDistance(distance,delta){return Math.max(.15,Math.min(80,distance*Math.exp(delta*.0018)));}
