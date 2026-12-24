import {exportPack,importPack} from './studio-pack.js';
import {dedupeModels,importSceneModel,loadModel,makeRestPreview,disposeRig,importModel,listModels,rigKey,scaleRig,tintRig,ensureAccessories,listAccessories,importAccessory,accessoryError,saveModelJoints,rerigModel,EDIT_JOINTS,ACCESSORY_BONES,ACCESSORY_SLOTS,BUILTIN_ACCESSORIES,BONE_DIRECTIONS,makeChainBones,normBones,appendBone,removeBone,normAccessory} from './3d/character-models.js';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
import {DEFAULT_MODEL,modelId,modelName} from './character-model-id.js';
import {BODY_FIELDS,BODY_MIN,BODY_MAX,BODY_PRESETS,bodyValues,estimateHeightM} from './body-proportions.js';
import * as T from 'three';
import {fk,solveHinge,Q,V,jointLimit,RIG,idleStandRot} from './core.js';
import {applyPose} from './3d/retarget.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {readAssets,ASSET_KEY} from './asset-library.js';
import {PROP_SHAPES} from './library.js';
import {KEY,template} from './character-library.js';
import {UNIT_META,objectUnit,metersToUnit,unitToMeters,formatDimensions} from './metric.js';
const $=id=>document.getElementById(id),PARENT_OF=Object.fromEntries(RIG.map(([n,p])=>[n,p])),DEG=Math.PI/180;
let mode='character',list=[],active='',preview,previewKey='',renderer,cam,controls,world,ready=false;
let previewEpoch=0,draftModel={id:DEFAULT_MODEL,name:'Xbot'},draftAcc=[],draftAssetBones=[];
let propBoneEdit=null; // chỉnh xương cho phụ kiện nhân vật hoặc đồ vật 3D
let accSaveTimer=0;
// RC21.18 · Ảnh chụp form nhân vật lúc vừa chọn; khác ảnh này = có chỉnh sửa chưa lưu (tên, màu, scale, mô tả, tỷ lệ, model, phụ kiện).
let formBase=null;
const formSnap=()=>assetType==='character'?{kind:'character',id:active,name:$('libName').value,color:$('libColor').value,scale:$('libScale').value,desc:$('libDesc').value,body:Object.keys(BODY_FIELDS).map(k=>$('body_'+k).value).join(),model:draftModel?.id,acc:JSON.stringify(draftAcc||[])}:{kind:assetType,id:assetActive,name:$('libName').value,color:$('libColor').value,desc:$('libDesc').value,shape:$('assetShape').value,unit:$('assetUnit').value,size:['assetX','assetY','assetZ'].map(k=>$(k).value).join(),bones:JSON.stringify(draftAssetBones||[])};
function formDirty(){if(!formBase||mode!=='character'||rigEdit)return false;let now=formSnap();if(now.kind!==formBase.kind||now.id!==formBase.id||!(assetType==='character'?list.some(x=>x.libraryId===active):assets.some(x=>x.assetId===assetActive)))return false;return Object.keys(now).some(k=>now[k]!==formBase[k])}
// Chạy fn sau khi đã lưu bản đang sửa dở (nếu có).
const afterKeep=fn=>formDirty()||accSaveTimer&&mode==='character'&&assetType==='character'?keepThen(fn):fn();
// Lưu bản đang sửa trước khi rời nhân vật (đổi thẻ, đổi studio, đổi loại tài nguyên); lỗi (vd. tỷ lệ ngoài 50–150%) thì ở lại.
function keepThen(then){let accOnly=!!accSaveTimer;clearTimeout(accSaveTimer);accSaveTimer=0;let name=(assetType==='character'?list.find(x=>x.libraryId===active):assets.find(x=>x.assetId===assetActive))?.name||'tài nguyên';accOnly=accOnly&&formBase&&Object.entries(formSnap()).every(([k,v])=>k==='acc'||v===formBase[k]);let msg=(accOnly?'Đã cập nhật trang phục & trang sức':'Đã tự lưu thay đổi của '+name)+' · đã lưu vào kho';return Promise.resolve().then(save).catch(e=>{$('libStatus').textContent='Chưa lưu được thay đổi của '+name+': '+e.message;throw e}).then(then).then(r=>{$('libStatus').textContent=msg;return r})}
// RC21.12.1 · Lưu ngay vào kho khi đổi model / chỉnh xương / phụ kiện (trước đây phải bấm "Lưu thay đổi" ở cuối cột phải, dễ mất).
// msg=null: không đổi dòng trạng thái.
async function autoKeep(msg){if(mode!=='character'||assetType!=='character'||rigEdit)return;let st=msg??$('libStatus').textContent;await save();$('libStatus').textContent=st+(st.includes('đã lưu vào kho')?'':' · đã lưu vào kho')}
let rigEdit=null; // RC21.11 · trạng thái chỉnh xương (xem cuối file)
try{list=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{}
function persist(){localStorage.setItem(KEY,JSON.stringify(list))}
const heightBadge=document.createElement('span');heightBadge.id='libHeightBadge';heightBadge.className='heightBadge';heightBadge.title='Chiều cao đứng ước tính của nhân vật';
{const lab=$('libScale')?.closest('label');if(lab){const head=document.createElement('span');head.className='fieldHead';head.append(lab.firstChild,heightBadge);lab.prepend(head)}}
function updateHeightBadge(spec,rig){const p=spec?.bodyProportions,cm=(rig?rig.height*estimateHeightM(1,p)/estimateHeightM(1):estimateHeightM(spec?.bodyScale||1,p))*100;heightBadge.textContent=`≈ ${cm.toFixed(1)} cm`}
// Animation Studio can resize a character (Co giãn); keep this editor in step with the stored library.
window.addEventListener('ams-library-changed',()=>{try{list=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{}let a=list.find(x=>x.libraryId===active);if(a){$('libScale').value=a.bodyScale;if(formBase)formBase.scale=$('libScale').value;updateHeightBadge(a,preview?.rig)}syncSliders();fill()});
function fill(){if(assetType!=='character'){fillAssets();return}let old=$('rc8Template').value;$('rc8Template').replaceChildren(new Option('Chọn nhân vật trong kho',''),...list.map(a=>new Option(a.name,a.libraryId)));$('rc8Template').value=old; let inScene=new Set((window.ams?.workspaceActors?.()||[]).map(c=>c.libraryId));$('libList').replaceChildren(...list.map(a=>{let b=document.createElement('button');b.textContent=a.name+(inScene.has(a.libraryId)?' · trong cảnh':'');b.title=a.name+' · model '+modelName(a)+(inScene.has(a.libraryId)?' · đang có trong cảnh':'')+' · bấm để chỉnh nhân vật này';b.setAttribute('aria-label',b.textContent+' · model '+modelName(a));b.className=a.libraryId===active?'primary':'';b.onclick=()=>{if(a.libraryId===active&&mode==='character'&&!rigEdit&&(accSaveTimer||formDirty())){$('libStatus').textContent='Đang có thay đổi chưa lưu của '+a.name+' · giữ nguyên, không nạp lại';return}safe(()=>choose(a.libraryId))};return b}));}
function initPreview(){if(renderer)return;world=new T.Scene();world.background=new T.Color('#1b1730');world.add(new T.GridHelper(12,24),new T.HemisphereLight(0xe2edff,0x405065,2));let key=new T.DirectionalLight(0xffffff,2.5);key.position.set(3,6,4);world.add(key);renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));$('libView').append(renderer.domElement);cam=new T.PerspectiveCamera(42,1,.005,200);controls=new OrbitControls(cam,renderer.domElement);controls.zoomToCursor=true;/* RC21.63 · lăn chuột zoom về đúng chỗ con trỏ */controls.addEventListener('change',render);new ResizeObserver(render).observe($('libView'));}
function render(){if(!renderer||mode!=='character')return;let w=$('libView').clientWidth,h=$('libView').clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();renderer.render(world,cam)}
function focus(part='full',back=false){if(!preview)return;let box=new T.Box3().setFromObject(preview.rig.wrap,true),size=box.getSize(new T.Vector3()),p=box.getCenter(new T.Vector3());let s=Math.max(.01,size.y),d=Math.max(s,size.x)*.5/Math.tan(cam.fov*Math.PI/360)*1.3;d*=Math.max(1,1/(cam.aspect||1));if(part!=='full'){let b=preview.rig.bones[part==='hand'?'RightHand':'RightFoot'];if(b)b.getWorldPosition(p);d=s*.23}controls.target.copy(p);cam.position.copy(p).add(new T.Vector3(part==='full'?0:d*.3,d*.06,(back?-1:1)*d));controls.update();render()}
async function showCharacter(spec,refocus=false){initPreview();let nextKey=rigKey(spec);if(preview&&previewKey===nextKey&&!refocus){let rig=preview.rig;scaleRig(rig,spec.bodyScale||1);tintRig(rig,spec);preview={rig,spec};if(!Object.keys(poseRot).length){applyPose(rig,fk(poseLocal(spec)),()=>null);rig.wrap.updateMatrixWorld(true)}poseIK();updateHeightBadge(spec,rig);render();return}clearPreview();const ticket=previewEpoch; $('libStatus').textContent='Đang nạp model 3D…';updateHeightBadge(spec,null);render();let rig;try{const source=await loadModel(modelId(spec));await ensureAccessories(spec);if(ticket!==previewEpoch||mode!=='character'||assetType!=='character')return;rig=makeRestPreview(source,spec);world.add(rig.wrap);preview={rig,spec};syncBones();previewKey=nextKey;preview={rig,spec};poseIK();updateHeightBadge(spec,rig);$('libStatus').textContent=(ikOn?'IK thử dáng · ':'Model 3D · ')+modelName(spec);if(refocus)focus();else render()}catch(e){if(rig)disposeRig(rig);if(ticket===previewEpoch){$('libStatus').textContent='Không nạp được model: '+e.message;render()}}}
function choose(id){if(assetType!=='character'){chooseAsset(id);return}if(active&&active!==id&&mode==='character'&&!rigEdit&&(accSaveTimer||formDirty()))return keepThen(()=>choose(id));let a=list.find(x=>x.libraryId===id);if(!a)return;if(rigEdit)endRigEdit();active=id;if(propBoneEdit)endPropBoneEdit();draftModel={id:modelId(a),name:modelName(a)};draftAcc=structuredClone(a.accessories||[]);renderAcc();refreshModels();for(const [k,v] of Object.entries({libName:a.name,libColor:a.color,libScale:a.bodyScale,libDesc:a.desc}))$(k).value=v;for(let [k,v] of Object.entries(bodyValues(a.bodyProportions)))$('body_'+k).value=Math.round(v*100);syncSliders();updateHeightBadge(a,null);$('libTitle').textContent=a.name;fill();formBase=formSnap();syncSceneQuickBtn?.();return showCharacter(a,true)}
function save(){if(assetType!=='character'){saveAsset();return}if(propBoneEdit)applyPropBoneEdit(true);if(rigEdit)return (rigEdit.dirty?applyRigEdit(false,true):Promise.resolve(endRigEdit())).then(save);let a=list.find(x=>x.libraryId===active);if(!a)return;let scale=Number($('libScale').value);if(!(scale>=.05&&scale<=20))throw Error('Scale từ 0.05 đến 20');let next={...a,name:$('libName').value.trim()||a.name,color:$('libColor').value,desc:$('libDesc').value,bodyScale:scale,bodyProportions:readBody(),modelId:draftModel.id,modelName:draftModel.name,accessories:structuredClone(draftAcc)};if(!next.accessories.length)delete next.accessories;let updated=list.map(x=>x===a?next:x);window.ams.workspaceSync(updated);list=updated;persist();return choose(active).then(()=>{if(preview)$('libStatus').textContent='Đã lưu và đồng bộ model với cảnh'})}
function readBody(){return Object.fromEntries(Object.keys(BODY_FIELDS).map(k=>{let v=Number($('body_'+k).value)/100;if(!Number.isFinite(v)||v<BODY_MIN||v>BODY_MAX)throw Error('Tỷ lệ '+BODY_FIELDS[k]+' phải từ 50–150%');return [k,v]}))}
function previewBody(refocus=false){let a=list.find(x=>x.libraryId===active);if(!a||assetType!=='character')return;let scale=Number($('libScale').value);if(!Number.isFinite(scale)||scale<.05||scale>20)throw Error('Scale từ 0.05 đến 20');return showCharacter({...a,color:$('libColor').value,bodyScale:scale,bodyProportions:readBody(),modelId:draftModel.id,modelName:draftModel.name,accessories:draftAcc},refocus)}
// The only model editor is Character Studio; pending selection is committed with Save.
const modelPanel=document.createElement('div');modelPanel.id='libModelPanel';modelPanel.innerHTML='<label class="field">Model 3D<select id="libModel"></select></label><button id="libImportModel" type="button">＋ Nhập model (GLB · FBX · OBJ)</button><input type="file" accept=".glb,.fbx,.obj" id="libModelFile" hidden><p class="hint">Model có xương Mixamo dùng ngay. Model chưa có xương sẽ được <b>tự gắn xương</b> (đứng T/A-pose, mặt nhìn trước). Tối đa 150 MB, lưu trong trình duyệt. Bấm Lưu thay đổi để đồng bộ cả cảnh.</p>';$('bodyPanel').before(modelPanel);
const presetBar=document.createElement('div');presetBar.id='bodyPresets';presetBar.className='presetRow';for(const [id,p] of Object.entries(BODY_PRESETS)){const b=document.createElement('button');b.type='button';b.dataset.bodyPreset=id;b.textContent=p.label.split(' · ')[0];b.title=p.label;b.onclick=()=>safe(()=>{for(const k of Object.keys(BODY_FIELDS))$('body_'+k).value=Math.round((p.values[k]??1)*100);(syncSliders(),previewBody())});presetBar.append(b)}$('bodyFields').before(presetBar);
let modelChoices=[];
// RC21.12.1 · Lần đầu mở kho: gộp các model trùng (lỡ nhập một file nhiều lần) và trỏ nhân vật sang bản giữ lại.
let dedupeOnce=null;
function dedupeModelsOnce(){return dedupeOnce??=(async()=>{try{let uses=id=>list.filter(a=>a.modelId===id).length,map=await dedupeModels(uses);if(!Object.keys(map).length)return;list=list.map(a=>map[a.modelId]?{...a,modelId:map[a.modelId]}:a);persist();if(map[draftModel.id])draftModel={...draftModel,id:map[draftModel.id]};try{window.ams?.workspaceSync?.(list)}catch{}}catch(e){console.warn('Không gộp được model trùng',e)}})()}
async function refreshModels(){await dedupeModelsOnce();let choice= draftModel.id;try{modelChoices=await listModels()}catch{modelChoices=[]}if(choice!==draftModel.id)return;let models=[{id:DEFAULT_MODEL,name:'Xbot · mặc định'},...modelChoices];if(!models.some(m=>m.id===choice))models.push({...draftModel,name:draftModel.name+' (thiếu file)'});$('libModel').replaceChildren(...models.map(m=>new Option(m.name,m.id)));$('libModel').value=choice;$('libColor').disabled=assetType==='character'&&choice!==DEFAULT_MODEL;$('libColor').title=choice===DEFAULT_MODEL?'Màu Xbot':'GLB nhập ngoài giữ nguyên material và texture';syncRigEditBtn();}
$('libModel').onchange=()=>safe(()=>{if(rigEdit)endRigEdit();let id=$('libModel').value;draftModel={id,name:id===DEFAULT_MODEL?'Xbot':modelChoices.find(m=>m.id===id)?.name||draftModel.name};$('libColor').disabled=id!==DEFAULT_MODEL;$('libColor').title=id===DEFAULT_MODEL?'Màu Xbot':'GLB nhập ngoài giữ nguyên material và texture';syncRigEditBtn();return previewBody(true).then(()=>autoKeep('Đã đổi model'))});
$('libImportModel').onclick=()=>$('libModelFile').click();$('libModelFile').onchange=()=>safe(async()=>{let f=$('libModelFile').files[0];$('libModelFile').value='';if(!f)return;let id=active;$('libImportModel').disabled=true;$('libStatus').textContent='Đang đọc model và kiểm tra xương…';try{let m=await importModel(f);if(m.reused)$('libStatus').textContent='File này đã có trong kho · dùng lại bản cũ';if(mode!=='character'||assetType!=='character'||active!==id)return;draftModel={id:m.id,name:m.name};await refreshModels();await previewBody(true);if(m.autoRig&&!m.reused){setBones(true);$('libStatus').textContent=`Đã tự gắn ${m.autoRig.bones} xương Mixamo cho ${m.autoRig.vertices.toLocaleString('vi')} đỉnh`+(m.autoRig.armAngle?` · tay chéo ${m.autoRig.armAngle}° (A-pose)`:' · T-pose')}$('libImportModel').disabled=false;await autoKeep($('libStatus').textContent);if(m.autoRig)setBones(true)}finally{$('libImportModel').disabled=false}});
// Bounded values get a slider plus a number box for exact input (RC20.3).
// The number box keeps its id, so all existing reads and writes still go through it.
const sliders=[];let liveFrame=0;
function livePreview(){if(liveFrame)return;liveFrame=requestAnimationFrame(()=>{liveFrame=0;safe(previewBody)})}
function syncSliders(){for(const [r,n] of sliders)r.value=n.value}
function withSlider(num,{min,max,step},label){let r=document.createElement('input'),row=document.createElement('div');r.type='range';r.min=min;r.max=max;r.step=step;r.className='fsl';r.setAttribute('aria-label',label);row.className='sliderRow';num.replaceWith(row);row.append(r,num);r.value=num.value;sliders.push([r,num]);r.oninput=()=>{num.value=r.value;livePreview()};r.onchange=()=>{num.value=r.value;safe(previewBody)};num.addEventListener('input',()=>{r.value=num.value});num.addEventListener('change',()=>{r.value=num.value})}
for(let [k,label] of Object.entries(BODY_FIELDS)){let l=document.createElement('label'),i=document.createElement('input');l.className='field';l.textContent=label+' (%)';i.id='body_'+k;i.type='number';i.min=50;i.max=150;i.step=1;i.value=100;l.append(i);$('bodyFields').append(l);i.onchange=()=>safe(previewBody);withSlider(i,{min:50,max:150,step:1},label)}
withSlider($('libScale'),{min:.25,max:3,step:.01},'Scale tổng thể');
$('bodyReset').onclick=()=>safe(()=>{for(let k of Object.keys(BODY_FIELDS))$('body_'+k).value=100;syncSliders();previewBody()});$('libScale').addEventListener('change',()=>safe(previewBody));$('libScale').addEventListener('input',()=>{let v=Number($('libScale').value);if(v>=.05&&v<=20)safe(previewBody)});$('libColor').addEventListener('input',()=>livePreview());$('libColor').addEventListener('change',()=>safe(previewBody));
function safe(fn){const error=e=>{$('libStatus').textContent=$('rc8Status').textContent=e.message;let st=$('status');if(st)st.textContent='⚠ '+e.message};try{let p=fn();if(p?.then)p.catch(error)}catch(e){error(e)}}
$('libSave').onclick=()=>safe(save);$('libNew').onclick=()=>safe(()=>afterKeep(()=>{if(assetType!=='character'){newAsset();return}let a=template({name:'Nhân vật '+(list.length+1)},crypto.randomUUID());list.push(a);persist();switchAsset('character');return choose(a.libraryId)}));// RC20.3 + RC21: IK test pose in Character Studio (wrists/ankles + elbows/knees/head/chest).
let ikOn=false,poseRot=idleStandRot(),ikDrag=null,ikGroup=null;
const IK_LIMBS={L_wrist:['L_shoulder','L_elbow',[0,0,-1],-1],R_wrist:['R_shoulder','R_elbow',[0,0,-1],-1],L_ankle:['L_hip','L_knee',[0,0,1],1],R_ankle:['R_hip','R_knee',[0,0,1],1]};
const IK_POLES={L_elbow:['L_shoulder','L_wrist',-1],R_elbow:['R_shoulder','R_wrist',-1],L_knee:['L_hip','L_ankle',1],R_knee:['R_hip','R_ankle',1]};
const IK_AIM={head:['neck','head'],chest:['spine','chest']};
const IK_DOTS={L_wrist:[.04,0xffa63d],R_wrist:[.04,0xffa63d],L_ankle:[.044,0xffa63d],R_ankle:[.044,0xffa63d],L_elbow:[.028,0x6fd3ff],R_elbow:[.028,0x6fd3ff],L_knee:[.03,0x6fd3ff],R_knee:[.03,0x6fd3ff],head:[.044,0x6fd3ff],chest:[.036,0x6fd3ff]};
const poseLocal=spec=>({pos:[0,0,0],yaw:0,rot:poseRot,bodyScale:spec.bodyScale||1,bodyProportions:spec.bodyProportions});
function ikMarks(){if(ikGroup||!world)return ikGroup;ikGroup=new T.Group();let geo=new T.SphereGeometry(1,16,12),ring=new T.MeshBasicMaterial({color:0x0b1118,transparent:true,opacity:.8,depthTest:false,depthWrite:false});for(const [n,[,color]] of Object.entries(IK_DOTS)){let mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.92,depthTest:false,depthWrite:false});let m=new T.Mesh(geo,mat);m.name=n;m.userData.baseColor=color;m.renderOrder=999;m.add(Object.assign(new T.Mesh(geo,ring),{renderOrder:998}));m.children[0].scale.setScalar(1.4);ikGroup.add(m)}world.add(ikGroup);return ikGroup}
function poseIK(){let g=ikMarks();if(!preview){if(g)g.visible=false;return}let w=fk(poseLocal(preview.spec));if(Object.keys(poseRot).length){applyPose(preview.rig,w,n=>poseRot[n]||null);preview.rig.wrap.updateMatrixWorld(true)}if(g){g.visible=ikOn&&assetType==='character';let s=preview.spec.bodyScale||1;for(const m of g.children){let [r,c]=IK_DOTS[m.name],activeDot=ikDrag?.joint===m.name;m.position.fromArray(w.pos[m.name]);m.scale.setScalar(r*s*(activeDot?1.35:1));m.material.color.setHex(activeDot?0xffffff:c)}}}
function setIK(on){ikOn=on;$('libIK').setAttribute('aria-pressed',String(on));$('libIK').lastChild.textContent=on?' IK đang bật · bấm để tắt':' IK thử dáng';if(on){initPreview();ikMarks()}poseIK();render();$('libStatus').textContent=on?'IK thử dáng: kéo chấm cam (cổ tay/chân) hoặc chấm xanh (khuỷu/gối/đầu/ngực) · chuột phải xoay · lăn zoom · không ghi key':'Model 3D · '+(preview?modelName(preview.spec):'')}
$('libIK').onclick=()=>setIK(!ikOn);
// Hiện khung xương (nhân vật + phụ kiện gắn xương + đồ vật 3D có xương).
let boneHelper=null,bonesOn=false;
function dropBones(){if(boneHelper){boneHelper.removeFromParent();boneHelper.dispose();boneHelper=null}}
function syncBones(){dropBones();if(!bonesOn||!world)return;let root=assetType==='character'?preview?.rig?.model:assetMesh;if(!root)return;let hasB=false;root.traverse(o=>{if(o.isBone)hasB=true});if(!hasB)return;boneHelper=assetType==='character'?new T.SkeletonHelper(preview.rig.model):new T.SkeletonHelper(assetMesh);boneHelper.material.depthTest=false;boneHelper.material.transparent=true;boneHelper.material.opacity=.95;boneHelper.renderOrder=997;world.add(boneHelper)}
function setBones(on){bonesOn=on;$('libBones')?.setAttribute('aria-pressed',String(on));syncBones();render()}
$('libBones')&&($('libBones').onclick=()=>setBones(!bonesOn));
$('libRest').onclick=()=>{poseRot=idleStandRot();if(!preview)return;applyPose(preview.rig,fk(poseLocal(preview.spec)),()=>null);preview.rig.wrap.updateMatrixWorld(true);poseIK();render();$('libStatus').textContent=ikOn?'Đã về dáng nghỉ · kéo chấm màu để thử tư thế':'Model 3D · '+modelName(preview.spec)};
function ikPick(e){if(!ikOn||!preview||!ikGroup||assetType!=='character')return null;let r=renderer.domElement.getBoundingClientRect(),best=null;for(const m of ikGroup.children){let p=m.position.clone().project(cam),x=(p.x+1)/2*r.width+r.left,y=(1-p.y)/2*r.height+r.top,d=Math.hypot(x-e.clientX,y-e.clientY);if(p.z<1&&d<26&&(!best||d<best.d))best={d,m}}return best?.m||null}
function ikTarget(e){let r=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),cam);return ray.ray.intersectPlane(ikDrag.plane,new T.Vector3())}
// RC21.73 · IK thử dáng: trái chỉ kéo chấm, phải xoay, giữa dịch, lăn zoom; tắt IK thì về như cũ
$('libView').addEventListener('pointerdown',e=>{if(controls)controls.mouseButtons=ikOn&&preview&&assetType==='character'?{LEFT:null,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}:{LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};let m=e.button===0&&ikPick(e);if(!m)return;e.stopPropagation();e.preventDefault();let w0=fk(poseLocal(preview.spec)),poleDef=IK_POLES[m.name];ikDrag={joint:m.name,endPos:poleDef?w0.pos[poleDef[1]].slice():null,plane:new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),m.position.clone())};controls.enabled=false;$('libView').setPointerCapture?.(e.pointerId);poseIK();render()},true);
$('libView').addEventListener('pointermove',e=>{if(!ikDrag||!preview)return;let t=ikTarget(e);if(!t)return;let l=poseLocal(preview.spec);if(IK_LIMBS[ikDrag.joint]){let [up,mid,pole,sign]=IK_LIMBS[ikDrag.joint],sol=solveHinge(fk(l),l,up,mid,ikDrag.joint,t.toArray(),null,pole,sign);if(sol)Object.assign(poseRot,sol)}else if(IK_POLES[ikDrag.joint]){let [up,end,sign]=IK_POLES[ikDrag.joint],w0=fk(l),pole=V.sub(t.toArray(),w0.pos[up]),sol=solveHinge(w0,l,up,ikDrag.joint,end,ikDrag.endPos||w0.pos[end],null,pole,sign);if(sol)Object.assign(poseRot,sol)}else if(IK_AIM[ikDrag.joint]){for(const j of IK_AIM[ikDrag.joint]){let w0=fk(poseLocal(preview.spec)),cur=V.sub(w0.pos[ikDrag.joint],w0.pos[j]),goal=V.sub(t.toArray(),w0.pos[j]);if(V.len(cur)>1e-4&&V.len(goal)>1e-4){let turn=Q.slerp([0,0,0,1],Q.fromUnit(V.norm(cur),V.norm(goal)),.55),par=PARENT_OF[j],euler=Q.toEuler(Q.mul(Q.inv(w0.q[par]),Q.mul(turn,w0.q[j]))).map((v,i)=>{v/=DEG;let lim=jointLimit(j,'xyz'[i]);return lim?Math.max(lim[0],Math.min(lim[1],v)):v});if(euler.every(Number.isFinite))poseRot[j]=euler}}}poseIK();render();let err=new T.Vector3().fromArray(fk(poseLocal(preview.spec)).pos[ikDrag.joint]).distanceTo(t),label=ikDrag.joint.replace('L_','trái ').replace('R_','phải ').replace('wrist','cổ tay').replace('ankle','cổ chân').replace('elbow','khuỷu').replace('knee','gối').replace('head','đầu').replace('chest','ngực');$('libStatus').textContent=`IK thử dáng · ${label} · ${IK_LIMBS[ikDrag.joint]?(err<.005?'tới đích':'ngoài tầm với '+Math.round(err*100)+' cm'):'đang uốn thử tư thế'}`},true);
const ikEnd=()=>{if(!ikDrag)return;ikDrag=null;controls.enabled=true;poseIK();render()};$('libView').addEventListener('pointerup',ikEnd,true);$('libView').addEventListener('pointercancel',ikEnd,true);
for(const [id,part,back] of [['libFront','full',false],['libBack','full',true],['libHand','hand',false],['libFoot','foot',false],['libFit','full',false]])$(id).onclick=()=>focus(part,back);
const filmIds=['camRigCard','camCard','segCard','ease','v1CameraMode','prodCamName','prodFrames','rc12FollowCard','rc12RangeCard','bdCard'];
const animExclude=['charCard','camRigCard','camCard','v1CameraMode','prodCamName','prodFrames','v1CharName','v1Series','rc12FollowCard','edSpeed','v1Panel'];
function splitCard(id,title,items){const old=$(id).closest('.card'),card=document.createElement('div'),h=document.createElement('h4'),stack=document.createElement('div'),d=document.createElement('details'),sum=document.createElement('summary');card.className='card';card.id=id==='targetCameraJoint'?'rc12FollowCard':'rc12RangeCard';h.textContent=sum.textContent=title;stack.className='stack';d.className='rc2Group';d.open=true;card.append(h,stack);d.append(sum,card);old.closest('.rc2Group').after(d);for(let el of items)if(el)stack.append(el);}
// Keep shared time-range and actor selector as read-only inputs for camera targeting, separate from pose tools.
{let look=$('v1Look'),lookInput=$('v1LookXYZ').closest('label');$('v1MatchGroup').closest('.card').querySelector('.stack').append(lookInput,look);let f=$('targetCameraJoint').closest('label'),b=$('targetFollow'),hint=b.nextElementSibling;splitCard('targetCameraJoint','Camera bám nhân vật',[f,b,hint]);let start=$('prodStart'),end=$('prodEnd'),a=start.closest('label'),z=end.closest('label');let items=[start.closest('.row'),$('prodStartHere').closest('.row')];splitCard('prodStart','Phạm vi thời gian dùng chung',[...new Set(items)]);let follow=$('rc12FollowCard').querySelector('.stack'),label=document.createElement('label'),sel=document.createElement('select');label.className='field';label.textContent='Nhân vật để camera bám';label.append(sel);follow.prepend(label);sel.onchange=()=>{$('prodActor').value=sel.value};let sync=()=>{let old=sel.value;sel.replaceChildren(...[...$('prodActor').options].map(o=>new Option(o.text,o.value)));sel.value=old||$('prodActor').value; if(sel.value)$('prodActor').value=sel.value};new MutationObserver(sync).observe($('prodActor'),{childList:true});sync();}
// RC21.1: an unsaved edit used to block the Studio tabs with a message hidden in the other Studio, so the tab looked dead.
// Now ask: save the key, discard the edit, or stay.
let draftAsk=null;
function askDraft(next){if(!draftAsk){draftAsk=document.createElement('dialog');draftAsk.id='draftAsk';draftAsk.innerHTML='<p id="draftAskMsg"></p><div class="row"><button id="draftSave" class="primary">Lưu key rồi chuyển</button><button id="draftDrop">Bỏ chỉnh sửa rồi chuyển</button><button id="draftStay">Ở lại</button></div>';document.body.append(draftAsk);
  $('draftStay').onclick=()=>draftAsk.close();}
 const film=mode==='film';$('draftAskMsg').textContent=(film?'Góc máy camera vừa chỉnh chưa được lưu thành keyframe.':'Tư thế vừa chỉnh chưa được lưu thành keyframe.')+' Chuyển sang '+({character:'Character Studio',animation:'Animation Studio',film:'Camera Studio'}[next]||next)+'?';
 $('draftSave').onclick=()=>{draftAsk.close();safe(()=>{window.ams.workspaceSaveDraft();apply(next)})};
 $('draftDrop').onclick=()=>{draftAsk.close();safe(()=>{window.ams.workspaceDiscardDraft();apply(next)})};
 draftAsk.showModal()}
