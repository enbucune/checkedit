// RC21.12 · Gói kho (.zip): gom mọi thứ anh tự tạo để cất lên Google Drive và mở lại ở máy khác.
// Gồm: nhân vật trong kho, bối cảnh / phụ kiện, thư viện chuyển động, cảnh đang làm (bản tự lưu)
// và mọi file 3D đã nhập (model nhân vật kèm khớp đã chỉnh, trang phục, trang sức, file 3D của bối cảnh / phụ kiện).
// Định dạng: zip lưu thẳng (không nén), manifest.json + các file gốc trong models/ và files/.
import {zipStore} from './exporters.js';
import {readZip} from './zip-read.js';
import {APP_VERSION} from './core.js';
import {newLibrary,normLibrary,mergeLibrary} from './library.js';
// RC21.18 · Kho file 3D (IndexedDB) nạp lúc cần, để test chạy được với kho giả lập (truyền {stores}).
const idbStores=()=>import('./3d/character-models.js');

export const PACK_TYPE='ams-studio-pack';
export const PACK_KEYS=['ams-rc9-library','ams-rc10-assets','ams:mylib'];
// RC21.18 · Ô tự lưu của trang đang mở: trang mặc định và trang mở bằng ?scene=<file>.json có ô riêng.
// engine.js dùng chung hàm này, nên Xuất / Nhập kho luôn đúng cảnh anh đang làm.
export function sceneBackupKey(loc=globalThis.location){let v=new URLSearchParams(loc?.search||'').get('scene');v=v&&/^[\w.-]+\.json$/.test(v)?v:null;return 'ai-motion-studio:'+(loc?.pathname||'/')+(v?'?scene='+v:'')+':backup'}
const safeName=id=>String(id).replace(/[^A-Za-z0-9._-]/g,'_');

export async function exportPack({stores,storage:ls=globalThis.localStorage,backupKey=sceneBackupKey()}={}){
  const {models,accessories}=await (stores||await idbStores()).dumpStores(),files=[],storage={};
  for(const k of PACK_KEYS){const v=ls.getItem(k);if(v!=null)storage[k]=v}
  let scene=null;try{scene=JSON.parse(ls.getItem(backupKey)||'null')}catch{}
  const entry=async(r,dir)=>{const file=`${dir}/${safeName(r.id)}.${r.ext||'glb'}`;files.push({name:file,data:new Uint8Array(await r.blob.arrayBuffer())});const {blob,...meta}=r;return {...meta,file,bytes:blob.size}};
  const manifest={type:PACK_TYPE,version:1,app:APP_VERSION,created:new Date().toISOString(),storage,scene,
    models:await Promise.all(models.map(r=>entry(r,'models'))),accessories:await Promise.all(accessories.map(r=>entry(r,'files')))};
  files.unshift({name:'manifest.json',data:JSON.stringify(manifest,null,1)});
  const bytes=zipStore(files);
  return {blob:new Blob([bytes],{type:'application/zip'}),manifest,summary:summarize(manifest)};
}

export function summarize(m){
  const n=k=>{try{return JSON.parse(m.storage?.[k]||'[]').length||0}catch{return 0}};
  const lib=(()=>{try{return JSON.parse(m.storage?.['ams:mylib']||'{}')}catch{return {}}})();
  const assets=(()=>{try{return JSON.parse(m.storage?.['ams-rc10-assets']||'[]')}catch{return []}})();
  return {characters:n('ams-rc9-library'),environments:assets.filter(a=>a.type==='environment').length,props:assets.filter(a=>a.type==='prop').length,
    poses:Object.keys(lib.poses||{}).length,motions:Object.keys(lib.motions||{}).length,models:m.models?.length||0,files:m.accessories?.length||0,scene:!!m.scene?.project,bytes:[...(m.models||[]),...(m.accessories||[])].reduce((s,r)=>s+(r.bytes||0),0)};
}

const mergeById=(local,incoming,key)=>{const m=new Map(local.map(x=>[x[key],x]));for(const x of incoming)if(x?.[key])m.set(x[key],x);return [...m.values()]};
const parse=(s,d)=>{try{return JSON.parse(s)??d}catch{return d}};

// Gộp gói vào trình duyệt này: cùng id thì bản trong gói thắng, thứ khác giữ nguyên.
// scene: true → cảnh trong gói thành bản tự lưu của trang đang mở (mở lại trang để thấy).
// RC21.18 · Kiểm tra hết (đủ file, thư viện đọc được) rồi mới ghi: gói hỏng thì máy này không bị đổi gì.
export async function importPack(file,{scene=true,stores,storage:ls=globalThis.localStorage,backupKey=sceneBackupKey()}={}){
  const zip=await readZip(await file.arrayBuffer()),raw=zip.get('manifest.json');
  if(!raw)throw Error('Không thấy manifest.json · đây không phải gói kho AI Motion Studio');
  const m=JSON.parse(new TextDecoder().decode(raw));
  if(m.type!==PACK_TYPE)throw Error('File không phải gói kho AI Motion Studio');
  const missing=[...(m.models||[]),...(m.accessories||[])].filter(r=>!zip.get(r.file)).map(r=>r.file);
  if(missing.length)throw Error('Gói thiếu file '+missing.join(', ')+' · chưa nạp gì vào máy này');
  const rec=r=>{const {file:_f,bytes:_b,...meta}=r;return {...meta,blob:new Blob([zip.get(r.file)])}};
  const models=(m.models||[]).map(rec),accessories=(m.accessories||[]).map(rec),st=m.storage||{};
  let lib=null;if(st['ams:mylib']){let mine;try{mine=normLibrary(parse(ls.getItem('ams:mylib'),null))}catch{mine=newLibrary()}
    try{lib={merged:mine,...mergeLibrary(mine,parse(st['ams:mylib'],null))}}catch(e){throw Error('Thư viện chuyển động trong gói bị hỏng ('+e.message+') · chưa nạp gì vào máy này')}}
  const db=stores||await idbStores();
  await db.putRecords('models',models);
  await db.putRecords('accessories',accessories);
  if(st['ams-rc9-library'])ls.setItem('ams-rc9-library',JSON.stringify(mergeById(parse(ls.getItem('ams-rc9-library'),[]),parse(st['ams-rc9-library'],[]),'libraryId')));
  if(st['ams-rc10-assets'])ls.setItem('ams-rc10-assets',JSON.stringify(mergeById(parse(ls.getItem('ams-rc10-assets'),[]),parse(st['ams-rc10-assets'],[]),'assetId')));
  // Tư thế / đòn: gộp vào thư viện đang có. Trùng tên khác nội dung thì bản trong gói được đặt tên mới, không mất bên nào.
  if(lib)ls.setItem('ams:mylib',JSON.stringify(lib.merged));
  if(scene&&m.scene?.project)ls.setItem(backupKey,JSON.stringify({...m.scene,savedAt:Date.now()}));
  return {...summarize(m),libraryAdded:lib?.added||0};
}
