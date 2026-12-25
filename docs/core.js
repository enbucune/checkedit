import {validVisual,validEnvironment} from './environment-data.js';
import {XBOT_RIG,XBOT_ANKLE} from './xbot-anatomy.js';
import {ANIME_PRESETS,animeEase,isAnimeEase} from './anime-curves.js';
import {bodyOffset,rigBodyOffsets,validBody,bodyMargin} from './body-proportions.js';
// AI Motion Studio core: pure data logic (no DOM, no Three.js). Runs in browser and Node.
export const APP_VERSION='1.0.0-rc.21';
export const SCHEMA_VERSION=2;
export const EASES=['smooth','flow','linear','easeIn','easeOut','easeInOut','hold','strike','overshoot',...ANIME_PRESETS.map(([id])=>id)];
// Also accepted: "cubic-bezier(x1,y1,x2,y2)" (CSS syntax). Unknown/missing ease = smooth (v0.11 behaviour).
const BEZ=/^cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)$/,bezCache=new Map();
export function bezierEase(str){if(bezCache.has(str))return bezCache.get(str);let m=BEZ.exec(str),f=null;if(m){let [x1,y1,x2,y2]=m.slice(1).map(Number);if(x1>=0&&x1<=1&&x2>=0&&x2<=1){let c=(a,b,s)=>3*a*s*(1-s)*(1-s)+3*b*s*s*(1-s)+s*s*s;f=u=>{if(u<=0)return 0;if(u>=1)return 1;let s=u;for(let i=0;i<8;i++){let x=c(x1,x2,s)-u,d=3*(1-s)*(1-s)*x1+6*(1-s)*s*(x2-x1)+3*s*s*(1-x2);if(Math.abs(x)<1e-7||Math.abs(d)<1e-6)break;s-=x/d}if(!(s>=0&&s<=1)||Math.abs(c(x1,x2,s)-u)>1e-6){let lo=0,hi=1;for(let i=0;i<40;i++){s=(lo+hi)/2;if(c(x1,x2,s)<u)lo=s;else hi=s}}return c(y1,y2,s)}}}bezCache.set(str,f);return f}
// RC21.130 · 'flow(s)', s từ -1 tới 1: vẫn đi xuyên qua key, chỉ đổi nhịp BÊN TRONG đoạn. s > 0: nhanh trước, êm dần về sau; s < 0: từ từ rồi mới nhanh.
// flowWarp có độ dốc 1 ở hai đầu, nên vận tốc tại hai key và mọi đoạn khác giữ nguyên tuyệt đối. Trả về null nếu không phải kiểu flow.
// 'flow(s,k)', k từ 0 tới 1 = độ gối tại CHÍNH key đó: khớp đang chạy được lướt nhẹ qua key (tối đa khoảng 8 % quãng vừa đi) thay vì dừng phắt,
// khớp sắp chạy được lấy đà trước, nên chỗ chuyển động tác không khựng. Giá trị tại key vẫn đúng tuyệt đối. Nút Gộp & làm mượt tự đặt k.
// RC21.146 · Đường tốc độ tự do: danh sách điểm 'u:v', u = chỗ trong đoạn (0 đầu, 1 cuối), v = nhanh gấp mấy lần tốc độ trung bình (0 = đứng yên, âm = lùi lại).
//   'tempo(0:0,0.3:1.8,1:0)'            đi thẳng từ key trước tới key sau theo đúng tốc độ đã vẽ.
//   'flow(0,0|0.33,0.67|0:1,0.5:0.3,1:1)' như trên nhưng vẫn đi theo đường cong Liền mạch xuyên qua key; hai số giữa = độ dốc của đường cong đó lúc vẽ.
// Giờ và tư thế của key không đổi: tổng quãng đường luôn được chia lại cho vừa đúng một đoạn. Giữa hai điểm nối bằng đường cong không vọt quá hai điểm.
const TEMPO_PTS='-?\\d*\\.?\\d+:-?\\d*\\.?\\d+(?:,-?\\d*\\.?\\d+:-?\\d*\\.?\\d+){1,31}',TEMPO=new RegExp(`^tempo\\((${TEMPO_PTS})\\)$`),tempoCache=new Map(),TN=256;
function hermite(P){let n=P.length,h=[],d=[],m=[];for(let i=0;i<n-1;i++){h.push(P[i+1][0]-P[i][0]);d.push((P[i+1][1]-P[i][1])/h[i])}for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/d[i-1]+(h[i]+2*h[i-1])/d[i]);
 const end=(h0,h1,d0,d1)=>{let v=((2*h0+h1)*d0-h0*d1)/(h0+h1);return v*d0<=0?0:d0*d1<=0&&Math.abs(v)>3*Math.abs(d0)?3*d0:v};if(n===2)m=[d[0],d[0]];else{m[0]=end(h[0],h[1],d[0],d[1]);m[n-1]=end(h[n-2],h[n-3],d[n-2],d[n-3])}
 return u=>{if(u<=P[0][0])return P[0][1];if(u>=P[n-1][0])return P[n-1][1];let i=0;while(u>P[i+1][0])i++;let s=(u-P[i][0])/h[i],s2=s*s,s3=s2*s;return (2*s3-3*s2+1)*P[i][1]+(s3-2*s2+s)*h[i]*m[i]+(3*s2-2*s3)*P[i+1][1]+(s3-s2)*h[i]*m[i+1]}}
/** Tốc độ (chưa chia lại) và quãng đường của một danh sách điểm [[u, v], …]. Trả về null nếu điểm sai hoặc cộng lại gần như không đi đâu. */
export function tempoCurve(P){if(!Array.isArray(P)||P.length<2||P.length>32||P[0][0]!==0||P.at(-1)[0]!==1||P.some((p,i)=>!p.every(Number.isFinite)||Math.abs(p[1])>50||i&&p[0]-P[i-1][0]<.004))return null;
 let speed=hermite(P),S=[],A=[0];for(let i=0;i<=TN;i++)S.push(speed(i/TN));for(let i=0;i<TN;i++)A.push(A[i]+(S[i]+4*speed((i+.5)/TN)+S[i+1])/6/TN);let total=A[TN];if(!(total>.02))return null;
 return {total,speed:u=>speed(u)/total,at:u=>{if(u<=0)return 0;if(u>=1)return 1;let x=u*TN,i=Math.min(TN-1,Math.floor(x)),f=x-i;return (A[i]+(S[i]*f+(S[i+1]-S[i])*f*f/2)/TN+(A[i+1]-A[i]-(S[i]+S[i+1])/2/TN)*f*f*(3-2*f))/total}}}
const readPts=s=>s.split(',').map(x=>x.split(':').map(Number));
function tempoOf(e){let c=tempoCache.get(e);if(c===undefined){let m=TEMPO.exec(e),P=m&&readPts(m[1]),f=P&&tempoCurve(P);c=f?{points:P,...f}:null;if(tempoCache.size>4000)tempoCache.clear();tempoCache.set(e,c)}return c}
// Chỗ trên đường cong Liền mạch (hai độ dốc y1, y2) ứng với quãng đường p. Ngoài 0–1 là lấy đà / quá đà: để nguyên cho flowValue đi thẳng.
function flowAt(p,y1,y2){if(p<=0||p>=1)return p;let lo=0,hi=1;for(let i=0;i<30;i++){let u=(lo+hi)/2,w=1-u;if(3*y1*u*w*w+3*y2*u*u*w+u*u*u<p)lo=u;else hi=u}return (lo+hi)/2}
/** Các điểm của đường tốc độ riêng, null nếu đoạn dùng kiểu có sẵn. */
export const tempoPoints=e=>typeof e!=='string'?null:e.charCodeAt(0)===116?tempoOf(e)?.points||null:flowOf(e)?.[2]?.points||null;
/** Viết danh sách điểm thành ease. bez = 4 số của đoạn Liền mạch (flowBezier), không có thì đi thẳng. */
export function tempoEase(P,bez=null,soft=0){let n=(v,k)=>String(+v.toFixed(k)),s=P.map(([u,v])=>n(u,3)+':'+n(v,3)).join(',');return bez?`flow(0,${n(soft,2)}|${n(Math.max(0,Math.min(1,bez[1])),3)},${n(Math.max(0,Math.min(1,bez[3])),3)}|${s})`:`tempo(${s})`}
const FLOW=new RegExp('^flow\\((-?(?:\\d+\\.?\\d*|\\.\\d+))(?:,(\\d+\\.?\\d*|\\.\\d+))?(?:\\|(\\d*\\.?\\d+),(\\d*\\.?\\d+)\\|('+TEMPO_PTS+'))?\\)$'),FLOW0=[0,0,null],flowCache=new Map();
function flowOf(e){if(e==='flow')return FLOW0;if(typeof e!=='string'||e.charCodeAt(0)!==102)return null;let s=flowCache.get(e);if(s===undefined){let m=FLOW.exec(e);s=m?[Math.max(-1,Math.min(1,+m[1])),Math.min(1,+(m[2]||0)),null]:null;if(m?.[5]){let P=readPts(m[5]),f=tempoCurve(P),y1=Math.min(1,+m[3]),y2=Math.min(1,+m[4]),lu=NaN,lv=0;s=f?[s[0],s[1],{points:P,...f,warp:u=>{if(u!==lu){lu=u;lv=flowAt(f.at(u),y1,y2)}return lv}}]:null}if(flowCache.size>4000)flowCache.clear();flowCache.set(e,s)}return s}
export const flowBias=e=>flowOf(e)?.[0]??null,flowSoft=e=>flowOf(e)?.[1]??0;
export const flowEase=(s,k=0)=>{s=+Math.max(-1,Math.min(1,s)).toFixed(2)||0;k=+Math.max(0,Math.min(1,k)).toFixed(2);return k?`flow(${s},${k})`:s?`flow(${s})`:'flow'};
export const flowWarp=(u,s)=>s?u+5.1*s*u*u*(1-u)*(1-u):u;
/** Thời điểm bên trong đoạn sau khi đổi nhịp, cho mọi dạng 'flow' (kể cả đường tốc độ riêng). */
export const flowTime=(u,e)=>{let f=flowOf(e);return !f?u:f[2]?f[2].warp(u):flowWarp(u,f[0])};
export const isEase=e=>e==null||EASES.includes(e)||flowBias(e)!==null||(typeof e==='string'&&(!!bezierEase(e)||!!tempoOf(e)));
export const DEFAULT_CAMERA=[0,15,5,0,1,0];
// Tiêu cự camera (mm, khung 35mm: cao 24mm) lưu ở cameraKeys[i][8]; thiếu thì = 31.26mm ≈ góc dọc 42° như cũ.
export const DEFAULT_LENS=31.26;
export function lensToFov(mm){return 2*Math.atan(12/(mm>0?mm:DEFAULT_LENS))*180/Math.PI}
export function cameraLens(keys,t){return sampleCamera(keys,t,8)}
// DEFAULT_CAMERA: [azimuth°, elevation°, distance, targetX, targetY, targetZ]

// ---------- Skeleton (must mirror actor() in engine.js) ----------
export const JOINTS=(()=>{let n=['hips','spine','chest','neck','head'];for(let s of ['L','R']){n.push(s+'_clavicle',s+'_shoulder',s+'_elbow',s+'_forearm',s+'_wrist');for(let f=0;f<5;f++)for(let b=0;b<3;b++)n.push(`${s}_finger${f}_${b}`);n.push(s+'_hip',s+'_knee',s+'_ankle');for(let f=0;f<5;f++)for(let b=0;b<2;b++)n.push(`${s}_toe${f}_${b}`)}return n})();
const JOINT_SET=new Set(JOINTS);
export const fingerJoints=side=>{let r=[];for(let f=0;f<5;f++)for(let b=0;b<3;b++)r.push(`${side}_finger${f}_${b}`);return r};

// Soft anatomical limits in degrees (rig convention: hip/shoulder flex forward = negative X,
// elbow flex = negative X, knee flex = positive X, finger curl = positive X). Warnings only.
const LIMITS=[
 [/^(hips)$/,{x:[-90,90],y:[-180,180],z:[-60,60]}],
 [/^(spine|chest)$/,{x:[-60,60],y:[-60,60],z:[-45,45]}],
 [/^(neck|head)$/,{x:[-70,70],y:[-90,90],z:[-50,50]}],
 [/_clavicle$/,{x:[-30,30],y:[-30,30],z:[-30,30]}],
 [/_shoulder$/,{x:[-190,80],y:[-110,110],z:[-180,180]}],
 [/_elbow$/,{x:[-160,10],y:[-90,90],z:[-20,20]}],
 [/_forearm$/,{x:[-20,20],y:[-190,190],z:[-20,20]}],/* RC21.122 · vặn sấp / ngửa do twistSpec quyết (lệch theo bên), Y ở đây chỉ chặn ngoài */
 [/_wrist$/,{x:[-90,90],y:[-45,45],z:[-70,70]}],
 [/_finger0_\d$/,{x:[-40,100],y:[-60,60],z:[-60,60]}],
 [/_finger\d_\d$/,{x:[-30,115],y:[-25,25],z:[-30,30]}],
 [/_hip$/,{x:[-140,50],y:[-70,70],z:[-80,80]}],
 [/_knee$/,{x:[-10,160],y:[-20,20],z:[-20,20]}],
 [/_ankle$/,{x:[-60,60],y:[-40,40],z:[-40,40]}],
 [/_toe\d_\d$/,{x:[-70,70],y:[-20,20],z:[-20,20]}],
];
export function jointLimit(joint,axis){for(let [re,l] of LIMITS)if(re.test(joint))return l[axis];return null}
// RC21.118/119 · Vặn bắp tay thật quanh trục xương (độ), so với dáng "không vặn" của rig đưa bắp tay tới cùng hướng
// (Euler XYZ với Y = 0, như mọi dáng thư viện). q = quaternion local của vai. null = gần đường dang ngang (chữ T), mốc không xác định.
export const SHOULDER_TWIST=95,HIP_TWIST=60,FOREARM_TWIST=95;
// Giới hạn vặn (độ) theo khớp, quanh tâm c: bắp tay 0 ± 95°, đùi 0 ± 60° (xương đùi cũng buông dọc −Y nên đo cùng cách),
// cẳng tay ± 95° quanh tư thế trung tính ngón cái hướng lên (trái +90°, phải −90°; 0° = lòng bàn tay úp / sấp, ±180° = ngửa).
export function twistSpec(joint){if(/_shoulder$/.test(joint))return {c:0,r:SHOULDER_TWIST};if(/_hip$/.test(joint))return {c:0,r:HIP_TWIST};if(/^[LR]_forearm$/.test(joint))return {c:joint[0]==='L'?90:-90,r:FOREARM_TWIST};return null}
export function twistLimitOf(joint){return twistSpec(joint)?.r??null}
export function shoulderTwist(q){const b=Q.rot(q,[0,-1,0]),cz=Math.sqrt(Math.max(0,1-b[0]*b[0]));if(cz<.25)return null;const qn=Q.euler(Math.atan2(-b[2],-b[1]),0,Math.asin(Math.max(-1,Math.min(1,b[0])))),r=Q.mul(Q.inv(qn),q),t=2*Math.atan2(r[1],r[3])*180/Math.PI;return ((t+180)%360+360)%360-180}
export const boneTwist=shoulderTwist;
// Euler (độ) của vai / háng đưa về trong giới hạn vặn: xoay quanh trục xương, hướng xương giữ nguyên.
export function limitShoulderTwist(r){return limitTwist('L_shoulder',r)}
export const wrapDeg=x=>((x+180)%360+360)%360-180;
export function limitTwist(joint,r){const sp=twistSpec(joint);if(!sp)return r;const R=Math.PI/180,q=Q.euler(r[0]*R,r[1]*R,r[2]*R),t0=shoulderTwist(q);if(t0===null)return r;const tw=wrapDeg(t0-sp.c),L=sp.r;if(Math.abs(tw)<=L)return r;const over=(tw-Math.sign(tw)*L)*R,
 e=Q.toEuler(Q.mul(q,[0,Math.sin(-over/2),0,Math.cos(-over/2)])).map(x=>x/R);const near=v=>v.map((x,i)=>x+360*Math.round((r[i]-x)/360)),a=near(e),b=near([e[0]+180,180-e[1],e[2]+180]),d=v=>v.reduce((s,x,i)=>s+Math.abs(x-r[i]),0);return d(b)<d(a)?b:a}