function apply(next){if(ready&&next!==mode){if(window.ams.workspaceHasDraft?.()){askDraft(next);return}if(propBoneEdit)applyPropBoneEdit(true);if(rigEdit){if(rigEdit.dirty)return applyRigEdit(false,true).then(()=>save()).then(()=>apply(next));endRigEdit()}if(accSaveTimer&&mode==='character'&&assetType==='character'||formDirty())return keepThen(()=>apply(next));window.ams.workspaceCanSwitch()}if(ready&&next==='character'){list=window.ams.workspaceLinkExisting(list);persist()}mode=next;document.body.dataset.workspace=mode;window.ams?.workspacePause?.();$('characterStudio').hidden=mode!=='character';document.querySelector('main.layout').classList.toggle('rc8Off',mode==='character');for(const b of document.querySelectorAll('#rc8Nav button'))b.setAttribute('aria-pressed',String(b.dataset.workspace===mode));$('rc8ModeHint').textContent={character:'Chỉ chỉnh tài nguyên gốc · tự đồng bộ',animation:'Key nhân vật · góc nhìn tự do, không ghi key',film:'Key camera riêng · cùng thời lượng Animation'}[mode];$('rc8Library').hidden=mode!=='animation';refreshPickers();$('rc8CharacterActions').hidden=true;$('rc8ImportActions').hidden=false;if(ready)window.ams.workspaceEnter(mode);if(mode==='character'){if(ready){globalThis.__amsP3D?.retryModels?.();switchAsset(assetType)}return}if(world)clearPreview();globalThis.__amsP3D?.retryModels?.();let first=null;for(const tab of document.querySelectorAll('.tabbody > .tab')){let any=false;for(const d of tab.querySelectorAll(':scope > .rc2Group')){let card=d.querySelector('.card');if(!card)continue;let has=id=>card.id===id||!!card.querySelector('#'+id);let visible=mode==='film'?(filmIds.some(has)||tab.dataset.tab==='export'&&!['bakeBtn','restoreBackup','optimizeBtn'].some(has)) : !animExclude.some(has)&&tab.dataset.tab!=='export';d.classList.toggle('rc8Off',!visible);any||=visible}let button=document.querySelector(`.tabs button[data-tab="${tab.dataset.tab}"]`);button.classList.toggle('rc8Off',!any);if(any&&!first)first=button}first?.click();$('rc2Search').value='';$('rc2Results').hidden=true;window.dispatchEvent(new Event('resize'))}
for(const b of document.querySelectorAll('#rc8Nav button'))b.onclick=()=>safe(()=>apply(b.dataset.workspace));$('rc8Add').textContent='＋ Thêm nhân vật từ kho';$('rc8Add').onclick=()=>safe(()=>{let a=list.find(x=>x.libraryId===$('rc8Template').value);if(!a)throw Error('Chọn nhân vật trong kho');window.ams.workspaceAdd(a);$('rc8Status').textContent='Đã thêm '+a.name});$('rc8Actor').closest('label').hidden=true;
let assetType='character',assets=readAssets(),assetActive='',assetMesh=null;
const envShapes={box:'Khối hộp',floor:'Sàn',rock:'Đá',tree:'Cây',wall:'Tường',house:'Nhà'};
function clearPreview(){previewEpoch++;previewKey='';if(propBoneEdit)endPropBoneEdit();dropBones();ikDrag=null;if(controls)controls.enabled=true;if(ikGroup)ikGroup.visible=false;if(preview){disposeRig(preview.rig);preview=null}if(assetMesh){world.remove(assetMesh);assetMesh.traverse?.(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose?.();if(o.isMesh){if(assetMesh.userData.visualProp||o.isSkinnedMesh)o.geometry?.dispose?.();[].concat(o.material).forEach(m=>m?.dispose?.())}});assetMesh=null}}
function refreshPickers(){let p=$('assetPicker'),old=p.value;p.replaceChildren(new Option('Chọn tài nguyên',''),...assets.map(a=>new Option(a.name+(a.bones?.length?` (${a.bones.length} xương)`:''),a.assetId)));p.value=old;let c=$('rc8Template'),v=c.value;c.replaceChildren(new Option('Chọn nhân vật trong kho',''),...list.map(a=>new Option(a.name,a.libraryId)));c.value=v}
function fillAssets(){refreshPickers();$('libList').replaceChildren(...assets.filter(a=>a.type===assetType).map(a=>{let b=document.createElement('button');b.textContent=a.type==='character'?a.name:`${a.name} · ${formatDimensions(a.size,objectUnit(a))}`+(a.bones?.length?` · 🦴${a.bones.length}`:'');b.className=a.assetId===assetActive?'primary':'';b.onclick=()=>{if(a.assetId===assetActive&&formDirty()){$('libStatus').textContent='Đang có thay đổi chưa lưu của '+a.name+' · giữ nguyên, không nạp lại';return}safe(()=>chooseAsset(a.assetId))};return b}))}
function chooseAsset(id){if(assetActive&&assetActive!==id&&formDirty())return keepThen(()=>chooseAsset(id));let a=assets.find(x=>x.assetId===id);if(!a)return;if(propBoneEdit)endPropBoneEdit();assetActive=id;draftAssetBones=normBones(a.bones||[]);initPreview();clearPreview();let u=objectUnit(a),inU=metersToUnit(a.size,u).map(v=>+v.toFixed(UNIT_META[u].decimals+1));setAssetUnit(u);for(let [k,v] of Object.entries({libName:a.name,libColor:a.color,libDesc:a.desc,assetShape:a.shape,assetX:inU[0],assetY:inU[1],assetZ:inU[2]}))$(k).value=v;$('libTitle').textContent=a.name;syncModelOption(a);$('assetShape').value=a.shape;assetMesh=window.ams.workspacePropPreview(world,{...a,bones:draftAssetBones});syncBones();renderAssetBonePanel?.();syncSceneQuickBtn?.();let m=Math.max(...a.size);controls.target.set(0,a.size[1]/2,0);cam.position.copy(controls.target).add(new T.Vector3(m*1.6,m,m*2));controls.update();render();fillAssets();formBase=formSnap()}
function switchAsset(type){if(rigEdit)endRigEdit();if(propBoneEdit)endPropBoneEdit();if(accSaveTimer&&mode==='character'&&assetType==='character'||formDirty())return keepThen(()=>switchAsset(type));assetType=type;for(let b of document.querySelectorAll('[data-asset]'))b.setAttribute('aria-pressed',String(b.dataset.asset===type));$('libScale').closest('label').hidden=type!=='character';$('bodyPanel').hidden=type!=='character';modelPanel.hidden=type!=='character';if($('accPanel'))$('accPanel').hidden=type!=='character';if($('propBonePanel'))$('propBonePanel').hidden=type==='character';if($('libRigEdit'))$('libRigEdit').hidden=type!=='character';$('libColor').disabled=type==='character'&&draftModel.id!==DEFAULT_MODEL;$('assetDimensions').hidden=type==='character';for(let id of ['libHand','libFoot','libFront','libBack','libFit','libIK','libRest'])$(id).hidden=type!=='character';$('libIKBar').hidden=false;if($('assetImport3D'))$('assetImport3D').hidden=type==='character';$('libNew').textContent='＋ Tạo '+({character:'nhân vật',environment:'bối cảnh',prop:'phụ kiện'}[type]);$('assetInfo').textContent='Thông tin '+({character:'nhân vật',environment:'bối cảnh',prop:'phụ kiện'}[type]);$('assetShape').replaceChildren(...Object.entries(type==='environment'?envShapes:Object.fromEntries(Object.entries(PROP_SHAPES).filter(([k])=>!Object.hasOwn(envShapes,k)).map(([k,v])=>[k,v.label]))).map(([k,v])=>new Option(v,k)));if(world)clearPreview();let a=type==='character'?list.find(x=>x.libraryId===active)||list.find(x=>window.ams?.workspaceActors?.().some(c=>c.libraryId===x.libraryId))||list[0]:assets.find(x=>x.assetId===assetActive&&x.type===type)||assets.find(x=>x.type===type);$('libSave').disabled=$('assetDuplicate').disabled=$('assetDelete').disabled=!a;if($('libAddScene'))$('libAddScene').disabled=!a;if(a)safe(()=>choose(a.libraryId||a.assetId));else{$('libTitle').textContent='Chưa có tài nguyên';syncSceneQuickBtn?.();fill();render()}}
function storeAssets(next){let old=assets;localStorage.setItem(ASSET_KEY,JSON.stringify(next));try{window.ams.workspaceSyncAssets();assets=next}catch(e){localStorage.setItem(ASSET_KEY,JSON.stringify(old));throw e}}
// RC21.6: asset sizes are typed in the asset's unit (mm / cm / m); switching the unit converts the numbers, the real size stays.
function setAssetUnit(u){const m=UNIT_META[u]||UNIT_META.cm;$('assetUnit').value=u;$('assetUnit').dataset.prev=u;for(const [id,l] of [['assetX','Rộng X'],['assetY','Cao Y'],['assetZ','Sâu Z']]){const i=$(id),lab=i.closest('label');lab.firstChild.textContent=`${l} (${u})`;i.step=m.step;i.min=m.fine}}
$('assetUnit').addEventListener('change',()=>{const from=$('assetUnit').dataset.prev||'cm',to=$('assetUnit').value;for(const id of ['assetX','assetY','assetZ']){const v=Number($(id).value);if(Number.isFinite(v)&&v>0)$(id).value=+metersToUnit(unitToMeters(v,from),to).toFixed(UNIT_META[to].decimals+1)}setAssetUnit(to);$('libStatus').textContent='Đã đổi đơn vị hiển thị · bấm Lưu thay đổi để ghi vào kho'});
function newAsset(){let shape=assetType==='environment'?'rock':'sword',d=PROP_SHAPES[shape];let a={assetId:crypto.randomUUID(),type:assetType,name:d?.label||'Đá',shape,unit:d?.unit||'cm',size:d?.size||[1,.6,1],color:d?.color||'#788577',desc:''};storeAssets([...assets,a]);switchAsset(assetType);chooseAsset(a.assetId)}
function saveAsset(){if(propBoneEdit)applyPropBoneEdit(true);let a=assets.find(x=>x.assetId===assetActive);if(!a)return;let unit=$('assetUnit').value,size=['assetX','assetY','assetZ'].map(k=>unitToMeters(Number($(k).value),unit));if(size.some(v=>!Number.isFinite(v)||v<=0))throw Error('Kích thước phải dương');let bones=normBones(draftAssetBones);let n={...a,name:$('libName').value.trim()||a.name,desc:$('libDesc').value,color:$('libColor').value,shape:$('assetShape').value,unit,size};if(bones.length)n.bones=bones;else delete n.bones;storeAssets(assets.map(x=>x===a?n:x));chooseAsset(n.assetId);$('libStatus').textContent='Đã lưu và đồng bộ'+(bones.length?` · ${bones.length} đốt xương`:'')}
for(let b of document.querySelectorAll('[data-asset]'))b.onclick=()=>safe(()=>switchAsset(b.dataset.asset));$('assetAdd').onclick=()=>safe(()=>{let a=assets.find(x=>x.assetId===$('assetPicker').value);if(!a)throw Error('Chọn tài nguyên');window.ams.workspaceAddAsset(a)});$('assetDuplicate').onclick=()=>safe(()=>afterKeep(()=>{if(assetType==='character'){let a=list.find(x=>x.libraryId===active);if(!a)return;let n=template({...a,name:a.name+' bản sao'},crypto.randomUUID());list.push(n);persist();return choose(n.libraryId)}else{let a=assets.find(x=>x.assetId===assetActive);if(!a)return;let n={...a,assetId:crypto.randomUUID(),name:a.name+' bản sao'};storeAssets([...assets,n]);chooseAsset(n.assetId)}}));$('assetDelete').onclick=()=>safe(()=>{if(!confirm('Xoá khỏi kho? Các bản đã đặt trong cảnh vẫn giữ dữ liệu cuối.'))return;if(assetType==='character'){list=list.filter(x=>x.libraryId!==active);active='';persist()}else{storeAssets(assets.filter(x=>x.assetId!==assetActive));assetActive=''}switchAsset(assetType)});
// Asset workspace has its own input boundary; scene shortcuts never run here.
window.addEventListener('keydown',e=>{if(e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return;if(mode==='film'&&document.body.classList.contains('tmCut')&&/^(Digit|Numpad)[1-9]$/.test(e.code))return;/* RC21.147 · mục Chuyển cam: phím số chọn cam */const block=mode==='character'||(mode==='film'&&['Digit0','Numpad0','Digit2','Digit3','Digit4','Digit8','KeyO','KeyR','KeyP','KeyM','KeyN','KeyB','KeyG','KeyT','KeyX','KeyY','KeyZ','Tab','BracketLeft','BracketRight'].includes(e.code)&&!(e.ctrlKey||e.metaKey)&&e.code!=='Tab')||(mode==='animation'&&['Digit0','Numpad0'].includes(e.code));if(block){e.stopImmediatePropagation();if(mode!=='character')e.preventDefault()}},true);
let timer=setInterval(()=>{if(!window.ams?.workspaceReady?.())return;clearInterval(timer);ready=true;if(!list.length){let old=[];try{old=JSON.parse(localStorage.getItem('ams-rc8-characters')||'[]')}catch{}list=old.map(a=>template(a,crypto.randomUUID()))}list=window.ams.workspaceLinkExisting(list);persist();fill();apply(mode)},200);apply(mode);

// ---------------------------------------------------------------------------------------------
// RC21.11 · Chỉnh xương cho model nhập vào. Hiện model ở dáng bind (mờ) cùng các khớp chính;
// kéo khớp vào đúng chỗ trên lưới, bật đối xứng để sửa một bên là đủ. Áp dụng → gắn lại skin theo khớp mới
// và lưu khớp cùng file model (Animation / Camera Studio dựng lại rig ngay).
const editBtn=document.createElement('button');editBtn.id='libRigEdit';editBtn.type='button';editBtn.title='Kéo khớp xương cho khớp với model đã nhập';editBtn.textContent='✋ Chỉnh xương';
$('libIKBar').append(editBtn);
const editBar=document.createElement('div');editBar.id='rigEditBar';editBar.hidden=true;
editBar.innerHTML='<b>Chỉnh xương</b><label class="toggle"><input type="checkbox" id="rigMirror" checked> Đối xứng trái/phải</label><button id="rigApply" class="primary" type="button">Áp dụng</button><button id="rigAuto" type="button" title="Bỏ mọi chỉnh tay, dùng khớp tự động">Về tự động</button><button id="rigCancel" type="button">Huỷ</button><span id="rigHint" title="Xoay camera để kéo theo chiều sâu. Bấm Lưu thay đổi hoặc đổi studio cũng tự áp dụng.">Kéo chấm để dời khớp</span>';
$('libStage').append(editBar);
function syncRigEditBtn(){editBtn.hidden=assetType!=='character';editBtn.disabled=draftModel.id===DEFAULT_MODEL||!!rigEdit;editBtn.title=draftModel.id===DEFAULT_MODEL?'Xbot mặc định không chỉnh xương · nhập model của anh trước':'Kéo khớp xương cho khớp với model đã nhập'}
const EDIT_SET=new Set(EDIT_JOINTS),boneKeyOf=n=>n.replace(/^.*?mixamorig\d*[:_]?/i,'').replace(/[^A-Za-z0-9]/g,'');
const mirrorKey=k=>k.startsWith('Left')?'Right'+k.slice(4):k.startsWith('Right')?'Left'+k.slice(5):null;
function editParents(root){let par={};root.traverse(o=>{if(!o.isBone)return;let k=boneKeyOf(o.name);if(!EDIT_SET.has(k))return;for(let p=o.parent;p;p=p.parent)if(p.isBone&&EDIT_SET.has(boneKeyOf(p.name))){par[k]=boneKeyOf(p.name);break}});return par}
function drawRigEdit(){if(!rigEdit)return;let {joints,dots,lines,par}=rigEdit,pos=[];for(const m of dots.children)m.position.copy(joints[m.name]);for(const [k,p] of Object.entries(par))if(joints[k]&&joints[p])pos.push(...joints[p].toArray(),...joints[k].toArray());lines.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));lines.geometry.computeBoundingSphere();render()}
async function startRigEdit(){let id=draftModel.id;if(id===DEFAULT_MODEL)throw Error('Xbot mặc định không chỉnh xương được. Nhập model của anh trước.');initPreview();if(ikOn)setIK(false);
 $('libStatus').textContent='Đang mở khung xương…';let src=await loadModel(id);
 if(!src.userData.autoRig){if(!confirm('Model này đã có sẵn xương Mixamo. Gắn lại xương tự động để chỉnh tay? (Có thể bấm "Về tự động" sau.)')){$('libStatus').textContent='Đã giữ xương gốc của model';return}await rerigModel(id);src=await loadModel(id)}
 let info=src.userData.autoRig,view=cloneRig(src);view.traverse(o=>{if(!o.isMesh)return;o.material=[].concat(o.material).map(m=>{m=m.clone();m.transparent=true;m.opacity=.38;m.depthWrite=false;return m});if(o.material.length===1)o.material=o.material[0]});
 let joints=Object.fromEntries(Object.entries(info.joints).map(([k,v])=>[k,new T.Vector3(...v)])),r=info.height*.014,geo=new T.SphereGeometry(1,14,10),dots=new T.Group(),lines=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x9fd8ff,depthTest:false,transparent:true}));
 lines.renderOrder=998;for(const k of Object.keys(joints)){let c=k.startsWith('Left')?0x4cb3ff:k.startsWith('Right')?0xffa63d:0xffffff,m=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true}));m.name=k;m.scale.setScalar(r);m.renderOrder=999;m.userData.base=c;dots.add(m)}
 if(preview)preview.rig.wrap.visible=false;dropBones();world.add(view,lines,dots);
 rigEdit={id,view,joints,dots,lines,par:editParents(src),info,drag:null,dirty:false};drawRigEdit();
 // khung hình theo model (có thể tính bằng cm)
 let box=new T.Box3().setFromObject(view,true),c=box.getCenter(new T.Vector3()),h=Math.max(1e-6,box.max.y-box.min.y),d=h*.5/Math.tan(cam.fov*Math.PI/360)*1.25*Math.max(1,1/(cam.aspect||1));cam.near=h/500;cam.far=h*200;cam.updateProjectionMatrix();controls.target.copy(c);controls.target.y+=h*.1;cam.position.copy(controls.target).add(new T.Vector3(0,h*.03,d*1.12));controls.update();
 editBar.hidden=false;syncRigEditBtn();for(let b of ['libIK','libRest','libBones'])$(b).disabled=true;$('libStatus').textContent=`Chỉnh xương · ${Object.keys(joints).length} khớp · xanh = trái, cam = phải`+(info.edited?' · đã có chỉnh tay trước đó':'');render()}
