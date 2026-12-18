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
// RC21.125 · Zoom đều tay: mỗi sự kiện tối đa ±60 (≈ 10 % khoảng cách) dù chuột / macOS tăng tốc lăn tới vài trăm,
// nên một nấc lăn luôn đi một đoạn như nhau; trackpad (delta nhỏ) vẫn mượt theo tỉ lệ.
export const ZOOM_STEP_CAP=60;
export function zoomDelta(dy){dy=Number(dy)||0;return Math.sign(dy)*Math.min(ZOOM_STEP_CAP,Math.abs(dy));}
// Camera Studio giữ cách cũ (không chặn mỗi nấc): wheelDistanceFree.
export function wheelDistanceFree(distance,delta){return Math.max(.15,Math.min(80,distance*Math.exp((Number(delta)||0)*.0018)));}
export function wheelDistance(distance,delta){return Math.max(.15,Math.min(80,distance*Math.exp(zoomDelta(delta)*.0018)));}
// Điểm neo của zoom theo con trỏ nằm trên tia chuột, cách camera trong khoảng [0,4 ; 1,5] × khoảng cách nhìn:
// trỏ vào nền đất xa tít hay sát nhân vật thì tốc độ zoom vẫn gần như nhau.
export function zoomPivotDistance(hitDistance,viewDistance){const d=Math.max(.05,viewDistance),t=Number.isFinite(hitDistance)?hitDistance:d;return Math.max(.4*d,Math.min(1.5*d,t));}
