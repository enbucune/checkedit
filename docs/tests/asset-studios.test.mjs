import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {syncCharacters,template} from '../character-library.js';
import {syncAssets} from '../asset-library.js';
import {newProject,addObject,PROP_SHAPES} from '../library.js';
import {validate} from '../core.js';
const p=newProject({duration:3});
const t=template({name:'Old',bodyScale:1},'character-1');
p.characters=[{...t,id:'A',position:[0,0,0],yaw:0},{id:'B',position:[2,0,0],name:'Unlinked'}];
p.tracks=[{actor:'A',joint:'$root',axis:'x',keys:[[0,0],[2,1]]}];
const tracks=structuredClone(p.tracks);
syncCharacters(p,[{...t,name:'New',bodyScale:1.5}]);
assert.equal(p.characters[0].name,'New');assert.equal(p.characters[0].bodyScale,1.5);assert.equal(p.characters[1].name,'Unlinked');assert.deepEqual(p.tracks,tracks);
for(const shape of ['box','floor','wall','tree','house','rock']){const i=addObject(p,{...PROP_SHAPES[shape],shape});assert.equal(p.objects[i].shape,shape);p.objects[i].assetId=shape}
const a=p.objects[0],orig=a.position.slice();syncAssets(p,[{...a,name:'Edited',size:[2,3,4],position:[9,9,9]}]);assert.equal(a.name,'Edited');assert.deepEqual(a.position,orig);assert.deepEqual(a.size,[2,3,4]);assert.deepEqual(validate(p).errors,[]);
const files=['index.html','index-webgpu.html'].map(f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'));
for(const f of files){assert.match(f,/href="\.\/workspaces\.css/);for(const id of ['characterStudio','assetTabs','assetPicker','assetAdd','libView','libSave'])assert.match(f,new RegExp('id="'+id+'"'));}
const engine=readFileSync(new URL('../engine.js',import.meta.url),'utf8');assert.doesNotMatch(engine,/\.map\((actor|makePropMesh)\)/);assert.match(engine,/load\(q,\{syncLibrary:false\}\)/);
console.log('PASS asset library links, independent tracks, environment shape preservation, both HTML entrypoints and startup regression checks');