function endRigEdit(){if(!rigEdit)return;let {view,dots,lines}=rigEdit;world.remove(view,dots,lines);view.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>m.dispose())});lines.geometry.dispose();rigEdit=null;controls.enabled=true;cam.near=.005;cam.far=200;cam.updateProjectionMatrix();if(preview)preview.rig.wrap.visible=true;syncBones();editBar.hidden=true;for(let b of ['libIK','libRest','libBones'])$(b).disabled=false;syncRigEditBtn();focus();render()}
async function applyRigEdit(auto,fromSave=false){if(!rigEdit)return;let {id,joints}=rigEdit,r5=x=>Math.round(x*1e5)/1e5;$('rigApply').disabled=$('rigAuto').disabled=true;$('libStatus').textContent='Đang gắn lại skin theo khớp mới…';
 try{let info=await saveModelJoints(id,auto?null:Object.fromEntries(Object.entries(joints).map(([k,v])=>[k,v.toArray().map(r5)])));endRigEdit();previewKey='';await previewBody(true);setBones(true);if(!fromSave)await autoKeep(null);$('libStatus').textContent=auto?'Đã về khớp tự động · gắn lại skin xong':`Đã lưu ${Object.keys(joints).length} khớp · gắn lại skin cho ${info?.vertices?.toLocaleString('vi')||'?'} đỉnh · cảnh dùng xương mới ngay`}
 finally{$('rigApply').disabled=$('rigAuto').disabled=false}}
