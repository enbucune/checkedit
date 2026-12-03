// Pure two-segment geometry used by the skin retargeter. No mutation of animation data.
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), len=a=>Math.hypot(...a), unit=a=>mul(a,1/len(a));
const project=(v,u)=>sub(v,mul(u,dot(v,u)));
export function fitLimb(A,B,C,target,middleHint,fallback){
 const l1=len(sub(B,A)),l2=len(sub(C,B));if(!Number.isFinite(l1+l2)||Math.min(l1,l2)<1e-9)return null;
 const eps=(l1+l2)*1e-8,delta=sub(target,A),distance=len(delta),old=sub(C,A);
 const u=distance>eps?unit(delta):len(old)>eps?unit(old):unit(sub(B,A));
 const d=Math.max(Math.abs(l1-l2),Math.min(l1+l2,distance));
 // At full fold with equal segments, select the source middle direction, not a random plane.
 let pole=project(sub(middleHint||B,A),u);
 if(len(pole)<eps&&fallback)pole=project(fallback,u);
 if(len(pole)<eps)pole=project(sub(B,A),u);
 if(len(pole)<eps){const axis=[0,0,0];axis[u.map(Math.abs).indexOf(Math.min(...u.map(Math.abs)))]=1;pole=project(axis,u)}
 pole=unit(pole);
 const along=d>eps?(l1*l1-l2*l2+d*d)/(2*d):0;
 const height=Math.sqrt(Math.max(0,l1*l1-along*along));
 return {middle:add(add(A,mul(u,along)),mul(pole,height)),end:add(A,mul(u,d)),unreachable:Math.abs(distance-d)>eps};
}
// Twist around the rig's local Y axis, excluding swing that would change the elbow plane.
export function yTwist(q,fraction){let y=q[1],w=q[3],n=Math.hypot(y,w);if(n<1e-9)return [0,0,0,1];y/=n;w/=n;if(w<0){y=-y;w=-w}let a=Math.atan2(y,w)*fraction;return [0,Math.sin(a),0,Math.cos(a)]}
