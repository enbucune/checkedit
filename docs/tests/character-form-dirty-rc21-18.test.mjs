import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const w=readFileSync(new URL('../workspaces.js',import.meta.url),'utf8');
const line=name=>w.split('\n').find(l=>l.startsWith('function '+name+'('))||'';

test('form nhân vật: ảnh chụp đủ các trường được lưu',()=>{
  const snap=w.split('\n').find(l=>l.startsWith('const formSnap='));
  for(const f of ["$('libName')","$('libColor')","$('libScale')","$('libDesc')","BODY_FIELDS","draftModel?.id","draftAcc"])assert.ok(snap.includes(f),f);
  assert.match(line('choose'),/fill\(\);formBase=formSnap\(\);/,'chọn nhân vật thì đặt lại mốc so sánh');
  assert.match(w,/if\(formBase\)formBase\.scale=\$\('libScale'\)\.value/,'kho đổi scale từ ngoài không bị coi là chỉnh dở');
});

test('rời nhân vật đang sửa dở thì lưu trước (đổi thẻ, đổi studio, đổi loại tài nguyên, nhân bản)',()=>{
  assert.match(line('choose'),/active!==id&&mode==='character'&&!rigEdit&&\(accSaveTimer\|\|formDirty\(\)\)\)return keepThen\(\(\)=>choose\(id\)\)/);
  assert.match(line('apply'),/\|\|formDirty\(\)\)return keepThen\(\(\)=>apply\(next\)\);window\.ams\.workspaceCanSwitch\(\)/);
  // switchAsset nạp lại form kể cả khi cùng loại (＋ Tạo, xoá) nên luôn phải lưu trước.
  assert.match(line('switchAsset'),/^function switchAsset\(type\)\{if\(rigEdit\)endRigEdit\(\);if\(propBoneEdit\)endPropBoneEdit\(\);if\(accSaveTimer&&mode==='character'&&assetType==='character'\|\|formDirty\(\)\)return keepThen\(\(\)=>switchAsset\(type\)\)/);
  assert.match(w,/\$\('assetDuplicate'\)\.onclick=\(\)=>safe\(\(\)=>afterKeep\(/);
  assert.match(w,/\$\('libNew'\)\.onclick=\(\)=>safe\(\(\)=>afterKeep\(/);
  const keep=line('keepThen');
  assert.match(keep,/clearTimeout\(accSaveTimer\);accSaveTimer=0/);
  assert.match(keep,/then\(save\)/);
  assert.match(keep,/throw e\}\)\.then\(then\)/,'lưu lỗi thì ở lại, không chuyển');
});

test('kho Bối cảnh / Phụ kiện cũng không mất chỉnh sửa dở',()=>{
  const snap=w.split('\n').find(l=>l.startsWith('const formSnap='));
  for(const f of ["$('assetShape')","$('assetUnit')","'assetX','assetY','assetZ'","draftAssetBones"])assert.ok(snap.includes(f),f);
  assert.match(line('chooseAsset'),/^function chooseAsset\(id\)\{if\(assetActive&&assetActive!==id&&formDirty\(\)\)return keepThen\(\(\)=>chooseAsset\(id\)\)/);
  assert.match(line('chooseAsset'),/fillAssets\(\);formBase=formSnap\(\)\}$/);
  assert.match(w,/if\(formDirty\(\)\)await keepThen\(\(\)=>\{\}\);storeAssets\(\[\.\.\.assets,a\]\)/,'nhập file 3D cũng lưu bản đang sửa trước');
  assert.match(line('keepThen'),/assets\.find\(x=>x\.assetId===assetActive\)/);
});
