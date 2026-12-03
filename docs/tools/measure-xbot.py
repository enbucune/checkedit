"""Generate the default AMS rig from the unchanged Xbot GLB (numpy/scipy offline only)."""
import json,struct,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
root=Path(__file__).resolve().parent.parent
blob=(root/'3d/Xbot.glb').read_bytes();n=struct.unpack_from('<I',blob,12)[0];g=json.loads(blob[20:20+n]);bin=blob[28+n:];nodes=g['nodes'];par={c:i for i,o in enumerate(nodes) for c in o.get('children',[])}
def accessor(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']];k={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.frombuffer(bin,dtype=d,count=a['count']*k,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k).copy()
skin=g['skins'][0];ids=skin['joints'];idx={nodes[i]['name'].split(':')[-1]:i for i in ids};inv=accessor(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);bind={i:np.linalg.inv(m) for i,m in zip(ids,inv)}
# Start with original local transforms recovered from the inverse bind matrices, as Skeleton.pose does.
local={}
for i in ids:
 parent=par.get(i);local[i]=np.linalg.inv(bind[parent])@bind[i] if parent in bind else bind[i].copy()
def W(i):return W(par[i])@local[i] if par.get(i) in local else local[i].copy()
def P(k):return W(idx[k])[:3,3]
def Q(k):
 m=W(idx[k])[:3,:3];return Rotation.from_matrix(m/np.linalg.norm(m,axis=0)).as_matrix()
def setw(k,r):
 i=idx[k];m=local[i];s=np.linalg.norm(m[:3,:3],axis=0);p=par.get(i);pr=Q(nodes[p]['name'].split(':')[-1]) if p in local else np.eye(3);m[:3,:3]=(pr.T@r)*s

def unit(v):return v/np.linalg.norm(v)
def basis(a,b):
 x=unit(a);z=unit(np.cross(x,b));return np.stack([x,np.cross(z,x),z],axis=1)
def ort(v,a):return unit(v-a*np.dot(v,a))
def align(k,ch,sl,a,b):
 w=Q(k);setw(k,basis(a,b)@basis(P(ch)-P(k),w@sl).T@w)
D=np.array([0.,-1,0]);F=np.array([0.,0,1]);B=-F
for S in ('Left','Right'):
 up=Q(S+'Arm').T@ort(-D,unit(P(S+'ForeArm')-P(S+'Arm')));palm={k:Q(S+k).T@ort(D,unit(P(S+ch)-P(S+k))) for k,ch in [('ForeArm','Hand'),('Hand','HandMiddle1')]};fwd={k:Q(S+k).T@F for k in ('UpLeg','Leg')};foot=Q(S+'Foot');toe=Q(S+'ToeBase')
 align(S+'Arm',S+'ForeArm',up,D,np.array([1 if S=='Left' else -1,0,0]));align(S+'ForeArm',S+'Hand',palm['ForeArm'],D,B);align(S+'Hand',S+'HandMiddle1',palm['Hand'],D,B);align(S+'UpLeg',S+'Leg',fwd['UpLeg'],D,F);align(S+'Leg',S+'Foot',fwd['Leg'],D,F);setw(S+'Foot',foot);setw(S+'ToeBase',toe)
# Compute actual skinned floor in this neutral pose.
mat=np.array([W(i)@m for i,m in zip(ids,inv)]);verts=[]
for mesh in g['meshes']:
 for prim in mesh['primitives']:
  a=prim['attributes'];v=accessor(a['POSITION']);j=accessor(a['JOINTS_0']);weights=accessor(a['WEIGHTS_0']);vh=np.c_[v,np.ones(len(v))];vv=sum(np.einsum('nij,nj->ni',mat[j[:,k]],vh)*weights[:,k,None] for k in range(4));verts.append(vv[:,:3])
floor=min(v[:,1].min() for v in verts);leg=np.mean([np.linalg.norm(P(s+'UpLeg')-P(s+'Leg'))+np.linalg.norm(P(s+'Leg')-P(s+'Foot')) for s in ('Left','Right')]);scale=.88/leg
# Keep native relative dimensions; uniform normalization only.
points={}; parents={}
def add(n,p,v):points[n]=(np.array(v)-[0,floor,0])*scale;parents[n]=p
for n,p,k in [('hips',None,'Hips'),('spine','hips','Spine'),('chest','spine','Spine1'),('neck','chest','Neck'),('head','neck','Head')]:add(n,p,P(k))
for s,S in [('L','Left'),('R','Right')]:
 for n,p,k in [('clavicle','chest','Shoulder'),('shoulder',s+'_clavicle','Arm'),('elbow',s+'_shoulder','ForeArm')]:add(s+'_'+n,p,P(S+k))
 add(s+'_forearm',s+'_elbow',(P(S+'ForeArm')+P(S+'Hand'))/2);add(s+'_wrist',s+'_forearm',P(S+'Hand'))
 for f,d in enumerate(['Thumb','Index','Middle','Ring','Pinky']):
  p=s+'_wrist'
  for k in range(3):
   name=f'{s}_finger{f}_{k}';add(name,p,P(S+'Hand'+d+str(k+1)));p=name
 for n,p,k in [('hip','hips','UpLeg'),('knee',s+'_hip','Leg'),('ankle',s+'_knee','Foot')]:add(s+'_'+n,p,P(S+k))
 for f in range(5):
  a=f'{s}_toe{f}_0';b=f'{s}_toe{f}_1';# Xbot has one toe chain; lateral control proxies only.
  delta=np.array([(f-2)*.018,0,0]);add(a,s+'_ankle',P(S+'ToeBase')+delta);add(b,a,P(S+'Toe_End')+delta)
rig=[]
for name,p in parents.items():
 o=points[name]-(points[p] if p else np.zeros(3));o[np.abs(o)<1e-5]=0;rig.append([name,p,np.round(o,8).tolist()])
ankle=np.mean([points[s+'_ankle'][1] for s in ['L','R']]);print('floor',floor,'scale',scale,'ankle',ankle,'height',(max(v[:,1].max() for v in verts)-floor)*scale)
(root/'xbot-anatomy.js').write_text('// Generated from Xbot.glb by tools/measure-xbot.py. Do not hand-edit.\nexport const XBOT_SHA256='+json.dumps(hashlib.sha256(blob).hexdigest())+';\nexport const XBOT_ANKLE='+str(round(ankle,8))+';\nexport const XBOT_RIG='+json.dumps(rig,separators=(',',':'))+';\n')
