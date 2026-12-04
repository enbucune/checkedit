import {bodyOffset,bodyShape,estimateHeightM} from './body-proportions.js';
// Metric inspection & per-object/structure measurement units (mm, cm, m).
// Internal scene coordinates remain metres (m); every object and structure carries a display/input unit.
import {RIG,fk,evalPose,Q,V,propTransform,propLowest,objectName} from './core.js';

export const UNITS=Object.freeze(['mm','cm','m']);
export const UNIT_META=Object.freeze({
 mm:{label:'mm · Milimét',factor:1000,step:1,fine:.5,decimals:0},
 cm:{label:'cm · Centimét',factor:100,step:.5,fine:.1,decimals:1},
 m:{label:'m · Mét',factor:1,step:.01,fine:.005,decimals:3},
});
export const STRUCTURE_SHAPES=new Set(['floor','wall','tree','house','box']);
export const isValidUnit=u=>u==='mm'||u==='cm'||u==='m';
export const isStructureObject=o=>Boolean(o&&(o.terrain||o.structure||STRUCTURE_SHAPES.has(o.shape)));
export function defaultObjectUnit(o){
 if(isValidUnit(o?.unit))return o.unit;
 if(isStructureObject(o))return 'm';
 if(o?.shape==='phone')return 'mm';
 if(Array.isArray(o?.size)&&o.size.length===3&&Math.max(...o.size.map(v=>Math.abs(Number(v)||0)))>=2)return 'm';
 return 'cm';
}
export const objectUnit=o=>isValidUnit(o?.unit)?o.unit:defaultObjectUnit(o);
export function metersToUnit(valM,unit='cm'){
 const f=(UNIT_META[unit]||UNIT_META.cm).factor;
 return Array.isArray(valM)?valM.map(x=>x*f):valM*f;
}
export function unitToMeters(val,unit='cm'){
 const f=(UNIT_META[unit]||UNIT_META.cm).factor;
 return Array.isArray(val)?val.map(x=>x/f):val/f;
}
function cleanNum(v,dec){
 if(!Number.isFinite(v))return '0';
 const r=+v.toFixed(dec);
 return Object.is(r,-0)?'0':String(r);
}
export function formatScalar(valM,unit='cm',{withUnit=true}={}){
 const u=isValidUnit(unit)?unit:'cm',m=UNIT_META[u],s=cleanNum(valM*m.factor,m.decimals);
 return withUnit?`${s} ${u}`:s;
}
export function formatDimensions(sizeM,unit='cm',{withUnit=true}={}){
 const u=isValidUnit(unit)?unit:'cm',m=UNIT_META[u];
 const parts=(sizeM||[0,0,0]).map(v=>cleanNum(Math.abs(v)*m.factor,m.decimals));
 return parts.join('×')+(withUnit?' '+u:'');
}

export const toCm=v=>v.map(x=>x*100);
export function toMeters(v){if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('Expected three finite centimetre values');return v.map(x=>x/100)}
export const DEFAULT_FLOOR_CM=[1200,1,1200];
export function floorSize(p){return p.floorSizeCm||DEFAULT_FLOOR_CM.slice()}
const box=(joint,center,size)=>({joint,center,size});
function parts(w,c){let a=[],scale=c.bodyScale||1;const shape=(j,center,size)=>{let b=bodyShape(j,center,size,c.bodyProportions);return box(j,V.mul(b.center,scale),V.mul(b.size,scale))};for(const [j,parent,o] of RIG){let off=V.mul(bodyOffset(j,o,c.bodyProportions),scale),r=(/_(finger|toe)/.test(j)? .009 : .035)*scale;a.push(box(j,[0,0,0],[2*r,2*r,2*r]));if(parent&&!/_(finger|toe)\d+_0$/.test(j)){let l=V.len(off);if(l){let q=Q.fromUnit([0,1,0],V.norm(off));a.push({...box(parent,V.mul(off,.5),[r*1.4,l,r*1.4]),rotation:q,name:j+' segment'})}}}a.push(shape('head',[0,.06,0],[.22,.28,.20]),shape('chest',[0,-.08,0],[.32,.25,.15]));for(const s of ['L','R'])a.push(shape(s+'_wrist',[0,-.045,0],[.09,.10,.035]),shape(s+'_ankle',[0,-.025,.07],[.11,.06,.19]));return a.map((b,i)=>({name:b.name||b.joint+' '+i,joint:b.joint,center:V.add(w.pos[b.joint],Q.rot(w.q[b.joint],b.center)),q:Q.mul(w.q[b.joint],b.rotation||[0,0,0,1]),size:b.size}))}
function bounds(boxes){let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const b of boxes)for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){let v=V.add(b.center,Q.rot(b.q,[x*b.size[0]/2,y*b.size[1]/2,z*b.size[2]/2]));v.forEach((n,i)=>{lo[i]=Math.min(lo[i],n);hi[i]=Math.max(hi[i],n)})}return {minCm:toCm(lo),maxCm:toCm(hi),sizeCm:toCm(V.sub(hi,lo))}}