editBtn.onclick=()=>safe(startRigEdit);$('rigCancel').onclick=()=>{endRigEdit();$('libStatus').textContent='Đã huỷ chỉnh xương'};$('rigApply').onclick=()=>safe(()=>applyRigEdit(false));$('rigAuto').onclick=()=>safe(()=>applyRigEdit(true));
function rigPick(e){if(!rigEdit)return null;let rc=renderer.domElement.getBoundingClientRect(),best=null;for(const m of rigEdit.dots.children){let p=m.position.clone().project(cam),x=(p.x+1)/2*rc.width+rc.left,y=(1-p.y)/2*rc.height+rc.top,d=Math.hypot(x-e.clientX,y-e.clientY);if(p.z<1&&d<18&&(!best||d<best.d))best={d,m}}return best?.m||null}
$('libView').addEventListener('pointerdown',e=>{if(!rigEdit||e.button!==0)return;let m=rigPick(e);if(!m)return;e.stopPropagation();e.preventDefault();rigEdit.drag={key:m.name,plane:new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),m.position.clone())};m.material.color.setHex(0xffffff);m.scale.multiplyScalar(1.4);controls.enabled=false;$('libView').setPointerCapture?.(e.pointerId);render()},true);
$('libView').addEventListener('pointermove',e=>{let D=rigEdit?.drag;if(!D)return;let rc=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1),cam);let t=ray.ray.intersectPlane(D.plane,new T.Vector3());if(!t)return;
 let cx=rigEdit.info.centerX,mir=$('rigMirror').checked,k=D.key,mk=mirrorKey(k);if(mir&&!mk)t.x=cx;rigEdit.joints[k].copy(t);if(mir&&mk&&rigEdit.joints[mk])rigEdit.joints[mk].set(2*cx-t.x,t.y,t.z);rigEdit.dirty=true;drawRigEdit()},true);
