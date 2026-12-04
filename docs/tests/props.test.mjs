import assert from 'node:assert/strict';
import fs from 'node:fs';
import {propModel,PROP_MODELS} from '../prop-models.js';
import {PROP_SHAPES,addObject,duplicateObject,grabObject,releaseObject,makeAiBrief,newProject} from '../library.js';
import {migrate,validate,propTransform,attachAt} from '../core.js';
import {makeGLB} from '../exporters.js';
const source=migrate(JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url),'utf8')));
const p=newProject({duration:3});p.characters=[source.characters[0]];p.characters[0]={...p.characters[0],position:[0,0,0]};
const schema=JSON.parse(fs.readFileSync(new URL('../motion-schema.json',import.meta.url),'utf8'));
for(const [i,key] of PROP_MODELS.entries()){const d=PROP_SHAPES[key];assert(d);assert(schema.properties.objects.items.properties.shape.enum.includes(key));let model=propModel(key,d.color);assert(model.length>=(key==='rock'?1:2));let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const m of model){assert(m.positions.length%9===0);assert.equal(m.positions.length,m.normals.length);assert(m.positions.every(Number.isFinite));assert(m.normals.every(Number.isFinite));for(let j=0;j<m.positions.length;j++){let a=j%3;lo[a]=Math.min(lo[a],m.positions[j]);hi[a]=Math.max(hi[a],m.positions[j])}}for(let a=0;a<3;a++){assert(Math.abs(lo[a]+.5)<1e-7);assert(Math.abs(hi[a]-.5)<1e-7)}addObject(p,{...d,name:d.label,shape:key,position:[(i%4-1.5)*1.8,d.size[1]/2+.05,Math.floor(i/4)*1.1-2.2]})}
assert.deepEqual(validate(p).errors,[]);const showcase=structuredClone(p);showcase.cameraKeys=[[0,25,55,10,'smooth',0,0,0,35]];fs.writeFileSync(new URL('../samples/props-showcase.json',import.meta.url),JSON.stringify(showcase,null,2));
let j=duplicateObject(p,0,0);assert.equal(p.objects[j].shape,p.objects[0].shape);grabObject(p,0,p.characters[0].id,'R_wrist',0);assert(attachAt(p,0,0));assert(propTransform(p,0,0).pos.every(Number.isFinite));releaseObject(p,0,1);assert(!attachAt(p,0,2));assert.deepEqual(validate(p).errors,[]);
const glb=makeGLB(p,{t1:0.1});const dv=new DataView(glb.buffer,glb.byteOffset,glb.byteLength),data=JSON.parse(new TextDecoder().decode(glb.slice(20,20+dv.getUint32(12,true))));for(const o of p.objects){let n=data.nodes.find(n=>n.extras?.shape===o.shape);assert(n);assert(data.meshes[n.mesh].primitives.length>=(o.shape==='rock'?1:2))}const b=makeAiBrief(p);assert.equal(b.props[0].shape,p.objects[0].shape);console.log('PASS 20 models: finite geometry, normalized bounds, schema, add/duplicate, attach/release, GLB and AI Brief');
