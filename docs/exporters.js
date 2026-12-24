import {bodyOffset,bodyShape} from './body-proportions.js';
import {checkBudget,maxOf} from './work-budget.js';
import {propModel} from './prop-models.js';
// Motion Studio — exporters: BVH, glTF (.glb), OpenPose keypoints, Google Flow pack, ZIP. Pure JS (browser + Node).
import {APP_VERSION,RIG,OFFSET,Q,V,fk,evalPose,evalAccessories,evalObjectBones,sample,sampleCamera,cameraChannel,DEFAULT_CAMERA,cameraLens,lensToFov,flatCameraKeys,propTransform,propLowest,attachAt,objectName,ANKLE_HEIGHT} from './core.js';
import {camWords,propHolds} from './library.js';
const R=Math.PI/180,num=v=>{let s=(+v).toFixed(5);s=s.replace(/0+$/,'').replace(/\.$/,'');return s==='-0'?'0':s};
const CHILDREN=(()=>{let m={};for(let [n,par] of RIG)(m[par||'']||(m[par||'']=[])).push(n);return m})();
const REST=(()=>{let pos={};for(let [n,par,off] of RIG)pos[n]=V.add(par?pos[par]:[0,0,0],off);return pos})();
// RC21.18 · Lưới frame luôn có mốc kết thúc t1: cảnh dài 1,01 s ở 30 fps có frame cuối ở 1,01 s (trước đây dừng ở 1,00 s, thiếu tư thế cuối).
export function frameTimes(p,t0=0,t1=p.duration,fps=p.fps){let n=Math.max(1,Math.floor((t1-t0)*fps+1e-6)),out=[];checkBudget(p,'frames',n+2);for(let i=0;i<=n;i++)out.push(+(t0+i/fps).toFixed(6));if(out.at(-1)>t1+1e-9)out[out.length-1]=t1;else if(t1-out.at(-1)>1e-6)out.push(+t1.toFixed(6));return out}
// RC21.18 · Trọng số skin của lưới đạo cụ theo xương, cùng cách Studio dựng (3d/prop-rig.js buildRiggedAsset):
// mỗi đỉnh bám tối đa 4 đốt gần nhất theo khoảng cách tới đoạn xương (cha → con; đốt ngọn kéo dài thêm 25 %), trọng số 1/d³.
// P = toạ độ đỉnh (m, tâm vật thể), bones đã xếp cha trước con, span = kích thước vật thể (m).
export function propSkinWeights(P,bones,span){let wp=bones.map(b=>b.pos.map((v,k)=>v*span[k])),idx=new Map(bones.map((b,i)=>[b.id,i])),segs=[];
 bones.forEach((b,i)=>{let kids=bones.map((c,j)=>c.parent===b.id?j:-1).filter(j=>j>=0);if(kids.length)for(let k of kids)segs.push([i,wp[i],wp[k]]);else{let pi=b.parent!=null?idx.get(b.parent):undefined;if(pi!==undefined){let d=V.sub(wp[i],wp[pi]);segs.push([i,wp[i],V.dot(d,d)>1e-10?V.add(wp[i],V.mul(d,.25)):wp[i]])}else segs.push([i,wp[i],wp[i]])}});
 let diag=Math.hypot(...span)||1,eps=diag*2e-3,n=P.length/3,J=new Uint16Array(n*4),W=new Float32Array(n*4);
 for(let v=0;v<n;v++){if(bones.length===1){W[v*4]=1;continue}let q=[P[v*3],P[v*3+1],P[v*3+2]],best=bones.map(()=>Infinity);
  for(let [b,a,e] of segs){let ab=V.sub(e,a),ap=V.sub(q,a),L=V.dot(ab,ab),t=L>1e-12?Math.min(1,Math.max(0,V.dot(ap,ab)/L)):0,d=V.len(V.sub(ap,V.mul(ab,t)));if(d<best[b])best[b]=d}
  let top=best.map((d,b)=>[d,b]).filter(x=>Number.isFinite(x[0])).sort((x,y)=>x[0]-y[0]).slice(0,4),cut=top[0][0]*2.2+diag*.02,ws=top.map(([d])=>d<=cut?1/Math.pow(d+eps,3):0),sum=ws.reduce((a,c)=>a+c,0);
  top.forEach(([,b],k)=>{J[v*4+k]=b;W[v*4+k]=sum>0?ws[k]/sum:(k?0:1)})}
 return {J,W,wp}}
const topoBones=list=>{let out=[],placed=new Set(),ids=new Set(list.map(b=>b.id));while(out.length<list.length){let moved=false;for(let b of list)if(!placed.has(b.id)&&(!b.parent||!ids.has(b.parent)||placed.has(b.parent))){out.push(b);placed.add(b.id);moved=true}if(!moved)for(let b of list)if(!placed.has(b.id)){out.push({...b,parent:null});placed.add(b.id)}}return out};
// RC21.18 · Frame cho video: t0 + i/fps với mọi frame bắt đầu trước t1; frame cuối có thể ngắn hơn để video dài đúng t1 − t0.
export function videoFrames(p,t0=0,t1=p.duration,fps=p.fps){let n=Math.max(1,Math.ceil((t1-t0)*fps-1e-6)),out=[];checkBudget(p,'frames',n+1);for(let i=0;i<n;i++){let t=+(t0+i/fps).toFixed(6),end=Math.min(t1,t0+(i+1)/fps);out.push({t,timestamp:Math.round(i*1e6/fps),duration:Math.max(1,Math.round((end-t0)*1e6)-Math.round(i*1e6/fps))})}return out}
function needActor(p,id){if(!p.characters.some(c=>c.id===id))throw Error(`Không có nhân vật "${id}"`)}

