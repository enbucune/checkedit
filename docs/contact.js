// Contact sensing between characters: which body part of A touches which part of B, when, how hard.
// Each body is a set of capsules (segment + radius) scaled by bodyScale; the head also follows the head
// proportion. gap = surface distance in metres: > 0 apart, 0 touching, < 0 interpenetrating (depth = -gap).
// A pair counts as a contact when gap <= touch (default 1 cm), so 0.00 and 0.01 both read as "chạm".
import {evalPose,fk,Q,attachAt,propTransform,objectName} from './core.js';

const SIDE={L:'trái',R:'phải'};
// [id, from joint, to joint, radius at bodyScale 1, label]
export const CONTACT_PARTS=[
 ['hips','hips','spine',.13,'hông'],['belly','spine','chest',.13,'bụng'],['chest','chest','neck',.12,'ngực'],['neck','neck','head',.05,'cổ'],
 ...['L','R'].flatMap(s=>[
  [s+'_upperArm',s+'_shoulder',s+'_elbow',.045,'bắp tay '+SIDE[s]],[s+'_forearm',s+'_elbow',s+'_wrist',.04,'cẳng tay '+SIDE[s]],
  [s+'_hand',s+'_wrist',s+'_finger2_0',.045,'nắm tay '+SIDE[s]],[s+'_fingers',s+'_finger2_0',s+'_finger2_2',.02,'ngón tay '+SIDE[s]],
  [s+'_thigh',s+'_hip',s+'_knee',.06,'đùi '+SIDE[s]],[s+'_shin',s+'_knee',s+'_ankle',.05,'cẳng chân '+SIDE[s]],[s+'_foot',s+'_ankle',s+'_toe2_0',.045,'bàn chân '+SIDE[s]]])];
export const PART_LABEL=Object.fromEntries([...CONTACT_PARTS.map(p=>[p[0],p[4]]),['head','đầu']]);
const HEAD_R=.1,HEAD_UP=.11,EPS=1e-9;   // EPS: a gap of exactly the threshold (0.01 m) still counts as touching   // sphere-swept head: from the head joint up to the crown (≈ 21 cm above the joint)

// Capsules of one posed body. w = fk(local), l = local pose (for bodyScale / proportions).
export function bodyCapsules(w,l){let s=l.bodyScale||1,hs=s*(l.bodyProportions?.head??1),out=[];
 for(const [id,a,b,r] of CONTACT_PARTS){let p=w.pos[a],q=w.pos[b];if(p&&q)out.push({id,p,q,r:r*s})}
 let h=w.pos.head,up=w.q?.head?Q.rot(w.q.head,[0,1,0]):[0,1,0];
 if(h)out.push({id:'head',p:h,q:[h[0]+up[0]*HEAD_UP*hs,h[1]+up[1]*HEAD_UP*hs,h[2]+up[2]*HEAD_UP*hs],r:HEAD_R*hs});
 return out}

// Closest points of two segments (Ericson, Real-Time Collision Detection 5.1.9).
export function closestSegments(p1,q1,p2,q2){
 let d1=[q1[0]-p1[0],q1[1]-p1[1],q1[2]-p1[2]],d2=[q2[0]-p2[0],q2[1]-p2[1],q2[2]-p2[2]],r=[p1[0]-p2[0],p1[1]-p2[1],p1[2]-p2[2]];
 let dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),s=0,t=0,cl=x=>x<0?0:x>1?1:x;
 if(a<1e-12&&e<1e-12){s=t=0}else if(a<1e-12){t=cl(f/e)}else{let c=dot(d1,r);if(e<1e-12)s=cl(-c/a);else{let b=dot(d1,d2),den=a*e-b*b;s=den>1e-12?cl((b*f-c*e)/den):0;t=(b*s+f)/e;if(t<0){t=0;s=cl(-c/a)}else if(t>1){t=1;s=cl((b-c)/a)}}}
 let A=[p1[0]+d1[0]*s,p1[1]+d1[1]*s,p1[2]+d1[2]*s],B=[p2[0]+d2[0]*t,p2[1]+d2[1]*t,p2[2]+d2[2]*t];
 return {s,t,A,B,d:Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])}}

