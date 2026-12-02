import assert from 'node:assert/strict';
import fs from 'node:fs';
const spec=JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url),'utf8')).characters[0];
import {newProject,addEquippedProp,equipObject,releaseObject,AUTO_GRIP_FRACTION,handOccupied,applyJoints} from '../library.js';
import {attachAt,validate,propTransform,evalPose,fk,Q} from '../core.js';
for (const shape of Object.keys(AUTO_GRIP_FRACTION)) for (const side of ['L','R']) {
 const p=newProject({duration:4}); p.characters=[structuredClone(spec)]; const a=p.characters[0].id,j=side+'_wrist';
 const i=addEquippedProp(p,shape,a,j,1), h=attachAt(p,i,1);
 assert.equal(attachAt(p,i,.5),null);assert.equal(h.to,a);assert.equal(h.joint,j);
 assert.deepEqual(validate(p).errors,[]);assert.equal(handOccupied(p,a,j,1),i);
 const tf=propTransform(p,i,1), w=fk(evalPose(p,a,1));const local=[(AUTO_GRIP_FRACTION[shape]-.5)*tf.size[0],0,0];
 const off=Q.rot(tf.q,local).map((x,k)=>x+tf.pos[k]);const expected=Q.rot(w.q[j],[0,-.075,-.035]).map((x,k)=>x+w.pos[j][k]);
 assert(Math.hypot(...off.map((x,k)=>x-expected[k]))<.001);
 const count=p.objects.length;assert.throws(()=>addEquippedProp(p,shape,a,j,1));assert.equal(p.objects.length,count);
 applyJoints(p,a,2,{[side+'_shoulder']:[35,0,0]},{ground:false});const next=propTransform(p,i,2);assert(Math.hypot(...next.pos.map((v,k)=>v-tf.pos[k]))>.01);
 const second=addEquippedProp(p,shape,a,(side==='L'?'R':'L')+'_wrist',1);assert.notEqual(i,second);
 releaseObject(p,i,3);assert.equal(attachAt(p,i,3),null);assert.equal(handOccupied(p,a,j,3),-1);assert.deepEqual(validate(p).errors,[]);
}
console.log('PASS quick equip: 17 props × both hands, grip alignment, attachment follows motion, occupied-hand prevention, release and schema');
