import {checkGLB} from '../glb-check.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createRig,applyPose,scaleRig} from './retarget.js';
import {autoRig,hasMixamoRig,EDIT_JOINTS} from './auto-rig.js';
import {attachAccessories,accessoryList,normAccessory,ACCESSORY_BONES} from './accessories.js';
import {RIG,fk} from '../core.js';
import {bodyOffset,bodyValues} from '../body-proportions.js';
import {DEFAULT_MODEL,modelId} from '../character-model-id.js';
const loader=new GLTFLoader(),cache=new Map(),accCache=new Map(),accReady=new Map(),WHITE=new T.Color('#ffffff');
export {EDIT_JOINTS,ACCESSORY_BONES,accessoryList,normAccessory};
let dbPromise;
function database(){return dbPromise??=(new Promise((resolve,reject)=>{let req=indexedDB.open('ams-character-models',2);req.onupgradeneeded=()=>{let db=req.result;for(let s of ['models','accessories'])if(!db.objectStoreNames.contains(s))db.createObjectStore(s,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)}).catch(e=>{dbPromise=null;throw e}))}
async function read(id,store='models'){let db=await database();return new Promise((resolve,reject)=>{let req=db.transaction(store).objectStore(store).get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function listModels(){let db=await database();return new Promise((resolve,reject)=>{let req=db.transaction('models').objectStore('models').getAll();req.onsuccess=()=>resolve(req.result.map(({id,name})=>({id,name})));req.onerror=()=>reject(req.error)})}
async function write(record,store='models'){let db=await database();return new Promise((resolve,reject)=>{let tx=db.transaction(store,'readwrite');tx.objectStore(store).put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Không lưu được model'))})}
function prepare(obj){obj.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});return obj}

export function loadModel(id=DEFAULT_MODEL){if(cache.has(id))return cache.get(id);let p=(async()=>{if(id===DEFAULT_MODEL)return prepare((await loader.loadAsync(new URL('./Xbot.glb',import.meta.url).href)).scene);let r=await read(id);if(!r)throw Error('Không tìm thấy model '+id+' trong trình duyệt này. Nhập lại GLB hoặc chọn Xbot.');return parseModel(await r.blob.arrayBuffer(),r.name+'.'+(r.ext||'glb'),r)})();cache.set(id,p);p.catch(()=>{if(cache.get(id)===p)cache.delete(id)});return p}
// GLB / FBX / OBJ. Model có xương Mixamo dùng thẳng; model chưa có xương (hoặc xương không phải Mixamo)
// được tự gắn khung xương Mixamo của Xbot (auto-rig.js). Kết quả gắn xương là tất định nên chỉ lưu file gốc.
export const MODEL_EXT=/\.(glb|fbx|obj)$/i;
async function readScene(bytes,name){let ext=(name.match(MODEL_EXT)?.[1]||'glb').toLowerCase();if(ext==='glb'){checkGLB(bytes,{allowUnrigged:true});return (await loader.parseAsync(bytes,'')).scene}if(ext==='fbx'){const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');return new FBXLoader().parse(bytes,'')}const {OBJLoader}=await import('three/addons/loaders/OBJLoader.js');return new OBJLoader().parse(new TextDecoder().decode(bytes))}
// rec.rerig: gắn lại xương tự động kể cả khi model đã có xương Mixamo; rec.joints: khớp người dùng đã kéo.
async function parseModel(bytes,name,rec={}){let scene=await readScene(bytes,name);if(rec.rerig||rec.joints||!hasMixamoRig(scene)){let rigged=autoRig(scene,await loadModel(DEFAULT_MODEL),{joints:rec.joints||null});rigged.name=name;scene=rigged}return prepare(scene)}
const changed=detail=>globalThis.dispatchEvent?.(new CustomEvent('ams-model-changed',{detail}));
// Chỉnh xương: khớp lưu cùng file model (toạ độ model). joints=null → về khớp tự động.
export async function saveModelJoints(id,joints){if(id===DEFAULT_MODEL)throw Error('Xbot mặc định không chỉnh xương được');let r=await read(id);if(!r)throw Error('Không tìm thấy model '+id);let next={...r,rerig:true};if(joints&&Object.keys(joints).length)next.joints=joints;else delete next.joints;await write(next);cache.delete(id);let obj=await loadModel(id);changed({modelId:id});return obj.userData.autoRig||null}
// Model đã có xương Mixamo: gắn lại tự động để chỉnh được.
export async function rerigModel(id){if(id===DEFAULT_MODEL)throw Error('Xbot mặc định không gắn lại xương');let r=await read(id);if(!r)throw Error('Không tìm thấy model '+id);await write({...r,rerig:true});cache.delete(id);let obj=await loadModel(id);changed({modelId:id});return obj.userData.autoRig||null}
// Phụ kiện: file gốc trong kho 'accessories'; scene nạp xong được giữ để gắn đồng bộ khi dựng rig.
export async function listAccessories(){let db=await database();return new Promise((resolve,reject)=>{let req=db.transaction('accessories').objectStore('accessories').getAll();req.onsuccess=()=>resolve(req.result.map(({id,name,ext})=>({id,name,ext})));req.onerror=()=>reject(req.error)})}
export function loadAccessory(id){if(accCache.has(id))return accCache.get(id);let p=(async()=>{let r=await read(id,'accessories');if(!r)throw Error('Không tìm thấy phụ kiện '+id+' trong trình duyệt này');let scene=prepare(await readScene(await r.blob.arrayBuffer(),r.name+'.'+r.ext));accReady.set(id,scene);return scene})();accCache.set(id,p);p.catch(()=>{if(accCache.get(id)===p)accCache.delete(id)});return p}
export async function importAccessory(file){let m=file.name.match(MODEL_EXT);if(!m)throw Error('Chọn file .glb, .fbx hoặc .obj');if(file.size>100*1024*1024)throw Error('Phụ kiện vượt 100 MB');let ext=m[1].toLowerCase(),name=file.name.replace(MODEL_EXT,''),scene=prepare(await readScene(await file.arrayBuffer(),file.name)),meshes=0,skinned=false;scene.traverse(o=>{if(o.isMesh)meshes++;if(o.isSkinnedMesh)skinned=true});if(!meshes)throw Error('File không có lưới nào');let id='acc:'+crypto.randomUUID();await write({id,name,ext,blob:file},'accessories');accReady.set(id,scene);accFailed.delete(id);accCache.set(id,Promise.resolve(scene));return {id,name,skinned}}
// Nạp mọi phụ kiện của spec; xong thì báo để rig được dựng lại có phụ kiện.
const accFailed=new Map(),accPending=new Set();
export function accessoryError(id){return accFailed.get(id)||null}
export function ensureAccessories(spec){let miss=[...new Set(accessoryList(spec).filter(a=>!a.hidden&&!accReady.has(a.assetId)&&!accFailed.has(a.assetId)&&!accPending.has(a.assetId)).map(a=>a.assetId))];if(!miss.length)return Promise.resolve(true);miss.forEach(id=>accPending.add(id));return Promise.allSettled(miss.map(loadAccessory)).then(r=>{let ok=[];r.forEach((x,i)=>{accPending.delete(miss[i]);if(x.status==='fulfilled')ok.push(miss[i]);else accFailed.set(miss[i],x.reason?.message||'lỗi nạp')});if(ok.length)changed({accessories:ok});return ok.length===miss.length})}
export async function importModel(file){let m=file.name.match(MODEL_EXT);if(!m)throw Error('Chọn file .glb, .fbx hoặc .obj');if(file.size>150*1024*1024)throw Error('Model vượt 150 MB');let bytes=await file.arrayBuffer(),obj=await parseModel(bytes,file.name);let probe=createRig(clone(obj));if(!probe.skinned)throw Error('Model không có SkinnedMesh');disposeRig(probe,{materials:false});let id='glb:'+crypto.randomUUID(),name=file.name.replace(MODEL_EXT,''),ext=m[1].toLowerCase();await write({id,name,ext,blob:file});cache.set(id,Promise.resolve(obj));return {id,name,autoRig:obj.userData.autoRig||null}}
// Uniform bodyScale and Xbot color tint update in O(1) without rebuilding SkinnedMesh.
export function rigKey(spec){return JSON.stringify([modelId(spec),bodyValues(spec.bodyProportions),accessoryList(spec)])}
export function tintRig(rig,spec){if(!rig||modelId(spec)!==DEFAULT_MODEL)return rig;let hex=spec.color||'#cccccc';if(rig._tintHex===hex)return rig;rig._tintHex=hex;rig.model.traverse(o=>{if(!o.isMesh||o.userData.accessory)return;for(let c of [].concat(o.material)){if(!c?.color)continue;let joint=/joint/i.test(c.name);c.color.set(joint?'#2a2e35':hex);if(!joint)c.color.lerp(WHITE,.25);c.roughness=joint?.35:.5;c.metalness=joint?.7:.05}});return rig}
export {scaleRig};
export function makeCharacterRig(source,spec){let scale=spec.bodyScale||1,p=bodyValues(spec.bodyProportions);let amsRig=RIG.map(([n,par,off])=>[n,par,bodyOffset(n,off,p).map(v=>v*scale)]);let model=clone(source),acc=accessoryList(spec);if(acc.length){model.updateMatrixWorld(true);let problems=attachAccessories(model,source,spec,accReady);if(acc.some(a=>!a.hidden&&!accReady.has(a.assetId)))ensureAccessories(spec);model.userData.accessoryProblems=problems}let rig=createRig(model,{amsRig,bodyScale:scale,bodyProportions:p,nativeXbot:modelId(spec)===DEFAULT_MODEL});model.traverse(o=>{if(!o.isMesh)return;let m=[].concat(o.material).map(m=>m.clone());o.material=Array.isArray(o.material)?m:m[0]});tintRig(rig,spec);return rig}
export function makeRestPreview(source,spec){let rig=makeCharacterRig(source,spec);applyPose(rig,fk({pos:[0,0,0],yaw:0,rot:{},bodyScale:spec.bodyScale||1,bodyProportions:spec.bodyProportions}),()=>null);rig.wrap.updateMatrixWorld(true);return rig}
// Geometry and textures belong to cached templates; only cloned materials and skeleton textures are disposed.
export function disposeRig(rig,{materials=true}={}){let mats=new Set(),skeletons=new Set();rig?.model.traverse(o=>{if(o.isMesh&&materials)for(let m of [].concat(o.material))mats.add(m);if(o.isSkinnedMesh)skeletons.add(o.skeleton)});mats.forEach(m=>m?.dispose());skeletons.forEach(s=>s.dispose());rig?.wrap.removeFromParent()}