// ------------------------------------------------------------------ BVH (one file per character)
// Channels "Xrotation Yrotation Zrotation" = same Euler XYZ as the editor (R = Rx·Ry·Rz), so values are written unchanged.
function endSite(n){return n==='head'?[0,.2,0]:/_finger\d_2$/.test(n)?[0,-.025,0]:/_toe\d_1$/.test(n)?[0,0,.025]:[0,.05,0]}
export function makeBVH(p,actor,{fps=p.fps,t0=0,t1=p.duration}={}){needActor(p,actor);let spec=p.characters.find(c=>c.id===actor),L=['HIERARCHY','ROOT Root','{','\tOFFSET 0 0 0','\tCHANNELS 6 Xposition Yposition Zposition Xrotation Yrotation Zrotation'],order=[];
 const walk=(n,d)=>{let ind='\t'.repeat(d);order.push(n);L.push(`${ind}JOINT ${n}`,`${ind}{`,`${ind}\tOFFSET ${V.mul(bodyOffset(n,OFFSET[n],spec.bodyProportions),spec.bodyScale||1).map(num).join(' ')}`,`${ind}\tCHANNELS 3 Xrotation Yrotation Zrotation`);let ch=CHILDREN[n]||[];if(ch.length)for(let c of ch)walk(c,d+1);else L.push(`${ind}\tEnd Site`,`${ind}\t{`,`${ind}\t\tOFFSET ${V.mul(bodyOffset(n,endSite(n),spec.bodyProportions),spec.bodyScale||1).map(num).join(' ')}`,`${ind}\t}`);L.push(`${ind}}`)};
 for(let c of CHILDREN[''])walk(c,1);L.push('}');let ts=frameTimes(p,t0,t1,fps);L.push('MOTION',`Frames: ${ts.length}`,`Frame Time: ${(1/fps).toFixed(6)}`);
 for(let t of ts){let l=evalPose(p,actor,t),row=[...l.pos,0,l.yaw,0];for(let n of order){let r=l.rot[n]||[0,0,0];row.push(r[0],r[1],r[2])}L.push(row.map(num).join(' '))}
 return L.join('\n')+'\n'}

// ------------------------------------------------------------------ camera (same maths as the editor)
export function cameraAt(p,t){let k=p.cameraRig?flatCameraKeys(p):(p.cameraKeys||[]),s=[1,2,3,5,6,7].map((i,j)=>sampleCamera(k,t,i)),a=s[0]*R,e=s[1]*R,back=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],right=[Math.cos(a),0,-Math.sin(a)],up=[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)],target=s.slice(3),pos=target.map((v,i)=>v+back[i]*s[2]);let lens=cameraLens(k,t);return {state:s,pos,target,back,right,up,lens,fov:lensToFov(lens),near:.05,far:100}}
function quatFromBasis(x,y,z){let [m00,m10,m20]=x,[m01,m11,m21]=y,[m02,m12,m22]=z,tr=m00+m11+m22,q;if(tr>0){let s=.5/Math.sqrt(tr+1);q=[(m21-m12)*s,(m02-m20)*s,(m10-m01)*s,.25/s]}else if(m00>m11&&m00>m22){let s=2*Math.sqrt(1+m00-m11-m22);q=[.25*s,(m01+m10)/s,(m02+m20)/s,(m21-m12)/s]}else if(m11>m22){let s=2*Math.sqrt(1+m11-m00-m22);q=[(m01+m10)/s,.25*s,(m12+m21)/s,(m02-m20)/s]}else{let s=2*Math.sqrt(1+m22-m00-m11);q=[(m02+m20)/s,(m12+m21)/s,.25*s,(m10-m01)/s]}let l=Math.hypot(...q);return q.map(v=>v/l)}

// ------------------------------------------------------------------ glTF binary (.glb): skinned mannequins + props + camera + one animation
const srgb2lin=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
function hexRGB(h){let m=/^#?([0-9a-f]{6})$/i.exec(String(h||'').trim());let n=m?parseInt(m[1],16):0x8899aa;return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
function meshBuilder(){let P=[],N=[],J=[],I=[];const vert=(p,n,j)=>{P.push(...p);N.push(...n);J.push(j,0,0,0);return P.length/3-1};
 return {P,N,J,I,
  sphere(c,r,j,seg=10,rings=6){let base=P.length/3;for(let y=0;y<=rings;y++){let v=y/rings,th=v*Math.PI;for(let x=0;x<=seg;x++){let ph=x/seg*2*Math.PI,n=[Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];vert([c[0]+n[0]*r[0],c[1]+n[1]*r[1],c[2]+n[2]*r[2]],V.norm([n[0]/r[0],n[1]/r[1],n[2]/r[2]]),j)}}for(let y=0;y<rings;y++)for(let x=0;x<seg;x++){let a=base+y*(seg+1)+x,b=a+seg+1;I.push(a,a+1,b,b,a+1,b+1)}},
  cylinder(a,b,r,j,seg=8){let ax=V.sub(b,a),l=V.len(ax);if(l<1e-6)return;let u=V.mul(ax,1/l),t=Math.abs(u[1])<.9?[0,1,0]:[1,0,0],e1=V.norm([u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]]),e2=[u[1]*e1[2]-u[2]*e1[1],u[2]*e1[0]-u[0]*e1[2],u[0]*e1[1]-u[1]*e1[0]],base=P.length/3;
   for(let i=0;i<=seg;i++){let ph=i/seg*2*Math.PI,n=V.add(V.mul(e1,Math.cos(ph)),V.mul(e2,Math.sin(ph)));vert(V.add(a,V.mul(n,r)),n,j);vert(V.add(b,V.mul(n,r)),n,j)}for(let i=0;i<seg;i++){let k=base+i*2;I.push(k,k+2,k+1,k+1,k+2,k+3)}},
  box(c,s,j){let h=s.map(v=>v/2);for(let [ax,sg] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){let n=[0,0,0];n[ax]=sg;let u=(ax+1)%3,w=(ax+2)%3,base=P.length/3;for(let [du,dw] of [[-1,-1],[1,-1],[1,1],[-1,1]]){let p=c.slice();p[ax]+=sg*h[ax];p[u]+=du*h[u];p[w]+=dw*h[w];vert(p,n,j)}I.push(...(sg>0?[base,base+1,base+2,base,base+2,base+3]:[base,base+2,base+1,base,base+3,base+2]))}}}}
function mannequin(jointIndex,spec,R0){let m=meshBuilder(),scale=spec.bodyScale||1;const shape=(j,c,z)=>{let b=bodyShape(j,c,z,spec.bodyProportions);return [V.add(R0[j],V.mul(b.center,scale)),V.mul(b.size,scale),jointIndex[j]]};
 for(let [n,par,off] of RIG){let r=(/_(finger|toe)\d/.test(n)?.009:.035)*scale;m.sphere(R0[n],[r,r,r],jointIndex[n],8,5);if(par&&!/_(finger|toe)\d+_0$/.test(n))m.cylinder(R0[par],R0[n],r*.7,jointIndex[par],8)}
 m.sphere(...shape('head',[0,.06,0],[.11,.14,.10]),12,8);m.box(...shape('chest',[0,-.08,0],[.32,.25,.15]));
 for(let s of ['L','R']){m.box(...shape(s+'_wrist',[0,-.045,0],[.09,.10,.035]));m.box(...shape(s+'_ankle',[0,-.025,.07],[.11,.06,.19]))}return m}
