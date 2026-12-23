// RC21.77 · Tư thế trung gian (breakdown): trộn tư thế hiện tại về phía key trước / key sau của một nhân vật.
// Chỉ ghi key tại đúng frame hiện tại; key khác giữ nguyên. Góc khớp trộn bằng quaternion (slerp) nên không bị lật.
import {evalLocal,Q,BODY_JOINTS} from './core.js';
import {maskIncludes} from './animation-tools.js';
import {independentEdits} from './independent-keys.js';

const rad=Math.PI/180,near=(v,r)=>v+360*Math.round((r-v)/360);
const frameOf=(p,t)=>Math.round(t*p.fps);
const skipAxis=a=>a==='contact'||a==='preset'||a==='attach';

// Euler (độ) gần với ref nhất trong hai nghiệm tương đương, để đường cong không nhảy 360°.
function nearestEuler(q,ref){let a=Q.toEuler(q).map(v=>v/rad),c=[a,[a[0]+180,180-a[1],a[2]+180]].map(x=>x.map((v,i)=>near(v,ref[i])));
 return c.sort((x,y)=>x.reduce((s,v,i)=>s+(v-ref[i])**2,0)-y.reduce((s,v,i)=>s+(v-ref[i])**2,0))[0]}
const quat=e=>Q.euler(...(e||[0,0,0]).map(v=>v*rad));

export function tweenJoints(mask='all',joint=null){
 if(mask==='joint')return joint&&BODY_JOINTS.includes(joint)?[joint]:[];
 return BODY_JOINTS.filter(j=>maskIncludes(mask,j))}
const wantsRoot=(mask,root)=>mask==='root'||(mask==='all'&&root);

// Key trước và key sau (khác frame hiện tại) của các khớp trong vùng chọn.
export function neighbours(p,id,t,{mask='all',joint=null,root=true}={}){
 let js=new Set(tweenJoints(mask,joint)),useRoot=wantsRoot(mask,root),f=frameOf(p,t),prev=null,next=null;
 for(let tr of p.tracks){if(tr.actor!==id||skipAxis(tr.axis))continue;if(tr.joint==='$root'?!useRoot:!js.has(tr.joint))continue;
  for(let k of tr.keys){let kf=frameOf(p,k[0]);if(kf<f&&(prev===null||k[0]>prev))prev=k[0];if(kf>f&&(next===null||k[0]<next))next=k[0]}}
 return {prev,next}}

// Chụp 3 tư thế: key trước (A), key sau (B), hiện tại (C). Dùng lại suốt một lần kéo thanh trượt.
export function capture(p,id,t,opts={}){let {prev,next}=neighbours(p,id,t,opts);if(prev===null&&next===null)return null;
 return {id,t,mask:opts.mask||'all',joint:opts.joint||null,root:opts.root!==false,prev,next,
  A:prev===null?null:evalLocal(p,id,prev),B:next===null?null:evalLocal(p,id,next),C:evalLocal(p,id,t)}}

function mix(x,y,u){let rot={};for(let j of Object.keys({...x.rot,...y.rot}))rot[j]=nearestEuler(Q.slerp(quat(x.rot[j]),quat(y.rot[j]),u),x.rot[j]||[0,0,0]);
 return {pos:x.pos.map((v,i)=>v+(y.pos[i]-v)*u),yaw:x.yaw+(near(y.yaw,x.yaw)-x.yaw)*u,rot}}

// amount ∈ [-1,1]: âm = về key trước, dương = về key sau, 0 = giữ tư thế lúc bắt đầu kéo.
export function relativePose(cap,amount){let a=Math.max(-1,Math.min(1,amount));if(a<0&&cap.A)return mix(cap.C,cap.A,-a);if(a>0&&cap.B)return mix(cap.C,cap.B,a);return mix(cap.C,cap.C,0)}
// u ∈ [0,1] giữa key trước và key sau (0,5 = chính giữa). Cần có đủ hai key.
export function betweenPose(cap,u){if(!cap.A||!cap.B)throw Error('Cần có key ở cả trước và sau mốc này');return mix(cap.A,cap.B,Math.max(0,Math.min(1,u)))}

// Ghi tư thế đích tại cap.t. Chỉ ghi khớp nào khác nhau giữa A, B, C (khỏi tạo track thừa).
export function writePose(p,cap,pose,ease='smooth'){
 let changed=0,tol=1e-3,diff=(a=[0,0,0],b=[0,0,0])=>a.some((v,i)=>Math.abs(v-b[i])>tol),src=[cap.A,cap.B,cap.C].filter(Boolean),edits=[],put=(joint,axis,value)=>edits.push({actor:cap.id,joint,axis,value,ease});
 for(let j of tweenJoints(cap.mask,cap.joint)){let vals=src.map(s=>s.rot[j]||[0,0,0]);if(!vals.some(v=>diff(v,vals[0]))&&!diff(pose.rot[j],vals[0]))continue;
  let v=pose.rot[j]||[0,0,0];[...'xyz'].forEach((ax,i)=>put(j,ax,+v[i].toFixed(3)));changed++}
 if(wantsRoot(cap.mask,cap.root)){let same=src.every(s=>!diff(s.pos,cap.C.pos)&&Math.abs(near(s.yaw,cap.C.yaw)-cap.C.yaw)<tol);
  if(!same){[...'xyz'].forEach((ax,i)=>put('$root',ax,+pose.pos[i].toFixed(4)));put('$root','yaw',+pose.yaw.toFixed(3));changed++}}
 // RC21.136 · ghi như auto-key: key trước, key sau và mọi thứ bên ngoài giữ nguyên (trước đây khớp thiếu key ở mốc sau bị kéo lệch ngay tại mốc đó)
 if(edits.length)p.tracks=independentEdits(p,cap.t,edits,ease).tracks;
 return changed}
