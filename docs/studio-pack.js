// RC21.12 · Gói kho (.zip): gom mọi thứ anh tự tạo để cất lên Google Drive và mở lại ở máy khác.
// Gồm: nhân vật trong kho, bối cảnh / phụ kiện, thư viện chuyển động, cảnh đang làm (bản tự lưu)
// và mọi file 3D đã nhập (model nhân vật kèm khớp đã chỉnh, trang phục, trang sức, file 3D của bối cảnh / phụ kiện).
// Định dạng: zip lưu thẳng (không nén), manifest.json + các file gốc trong models/ và files/.
import {zipStore} from './exporters.js';
import {readZip} from './zip-read.js';
import {dumpStores,putRecords} from './3d/character-models.js';
import {APP_VERSION} from './core.js';

export const PACK_TYPE='ams-studio-pack';
export const PACK_KEYS=['ams-rc9-library','ams-rc10-assets','ams:mylib'];
const backupKey=()=>'ai-motion-studio:'+location.pathname+':backup';
const safeName=id=>String(id).replace(/[^A-Za-z0-9._-]/g,'_');

export async function exportPack(){
  const {models,accessories}=await dumpStores(),files=[],storage={};
  for(const k of PACK_KEYS){const v=localStorage.getItem(k);if(v!=null)storage[k]=v}
  let scene=null;try{scene=JSON.parse(localStorage.getItem(backupKey())||'null')}catch{}
  const entry=async(r,dir)=>{const file=`${dir}/${safeName(r.id)}.${r.ext||'glb'}`;files.push({name:file,data:new Uint8Array(await r.blob.arrayBuffer())});const {blob,...meta}=r;return {...meta,file,bytes:blob.size}};
  const manifest={type:PACK_TYPE,version:1,app:APP_VERSION,created:new Date().toISOString(),storage,scene,
    models:await Promise.all(models.map(r=>entry(r,'models'))),accessories:await Promise.all(accessories.map(r=>entry(r,'files')))};
  files.unshift({name:'manifest.json',data:JSON.stringify(manifest,null,1)});
  const bytes=zipStore(files);
  return {blob:new Blob([bytes],{type:'application/zip'}),manifest,summary:summarize(manifest)};
}

export function summarize(m){
  const n=k=>{try{return JSON.parse(m.storage?.[k]||'[]').length||0}catch{return 0}};
  const assets=(()=>{try{return JSON.parse(m.storage?.['ams-rc10-assets']||'[]')}catch{return []}})();
  return {characters:n('ams-rc9-library'),environments:assets.filter(a=>a.type==='environment').length,props:assets.filter(a=>a.type==='prop').length,
    models:m.models?.length||0,files:m.accessories?.length||0,scene:!!m.scene?.project,bytes:[...(m.models||[]),...(m.accessories||[])].reduce((s,r)=>s+(r.bytes||0),0)};
}

const mergeById=(local,incoming,key)=>{const m=new Map(local.map(x=>[x[key],x]));for(const x of incoming)if(x?.[key])m.set(x[key],x);return [...m.values()]};
const parse=(s,d)=>{try{return JSON.parse(s)??d}catch{return d}};

// Gộp gói vào trình duyệt này: cùng id thì bản trong gói thắng, thứ khác giữ nguyên.
// scene: true → cảnh trong gói thành cảnh tự lưu (mở lại trang để thấy).
export async function importPack(file,{scene=true}={}){
  const zip=await readZip(await file.arrayBuffer()),raw=zip.get('manifest.json');
  if(!raw)throw Error('Không thấy manifest.json · đây không phải gói kho AI Motion Studio');
  const m=JSON.parse(new TextDecoder().decode(raw));
  if(m.type!==PACK_TYPE)throw Error('File không phải gói kho AI Motion Studio');
  const rec=(r,dir)=>{const bytes=zip.get(r.file);if(!bytes)throw Error('Gói thiếu file '+r.file);const {file:_f,bytes:_b,...meta}=r;return {...meta,blob:new Blob([bytes])}};
  await putRecords('models',(m.models||[]).map(r=>rec(r)));
  await putRecords('accessories',(m.accessories||[]).map(r=>rec(r)));
  const st=m.storage||{};
  if(st['ams-rc9-library'])localStorage.setItem('ams-rc9-library',JSON.stringify(mergeById(parse(localStorage.getItem('ams-rc9-library'),[]),parse(st['ams-rc9-library'],[]),'libraryId')));
  if(st['ams-rc10-assets'])localStorage.setItem('ams-rc10-assets',JSON.stringify(mergeById(parse(localStorage.getItem('ams-rc10-assets'),[]),parse(st['ams-rc10-assets'],[]),'assetId')));
  if(st['ams:mylib']&&!localStorage.getItem('ams:mylib'))localStorage.setItem('ams:mylib',st['ams:mylib']);
  if(scene&&m.scene?.project)localStorage.setItem(backupKey(),JSON.stringify({...m.scene,savedAt:Date.now()}));
  return summarize(m);
}