// ---------- Hand presets (degrees per segment, X = curl, Z = thumb opposition) ----------
// Finger index f = 0…4 ordered along the hand (the mannequin has no anatomical thumb; finger0 is the outer finger, given a small extra Z spread). Values: [[x0,x1,x2] per finger…, z0].
const curl=(t,i,m,r,p,tz=0)=>[t,i,m,r,p,tz];
// RC21.141 · Ngón cái không gập cùng trục với bốn ngón kia: đốt giữa và đốt cuối gập quanh trục riêng (chéo qua lòng bàn tay), đốt gốc áp vào.
// thumb = tay phải: base = góc đốt gốc [x, y, z], flex = độ gập đốt giữa (đốt cuối = 0,75 lần). Tay trái lấy đối xứng.
// Trước đây ngón cái gập quanh trục X như ngón thường nên quặt ngược ra ngoài khi nắm. Góc được giải để chạm sát mặt trước ngón trỏ / giữa mà không xuyên.
export const THUMB_HINGE=[.2661017,.5925776,-.7602906];
export function thumbFlex(side,deg){let m=side==='L'?-1:1,s=Math.sin(deg*Math.PI/360),q=[THUMB_HINGE[0]*s,THUMB_HINGE[1]*m*s,THUMB_HINGE[2]*m*s,Math.cos(deg*Math.PI/360)];return Q.toEuler(q).map(v=>+(v*180/Math.PI).toFixed(3))}
export function thumbFlexOf(side,rot){let m=side==='L'?-1:1,q=Q.euler(...(rot||[0,0,0]).map(v=>v*Math.PI/180)),d=q[0]*THUMB_HINGE[0]+q[1]*THUMB_HINGE[1]*m+q[2]*THUMB_HINGE[2]*m;return 2*Math.atan2(d,q[3])*180/Math.PI}
export const HAND_PRESETS={
 open:   {label:'Mở tay',    pose:curl([0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],0)},
 relaxed:{label:'Thả lỏng',  pose:curl([10,12,8],[12,18,12],[15,20,14],[18,22,15],[20,25,16],10)},
 fist:   {label:'Nắm đấm',   thumb:{base:[-1.4,39.5,27.7],flex:58}, pose:curl([35,45,35],[85,95,70],[85,95,70],[85,95,70],[85,95,70],35)},
 sword:  {label:'Cầm kiếm',  thumb:{base:[12.7,52.2,27.7],flex:58}, pose:curl([30,25,20],[60,70,45],[70,80,55],[75,85,60],[80,90,62],30)},
 point:  {label:'Chỉ tay',   thumb:{base:[-5.4,8.9,-10.6],flex:54}, pose:curl([35,45,35],[0,0,0],[85,95,70],[85,95,70],[85,95,70],35)},
};
// Joint-local rotation {joint:{x,y,z}} for a preset, mirrored so both hands curl the same way.
export function presetAngles(name,side){let p=HAND_PRESETS[name];if(!p)return null;let out={};for(let f=0;f<5;f++)for(let b=0;b<3;b++)out[`${side}_finger${f}_${b}`]={x:p.pose[f][b],y:0,z:f===0&&b===0?(side==='L'?-1:1)*p.pose[5]:0};if(p.thumb){let m=side==='L'?-1:1,B=p.thumb.base,set=(b,v)=>{out[`${side}_finger0_${b}`]={x:v[0],y:v[1],z:v[2]}};set(0,[B[0],B[1]*m,B[2]*m]);set(1,thumbFlex(side,p.thumb.flex));set(2,thumbFlex(side,p.thumb.flex*.75))}return out}
// RC21.14 · Dáng đứng mặc định thả lỏng (thay cho đứng thẳng đơ tay): ngực hơi ưỡn, vai hơi mở, khuỷu chùng, lòng bàn tay quay vào đùi (cẳng tay xoay 65°), chân mở nhẹ, ngón tay thả lỏng.
// Độ, theo quy ước rig: vai đưa trước = −X, gập khuỷu = −X, L vai Z+ / R vai Z− = dang ngang.
export const IDLE_STAND={chest:[-2,0,0],head:[2,0,0],L_shoulder:[2,0,5],R_shoulder:[2,0,-5],L_elbow:[-16,0,0],R_elbow:[-16,0,0],L_forearm:[0,65,0],R_forearm:[0,-65,0],L_hip:[0,0,2],R_hip:[0,0,-2],L_ankle:[0,0,-2],R_ankle:[0,0,2]};
export const IDLE_HANDS='relaxed';
export function idleStandRot(){let r={};for(let [j,v] of Object.entries(IDLE_STAND))if(v.some(x=>x))r[j]=v.slice();for(let s of 'LR'){let a=presetAngles(IDLE_HANDS,s);for(let j in a)r[j]=[a[j].x,a[j].y,a[j].z]}return r}
export const isPresetTrack=t=>t.axis==='preset'&&/^[LR]_hand$/.test(t.joint);
export const isContactTrack=t=>t.axis==='contact'&&/^[LR]_foot$/.test(t.joint);

// ---------- Sampling (identical maths to v0.11) ----------
export function easeValue(u,mode){if(isAnimeEase(mode))return animeEase(u,mode);switch(mode){case 'linear':return u;case 'hold':return u>=1?1:0;case 'easeIn':return u*u*u;case 'easeOut':{let v=1-u;return 1-v*v*v}case 'easeInOut':return u<.5?4*u*u*u:1-Math.pow(2-2*u,3)/2;case 'strike':return Math.pow(u,2.5);case 'overshoot':{let c=1.70158,v=u-1;return 1+(c+1)*v*v*v+c*v*v}}if(typeof mode==='string'){let c=mode.charCodeAt(0);if(c===99){let f=bezierEase(mode);if(f)return f(u)}else if(c===116){let f=tempoOf(mode);if(f)return f.at(u)}}return u*u*(3-2*u)}
// RC21.128 · 'flow' (Liền mạch): đường cong đi XUYÊN QUA key, không phanh về 0 ở từng key như 'smooth'.
// Độ dốc tại key = trung bình độ dốc hai đoạn kề, chặn ở 3 lần đoạn thoải hơn nên không bao giờ vọt quá giá trị key
// (chân không lún sàn, khớp không vượt giới hạn). Đổi chiều, đứng yên, key đầu / cuối: dốc = 0, tức vẫn dừng đúng chỗ cần dừng.
// Đoạn kề dùng kiểu khác thì nối theo vận tốc của đoạn đó (vẫn trong mức chặn trên), nên không giật ở chỗ nối.
const EDGE={smooth:[0,0],linear:[1,1],easeIn:[0,3],easeOut:[3,0],easeInOut:[0,0],hold:[0,0],strike:[0,2.5],overshoot:[4.70158,0]},edgeCache=new Map(),KEY_VALUE=k=>k[1];
function edgeSlope(mode='smooth',end){if(Object.hasOwn(EDGE,mode))return EDGE[mode][end];let e=edgeCache.get(mode);if(!e){const h=.01;e=[easeValue(h,mode)/h,(1-easeValue(1-h,mode))/h];edgeCache.set(mode,e)}return e[end]}
// RC21.136 · Vận tốc ghim ở ô thứ 4 của key chuyển động: [t, giá trị, ease, 'n0.8'] = 0,8 × độ dốc đoạn SAU key, 'p0.8' = 0,8 × độ dốc đoạn TRƯỚC key.
// Chỉnh một key thì hai key kề nó ghim vận tốc đang có (independent-keys.js), nên phần ngoài hai key đó không đổi. Tính theo tỷ lệ nên co giãn thời gian vẫn đúng.
const PIN=/^([np])(-?\d+(?:\.\d+)?)$/,pinCache=new Map();
export function keyPin(k){let e=k?.[3];if(typeof e!=='string')return null;let v=pinCache.get(e);if(v===undefined){let m=PIN.exec(e);v=m?[m[1],+m[2]]:null;if(pinCache.size>20000)pinCache.clear();pinCache.set(e,v)}return v}
function flowTangent(keys,i,read,ei){let p=keys[i-1],k=keys[i],n=keys[i+1];if(!p||!n)return 0;let h0=k[0]-p[0],h1=n[0]-k[0];if(!(h0>0&&h1>0))return 0;
 if(ei===2&&k.length>3){let pin=keyPin(k);if(pin)return pin[1]*(pin[0]==='n'?(read(n)-read(k))/h1:(read(k)-read(p))/h0)}
 let v=read(k),d0=(v-read(p))/h0,d1=(read(n)-v)/h1;let soft=flowSoft(k[ei]);if(!(d0*d1>0)&&!soft)return 0;let before=flowBias(k[ei])!==null,after=flowBias(n[ei])!==null;
 let m=before&&after?(h1*d0+h0*d1)/(h0+h1):before?d1*edgeSlope(n[ei],0):d0*edgeSlope(k[ei],1),lim=3*(before&&after?Math.min(Math.abs(d0),Math.abs(d1)):Math.abs(before?d0:d1));
 if(!(d0*d1>0)){if(!before||!after)return 0;lim=0}if(soft&&before&&after)lim=Math.max(lim,soft*.54*Math.max(Math.abs(d0*h0),Math.abs(d1*h1))/Math.max(h0,h1));
 return Math.max(-lim,Math.min(lim,m))}
/** Vận tốc (đơn vị / giây) khi đi qua key thứ i của một track, theo cách nối của kiểu 'flow'. */
export const keySlope=(keys,i)=>flowTangent(keys,i,KEY_VALUE,2);
/** Vận tốc của một kiểu đường cong ở đầu (end=0) / cuối (end=1) đoạn, tính bằng số lần độ dốc trung bình. */
export {edgeSlope};
// Giá trị trong đoạn [i-1, i] kiểu 'flow'. read = cách đọc giá trị của key, ei = vị trí ô ease trong key (track 2, camera 4).
function flowValue(keys,i,u,read,ei){let a=keys[i-1],b=keys[i],h=b[0]-a[0],va=read(a);u=flowTime(u,b[ei]);if(u<0||u>1)return u<0?va+(read(b)-va)*u:read(b)+(read(b)-va)*(u-1);let w=1-u;return va+(read(b)-va)*(u*u*(3-2*u))+h*u*w*(flowTangent(keys,i-1,read,ei)*w-flowTangent(keys,i,read,ei)*u)}
// Đoạn 'flow' viết thành 4 số cubic-bezier (làm tròn 3 số lẻ) để vẽ và kéo tiếp bằng 2 chấm đỏ.
export function flowBezier(keys,i,read=KEY_VALUE,ei=2){let a=keys[i-1],b=keys[i],h=b[0]-a[0],d=read(b)-read(a);if(!d)return [.333,0,.667,1];let r=v=>+v.toFixed(3);return [.333,r(flowTangent(keys,i-1,read,ei)*h/d/3),.667,r(1-flowTangent(keys,i,read,ei)*h/d/3)]}
export function sample(keys,t){let n=keys.length;if(!n)return 0;if(t<=keys[0][0])return keys[0][1];if(t>keys[n-1][0])return keys[n-1][1];
 // first index i with t<=keys[i][0] (same key the v0.11 linear scan picks)
 let lo=1,hi=n-1;while(lo<hi){let m=(lo+hi)>>1;if(t<=keys[m][0])hi=m;else lo=m+1}
 let a=keys[lo-1],b=keys[lo],u=(t-a[0])/(b[0]-a[0]);if(flowBias(b[2])!==null)return flowValue(keys,lo,u,KEY_VALUE,2);u=easeValue(u,b[2]);return a[1]+(b[1]-a[1])*u}
// Preset track -> numeric keys per finger joint/axis (cached per keys content without per-frame JSON.stringify).
const presetCache=new WeakMap(),AX_IDX={x:0,y:1,z:2};
function samePresetSnap(keys,snap){if(!Array.isArray(keys)||keys.length*3!==snap.length)return false;for(let i=0,j=0;i<keys.length;i++,j+=3){let k=keys[i];if(!k||k[0]!==snap[j]||k[1]!==snap[j+1]||k[2]!==snap[j+2])return false}return true}
export function presetChannels(track){let c=presetCache.get(track);if(c&&samePresetSnap(track.keys,c.snap))return c.ch;let side=track.joint[0],ch={},entries=[],snap=new Array(track.keys.length*3);
 for(let i=0;i<track.keys.length;i++){let k=track.keys[i];snap[i*3]=k?.[0];snap[i*3+1]=k?.[1];snap[i*3+2]=k?.[2]}
 for(let j of fingerJoints(side))for(let ax of 'xyz'){let arr=[];ch[j+'.'+ax]=arr;entries.push([j,AX_IDX[ax],arr])}
 for(let k of track.keys){let a=presetAngles(k[1],side)||presetAngles('open',side);for(let j in a)for(let ax of 'xyz'){let key=k.length>2?[k[0],a[j][ax],k[2]]:[k[0],a[j][ax]];ch[j+'.'+ax].push(key)}}
 presetCache.set(track,{snap,ch,entries});return ch}
function presetEntries(track){presetChannels(track);return presetCache.get(track).entries}
// Binary search directly in camera keys, avoiding per-frame allocation of dense channels.
export function sampleCamera(keys,t,i){let fallback=i===8?DEFAULT_LENS:DEFAULT_CAMERA[[1,2,3,5,6,7].indexOf(i)],read=k=>i===8?(Number.isFinite(k[8])?k[8]:fallback):(k[i]??fallback);if(!keys?.length)return fallback;let n=keys.length;if(t<=keys[0][0])return read(keys[0]);if(t>keys[n-1][0])return read(keys[n-1]);let lo=1,hi=n-1;while(lo<hi){let m=(lo+hi)>>1;if(t<=keys[m][0])hi=m;else lo=m+1}let a=keys[lo-1],b=keys[lo];if(flowBias(b[4])!==null)return flowValue(keys,lo,(t-a[0])/(b[0]-a[0]),read,4);let u=easeValue((t-a[0])/(b[0]-a[0]),b[4]);let v=read(a)+(read(b)-read(a))*u;if(isAnimeEase(b[4])){if(i===2)v=Math.max(-89.5,Math.min(89.5,v));if(i===3||i===8)v=Math.max(.01,v)}return v}
// RC21.66 · Nhiều camera: project.cameraRig={cams:[{id,name,keys}],cuts:[[t,camId]],edit}. cameraKeys = key của cam đang sửa (rig.edit);
// bản dựng (program) = cam đang BẬT theo từng đoạn cắt, gộp thành 1 dãy cameraKeys phẳng cho phát / xuất video / GLB / AI.
export function rigCams(p){let r=p?.cameraRig;if(!r||!Array.isArray(r.cams))return null;return r.cams.map(c=>c.id===r.edit?{...c,keys:p.cameraKeys||[]}:c)}
export function rigCuts(p){let r=p?.cameraRig,ids=new Set((r?.cams||[]).map(c=>c.id));return (r?.cuts||[]).filter(c=>Array.isArray(c)&&Number.isFinite(c[0])&&ids.has(c[1])).slice().sort((a,b)=>a[0]-b[0])}
export function liveCamAt(p,t){let cams=rigCams(p);if(!cams?.length)return null;let id=cams[0].id;for(let c of rigCuts(p)){if(c[0]<=t+1e-6)id=c[1];else break}return id}
function camSample(keys,t){return [t,...[1,2,3].map(i=>sampleCamera(keys,t,i)),'linear',...[5,6,7].map(i=>sampleCamera(keys,t,i)),cameraLens(keys,t)]}
export function flatCameraKeys(p,{compact=false}={}){let cams=rigCams(p);if(!cams||cams.length<2)return p.cameraKeys||[];let byId=new Map(cams.map(c=>[c.id,c.keys?.length?c.keys:[[0,...DEFAULT_CAMERA.slice(0,3),'smooth',...DEFAULT_CAMERA.slice(3)]]])),dur=p.duration,segs=[];
 let cur=cams[0].id,start=0;for(let c of rigCuts(p)){if(c[0]<=1e-6){cur=c[1];continue}if(c[0]>=dur)break;if(c[1]===cur)continue;segs.push([start,c[0],cur]);start=c[0];cur=c[1]}segs.push([start,dur,cur]);
 if(segs.length===1)return byId.get(segs[0][2]).map(k=>k.slice());
 // trong mỗi đoạn: mẫu tại đầu đoạn ('hold' = cắt cứng), key riêng của cam, và mẫu từng frame ở phần đoạn bị cắt ngang giữa 2 key của cam
 // (đúng y chuyển động gốc của cam tại mọi frame); phần cam đứng yên thì không thêm mẫu.
 let fps=p.fps||30,out=[],same=(x,y)=>[1,2,3,5,6,7,8].every(j=>Math.abs((x[j]??0)-(y[j]??0))<1e-9);
 const push=k=>{let l=out.at(-1);if(l&&k[0]<=l[0]+1e-6)return;out.push(k)};
 const fill=(k,from,to)=>{if(compact)return;let f0=Math.floor(from*fps+1e-6)+1;for(let f=f0;f/fps<to-1e-6;f++){let s=camSample(k,f/fps);if(!same(s,out.at(-1)))push(s)}};
 for(let [a,b,id] of segs){let k=byId.get(id),isKey=t=>k.some(x=>Math.abs(x[0]-t)<1e-6),first=camSample(k,a);first[4]=a>0?'hold':'smooth';push(first);
  let endT=b<dur?b-1e-4:b,pts=[a,...k.filter(x=>x[0]>a+1e-6&&x[0]<endT-1e-6).map(x=>x[0]),endT];
  for(let n=1;n<pts.length;n++){let u=pts[n-1],v=pts[n],kv=k.find(x=>Math.abs(x[0]-v)<1e-6),flow=!compact&&flowBias(kv?.[4])!==null/* RC21.128 · dốc của 'flow' phụ thuộc key kề, mà key kề có thể nằm ngoài đoạn cắt: lấy mẫu từng frame */;if(flow||!(isKey(u)&&isKey(v)))fill(k,u,v);let kk=kv?kv.slice():camSample(k,v);if(flow)kk[4]='linear';push(kk)}}
 return out}
export function flattenCameraRig(p,o){if(!p?.cameraRig)return p;let q={...p,cameraKeys:flatCameraKeys(p,o)};delete q.cameraRig;return q}
export function cameraChannel(cameraKeys,i){let j=[1,2,3,5,6,7].indexOf(i);return cameraKeys.map(v=>[v[0],v[i]??DEFAULT_CAMERA[j],v[4]])}

// ---------- Migration / backward compatibility ----------
// schemaVersion 1 = every file before v0.12 (field "version" was an unrelated label, e.g. "0.3").
export const characterName=c=>(typeof c?.name==='string'&&c.name.trim())||c?.id||'';
export const objectName=(o,i)=>(typeof o?.name==='string'&&o.name.trim())||(o?.id!=null&&String(o.id).trim())||`Vật thể ${i+1}`;
export function migrate(input){let p=JSON.parse(JSON.stringify(input));if(!p||typeof p!=='object')return p;let from=Number.isInteger(p.schemaVersion)?p.schemaVersion:1;
 if(from<2){if(p.version!==undefined&&p.legacyVersion===undefined)p.legacyVersion=String(p.version);delete p.version}
 p.schemaVersion=Math.max(from,SCHEMA_VERSION);
 if(Array.isArray(p.tracks))for(let t of p.tracks)if(Array.isArray(t.keys))t.keys.sort((a,b)=>a[0]-b[0]);
 if(Array.isArray(p.cameraKeys))p.cameraKeys.sort((a,b)=>a[0]-b[0]);
 // every prop carries a human/AI-readable name (older files: from id, else "Vật thể N")
 if(Array.isArray(p.objects))p.objects.forEach((o,i)=>{if(o&&typeof o==='object'&&!(typeof o.name==='string'&&o.name.trim()))o.name=objectName(o,i)});
 return p}