const rigEnd=()=>{let D=rigEdit?.drag;if(!D)return;let m=rigEdit.dots.getObjectByName(D.key);m.material.color.setHex(m.userData.base);m.scale.setScalar(rigEdit.info.height*.014);rigEdit.drag=null;controls.enabled=true;render()};$('libView').addEventListener('pointerup',rigEnd,true);$('libView').addEventListener('pointercancel',rigEnd,true);

// ---------------------------------------------------------------------------------------------
// RC21.11 + RC22 · Trang phục, bông tai, mũ nón, trang sức & xương phụ kiện / đồ vật (keyframe được trong Animation Studio).
const accPanel=document.createElement('details');accPanel.id='accPanel';accPanel.open=true;
accPanel.innerHTML='<summary>Trang phục &amp; trang sức</summary><div id="accList"></div><div class="accAdd"><select id="accMode"><option value="bone">Trang sức / bông tai / mũ nón · gắn xương</option><option value="skin">Áo / quần · bám theo da</option></select><button id="accImport" type="button">＋ Nhập phụ kiện (GLB · FBX · OBJ)</button><input type="file" id="accFile" accept=".glb,.fbx,.obj" hidden><div class="row"><select id="accPick"></select><button id="accAdd" type="button">Thêm</button></div></div><p class="hint">Bông tai, mũ nón, dây chuyền… có thể gắn <b>chuỗi xương riêng</b> và bấm <b>✋ Chỉnh khớp</b> để qua Animation Studio xoay / kéo IK / set keyframe theo ý muốn.</p>';
modelPanel.after(accPanel);

// Thẻ gắn xương cho Đồ vật / Phụ kiện cảnh (tab Bối cảnh & Phụ kiện trong Character Studio).
const propBonePanel=document.createElement('details');propBonePanel.id='propBonePanel';propBonePanel.open=true;propBonePanel.hidden=true;
propBonePanel.innerHTML='<summary>🦴 Xương đồ vật · để keyframe chuyển động</summary><div class="stack"><p class="hint" id="propBoneInfo">Chưa gắn xương.</p><div class="row"><select id="propBoneCount" title="Số đốt xương"><option value="1">1 khớp xoay</option><option value="2">2 đốt</option><option value="3" selected>3 đốt</option><option value="4">4 đốt</option><option value="5">5 đốt</option><option value="6">6 đốt</option></select><select id="propBoneDir" title="Hướng chuỗi xương"></select></div><div class="row"><button id="propBoneMake" type="button" class="primary">🦴 Tạo xương</button><button id="propBoneEditBtn" type="button">✋ Chỉnh khớp</button><button id="propBoneClear" type="button" class="danger">Xoá xương</button></div><p class="hint">Tạo xương xong qua Animation Studio chọn từng đốt để xoay, kéo IK (phím 8) và set keyframe.</p></div>';
$('assetDimensions').after(propBonePanel);
for(const [v,l] of BONE_DIRECTIONS)$('propBoneDir').append(new Option(l,v));

// Thanh chỉnh khớp xương 3D dùng chung cho Phụ kiện nhân vật và Đồ vật.
const pbBar=document.createElement('div');pbBar.id='propBoneBar';pbBar.hidden=true;
pbBar.innerHTML='<b id="pbTitle">Chỉnh khớp phụ kiện</b><button id="pbAdd" type="button" title="Thêm 1 đốt xương nối tiếp">＋ Đốt</button><button id="pbDel" type="button" title="Bớt đốt xương đang chọn / cuối">－ Đốt</button><button id="pbApply" class="primary" type="button">Áp dụng</button><button id="pbCancel" type="button">Huỷ</button><span id="pbHint" class="hint">Kéo chấm vàng/xanh trên khung 3D để đặt khớp</span>';
$('libStage').append(pbBar);

// Nút nhanh đưa nhân vật / đồ vật từ Character Studio thẳng vào cảnh Animation Studio.
const sceneActionBox=document.createElement('div');sceneActionBox.id='libSceneActions';sceneActionBox.className='row';
sceneActionBox.innerHTML='<button id="libAddScene" type="button" class="primary">🎬 Đưa vào cảnh</button><button id="libJumpAnim" type="button" hidden>→ Chọn trong cảnh</button>';
$('libSave').before(sceneActionBox);