export function makeGLB(p,{fps=p.fps,t0=0,t1=p.duration,aspect=16/9}={}){
 const ts=frameTimes(p,t0,t1,fps),T=ts.map(t=>+(t-t0).toFixed(6)),chunks=[];let byteLen=0;
 const g={asset:{version:'2.0',generator:'Motion Studio '+APP_VERSION},scene:0,scenes:[{name:'Motion Studio',nodes:[],extras:{fps,duration:+(t1-t0).toFixed(6),start:t0,source:'Motion Studio '+APP_VERSION}}],nodes:[],meshes:[],materials:[],skins:[],cameras:[],accessors:[],bufferViews:[],buffers:[],animations:[{name:'Scene',samplers:[],channels:[]}]};
 const view=(arr,target)=>{let bytes=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),pad=(4-byteLen%4)%4;if(pad){chunks.push(new Uint8Array(pad));byteLen+=pad}g.bufferViews.push({buffer:0,byteOffset:byteLen,byteLength:bytes.length,...(target?{target}:{})});chunks.push(bytes);byteLen+=bytes.length;return g.bufferViews.length-1};
 const acc=(arr,type,ct,target,minmax)=>{let n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],a={bufferView:view(arr,target),componentType:ct,count:arr.length/n,type};if(minmax){let mn=Array(n).fill(Infinity),mx=Array(n).fill(-Infinity);for(let i=0;i<arr.length;i++){let k=i%n;if(arr[i]<mn[k])mn[k]=arr[i];if(arr[i]>mx[k])mx[k]=arr[i]}a.min=mn.map(v=>Math.fround(v));a.max=mx.map(v=>Math.fround(v))}g.accessors.push(a);return g.accessors.length-1};
 const timeAcc=acc(new Float32Array(T),'SCALAR',5126,null,true),oneAcc=acc(new Float32Array([0]),'SCALAR',5126,null,true);
 const material=(name,color)=>{let c=hexRGB(color).map(srgb2lin);g.materials.push({name,pbrMetallicRoughness:{baseColorFactor:[...c,1],metallicFactor:0,roughnessFactor:.75}});return g.materials.length-1};
 const node=o=>{g.nodes.push(o);return g.nodes.length-1};
 // animate one node property from per-frame values (constant → stored as the node's own TRS, no channel)
 const animate=(ni,path,vals)=>{let n=path==='rotation'?4:3;if(path==='rotation')for(let i=n;i<vals.length;i+=n){let d=0;for(let k=0;k<4;k++)d+=vals[i+k]*vals[i-n+k];if(d<0)for(let k=0;k<4;k++)vals[i+k]=-vals[i+k]}
  let constant=true;for(let i=n;i<vals.length&&constant;i++)if(Math.abs(vals[i]-vals[i%n])>1e-6)constant=false;g.nodes[ni][path]=Array.from(vals.slice(0,n),v=>+v.toFixed(7));if(constant)return;
  let s=g.animations[0].samplers.push({input:timeAcc,output:acc(new Float32Array(vals),n===4?'VEC4':'VEC3',5126,null,false),interpolation:'LINEAR'})-1;g.animations[0].channels.push({sampler:s,target:{node:ni,path}})};
 const isIdent=(path,v)=>path==='rotation'?Math.abs(v[0])<1e-7&&Math.abs(v[1])<1e-7&&Math.abs(v[2])<1e-7&&Math.abs(v[3]-1)<1e-7:path==='scale'?v.every(x=>Math.abs(x-1)<1e-7):v.every(x=>Math.abs(x)<1e-7);
 // characters
 for(let c of p.characters){let id=c.id,ji={},names=['$root',...RIG.map(r=>r[0])];names.forEach((n,i)=>ji[n]=i);
  let rest=fk({pos:[0,0,0],yaw:0,rot:{},bodyScale:c.bodyScale,bodyProportions:c.bodyProportions}).pos;let nodeOf={};nodeOf.$root=node({name:id,extras:{character:id,name:c.name||'',desc:c.desc||''}});for(let [n,par,off] of RIG){nodeOf[n]=node({name:`${id}_${n}`,translation:V.mul(bodyOffset(n,off,c.bodyProportions),c.bodyScale||1)});let pi=nodeOf[par||'$root'];(g.nodes[pi].children||(g.nodes[pi].children=[])).push(nodeOf[n])}
  let mesh=mannequin(ji,c,rest),mat=material(id,c.color),pos=acc(new Float32Array(mesh.P),'VEC3',5126,34962,true),nor=acc(new Float32Array(mesh.N),'VEC3',5126,34962,false),jo=acc(new Uint8Array(mesh.J),'VEC4',5121,34962,false),wArr=new Float32Array(mesh.J.length);for(let i=0;i<wArr.length;i+=4)wArr[i]=1;let we=acc(wArr,'VEC4',5126,34962,false),idx=acc(new Uint32Array(mesh.I),'SCALAR',5125,34963,false);
  g.meshes.push({name:id+'_mannequin',primitives:[{attributes:{POSITION:pos,NORMAL:nor,JOINTS_0:jo,WEIGHTS_0:we},indices:idx,material:mat}]});
  let ibm=new Float32Array(16*names.length);names.forEach((n,i)=>{let r=n==='$root'?[0,0,0]:rest[n];ibm.set([1,0,0,0,0,1,0,0,0,0,1,0,-r[0],-r[1],-r[2],1],i*16)});
  g.skins.push({name:id,joints:names.map(n=>nodeOf[n]),skeleton:nodeOf.$root,inverseBindMatrices:acc(ibm,'MAT4',5126,null,false)});
  let body=node({name:id+'_body',mesh:g.meshes.length-1,skin:g.skins.length-1});g.scenes[0].nodes.push(nodeOf.$root,body);
  let F=ts.length,rootT=new Float32Array(F*3),rootR=new Float32Array(F*4),rot={};for(let [n] of RIG)rot[n]=new Float32Array(F*4);
  ts.forEach((t,f)=>{let l=evalPose(p,id,t);rootT.set(l.pos,f*3);rootR.set(Q.euler(0,l.yaw*R,0),f*4);for(let [n] of RIG){let r=l.rot[n]||[0,0,0];rot[n].set(Q.euler(r[0]*R,r[1]*R,r[2]*R),f*4)}});
  animate(nodeOf.$root,'translation',rootT);animate(nodeOf.$root,'rotation',rootR);for(let [n] of RIG){animate(nodeOf[n],'rotation',rot[n]);if(isIdent('rotation',g.nodes[nodeOf[n]].rotation)&&!g.animations[0].channels.some(ch=>ch.target.node===nodeOf[n]))delete g.nodes[nodeOf[n]].rotation}
  // phụ kiện gắn xương của nhân vật (nút con kèm chuỗi xương nếu có)
  const accMap={Head:'head',Neck:'neck',Spine2:'chest',Spine1:'chest',Spine:'spine',Hips:'hips',LeftShoulder:'L_clavicle',RightShoulder:'R_clavicle',LeftArm:'L_shoulder',RightArm:'R_shoulder',LeftForeArm:'L_forearm',RightForeArm:'R_forearm',LeftHand:'L_wrist',RightHand:'R_wrist',LeftHandIndex1:'L_finger1_0',RightHandIndex1:'R_finger1_0',LeftHandRing1:'L_finger3_0',RightHandRing1:'R_finger3_0',LeftUpLeg:'L_hip',RightUpLeg:'R_hip',LeftLeg:'L_knee',RightLeg:'R_knee',LeftFoot:'L_ankle',RightFoot:'R_ankle'};
  for(let ac of c.accessories||[]){if(ac.hidden||ac.mode!=='bone')continue;let parJ=accMap[ac.bone]||'head',pi=nodeOf[parJ]??nodeOf.head,baseP=(ac.pos||[0,0,0]).map(v=>v*.01*(c.bodyScale||1)),baseR=Q.euler(...(ac.rot||[0,0,0]).map(v=>v*R));
   let ani=node({name:`${id}_acc_${ac.uid||ac.name}`,extras:{accessory:ac.uid,name:ac.name||''}});(g.nodes[pi].children||(g.nodes[pi].children=[])).push(ani);
   let aT=new Float32Array(F*3),aR=new Float32Array(F*4),aS=new Float32Array(F*3),bNodes={},bRot={};
   for(let b of ac.bones||[]){bNodes[b.id]=node({name:`${id}_acc_${ac.uid}_${b.id}`,translation:(b.pos||[0,0,0]).map(v=>v*.1)});let bpi=b.parent&&bNodes[b.parent]!==undefined?bNodes[b.parent]:ani;(g.nodes[bpi].children||(g.nodes[bpi].children=[])).push(bNodes[b.id]);bRot[b.id]=new Float32Array(F*4)}
   ts.forEach((t,f)=>{let st=evalAccessories(p,id,t)?.[ac.uid],dp=st?.pos||[0,0,0],dr=st?.rot||[0,0,0],ds=st?.scale||[1,1,1];aT.set([baseP[0]+dp[0],baseP[1]+dp[1],baseP[2]+dp[2]],f*3);aR.set(Q.mul(baseR,Q.euler(dr[0]*R,dr[1]*R,dr[2]*R)),f*4);aS.set(ds,f*3);for(let b of ac.bones||[]){let br=st?.bones?.[b.id]||[0,0,0];bRot[b.id].set(Q.euler(br[0]*R,br[1]*R,br[2]*R),f*4)}});
   animate(ani,'translation',aT);animate(ani,'rotation',aR);animate(ani,'scale',aS);for(let b of ac.bones||[])animate(bNodes[b.id],'rotation',bRot[b.id])}}
 // props (unit cube scaled by size; world transform incl. being held + custom prop bones)
 let cube=meshBuilder();cube.box([0,0,0],[1,1,1],0);let cP=acc(new Float32Array(cube.P),'VEC3',5126,34962,true),cN=acc(new Float32Array(cube.N),'VEC3',5126,34962,false),cI=acc(new Uint32Array(cube.I),'SCALAR',5125,34963,false);
 // RC21.18 · Đạo cụ có xương: lưới được skin vào các đốt (JOINTS_0 / WEIGHTS_0), đốt xoay thì thân uốn theo như trong Studio.
 // Xương và lưới tính bằng mét (không qua scale lệch trục) nên xoay không bị méo; nút lưới skin đặt ở gốc cảnh theo chuẩn glTF.
 (p.objects||[]).forEach((o,i)=>{const model=propModel(o.shape,o.color),bones=o.bones?.length?topoBones(o.bones):[],rigged=bones.length>0,span=o.size.map(v=>Math.max(1e-5,Math.abs(+v||1)));
  const geo=(P,N)=>{if(!rigged)return {POSITION:acc(new Float32Array(P),'VEC3',5126,34962,true),NORMAL:acc(new Float32Array(N),'VEC3',5126,34962,false)};let MP=new Float32Array(P.length),MN=new Float32Array(N.length);for(let v=0;v<P.length;v+=3){for(let k=0;k<3;k++)MP[v+k]=P[v+k]*span[k];let nn=[N[v]/span[0],N[v+1]/span[1],N[v+2]/span[2]],l=Math.hypot(...nn)||1;for(let k=0;k<3;k++)MN[v+k]=nn[k]/l}
   let {J,W}=propSkinWeights(MP,bones,span);return {POSITION:acc(MP,'VEC3',5126,34962,true),NORMAL:acc(MN,'VEC3',5126,34962,false),JOINTS_0:acc(J,'VEC4',5123,34962,false),WEIGHTS_0:acc(W,'VEC4',5126,34962,false)}};
  let primitives=model?model.map(part=>{let m=material(part.name,part.color);g.materials[m].doubleSided=true;g.materials[m].pbrMetallicRoughness.metallicFactor=['steel','edge','gold'].includes(part.name)?.72:.08;return {attributes:geo(part.positions,part.normals),material:m}}):[{attributes:rigged?geo(cube.P,cube.N):{POSITION:cP,NORMAL:cN},indices:cI,material:material(objectName(o,i),o.color||'#64748b')}];g.meshes.push({name:objectName(o,i),primitives});
  let ni=node({name:objectName(o,i),...(rigged?{}:{mesh:g.meshes.length-1}),extras:{desc:o.desc||'',shape:o.shape||'box'}});g.scenes[0].nodes.push(ni);
  let F=ts.length,tr=new Float32Array(F*3),rq=new Float32Array(F*4),sc=new Float32Array(F*3),bNodes={},bRot={};
  for(let b of bones){let par=b.parent?bones.find(x=>x.id===b.parent):null,parPos=par?.pos||[0,0,0];bNodes[b.id]=node({name:`${objectName(o,i)}_${b.id}`,translation:b.pos.map((v,k)=>+((v-parPos[k])*span[k]).toFixed(7))});let bpi=par&&bNodes[par.id]!==undefined?bNodes[par.id]:ni;(g.nodes[bpi].children||(g.nodes[bpi].children=[])).push(bNodes[b.id]);bRot[b.id]=new Float32Array(F*4)}
  if(rigged){let ibm=new Float32Array(16*bones.length);bones.forEach((b,k)=>ibm.set([1,0,0,0,0,1,0,0,0,0,1,0,-b.pos[0]*span[0],-b.pos[1]*span[1],-b.pos[2]*span[2],1],k*16));g.skins.push({name:objectName(o,i),joints:bones.map(b=>bNodes[b.id]),skeleton:ni,inverseBindMatrices:acc(ibm,'MAT4',5126,null,false)});g.scenes[0].nodes.push(node({name:objectName(o,i)+'_skin',mesh:g.meshes.length-1,skin:g.skins.length-1}))}
  ts.forEach((t,f)=>{let x=propTransform(p,i,t);tr.set(x.pos,f*3);rq.set(x.q,f*4);sc.set(rigged?x.size.map((v,k)=>v/span[k]):x.size,f*3);let ob=evalObjectBones(p,i,t);for(let b of bones){let br=ob?.[b.id]||[0,0,0];bRot[b.id].set(Q.euler(br[0]*R,br[1]*R,br[2]*R),f*4)}});animate(ni,'translation',tr);animate(ni,'rotation',rq);animate(ni,'scale',sc);
  for(let b of bones)animate(bNodes[b.id],'rotation',bRot[b.id]);
  for(let path of ['rotation','scale'])if(isIdent(path,g.nodes[ni][path])&&!g.animations[0].channels.some(ch=>ch.target.node===ni&&ch.target.path===path))delete g.nodes[ni][path]});
 // camera (glTF cameras look down local −Z: columns = right, up, back)
 g.cameras.push({name:'Camera',type:'perspective',perspective:{yfov:cameraAt(p,ts[0]??0).fov*R,znear:.05,zfar:100,aspectRatio:aspect},extras:{lensMM:ts.map(t=>+cameraAt(p,t).lens.toFixed(2)),note:'glTF không hoạt hình được yfov; lensMM là tiêu cự (mm, khung 35mm) theo từng frame'}});let cn=node({name:'Camera',camera:0});g.scenes[0].nodes.push(cn);
 {let F=ts.length,tr=new Float32Array(F*3),rq=new Float32Array(F*4);ts.forEach((t,f)=>{let c=cameraAt(p,t);tr.set(c.pos,f*3);rq.set(quatFromBasis(c.right,c.up,c.back),f*4)});animate(cn,'translation',tr);animate(cn,'rotation',rq)}
 if(!g.animations[0].channels.length)g.animations=[];
 for(let k of ['skins','cameras','materials'])if(!g[k].length)delete g[k];
 let binLen=byteLen+(4-byteLen%4)%4;g.buffers.push({byteLength:binLen});
 let json=new TextEncoder().encode(JSON.stringify(g)),jsonLen=json.length+(4-json.length%4)%4,total=12+8+jsonLen+8+binLen,out=new Uint8Array(total),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);dv.setUint32(12,jsonLen,true);dv.setUint32(16,0x4E4F534A,true);out.set(json,20);out.fill(0x20,20+json.length,20+jsonLen);
 let o=20+jsonLen;dv.setUint32(o,binLen,true);dv.setUint32(o+4,0x004E4942,true);o+=8;for(let c of chunks){out.set(c,o);o+=c.length}return out}

