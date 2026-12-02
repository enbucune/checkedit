// AMS-specific rig, authored from the supplied unrigged mesh. Native rest pose is preserved.
import * as T from 'three';
const alias={hips:'Hips',spine:'Spine',chest:'Spine1',neck:'Neck',head:'Head'};
for(const [s,S] of [['L','Left'],['R','Right']])for(const [a,b] of Object.entries({clavicle:'Shoulder',shoulder:'Arm',elbow:'ForeArm',wrist:'Hand',hip:'UpLeg',knee:'Leg',ankle:'Foot',toe:'ToeBase'}))alias[s+'_'+a]=S+b;
export function createAnimeRig(model){
 const wrap=new T.Group();wrap.add(model);let bones={},native={},rest=[];model.traverse(o=>{if(o.isBone){native[o.name]=o;bones[o.name]=o;if(alias[o.name])bones[alias[o.name]]=o;rest.push([o,o.position.clone(),o.quaternion.clone()])}if(o.isSkinnedMesh)o.frustumCulled=false});
 if(!native.hips||!native.L_wrist||!native.R_ankle||rest.length!==23)throw Error('Thiếu xương Anime Character');
 wrap.updateMatrixWorld(true);const hipRest=native.hips.getWorldPosition(new T.Vector3());
 return {wrap,model,bones,native,rest,hipRest,anime:true};
}
export function applyAnimePose(rig,w){
 const {wrap,native,rest,hipRest}=rig;for(const [b,p,q] of rest){b.position.copy(p);b.quaternion.copy(q)}wrap.updateMatrixWorld(true);
 const hips=native.hips;const target=new T.Vector3().fromArray(w.pos.hips);target.y+=hipRest.y-.94;hips.position.copy(hips.parent.worldToLocal(target));wrap.updateMatrixWorld(true);
 for(const [b] of rest){let n=b.name;let q=w.q[n]||(/_toe$/.test(n)?w.q[n.replace('_toe','_toe2_0')]:null);if(!q)continue;b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().fromArray(q)));b.updateMatrixWorld(true)}
}
