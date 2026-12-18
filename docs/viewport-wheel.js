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

// RC21.127 · Animation Studio: lăn chuột = camera CHẠY TỚI / LÙI thẳng theo hướng đang nhìn (dolly), không zoom ống kính,
// không phụ thuộc con trỏ. Mỗi nấc đi 12 % khoảng cách tới tâm nhìn (tối thiểu 6 cm). Lùi: tâm đứng yên, camera lùi ra (tối đa 80 m).
// Tới: camera lại gần tâm; khi đã sát tâm (0,6 m) thì đẩy luôn tâm đi tới để camera chạy tiếp, không bao giờ kẹt.
export const DOLLY_MIN=.6,DOLLY_MAX=80;
export function dollyStep(distance,dy){
 const n=zoomDelta(dy)/ZOOM_STEP_CAP,d=Number(distance)>0?Number(distance):DOLLY_MIN,lo=Math.min(DOLLY_MIN,d),step=Math.max(.06,.12*d)*Math.abs(n);
 if(!n)return {distance:d,push:0,move:0};
 if(n>0){const d2=Math.min(Math.max(DOLLY_MAX,d),d+step);return {distance:d2,push:0,move:-(d2-d)};}
 const d2=Math.max(lo,d-step);return {distance:d2,push:step-(d-d2),move:step};
}