function syncSceneQuickBtn(){
  const addB=$('libAddScene'),jumpB=$('libJumpAnim');if(!addB||!jumpB)return;
  if(assetType==='character'){
    const a=list.find(x=>x.libraryId===active);addB.disabled=!a;
    const matched=(window.ams?.workspaceActors?.()||[]).filter(c=>a&&c.libraryId===a.libraryId);
    addB.textContent=!a?'🎬 Đưa vào cảnh':matched.length?`＋ Thêm diễn viên nữa (${matched.length} trong cảnh)`:'🎬 Đưa nhân vật vào cảnh';
    jumpB.hidden=!matched.length;
    if(matched.length)jumpB.onclick=()=>safe(async()=>{await save();apply('animation');window.ams?.workspaceSelect?.(matched[0].id)});
  }else{
    const a=assets.find(x=>x.assetId===assetActive);addB.disabled=!a;jumpB.hidden=true;
    addB.textContent='🎬 Đặt đồ vật vào cảnh';
  }
}
$('libAddScene').onclick=()=>safe(async()=>{
  if(assetType==='character'){
    await save();let a=list.find(x=>x.libraryId===active);if(!a)return;
    apply('animation');let id=window.ams.workspaceAdd(a);window.ams?.workspaceSelect?.(id);window.ams?.frameSelected?.();
    let st=$('status');if(st)st.textContent=`Đã đưa "${a.name}" (${id}) vào cảnh · chọn khớp / phụ kiện để set keyframe`;
  }else{
    saveAsset();let a=assets.find(x=>x.assetId===assetActive);if(!a)return;
    apply('animation');window.ams.workspaceAddAsset(a);window.ams?.frameSelected?.();
    let st=$('status');if(st)st.textContent=`Đã đặt "${a.name}" vào cảnh`+(a.bones?.length?` · có ${a.bones.length} đốt xương sẵn sàng keyframe`:'');
  }
});

let accChoices=[];
function slotMeta(slot){return ACCESSORY_SLOTS.find(s=>s[0]===slot)||null}
function guessAccPreset(name=''){
  const s=name.toLowerCase();
  if(/bông tai|bong tai|hoa tai|earring|khuyên tai/.test(s))return {slot:/phải|right|_r\b|-r\b/.test(s)?'ear_r':'ear_l',dir:'-y',count:3,scale:.35};
  if(/mũ|nón|hat|cap|helmet|crown|vương miện/.test(s))return {slot:'hat',dir:/tai|ear/.test(s)?'ears':'+y',count:2,scale:.85};
  if(/dây chuyền|vòng cổ|necklace|pendant|choker|ngọc bội/.test(s))return {slot:'necklace',dir:'-y',count:3,scale:.42};
  if(/kính|glasses|mask|mặt nạ/.test(s))return {slot:'glasses',dir:'+z',count:1,scale:.55};
  if(/choàng|cape|cloak|khăn|scarf|nơ lưng|wing|cánh/.test(s))return {slot:'cape',dir:'-y',count:4,scale:1.2};
  if(/nhẫn|ring/.test(s))return {slot:/phải|right/.test(s)?'ring_r':'ring_l',dir:'+y',count:1,scale:.18};
  if(/vòng tay|bracelet|watch|đồng hồ/.test(s))return {slot:/phải|right/.test(s)?'bracelet_r':'bracelet_l',dir:'+x',count:1,scale:.3};
  return null;
}
async function refreshAccChoices(){
  try{accChoices=await listAccessories()}catch{accChoices=[]}
  const sel=$('accPick');sel.replaceChildren(new Option('Chọn phụ kiện mẫu hoặc file đã nhập…',''));
  const gBuilt=document.createElement('optgroup');gBuilt.label='Mẫu dựng sẵn (có xương sẵn)';
  for(const b of BUILTIN_ACCESSORIES)gBuilt.append(new Option('★ '+b.name,b.id));
  sel.append(gBuilt);
  if(accChoices.length){
    const gUser=document.createElement('optgroup');gUser.label='File 3D đã nhập';
    for(const a of accChoices)gUser.append(new Option(a.name+' ('+a.ext+')',a.id));
    sel.append(gUser);
  }
  $('accAdd').disabled=false;
}
// RC21.18 · Hẹn giờ tự lưu nhớ nhân vật đang sửa; đổi sang nhân vật khác trước khi hẹn giờ chạy thì choose() lưu ngay bản nháp này trước.
function accChanged(rebuild=true){renderAcc();if(rebuild)livePreview();clearTimeout(accSaveTimer);let owner=active;accSaveTimer=setTimeout(()=>{accSaveTimer=0;if(active===owner)safe(()=>autoKeep('Đã cập nhật trang phục & trang sức'))},900)}
function addAcc(assetId,name,extra={}){
  const built=BUILTIN_ACCESSORIES.find(b=>b.id===assetId);
  const guess=!built&&!extra.skinned?guessAccPreset(name):null;
  const mode=built?'bone':(extra.mode||(guess?'bone':$('accMode').value));
  const slotKey=built?.slot||extra.slot||guess?.slot||'custom';
  const sm=mode==='bone'?slotMeta(slotKey):null;
  const bones=mode==='bone'?(extra.nativeBones?.length?extra.nativeBones:built?.bones?structuredClone(built.bones):guess?makeChainBones(guess.count,guess.dir):makeChainBones(1,'center')):[];
  const a=normAccessory({
    uid:crypto.randomUUID().slice(0,8),assetId,name,mode,
    slot:sm?sm[0]:'custom',
    bone:sm?.[2]||'Head',
    pos:sm?.[3]?sm[3].slice():[0,0,0],
    rot:sm?.[4]?sm[4].slice():[0,0,0],
    scale:built?.scale??guess?.scale??1,
    pivot:sm?.[5]?sm[5].slice():[0,0,0],
    bones,
  });
  draftAcc.push(a);
  accChanged();
  setBones(true);
}
function mirrorAccessory(i){
  const a=normAccessory(draftAcc[i]);
  const swapSlot={ear_l:'ear_r',ear_r:'ear_l',bracelet_l:'bracelet_r',bracelet_r:'bracelet_l',ring_l:'ring_r',ring_r:'ring_l'}[a.slot]||a.slot;
  const swapBone=a.bone.startsWith('Left')?'Right'+a.bone.slice(4):a.bone.startsWith('Right')?'Left'+a.bone.slice(5):a.bone;
  const swapName=/trái/i.test(a.name)?a.name.replace(/trái/gi,m=>m[0]==='T'?'Phải':'phải'):/phải/i.test(a.name)?a.name.replace(/phải/gi,m=>m[0]==='P'?'Trái':'trái'):a.name+' (bên kia)';
  const copy=normAccessory({
    ...structuredClone(a),
    uid:crypto.randomUUID().slice(0,8),
    name:swapName,
    slot:swapSlot,
    bone:swapBone,
    pos:[-a.pos[0],a.pos[1],a.pos[2]],
    rot:[a.rot[0],-a.rot[1],-a.rot[2]],
    bones:(a.bones||[]).map(b=>({...b,pos:[-b.pos[0],b.pos[1],b.pos[2]]})),
  });
  draftAcc.splice(i+1,0,copy);
  accChanged();
}

// ---- Trình chỉnh khớp xương trực tiếp trên khung 3D (dùng cho cả Phụ kiện nhân vật và Đồ vật cảnh) ----
function drawPropBoneEdit(){
  if(!propBoneEdit)return;
  const {bones,dots,lines,toWorld,selectedId,dotRadius}=propBoneEdit;
  const byId=new Map(bones.map(b=>[b.id,b]));
  while(dots.children.length>bones.length){const m=dots.children.pop();m.material.dispose();dots.remove(m)}
  while(dots.children.length<bones.length){
    const m=new T.Mesh(propBoneEdit.geo,new T.MeshBasicMaterial({color:0xffd166,depthTest:false,transparent:true,opacity:.95}));
    m.renderOrder=1001;dots.add(m);
  }
  const segPts=[];
  bones.forEach((b,idx)=>{
    const m=dots.children[idx];m.name=b.id;
    const wp=toWorld(b.pos);m.position.copy(wp);
    const isSel=b.id===selectedId,isRoot=!b.parent;
    m.material.color.setHex(isSel?0xffffff:isRoot?0xffa63d:0x4cb3ff);
    m.scale.setScalar(dotRadius*(isSel?1.35:1));
    if(b.parent&&byId.has(b.parent)){
      const pp=toWorld(byId.get(b.parent).pos);
      segPts.push(pp.x,pp.y,pp.z,wp.x,wp.y,wp.z);
    }
  });
  lines.geometry.setAttribute('position',new T.Float32BufferAttribute(segPts,3));
  lines.geometry.computeBoundingSphere();
  $('pbDel').disabled=bones.length<=1;
  render();
}
function startPropBoneEdit(ctx){
  if(rigEdit)endRigEdit();if(ikOn)setIK(false);if(propBoneEdit)endPropBoneEdit();
  initPreview();
  let bones,toWorld,fromWorld,focusBox,title;
  if(ctx.kind==='accessory'){
    const a=normAccessory(draftAcc[ctx.index]);
    const entry=preview?.rig?.model?.userData?.accessoryRigs?.get(a.uid);
    if(!entry)throw Error('Chưa nạp xong model phụ kiện trên nhân vật · đợi 1 giây rồi bấm lại');
    bones=normBones(a.bones?.length?a.bones:makeChainBones(2,'-y'));
    entry.anchor.updateWorldMatrix(true,false);
    const spanModel=entry.spanMeters.map(v=>Math.max(1e-5,v*entry.meterInModel));
    toWorld=frac=>entry.anchor.localToWorld(new T.Vector3(frac[0]*spanModel[0],frac[1]*spanModel[1],frac[2]*spanModel[2]));
    fromWorld=wp=>{const loc=entry.anchor.worldToLocal(wp.clone());return [loc.x/spanModel[0],loc.y/spanModel[1],loc.z/spanModel[2]].map(v=>Math.round(Math.max(-2.5,Math.min(2.5,v))*1e5)/1e5)};
    focusBox=new T.Box3().setFromObject(entry.anchor,true);
    title=`Chỉnh khớp: ${a.name}`;
  }else{
    const a=assets.find(x=>x.assetId===assetActive);
    if(!a||!assetMesh)throw Error('Chọn một đồ vật trước');
    const unit=$('assetUnit').value,sz=['assetX','assetY','assetZ'].map(k=>unitToMeters(Number($(k).value),unit));
    const size=sz.every(v=>Number.isFinite(v)&&v>0)?sz:a.size;
    bones=normBones(draftAssetBones.length?draftAssetBones:makeChainBones(Number($('propBoneCount').value)||3,$('propBoneDir').value));
    const cy=size[1]/2;
    toWorld=frac=>new T.Vector3(frac[0]*size[0],cy+frac[1]*size[1],frac[2]*size[2]);
    fromWorld=wp=>[wp.x/Math.max(1e-5,size[0]),(wp.y-cy)/Math.max(1e-5,size[1]),wp.z/Math.max(1e-5,size[2])].map(v=>Math.round(Math.max(-2.5,Math.min(2.5,v))*1e5)/1e5);
    focusBox=new T.Box3().setFromCenterAndSize(new T.Vector3(0,cy,0),new T.Vector3(...size));
    title=`Chỉnh khớp đồ vật: ${a.name}`;
  }
  const bSize=focusBox.isEmpty()?new T.Vector3(.2,.2,.2):focusBox.getSize(new T.Vector3());
  const bCenter=focusBox.isEmpty()?new T.Vector3(0,1.5,0):focusBox.getCenter(new T.Vector3());
  const maxDim=Math.max(bSize.x,bSize.y,bSize.z,.04);
  const dotRadius=Math.max(.004,maxDim*.055);
  const geo=new T.SphereGeometry(1,14,10),dots=new T.Group(),lines=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffdf6b,depthTest:false,transparent:true}));
  lines.renderOrder=1000;
  dropBones();world.add(lines,dots);
  propBoneEdit={...ctx,bones,dots,lines,geo,toWorld,fromWorld,dotRadius,selectedId:bones[0]?.id||null,drag:null};
  $('pbTitle').textContent=title;
  pbBar.hidden=false;
  const dist=Math.max(.12,maxDim*2.1);
  controls.target.copy(bCenter);cam.position.copy(bCenter).add(new T.Vector3(dist*.45,dist*.2,dist));controls.update();
  drawPropBoneEdit();
  $('libStatus').textContent=`${title} · cam = khớp gốc (điểm neo), xanh = đốt xương · kéo để đặt đúng vị trí`;
}
function endPropBoneEdit(){
  if(!propBoneEdit)return;
  const {dots,lines,geo}=propBoneEdit;
  world.remove(dots,lines);
  dots.children.forEach(m=>m.material.dispose());
  lines.geometry.dispose();geo.dispose();
  propBoneEdit=null;controls.enabled=true;pbBar.hidden=true;
  syncBones();render();
}
function applyPropBoneEdit(silent=false){
  if(!propBoneEdit)return;
  const {kind,index,bones}=propBoneEdit;
  const cleaned=normBones(bones);
  endPropBoneEdit();
  if(kind==='accessory'){
    draftAcc[index]=normAccessory({...draftAcc[index],mode:'bone',bones:cleaned});
    setBones(true);
    accChanged();
    if(!silent)$('libStatus').textContent=`Đã gắn ${cleaned.length} đốt xương cho "${draftAcc[index].name}" · qua Animation Studio để set keyframe`;
  }else{
    draftAssetBones=cleaned;
    const a=assets.find(x=>x.assetId===assetActive);
    if(a&&world){if(assetMesh){world.remove(assetMesh);assetMesh=null}assetMesh=window.ams.workspacePropPreview(world,{...a,bones:draftAssetBones});setBones(true)}
    renderAssetBonePanel();
    if(!silent){saveAsset();$('libStatus').textContent=`Đã lưu ${cleaned.length} đốt xương cho đồ vật · qua Animation Studio để set keyframe`}
  }
}
$('pbAdd').onclick=()=>{if(!propBoneEdit)return;propBoneEdit.bones=appendBone(propBoneEdit.bones,propBoneEdit.selectedId);propBoneEdit.selectedId=propBoneEdit.bones.at(-1)?.id||null;drawPropBoneEdit()};
$('pbDel').onclick=()=>{if(!propBoneEdit||propBoneEdit.bones.length<=1)return;propBoneEdit.bones=removeBone(propBoneEdit.bones,propBoneEdit.selectedId);propBoneEdit.selectedId=propBoneEdit.bones.at(-1)?.id||null;drawPropBoneEdit()};
$('pbApply').onclick=()=>safe(()=>applyPropBoneEdit(false));
$('pbCancel').onclick=()=>{endPropBoneEdit();$('libStatus').textContent='Đã huỷ chỉnh khớp'};
function pbPick(e){
  if(!propBoneEdit)return null;
  const rc=renderer.domElement.getBoundingClientRect();let best=null;
  for(const m of propBoneEdit.dots.children){
    const p=m.position.clone().project(cam),x=(p.x+1)/2*rc.width+rc.left,y=(1-p.y)/2*rc.height+rc.top,d=Math.hypot(x-e.clientX,y-e.clientY);
    if(p.z<1&&d<20&&(!best||d<best.d))best={d,m};
  }
  return best?.m||null;
}
$('libView').addEventListener('pointerdown',e=>{
  if(!propBoneEdit||e.button!==0)return;
  const m=pbPick(e);if(!m)return;
  e.stopPropagation();e.preventDefault();
  propBoneEdit.selectedId=m.name;
  propBoneEdit.drag={id:m.name,plane:new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),m.position.clone())};
  controls.enabled=false;$('libView').setPointerCapture?.(e.pointerId);
  drawPropBoneEdit();
},true);
$('libView').addEventListener('pointermove',e=>{
  const D=propBoneEdit?.drag;if(!D)return;
  const rc=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1),cam);
  const wp=ray.ray.intersectPlane(D.plane,new T.Vector3());if(!wp)return;
  const b=propBoneEdit.bones.find(x=>x.id===D.id);
  if(b){b.pos=propBoneEdit.fromWorld(wp);drawPropBoneEdit()}
},true);
const pbEnd=()=>{if(!propBoneEdit?.drag)return;propBoneEdit.drag=null;controls.enabled=true;drawPropBoneEdit()};
$('libView').addEventListener('pointerup',pbEnd,true);$('libView').addEventListener('pointercancel',pbEnd,true);