// ------------------------------------------------------------------ OpenPose (COCO-18 body + 21-point hands), same colours as ControlNet/DWPose
export const OPENPOSE={
 limbs:[[1,2],[1,5],[2,3],[3,4],[5,6],[6,7],[1,8],[8,9],[9,10],[1,11],[11,12],[12,13],[1,0],[0,14],[14,16],[0,15],[15,17]],
 colors:[[255,0,0],[255,85,0],[255,170,0],[255,255,0],[170,255,0],[85,255,0],[0,255,0],[0,255,85],[0,255,170],[0,255,255],[0,170,255],[0,85,255],[0,0,255],[85,0,255],[170,0,255],[255,0,255],[255,0,170],[255,0,85]],
 handEdges:[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],[0,17],[17,18],[18,19],[19,20]]};
// World keypoints from fk() output. Body order: nose, neck, R sho/elb/wri, L sho/elb/wri, R hip/knee/ankle, L hip/knee/ankle, R eye, L eye, R ear, L ear.
// RC21.18 · Điểm mặt và đầu ngón tay co theo tỷ lệ của rig (bodyScale), giống các khớp còn lại.
export function poseKeypoints(w){let P=w.pos,hq=w.q.head,k=w.bodyScale||1,loc=v=>V.add(P.head,Q.rot(hq,V.mul(v,k))),body=[loc([0,.05,.10]),V.lerp(P.L_shoulder,P.R_shoulder,.5),P.R_shoulder,P.R_elbow,P.R_wrist,P.L_shoulder,P.L_elbow,P.L_wrist,P.R_hip,P.R_knee,P.R_ankle,P.L_hip,P.L_knee,P.L_ankle,loc([-.035,.085,.088]),loc([.035,.085,.088]),loc([-.105,.06,0]),loc([.105,.06,0])],hands={};
 for(let s of ['L','R']){let h=[P[s+'_wrist']];for(let f=0;f<5;f++){for(let b=0;b<3;b++)h.push(P[`${s}_finger${f}_${b}`]);let n=`${s}_finger${f}_2`;h.push(V.add(P[n],Q.rot(w.q[n],[0,-.025*k,0])))}hands[s]=h}return {body,hands}}