// A prop held in a hand (sword, staff…) counts as part of the holder's body while held: id "prop:<index>",
// capsule along its longest side, radius = half its thinnest side (a sword blade ≈ 2 cm).
export function propCapsule(p,i,t){let tf=propTransform(p,i,t),s=tf.size,ax=s[0]>=s[1]&&s[0]>=s[2]?0:s[1]>=s[2]?1:2,r=Math.min(...s.filter((_,k)=>k!==ax))/2,h=Math.max(0,s[ax]/2-r),d=[0,0,0];d[ax]=h;let e=Q.rot(tf.q,d);
 return {id:'prop:'+i,p:[tf.pos[0]-e[0],tf.pos[1]-e[1],tf.pos[2]-e[2]],q:[tf.pos[0]+e[0],tf.pos[1]+e[1],tf.pos[2]+e[2]],r}}
export function heldProps(p,actor,t){let out=[];(p.objects||[]).forEach((o,i)=>{let h=attachAt(p,i,t);if(h&&h.to===actor)out.push(i)});return out}
export function partLabel(p,id){let m=/^prop:(\d+)$/.exec(id);return m?objectName(p?.objects?.[+m[1]],+m[1]).toLowerCase():PART_LABEL[id]||id}
const bodiesAt=(p,t,ids)=>{let out={};for(const id of ids){let l=evalPose(p,id,t);if(l){out[id]=bodyCapsules(fk(l),l);for(const i of heldProps(p,id,t))out[id].push(propCapsule(p,i,t))}}return out};
const at=(c,u)=>[c.p[0]+(c.q[0]-c.p[0])*u,c.p[1]+(c.q[1]-c.p[1])*u,c.p[2]+(c.q[2]-c.p[2])*u];
function pairGaps(A,B,fn){for(const ca of A)for(const cb of B){let k=closestSegments(ca.p,ca.q,cb.p,cb.q);fn(ca,cb,k,k.d-ca.r-cb.r)}}
const r3=x=>Math.round(x*1000)/1000,r4=x=>Math.round(x*1e4)/1e4,v3=v=>v.map(r3);

// Smallest surface gap between two characters at time t, optionally limited to some parts of each.
export function gapBetween(p,t,a,b,{partsA,partsB}={}){let bodies=bodiesAt(p,t,[a,b]),A=bodies[a],B=bodies[b];if(!A||!B)throw Error('Không có nhân vật '+(!A?a:b));
 if(partsA)A=A.filter(c=>partsA.includes(c.id));if(partsB)B=B.filter(c=>partsB.includes(c.id));let best={gap:Infinity};
 pairGaps(A,B,(ca,cb,k,gap)=>{if(gap<best.gap)best={gap,partA:ca.id,partB:cb.id}});return {t:r3(t),gap:r4(best.gap),partA:best.partA,partB:best.partB}}
// Centre of one body part (capsule midpoint) in world space.
export function partCenter(p,t,actor,part){let c=bodiesAt(p,t,[actor])[actor]?.find(x=>x.id===part);if(!c)throw Error(`Không có bộ phận ${part} của ${actor}`);return at(c,.5)}

// All touching part pairs at one moment, plus the nearest pair for each two characters.
export function contactsAt(p,t,{touch=.01,actors}={}){let ids=actors||p.characters.map(c=>c.id),bodies=bodiesAt(p,t,ids),out=[];
 ids=ids.filter(id=>bodies[id]);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){let a=ids[i],b=ids[j],near=null,touching=[];
  pairGaps(bodies[a],bodies[b],(ca,cb,k,gap)=>{let n=k.d>1e-9?[(k.B[0]-k.A[0])/k.d,(k.B[1]-k.A[1])/k.d,(k.B[2]-k.A[2])/k.d]:[0,1,0],hit={partA:ca.id,partB:cb.id,gap:r4(gap),point:v3(k.A.map((v,x)=>v+n[x]*Math.min(ca.r,Math.max(0,k.d/2))))};
   if(!near||gap<near.gap)near=hit;if(gap<=touch+EPS)touching.push(hit)});
  touching.sort((x,y)=>x.gap-y.gap);out.push({a,b,touching:touching.length>0,nearest:near,contacts:touching})}
 return out}

