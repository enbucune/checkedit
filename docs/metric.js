import {bodyOffset,bodyShape} from './body-proportions.js';
// Metric inspection of the existing mannequin geometry; dimensions in centimetres.
// RC21.6: every prop/structure also carries a display + input unit (mm, cm, m). The JSON always stores METRES;
// `unit` only says how the numbers are shown and typed (a phone in mm, a sword in cm, a wall in m).
import {RIG,fk,evalPose,Q,V,propTransform,propLowest,objectName} from './core.js';
export const UNITS=Object.freeze(['mm','cm','m']);
export const UNIT_META=Object.freeze({mm:{label:'mm · Milimét',factor:1000,step:1,fine:.5,decimals:0},cm:{label:'cm · Centimét',factor:100,step:.5,fine:.1,decimals:1},m:{label:'m · Mét',factor:1,step:.01,fine:.005,decimals:3}});
export const isValidUnit=u=>u==='mm'||u==='cm'||u==='m';
const SCENERY=new Set(['floor','wall','tree','house','box','bar','rope']);
// unit an object gets when none is stored: scenery / terrain / anything ≥ 2 m → m, a phone → mm, the rest → cm
export function defaultObjectUnit(o){if(isValidUnit(o?.unit))return o.unit;if(o?.terrain||o?.structure||SCENERY.has(o?.shape))return 'm';if(o?.shape==='phone')return 'mm';if(Array.isArray(o?.size)&&Math.max(...o.size.map(v=>Math.abs(+v||0)))>=2)return 'm';return 'cm'}
export const objectUnit=o=>defaultObjectUnit(o);
const factor=u=>(UNIT_META[u]||UNIT_META.cm).factor;
export const metersToUnit=(v,u='cm')=>Array.isArray(v)?v.map(x=>x*factor(u)):v*factor(u);
export const unitToMeters=(v,u='cm')=>Array.isArray(v)?v.map(x=>x/factor(u)):v/factor(u);
const clean=(v,d)=>{if(!Number.isFinite(v))return '0';const r=+v.toFixed(d);return Object.is(r,-0)?'0':String(r)};
export function formatScalar(m,u='cm',{withUnit=true}={}){u=isValidUnit(u)?u:'cm';const s=clean(m*factor(u),UNIT_META[u].decimals);return withUnit?`${s} ${u}`:s}
export function formatDimensions(size,u='cm',{withUnit=true}={}){u=isValidUnit(u)?u:'cm';return (size||[0,0,0]).map(v=>clean(Math.abs(v)*factor(u),UNIT_META[u].decimals)).join('×')+(withUnit?' '+u:'')}
// measurements of prop i at time t, in metres and in the object's own unit
export function objectMetrics(p,i,t=0){const o=p?.objects?.[i];if(!o)return null;const f=propTransform(p,i,t),u=objectUnit(o),bot=propLowest(f);
 let top=-Infinity;for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])top=Math.max(top,f.pos[1]+Q.rot(f.q,[a*f.size[0]/2,b*f.size[1]/2,c*f.size[2]/2])[1]);
 return {index:i,name:objectName(o,i),shape:o.shape||'box',unit:u,sizeM:f.size.slice(),sizeInUnit:metersToUnit(f.size,u),positionM:f.pos.slice(),positionInUnit:metersToUnit(f.pos,u),rotationDeg:f.rotDeg,
  bottomM:bot,topM:top,footprintM2:+Math.abs(f.size[0]*f.size[2]).toFixed(4),dimensionsText:formatDimensions(f.size,u),heldBy:f.held?`${f.held.to}/${f.held.joint}`:null}}