const hsv=h=>{let i=Math.floor(h*6),f=h*6-i,q=1-f,t=f,v=[[1,t,0],[q,1,0],[0,1,t],[0,q,1],[t,0,1],[1,0,q]][i%6];return v.map(x=>Math.round(x*255))};
// Draw on a 2D canvas context. project(p3) → [x,y] in pixels or null when behind the camera.
export function drawOpenPose(ctx,people,project,{width,height}){ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);let s=Math.max(1,Math.min(width,height)/720),stick=4*s,rad=4*s;
 for(let kp of people){let b=kp.body.map(project);OPENPOSE.limbs.forEach(([i,j],k)=>{let A=b[i],B=b[j];if(!A||!B)return;let c=OPENPOSE.colors[k],len=Math.hypot(B[0]-A[0],B[1]-A[1]);ctx.save();ctx.translate((A[0]+B[0])/2,(A[1]+B[1])/2);ctx.rotate(Math.atan2(B[1]-A[1],B[0]-A[0]));ctx.beginPath();ctx.ellipse(0,0,Math.max(len/2,.5),stick,0,0,2*Math.PI);ctx.fillStyle=`rgb(${c.map(v=>Math.floor(v*.6)).join(',')})`;ctx.fill();ctx.restore()});
  b.forEach((P,k)=>{if(!P)return;ctx.beginPath();ctx.arc(P[0],P[1],rad,0,2*Math.PI);ctx.fillStyle=`rgb(${OPENPOSE.colors[k].join(',')})`;ctx.fill()})}
 // hands: same look as ControlNet, but dots / lines shrink with the hand's size on screen so small hands stay readable
 for(let kp of people)for(let side of ['L','R']){let h=kp.hands[side].map(project),span=h[0]&&h[12]?Math.hypot(h[12][0]-h[0][0],h[12][1]-h[0][1]):0,r=Math.max(1,Math.min(rad,span/14)),lw=Math.max(1,Math.min(2*s,span/18));ctx.lineWidth=lw;ctx.lineCap='round';OPENPOSE.handEdges.forEach(([i,j],e)=>{if(!h[i]||!h[j])return;ctx.strokeStyle=`rgb(${hsv(e/OPENPOSE.handEdges.length).join(',')})`;ctx.beginPath();ctx.moveTo(...h[i]);ctx.lineTo(...h[j]);ctx.stroke()});
  for(let P of h){if(!P)continue;ctx.beginPath();ctx.arc(P[0],P[1],r,0,2*Math.PI);ctx.fillStyle='rgb(0,0,255)';ctx.fill()}}}