// ---------- Validator ----------
const fin=Number.isFinite, vec3=v=>Array.isArray(v)&&v.length===3&&v.every(fin);
const BONE_ID_RE=/^[A-Za-z0-9_.-]{1,32}$/;
export function parseAccJoint(j){if(typeof j!=='string'||!j.startsWith('acc:'))return null;let m=/^acc:([A-Za-z0-9_.-]{1,64})(?::([A-Za-z0-9_.-]{1,32}))?$/.exec(j);return m?{uid:m[1],bone:m[2]||null}:null}
export function charHasAccJoint(c,j){let a=parseAccJoint(j);if(!a||!Array.isArray(c?.accessories))return false;let acc=c.accessories.find(x=>x?.uid===a.uid);if(!acc)return false;return !a.bone||(Array.isArray(acc.bones)&&acc.bones.some(b=>b?.id===a.bone))}
export function objHasBone(o,j){return typeof j==='string'&&j!=='$root'&&Array.isArray(o?.bones)&&o.bones.some(b=>b?.id===j)}
function checkBoneDefs(bones,prefix,E){if(!Array.isArray(bones)){E(prefix+': phải là mảng xương');return}if(bones.length>24){E(prefix+': tối đa 24 đốt xương');return}let ids=new Set(),parMap=new Map();bones.forEach((b,i)=>{let m=`${prefix}[${i}]`;if(!b||typeof b!=='object'){E(m+': không phải object');return}if(typeof b.id!=='string'||!BONE_ID_RE.test(b.id)||b.id==='$root')E(m+': id xương không hợp lệ');else if(ids.has(b.id))E(m+`: trùng id xương "${b.id}"`);else{ids.add(b.id);parMap.set(b.id,b.parent??null)}if(!vec3(b.pos)||b.pos.some(v=>Math.abs(v)>5))E(m+': pos phải là [x,y,z] trong [-5, 5]');if(b.parent!=null&&(typeof b.parent!=='string'||!BONE_ID_RE.test(b.parent)))E(m+': parent không hợp lệ')});for(let [id,par] of parMap){if(par==null)continue;if(!ids.has(par)){E(`${prefix}: xương "${id}" trỏ tới parent "${par}" không tồn tại`);continue}let seen=new Set([id]),cur=par;while(cur!=null){if(seen.has(cur)){E(`${prefix}: xương "${id}" có vòng phụ thuộc cha-con`);break}seen.add(cur);cur=parMap.get(cur)??null}}}
export function validate(p){let errors=[],warnings=[],E=(m)=>errors.push(m),W=(m)=>warnings.push(m);
 if(!p||typeof p!=='object')return {errors:['JSON không phải object'],warnings};
 if(p.environment!==undefined&&!validEnvironment(p.environment))E('environment không hợp lệ');
 if(!fin(p.fps)||p.fps<=0)E('fps phải là số > 0');else if(p.fps>120)W(`fps=${p.fps} quá cao (khuyên ≤ 60)`);
 if(!fin(p.duration)||p.duration<=0)E('duration phải là số giây > 0');else if(!Number.isSafeInteger(Math.round(p.duration*p.fps)))E('Thời lượng vượt độ chính xác frame');
 if(p.floorSizeCm!==undefined&&(!vec3(p.floorSizeCm)||p.floorSizeCm.some(x=>x<=0)))E('floorSizeCm must contain three positive dimensions');
 if(!Array.isArray(p.characters))E('characters phải là mảng');
 if(!Array.isArray(p.tracks))E('tracks phải là mảng');
 if(p.objects!==undefined&&!Array.isArray(p.objects))E('objects phải là mảng');
 if(errors.length)return {errors,warnings};
 let ids=new Set(),dur=p.duration,frame=t=>Math.round(t*p.fps);
 p.characters.forEach((c,i)=>{let n=`characters[${i}]`;if(typeof c?.id!=='string'||!c.id)E(n+': thiếu id');else if(ids.has(c.id))E(n+`: trùng id "${c.id}"`);else ids.add(c.id);
  if(!vec3(c?.position))E(n+': position phải là [x,y,z]');else{if(Math.abs(c.position[0])>20||Math.abs(c.position[2])>20)W(n+': đứng quá xa tâm (>20m)');if(c.position[1]<-0.5||c.position[1]>10)W(n+': độ cao bất thường')}
  if(c?.modelId!==undefined&&(typeof c.modelId!=='string'||!c.modelId.trim()))E(n+': modelId không hợp lệ');if(c?.modelName!==undefined&&typeof c.modelName!=='string')E(n+': modelName không hợp lệ');if(c?.accessories!==undefined){if(!Array.isArray(c.accessories))E(n+': accessories phải là mảng');else c.accessories.forEach((x,k)=>{let m=n+`.accessories[${k}]`;if(typeof x?.assetId!=='string'||!x.assetId)E(m+': thiếu assetId');if(x?.mode!==undefined&&x.mode!=='skin'&&x.mode!=='bone')E(m+': mode phải là skin hoặc bone');for(let f of ['pos','rot','pivot'])if(x?.[f]!==undefined&&!vec3(x[f]))E(m+`: ${f} phải là [x,y,z]`);if(x?.scale!==undefined&&(!fin(x.scale)||x.scale<=0||x.scale>100))E(m+': scale phải từ 0 đến 100');if(x?.bones!==undefined)checkBoneDefs(x.bones,m+'.bones',E)})}if(!validBody(c?.bodyProportions))E(n+': bodyProportions phải từ 0.5 đến 1.5');if(c?.bodyScale!==undefined&&(!fin(c.bodyScale)||c.bodyScale<.05||c.bodyScale>20))E(n+': bodyScale phải từ 0.05 đến 20');if(c?.yaw!==undefined&&!fin(c.yaw))E(n+': yaw phải là số');if(c?.color!==undefined&&typeof c.color!=='string')W(n+': color nên là chuỗi #rrggbb');if(c?.name!==undefined&&typeof c.name!=='string')W(n+': name nên là chuỗi');if(c?.desc!==undefined&&typeof c.desc!=='string')W(n+': desc nên là chuỗi')});
 {let seen=new Map();p.characters.forEach((c,i)=>{let k=typeof c?.name==='string'?c.name.trim().toLowerCase():'';if(!k)return;if(seen.has(k))W(`characters[${i}]: trùng tên "${c.name}" với characters[${seen.get(k)}]`);else seen.set(k,i)})}
 (p.objects||[]).forEach((o,i)=>{let n=`objects[${i}]`;if(o?.visual!==undefined&&!validVisual(o.visual))E(n+': visual không hợp lệ');if(!vec3(o?.position))E(n+': position phải là [x,y,z]');if(!vec3(o?.size))E(n+': size phải là [x,y,z]');else if(o.size.some(s=>s<=0))W(n+': size có cạnh ≤ 0');else if(o.size.some(s=>s>50))W(n+': kích thước > 50m');if(o?.unit!==undefined&&!['mm','cm','m'].includes(o.unit))E(n+': unit phải là mm, cm hoặc m (đơn vị hiển thị; số trong JSON luôn là mét)');if(o?.bones!==undefined)checkBoneDefs(o.bones,n+'.bones',E);if(o?.name!==undefined&&(typeof o.name!=='string'||!o.name.trim()))W(n+': name nên là chuỗi khác rỗng');if(o?.desc!==undefined&&typeof o.desc!=='string')W(n+': desc nên là chuỗi')});
 {let seen=new Map();(p.objects||[]).forEach((o,i)=>{let k=typeof o?.name==='string'?o.name.trim().toLowerCase():'';if(!k)return;if(seen.has(k))W(`objects[${i}]: trùng tên "${o.name}" với objects[${seen.get(k)}] — AI sẽ khó phân biệt`);else seen.set(k,i)})}
 let checkKeys=(keys,n,valueCheck)=>{if(!Array.isArray(keys)||!keys.length){E(n+': keys rỗng');return}let prev=-Infinity,frames=new Set();keys.forEach((k,j)=>{let kn=`${n}.keys[${j}]`;if(!Array.isArray(k)||k.length<2){E(kn+': phải là [t, value, ease?]');return}if(!fin(k[0])){E(kn+': thời gian không hợp lệ');return}if(k[0]<0)E(kn+': thời gian âm');if(k[0]>dur+1e-9)W(kn+`: t=${k[0]}s vượt duration ${dur}s`);if(k[0]<prev)E(kn+': keys chưa sắp xếp theo thời gian');if(k[0]===prev)E(kn+': trùng thời gian (gây NaN khi nội suy)');else if(frames.has(frame(k[0])))W(kn+': hai key cùng một frame');prev=k[0];frames.add(frame(k[0]));if(k.length>2&&!isEase(k[2]))W(kn+`: ease "${k[2]}" không hợp lệ (dùng ${EASES.join('/')} hoặc cubic-bezier(x1,y1,x2,y2))`);valueCheck(k[1],kn)})};
 let seen=new Set();
 p.tracks.forEach((t,i)=>{let n=`tracks[${i}]`;if(!t||typeof t!=='object'){E(n+': không phải object');return}let label=`${n} ${t.actor}/${t.joint}/${t.axis}`,sig=t.actor+'|'+t.joint+'|'+t.axis;if(seen.has(sig))W(label+': track trùng lặp, track sau sẽ ghi đè');seen.add(sig);
  let obj=/^@object:(\d+)$/.exec(t.actor||'');
  if(obj){let oi=+obj[1],ob=p.objects?.[oi];if(!ob){E(label+': vật thể không tồn tại');return}if(t.joint!=='$root'){if(!objHasBone(ob,t.joint)){E(label+': vật thể chỉ có joint "$root" hoặc xương đã khai báo');return}if(!['x','y','z'].includes(t.axis)){E(label+': axis xương vật thể phải là x/y/z');return}checkKeys(t.keys,label,(v,kn)=>{if(!fin(v))E(kn+': giá trị không phải số')});return}if(t.axis==='attach'){checkKeys(t.keys,label,(v,kn)=>{if(v===null)return;if(typeof v!=='object'||!ids.has(v.to))E(kn+': attach phải là null hoặc {to, joint, offset, rot} với nhân vật có thật');else{if(!JOINT_SET.has(v.joint))E(kn+`: khớp cầm "${v.joint}" không có`);if(!vec3(v.offset)||!vec3(v.rot))E(kn+': offset / rot phải là [x,y,z]')}});return}
   if(!/^[prs][xyz]$/.test(t.axis))E(label+': axis vật thể phải là px..sz hoặc attach');
   checkKeys(t.keys,label,(v,kn)=>{if(!fin(v)){E(kn+': giá trị không phải số');return}if(t.axis[0]==='s'&&v<=0)W(kn+': scale ≤ 0');if(t.axis[0]==='p'&&Math.abs(v)>50)W(kn+': vị trí > 50m')});return}
  if(!ids.has(t.actor)){E(label+': nhân vật không tồn tại');return}
  if(isContactTrack(t)){checkKeys(t.keys,label,(v,kn)=>{if(v!==0&&v!==1&&v!==2)E(kn+': contact chỉ nhận 0 (nhấc), 1 (chạm đất), 2 (xoay trên mũi chân)')});return}
  if(isPresetTrack(t)){checkKeys(t.keys,label,(v,kn)=>{if(!HAND_PRESETS[v])E(kn+`: preset "${v}" không có (${Object.keys(HAND_PRESETS).join('/')})`)});return}
  if(t.joint==='$root'){if(!['x','y','z','yaw'].includes(t.axis))E(label+': axis $root phải là x/y/z/yaw');checkKeys(t.keys,label,(v,kn)=>{if(!fin(v)){E(kn+': giá trị không phải số');return}if(t.axis==='y'&&(v<-1||v>10))W(kn+`: độ cao ${v}m bất thường`);if((t.axis==='x'||t.axis==='z')&&Math.abs(v)>20)W(kn+`: vị trí ${v}m quá xa`);if(t.axis==='yaw'&&Math.abs(v)>1080)W(kn+': yaw vượt ±1080°')});return}
  if(typeof t.joint==='string'&&t.joint.startsWith('acc:')){let ch=p.characters.find(x=>x.id===t.actor),aj=parseAccJoint(t.joint);if(!aj||!charHasAccJoint(ch,t.joint)){E(label+': khớp phụ kiện không tồn tại');return}let okAx=aj.bone?['x','y','z'].includes(t.axis):(['x','y','z'].includes(t.axis)||/^[ps][xyz]$/.test(t.axis));if(!okAx){E(label+': axis phụ kiện không hợp lệ');return}checkKeys(t.keys,label,(v,kn)=>{if(!fin(v))E(kn+': giá trị không phải số');else if(t.axis[0]==='s'&&v<=0)W(kn+': scale ≤ 0')});return}
  if(!JOINT_SET.has(t.joint)){E(label+': khớp không tồn tại');return}
  if(!['x','y','z'].includes(t.axis)){E(label+': axis khớp phải là x/y/z');return}
  let lim=jointLimit(t.joint,t.axis),worst=null;
  checkKeys(t.keys,label,(v,kn)=>{if(!fin(v)){E(kn+': giá trị không phải số');return}if(lim&&(v<lim[0]||v>lim[1])&&(!worst||Math.abs(v)>Math.abs(worst[0])))worst=[v,kn]});
  if(worst)W(`${worst[1]}: ${worst[0]}° ngoài giới hạn khớp [${lim[0]}, ${lim[1]}]`)});
 const checkCamKeys=(keys,prefix)=>{let prev=-Infinity;keys.forEach((k,j)=>{let n=`${prefix}[${j}]`;if(!Array.isArray(k)||k.length<4||![0,1,2,3].every(i=>fin(k[i]))){E(n+': phải là [t, azimuth, elevation, distance, ease?, tx, ty, tz]');return}if(k[0]<0)E(n+': thời gian âm');if(k[0]>dur+1e-9)W(n+`: t=${k[0]}s vượt duration`);if(k[0]<prev)E(n+': keys chưa sắp xếp theo thời gian');else if(k[0]===prev)E(n+': trùng thời gian');prev=k[0];if(!isEase(k[4]))W(n+`: ease "${k[4]}" không hợp lệ`);if(Math.abs(k[2])>=90)W(n+': elevation phải trong (-90, 90)');if(k[3]<=0||k[3]>80)W(n+': distance nên trong (0, 80]');for(let i=5;i<8;i++)if(k[i]!==undefined&&(!fin(k[i])||Math.abs(k[i])>50))W(n+': target bất thường');if(k[8]!==undefined&&(!fin(k[8])||k[8]<=0))E(n+': tiêu cự lens phải > 0')})};
 if(p.cameraKeys!==undefined){if(!Array.isArray(p.cameraKeys))E('cameraKeys phải là mảng');else checkCamKeys(p.cameraKeys,'cameraKeys')}
 if(p.cameraRig!==undefined){let r=p.cameraRig;if(!r||typeof r!=='object'||!Array.isArray(r.cams)||!r.cams.length)E('cameraRig.cams phải là mảng có ít nhất 1 camera');else{let cids=new Set();r.cams.forEach((c,j)=>{let n=`cameraRig.cams[${j}]`;if(typeof c?.id!=='string'||!c.id)E(n+': thiếu id');else if(cids.has(c.id))E(n+`: trùng id "${c.id}"`);else cids.add(c.id);if(c?.keys!==undefined){if(!Array.isArray(c.keys))E(n+'.keys phải là mảng');else checkCamKeys(c.keys,n+'.keys')}});if(typeof r.edit!=='string'||!cids.has(r.edit))E('cameraRig.edit phải trỏ tới camera có thật');if(r.cuts!==undefined){if(!Array.isArray(r.cuts))E('cameraRig.cuts phải là mảng');else r.cuts.forEach((c,j)=>{let n=`cameraRig.cuts[${j}]`;if(!Array.isArray(c)||c.length<2||!fin(c[0])||c[0]<0||!cids.has(c[1]))E(n+': phải là [t ≥ 0, camId có thật]');else if(c[0]>dur+1e-9)W(n+`: t=${c[0]}s vượt duration`)})}}}
 if(p.notes!==undefined){if(!Array.isArray(p.notes))E('notes phải là mảng');else p.notes.forEach((n,i)=>{if(!fin(n?.t)||typeof n?.text!=='string')E(`notes[${i}]: cần {t, text}`);else if(n.until!==undefined&&(!fin(n.until)||n.until<n.t))W(`notes[${i}]: until phải ≥ t`)})}
 if(p.intendedContacts!==undefined&&(!Array.isArray(p.intendedContacts)||p.intendedContacts.some(c=>!fin(c?.from)||!fin(c?.to))))E('intendedContacts phải là [{from,to,actors?}]');
 if(p.livePins!==undefined){if(!Array.isArray(p.livePins)||p.livePins.length>100)E('livePins phải là mảng tối đa 100 khoá');else p.livePins.forEach((c,i)=>{if(!c||!ids.has(c.actor)||!['L_wrist','R_wrist','L_ankle','R_ankle'].includes(c.joint)||!fin(c.from)||!fin(c.to)||c.from<0||c.to<=c.from||c.to>dur+1e-8||!vec3(c.target)||!fin(c.fade)||c.fade<0||c.fade>600||(c.rotation!=null&&(!Array.isArray(c.rotation)||c.rotation.length!==4||!c.rotation.every(fin)||Math.abs(Math.hypot(...c.rotation)-1)>.001)))E('livePins['+i+']: dữ liệu khoá không hợp lệ')})}
 if(Array.isArray(p.livePins))for(let [i,c] of p.livePins.entries()){let r=c?.reference;if(r!=null&&(!vec3(r.offset)||!(r.rotation==null||(Array.isArray(r.rotation)&&r.rotation.length===4&&r.rotation.every(fin)&&Math.abs(Math.hypot(...r.rotation)-1)<.001))||!(r.kind==='actor'&&ids.has(r.actor)&&r.actor!==c.actor&&(r.joint==='$root'||JOINT_SET.has(r.joint))||r.kind==='object'&&Number.isInteger(r.index)&&!!p.objects?.[r.index])))E('livePins['+i+']: reference không hợp lệ');if(c?.assist!==undefined&&typeof c.assist!=='boolean')E('livePins['+i+']: assist không hợp lệ');if(c?.fullBody!==undefined&&typeof c.fullBody!=='boolean')E('livePins['+i+']: fullBody không hợp lệ')}
 if(p.studio?.ikKeys!==undefined&&(!Array.isArray(p.studio.ikKeys)||p.studio.ikKeys.some(k=>!k||typeof k.actor!=='string'||!['L_wrist','R_wrist','L_ankle','R_ankle','hips','spine','L_shoulder','R_shoulder','L_toe','R_toe'].includes(k.joint)||!fin(k.t)||k.t<0||!vec3(k.target)||!vec3(k.pole)||Math.hypot(...k.pole)<1e-8||!Array.isArray(k.rotation)||k.rotation.length!==4||!k.rotation.every(fin)||Math.abs(Math.hypot(...k.rotation)-1)>1e-4||typeof k.pose!=='string')))E('studio.ikKeys không hợp lệ');
 if(p.studio?.manualLocks!==undefined&&(!Array.isArray(p.studio.manualLocks)||p.studio.manualLocks.some(k=>!k||typeof k.actor!=='string'||!Number.isSafeInteger(k.frame)||k.frame<0)))E('studio.manualLocks không hợp lệ');
 if(p.library?.motions)for(let [k,m] of Object.entries(p.library.motions))if(!fin(m?.duration)||typeof m?.channels!=='object')E(`library.motions.${k}: cần {duration, channels}`);
 return {errors,warnings}}

