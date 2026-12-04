import {checkGLB} from '../glb-check.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createRig,applyPose,scaleRig} from './retarget.js';
import {autoRig,hasMixamoRig} from './auto-rig.js';
import {RIG,fk} from '../core.js';
import {bodyOffset,bodyValues} from '../body-proportions.js';
import {DEFAULT_MODEL,modelId} from '../character-model-id.js';
const loader=new GLTFLoader(),cache=new Map(),WHITE=new T.Color('#ffffff');
let dbPromise;
function database(){return dbPromise??=(new Promise((resolve,reject)=>{let req=indexedDB.open('ams-character-models',1);req.onupgradeneeded=()=>req.result.createObjectStore('models',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)}).catch(e=>{dbPromise=null;throw e}))}
async function read(id){let db=await database();return new Promise((resolve,reject)=>{let req=db.transaction('models').objectStore('models').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function listModels(){let db=await database();return new Promise((resolve,reject)=>{let req=db.transaction('models').objectStore('models').getAll();req.onsuccess=()=>resolve(req.result.map(({id,name})=>({id,name})));req.onerror=()=>reject(req.error)})}
async function write(record){let db=await database();return new Promise((resolve,reject)=>{let tx=db.transaction('models','readwrite');tx.objectStore('models').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Không lưu được model'))})}
function prepare(obj){obj.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});return obj}

export function loadModel(id=DEFAULT_MODEL){if(cache.has(id))return cache.get(id);let p=(async()=>{if(id===DEFAULT_MODEL)return prepare((await loader.loadAsync(new URL('./Xbot.glb',import.meta.url).href)).scene);let r=await read(id);if(!r)throw Error('Không tìm thấy model '+id+' trong trình duyệt này. Nhập lại GLB hoặc chọn Xbot.');return parseModel(await r.blob.arrayBuffer(),r.name+'.'+(r.ext||'glb'))})();cache.set(id,p);p.catch(()=>{if(cache.get(id)===p)cache.delete(id)});return p}
// GLB / FBX / OBJ. Model có xương Mixamo dùng thẳng; model chưa có xương (hoặc xương không phải Mixamo)
// được tự gắn khung xương Mixamo của Xbot (auto-rig.js). Kết quả gắn xương là tất định nên chỉ lưu file gốc.
export const MODEL_EXT=/\.(glb|fbx|obj)$/i;
async function parseModel(bytes,name){let ext=(name.match(MODEL_EXT)?.[1]||'glb').toLowerCase(),scene;if(ext==='glb'){checkGLB(bytes,{allowUnrigged:true});scene=(await loader.parseAsync(bytes,'')).scene}else if(ext==='fbx'){const {FBXLoader}=await import('three/addons/loaders/FBXLoader.js');scene=new FBXLoader().parse(bytes,'')}else{const {OBJLoader}=await import('three/addons/loaders/OBJLoader.js');scene=new OBJLoader().parse(new TextDecoder().decode(bytes))}if(!hasMixamoRig(scene)){let rigged=autoRig(scene,await loadModel(DEFAULT_MODEL));rigged.name=name;scene=rigged}return prepare(scene)}
export async function importModel(file){let m=file.name.match(MODEL_EXT);if(!m)throw Error('Chọn file .glb, .fbx hoặc .obj');if(file.size>150*1024*1024)throw Error('Model vượt 150 MB');let bytes=await file.arrayBuffer(),obj=await parseModel(bytes,file.name);let probe=createRig(clone(obj));if(!probe.skinned)throw Error('Model không có SkinnedMesh');disposeRig(probe,{materials:false});let id='glb:'+crypto.randomUUID(),name=file.name.replace(MODEL_EXT,''),ext=m[1].toLowerCase();await write({id,name,ext,blob:file});cache.set(id,Promise.resolve(obj));return {id,name,autoRig:obj.userData.autoRig||null}}
// Uniform bodyScale and Xbot color tint update in O(1) without rebuilding SkinnedMesh.
export function rigKey(spec){return JSON.stringify([modelId(spec),bodyValues(spec.bodyProportions)])}
export function tintRig(rig,spec){if(!rig||modelId(spec)!==DEFAULT_MODEL)return rig;let hex=spec.color||'#cccccc';if(rig._tintHex===hex)return rig;rig._tintHex=hex;rig.model.traverse(o=>{if(!o.isMesh)return;for(let c of [].concat(o.material)){if(!c?.color)continue;let joint=/joint/i.test(c.name);c.color.set(joint?'#2a2e35':hex);if(!joint)c.color.lerp(WHITE,.25);c.roughness=joint?.35:.5;c.metalness=joint?.7:.05}});return rig}
export {scaleRig};
export function makeCharacterRig(source,spec){let scale=spec.bodyScale||1,p=bodyValues(spec.bodyProportions);let amsRig=RIG.map(([n,par,off])=>[n,par,bodyOffset(n,off,p).map(v=>v*scale)]);let model=clone(source);let rig=createRig(model,{amsRig,bodyScale:scale,bodyProportions:p,nativeXbot:modelId(spec)===DEFAULT_MODEL});model.traverse(o=>{if(!o.isMesh)return;let m=[].concat(o.material).map(m=>m.clone());o.material=Array.isArray(o.material)?m:m[0]});tintRig(rig,spec);return rig}
export function makeRestPreview(source,spec){let rig=makeCharacterRig(source,spec);applyPose(rig,fk({pos:[0,0,0],yaw:0,rot:{},bodyScale:spec.bodyScale||1,bodyProportions:spec.bodyProportions}),()=>null);rig.wrap.updateMatrixWorld(true);return rig}
// Geometry and textures belong to cached templates; only cloned materials and skeleton textures are disposed.
export function disposeRig(rig,{materials=true}={}){let mats=new Set(),skeletons=new Set();rig?.model.traverse(o=>{if(o.isMesh&&materials)for(let m of [].concat(o.material))mats.add(m);if(o.isSkinnedMesh)skeletons.add(o.skeleton)});mats.forEach(m=>m?.dispose());skeletons.forEach(s=>s.dispose());rig?.wrap.removeFromParent()}