// ------------------------------------------------------------------ Google Flow pack (start/end frames + text-only prompts per short segment)
const colorWord=h=>{let [r,g,b]=hexRGB(h),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2;if(d<.12)return l>.8?'white':l<.2?'black':'grey';let hue=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;hue*=60;let w=hue<15?'red':hue<45?'orange':hue<70?'yellow':hue<160?'green':hue<200?'cyan':hue<250?'blue':hue<290?'purple':hue<335?'pink':'red';return (l>.62&&w!=='yellow'?'light ':'')+w};
const limbName={R_wrist:'right hand',L_wrist:'left hand',R_ankle:'right foot',L_ankle:'left foot'};
function dirWords(v){let [f,u,l]=v,m=Math.hypot(f,u,l),w=[];if(Math.abs(f)>.4*m)w.push(f>0?'forward':'back');if(Math.abs(u)>.4*m)w.push(u>0?'up':'down');if(Math.abs(l)>.4*m)w.push(l>0?'to its left':'to its right');return w.join(' and ')||'slightly'}
// Plain-English description of what one character does between a and b (relative to its own facing at a).
export function describeMotion(p,id,a,b){let la=evalPose(p,id,a),lb=evalPose(p,id,b),yaw=la.yaw*R,F=[Math.sin(yaw),0,Math.cos(yaw)],Lf=[Math.cos(yaw),0,-Math.sin(yaw)],rel=v=>[V.dot(v,F),v[1],V.dot(v,Lf)],out=[];
 let d=rel(V.sub(lb.pos,la.pos));if(Math.abs(d[0])>.12)out.push(d[0]>0?`moves forward ${d[0].toFixed(1)} m`:`moves back ${(-d[0]).toFixed(1)} m`);if(Math.abs(d[2])>.12)out.push(`moves ${d[2]>0?'to its left':'to its right'} ${Math.abs(d[2]).toFixed(1)} m`);
 let dy=((lb.yaw-la.yaw+540)%360)-180;if(Math.abs(dy)>12)out.push(`turns ${Math.round(Math.abs(dy))}° to its ${dy>0?'left':'right'}`);
 /* RC21.18 · ngưỡng nhảy theo chiều cao cổ chân của chính rig (bodyScale / tỷ lệ chân), không phải của Xbot */let rest=fk({...la,pos:[0,0,0],yaw:0,rot:{}}).pos,sc=la.bodyScale||1,ankleRest=Math.min(rest.L_ankle[1],rest.R_ankle[1]),lift=.08*sc;
 let n=Math.max(2,Math.round((b-a)*p.fps)),hips=[],air=false,lim={};for(let k=0;k<=n;k++){let t=a+(b-a)*k/n,w=fk(evalPose(p,id,t));hips.push(w.pos.hips[1]);if(w.pos.L_ankle[1]>ankleRest+lift&&w.pos.R_ankle[1]>ankleRest+lift)air=true;for(let j in limbName)(lim[j]||(lim[j]=[])).push(rel(V.sub(w.pos[j],w.pos.hips)))}
 if(air)out.push('jumps (both feet leave the ground)');else{let lo=Math.min(...hips)-hips[0],hi=Math.max(...hips)-hips[0];if(lo<-.12)out.push(`lowers its body ${(-lo).toFixed(1)} m${hips.at(-1)-hips[0]>lo+.08?' then rises':''}`);else if(hi>.1)out.push(`rises ${hi.toFixed(1)} m`)}
 let moves=Object.entries(lim).map(([j,s])=>{let pk=0,pv=[0,0,0];for(let v of s){let dv=V.sub(v,s[0]),m=V.len(dv);if(m>pk){pk=m;pv=dv}}let net=V.len(V.sub(s.at(-1),s[0]));return {j,pk,pv,net}}).filter(m=>m.pk>.18).sort((x,y)=>y.pk-x.pk).slice(0,3);
 for(let m of moves){let fast=m.pk/(b-a)>2.5;out.push(`${limbName[m.j]} ${fast?'snaps':'moves'} ${dirWords(m.pv)} (${m.pk.toFixed(1)} m)${m.net<m.pk*.45?' and pulls back':''}`)}
 return out}