function renderAssetBonePanel(){
  const info=$('propBoneInfo');if(!info)return;
  const n=draftAssetBones.length;
  info.textContent=n?`Đang có ${n} đốt xương (${draftAssetBones.map(b=>b.name).join(' → ')}). Đã tự lưu vào kho.`:'Chưa gắn xương · chọn số đốt và hướng rồi bấm Tạo xương.';
  $('propBoneClear').disabled=!n;
}
$('propBoneMake').onclick=()=>safe(()=>{
  draftAssetBones=makeChainBones(Number($('propBoneCount').value)||3,$('propBoneDir').value);
  const a=assets.find(x=>x.assetId===assetActive);
  if(a&&world){if(assetMesh)world.remove(assetMesh);assetMesh=window.ams.workspacePropPreview(world,{...a,bones:draftAssetBones});setBones(true);render()}
  renderAssetBonePanel();saveAsset();
  $('libStatus').textContent=`Đã tạo ${draftAssetBones.length} đốt xương · bấm "✋ Chỉnh khớp" nếu muốn kéo lại vị trí`;
});
$('propBoneEditBtn').onclick=()=>safe(()=>startPropBoneEdit({kind:'object'}));
$('propBoneClear').onclick=()=>safe(()=>{
  draftAssetBones=[];
  const a=assets.find(x=>x.assetId===assetActive);
  if(a&&world){if(assetMesh)world.remove(assetMesh);assetMesh=window.ams.workspacePropPreview(world,{...a,bones:[]});syncBones();render()}
  renderAssetBonePanel();saveAsset();
  $('libStatus').textContent='Đã xoá xương đồ vật';
});

function renderAcc(){let box=$('accList');if(!box)return;box.replaceChildren(...draftAcc.map((raw,i)=>{let a=normAccessory(raw),row=document.createElement('div');row.className='accItem'+(a.hidden?' off':'');
 const num=(val,step,title,set)=>{let n=document.createElement('input');n.type='number';n.step=step;n.value=val;n.title=title;n.oninput=()=>{let v=Number(n.value);if(Number.isFinite(v)){set(v);livePreview();clearTimeout(accSaveTimer);accSaveTimer=setTimeout(()=>safe(()=>autoKeep('Đã cập nhật phụ kiện')),900)}};return n};
 let head=document.createElement('div');head.className='accHead';let nm=document.createElement('span');nm.textContent=a.name+(a.bones?.length?` · 🦴${a.bones.length}`:'');nm.title=a.assetId+(accessoryError(a.assetId)?' · '+accessoryError(a.assetId):'');if(accessoryError(a.assetId))nm.classList.add('bad');
 let mir=document.createElement('button');mir.type='button';mir.textContent='⇄';mir.title='Nhân bản đối xứng sang bên kia (vd: bông tai trái → bông tai phải)';mir.onclick=()=>mirrorAccessory(i);
 let eye=document.createElement('button');eye.type='button';eye.textContent=a.hidden?'◌':'●';eye.title=a.hidden?'Đang ẩn · bấm để hiện':'Đang hiện · bấm để ẩn';eye.onclick=()=>{draftAcc[i]={...a,hidden:!a.hidden};accChanged()};
 let del=document.createElement('button');del.type='button';del.textContent='✕';del.title='Bỏ phụ kiện khỏi nhân vật';del.onclick=()=>{draftAcc.splice(i,1);accChanged()};head.append(nm,mir,eye,del);
 let mode=document.createElement('select');mode.append(new Option('Bám theo da','skin'),new Option('Gắn xương','bone'));mode.value=a.mode;mode.onchange=()=>{draftAcc[i]=normAccessory({...a,mode:mode.value,pos:[0,0,0],rot:[0,0,0],scale:a.scale||1,bones:mode.value==='bone'?(a.bones?.length?a.bones:makeChainBones(1,'center')):[]});accChanged()};
 let slot=document.createElement('select');slot.title='Vị trí gắn nhanh (bông tai, mũ nón, dây chuyền, kính…)';
 for(const [k,l] of ACCESSORY_SLOTS)slot.append(new Option(l,k));
 slot.value=a.slot||'custom';slot.hidden=a.mode!=='bone';
 slot.onchange=()=>{const sm=slotMeta(slot.value);if(!sm){draftAcc[i]=normAccessory({...a,slot:'custom'});accChanged(false);return}draftAcc[i]=normAccessory({...a,slot:sm[0],bone:sm[2],pos:sm[3].slice(),rot:sm[4].slice(),pivot:sm[5].slice()});accChanged()};
 let bone=document.createElement('select');bone.title='Xương nhân vật để gắn vào';bone.append(...ACCESSORY_BONES.map(([k,l])=>new Option(l,k)));bone.value=a.bone;bone.hidden=a.mode!=='bone';bone.onchange=()=>{draftAcc[i]=normAccessory({...a,slot:'custom',bone:bone.value});accChanged()};
 let sel=document.createElement('div');sel.className='row';sel.append(mode,bone);
 row.append(head,sel);
 if(a.mode==='bone')row.append(slot);
 let grid=document.createElement('div');grid.className='accGrid';const lab=t=>{let s=document.createElement('span');s.textContent=t;return s};
 grid.append(lab('Dời (cm)'),...[0,1,2].map(k=>num(a.pos[k],.5,'XYZ'[k]+' · cm',v=>{draftAcc[i]=normAccessory({...draftAcc[i]});draftAcc[i].pos[k]=v})),lab('Xoay (°)'),...[0,1,2].map(k=>num(a.rot[k],5,'XYZ'[k]+' · độ',v=>{draftAcc[i]=normAccessory({...draftAcc[i]});draftAcc[i].rot[k]=v})),lab('Tỉ lệ (%)'),num(Math.round(a.scale*1000)/10,1,'Tỉ lệ so với gốc',v=>{if(v>0){draftAcc[i]=normAccessory({...draftAcc[i],scale:v/100})}}));
 row.append(grid);
 if(a.mode==='bone'){
   let rigRow=document.createElement('div');rigRow.className='accRigRow';
   let cnt=document.createElement('select');cnt.title='Số đốt xương cho phụ kiện này';
   for(const [v,l] of [[1,'1 khớp'],[2,'2 đốt'],[3,'3 đốt'],[4,'4 đốt'],[5,'5 đốt'],[6,'6 đốt']])cnt.append(new Option(l,v));
   cnt.value=String(Math.min(6,Math.max(1,a.bones?.length||2)));
   let dir=document.createElement('select');dir.title='Hướng chuỗi xương';
   for(const [v,l] of BONE_DIRECTIONS)dir.append(new Option(l.split(' (')[0],v));
   dir.value=a.slot==='hat'?'+y':a.slot==='glasses'?'+z':'-y';
   let mk=document.createElement('button');mk.type='button';mk.textContent='🦴 Tạo xương';mk.title='Tạo chuỗi xương mới cho phụ kiện để uốn / lắc và set keyframe';
   mk.onclick=()=>{draftAcc[i]=normAccessory({...draftAcc[i],bones:makeChainBones(Number(cnt.value),dir.value)});setBones(true);accChanged()};
   let ed=document.createElement('button');ed.type='button';ed.textContent='✋ Chỉnh khớp';ed.title='Kéo đặt từng khớp xương trực tiếp trên phụ kiện 3D';
   ed.onclick=()=>safe(()=>startPropBoneEdit({kind:'accessory',index:i}));
   rigRow.append(cnt,dir,mk,ed);
   row.append(rigRow);
 }
 return row}));
 $('accPanel').querySelector('summary').textContent='Trang phục & trang sức'+(draftAcc.length?` · ${draftAcc.length}`:'')}