// Contact events over a time range. Each event: parts, first touch time (bisected to ~1 ms), end time,
// deepest penetration, impact (closing) speed in m/s and whether it lies inside p.intendedContacts.
export function contactReport(p,{touch=.01,step,from=0,to=p.duration,actors}={}){
 let ids=(actors||p.characters.map(c=>c.id)).filter(id=>p.characters.some(c=>c.id===id)),dt=step||1/(p.fps*4);
 if(!(dt>0))throw Error('step phải > 0');let n=Math.max(1,Math.ceil((to-from)/dt-1e-9)),pairs=new Map(),open=new Map(),events=[];
 const pairKey=(a,b)=>a+'|'+b,info=(a,b)=>{let k=pairKey(a,b);if(!pairs.has(k))pairs.set(k,{a,b,nearest:null,events:[]});return pairs.get(k)};
 const gapOf=(t,a,b,pa,pb)=>{let A=bodiesAt(p,t,[a])[a].find(c=>c.id===pa),B=bodiesAt(p,t,[b])[b].find(c=>c.id===pb),k=closestSegments(A.p,A.q,B.p,B.q);return {gap:k.d-A.r-B.r,k,A,B}};
 const impact=(t,a,b,pa,pb)=>{let h=1/240,t0=Math.max(from,t-h),x=gapOf(t,a,b,pa,pb);if(t-t0<1e-6)return 0;
  let y=gapOf(t0,a,b,pa,pb),pA=at(x.A,x.k.s),pB=at(x.B,x.k.t),qA=at(y.A,x.k.s),qB=at(y.B,x.k.t),d=x.k.d>1e-9?x.k.d:1,nrm=[(pB[0]-pA[0])/d,(pB[1]-pA[1])/d,(pB[2]-pA[2])/d];
  let vrel=[0,1,2].map(i=>((pA[i]-qA[i])-(pB[i]-qB[i]))/(t-t0));return vrel[0]*nrm[0]+vrel[1]*nrm[1]+vrel[2]*nrm[2]};
 const intended=(a,b,t0,t1)=>(p.intendedContacts||[]).some(ic=>t1>=ic.from-1e-9&&t0<=ic.to+1e-9&&(!ic.actors||(ic.actors.includes(a)&&ic.actors.includes(b))));
 let prev=new Map();
 for(let i=0;i<=n;i++){let t=Math.min(to,from+i*dt),bodies=bodiesAt(p,t,ids),seen=new Set(),next=new Map();
  for(let x=0;x<ids.length;x++)for(let y=x+1;y<ids.length;y++){let a=ids[x],b=ids[y];if(!bodies[a]||!bodies[b])continue;let P=info(a,b);
   pairGaps(bodies[a],bodies[b],(ca,cb,k,gap)=>{if(!P.nearest||gap<P.nearest.gap)P.nearest={t:r3(t),gap:r4(gap),partA:ca.id,partB:cb.id};
    let key=a+'|'+b+'|'+ca.id+'|'+cb.id;if(gap<.5)next.set(key,gap);if(gap>touch+EPS)return;seen.add(key);let e=open.get(key);
    if(!e){let start=t,pg=prev.get(key);if(i>0&&pg!==undefined&&pg>touch+EPS){let lo=t-dt,hi=t;for(let it=0;it<10;it++){let mid=(lo+hi)/2;if(gapOf(mid,a,b,ca.id,cb.id).gap<=touch+EPS)hi=mid;else lo=mid}start=hi}
     e={a,b,partA:ca.id,partB:cb.id,from:start,to:t,minGap:gap,at:t,point:k.A,impactSpeed:start>from+1e-9?impact(start,a,b,ca.id,cb.id):0};open.set(key,e)}
    else{e.to=t;if(gap<e.minGap){e.minGap=gap;e.at=t;e.point=k.A}}});
  }
  for(const [key,e] of open)if(!seen.has(key)){events.push(e);open.delete(key)}
  prev=next;   // gaps of close pairs at this sample: a new contact is bisected back towards the previous sample
 }
 events.push(...open.values());
 events=events.map(e=>({a:e.a,b:e.b,partA:e.partA,partB:e.partB,labelA:partLabel(p,e.partA),labelB:partLabel(p,e.partB),from:r3(e.from),to:r3(e.to),at:r3(e.at),minGap:r4(e.minGap),depth:r4(Math.max(0,-e.minGap)),impactSpeed:r3(e.impactSpeed),point:v3(e.point),intended:intended(e.a,e.b,e.from,e.to),
  text:`${r3(e.from)}s ${e.a}.${partLabel(p,e.partA)} chạm ${e.b}.${partLabel(p,e.partB)} · khe ${(e.minGap*100).toFixed(1)} cm`+(e.impactSpeed>.05?` · va ${e.impactSpeed.toFixed(2)} m/s`:'')})).sort((x,y)=>x.from-y.from||x.minGap-y.minGap);
 for(const e of events)info(e.a,e.b).events.push(e);
 let list=[...pairs.values()].map(P=>({...P,touched:P.events.length>0,firstContact:P.events[0]||null})),rep={touch,step:r4(dt),from,to,pairs:list,events};
 rep.hits=contactHits(rep);
 return {touch,step:r4(dt),from,to,hits:rep.hits,rule:`gap ≤ ${touch*100} cm = chạm · gap < 0 = xuyên (depth) · impactSpeed > 0 = hai bộ phận đang lao vào nhau`,pairs:list,events}}