export const toCm=v=>v.map(x=>x*100);
export function toMeters(v){if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('Expected three finite centimetre values');return v.map(x=>x/100)}
export const DEFAULT_FLOOR_CM=[1200,1,1200];
export function floorSize(p){return p.floorSizeCm||DEFAULT_FLOOR_CM.slice()}
const box=(joint,center,size)=>({joint,center,size});
function parts(w,c){let a=[],scale=c.bodyScale||1;const shape=(j,center,size)=>{let b=bodyShape(j,center,size,c.bodyProportions);return box(j,V.mul(b.center,scale),V.mul(b.size,scale))};for(const [j,parent,o] of RIG){let off=V.mul(bodyOffset(j,o,c.bodyProportions),scale),r=(/_(finger|toe)/.test(j)? .009 : .035)*scale;a.push(box(j,[0,0,0],[2*r,2*r,2*r]));if(parent&&!/_(finger|toe)\d+_0$/.test(j)){let l=V.len(off);if(l){let q=Q.fromUnit([0,1,0],V.norm(off));a.push({...box(parent,V.mul(off,.5),[r*1.4,l,r*1.4]),rotation:q,name:j+' segment'})}}}a.push(shape('head',[0,.06,0],[.22,.28,.20]),shape('chest',[0,-.08,0],[.32,.25,.15]));for(const s of ['L','R'])a.push(shape(s+'_wrist',[0,-.045,0],[.09,.10,.035]),shape(s+'_ankle',[0,-.025,.07],[.11,.06,.19]));return a.map((b,i)=>({name:b.name||b.joint+' '+i,joint:b.joint,center:V.add(w.pos[b.joint],Q.rot(w.q[b.joint],b.center)),q:Q.mul(w.q[b.joint],b.rotation||[0,0,0,1]),size:b.size}))}
function bounds(boxes){let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const b of boxes)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){let v=V.add(b.center,Q.rot(b.q,[x*b.size[0]/2,y*b.size[1]/2,z*b.size[2]/2]));v.forEach((n,i)=>{lo[i]=Math.min(lo[i],n);hi[i]=Math.max(hi[i],n)})}return {minCm:toCm(lo),maxCm:toCm(hi),sizeCm:toCm(V.sub(hi,lo))}}
export function metricScene(p,t=0){if(!Number.isFinite(t)||t<0||t>p.duration)throw Error('Invalid time');return {units:'cm',supportedUnits:UNITS,objects:(p.objects||[]).map((_,i)=>objectMetrics(p,i,t)),axes:['width X','height Y','depth Z'],time:t,floor:{sizeCm:floorSize(p),centerCm:[0,-floorSize(p)[1]/2,0]},characters:p.characters.map(c=>{let w=fk(evalPose(p,c.id,t)),b=parts(w,c);return {id:c.id,rootCm:toCm(w.pos.$root),bounds:bounds(b),joints:RIG.map(([j,parent,off])=>({name:j,parent,positionCm:toCm(w.pos[j]),offsetCm:toCm(V.mul(bodyOffset(j,off,c.bodyProportions),c.bodyScale||1)),segmentLengthCm:V.len(bodyOffset(j,off,c.bodyProportions))*(c.bodyScale||1)*100})),parts:b.map(x=>({name:x.name,joint:x.joint,centerCm:toCm(x.center),sizeCm:toCm(x.size),quaternion:x.q}))}}),objects:(p.objects||[]).map((o,i)=>{let f=propTransform(p,i,t);return {index:i,name:o.name,positionCm:toCm(f.pos),sizeCm:toCm(f.size),rotationDeg:f.rotDeg,bounds:bounds([{center:f.pos,q:f.q,size:f.size}])}})}}
export function setFloorCm(p,size){if(!toMeters(size).every(x=>x>0))throw Error('Positive dimensions required');p.floorSizeCm=size.slice();return p}
export function pointBoxDistanceCm(point,box){let d=Q.rot(Q.inv(box.quaternion),V.sub(point,box.centerCm)),h=box.sizeCm.map(x=>x/2),v=d.map((x,i)=>Math.abs(x)-h[i]);return Math.hypot(...v.map(x=>Math.max(0,x)))+Math.min(0,Math.max(...v))}
