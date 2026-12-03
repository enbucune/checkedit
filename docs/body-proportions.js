import {XBOT_RIG,XBOT_ANKLE} from './xbot-anatomy.js';
const offsets=Object.fromEntries(XBOT_RIG.map(([n,,v])=>[n,v]));
// Shared mannequin anatomy. All factors are dimensionless; existing projects default to 1.
export const BODY_FIELDS={torso:'Chiều dài thân',shoulders:'Bề rộng vai',pelvis:'Bề rộng hông',neck:'Chiều dài cổ',head:'Kích thước đầu',upperArm:'Bắp tay',forearm:'Cẳng tay',hand:'Bàn tay',fingers:'Ngón tay',thigh:'Đùi',shin:'Cẳng chân',foot:'Bàn chân',toes:'Ngón chân'};
export const BODY_MIN=.5,BODY_MAX=1.5;
export function validBody(p){return p==null||typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>Object.hasOwn(BODY_FIELDS,k)&&Number.isFinite(v)&&v>=BODY_MIN&&v<=BODY_MAX)}
export function bodyValues(p){return Object.fromEntries(Object.keys(BODY_FIELDS).map(k=>[k,p?.[k]??1]))}
export function bodyOffset(n,off,p){if(!p)return off.slice();const f=k=>p[k]??1;let [x,y,z]=off;
 if(n==='hips')y+=Math.abs(offsets.L_knee[1])*(f('thigh')-1)+Math.abs(offsets.L_ankle[1])*(f('shin')-1)+XBOT_ANKLE*(f('foot')-1);
 else if(n==='spine'||n==='chest'||n==='neck'){y*=f('torso');z*=f('torso')}else if(n==='head'){y*=f('neck');z*=f('neck')}
 else if(/_(clavicle|shoulder)$/.test(n)){x*=f('shoulders');y*=f('torso')}
 else if(n.endsWith('_hip'))x*=f('pelvis');else if(n.endsWith('_elbow'))y*=f('upperArm');else if(/_(forearm|wrist)$/.test(n))y*=f('forearm');
 else if(n.endsWith('_knee'))y*=f('thigh');else if(n.endsWith('_ankle'))y*=f('shin');
 else if(/_finger\d_0$/.test(n)){x*=f('hand');y*=f('hand');z*=f('hand')}else if(/_finger\d_\d$/.test(n)){x*=f('fingers');y*=f('fingers');z*=f('fingers')}
 else if(/_toe\d_0$/.test(n)){x*=f('foot');y*=f('foot');z*=f('foot')}else if(/_toe\d_\d$/.test(n)){x*=f('toes');y*=f('toes');z*=f('toes')}return [x,y,z]}
export function bodyShape(j,center,size,p){let f=k=>p?.[k]??1,scale=j==='head'?[f('head'),f('head'),f('head')]:j==='chest'?[f('shoulders'),f('torso'),1]:j.endsWith('_wrist')?[f('hand'),f('hand'),f('hand')]:j.endsWith('_ankle')?[f('foot'),1,f('foot')]:[1,1,1];return {center:center.map((v,i)=>v*scale[i]),size:size.map((v,i)=>v*scale[i])}}
export function bodyMargin(j,value,spec){let p=spec?.bodyProportions;return value*(spec?.bodyScale||1)*(j==='head'?(p?.head??1):j.endsWith('_wrist')?(p?.hand??1):/_(ankle|toe\d_\d)$/.test(j)?(p?.foot??1):1)}