// Các thời điểm camera cắt cảnh: key 'hold' làm góc máy đổi (shot đã ghép cũng biên dịch thành key 'hold').
export function cameraCutTimes(p){let k=p.cameraRig?flatCameraKeys(p):(p.cameraKeys||[]),out=[];for(let i=1;i<k.length;i++){if(k[i][4]!=='hold')continue;let a=k[i-1],b=k[i];if([1,2,3,5,6,7,8].some(j=>Math.abs((+a[j]||0)-(+b[j]||0))>1e-6))out.push(b[0])}for(let s of p.production?.shots||[])out.push(s.start,s.end);return [...new Set(out.map(t=>+t.toFixed(6)))].sort((x,y)=>x-y)}
// RC21.18 · Mô tả camera tính cả tịnh tiến (trượt ngang theo trục phải của camera, lên / xuống theo trục Y, tiến / lùi theo hướng nhìn) và đổi tiêu cự, không chỉ góc + khoảng cách.
// RC21.18 · b là điểm cắt camera thì đọc góc máy ngay TRƯỚC điểm cắt (camera của chính shot này), không phải góc máy của shot sau.
function camText(p,a,b,cutEnd=false){let CA=cameraAt(p,a),CB=cameraAt(p,cutEnd?Math.max(a,b-1e-4):b),A=CA.state,B=CB.state,{shot,angle,side}=camWords,da=B[0]-A[0],de=B[1]-A[1],dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],dT=CB.target.map((v,i)=>v-CA.target[i]),
 fwd=-dot(dT,CA.back)-(B[2]-A[2]),tr=dot(dT,CA.right),ped=dT[1],zoom=(CB.lens||0)/(CA.lens||1),m=v=>Math.abs(v).toFixed(1)+' m',
 mv=[Math.abs(da)>5?`orbit ${da>0?'left':'right'} ${Math.abs(Math.round(da))}°`:'',fwd>.3?'push in':fwd<-.3?'pull out':'',Math.abs(tr)>.3?`truck ${tr>0?'right':'left'} ${m(tr)}`:'',Math.abs(ped)>.3?`pedestal ${ped>0?'up':'down'} ${m(ped)}`:'',Math.abs(de)>6?(de>0?'crane up':'crane down'):'',zoom>1.15?'zoom in':zoom<1/1.15?'zoom out':''].filter(Boolean);
 return `${shot(A[2])}, ${angle(A[1])}, ${side(A[0])}${mv.length?`; camera moves: ${mv.join(', ')}`:'; static camera'}`}
export function makeFlowPack(p,{t0=0,t1=p.duration,seg=2,aspect='16:9'}={}){let fps=p.fps,snap=t=>Math.round(t*fps)/fps,up=t=>Math.ceil(t*fps-1e-6)/fps;
 // RC21.18 · mốc cuối của cảnh không tròn frame (ví dụ 1,01 s) giữ đúng thời lượng, không bị làm tròn hụt về 1,00 s.
 let end=t=>t>=p.duration-1e-9?p.duration:snap(t);t0=snap(Math.max(0,t0));t1=end(Math.min(p.duration,t1));if(t1-t0<1/fps-1e-9)throw Error('Vùng quá ngắn');
 // RC21.18 · điểm cắt camera (key 'hold' đổi góc máy, hoặc ranh giới shot) luôn là ranh giới đoạn, kể cả khi đoạn ngắn hơn seg.
 /* điểm cắt lệch lưới frame làm tròn LÊN để khung đầu shot mới đã là camera mới */let camCuts=cameraCutTimes(p).map(up).filter(t=>t>t0+1e-6&&t<t1-1e-6),isCut=t=>camCuts.some(c=>Math.abs(c-t)<1e-6);
 let cuts=[t0];for(;;){let cur=cuts.at(-1),nc=camCuts.find(t=>t>cur+1e-6),nx=snap(cur+seg);if(nc!==undefined&&nc<=nx+1e-6){cuts.push(nc);continue}if(nx<t1-1e-6)cuts.push(nx);else break}if(t1-cuts.at(-1)<.25&&cuts.length>1&&!isCut(cuts.at(-1)))cuts.pop();cuts.push(t1);
 let fname=(i,t,x='')=>`k${String(i).padStart(2,'0')}_${t.toFixed(2)}s${x}.png`,frames=cuts.map((t,i)=>({t,file:fname(i,t)}));
 // RC21.18 · tại điểm cắt camera, khung cuối của shot trước chụp bằng camera của shot trước (camT ngay trước điểm cắt), khác khung đầu của shot sau.
 let ends=cuts.map((t,i)=>i>0&&isCut(t)?{t,camT:t-1e-4,file:fname(i,t,'_het-shot-truoc')}:null);frames=frames.flatMap((f,i)=>ends[i]?[ends[i],f]:[f]);
 let lastOf=i=>ends[i+1]||frames.find(f=>f.t===cuts[i+1]&&f.camT===undefined);
 let who=p.characters.map(c=>`${c.id}${c.name?` = "${c.name}"`:''}${c.desc?` (${c.desc})`:''}`).join('; '),props=(p.objects||[]).map((o,i)=>`"${objectName(o,i)}"${o.desc?` (${o.desc})`:''}`).join('; ');
 let segments=[];for(let i=0;i<cuts.length-1;i++){let a=cuts[i],b=cuts[i+1],L=[];
  L.push(`SHOT ${i+1}/${cuts.length-1} · ${a.toFixed(2)}–${b.toFixed(2)}s (${(b-a).toFixed(1)} s) · ${aspect}`);L.push(`First frame: ${frames.find(f=>f.t===a&&f.camT===undefined).file} · Last frame: ${lastOf(i).file} (both redrawn as the final characters).`);
  L.push(`Camera: ${camText(p,a,b,!!ends[i+1])}.`);L.push('Action (one continuous move from the first frame to the last frame, keep this timing):');
  /* RC21.18 · ghi chú đúng mốc chuyển đoạn thuộc đoạn bắt đầu tại mốc đó (ghi chú ở mốc cuối cùng thuộc đoạn cuối) */let last=i===cuts.length-2,inSeg=n=>{let u=n.until??n.t;return (n.t<b-1e-6||(last&&n.t<=b+1e-6))&&(u>a+1e-6||n.t>=a-1e-6)};
  for(let n of (p.notes||[]).filter(inSeg).sort((x,y)=>x.t-y.t)){let s=Math.max(a,n.t),e=Math.min(b,n.until??n.t);L.push(`- ${e-s>1e-6?`${s.toFixed(1)}–${e.toFixed(1)}`:s.toFixed(1)}s: ${n.text}`)}
  for(let c of p.characters){let d=describeMotion(p,c.id,a,b);L.push(`- ${c.id}: ${d.length?d.join('; '):'holds the pose (small breathing only)'}.`)}
  (p.objects||[]).forEach((o,k)=>{for(let h of propHolds(p,k)){if(h.from>a+1e-6&&h.from<b-1e-6)L.push(`- ${h.by} takes "${objectName(o,k)}" at ${h.from.toFixed(1)}s.`);if(h.to>a+1e-6&&h.to<b-1e-6&&!attachAt(p,k,h.to+1e-3)){let e=propTransform(p,k,b);L.push(`- ${h.by} lets go of "${objectName(o,k)}" at ${h.to.toFixed(1)}s${propLowest(e)<.05?'; it falls and lands on the floor':''}.`)}}});
  for(let ic of (p.intendedContacts||[]).filter(c=>c.from<b&&c.to>a))L.push(`- Intended contact ${ic.from.toFixed(1)}–${ic.to.toFixed(1)}s${ic.note?`: ${ic.note}`:''} (the hit must visibly land).`);
  L.push(`Characters: ${who}.${props?` Props: ${props}.`:''}`);L.push('Rules: one continuous shot, no cuts, no extra people, no text; feet stay planted unless stepping; keep the same character look as the first frame.');
  segments.push({i:i+1,a,b,prompt:L.join('\n')})}
 let imagePrompt=['Redraw this 3D pose reference as a finished film frame.','Keep EXACTLY: every limb angle of each character, their positions and size in the frame, the camera angle and framing.',...p.characters.map(c=>`- the ${colorWord(c.color)} mannequin = ${c.id}${c.name?` "${c.name}"`:''}${c.desc?`: ${c.desc}`:''}`),...(p.objects||[]).map((o,i)=>`- the box "${objectName(o,i)}" (${(o.size||[]).map(v=>+(+v).toFixed(2)).join('×')} m) = ${o.desc||objectName(o,i)}`),'Remove the mannequins, coloured outlines and grid floor; add a real setting. Style: [your style here]. No text.'].join('\n');
 let text=['=== PROMPT VẼ LẠI KHUNG (dùng cho mọi ảnh trong thư mục khung/) ===',imagePrompt,'',...segments.flatMap(s=>[`=== SHOT ${s.i} ===`,s.prompt,''])].join('\n');
 let readme=[`GÓI CHO GOOGLE FLOW · ${segments.length} đoạn · ${t0.toFixed(2)}–${t1.toFixed(2)}s · ${aspect} · tạo bởi Motion Studio ${APP_VERSION}`,'',
  '1) Vẽ lại khung: đưa từng ảnh trong thư mục khung/ (kèm ảnh nhân vật của anh) vào công cụ tạo ảnh (Gemini / Nano Banana, Higgsfield…), dán "PROMPT VẼ LẠI KHUNG" trong prompts.txt.',
  '2) Trong Flow chọn chế độ dùng ảnh làm khung đầu / khung cuối (Frames to Video):',...segments.map(s=>`   - Đoạn ${s.i}: khung đầu ${frames.find(f=>f.t===s.a&&f.camT===undefined).file} → khung cuối ${lastOf(s.i-1).file}, dán prompt "SHOT ${s.i}"`),
  '   Khung cuối của đoạn trước = khung đầu của đoạn sau nên các clip nối liền nhau (trừ chỗ cắt camera: có ảnh "_het-shot-truoc" riêng cho khung cuối).','3) Ghép các clip theo thứ tự.','',
  'Lưu ý: Flow vẫn tự đoán chuyển động giữa hai khung; đoạn càng ngắn càng sát JSON. Muốn khớp tuyệt đối: dùng video điều khiển (tab Xuất) với công cụ video-to-video, hoặc file .glb / .bvh trong Blender.'].join('\n');
 return {frames,segments,imagePrompt,text,readme}}