// ---------- Lossless optimizer ----------
function restValue(p,t){let obj=/^@object:(\d+)$/.exec(t.actor);if(obj){let o=p.objects?.[+obj[1]];if(!o)return null;if(t.joint!=='$root')return 0;let i='xyz'.indexOf(t.axis[1]);return t.axis[0]==='p'?o.position[i]:t.axis[0]==='s'?o.size[i]:0}let c=p.characters.find(c=>c.id===t.actor);if(!c)return null;if(t.joint==='$root')return t.axis==='yaw'?(c.yaw||0):c.position['xyz'.indexOf(t.axis)];if(typeof t.joint==='string'&&t.joint.startsWith('acc:'))return t.axis[0]==='s'?1:0;return 0}
// Removable middle key: merged segment must equal both originals exactly.
// Only bit-exact removals: a key inside a run of equal values (any ease) is invisible.
// Collinear linear keys are deliberately kept: merging them can differ by 1 ulp.
function redundant(a,b,c){return a[1]===b[1]&&b[1]===c[1]}
function simplify(keys){if(keys.length<2)return keys.slice();let k=keys.slice(),changed=true;
 while(changed){changed=false;
  // leading/trailing duplicates are invisible (sample clamps outside the key range)
  while(k.length>1&&k[0][1]===k[1][1]){k.shift();changed=true}
  while(k.length>1&&k.at(-1)[1]===k.at(-2)[1]){k.pop();changed=true}
  for(let i=1;i<k.length-1;i++)if(redundant(k[i-1],k[i],k[i+1])){k.splice(i,1);i--;changed=true}}
 return k}
function probeTimes(keys,extra,dur,fps){let ts=new Set(extra);for(let i=0;i<=Math.ceil(dur*fps);i++)ts.add(i/fps);for(let i=0;i<keys.length;i++){ts.add(keys[i][0]);if(i)for(let s of [.13,.25,.5,.75,.91])ts.add(keys[i-1][0]+(keys[i][0]-keys[i-1][0])*s)}return [...ts]}
const same=(a,b)=>Object.is(a,b)||a===b;
function sameCurve(A,B,times){for(let t of times)if(!same(sample(A,t),sample(B,t)))return false;return true}
// Returns {project, report}. Never changes the evaluated animation; verified by dense sampling.
export function optimize(input,{preserveKeyTimes=true}={}){let p=migrate(input),dur=Math.max(p.duration,0),fps=p.fps||30;for(let tr of p.tracks||[])for(let k of tr.keys)dur=Math.max(dur,k[0]);
 let before=p.tracks.reduce((n,t)=>n+t.keys.length,0),tracksBefore=p.tracks.length,origTimes=new Set([...p.tracks.flatMap(t=>t.keys.map(k=>k[0])),...(p.cameraKeys||[]).map(k=>k[0])]);
 let presetHands=new Set(p.tracks.filter(isPresetTrack).map(t=>t.actor+'|'+t.joint[0]));
 let out=[],removed=[];
 for(let t of p.tracks){if(isPresetTrack(t)||isContactTrack(t)){let ks=t.keys.slice(),changed=true;while(changed){changed=false;while(ks.length>1&&ks[0][1]===ks[1][1]){ks.shift();changed=true}while(ks.length>1&&ks.at(-1)[1]===ks.at(-2)[1]){ks.pop();changed=true}for(let i=1;i<ks.length-1;i++)if(ks[i-1][1]===ks[i][1]&&ks[i][1]===ks[i+1][1]){ks.splice(i,1);i--;changed=true}}out.push({...t,keys:ks});continue}
  if(!t.keys.length||!t.keys.every(k=>Number.isFinite(k[0])&&Number.isFinite(k[1]))){out.push(t);continue}
  let ks=simplify(t.keys),times=probeTimes(t.keys,[],dur,fps);if(!sameCurve(t.keys,ks,times))ks=t.keys.slice();
  let rest=restValue(p,t),finger=/^([LR])_finger/.exec(t.joint);
  let overridesPreset=finger&&presetHands.has(t.actor+'|'+finger[1]);
  if(rest!==null&&!overridesPreset&&ks.every(k=>k[1]===rest)){removed.push({...t,keys:ks});continue}
  out.push({...t,keys:ks})}
 // Keep every timeline marker the user saw (one key per original time is enough).
 if(preserveKeyTimes){let have=()=>new Set([...out.flatMap(t=>t.keys.map(k=>k[0])),...(p.cameraKeys||[]).map(k=>k[0])]),now=have();
  for(let time of origTimes){if(now.has(time))continue;let done=false;
   for(let t of [...out,...removed]){if(isPresetTrack(t)||isContactTrack(t))continue;let orig=p.tracks.find(o=>o.actor===t.actor&&o.joint===t.joint&&o.axis===t.axis),k=orig?.keys.find(k=>k[0]===time);if(!k)continue;let ks=[...t.keys,k].sort((a,b)=>a[0]-b[0]);if(sameCurve(orig.keys,ks,probeTimes(orig.keys,[time],dur,fps))){t.keys=ks;if(removed.includes(t)){removed.splice(removed.indexOf(t),1);out.push(t)}done=true;break}}
   if(done)now.add(time)}}
 let order=new Map(p.tracks.map((t,i)=>[t.actor+'|'+t.joint+'|'+t.axis,i]));out.sort((a,b)=>order.get(a.actor+'|'+a.joint+'|'+a.axis)-order.get(b.actor+'|'+b.joint+'|'+b.axis));
 p.tracks=out;let after=out.reduce((n,t)=>n+t.keys.length,0);
 return {project:p,report:{keysBefore:before,keysAfter:after,tracksBefore,tracksAfter:out.length}}}

