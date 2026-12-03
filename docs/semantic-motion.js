// Semantic contact planner. Approximate mannequin surface anchors, not mesh raycasts.
import {evalPose,fk,V,Q,validate} from './core.js?v=1.0.0-rc.20.1';
import {addLivePin,pinErrors} from './target-motion.js?v=1.0.0-rc.20.1';
import {collisionAt} from './motion-polish.js?v=1.0.0-rc.20.1';
export const LANDMARKS=Object.freeze({leftShoulder:['L_shoulder',.075],rightShoulder:['R_shoulder',.075],chest:['chest',.13],upperBack:['chest',.13],leftHip:['L_hip',.09],rightHip:['R_hip',.09],head:['head',.12]});
const directions={front:[0,0,1],back:[0,0,-1],top:[0,1,0],left:[1,0,0],right:[-1,0,0]};
const palm=[0,-.065,0];
export function planTouch(p,{actor,hand='right',targetActor,landmark='leftShoulder',approach='auto',from,to,fade=.2,fullBody=true}={}){
 if(!['left','right'].includes(hand)||!Object.hasOwn(LANDMARKS,landmark)||!(approach==='auto'||Object.hasOwn(directions,approach)))throw Error('Tên tay, điểm chạm hoặc hướng không hợp lệ');
 if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to>p.duration||to<=from||!Number.isFinite(fade)||fade<0||fade>2||2*fade>=to-from)throw Error('Khoảng chạm hoặc fade không hợp lệ');
 if(actor===targetActor||!p.characters.some(c=>c.id===actor)||!p.characters.some(c=>c.id===targetActor))throw Error('Chọn hai nhân vật khác nhau');
 const joint=hand==='left'?'L_wrist':'R_wrist',[anchor,radius]=LANDMARKS[landmark];
 const w=fk(evalPose(p,actor,from)),b=fk(evalPose(p,targetActor,from));
 const choices=approach==='auto'?(landmark==='upperBack'?['back']:landmark==='chest'?['front']:Object.keys(directions)):[approach];
 const candidates=[];
 for(const direction of choices){const normal=directions[direction],surface=V.mul(normal,radius),relative=Q.fromUnit([0,0,1],V.mul(normal,-1)),offset=V.sub(surface,Q.rot(relative,palm));
  const target=V.add(b.pos[anchor],Q.rot(b.q[anchor],offset));
  const q=addLivePin(p,{actor,joint,from,to,target,fade,orientation:true,fullBody,reference:{kind:'actor',actor:targetActor,joint:anchor,offset}});
  const pin=q.livePins.at(-1);pin.reference.rotation=relative;pin.rotation=Q.mul(b.q[anchor],relative);
  const span=pin.to-pin.from;if(2*fade>=span)throw Error('Fade quá dài sau khi snap frame');
  let maxError=0,maxPalmError=0,penetration=0,travel=0,previous=w.pos[joint],samples=0;
  for(let i=0;i<=12;i++){const t=pin.from+span*i/12,f=fk(evalPose(q,actor,t)),other=fk(evalPose(q,targetActor,t));travel+=V.len(V.sub(f.pos[joint],previous));previous=f.pos[joint];
   if(t>=pin.from+fade-1e-8&&t<=pin.to-fade+1e-8){maxError=Math.max(maxError,pinErrors(q,t).find(x=>x.actor===actor&&x.joint===joint)?.error||0);maxPalmError=Math.max(maxPalmError,V.len(V.sub(V.add(f.pos[joint],Q.rot(f.q[joint],palm)),V.add(other.pos[anchor],Q.rot(other.q[anchor],surface)))));samples++;}
   penetration=Math.max(penetration,...collisionAt(q,actor,t).map(h=>h.depth),0);
  }
  // Always sample midpoint even for very short hold intervals.
  if(!samples)throw Error('Không đủ mẫu giữ tiếp xúc');
  candidates.push({project:q,direction,maxError,maxPalmError,penetration,travel,score:8*maxPalmError+4*penetration+.15*travel});
 }
 candidates.sort((a,b)=>a.score-b.score);const best=candidates[0];const errors=validate(best.project).errors;if(errors.length)throw Error(errors[0]);
 return {...best,warning:best.maxPalmError>.025||best.penetration>.025,alternatives:candidates.map(({project,...r})=>r)};
}