// ------------------------------------------------------------------ ZIP (store, no compression; UTF-8 names)
const CRC=(()=>{let t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
export function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
// RC21.146 · RGBA → PNG. canvas.toBlob của Chrome chờ trang rảnh mới nén (hơn 1 giây mỗi ảnh khi đang xuất), nên nén thẳng bằng CompressionStream.
// Ghi đúng số màu và độ trong suốt, không bị nhân sẵn alpha như khi đi qua canvas.
export async function pngFromRGBA(px,w,h){let row=w*4,raw=new Uint8Array((row+1)*h);for(let y=0;y<h;y++){let o=y*(row+1),i=y*row;raw[o]=1;/* lọc Sub: ghi hiệu với điểm bên trái */for(let x=0;x<row;x++)raw[o+1+x]=x<4?px[i+x]:px[i+x]-px[i+x-4]}
 let z=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()),part=(type,data)=>{let b=new Uint8Array(12+data.length),v=new DataView(b.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)b[4+i]=type.charCodeAt(i);b.set(data,8);v.setUint32(8+data.length,crc32(b.subarray(4,8+data.length)));return b},head=new Uint8Array(13),v=new DataView(head.buffer);v.setUint32(0,w);v.setUint32(4,h);head.set([8,6,0,0,0],8);
 let all=[new Uint8Array([137,80,78,71,13,10,26,10]),part('IHDR',head),part('sRGB',new Uint8Array([0])),part('IDAT',z),part('IEND',new Uint8Array())],out=new Uint8Array(all.reduce((n,a)=>n+a.length,0)),o=0;for(let a of all){out.set(a,o);o+=a.length}return out}
export function zipStore(files,date=new Date()){let enc=new TextEncoder(),parts=[],central=[],off=0,dos=((((date.getFullYear()-1980)&127)<<25)|((date.getMonth()+1)<<21)|(date.getDate()<<16)|(date.getHours()<<11)|(date.getMinutes()<<5)|(date.getSeconds()>>1))>>>0;
 for(let f of files){let name=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data instanceof Uint8Array?f.data:new Uint8Array(f.data),crc=crc32(data),h=new DataView(new ArrayBuffer(30)),c=new DataView(new ArrayBuffer(46));
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint32(10,dos,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint32(12,dos,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
  parts.push(new Uint8Array(h.buffer),name,data);central.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length}
 let cs=central.reduce((n,a)=>n+a.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 let all=[...parts,...central,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((n,a)=>n+a.length,0)),o=0;for(let a of all){out.set(a,o);o+=a.length}return out}