// ---------- Export formatting: one track per line, easy for agents to diff/patch ----------
export function stringifyProject(p){let q={$schema:'./motion-schema.json',schemaVersion:SCHEMA_VERSION,app:APP_VERSION,...p};q.$schema='./motion-schema.json';q.schemaVersion=SCHEMA_VERSION;q.app=APP_VERSION;
 let lines=['{'],entries=Object.entries(q);entries.forEach(([k,v],i)=>{let end=i<entries.length-1?',':'';if(Array.isArray(v)&&v.length&&typeof v[0]==='object')lines.push(`  ${JSON.stringify(k)}: [\n${v.map(x=>'    '+JSON.stringify(x)).join(',\n')}\n  ]${end}`);else lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)}${end}`)});lines.push('}');return lines.join('\n')+'\n'}

// ======================= v0.13: pure FK / IK / foot lock (mirrors engine.js rig) =======================
const R=Math.PI/180;
// Rig definition: identical to actor() in engine.js. [name, parent, offset]
export const RIG=XBOT_RIG;
export const BODY_JOINTS=JOINTS.filter(j=>!/_(finger|toe)\d/.test(j));
export const ANKLE_HEIGHT=XBOT_ANKLE;
export const ankleHeight=spec=>ANKLE_HEIGHT*(spec?.bodyScale||1)*(spec?.bodyProportions?.foot??1); // ankle above floor when standing; sole ≈ ankle-0.055
// quaternion [x,y,z,w]
export const Q={
 mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 inv:q=>[-q[0],-q[1],-q[2],q[3]],
 rot:(q,v)=>{let [x,y,z,w]=q,ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];return [ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x]},
 euler:(x,y,z)=>{let c1=Math.cos(x/2),c2=Math.cos(y/2),c3=Math.cos(z/2),s1=Math.sin(x/2),s2=Math.sin(y/2),s3=Math.sin(z/2);return [s1*c2*c3+c1*s2*s3,c1*s2*c3-s1*c2*s3,c1*c2*s3+s1*s2*c3,c1*c2*c3-s1*s2*s3]},
 toEuler:q=>{let [x,y,z,w]=q,m11=1-2*(y*y+z*z),m12=2*(x*y-w*z),m13=2*(x*z+w*y),m22=1-2*(x*x+z*z),m23=2*(y*z-w*x),m32=2*(y*z+w*x),m33=1-2*(x*x+y*y),ey=Math.asin(Math.max(-1,Math.min(1,m13)));return Math.abs(m13)<.9999999?[Math.atan2(-m23,m33),ey,Math.atan2(-m12,m11)]:[Math.atan2(m32,m22),ey,0]},
 fromUnit:(a,b)=>{let r=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+1,qx,qy,qz,qw;if(r<1e-8){if(Math.abs(a[0])>Math.abs(a[2])){qx=-a[1];qy=a[0];qz=0;qw=0}else{qx=0;qy=-a[2];qz=a[1];qw=0}}else{qx=a[1]*b[2]-a[2]*b[1];qy=a[2]*b[0]-a[0]*b[2];qz=a[0]*b[1]-a[1]*b[0];qw=r}let l=Math.hypot(qx,qy,qz,qw)||1;return [qx/l,qy/l,qz/l,qw/l]},
 slerp:(a,b,t)=>{let bx=b[0],by=b[1],bz=b[2],bw=b[3],d=a[0]*bx+a[1]*by+a[2]*bz+a[3]*bw;if(d<0){bx=-bx;by=-by;bz=-bz;bw=-bw;d=-d}if(d>.9995){let qx=a[0]+(bx-a[0])*t,qy=a[1]+(by-a[1])*t,qz=a[2]+(bz-a[2])*t,qw=a[3]+(bw-a[3])*t,l=Math.hypot(qx,qy,qz,qw)||1;return [qx/l,qy/l,qz/l,qw/l]}let th=Math.acos(d),s=Math.sin(th),w0=Math.sin((1-t)*th)/s,w1=Math.sin(t*th)/s;return [a[0]*w0+bx*w1,a[1]*w0+by*w1,a[2]*w0+bz*w1,a[3]*w0+bw*w1]}};
const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{let l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
export {V};
const PARENT_OF=Object.fromEntries(RIG.map(([n,p])=>[n,p]));
// Track index per actor (cached on the tracks array; key arrays are read live).
const idxCache=new WeakMap();
export function actorTracks(p,id){let c=idxCache.get(p.tracks);if(!c||c.len!==p.tracks.length){c={len:p.tracks.length,m:new Map()};for(let t of p.tracks){if(!c.m.has(t.actor))c.m.set(t.actor,{presets:[],tracks:[],contacts:{}});let e=c.m.get(t.actor);if(isPresetTrack(t))e.presets.push(t);else if(isContactTrack(t))e.contacts[t.joint[0]]=t;else e.tracks.push(t)}idxCache.set(p.tracks,c)}return c.m.get(id)||{presets:[],tracks:[],contacts:{}}}
// Local pose of one character from tracks only (same order/maths as engine pose()). Degrees.
export function evalLocal(p,id,t){let c=null,chars=p.characters;for(let i=0;i<chars.length;i++)if(chars[i].id===id){c=chars[i];break}if(!c)return null;
 let out={pos:[c.position[0],c.position[1],c.position[2]],yaw:c.yaw||0,bodyScale:c.bodyScale||1,bodyProportions:c.bodyProportions,rot:{}},e=actorTracks(p,id);
 for(let i=0;i<e.presets.length;i++){let entries=presetEntries(e.presets[i]);for(let k=0;k<entries.length;k++){let [j,ai,arr]=entries[k];if(arr.length)(out.rot[j]||(out.rot[j]=[0,0,0]))[ai]=sample(arr,t)}}
 for(let i=0;i<e.tracks.length;i++){let tr=e.tracks[i];if(tr.joint==='$root'){if(tr.axis==='yaw')out.yaw=sample(tr.keys,t);else{let ai=AX_IDX[tr.axis];if(ai!==undefined)out.pos[ai]=sample(tr.keys,t)}}else if(JOINT_SET.has(tr.joint)){let ai=AX_IDX[tr.axis];if(ai!==undefined)(out.rot[tr.joint]||(out.rot[tr.joint]=[0,0,0]))[ai]=sample(tr.keys,t)}}
 return out}
// World positions/orientations of every joint.
export function fk(local){let pos={},q={},scale=local.bodyScale||1,offs=rigBodyOffsets(local.bodyProportions),rot=local.rot,hy=local.yaw*R*.5,rq=[0,Math.sin(hy),0,Math.cos(hy)];
 pos.$root=[local.pos[0],local.pos[1],local.pos[2]];q.$root=rq;
 for(let i=0;i<RIG.length;i++){let n=RIG[i][0],par=RIG[i][1],off=offs[i],pp=par?pos[par]:local.pos,pq=par?q[par]:rq;
  let ox=off[0]*scale,oy=off[1]*scale,oz=off[2]*scale,qx=pq[0],qy=pq[1],qz=pq[2],qw=pq[3];
  let ix=qw*ox+qy*oz-qz*oy,iy=qw*oy+qz*ox-qx*oz,iz=qw*oz+qx*oy-qy*ox,iw=-qx*ox-qy*oy-qz*oz;
  pos[n]=[pp[0]+ix*qw+iw*-qx+iy*-qz-iz*-qy,pp[1]+iy*qw+iw*-qy+iz*-qx-ix*-qz,pp[2]+iz*qw+iw*-qz+ix*-qy-iy*-qx];
  let r=rot[n];if(!r||(r[0]===0&&r[1]===0&&r[2]===0)){q[n]=[qx,qy,qz,qw]}else{
   let rx=r[0]*R*.5,ry=r[1]*R*.5,rz=r[2]*R*.5,c1=Math.cos(rx),c2=Math.cos(ry),c3=Math.cos(rz),s1=Math.sin(rx),s2=Math.sin(ry),s3=Math.sin(rz);
   let bx=s1*c2*c3+c1*s2*s3,by=c1*s2*c3-s1*c2*s3,bz=c1*c2*s3+s1*s2*c3,bw=c1*c2*c3-s1*s2*s3;
   q[n]=[qw*bx+qx*bw+qy*bz-qz*by,qw*by-qx*bz+qy*bw+qz*bx,qw*bz+qx*by-qy*bx+qz*bw,qw*bw-qx*bx-qy*by-qz*bz]}}
 return {pos,q,bodyScale:scale,bodyProportions:local.bodyProportions}}
export const OFFSET=Object.fromEntries(RIG.map(([n,,o])=>[n,o]));
// Analytic 2-bone IK on (upper, mid, end). Returns new local rotations (deg) for upper, mid and optionally end orientation.
export function solveTwoBone(w,local,upper,mid,end,target,endQ,poleHint){let A=w.pos[upper],B=w.pos[mid],C=w.pos[end],l1=V.len(V.sub(B,A)),l2=V.len(V.sub(C,B)),ta=V.sub(target,A),dist=V.len(ta);if(dist<1e-6)return null;let u=V.mul(ta,1/dist),d=Math.min(Math.max(dist,Math.abs(l1-l2)+1e-5),l1+l2-1e-5),along=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-along*along));
 let pole;if(poleHint){pole=V.sub(poleHint,V.mul(u,V.dot(poleHint,u)))}else{let ac=V.norm(V.sub(C,A));pole=V.sub(B,A);pole=V.sub(pole,V.mul(ac,V.dot(pole,ac)));pole=V.sub(pole,V.mul(u,V.dot(pole,u)))}if(V.len(pole)<1e-4){pole=Q.rot(w.q.hips,[0,0,-1]);pole=V.sub(pole,V.mul(u,V.dot(pole,u)))}if(V.len(pole)<1e-6)pole=[0,1,0];pole=V.norm(pole);
 let B2=V.add(V.add(A,V.mul(u,along)),V.mul(pole,h)),C2=V.add(A,V.mul(u,d));
 let parQ=w.q[PARENT_OF[upper]],upW=Q.mul(Q.fromUnit(V.norm(V.sub(B,A)),V.norm(V.sub(B2,A))),w.q[upper]);
 let midLocal=Q.euler(...(local.rot[mid]||[0,0,0]).map(v=>v*R)),midW=Q.mul(upW,midLocal),cur=Q.rot(midW,OFFSET[end]),midW2=Q.mul(Q.fromUnit(V.norm(cur),V.norm(V.sub(C2,B2))),midW);
 let res={[upper]:Q.toEuler(Q.mul(Q.inv(parQ),upW)).map(v=>v/R),[mid]:Q.toEuler(Q.mul(Q.inv(upW),midW2)).map(v=>v/R)};
 if(endQ)res[end]=Q.toEuler(Q.mul(Q.inv(midW2),endQ)).map(v=>v/R);return res}
// Hinge 2-bone IK: the middle joint (knee/elbow) bends ONLY around its local X (sign +1 knee, −1 elbow),
// the upper joint aims the chain at the target and twists it so the middle joint points toward `pole`.
export function solveHinge(w,local,upper,mid,end,target,endQ,pole,sign=1){let A=w.pos[upper],B=w.pos[mid],Cc=w.pos[end],l1=V.len(V.sub(B,A)),l2=V.len(V.sub(Cc,B)),ta=V.sub(target,A),dist=V.len(ta);if(dist<1e-6||l1<1e-6||l2<1e-6)return null;
 let d=Math.min(Math.max(dist,Math.abs(l1-l2)+1e-5),l1+l2-1e-5),bend=Math.PI-Math.acos(Math.max(-1,Math.min(1,(l1*l1+l2*l2-d*d)/(2*l1*l2)))),u=V.mul(ta,1/dist);
 let par=PARENT_OF[upper],l2c={...local,rot:{...local.rot,[mid]:[sign*bend/R,0,0]}},w2=fk(l2c);
 let q1=Q.fromUnit(V.norm(V.sub(w2.pos[end],w2.pos[upper])),u),upW=Q.mul(q1,w2.q[upper]);
 let kneeDir=Q.rot(upW,OFFSET[mid]),kp=V.sub(kneeDir,V.mul(u,V.dot(kneeDir,u))),pp=pole?V.sub(pole,V.mul(u,V.dot(pole,u))):null;
 if(pp&&V.len(kp)>1e-6&&V.len(pp)>1e-6){kp=V.norm(kp);pp=V.norm(pp);let c=Math.max(-1,Math.min(1,V.dot(kp,pp))),cr=[kp[1]*pp[2]-kp[2]*pp[1],kp[2]*pp[0]-kp[0]*pp[2],kp[0]*pp[1]-kp[1]*pp[0]],ang=Math.atan2(V.dot(cr,u),c),h=ang/2,s=Math.sin(h);upW=Q.mul([u[0]*s,u[1]*s,u[2]*s,Math.cos(h)],upW)}
 let res={[upper]:Q.toEuler(Q.mul(Q.inv(w.q[par]),upW)).map(v=>v/R),[mid]:[sign*bend/R,0,0]};
 if(endQ){let midW=Q.mul(upW,Q.euler(sign*bend,0,0)),endPar=PARENT_OF[end];let pw=midW;if(endPar!==mid){pw=Q.mul(midW,Q.euler(...(local.rot[endPar]||[0,0,0]).map(v=>v*R)))}res[end]=Q.toEuler(Q.mul(Q.inv(pw),endQ)).map(v=>v/R)}
 return res}
// Contact track: [[t,1],[t,0]...] step function. Returns {on, start, release}.
// Values: 0 lifted, 1 planted (position + orientation locked), 2 pivot (position locked, foot turns with the leg).
export function contactAt(keys,t){if(!keys?.length)return null;let on=keys[0][1]>=.5,mode=keys[0][1],start=0,release=-Infinity,prevStart=0;for(let k of keys){if(k[0]>t)break;let v=k[1]>=.5;mode=k[1];if(v&&!on){on=true;start=k[0]}else if(!v&&on){on=false;release=k[0];prevStart=start}}return on?{on,start,mode}:{on,release,start:prevStart,mode}}
export const FOOT_BLEND=.15;
// Foot lock: planted feet stay fixed in world while the body moves. Mutates local.rot, returns changed joints.
// RC21.20 · Địa hình: khối có terrain:true là mặt đất. groundAt = mặt trên cao nhất (kể cả khối xoay/dốc) dưới (x,z).
// Không có khối terrain thì mọi thứ y như cũ (sàn Y=0).
export function hasTerrain(p){let o=p?.objects;if(!o)return false;for(let i=0;i<o.length;i++)if(o[i]?.terrain)return true;return false}
// RC21.21 · bộ nhớ tạm trong MỘT lần footLock (đồng bộ, không giữ qua lần gọi sau → không bao giờ cũ): khối terrain theo t, FK theo t.
let _tm=null;
function terrainBoxes(p,t){let m=_tm&&_tm.p===p?_tm.boxes:null,k=+t.toFixed(6);if(m&&m.has(k))return m.get(k);let out=[];for(let i=0;i<(p.objects||[]).length;i++){let o=p.objects[i];if(!o?.terrain)continue;let tf=propTransform(p,i,t);if(tf.held)continue;let up=Q.rot(tf.q,[0,1,0]);if(up[1]<.3)continue;out.push({i,tf,up,inv:Q.inv(tf.q),top:V.add(tf.pos,V.mul(up,tf.size[1]/2))})}if(m)m.set(k,out);return out}
// mặt đất tại (x,z): độ cao + pháp tuyến + khối nào (-1 = sàn)
export function groundHit(p,t,x,z){let best=0,n=[0,1,0],box=-1;for(let b of terrainBoxes(p,t)){let y=b.top[1]-(b.up[0]*(x-b.top[0])+b.up[2]*(z-b.top[2]))/b.up[1],lc=Q.rot(b.inv,V.sub([x,y,z],b.tf.pos));if(Math.abs(lc[0])<=b.tf.size[0]/2+1e-7&&Math.abs(lc[2])<=b.tf.size[2]/2+1e-7&&y>best){best=y;n=b.up;box=b.i}}return {y:best,n,box}}
export function groundAt(p,t,x,z){return groundHit(p,t,x,z).y}
// mặt đất dưới bàn chân = cao nhất dưới gót (cổ chân) và mũi (ngón giữa)
// Gót và mũi cùng nằm trên một mặt → lấy mặt đó tại gót (bàn chân sẽ nghiêng theo); khác mặt (mép bậc) → lấy mặt cao hơn.
export function footHit(p,t,w,s){let a=w.pos[s+'_ankle'],b=w.pos[s+'_toe2_1']||w.pos[s+'_toe2_0']||a,A=groundHit(p,t,a[0],a[2]),B=groundHit(p,t,b[0],b[2]);return A.box===B.box||A.y>=B.y?A:{y:B.y,n:[0,1,0],box:B.box}}
export function footGround(p,t,w,s){return footHit(p,t,w,s).y}
// cổ chân cách mặt nghiêng một đoạn = ankle / cos(nghiêng)
const ankleOver=(h,n)=>h/Math.max(.5,n[1]);
const tiltQ=n=>n[1]>.9999?null:Q.fromUnit([0,1,0],n);
function poseMemo(p,id,a){if(!_tm||_tm.p!==p){let l=evalLocal(p,id,a);return {l,w:fk(l)}}let k=id+'|'+(+a.toFixed(6));if(!_tm.fk.has(k)){let l=evalLocal(p,id,a);_tm.fk.set(k,{l,w:fk(l)})}return _tm.fk.get(k)}
const fkMemo=(p,id,a)=>poseMemo(p,id,a).w;
function plantSpans(keys){let out=[],on=false,start=0;for(let k of keys||[]){let v=k[1]>=.5;if(v&&!on){start=out.length||k!==keys[0]?k[0]:-Infinity;on=true}else if(!v&&on){out.push([start,k[0]]);on=false}}if(on)out.push([start,Infinity]);return out}
// Độ cao mặt đất "của" một bàn chân theo thời gian: lúc đặt = mặt dưới chỗ đặt; lúc vung = chuyển mượt từ bậc cũ sang bậc mới.
function sideGround(p,id,t,e,s,raw){let tr=e.contacts[s];if(!tr)return footGround(p,t,raw(),s);let pl=plantSpans(tr.keys);if(!pl.length)return footGround(p,t,raw(),s);let g=i=>{let a=Math.max(pl[i][0],tr.keys[0][0]);return footGround(p,a,fkMemo(p,id,a),s)};let k=-1;for(let i=0;i<pl.length;i++)if(pl[i][0]<=t+1e-9)k=i;if(k<0)return footGround(p,t,raw(),s);/* trước lần đặt chân đầu: chân đứng yên ở đâu thì lấy mặt đất ở đó */if(t<pl[k][1]||k===pl.length-1)return g(k);let a=pl[k][1],b=pl[k+1][0],u=Math.min(1,Math.max(0,(t-a)/Math.max(1e-6,b-a)));u=u*u*(3-2*u);let g0=g(k),g1=g(k+1);return g0+(g1-g0)*u}
// Nâng gốc nhân vật theo địa hình. Mốc = mỗi lần đặt chân; giá trị mốc = mặt đất thấp nhất trong các chân đang đặt
// (hông không bao giờ cao hơn chân trụ). Giữa hai mốc chuyển mượt → hông lên đều theo từng bước, không giật.
export function terrainLift(p,id,t,local){let e=actorTracks(p,id),w=null,raw=()=>w||(w=fk(local)),L=sideGround(p,id,t,e,'L',raw),R=sideGround(p,id,t,e,'R',raw);
 if(!e.contacts.L||!e.contacts.R)return {lift:Math.min(L,R),L,R};
 let spans={L:plantSpans(e.contacts.L.keys),R:plantSpans(e.contacts.R.keys)},t0={L:e.contacts.L.keys[0]?.[0]??0,R:e.contacts.R.keys[0]?.[0]??0},memo=new Map(),fkAt=a=>{let k=+a.toFixed(6);if(!memo.has(k))memo.set(k,fkMemo(p,id,a));return memo.get(k)};
 let ev=[...new Set([...spans.L,...spans.R].map(x=>Math.max(x[0],0)).filter(Number.isFinite))].sort((a,b)=>a-b);if(!ev.length)return {lift:Math.min(L,R),L,R};
 const value=a=>{let v=Infinity;for(let s of ['L','R']){let sp=spans[s].find(x=>Math.max(x[0],0)<=a+1e-9&&a<=x[1]+1e-9);/* chân nhấc đúng lúc chân kia đặt vẫn đang trụ */if(!sp)continue;let at=Math.max(sp[0],t0[s]);v=Math.min(v,footGround(p,at,fkAt(at),s))}return v};
 let k=-1;for(let i=0;i<ev.length;i++)if(ev[i]<=t+1e-9)k=i;
 if(k<0){let v=value(ev[0]);return {lift:Number.isFinite(v)?Math.min(v,L,R):Math.min(L,R),L,R}}
 let a=value(ev[k]);for(let i=k;!Number.isFinite(a)&&i>0;)a=value(ev[--i]);if(!Number.isFinite(a))a=Math.min(L,R);if(k===ev.length-1)return {lift:a,L,R};
 let b=value(ev[k+1]);if(!Number.isFinite(b))b=a;let u=(t-ev[k])/Math.max(1e-6,ev[k+1]-ev[k]);u=Math.min(1,Math.max(0,u));u=u*u*(3-2*u);return {lift:a+(b-a)*u,L,R}}
// Vị trí khoá chân: chân đặt sát sàn (≤ 2 cm) thì hạ / nâng đúng lên mặt đất dưới nó.
export function lockSnapY(p,t,lw,s,ankle){let y=lw.pos[s+'_ankle'][1];if(!hasTerrain(p))return y<ankle+.02?ankle:y;let h=footHit(p,t,lw,s),g=h.y+ankleOver(ankle,h.n);return y<ankle+.02?g:Math.max(y,g)}
export function footLock(p,id,t,local){if(!hasTerrain(p)){let ch=footLockCore(p,id,t,local);return footPlantOn(p)?Object.assign(ch,footPlant(p,id,t,local)):ch}let outer=_tm;_tm={p,boxes:new Map(),fk:new Map()};try{return footLockCore(p,id,t,local)}finally{_tm=outer}}
// RC21.131 · Chân bám sàn (p.studio.footPlant === true): giữa hai key tự tạo, chân đang đặt trên sàn ở CẢ hai key thì không bị thân kéo lê.
//  - chân không đổi chỗ: đứng yên tại chỗ;  - chân đổi chỗ: nhấc lên bước qua, hai chân luân phiên, đường dài thì chia nhiều bước.
// Tính lúc hiển thị nên không ghi thêm key; tư thế ĐÚNG tại key giữ nguyên tuyệt đối. Hông chỉ hạ nhẹ khi chân duỗi thẳng không với tới sàn.
// Không đụng tới: chân đang có khoá chân (contact), chân nhấc khỏi sàn ở một trong hai key, đoạn thu từng frame, sàn địa hình.
export const footPlantOn=p=>p.studio?.footPlant===true&&!hasTerrain(p);
const LEG_CHAIN=/^(\$root|hips|[LR]_(hip|knee|ankle))$/,STRIDE=.62,ease3=u=>u*u*(3-2*u),clamp01=u=>u<0?0:u>1?1:u,/* nhấc khỏi sàn trước rồi mới đưa đi, đặt xuống sau khi tới nơi */carry=v=>ease3(clamp01((v-.13)/.74));
// Hai mốc key sát t nhất của phần thân dưới.
function legSpan(p,id,t){let lo=-Infinity,hi=Infinity;for(let tr of actorTracks(p,id).tracks){if(!LEG_CHAIN.test(tr.joint))continue;let ks=tr.keys,a=0,b=ks.length;while(a<b){let m=(a+b)>>1;if(ks[m][0]<=t+1e-7)a=m+1;else b=m}if(a>0&&ks[a-1][0]>lo)lo=ks[a-1][0];if(a<ks.length&&ks[a][0]<hi)hi=ks[a][0]}return Number.isFinite(lo)&&Number.isFinite(hi)?[lo,hi]:null}
// Tên các khớp thân dưới do phần bám sàn quyết định tại t (null = tại key, hoặc không áp dụng).
export const LEG_NODES=['$root','hips',...['L','R'].flatMap(s=>[s+'_hip',s+'_knee',s+'_ankle'])];
export const footPlantActive=(p,id,t)=>{if(!footPlantOn(p))return false;let l=evalLocal(p,id,t);return !!l&&!!footPlant(p,id,t,l)};
// RC21.134 · Chân đang ở giữa một bước có sẵn mốc chạm / rời đất (động tác Đi bộ, Chạy…): hai mốc kề nhau cách không quá 1 giây. Bước đó đã đúng, không sắp lại.
const midStep=(ks,t)=>{let i=ks.findIndex(k=>k[0]>t);return i>0&&ks[i][0]-ks[i-1][0]<=1};
export function footPlant(p,id,t,local){
 let span=legSpan(p,id,t);if(!span)return null;let [a,b]=span;if(t-a<1e-6||b-t<1e-6||(b-a)*(p.fps||30)<2.5)return null;
 let e=actorTracks(p,id),free=s=>{let ks=e.contacts[s]?.keys;return !ks?.length||!contactAt(ks,t).on&&ks.every(k=>k[0]<=a-FOOT_BLEND||k[0]>=b-1e-9)&&!midStep(ks,t)},held=activeLocks(p,id,t).map(l=>l.joint),sides=['L','R'].filter(s=>free(s)&&!held.some(j=>j.startsWith(s+'_')&&/_(ankle|toe\d_\d|knee)$/.test(j)));if(!sides.length)return null;
 let sc=local.bodyScale||1,ah=ankleHeight(local),la=evalLocal(p,id,a),lb=evalLocal(p,id,b),wa=fk(la),wb=fk(lb),w=fk(local),flat=v=>[v[0],0,v[2]],down=(x,s)=>{let y=x.pos[s+'_ankle'][1];return y<=ah+.035*sc||y<=ah+.14*sc&&x.pos[s+'_toe2_0'][1]<=.02*sc};
 let feet=[];for(let s of sides){if(!down(wa,s)||!down(wb,s))continue;let j=s+'_ankle',A=wa.pos[j],B=wb.pos[j],qa=wa.q[j],qb=wb.q[j],fa=V.norm(flat(Q.rot(qa,[0,0,1]))),fb=V.norm(flat(Q.rot(qb,[0,0,1]))),d=V.len(flat(V.sub(B,A))),ang=Math.acos(Math.max(-1,Math.min(1,V.dot(fa,fb))))/R;feet.push({s,j,A,B,qa,qb,d,ang,go:d>.015*sc||ang>8})}
 if(!feet.length)return null;
 let u=(t-a)/(b-a),go=feet.filter(f=>f.go),along=(X,Y,x)=>{let d=flat(V.sub(Y,X)),n=V.dot(d,d);return n>(.03*sc)**2?clamp01(V.dot(flat(V.sub(x,X)),d)/n):null};
 // tiến độ q đi theo đúng nhịp nhanh / chậm của thân, không theo đồng hồ
 if(go.length===2){let mid=x=>V.mul(V.add(x.pos.L_ankle,x.pos.R_ankle),.5),ma=mid(wa),mb=mid(wb),turn=lb.yaw+(lb.rot.hips?.[1]||0)-la.yaw-(la.rot.hips?.[1]||0),q=along(ma,mb,mid(w));if(q===null)q=Math.abs(turn)>5?clamp01((local.yaw+(local.rot.hips?.[1]||0)-la.yaw-(la.rot.hips?.[1]||0))/turn):ease3(u);
  let k=Math.max(1,Math.ceil(Math.max(go[0].d,go[1].d)/(STRIDE*sc)-1e-6),Math.ceil(Math.max(go[0].ang,go[1].ang)/75-1e-6)),dir=flat(V.sub(mb,ma)),D=V.len(dir),first;
  if(D>.03*sc){dir=V.mul(dir,1/D);let lat=V.dot(dir,Q.rot(wa.q.hips,[1,0,0]));if(Math.abs(lat)>.7)first=lat>0?'L':'R';/* đi ngang: chân phía đó bước trước, khỏi vắt chéo */else{let gap=V.dot(V.sub(wa.pos.L_ankle,wa.pos.R_ankle),dir);first=gap<-.03*sc?'L':'R'/* chân ở sau bước trước */}}else first=turn>0?'L':'R';
  for(let f of go){let o=f.s===first?0:1,x=q*2*k-o,n=Math.floor(x/2),v=x<0?0:x-2*n;if(x<0)n=0;f.v=v<1&&x>=0?v:0;f.g=Math.min(1,(n+(x<0?0:v<1?carry(v):1))/k);f.stride=f.d/k}}
 else for(let f of go){let q=along(f.A,f.B,w.pos[f.j]);if(q===null)q=ease3(u);f.v=clamp01((q-.06)/.88);if(f.v>=1)f.v=0,f.g=1;else f.g=carry(f.v);f.stride=f.d}
 let L={},hipOf=s=>w.pos[s+'_hip'],rear=-Infinity,drop=0;
 for(let f of feet){let up=0;if(f.go){let h=Math.max(.03,Math.min(.11,f.stride*.28/sc))*sc;up=h*Math.sin(Math.PI*f.v)**2;/* bình phương: nhấc / đặt êm, gối đang duỗi thẳng không bật gắt */f.q=Q.slerp(f.qa,f.qb,f.g);if(up>0)f.q=Q.mul(f.q,Q.euler(up*(1-f.v)*2.2/sc,0,0))}else{f.g=ease3(u);f.q=Q.slerp(f.qa,f.qb,f.g)}
  f.T=V.lerp(f.A,f.B,f.g);f.T=[f.T[0],f.T[1]+up,f.T[2]];f.up=up;
  let K=w.pos[f.s+'_knee'],H=hipOf(f.s);f.len=(V.len(V.sub(K,H))+V.len(V.sub(w.pos[f.j],K)))-1.1e-5;f.ball=Q.rot(Q.inv(wa.q[f.j]),V.sub(wa.pos[f.s+'_toe2_0'],f.A));
  // nhón gót quanh ức bàn chân một góc th: mũi chân vẫn nằm yên trên sàn
  f.heel=(th,T=f.T)=>{if(!th)return {T,q:f.q};let q=Q.mul(f.q,Q.euler(th,0,0)),ball=V.add(T,Q.rot(f.q,f.ball));return {T:V.sub(ball,Q.rot(q,f.ball)),q}};
  f.need=T=>{let dx=Math.hypot(T[0]-H[0],T[2]-H[2]);return dx>=f.len?.14*sc:H[1]-T[1]-Math.sqrt(f.len*f.len-dx*dx)};
  f.back=V.dot(V.sub(f.T,H),Q.rot(w.q.hips,[0,0,1]))<0;/* hông hạ dần theo chỗ sắp đặt chân (bỏ qua độ nhấc), không sụp lúc chân chạm sàn */let G=[f.T[0],f.T[1]-up,f.T[2]];drop=Math.max(drop,f.need(f.back?f.heel(.6,G).T:G))}
 drop=Math.max(0,Math.min(.14*sc,drop));if(drop>1e-7){local.pos=[local.pos[0],local.pos[1]-drop,local.pos[2]];w=fk(local)}
 for(let f of feet){let th=0;if(f.back&&f.need(f.T)>drop+1e-7){let lo=0,hi=.6;for(let i=0;i<14;i++){let m=(lo+hi)/2;if(f.need(f.heel(m).T)>drop)lo=m;else hi=m}th=hi}let {T,q}=f.heel(th),s=f.s,H=w.pos[s+'_hip'],K=w.pos[s+'_knee'],ax=V.norm(V.sub(w.pos[f.j],H)),off=V.sub(V.sub(K,H),V.mul(ax,V.dot(V.sub(K,H),ax)));
  // gối giữ hướng của tư thế gốc
  let r=solveHinge(w,local,s+'_hip',s+'_knee',f.j,T,q,V.add(off,V.mul(Q.rot(w.q[s+'_hip'],[0,0,1]),.02)),1);if(!r)continue;for(let j in r)if(r[j].every(Number.isFinite)){local.rot[j]=r[j];L[j]=r[j]}
  if(th>1e-4)for(let i=0;i<5;i++){let j=`${s}_toe${i}_0`,v=(local.rot[j]||[0,0,0]).slice();v[0]=Math.max(-70,v[0]-th/R);local.rot[j]=v;L[j]=v}}
 return L}
function footLockCore(p,id,t,local){let e=actorTracks(p,id),changed={},ankle=ankleHeight(local),terr=hasTerrain(p),raise={L:0,R:0},done={};if(terr){let tl=terrainLift(p,id,t,local);if(tl.lift>1e-6)local.pos=[local.pos[0],local.pos[1]+tl.lift,local.pos[2]];raise.L=tl.L-tl.lift;raise.R=tl.R-tl.lift}for(let s of ['L','R']){let tr=e.contacts[s];if(!tr)continue;let st=contactAt(tr.keys,t);if(!st)continue;let w=1;if(!st.on){let dt=t-st.release;if(!(dt<FOOT_BLEND))continue;let u=dt/FOOT_BLEND;w=1-u*u*(3-2*u)}
  let lm=terr?poseMemo(p,id,st.start):null,lockLocal=lm?lm.l:evalLocal(p,id,st.start),lw=lm?lm.w:fk(lockLocal),lockPos=lw.pos[s+'_ankle'].slice(),lockQ=lw.q[s+'_ankle'];lockPos[1]=lockSnapY(p,st.start,lw,s,ankle);let tilt=null;if(terr&&lw.pos[s+'_ankle'][1]<ankle+.02){tilt=tiltQ(footHit(p,st.start,lw,s).n);if(tilt)lockQ=Q.mul(tilt,lockQ)}/* RC21.21 · chân đặt trên dốc: lòng bàn chân nằm theo mặt dốc */
  let turn=Math.abs((((local.yaw+(local.rot.hips?.[1]||0))-(lockLocal.yaw+(lockLocal.rot.hips?.[1]||0)))%360+540)%360-180),ow=st.mode===2?0:Math.min(1,Math.max(0,1-(turn-15)/25));
  let cw=fk(local),cur=V.add(cw.pos[s+'_ankle'],[0,raise[s],0]),target=V.lerp(cur,lockPos,w),fwd=Q.rot(cw.q.hips,[0,0,1]);
  {/* RC21.149 · gập sâu ở hông (cúi nhặt đồ, ngồi xổm): hướng mặt hông gần trùng với hướng chân nên gối bị lật; lúc đó gối quay theo phía trên của hông, đúng như xương bánh chè */let a=V.norm(V.sub(target,cw.pos[s+'_hip'])),up=Q.rot(cw.q.hips,[0,1,0]),sn=V.dot(a,fwd),cs=-V.dot(a,up),k=Math.max(0,Math.min(1,(.4-cs)/.25));if(sn>0&&k>0){k=k*k*(3-2*k);fwd=V.norm(V.lerp(fwd,V.add(V.mul(fwd,cs),V.mul(up,sn)),k))}}
  // out of reach (lunge): lift the heel up to 8 cm instead of sliding the foot
  {let hp=cw.pos[s+'_hip'],Lmax=Math.max(1e-5,V.len(V.sub(cw.pos[s+'_knee'],hp))+V.len(V.sub(cw.pos[s+'_ankle'],cw.pos[s+'_knee']))-.001*(local.bodyScale||1)),hx=Math.hypot(target[0]-hp[0],target[2]-hp[2]);if(V.len(V.sub(target,hp))>Lmax&&hx<Lmax){let y=hp[1]-Math.sqrt(Lmax*Lmax-hx*hx);target=[target[0],Math.min(Math.max(target[1],y),lockPos[1]+.08*(local.bodyScale||1)),target[2]]}}
  let r=solveHinge(cw,local,s+'_hip',s+'_knee',s+'_ankle',target,null,fwd,1);if(!r)continue;
  // ankle: locked orientation blended with the orientation the leg gives (pivot on the ball of the foot)
  let tmp={...local,rot:{...local.rot,...r}},tw=fk(tmp),cq=tilt?Q.slerp(tw.q[s+'_ankle'],Q.mul(tilt,tw.q[s+'_ankle']),w):tw.q[s+'_ankle'],tq=Q.slerp(cq,lockQ,w*ow);/* RC21.21 · xoay trên mũi chân (ow<1) vẫn giữ lòng bàn chân theo dốc */r[s+'_ankle']=Q.toEuler(Q.mul(Q.inv(tw.q[s+'_knee']),tq)).map(v=>v/R);
  for(let j in r){local.rot[j]=r[j];changed[j]=r[j]}done[s]=w}
 // RC21.20 · chân đang vung (hoặc không có contact) trên địa hình: nâng thêm phần chênh giữa bậc của chân đó và hông
 if(terr)for(let s of ['L','R']){if(done[s]||Math.abs(raise[s])<1e-4)continue;let cw=fk(local),cur=cw.pos[s+'_ankle'],r=solveHinge(cw,local,s+'_hip',s+'_knee',s+'_ankle',[cur[0],cur[1]+raise[s],cur[2]],cw.q[s+'_ankle'],Q.rot(cw.q.hips,[0,0,1]),1);if(r)for(let j in r){local.rot[j]=r[j];changed[j]=r[j]}}
 // Ground clamp (only for actors using contact tracks, so older projects render unchanged).
 let gw=null;if(e.contacts.L||e.contacts.R||terr)for(let s of ['L','R']){gw=gw||fk(local);let a=gw.pos[s+'_ankle'],fh=terr?footHit(p,t,gw,s):null,floor=terr?fh.y+ankleOver(ankle,fh.n):ankle,tw=fh?Math.min(1,Math.max(0,1-(a[1]-floor)/.05))*(1-(done[s]||0)):0,tq=tw>0?tiltQ(fh.n):null;/* RC21.21 · chân không khoá mà nằm sát mặt dốc: nghiêng theo dốc, càng gần mặt càng nghiêng đủ */if(a[1]>=floor-1e-4&&!tq)continue;let r=solveHinge(gw,local,s+'_hip',s+'_knee',s+'_ankle',[a[0],Math.max(a[1],floor),a[2]],tq?Q.slerp(gw.q[s+'_ankle'],Q.mul(tq,gw.q[s+'_ankle']),tw):gw.q[s+'_ankle'],Q.rot(gw.q.hips,[0,0,1]),1);if(!r)continue;for(let j in r){local.rot[j]=r[j];changed[j]=r[j]}gw=null}
 // RC21.21 · mũi chân không cắm vào mặt nghiêng (xoay trên mũi chân lúc đẩy gót): đẩy cổ chân lên đúng phần lún, chừa 1 cm như trên sàn
 if(terr)for(let s of ['L','R']){let w2=fk(local),tip=w2.pos[s+'_toe2_1'];if(!tip)continue;let h=groundHit(p,t,tip[0],tip[2]);if(h.n[1]>.9999)continue;let d=(tip[1]-h.y)*h.n[1];if(d>=-.01)continue;let a=w2.pos[s+'_ankle'],r=solveHinge(w2,local,s+'_hip',s+'_knee',s+'_ankle',[a[0],a[1]+(-.01-d)/h.n[1],a[2]],w2.q[s+'_ankle'],Q.rot(w2.q.hips,[0,0,1]),1);if(r)for(let j in r){local.rot[j]=r[j];changed[j]=r[j]}}
 return changed}
// ---------- RC21.132 · Khoá khớp ----------
// p.studio.locks = [{actor, joint, from, to|null, pos:[x,y,z], rot:[[t,[x,y,z,w]],…]}]. Khớp khoá đứng im đúng chỗ (cả vị trí lẫn hướng) từ lúc khoá
// tới lúc mở (to = null: chưa mở), ở MỌI thời điểm: tại key, giữa key, lúc phát, lúc xuất. Tay / chân gập duỗi theo; hết tầm thì thân bị giữ lại, khớp khoá không nhúc nhích.
const goodLock=l=>l&&typeof l.joint==='string'&&Number.isFinite(l.from)&&Array.isArray(l.pos)&&l.pos.length===3&&l.pos.every(Number.isFinite);
export const locksOf=(p,id)=>Array.isArray(p.studio?.locks)?p.studio.locks.filter(l=>goodLock(l)&&l.actor===id):[];
export const actorKeyTimes=(p,id)=>{let e=actorTracks(p,id),s=new Set();for(let tr of [...e.tracks,...e.presets])for(let k of tr.keys)s.add(k[0]);return [...s].sort((a,b)=>a-b)};
// Mở khoá ở một key rồi dời khớp ngay tại key đó: khoá phải thôi từ key TRƯỚC, để đoạn giữa là lúc khớp di chuyển.
export function lockEnd(p,l){if(l.to==null)return Infinity;let to=l.to,ks=null;for(let i=0;i<50&&to>=l.from-1e-6;i++){let at=fk(evalLocal(p,l.actor,to)).pos[l.joint];if(!at||V.len(V.sub(at,l.pos))<.02)return to;ks=ks||actorKeyTimes(p,l.actor);let prev=ks.filter(k=>k<to-1e-6).at(-1);if(prev===undefined)break;to=prev}return -Infinity}
export function activeLocks(p,id,t){let L=locksOf(p,id);return L.length?L.filter(l=>l.from<=t+1e-6&&(l.to==null||t<=l.to+1e-6)&&t<=lockEnd(p,l)+1e-6):L}
export function lockRot(l,t){let r=Array.isArray(l.rot)?l.rot.filter(x=>Array.isArray(x?.[1])&&x[1].length===4):[];if(!r.length)return null;let i=r.findIndex(x=>x[0]>t);if(i<0)return r.at(-1)[1];if(!i)return r[0][1];let a=r[i-1],b=r[i];return Q.slerp(a[1],b[1],(t-a[0])/(b[0]-a[0]))}
// các khớp được xoay để giữ khớp n đúng chỗ (từ gốc ra ngọn)
function lockChain(n){let m=/^([LR])_(.+)$/.exec(n),s=m?.[1],b=m?m[2]:n;if(b==='elbow')return [s+'_clavicle',s+'_shoulder'];if(b==='forearm')return [s+'_clavicle',s+'_shoulder',s+'_elbow'];if(b==='knee')return [s+'_hip'];if(b==='shoulder')return [s+'_clavicle'];if(n==='head')return ['spine','chest','neck'];if(n==='neck')return ['spine','chest'];if(n==='chest')return ['spine'];return []}
const lockDepth=n=>{let d=0;for(let j=n;j;j=PARENT_OF[j])d++;return d};
export function lockHold(p,id,t,local){let L=activeLocks(p,id,t),ch={};if(!L.length)return ch;L=L.filter(l=>PARENT_OF[l.joint]!==undefined||l.joint==='hips').sort((a,b)=>lockDepth(a.joint)-lockDepth(b.joint));
 const put=(j,v)=>{if(v.every(Number.isFinite)){local.rot[j]=v;ch[j]=v}},face=(w,j,q)=>put(j,Q.toEuler(Q.mul(Q.inv(PARENT_OF[j]?w.q[PARENT_OF[j]]:w.q.$root),q)).map(v=>v/R));
 for(let it=0;it<12;it++){let worst=0;
  for(let l of L){let j=l.joint,q=lockRot(l,t),w=fk(local),m=/^([LR])_(wrist|ankle|finger\d_\d|toe\d_\d)$/.exec(j);
   if(j==='hips'){if(q)face(w,j,q)}
   else if(m){let s=m[1],leg=/^(ankle|toe)/.test(m[2]),end=s+(leg?'_ankle':'_wrist'),up=s+(leg?'_hip':'_shoulder'),mid=s+(leg?'_knee':'_elbow'),tip=j!==end,goal=tip?V.sub(l.pos,V.sub(w.pos[j],w.pos[end])):l.pos,U=w.pos[up];
    let r=solveHinge(w,local,up,mid,end,goal,tip||!q?w.q[end]:q,V.add(V.sub(w.pos[mid],U),V.mul(Q.rot(w.q[up],[0,0,leg?1:-1]),.02)),leg?1:-1);if(r)for(let k in r)put(k,r[k])}
   else{let c=lockChain(j);for(let n=0;n<10;n++)for(let k of [...c].reverse()){let x=fk(local),a=V.sub(x.pos[j],x.pos[k]),b=V.sub(l.pos,x.pos[k]);if(V.len(a)<1e-6||V.len(b)<1e-6)continue;face(x,k,Q.mul(Q.fromUnit(V.norm(a),V.norm(b)),x.q[k]))}if(q&&!/_(knee|elbow)$/.test(j))face(fk(local),j,q)}
   // với không tới: thân bị giữ lại đúng phần thiếu
   let miss=V.sub(l.pos,fk(local).pos[j]),d=V.len(miss);worst=Math.max(worst,d);if(d>1e-6)local.pos=V.add(local.pos,miss)}
  if(worst<2e-5)break}
 return ch}
// ---------- RC21.144 · Giữ dáng ----------
// Tay, đầu, thân trên hoặc chân làm việc riêng (giơ tay vẫy, chống hông, gật đầu…) trong khi phần còn lại vẫn đi / chạy như cũ.
// Là LỚP PHỦ lúc hiển thị, không ghi vào key nào: dời, kéo dài, xoá thì chuyển động bên dưới còn nguyên.
// Nằm trên ghi chú: {t, until, actor, text, hold:{parts, pose:{khớp:[x,y,z]}, in, out, sway?:{a,b,hz}, clip?:{len,keys}}}. Đưa lên trong `in` giây, trả về trong `out` giây.
// Tay, chân: pose là góc khớp. Đầu, thân trên: pose là góc CỘNG THÊM vào chuyển động bên dưới, nên vẫn nhún theo bước.
const HOLD_JOINTS=(()=>{const arm=s=>JOINTS.filter(j=>new RegExp(`^${s}_(clavicle|shoulder|elbow|forearm|wrist|finger)`).test(j)),leg=s=>JOINTS.filter(j=>new RegExp(`^${s}_(hip|knee|ankle|toe)`).test(j));return {body:['spine','chest'],head:['neck','head'],L_arm:arm('L'),R_arm:arm('R'),L_leg:leg('L'),R_leg:leg('R')}})();
export const HOLD_PARTS=Object.keys(HOLD_JOINTS),holdJoints=part=>HOLD_JOINTS[part]||[],holdPartOf=j=>HOLD_PARTS.find(k=>HOLD_JOINTS[k].includes(j))||null,holdAdds=part=>part==='body'||part==='head';
export const isHold=n=>!!(n&&n.hold&&n.actor&&Array.isArray(n.hold.parts)&&n.until>n.t);
export const holdsOf=(p,id)=>(p.notes||[]).filter(n=>isHold(n)&&(!id||n.actor===id)).sort((a,b)=>a.t-b.t);
/** Cảnh không có lớp giữ dáng: dùng khi cần ghi dáng đang thấy thành key, không thì dáng giữ bị cộng hai lần. */
export const withoutHolds=p=>(p.notes||[]).some(n=>n.hold)?{...p,notes:p.notes.filter(n=>!n.hold)}:p;
/** Thời gian đưa lên và trả về (giây), co lại nếu khối quá ngắn. */
export function holdRamps(n){let len=n.until-n.t,a=Math.max(0,n.hold.in??.35),b=Math.max(0,n.hold.out??.4),k=a+b>len*.9?len*.9/(a+b):1;return [a*k,b*k]}
/** Nhịp chuyển từ 0 sang 1. bias: -1 = từ từ trước rồi nhanh, 1 = nhanh trước rồi êm dần. over: lố qua đích một chút rồi mới về (0–0,4). */
export function rampShape(u,bias=0,over=0){u=Math.max(0,Math.min(1,u));if(over)over*=(u**8)*(1-u)**2/.0067108864;u=Math.max(0,Math.min(1,flowWarp(u,Math.max(-1,Math.min(1,bias||0)))));return u*u*u*(u*(6*u-15)+10)+(over||0)}
/** Dáng giữ hiện rõ bao nhiêu tại t (0 = chuyển động gốc, 1 = đúng dáng giữ). lag: khớp ở ngọn đi sau một chút cho mềm.
 *  hold.inBias, inOver, outBias, outOver chỉnh nhịp lúc đưa lên và lúc hồi về gốc; hold.lag (0–3) = bàn tay đi trễ nhiều hay ít. */
export function holdWeight(n,t,lag=0){let h=n.hold,[a,b]=holdRamps(n);if(t<=n.t||t>n.until||t===n.until&&b>0)return 0;let d=lag*(h.lag??1),la=Math.min(d,a*.5),lb=Math.min(d,b*.5);if(t<n.t+a)return rampShape((t-n.t-la)/(a-la),h.inBias,h.inOver);let e=n.until-b;return t>e?1-rampShape((t-e-lb)/(b-lb),h.outBias,h.outOver):1}
const holdQ=r=>Q.euler(r[0]*R,r[1]*R,r[2]*R),HOLD_LAG=j=>/finger/.test(j)?.07:/wrist|forearm/.test(j)?.05:/elbow/.test(j)?.025:0;
// Góc Euler của q sát nhất với `near`: xuất file nội suy giữa các khung không bị quay vòng.
export function eulerNear(q,near){let e=Q.toEuler(q).map(v=>v/R),wrap=v=>v.map((x,i)=>x+360*Math.round((near[i]-x)/360)),A=wrap(e),B=wrap([e[0]+180,180-e[1],e[2]+180]),far=v=>v.reduce((s,x,i)=>s+Math.abs(x-near[i]),0);return far(B)<far(A)?B:A}
/** Hướng khớp j (quaternion) mà khối muốn có tại t; null = khối không quản khớp này. */
export function holdTarget(n,j,t){let h=n.hold,c=h.clip;if(c&&!/finger/.test(j)){let u=(t-n.t)/(n.until-n.t)*c.len,v=[0,0,0],any=false;for(let i=0;i<3;i++){let k=c.keys[j+'|'+'xyz'[i]];if(k?.length){v[i]=sample(k,u);any=true}}return any?holdQ(v):null}
 let s=h.sway;if(s?.a?.[j]&&s.b?.[j]){let u=.5-.5*Math.cos(2*Math.PI*(s.hz||1)*(t-n.t)+1.2);return Q.slerp(holdQ(s.a[j]),holdQ(s.b[j]),u)}
 let r=h.pose?.[j];if(r)return holdQ(r);return /finger|toe/.test(j)||/^(spine|chest|neck|head)$/.test(j)?null:[0,0,0,1]}
/** Phủ mọi khối giữ dáng đang có hiệu lực lên local. Trả về các khớp đã đổi. */
export function holdLayer(p,id,t,local){let ch={},L=null;for(let n of p.notes||[])if(n.hold&&n.actor===id&&t>n.t&&(t<n.until||t>=p.duration-1e-9&&n.until>=p.duration-1e-9)&&isHold(n))(L||(L=[])).push(n);if(!L)return ch;if(L.length>1)L.sort((a,b)=>a.t-b.t);
 for(let n of L)for(let part of n.hold.parts)for(let j of HOLD_JOINTS[part]||[]){let w=holdWeight(n,t,HOLD_LAG(j));if(Math.abs(w)<1e-6)continue;let g=holdTarget(n,j,t);if(!g)continue;let r=local.rot[j]||[0,0,0],q0=holdQ(r),q=holdAdds(part)?Q.mul(q0,Q.slerp([0,0,0,1],g,w)):Q.slerp(q0,g,w),near=r;
   if(!holdAdds(part)){let e=eulerNear(g,r);near=r.map((v,i)=>v+(e[i]-v)*w)}let v=eulerNear(q,near);if(v.every(Number.isFinite)){local.rot[j]=v;ch[j]=v}}
 return ch}
// Runtime world-space wrist/ankle constraints, evaluated identically by viewport and exporters.
// Live reference targets. Cyclic references fall back to the stored world anchor.
export function pinTarget(p,c,t,stack=new Set([c.actor])){let r=c.reference;if(!r)return {pos:c.target,q:c.rotation};let w;if(r.kind==='actor'){if(stack.has(r.actor)||!p.characters.some(x=>x.id===r.actor))return {pos:c.target,q:c.rotation};let f=fk(evalPose(p,r.actor,t,stack));w={pos:f.pos[r.joint],q:f.q[r.joint]}}else{if(!p.objects?.[r.index]||stack.has(attachAt(p,r.index,t)?.to))return {pos:c.target,q:c.rotation};w=propTransform(p,r.index,t,stack)}if(!w.pos||!w.q)return {pos:c.target,q:c.rotation};return {pos:V.add(w.pos,Q.rot(w.q,r.offset)),q:r.rotation?Q.mul(w.q,r.rotation):null}}
// RC21.149 · Hai tay một vật: tay kia nắm thêm vào vật mà chính người này đang cầm. Vật đi theo tay chính, tay này đi theo vật, nên hai hàm khoá bên dưới bỏ qua
// (nếu không sẽ lặp vòng), và handOnProp tính sau cùng, khi tay chính đã yên chỗ. second:true = tay thứ hai: tay chính thả thì nó cũng thôi bám.
export const ridesOwn=(p,c,t)=>{if(c.second===true)return true;if(c.reference?.kind!=='object')return false;let h=attachAt(p,c.reference.index,t);return h?.to===c.actor&&h.joint!==c.joint};
/** Quãng tay kia (tay chính) giữ vật i gần lúc t nhất về phía trước: [từ, tới, key cầm] hoặc null. */
function mainHold(p,i,c,t){let K=p.tracks.find(x=>x.actor==='@object:'+i&&x.axis==='attach')?.keys||[],out=null;for(let k=0;k<K.length&&K[k][0]<=t+1e-9;k++)if(K[k][1]?.to===c.actor&&K[k][1].joint!==c.joint)out=[K[k][0],K[k+1]?.[0]??Infinity,K[k][1]];return out}
export function handOnProp(p,id,t,local){let changed={};for(let c of p.livePins||[]){let r=c.reference;if(c.actor!==id||t<c.from-1e-9||t>c.to+1e-9||r?.kind!=='object'||!/_wrist$/.test(c.joint)||!ridesOwn(p,c,t))continue;
 let m=mainHold(p,r.index,c,t);if(!m)continue;let gone=t>=m[1]-1e-9,last=c.to>=p.duration-1e-6,u=c.fade?Math.min(1,(t-c.from)/c.fade,last?1:(c.to-t)/c.fade):1;if(gone){if(!c.second)continue;u=Math.min(u,1-(t-m[1])/(c.fade||.15))}u=Math.max(0,u);u=u*u*(3-2*u);if(u<=0)continue;
 let s=c.joint[0],sh=s+'_shoulder',el=s+'_elbow',fa=s+'_forearm',w=fk(local),pos,q;
 if(gone){/* tay chính vừa thả: tay này rời ra êm theo thân người, không bám vào chỗ vật rơi */let v=fk(evalPose(p,id,m[1]-1e-6)),k=Q.inv(v.q.chest);pos=V.add(w.pos.chest,Q.rot(w.q.chest,Q.rot(k,V.sub(v.pos[c.joint],v.pos.chest))));q=Q.mul(w.q.chest,Q.mul(k,v.q[c.joint]))}
 else{let h=m[2],hq=w.q[h.joint],oq=Q.mul(hq,Q.euler(...h.rot.map(v=>v*R)));pos=V.add(V.add(w.pos[h.joint],Q.rot(hq,h.offset)),Q.rot(oq,r.offset));q=r.rotation?Q.mul(oq,r.rotation):null}
 let put=(j,v)=>{if(v.every(Number.isFinite)){local.rot[j]=v;changed[j]=v}},goal=V.lerp(w.pos[c.joint],pos,u),pole=V.sub(w.pos[el],w.pos[sh]),cl=s+'_clavicle';
 for(let k=0;k<2;k++){/* tay hơi thiếu: nhô vai ra tối đa 24 độ */let S=w.pos[sh],miss=V.len(V.sub(goal,S))-.995*(V.len(V.sub(w.pos[el],S))+V.len(V.sub(w.pos[c.joint],w.pos[el])));if(miss<=0)break;let a=V.norm(V.sub(S,w.pos[cl])),b=V.norm(V.sub(goal,w.pos[cl])),th=Math.acos(Math.max(-1,Math.min(1,V.dot(a,b))));if(th<1e-3)break;
  let turn=Q.slerp([0,0,0,1],Q.fromUnit(a,b),Math.min(1,Math.min(miss/.1,1)*24*R/th*(k?.6:1))),par=w.q[PARENT_OF[cl]],e=Q.toEuler(Q.mul(Q.inv(par),Q.mul(turn,w.q[cl]))).map((x,i)=>{x/=R;let L=jointLimit(cl,'xyz'[i]);return L?Math.max(L[0],Math.min(L[1],x)):x});put(cl,e);w=fk(local)}
 let sol=solveHinge(w,local,sh,el,c.joint,goal,null,pole,-1);if(!sol)continue;for(let j in sol)put(j,sol[j]);
 if(q){/* xoay bàn tay theo vật: phần vặn dọc cẳng tay để cẳng tay lo, cổ tay chỉ gập phần còn lại */let v=fk(local),g=Q.mul(Q.inv(v.q[el]),Q.slerp(v.q[c.joint],q,u)),y=2*Math.atan2(g[1],g[3])/R;y=((y+180)%360+360)%360-180;let lim=jointLimit(fa,'y');if(lim)y=Math.max(lim[0],Math.min(lim[1],y));put(fa,[0,y,0]);put(c.joint,Q.toEuler(Q.mul(Q.inv(Q.euler(0,y*R,0)),g)).map(x=>x/R))}}
 return changed}
function legacyPinLock(p,id,t,local,stack=new Set([id])){let changed={};for(let c of p.livePins||[]){if(c.actor!==id||t<c.from-1e-9||t>c.to+1e-9||ridesOwn(p,c,t))continue;let j=c.joint,s=j[0],arm=j.endsWith('wrist'),upper=s+(arm?'_shoulder':'_hip'),mid=s+(arm?'_elbow':'_knee'),w=fk(local),weight=c.fade>0?Math.max(0,Math.min(1,(t-c.from)/c.fade,(c.to-t)/c.fade)):1;weight=weight*weight*(3-2*weight);if(weight<=0)continue;let goal=pinTarget(p,c,t,stack),target=V.lerp(w.pos[j],goal.pos,weight),pole=V.sub(w.pos[mid],w.pos[upper]);let orientation=goal.q?Q.slerp(w.q[j],goal.q,weight):null;
 if(c.assist&&arm&&(p.livePins||[]).filter(x=>x.actor===id&&t>=x.from&&t<=x.to).length===1&&V.len(V.sub(target,w.pos[upper]))>V.len(V.sub(w.pos[mid],w.pos[upper]))+V.len(V.sub(w.pos[j],w.pos[mid]))-.01*(local.bodyScale||1)){for(let n of ['spine','chest',s+'_clavicle']){let f=fk(local),a=V.norm(V.sub(f.pos[upper],f.pos[n])),b=V.norm(V.sub(target,f.pos[n]));if(V.len(a)<.5||V.len(b)<.5)continue;let turn=Q.slerp([0,0,0,1],Q.fromUnit(a,b),.18*weight),par=RIG.find(x=>x[0]===n)[1],v=Q.toEuler(Q.mul(Q.inv(f.q[par]),Q.mul(turn,f.q[n]))).map((x,i)=>{x/=R;let lim=jointLimit(n,'xyz'[i]);return lim?Math.max(lim[0],Math.min(lim[1],x)):x});if(v.every(Number.isFinite)){local.rot[n]=v;changed[n]=v}}w=fk(local)}
 let r=solveHinge(w,local,upper,mid,j,target,orientation,pole,arm?-1:1);if(!r)continue;for(let k in r){if(r[k].every(Number.isFinite)){local.rot[k]=r[k];changed[k]=r[k]}}}return changed}
// Multi-effector IK. Goals are sampled once from the unmodified pose, so pin order and
// fade do not depend on solver iteration. Root motion is opt-in; support feet are protected.
export function livePinLock(p,id,t,local,stack=new Set([id])){
 const active=(p.livePins||[]).filter(c=>c.actor===id&&t>=c.from-1e-9&&t<=c.to+1e-9&&!ridesOwn(p,c,t)).sort((a,b)=>a.joint.localeCompare(b.joint));
 if(!active.length)return {};
 if(!active.some(c=>c.fullBody)&&active.length===1)return legacyPinLock(p,id,t,local,stack);
 const base=fk(local),origin=local.pos.slice(),copy=l=>({...l,pos:l.pos.slice(),yaw:l.yaw,rot:Object.fromEntries(Object.entries(l.rot).map(([j,v])=>[j,v.slice()]))});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),goals=[];
 for(const c of active){let u=c.fade?clamp(Math.min(t-c.from,c.to-t)/c.fade,0,1):1;u=u*u*(3-2*u);if(u<=0)continue;let g=pinTarget(p,c,t,stack);goals.push({joint:c.joint,target:V.lerp(base.pos[c.joint],g.pos,u),q:g.q?Q.slerp(base.q[c.joint],g.q,u):null,weight:1,assist:c.assist||c.fullBody,fullBody:!!c.fullBody,u});}
 if(!goals.length)return {};
 const rootEnabled=goals.some(g=>g.fullBody),assist=goals.some(g=>g.assist),cap=.22*Math.max(...goals.filter(g=>g.fullBody).map(g=>g.u),0),contacts=actorTracks(p,id).contacts;
 // Preserve the already evaluated planted feet (including the normal contact release blend).
 for(const side of ['L','R']){let j=side+'_ankle';if(goals.some(g=>g.joint===j))continue;let st=contacts[side]?contactAt(contacts[side].keys,t):null;if(st&&(st.on||t-st.release<FOOT_BLEND)||rootEnabled&&base.pos[j][1]<=ankleHeight(local)+.025*(local.bodyScale||1)){goals.push({joint:j,target:base.pos[j].slice(),q:st?.mode===2?null:base.q[j],weight:6,support:true});}}
 for(const g of goals){let side=g.joint[0],arm=g.joint.endsWith('wrist');g.upper=side+(arm?'_shoulder':'_hip');g.mid=side+(arm?'_elbow':'_knee');g.arm=arm;g.pole=V.sub(base.pos[g.mid],base.pos[g.upper]);}
 const shared=['spine','chest',...['L','R'].filter(s=>goals.some(g=>g.assist&&g.joint===s+'_wrist')).map(s=>s+'_clavicle')];
 function solve(candidate){let l=copy(candidate);for(const g of goals){let w=fk(l),A=w.pos[g.upper],d=V.sub(g.target,A),len=V.len(d);if(len<1e-8)continue;let a=V.len(V.sub(w.pos[g.mid],A)),b=V.len(V.sub(w.pos[g.joint],w.pos[g.mid])),min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(160*R));let target=len<min?V.add(A,V.mul(d,min/len)):g.target;
   let r=solveHinge(w,l,g.upper,g.mid,g.joint,target,g.q,g.pole,g.arm?-1:1);if(r)for(let j in r)if(r[j].every(Number.isFinite))l.rot[j]=r[j];}
  let w=fk(l),errors=goals.map(g=>V.len(V.sub(w.pos[g.joint],g.target))),score=errors.reduce((sum,e,i)=>sum+goals[i].weight*e*e,0)+.025*V.dot(V.sub(l.pos,origin),V.sub(l.pos,origin));
  for(let j of shared)for(let i=0;i<3;i++){let v=(l.rot[j]?.[i]||0)-(local.rot[j]?.[i]||0);score+=.00000015*v*v;}return {l,w,errors,score};}
 let params=copy(local),best=solve(params),initial=best.errors.slice();
 function consider(candidate){let n=solve(candidate);if(n.errors.some((e,i)=>goals[i].support&&e>Math.max(.008,initial[i]+.003)))return false;if(n.score+1e-10<best.score){params=candidate;best=n;return true}return false;}
 if(assist&&best.errors.some((e,i)=>!goals[i].support&&e>.0015)){
  for(let step of [1,.5,.25]){
   if(rootEnabled){let d=[0,0,0],n=0;for(let g of goals.filter(g=>g.fullBody)){d=V.add(d,V.sub(g.target,best.w.pos[g.joint]));n++}if(n){d=V.mul(d,step/n);for(const delta of [d,...[0,1,2].flatMap(i=>[-1,1].map(sign=>[0,1,2].map(k=>k===i?sign*.08*step:0)))]){let c=copy(params),offset=V.sub(V.add(c.pos,delta),origin),len=V.len(offset);if(len>cap)offset=V.mul(offset,cap/len);c.pos=V.add(origin,offset);consider(c);}}}
   if(best.errors.every(e=>e<.0015))break;
   for(const j of shared)for(let i of [0,2,1])for(let sign of [-1,1]){let c=copy(params),r=c.rot[j]||(c.rot[j]=[0,0,0]),lim=jointLimit(j,'xyz'[i]),rest=local.rot[j]?.[i]||0,range=22*Math.max(...goals.filter(g=>g.assist).map(g=>g.u||1));r[i]=clamp(r[i]+sign*10*step,Math.max(lim[0],rest-range),Math.min(lim[1],rest+range));consider(c);}
   if(best.errors.every(e=>e<.0015))break;
  }
 }
 const changed={};for(let [j,v] of Object.entries(best.l.rot)){let b=local.rot[j]||[0,0,0];if(v.some((x,i)=>Math.abs(x-b[i])>1e-10)){local.rot[j]=v;changed[j]=v;}}local.pos=best.l.pos;return changed;
}
export function evalPose(p,id,t,stack=new Set()){let l=evalLocal(p,id,t);if(l){footLock(p,id,t,l);if(!stack.has(id)){let next=new Set(stack);next.add(id);livePinLock(p,id,t,l,next)}holdLayer(p,id,t,l);(_poseFilter||handOnProp)(p,id,t,l);if(p.studio?.locks)lockHold(p,id,t,l)}return l}
// Lowest point of the body (sole/head/hands) for auto-grounding. Returns y of the lowest surface.
// RC20 Xbot: heel sole is XBOT_ANKLE below the ankle; toe bones sit on the sole itself.
const TOE_SOLE=Math.max(0,XBOT_ANKLE+XBOT_RIG.find(r=>r[0]==='L_toe2_0')[2][1]);
const MARGIN={head:.09,L_ankle:XBOT_ANKLE,R_ankle:XBOT_ANKLE,L_toe2_1:TOE_SOLE,R_toe2_1:TOE_SOLE,hips:.06,spine:.06,chest:.12,L_wrist:.05,R_wrist:.05,L_knee:.04,R_knee:.04,L_elbow:.04,R_elbow:.04,L_shoulder:.05,R_shoulder:.05,neck:.04};
export function lowestPoint(w){let m=Infinity;for(let j in MARGIN)m=Math.min(m,w.pos[j][1]-bodyMargin(j,MARGIN[j],w));return m}

// ======================= v0.13: automatic motion check (report for AI self-repair) =======================
const ZERO3=[0,0,0];
export function checkMotion(p,{step}={}){let issues=[],fps=p.fps,dt=step||1/fps,n=Math.floor(p.duration/dt+1e-9),add=(sev,code,o)=>issues.push({severity:sev,code,...o});
 let runs=new Map(),open=(key,t,o)=>{let r=runs.get(key);if(r&&Math.abs(r.to-(t-dt))<1e-6){r.to=t;r.peak=Math.max(r.peak,o.peak??0);return}if(r)flush(key);runs.set(key,{from:t,to:t,peak:o.peak??0,...o})},flush=key=>{let r=runs.get(key);runs.delete(key);if(!r)return;let {sev,code,from,to,peak,min,...rest}=r;if(to-from+dt<(min||0))return;add(sev,code,{from:+from.toFixed(3),to:+to.toFixed(3),peak:+peak.toFixed(3),...rest})};
 let prev=new Map(),lockCache=new Map();
 const terr=hasTerrain(p),lockedAnklePos=(cid,start,side,ah)=>{let k=cid+'|'+start,w=lockCache.get(k);if(!w){w=fk(evalLocal(p,cid,start));lockCache.set(k,w)}let a=w.pos[side+'_ankle'];return [a[0],lockSnapY(p,start,w,side,ah),a[2]]};
 for(let i=0;i<=n;i++){let t=i*dt,ws={};for(let c of p.characters){let l=evalPose(p,c.id,t);if(!l)continue;let w=fk(l);ws[c.id]=w;let e=actorTracks(p,c.id),pv=prev.get(c.id),sc=l.bodyScale||1,ah=ankleHeight(l);
  let low=Infinity,lowJ='';for(let j of BODY_JOINTS){let y=w.pos[j][1]-bodyMargin(j,MARGIN[j]??.03,w);if(y<low){low=y;lowJ=j}}
  if(low<-.03*sc)open(c.id+'|pen',t,{sev:'error',code:'GROUND_PENETRATION',actor:c.id,joint:lowJ,peak:-low,message:`${c.id}: ${lowJ} xuyên sàn`,fix:'Nâng track $root y, hoặc giảm gập hông/gối; dùng pose có ground=true'});else flush(c.id+'|pen');
  for(let s of ['L','R']){let a=w.pos[s+'_ankle'],st=e.contacts[s]?contactAt(e.contacts[s].keys,t):null;
   if(pv&&!e.contacts[s]&&a[1]<ah+.02*sc&&pv.pos[s+'_ankle'][1]<ah+.02*sc){let sp=Math.hypot(a[0]-pv.pos[s+'_ankle'][0],a[2]-pv.pos[s+'_ankle'][2])/dt;if(sp>.3*Math.min(1,sc))open(c.id+'|slide'+s,t,{sev:'warning',code:'FOOT_SLIDE',actor:c.id,joint:s+'_foot',peak:sp,min:.15,message:`${c.id}: chân ${s} trượt trên sàn`,fix:`Thêm contact {"actor":"${c.id}","joint":"${s}_foot","axis":"contact"} = 1 khi chân chạm đất, 0 khi nhấc`});else flush(c.id+'|slide'+s)}else flush(c.id+'|slide'+s)
   if(st&&st.on){let lk=lockedAnklePos(c.id,st.start,s,ah),gy=a[1]-lk[1],gap=Math.max(Math.hypot(lk[0]-a[0],lk[2]-a[2]),gy>.085*sc?gy-.085*sc:0,gy<-.01*sc?-gy:0);if(gap>.03*sc)open(c.id+'|reach'+s,t,{sev:'warning',code:'FOOT_LOCK_STRETCH',actor:c.id,joint:s+'_foot',peak:gap,message:`${c.id}: chân ${s} đang khoá nhưng không với tới (thân đi quá xa)`,fix:'Giảm quãng di chuyển $root trong lúc chân khoá, hoặc đặt contact=0 sớm hơn'});else flush(c.id+'|reach'+s)}else flush(c.id+'|reach'+s)}
  let feetY=Math.min(w.pos.L_ankle[1]-(terr?footGround(p,t,w,'L'):0),w.pos.R_ankle[1]-(terr?footGround(p,t,w,'R'):0));if(feetY>ah+.15*sc)open(c.id+'|air',t,{sev:'info',code:'AIRBORNE',actor:c.id,peak:feetY-ah,min:.9,message:`${c.id}: lơ lửng trên không lâu`,fix:'Nếu không phải bay/nhảy, hạ $root y'});else flush(c.id+'|air');
  if(pv)for(let j of BODY_JOINTS){let a=l.rot[j]||ZERO3,b=pv.rot[j]||ZERO3;for(let k=0;k<3;k++){let sp=Math.abs(a[k]-b[k])/dt;if(sp>2800)open(c.id+'|spd|'+j+k,t,{sev:'warning',code:'JOINT_SPEED',actor:c.id,joint:j,axis:'xyz'[k],peak:sp,message:`${c.id}: ${j}.${'xyz'[k]} quay quá nhanh (${Math.round(sp)}°/s) – giật hoặc lật góc`,fix:'Thêm key trung gian, tránh nhảy >180° giữa 2 key (dùng góc liên tục, ví dụ 190 thay vì -170)'});else flush(c.id+'|spd|'+j+k)}}
  for(let s of ['L','R']){let k=l.rot[s+'_knee']||ZERO3,el=l.rot[s+'_elbow']||ZERO3;if(k[0]<-12)open(c.id+'|hyper'+s,t,{sev:'warning',code:'KNEE_HYPEREXTENSION',actor:c.id,joint:s+'_knee',peak:-k[0],message:`${c.id}: gối ${s} gập ngược ${Math.round(k[0])}°`,fix:'Gối chỉ gập dương (x>0): sửa key gối hoặc giảm quãng di chuyển khi chân khoá'});else flush(c.id+'|hyper'+s);if(el[0]>15)open(c.id+'|elb'+s,t,{sev:'warning',code:'ELBOW_HYPEREXTENSION',actor:c.id,joint:s+'_elbow',peak:el[0],message:`${c.id}: khuỷu ${s} gập ngược`,fix:'Khuỷu chỉ gập âm (x<0)'});else flush(c.id+'|elb'+s)
   let ct=e.contacts[s]?contactAt(e.contacts[s].keys,t):null;if(pv&&ct&&!ct.on&&t-ct.release>FOOT_BLEND){let a=w.pos[s+'_ankle'],b=pv.pos[s+'_ankle'],sp=Math.hypot(a[0]-b[0],a[2]-b[2])/dt;if(a[1]<ah+.02*sc&&sp>.5*Math.min(1,sc))open(c.id+'|scuff'+s,t,{sev:'warning',code:'FOOT_SCUFF',actor:c.id,joint:s+'_foot',peak:sp,min:.1,message:`${c.id}: chân ${s} đang nhấc nhưng cạ sát sàn`,fix:'Gập gối/háng chân bước nhiều hơn giữa bước, hoặc đặt contact=1 nếu chân thật sự chạm đất'});else flush(c.id+'|scuff'+s)}else flush(c.id+'|scuff'+s)}
  prev.set(c.id,{pos:w.pos,rot:l.rot})}
  let ids=Object.keys(ws);for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){let sa=ws[ids[a]].bodyScale||1,sb=ws[ids[b]].bodyScale||1,hit=limbHit(ws[ids[a]].pos,ws[ids[b]].pos,sa,sb),key=ids[a]+'|'+ids[b]+'|limb',ok=(p.intendedContacts||[]).some(ic=>t>=ic.from-1e-9&&t<=ic.to+1e-9&&(!ic.actors||(ic.actors.includes(ids[a])&&ic.actors.includes(ids[b]))));
   if(hit.d<-.01)open(key,t,{sev:ok?'info':'warning',code:ok?'INTENDED_CONTACT':'LIMB_COLLISION',actor:ids[a],other:ids[b],joint:hit.A+' ↔ '+hit.B,peak:-hit.d,message:ok?`${ids[a]}–${ids[b]}: chạm theo ý đồ (${hit.A} ↔ ${hit.B})`:`${ids[a]} xuyên ${ids[b]}: ${hit.A} ↔ ${hit.B}`,fix:ok?'—':'Giãn khoảng cách/đổi hướng; nếu là đòn trúng có chủ đích thì thêm intendedContacts {from,to,actors}'});else flush(key);let A=ws[ids[a]].pos.hips,B=ws[ids[b]].pos.hips,d=Math.hypot(A[0]-B[0],A[2]-B[2]),minDist=.16*(sa+sb);let k2=ids[a]+'|'+ids[b]+'|ov';if(d<minDist)open(k2,t,{sev:'warning',code:'ACTOR_OVERLAP',actor:ids[a],other:ids[b],peak:minDist-d,message:`${ids[a]} và ${ids[b]} chồng lên nhau`,fix:`Giãn khoảng cách $root x/z ≥ ${(minDist*1.25).toFixed(2)}m`});else flush(k2)}}
 for(let k of [...runs.keys()])flush(k);
 (p.objects||[]).forEach((o,i)=>{let moving=p.tracks.some(t=>t.actor==='@object:'+i&&(t.axis==='attach'||t.keys.length>1));if(!moving)return;let run=null,flushP=()=>{if(run){add('warning','PROP_UNDER_FLOOR',{actor:'@object:'+i,joint:objectName(o,i),from:+run.from.toFixed(3),to:+run.to.toFixed(3),peak:+run.peak.toFixed(3),message:`"${objectName(o,i)}" xuyên xuống sàn`,fix:'Nâng py (tâm khối = độ cao + nửa kích thước) hoặc xoay khối nằm trên sàn'});run=null}};
  for(let k=0;k<=n;k++){let t=k*dt,low=propLowest(propTransform(p,i,t));if(low<-.02){if(run&&Math.abs(run.to-(t-dt))<1e-6){run.to=t;run.peak=Math.max(run.peak,-low)}else{flushP();run={from:t,to:t,peak:-low}}}else flushP()}flushP()});
 for(let t of p.tracks){if(isPresetTrack(t)||isContactTrack(t)||t.joint==='$root'||!Array.isArray(t.keys))continue;for(let i=1;i<t.keys.length;i++){let d=Math.abs(t.keys[i][1]-t.keys[i-1][1]);if(d>200)add('warning','ROTATION_FLIP',{actor:t.actor,joint:t.joint,axis:t.axis,from:t.keys[i-1][0],to:t.keys[i][0],peak:d,message:`${t.actor}: ${t.joint}.${t.axis} đổi ${Math.round(d)}° giữa 2 key`,fix:'Kiểm tra lật góc ±360°; chia nhỏ chuyển động'})}}
 issues.sort((a,b)=>(a.from??0)-(b.from??0));return issues}
export const SEG=[['hips','spine',.13],['spine','chest',.13],['chest','neck',.12],['neck','head',.05],['head','head',.12],...['L','R'].flatMap(s=>[[s+'_shoulder',s+'_elbow',.045],[s+'_elbow',s+'_wrist',.04],[s+'_hip',s+'_knee',.06],[s+'_knee',s+'_ankle',.05],[s+'_ankle',s+'_toe2_0',.045]])];
const SEG_LABELS=SEG.map(([p,q])=>p+'→'+q);
export function segDist(p1,q1,p2,q2){
 let d1x=q1[0]-p1[0],d1y=q1[1]-p1[1],d1z=q1[2]-p1[2],d2x=q2[0]-p2[0],d2y=q2[1]-p2[1],d2z=q2[2]-p2[2],rx=p1[0]-p2[0],ry=p1[1]-p2[1],rz=p1[2]-p2[2];
 let a=d1x*d1x+d1y*d1y+d1z*d1z,e=d2x*d2x+d2y*d2y+d2z*d2z,f=d2x*rx+d2y*ry+d2z*rz,s=0,t=0;
 if(a<1e-9&&e<1e-9)return Math.hypot(rx,ry,rz);
 if(a<1e-9)t=Math.min(1,Math.max(0,f/e));
 else{let c=d1x*rx+d1y*ry+d1z*rz;if(e<1e-9)s=Math.min(1,Math.max(0,-c/a));else{let b=d1x*d2x+d1y*d2y+d1z*d2z,den=a*e-b*b;s=den>1e-12?Math.min(1,Math.max(0,(b*f-c*e)/den)):0;t=(b*s+f)/e;if(t<0){t=0;s=Math.min(1,Math.max(0,-c/a))}else if(t>1){t=1;s=Math.min(1,Math.max(0,(b-c)/a))}}}
 return Math.hypot((p1[0]+d1x*s)-(p2[0]+d2x*t),(p1[1]+d1y*s)-(p2[1]+d2y*t),(p1[2]+d1z*s)-(p2[2]+d2z*t))}
// Closest approach between two bodies (capsule model). d<0 = interpenetration depth.
// sa/sb = bodyScale of each body: capsule radii are authored for scale 1.
const _ap=new Array(SEG.length),_aq=new Array(SEG.length),_ar=new Float64Array(SEG.length),_bp=new Array(SEG.length),_bq=new Array(SEG.length),_br=new Float64Array(SEG.length);
export function limbHit(A,B,sa=1,sb=1){
 let n=SEG.length;for(let i=0;i<n;i++){let s=SEG[i];_ap[i]=A[s[0]];_aq[i]=A[s[1]];_ar[i]=s[2]*sa;_bp[i]=B[s[0]];_bq[i]=B[s[1]];_br[i]=s[2]*sb}
 let bestD=9,bestA='',bestB='';
 for(let i=0;i<n;i++){let p1=_ap[i],q1=_aq[i],r1=_ar[i];for(let j=0;j<n;j++){let d=segDist(p1,q1,_bp[j],_bq[j])-r1-_br[j];if(d<bestD){bestD=d;bestA=SEG_LABELS[i];bestB=SEG_LABELS[j]}}}
 return bestA?{d:bestD,A:bestA,B:bestB}:{d:9}}
export function fullReport(p){let v=validate(p),issues=v.errors.length?[]:checkMotion(p);return {schemaVersion:SCHEMA_VERSION,app:APP_VERSION,summary:{errors:v.errors.length+issues.filter(i=>i.severity==='error').length,warnings:v.warnings.length+issues.filter(i=>i.severity==='warning').length,info:issues.filter(i=>i.severity==='info').length},validation:v,motion:issues,howToFix:'Sửa JSON theo trường fix của từng mục, rồi chạy lại: node ams-cli.mjs check project.json'}}

// ======================= v0.19: props held by characters =======================
// Track {actor:"@object:i", joint:"$root", axis:"attach", keys:[[t,{to:"A",joint:"R_wrist",offset:[x,y,z],rot:[x,y,z]}],[t2,null]]}
// offset = position in the joint's local frame (m), rot = Euler XYZ (deg) relative to the joint. null = free (uses px..rz tracks).
export const isAttachTrack=t=>t.axis==='attach'&&/^@object:\d+$/.test(t.actor);
export function attachAt(p,i,t){let tr=p.tracks.find(x=>x.actor==='@object:'+i&&x.axis==='attach');if(!tr||!tr.keys.length||t<tr.keys[0][0]-1e-9)return null;let v=null,from=0;for(let k of tr.keys){if(k[0]>t+1e-9)break;v=k[1];from=k[0]}return v&&v.to?{...v,from}:null}
// Trạng thái chuyển động của các phụ kiện trên một nhân vật tại thời điểm t:
// { [uid]: { pos:[dx,dy,dz] (m), rot:[rx,ry,rz] (°), scale:[sx,sy,sz], bones:{ [boneId]:[rx,ry,rz] (°) } } }
export function evalAccessories(p,id,t){let e=actorTracks(p,id),out=null;
 for(let i=0;i<e.tracks.length;i++){let tr=e.tracks[i];if(!tr.joint?.startsWith('acc:')||!tr.keys?.length)continue;
  let aj=parseAccJoint(tr.joint);if(!aj)continue;if(!out)out={};
  let st=out[aj.uid]||(out[aj.uid]={pos:[0,0,0],rot:[0,0,0],scale:[1,1,1],bones:{}});
  let v=sample(tr.keys,t);
  if(aj.bone){let ai=AX_IDX[tr.axis];if(ai!==undefined)(st.bones[aj.bone]||(st.bones[aj.bone]=[0,0,0]))[ai]=v}
  else if(AX_IDX[tr.axis]!==undefined)st.rot[AX_IDX[tr.axis]]=v;
  else if(tr.axis[0]==='p')st.pos[AX_IDX[tr.axis[1]]]=v;
  else if(tr.axis[0]==='s')st.scale[AX_IDX[tr.axis[1]]]=v;}
 return out}
// Góc xoay Euler XYZ (độ) của từng đốt xương trên vật thể i tại thời điểm t: { [boneId]: [rx,ry,rz] }
export function evalObjectBones(p,i,t){let o=p?.objects?.[i];if(!o?.bones?.length)return null;let prefix='@object:'+i,out=null;
 for(let tr of p.tracks){if(tr.actor!==prefix||tr.joint==='$root'||!tr.keys?.length)continue;let ai=AX_IDX[tr.axis];if(ai===undefined)continue;
  if(!out)out={};(out[tr.joint]||(out[tr.joint]=[0,0,0]))[ai]=sample(tr.keys,t)}
 return out}
// World transform of prop i at time t (attachments follow the holder's joint, including foot lock).
// RC21.149 · Dây đu: lắc theo người đang đu, buông tay rồi còn lắc dư và tắt dần. Góc lắc nằm trong ghi chú của đoạn đi (gait.ropes: {name, yaw, th:[[u, độ]…]}),
// không ghi key nào vào dây: xoá hay dựng lại lối đi thì dây tự đứng yên lại.
export function ropeSwing(p,i,t,pos,q,size){let o=p.objects?.[i];if(o?.shape!=='rope')return null;let name=objectName(o,i),best=null;for(let n of p.notes||[])for(let r of n.gait?.ropes||[])if(r.name===name&&r.th?.length>1&&n.until>n.t){let at=u=>n.t+u*(n.until-n.t),a=at(r.th[0][0]);if(t>a&&(!best||a>best.a))best={a,r,at}}if(!best)return null;
 let {r,at}=best,T=r.th,end=at(T.at(-1)[0]),len=Math.abs(size[1]),deg;if(t<=end){let k=1;while(k<T.length-1&&at(T[k][0])<t)k++;let a=at(T[k-1][0]),b=at(T[k][0]);deg=T[k-1][1]+(T[k][1]-T[k-1][1])*(b>a?Math.min(1,(t-a)/(b-a)):1)}else{let s=t-end;if(s>14)return null;let w=Math.sqrt(14.7/Math.max(.3,len)),a=T.at(-1)[1],v=(a-T.at(-2)[1])/Math.max(1e-3,end-at(T.at(-2)[0])),d=1/2.4;deg=Math.exp(-s*d)*(a*Math.cos(w*s)+(v+a*d)/w*Math.sin(w*s))}
 let y=(r.yaw||0)*R,h=-deg*R/2,qs=Q.mul([Math.cos(y)*Math.sin(h),0,-Math.sin(y)*Math.sin(h),Math.cos(h)],q),top=V.add(pos,Q.rot(q,[0,size[1]/2,0]));return {pos:V.sub(top,Q.rot(qs,[0,size[1]/2,0])),q:qs,deg}}
export function propTransform(p,i,t,stack=new Set(),still=false){let o=p.objects[i],tr=ax=>p.tracks.find(x=>x.actor==='@object:'+i&&x.joint==='$root'&&x.axis===ax),val=(ax,d)=>{let k=tr(ax);return k&&k.keys.length?sample(k.keys,t):d};
 let pos=[0,1,2].map(k=>val('p'+'xyz'[k],o.position[k])),rotDeg=[0,1,2].map(k=>val('r'+'xyz'[k],0)),size=[0,1,2].map(k=>val('s'+'xyz'[k],o.size[k])),q=Q.euler(...rotDeg.map(v=>v*R)),held=attachAt(p,i,t);
 if(held&&p.characters.some(c=>c.id===held.to)){let w=fk(evalPose(p,held.to,t,stack)),jp=w.pos[held.joint],jq=w.q[held.joint];if(jp){pos=V.add(jp,Q.rot(jq,held.offset));q=Q.mul(jq,Q.euler(...held.rot.map(v=>v*R)));rotDeg=Q.toEuler(q).map(v=>v/R)}}
 if(!still&&!held&&o.shape==='rope'){let r=ropeSwing(p,i,t,pos,q,size);if(r){pos=r.pos;q=r.q;rotDeg=Q.toEuler(q).map(v=>v/R)}}
 if(_propFilter&&!held){let d=_propFilter(p,i,t,{pos,q,size});if(d)pos=V.add(pos,d)}/* RC21.112 · chống xuyên vật thể (collide.js) */
 let bones=o?.bones?.length?evalObjectBones(p,i,t):undefined;
 return bones!==undefined?{pos,rotDeg,q,size,held,bones}:{pos,rotDeg,q,size,held}}
// Lowest point of a (rotated) prop box
export function propLowest(tf){let m=Infinity;for(let a of [-1,1])for(let b of [-1,1])for(let c of [-1,1]){let v=Q.rot(tf.q,[a*tf.size[0]/2,b*tf.size[1]/2,c*tf.size[2]/2]);m=Math.min(m,tf.pos[1]+v[1])}return m}
// RC21.110 · bộ lọc tư thế sau cùng (collide.js đăng ký: chống xuyên). Không đăng ký → evalPose y như cũ.
let _poseFilter=null;export function setPoseFilter(fn){_poseFilter=fn}
let _propFilter=null;export function setPropFilter(fn){_propFilter=fn}
