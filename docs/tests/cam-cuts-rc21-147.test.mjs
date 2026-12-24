// RC21.147 · Chuyển cam bằng khối: luôn phủ kín cảnh, không có chỗ chuyển thừa, không đụng key của cam nào.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {blocks,cutTo,moveEdge,dropBlock,setBlock,copyCam,removeCam,indexAt,colorOf} from '../cam-cuts.js';
import {liveCamAt,validate,flatCameraKeys} from '../core.js';
import {newProject} from '../library.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const make=()=>{const p=newProject({fps:30,duration:10});p.cameraKeys=[[0,0,15,5,'smooth',0,1,0,31.26],[4,40,15,5,'smooth',0,1,0,31.26]];p.cameraRig={cams:[{id:'cam1',name:'Cam 1',keys:[]},{id:'cam2',name:'Cam 2',keys:[[0,-90,5,4,'smooth',0,1,0,50]]},{id:'cam3',name:'Cam 3',keys:[[0,30,5,2,'smooth',0,1,0,85]]}],cuts:[[0,'cam1']],edit:'cam1'};return p};
const S=p=>blocks(p).map(b=>`${b.id.slice(3)}@${+b.from.toFixed(2)}`).join(' '),ok=p=>{const B=blocks(p);near(B[0].from,0);near(B.at(-1).to,p.duration);for(let i=1;i<B.length;i++){near(B[i].from,B[i-1].to);assert.notEqual(B[i].id,B[i-1].id)}for(const b of B)assert.ok(b.to>b.from);for(let t=0;t<p.duration;t+=.1)assert.equal(liveCamAt(p,t),B[indexAt(B,t)].id);assert.equal(validate(p).errors.length,0)};

test('chuyển tại đầu phát: từ đó tới lần chuyển kế tiếp, các khối khác giữ nguyên',()=>{
 const p=make(),keys=JSON.stringify([p.cameraKeys,p.cameraRig.cams]);assert.equal(cutTo(p,3,'cam2'),true);assert.equal(cutTo(p,6,'cam3'),true);assert.equal(S(p),'1@0 2@3 3@6');cutTo(p,4,'cam1');assert.equal(S(p),'1@0 2@3 1@4 3@6');cutTo(p,3,'cam3');assert.equal(S(p),'1@0 3@3 1@4 3@6','đứng đúng đầu khối thì đổi cả khối');assert.equal(cutTo(p,3.5,'cam3'),false,'đang lên hình rồi thì thôi');ok(p);assert.equal(JSON.stringify([p.cameraKeys,p.cameraRig.cams]),keys,'key của cam không đổi');assert.throws(()=>cutTo(p,1,'cam9'));
});
test('chuyển về đúng cam hai bên thì các khối nhập lại, không để chỗ chuyển thừa',()=>{const p=make();cutTo(p,3,'cam2');cutTo(p,5,'cam1');cutTo(p,3,'cam1');assert.equal(S(p),'1@0');assert.deepEqual(p.cameraRig.cuts,[[0,'cam1']]);cutTo(p,0,'cam2');assert.equal(S(p),'2@0');ok(p)});
test('kéo ranh: không đè qua khối bên cạnh, mỗi khối còn ít nhất một khung',()=>{const p=make();cutTo(p,3,'cam2');cutTo(p,6,'cam3');near(moveEdge(p,1,4.5),4.5);near(moveEdge(p,1,9),6-1/30);near(moveEdge(p,2,0),6);near(moveEdge(p,2,99),10-1/30);near(moveEdge(p,1,-5),1/30);assert.equal(moveEdge(p,0,2),null);assert.equal(blocks(p).length,3);ok(p)});
test('bỏ khối, đổi cam của khối',()=>{const p=make();cutTo(p,3,'cam2');cutTo(p,6,'cam3');dropBlock(p,1);assert.equal(S(p),'1@0 3@6');dropBlock(p,0);assert.equal(S(p),'3@0');assert.equal(dropBlock(p,0),false);cutTo(p,2,'cam1');cutTo(p,4,'cam2');setBlock(p,1,'cam2');assert.equal(S(p),'3@0 2@2','hai khối cùng cam nhập làm một');ok(p)});
test('nhân đôi và xoá cam: cảnh vẫn kín, còn một cam thì về cảnh một camera',()=>{
 const p=make();cutTo(p,3,'cam2');cutTo(p,6,'cam1');const m=copyCam(p,'cam1');assert.equal(m.id,'cam4');assert.deepEqual(m.keys,p.cameraKeys);m.keys[0][1]=99;assert.notEqual(p.cameraKeys[0][1],99);removeCam(p,'cam2');assert.equal(S(p),'1@0');ok(p);
 const q=make();cutTo(q,3,'cam2');removeCam(q,'cam1');assert.equal(q.cameraRig.edit,'cam2');assert.equal(q.cameraKeys[0][8],50);assert.equal(S(q),'2@0');ok(q);removeCam(q,'cam3');assert.equal(q.cameraRig,undefined);assert.equal(validate(q).errors.length,0);assert.equal(blocks(q).length,1);
});
test('project cũ có chỗ chuyển thừa hoặc nằm ngoài cảnh vẫn đọc đúng',()=>{const p=make();p.cameraRig.cuts=[[2,'cam1'],[4,'cam2'],[5,'cam2'],[20,'cam3']];assert.equal(S(p),'1@0 2@4');const before=flatCameraKeys(p).length;cutTo(p,7,'cam3');assert.equal(S(p),'1@0 2@4 3@7');assert.ok(before>0);ok(p);assert.match(colorOf(p,'cam2'),/^#/)});
test('nạp đúng: mục Chuyển cam chỉ ở Camera Studio, phím số không bị chặn, xuất video luôn theo bản dựng',()=>{for(const f of ['index.html','index-webgpu.html'])for(const m of ['cam-cuts.js','cam-ui.js'])assert.ok(src(f).includes(`"./${m}":`));assert.match(src('workspaces.js'),/tmCut/);assert.match(src('engine.js'),/project\.cameraRig&&\(recording\|\|rigProgram\)/);assert.ok(!src('edit-ui.js').includes('camCutRow'))});