export function objectMetrics(p,i,t=0){
 const o=p?.objects?.[i];if(!o)return null;
 const f=propTransform(p,i,t),unit=objectUnit(o),b=bounds([{center:f.pos,q:f.q,size:f.size}]);
 const bottomM=propLowest(f),topM=b.maxCm[1]/100,vol=Math.abs(f.size[0]*f.size[1]*f.size[2]),foot=Math.abs(f.size[0]*f.size[2]);
 return {
  index:i,
  name:objectName(o,i),
  shape:o.shape||'box',
  unit,
  isStructure:isStructureObject(o),
  structure:o.structure||(o.terrain?'terrain':STRUCTURE_SHAPES.has(o.shape)?o.shape:null),
  terrain:!!o.terrain,
  sizeM:f.size.slice(),
  sizeCm:toCm(f.size),
  sizeInUnit:metersToUnit(f.size,unit),
  positionM:f.pos.slice(),
  positionCm:toCm(f.pos),
  positionInUnit:metersToUnit(f.pos,unit),
  rotationDeg:f.rotDeg,
  bounds:b,
  bottomElevationM:bottomM,
  bottomElevationCm:bottomM*100,
  bottomInUnit:metersToUnit(bottomM,unit),
  topElevationM:topM,
  topElevationCm:topM*100,
  footprintM2:+foot.toFixed(4),
  volumeM3:+vol.toFixed(6),
  dimensionsText:formatDimensions(f.size,unit),
  heldBy:f.held?`${f.held.to}/${f.held.joint}`:null,
 };
}

export function metricScene(p,t=0){
 if(!Number.isFinite(t)||t<0||t>p.duration)throw Error('Invalid time');
 const fl=floorSize(p);
 return {
  units:'cm',
  supportedUnits:UNITS,
  axes:['width X','height Y','depth Z'],
  time:t,
  floor:{sizeCm:fl,centerCm:[0,-fl[1]/2,0],unit:'cm',dimensionsText:formatDimensions(toMeters(fl),'m')},
  characters:p.characters.map(c=>{
   let w=fk(evalPose(p,c.id,t)),b=parts(w,c),hM=estimateHeightM(c.bodyScale||1,c.bodyProportions);
   return {
    id:c.id,
    name:c.name||c.id,
    unit:'cm',
    estimatedHeightCm:+(hM*100).toFixed(1),
    rootCm:toCm(w.pos.$root),
    bounds:bounds(b),
    joints:RIG.map(([j,parent,off])=>({name:j,parent,positionCm:toCm(w.pos[j]),offsetCm:toCm(V.mul(bodyOffset(j,off,c.bodyProportions),c.bodyScale||1)),segmentLengthCm:V.len(bodyOffset(j,off,c.bodyProportions))*(c.bodyScale||1)*100})),
    parts:b.map(x=>({name:x.name,joint:x.joint,centerCm:toCm(x.center),sizeCm:toCm(x.size),quaternion:x.q}))
   };
  }),
  objects:(p.objects||[]).map((_,i)=>objectMetrics(p,i,t))
 };
}
export function setFloorCm(p,size){if(!toMeters(size).every(x=>x>0))throw Error('Positive dimensions required');p.floorSizeCm=size.slice();return p}
export function pointBoxDistanceCm(point,box){let d=Q.rot(Q.inv(box.quaternion),V.sub(point,box.centerCm)),h=box.sizeCm.map(x=>x/2),v=d.map((x,i)=>Math.abs(x)-h[i]);return Math.hypot(...v.map(x=>Math.max(0,x)))+Math.min(0,Math.max(...v))}