// Gap between two named parts at time t (e.g. partGap(p,3,'A','R_hand','B','head')).
export function partGap(p,t,a,partA,b,partB){let bodies=bodiesAt(p,t,[a,b]),A=bodies[a]?.find(c=>c.id===partA),B=bodies[b]?.find(c=>c.id===partB);
 if(!A||!B)throw Error('Bộ phận phải là: '+Object.keys(PART_LABEL).join(', ')+' hoặc prop:<số> (đạo cụ đang cầm)');let k=closestSegments(A.p,A.q,B.p,B.q);return {t,gap:r4(k.d-A.r-B.r),touching:k.d-A.r-B.r<=.01+EPS,pointA:v3(k.A),pointB:v3(k.B)}}

// Touch episodes: part events of the same two characters that overlap in time merge into one hit;
// the first part pair to touch names it (who hit what), the deepest one gives the depth.
export function contactHits(report,{gapTime=.05}={}){let out=[];
 for(const P of report.pairs){let cur=null;for(const e of P.events){if(cur&&e.from<=cur.to+gapTime){cur.to=Math.max(cur.to,e.to);cur.parts.push(e.labelA+' ↔ '+e.labelB);if(e.depth>cur.depth){cur.depth=e.depth;cur.deepest=e.labelA+' ↔ '+e.labelB}continue}
   if(cur)out.push(cur);cur={a:P.a,b:P.b,from:e.from,to:e.to,first:{partA:e.partA,partB:e.partB,labelA:e.labelA,labelB:e.labelB,impactSpeed:e.impactSpeed,point:e.point},depth:e.depth,deepest:e.labelA+' ↔ '+e.labelB,intended:e.intended,parts:[e.labelA+' ↔ '+e.labelB]}}
  if(cur)out.push(cur)}
 return out.sort((x,y)=>x.from-y.from).map(h=>({...h,parts:[...new Set(h.parts)],text:`${h.from}–${h.to}s: ${h.a}.${h.first.labelA} chạm ${h.b}.${h.first.labelB}`+(h.first.impactSpeed>.05?` (va ${h.first.impactSpeed.toFixed(2)} m/s)`:'')+(h.depth>0?` · xuyên sâu nhất ${(h.depth*100).toFixed(1)} cm (${h.deepest})`:'')+(h.intended?' · có chủ đích':'')}))}

