import {XBOT_RIG,XBOT_ANKLE} from './xbot-anatomy.js';
const offsets=Object.fromEntries(XBOT_RIG.map(([n,,v])=>[n,v]));
// Shared mannequin anatomy. All factors are dimensionless; existing projects default to 1.
export const BODY_FIELDS={torso:'Chiều dài thân',shoulders:'Bề rộng vai',pelvis:'Bề rộng hông',neck:'Chiều dài cổ',head:'Kích thước đầu',upperArm:'Bắp tay',forearm:'Cẳng tay',hand:'Bàn tay',fingers:'Ngón tay',thigh:'Đùi',shin:'Cẳng chân',foot:'Bàn chân',toes:'Ngón chân'};
export const BODY_KEYS=Object.keys(BODY_FIELDS);
export const BODY_MIN=.5,BODY_MAX=1.5;
export const BODY_PRESETS={
 standard:{label:'Chuẩn 100%',values:{}},
 heroic:{label:'Heroic · vai rộng chân dài',values:{shoulders:1.18,torso:1.04,pelvis:.94,thigh:1.1,shin:1.1,upperArm:1.06,head:.92}},
 anime:{label:'Anime · mảnh cao',values:{head:1.08,neck:1.08,torso:.95,shoulders:.94,pelvis:.94,thigh:1.14,shin:1.16,upperArm:1.05,forearm:1.05}},
 chibi:{label:'Chibi · đầu lớn',values:{head:1.45,torso:.82,shoulders:.85,pelvis:.88,upperArm:.78,forearm:.78,thigh:.75,shin:.75,hand:1.1,foot:1.1}},
 tank:{label:'Đô con · nặng ký',values:{shoulders:1.32,torso:1.1,pelvis:1.16,neck:1.12,head:.9,upperArm:1.22,forearm:1.18,hand:1.12,thigh:1.15,shin:1.05,foot:1.08}}
};
export function validBody(p){return p==null||typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([k,v])=>Object.hasOwn(BODY_FIELDS,k)&&Number.isFinite(v)&&v>=BODY_MIN&&v<=BODY_MAX)}
export function bodyValues(p){return Object.fromEntries(BODY_KEYS.map(k=>[k,p?.[k]??1]))}
const KNEE_Y=Math.abs(offsets.L_knee[1]),ANKLE_Y=Math.abs(offsets.L_ankle[1]);
const RULE=Object.fromEntries(XBOT_RIG.map(([n])=>[n,
 n==='hips'?1:n==='spine'||n==='chest'||n==='neck'?2:n==='head'?3:/_(clavicle|shoulder)$/.test(n)?4:
 n.endsWith('_hip')?5:n.endsWith('_elbow')?6:/_(forearm|wrist)$/.test(n)?7:n.endsWith('_knee')?8:n.endsWith('_ankle')?9:
 /_finger\d_0$/.test(n)?10:/_finger\d_\d$/.test(n)?11:/_toe\d_0$/.test(n)?12:/_toe\d_\d$/.test(n)?13:0]));
export function bodyOffset(n,off,p){if(!p)return [off[0],off[1],off[2]];let [x,y,z]=off,r=RULE[n];
 if(r===undefined){if(/_finger\d_0$/.test(n))r=10;else if(/_finger\d_\d$/.test(n))r=11;else if(/_toe\d_0$/.test(n))r=12;else if(/_toe\d_\d$/.test(n))r=13;else r=0}
 switch(r){
  case 1:y+=KNEE_Y*((p.thigh??1)-1)+ANKLE_Y*((p.shin??1)-1)+XBOT_ANKLE*((p.foot??1)-1);break;
  case 2:{let t=p.torso??1;y*=t;z*=t;break}
  case 3:{let t=p.neck??1;y*=t;z*=t;break}
  case 4:x*=p.shoulders??1;y*=p.torso??1;break;
  case 5:x*=p.pelvis??1;break;
  case 6:y*=p.upperArm??1;break;
  case 7:y*=p.forearm??1;break;
  case 8:y*=p.thigh??1;break;
  case 9:y*=p.shin??1;break;
  case 10:{let t=p.hand??1;x*=t;y*=t;z*=t;break}
  case 11:{let t=p.fingers??1;x*=t;y*=t;z*=t;break}
  case 12:{let t=p.foot??1;x*=t;y*=t;z*=t;break}
  case 13:{let t=p.toes??1;x*=t;y*=t;z*=t;break}
 }return [x,y,z]}
const RAW_OFFSETS=XBOT_RIG.map(([,,o])=>o),rigOffCache=new WeakMap();
export function rigBodyOffsets(p){if(!p||typeof p!=='object')return RAW_OFFSETS;let c=rigOffCache.get(p);
 if(c){let ok=true;for(let i=0;i<BODY_KEYS.length;i++)if((p[BODY_KEYS[i]]??1)!==c.sig[i]){ok=false;break}if(ok)return c.offs}
 let sig=BODY_KEYS.map(k=>p[k]??1),neutral=sig.every(v=>v===1),offs=neutral?RAW_OFFSETS:XBOT_RIG.map(([n,,o])=>bodyOffset(n,o,p));
 rigOffCache.set(p,{sig,offs});return offs}
// Approximate standing height in meters for UI readout (1.792 m at neutral Xbot scale 1).
const PELVIS_RISE=offsets.hips[1]-XBOT_ANKLE-ANKLE_Y-KNEE_Y,TORSO_Y=offsets.spine[1]+offsets.chest[1]+offsets.neck[1],NECK_Y=offsets.head[1],HEAD_CROWN=1.792-offsets.hips[1]-TORSO_Y-NECK_Y;
export function estimateHeightM(scale=1,p){let f=k=>p?.[k]??1;return (scale||1)*(XBOT_ANKLE*f('foot')+ANKLE_Y*f('shin')+KNEE_Y*f('thigh')+PELVIS_RISE+TORSO_Y*f('torso')+NECK_Y*f('neck')+HEAD_CROWN*f('head'))}
export function bodyShape(j,center,size,p){let f=k=>p?.[k]??1,scale=j==='head'?[f('head'),f('head'),f('head')]:j==='chest'?[f('shoulders'),f('torso'),1]:j.endsWith('_wrist')?[f('hand'),f('hand'),f('hand')]:j.endsWith('_ankle')?[f('foot'),1,f('foot')]:[1,1,1];return {center:center.map((v,i)=>v*scale[i]),size:size.map((v,i)=>v*scale[i])}}
export function bodyMargin(j,value,spec){let p=spec?.bodyProportions;return value*(spec?.bodyScale||1)*(j==='head'?(p?.head??1):j.endsWith('_wrist')?(p?.hand??1):/_(ankle|toe\d_\d)$/.test(j)?(p?.foot??1):1)}