$('accImport').onclick=()=>$('accFile').click();
$('accFile').onchange=()=>safe(async()=>{let f=$('accFile').files[0];$('accFile').value='';if(!f)return;$('accImport').disabled=true;$('libStatus').textContent='Đang đọc phụ kiện…';try{let a=await importAccessory(f);await refreshAccChoices();if(a.skinned)$('accMode').value='skin';else $('accMode').value='bone';addAcc(a.id,a.name,{skinned:a.skinned,nativeBones:a.nativeBones});$('libStatus').textContent=`Đã nhập "${a.name}"`+(a.skinned?' · có sẵn xương Mixamo, bám theo da':a.nativeBones?.length?` · giữ ${a.nativeBones.length} xương có sẵn của file`:' · đã gắn xương phụ kiện')+' · đã tự lưu kho'}finally{$('accImport').disabled=false}});
$('accAdd').onclick=()=>{let id=$('accPick').value;if(!id)return;let built=BUILTIN_ACCESSORIES.find(x=>x.id===id),a=accChoices.find(x=>x.id===id);addAcc(id,built?.name||a?.name||'Phụ kiện')};
refreshAccChoices();renderAcc();syncRigEditBtn();
// Model vừa chỉnh xương / phụ kiện vừa nạp xong (từ đây hoặc nơi khác): dựng lại bản xem trước.
window.addEventListener('ams-model-changed',e=>{let d=e.detail||{};if(!preview||rigEdit)return;let s=preview.spec,uses=(d.modelId&&modelId(s)===d.modelId)||(d.accessories&&(s.accessories||[]).some(a=>d.accessories.includes(a.assetId)));if(uses){previewKey='';renderAcc();if(mode==='character'&&assetType==='character')safe(()=>showCharacter(s))}});

// ---------------------------------------------------------------------------------------------
// RC21.11.1 · Bối cảnh / Phụ kiện từ file 3D của anh (GLB · FBX · OBJ). Kích thước lấy theo hộp bao của model,
// chỉnh lại được ở ô Rộng / Cao / Sâu. Đặt vào cảnh bằng "Thêm vào cảnh" trong Animation Studio như vật thể khác.
const imp3D=document.createElement('button');imp3D.id='assetImport3D';imp3D.type='button';imp3D.hidden=assetType==='character';imp3D.textContent='＋ Nhập file 3D';imp3D.title='GLB · FBX · OBJ · dùng model 3D của anh làm bối cảnh hoặc phụ kiện trong cảnh';
const imp3DFile=document.createElement('input');imp3DFile.type='file';imp3DFile.accept='.glb,.fbx,.obj';imp3DFile.hidden=true;
$('libNew').after(imp3D,imp3DFile);
imp3D.onclick=()=>imp3DFile.click();
imp3DFile.onchange=()=>safe(async()=>{let f=imp3DFile.files[0];imp3DFile.value='';if(!f||assetType==='character')return;let type=assetType;imp3D.disabled=true;$('libStatus').textContent='Đang đọc file 3D…';
 try{let m=await importSceneModel(f);let a={assetId:crypto.randomUUID(),type,name:m.name,shape:'model',modelAsset:m.id,modelName:m.name,unit:m.unit,size:m.size,color:'#cccccc',desc:'',...(m.bones?.length?{bones:m.bones}:{})};if(formDirty())await keepThen(()=>{});storeAssets([...assets,a]);switchAsset(type);chooseAsset(a.assetId);if(m.bones?.length)setBones(true);
  $('libStatus').textContent=`Đã nhập "${m.name}" · ${formatDimensions(m.size,m.unit)}`+(m.bones?.length?` · có sẵn ${m.bones.length} xương`:'')+' · bấm "Đặt đồ vật vào cảnh" hoặc gắn thêm xương bên phải'}
 finally{imp3D.disabled=false}});
function syncModelOption(a){let sel=$('assetShape'),o=sel.querySelector('option[value="model"]');if(a?.shape==='model'){if(!o){o=new Option('','model');sel.prepend(o)}o.textContent='📦 File 3D · '+(a.modelName||a.name)}else o?.remove()}
window.addEventListener('ams-model-changed',e=>{let ids=e.detail?.objects;if(!ids||assetType==='character'||mode!=='character')return;let a=assets.find(x=>x.assetId===assetActive);if(a?.shape==='model'&&ids.includes(a.modelAsset))chooseAsset(a.assetId)});

// ---------------------------------------------------------------------------------------------
// RC21.12 · Gói kho (.zip) để cất lên Google Drive / mở ở máy khác (studio-pack.js).
const packBox=document.createElement('div');packBox.id='packBox';
packBox.innerHTML='<div class="packRow"><button id="packExport" type="button" title="Tải về 1 file .zip gồm nhân vật, bối cảnh, phụ kiện, file 3D đã nhập và cảnh đang làm">⬇ Xuất kho</button><button id="packImport" type="button" title="Mở file .zip đã xuất để nạp lại toàn bộ kho">⬆ Nhập kho</button></div><input type="file" id="packFile" accept=".zip" hidden><p class="hint">Cất file .zip vào thư mục Google Drive <b>ai studio</b>; máy khác bấm Nhập kho để dùng lại.</p>';
imp3DFile.after(packBox);
const mb=n=>(n/1048576).toFixed(n>1048576*10?0:1)+' MB';
$('packExport').onclick=()=>safe(async()=>{let b=$('packExport');b.disabled=true;$('libStatus').textContent='Đang gom kho…';
 try{let {blob,summary:x}=await exportPack(),d=new Date(),pad=v=>String(v).padStart(2,'0'),name=`ai-studio-kho-${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.zip`;
  let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  $('libStatus').textContent=`Đã xuất ${name} · ${x.characters} nhân vật · ${x.environments} bối cảnh · ${x.props} phụ kiện · ${x.models+x.files} file 3D (${mb(blob.size)})${x.scene?' · kèm cảnh đang làm':''} · kéo file này vào thư mục Drive "ai studio"`}
 finally{b.disabled=false}});
$('packImport').onclick=()=>$('packFile').click();
$('packFile').onchange=()=>safe(async()=>{let f=$('packFile').files[0];$('packFile').value='';if(!f)return;
 let scene=confirm('Mở luôn cảnh trong gói?\n\nOK: nạp kho và thay cảnh đang làm bằng cảnh trong gói.\nHuỷ: chỉ nạp kho (nhân vật, bối cảnh, phụ kiện, file 3D), giữ cảnh hiện tại.');
 $('libStatus').textContent='Đang nạp gói kho…';let x=await importPack(f,{scene});
 $('libStatus').textContent=`Đã nạp ${x.characters} nhân vật · ${x.environments} bối cảnh · ${x.props} phụ kiện · ${x.models+x.files} file 3D · đang mở lại…`;
 setTimeout(()=>location.reload(),600)});

// ---------------------------------------------------------------------------------------------
// RC21.12.1 · Animation Studio: nút "＋ Nhân vật" trên thanh công cụ, đưa nhân vật trong kho vào cảnh.
// (Trước đây ô chọn nằm trong "Công cụ nhanh" đang thu gọn nên gần như không tìm thấy.)
{const seg=$('addObj')?.parentElement;if(seg){const wrap=document.createElement('span');wrap.id='addCharWrap';const btn=document.createElement('button');btn.id='addChar';btn.type='button';btn.textContent='👥 Nhân vật';btn.title='Thêm nhân vật từ kho vào cảnh, hoặc xoá nhân vật khỏi cảnh';const pop=document.createElement('div');pop.id='addCharPop';pop.hidden=true;wrap.append(btn,pop);seg.prepend(wrap);
 const close=()=>{pop.hidden=true};
 const head=t=>Object.assign(document.createElement('div'),{className:'addCharHead',textContent:t});
 const fill=()=>{let actors=window.ams?.workspaceActors?.()||[],inScene=new Set(actors.map(c=>c.libraryId).filter(Boolean)),rows=[head('Trong cảnh (bấm để chọn)')];
  for(const c of actors){let row=document.createElement('div');row.className='addCharRow';let pickB=document.createElement('button');pickB.type='button';pickB.className='addCharPick';pickB.textContent=c.id+' · '+(c.name||c.id)+(c.modelName&&c.modelId!==DEFAULT_MODEL?' ('+c.modelName+')':'')+(c.accessories?.length?` · 💎${c.accessories.length}`:'');pickB.title='Chọn và hướng camera tới '+(c.name||c.id);
   pickB.onclick=ev=>{ev.stopPropagation();close();window.ams?.workspaceSelect?.(c.id);window.ams?.frameSelected?.()};
   let del=document.createElement('button');del.type='button';del.className='addCharDel';del.textContent='🗑';del.title='Xoá '+(c.name||c.id)+' khỏi cảnh (Ctrl+Z để hoàn tác) · nhân vật vẫn còn trong kho';del.disabled=actors.length<=1;
   del.onclick=ev=>{ev.stopPropagation();if(!confirm(`Xoá "${c.name||c.id}" khỏi cảnh?\nKeyframe của nhân vật này cũng bị xoá. Ctrl+Z để hoàn tác. Nhân vật vẫn còn trong kho.`))return;safe(()=>{window.ams.workspaceRemove(c.id);let st=$('status');if(st)st.textContent='Đã xoá '+(c.name||c.id)+' khỏi cảnh · Ctrl+Z để hoàn tác';fill()})};row.append(pickB,del);rows.push(row)}
  rows.push(head('Thêm từ kho'));
  if(list.length)for(const a of list){let b=document.createElement('button');b.type='button';b.textContent='＋ '+a.name+(a.modelId&&a.modelId!==DEFAULT_MODEL?' · '+(a.modelName||'model'):'')+(a.accessories?.length?` · 💎${a.accessories.length}`:'')+(inScene.has(a.libraryId)?' · đã trong cảnh':'');b.onclick=ev=>{ev.stopPropagation();safe(()=>{let id=window.ams.workspaceAdd(a);close();let st=$('status');if(st)st.textContent=`Đã thêm ${a.name} (${id}) vào cảnh`})};rows.push(b)}
  else rows.push(Object.assign(document.createElement('p'),{className:'hint',textContent:'Kho chưa có nhân vật · bấm nút bên dưới để tạo'}));
  rows.push(head('Tạo mới nhanh'));
  let quickNew=document.createElement('button');quickNew.type='button';quickNew.textContent='✨ Tạo nhân vật mới & thêm vào cảnh';
  quickNew.onclick=ev=>{ev.stopPropagation();safe(()=>{let a=template({name:'Nhân vật '+(list.length+1)},crypto.randomUUID());list.push(a);persist();refreshPickers();let id=window.ams.workspaceAdd(a);close();let st=$('status');if(st)st.textContent=`Đã tạo và đưa "${a.name}" (${id}) vào cảnh`})};
  let openStudio=document.createElement('button');openStudio.type='button';openStudio.textContent='📦 Nhập model / gắn phụ kiện ở Character Studio…';
  openStudio.onclick=ev=>{ev.stopPropagation();close();safe(()=>{apply('character');switchAsset('character');let a=template({name:'Nhân vật '+(list.length+1)},crypto.randomUUID());list.push(a);persist();return choose(a.libraryId)})};
  rows.push(quickNew,openStudio,Object.assign(document.createElement('p'),{className:'hint',textContent:'Thêm lần nữa = thêm một diễn viên nữa dùng cùng nhân vật'}));pop.replaceChildren(...rows)};
 btn.onclick=e=>{e.stopPropagation();if(!pop.hidden){close();return}fill();pop.hidden=false};
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))close()});}}