// Bảng tiếp xúc theo cặp (RC21.10). Mỗi cặp nhân vật được chia thành các đoạn thời gian liền nhau, mỗi đoạn một loại:
//   INTERSECTING khe < −touch (xuyên vào nhau) · CONTACT |khe| ≤ touch · NEAR_GAP khe ≤ near · DISJOINT xa hơn near.
// Đoạn có thêm khe nhỏ nhất, lúc nào, bộ phận nào và intended (nằm trong p.intendedContacts).
// text gọn cho agent: cặp chỉ có DISJOINT gộp thành một dòng; chỉ liệt kê các đoạn không phải DISJOINT.
export const CONTACT_KINDS=['INTERSECTING','CONTACT','NEAR_GAP','DISJOINT'];
export function contactGraph(p,{touch=.01,near=.05,step,from=0,to=p.duration,actors}={}){
 if(!(near>touch))throw Error('near phải lớn hơn touch');
 let ids=(actors||p.characters.map(c=>c.id)).filter(id=>p.characters.some(c=>c.id===id)),dt=step||1/(p.fps*2);
 if(!(dt>0))throw Error('step phải > 0');
 const kindOf=g=>g< -touch-EPS?'INTERSECTING':g<=touch+EPS?'CONTACT':g<=near+EPS?'NEAR_GAP':'DISJOINT';
 const intended=(a,b,t0,t1)=>(p.intendedContacts||[]).some(ic=>t1>=ic.from-1e-9&&t0<=ic.to+1e-9&&(!ic.actors||(ic.actors.includes(a)&&ic.actors.includes(b))));
 let pairs=new Map(),n=Math.max(1,Math.ceil((to-from)/dt-1e-9));
 for(let i=0;i<=n;i++){let t=Math.min(to,from+i*dt),bodies=bodiesAt(p,t,ids);
  for(let x=0;x<ids.length;x++)for(let y=x+1;y<ids.length;y++){let a=ids[x],b=ids[y];if(!bodies[a]||!bodies[b])continue;
   let best={gap:Infinity};pairGaps(bodies[a],bodies[b],(ca,cb,k,gap)=>{if(gap<best.gap)best={gap,partA:ca.id,partB:cb.id}});
   let key=a+'|'+b;if(!pairs.has(key))pairs.set(key,{a,b,spans:[]});let P=pairs.get(key),kind=kindOf(best.gap),last=P.spans.at(-1);
   if(last&&last.kind===kind){last.to=t;if(best.gap<last.minGap)Object.assign(last,{minGap:best.gap,at:t,partA:best.partA,partB:best.partB})}
   else P.spans.push({kind,from:t,to:t,minGap:best.gap,at:t,partA:best.partA,partB:best.partB})}}
 const fmt=s=>`${r3(s.from)}–${r3(s.to)}s ${s.kind} ${s.minGap<0?'xuyên '+(-s.minGap*100).toFixed(1):'khe '+(s.minGap*100).toFixed(1)} cm (${partLabel(p,s.partA)} ↔ ${partLabel(p,s.partB)})`+(s.intended?' · có chủ đích':'');
 let list=[...pairs.values()].map(P=>{let spans=P.spans.map(s=>({...s,from:r3(s.from),to:r3(s.to),at:r3(s.at),minGap:r4(s.minGap),labelA:partLabel(p,s.partA),labelB:partLabel(p,s.partB),intended:s.kind!=='DISJOINT'&&intended(P.a,P.b,s.from,s.to)}));
  let worst=CONTACT_KINDS.find(k=>spans.some(s=>s.kind===k))||'DISJOINT',unintended=CONTACT_KINDS.find(k=>k!=='DISJOINT'&&spans.some(s=>s.kind===k&&!s.intended))||null,nearest=spans.reduce((m,s)=>!m||s.minGap<m.minGap?s:m,null);
  let busy=spans.filter(s=>s.kind!=='DISJOINT');
  let text=`${P.a}↔${P.b}: `+(busy.length?busy.map(fmt).join(' · '):`luôn DISJOINT (gần nhất ${(nearest.minGap*100).toFixed(1)} cm lúc ${nearest.at}s, ${nearest.labelA} ↔ ${nearest.labelB})`);
  return {a:P.a,b:P.b,worst,unintended,spans,text}});
 return {touch,near,step:r4(dt),from,to,rule:`xuyên > ${touch*100} cm = INTERSECTING · |khe| ≤ ${touch*100} cm = CONTACT · khe ≤ ${near*100} cm = NEAR_GAP · xa hơn = DISJOINT`,pairs:list,text:list.map(P=>P.text).join('\n')}}
