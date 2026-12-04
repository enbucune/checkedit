import {loadModel,makeCharacterRig,disposeRig,rigKey,scaleRig,tintRig} from './3d/character-models.js';
import {modelId,modelName} from './character-model-id.js';
import {ANIME_PRESETS,ANIME_SOURCE,isAnimeEase} from './anime-curves.js';
import {bodyOffset,bodyShape,estimateHeightM} from './body-proportions.js';
import {readAssets,syncAssets} from './asset-library.js';
import {linkSceneCharacters,syncCharacters} from './character-library.js';
import {metricScene,setFloorCm,floorSize,toMeters,UNITS,UNIT_META,isValidUnit,objectUnit,metersToUnit,unitToMeters,formatScalar,formatDimensions,objectMetrics} from './metric.js';
import {planTouch} from './semantic-motion.js';
import {limb,readGoal,storeGoal,setPrecisionGoal,timelineGroups,groupFrames,transferKeys,comparePoses,scanStrike} from './precision.js';
import {independentEdits,poseEdits,detachActorConstraints} from './independent-keys.js';
import {checkBudget,maxOf,budget} from './work-budget.js';
import {RigWebGPU} from './webgpu-preview.js';
import {blendBridge,collisionAt,sceneCollisionsAt,objectColliders,bakeAvoidance,scanCollisionRange} from './motion-polish.js';
import {WORLD_SPECS} from './studio-production.js';
import {Choreographer,compileChoreography,evaluateChoreographyCode,AI_CHOREO_PROMPT} from './choreography.js';
import {warpRoot,addLivePin,removeLivePin,pinErrors,followCamera} from './target-motion.js';
import {resizeTimeline,lastEvent,walkWaypoints,importPoseFrames} from './capture-motion.js';
import {captureVideo} from './video-mocap.js';
import {retimeScene,extractScene,clipRanges,makeClipPack,sceneState} from './editorial.js';
import {rotateGroup,balanceInfo,bakeBalance,production,addCamera,addShot,compileShots,contactEvents,storyboardTimes} from "./production.js";
import {twoHandGrip,mirrorRange,smoothKeys,autoContacts,offsetPath} from './smart-motion.js';
import {viewportWheel,wheelDistance} from './viewport-wheel.js';
import {propModel} from './prop-models.js';
import {MASKS,captureLayer,composeLayers,validateLayer,editGraphKey,rootAssist} from './animation-tools.js';
import {scopeFrames,removeScopedFrame,writeChannel,snapTime} from './editing.js';
import * as T from 'three';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {APP_VERSION,Q,HAND_PRESETS,presetAngles,presetChannels,isPresetTrack,fingerJoints,sample,migrate,validate,optimize,stringifyProject,actorTracks,footLock,livePinLock,fullReport,RIG,objectName,easeValue,attachAt,fk,solveHinge,evalPose,evalLocal,V,propTransform,jointLimit,cameraLens,sampleCamera,lensToFov,DEFAULT_LENS,OFFSET} from './core.js';
import {makeBVH,makeGLB,makeFlowPack,zipStore,poseKeypoints,drawOpenPose,cameraAt,frameTimes} from './exporters.js';
import {POSES,MOTIONS,listMotions,applyPose,mirrorPose,applyMotion,extractClip,moveKeys,scaleRange,deleteFrames,addNote,makePrompt,runCommands,catalog,inspect,bakeProject,addObject,removeObject,duplicateObject,makeAiBrief,stringifyBrief,grabObject,equipObject,addEquippedProp,AUTO_GRIP_FRACTION,handOccupied,releaseObject,dropObject,snapToHand,propHolds,HOLD_JOINTS,newLibrary,normLibrary,libPut,mergeLibrary,capturePose,useLibMotion,PROP_SHAPES} from './library.js';
const $=id=>document.getElementById(id), rad=Math.PI/180;
let gpuMode=null,gpuGeneration=0,sceneGPU=null,sceneGPUGeneration=0;
const ecoPreview=()=>!recording&&!!document.getElementById('v1Eco')?.checked;
const scene=new T.Scene();scene.background=new T.Color(0x182332);const grid=new T.GridHelper(12,24);scene.add(grid);const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setPixelRatio(1);$('view').append(renderer.domElement);const camera=new T.PerspectiveCamera(42,1,.05,100);
const sphere=new T.SphereGeometry(1,14,10), cylinder=new T.CylinderGeometry(1,1,1,10), cube=new T.BoxGeometry(1,1,1);let project, actors=[], props=[], time=0, playing=false, az=0, recording=false;
function mesh(geo,mat,parent,x,y,z,sx,sy,sz){let m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
function makePropMesh(o,host=scene){let model=propModel(o.shape,o.color);if(!model)return mesh(cube,new T.MeshBasicMaterial({color:o.color||'#64748b'}),host,...o.position,...o.size);let pos=[],norm=[],colors=[];for(let part of model){pos.push(...part.positions);norm.push(...part.normals);let c=new T.Color(part.color);for(let i=0;i<part.positions.length;i+=3)colors.push(c.r,c.g,c.b)}let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));let m=mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),host,...o.position,...o.size);m.userData.visualProp=true;return m;}
function actor(spec,host=scene){let root=new T.Group();host.add(root);root.scale.setScalar(spec.bodyScale||1);root.position.fromArray(spec.position);root.rotation.y=(spec.yaw||0)*rad;let joints={},mat=new T.MeshBasicMaterial({color:spec.color});
 // Subtle alternating tints keep the character identity while distinguishing adjacent digits.
 const digitMats=new Map(), jointMat=new T.MeshBasicMaterial({color:mat.color.clone().lerp(new T.Color(0xffffff),.18)});
 function digitMat(n){let m=n.match(/^[LR]_(finger|toe)(\d+)_\d+$/);if(!m)return null;let key=Number(m[2])%2;if(!digitMats.has(key))digitMats.set(key,new T.MeshBasicMaterial({color:key?mat.color.clone().multiplyScalar(.53):mat.color.clone().lerp(new T.Color(0xffffff),.32)}));return digitMats.get(key)}
 function j(n,p,x,y,z,r=.035){[x,y,z]=bodyOffset(n,OFFSET[n],spec.bodyProportions);let g=new T.Group();g.position.set(x,y,z);p.add(g);joints[n]=g;let dm=digitMat(n);let ball=mesh(sphere,dm||jointMat,g,0,0,0,r,r,r);ball.userData.joint=n;if(p!==root&&!/_(finger|toe)\d+_0$/.test(n)){let v=new T.Vector3(x,y,z),l=v.length();if(l>0){let b=mesh(cylinder,dm||mat,p,x/2,y/2,z/2,r*.7,l,r*.7);b.userData.joint=n;b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())}}return g}let h=j('hips',root,0,.94,0),s=j('spine',h,0,.2,0),c=j('chest',s,0,.23,0),n=j('neck',c,0,.19,0),head=j('head',n,0,.12,0);function shaped(geo,g,n,center,size){let b=bodyShape(n,center,size,spec.bodyProportions);return mesh(geo,mat,g,...b.center,...b.size)}shaped(sphere,head,'head',[0,.06,0],[.11,.14,.10]);shaped(cube,c,'chest',[0,-.08,0],[.32,.25,.15]);for(let side of ['L','R']){let k=side==='L'?1:-1,cl=j(side+'_clavicle',c,k*.12,.08,0),sh=j(side+'_shoulder',cl,k*.08,0,0),el=j(side+'_elbow',sh,0,-.29,0),fo=j(side+'_forearm',el,0,-.13,0),wr=j(side+'_wrist',fo,0,-.13,0);shaped(cube,wr,side+'_wrist',[0,-.045,0],[.09,.10,.035]);for(let f=0;f<5;f++){let p=wr;for(let b=0;b<3;b++)p=j(`${side}_finger${f}_${b}`,p,b===0?(f-2)*.019:0,b===0?-.09:-.025,0,.009)}let th=j(side+'_hip',h,k*.11,0,0),kn=j(side+'_knee',th,0,-.44,0),ft=j(side+'_ankle',kn,0,-.44,0);shaped(cube,ft,side+'_ankle',[0,-.025,.07],[.11,.06,.19]);for(let f=0;f<5;f++){let p=ft;for(let b=0;b<2;b++)p=j(`${side}_toe${f}_${b}`,p,b===0?(f-2)*.02:0,0,b===0?.16:.025,.009)}}return {root,joints,spec}}

// Screen-space object contours: shared mask pass (no added pickable geometry).
const outlinePalette=['#48ddff','#ff9d55','#84ed83','#bf9aff','#ff83c8','#a5c9ff','#f2ed78','#63e7bd','#ffb7a0','#a6a8ff','#d7ec9f','#eb9aff'];
const outlineColor=i=>outlinePalette[i%outlinePalette.length];
const colorRT=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,colorSpace:T.SRGBColorSpace});
const maskRT=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
const maskMaterials=new Map(), maskBackground=new T.Color(0x000000);
let outlineEntries=[], edgeEntries=[];
function maskMaterial(id,flag){let key=id+':'+flag;if(!maskMaterials.has(key))maskMaterials.set(key,new T.ShaderMaterial({uniforms:{code:{value:new T.Vector3((id%256)/255,Math.floor(id/256)/255,flag/255)}},vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 code; void main(){gl_FragColor=vec4(code,1.0);}',toneMapped:false}));return maskMaterials.get(key)}
const quadScene=new T.Scene(), quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const glPalette=outlinePalette.map((hex,i)=>{let c=new T.Color(hex);return `if(n==${i}.0)return vec3(${c.r.toFixed(6)},${c.g.toFixed(6)},${c.b.toFixed(6)});`}).join('\n');
const outlineFX=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{base:{value:colorRT.texture},mask:{value:maskRT.texture},pixel:{value:new T.Vector2(1,1)},showEdges:{value:1},showParts:{value:1}},vertexShader:'varying vec2 vUV; void main(){vUV=uv; gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:`
 varying vec2 vUV; uniform sampler2D base,mask; uniform vec2 pixel; uniform float showEdges; uniform float showParts;
 vec3 readMask(vec2 uv){return floor(texture2D(mask,uv).rgb*255.0+0.5);}
 float ident(vec3 v){return v.g;}
 vec3 accent(float id){float n=mod(id-1.0,${outlinePalette.length}.0); ${glPalette} return vec3(1.0);}
 void main(){vec3 c=readMask(vUV);float id=ident(c);vec3 candidate=c;bool edge=false;bool partEdge=false;bool selectionEdge=false;float flag=0.0;
 // Object ID (green) separates silhouettes. Part ID (red) separates visible joints and phalanges.
 // Draw internal edges one-sided so a 2px finger is not entirely swallowed by outlines.
 for(int y=-2;y<=2;y++){for(int x=-2;x<=2;x++){if(x==0&&y==0)continue;vec3 n=readMask(vUV+vec2(float(x),float(y))*pixel);float ni=ident(n);
 bool different=abs(id-ni)>0.5;bool jointDifferent=abs(c.b-n.b)>0.5;
 if(abs(x)<=1 && abs(y)<=1){
   if(different){edge=true;if(id==0.0&&ni>0.0)candidate=n;}
   if(!different && id>0.0 && c.r>n.r && abs(x)+abs(y)==1)partEdge=true;
 }
 if((different||jointDifferent)&&max(c.b,n.b)>0.0){selectionEdge=true;flag=max(flag,max(c.b,n.b));}
 }}
 vec3 rgb=texture2D(base,vUV).rgb;
 if(partEdge && showParts>0.5)rgb=mix(rgb,vec3(.018,.027,.043),.88);
 // Outside silhouette only: do not paint over small fingers at their outer edges.
 if(edge && showEdges>0.5 && id==0.0 && ident(candidate)>0.0)rgb=candidate.r>=128.0?vec3(.018,.027,.043):accent(ident(candidate));
 if(edge && showEdges>0.5 && id>0.0 && !partEdge){
   // Retain the base color on the visible surface (including 1px-wide fingers).
   rgb=mix(rgb,accent(id),.13);
 }
 if(selectionEdge)rgb=flag>1.5?vec3(1.0,0.12,0.55):vec3(1.0,0.82,0.045);
 gl_FragColor=vec4(rgb,1.0);
 #include <colorspace_fragment>
 }`});
quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),outlineFX));
const boxEdges=new T.EdgesGeometry(cube);
function clearOutlines(){for(let e of edgeEntries){e.line.removeFromParent();e.line.material.dispose()}edgeEntries=[];outlineEntries=[];for(let m of maskMaterials.values())m.dispose();maskMaterials.clear()}
function initOutlines(){let id=0;for(let a of actors){let i=++id,part=0,digit=127;a.root.traverse(o=>{if(o.isMesh){let n=/_(finger|toe)\d+_\d+$/.test(o.userData.joint||'')?++digit:++part;outlineEntries.push({mesh:o,actor:a.spec.id,id:i*256+n,material:o.material})}})}props.forEach((o,index)=>{let i=++id;outlineEntries.push({mesh:o,index,id:i*256+1,material:o.material});if(o.userData.visualProp)return;let line=new T.LineSegments(boxEdges,new T.LineBasicMaterial({color:outlineColor(i-1),transparent:true,opacity:.8,depthTest:true,depthWrite:false}));line.raycast=()=>{};o.add(line);edgeEntries.push({line,index})});renderLegend()}
function renderLegend(){let el=$('legend');el.replaceChildren();let entries=[...actors.map((a,i)=>({label:a.spec.name?`${a.spec.id} · ${a.spec.name}`:a.spec.id,index:i,active:selected?.actor===a.spec.id})),...props.map((o,i)=>({label:objectName(project.objects[i],i),index:actors.length+i,active:selected?.kind==='object'&&selected.index===i}))];for(let e of entries){let row=document.createElement('div'),dot=document.createElement('span'),name=document.createElement('span');row.className='legendRow'+(e.active?' chosen':'');dot.className='swatch';dot.style.background=outlineColor(e.index);name.textContent=e.label;row.append(dot,name);el.append(row)}}
function renderOutlined(){if(ecoPreview()){for(let e of edgeEntries)e.line.visible=false;renderer.setRenderTarget(null);renderer.render(scene,camera);return}let show=$('showOutlines').checked, parts=$('showParts').checked, active=recording?null:selected;for(let e of edgeEntries)e.line.visible=show;
 if(!show&&!parts&&!active){renderer.render(scene,camera);return;}
 renderer.setRenderTarget(colorRT);renderer.render(scene,camera);
 const prevBackground=scene.background;scene.background=maskBackground;grid.visible=false;for(let e of edgeEntries)e.line.visible=false;
 try{for(let e of outlineEntries){let actorSelected=active?.actor!=null&&e.actor===active.actor,objectSelected=active?.kind==='object'&&e.index===active.index;let flag=actorSelected||objectSelected?1:0;if(actorSelected&&active.kind==='joint'&&(e.mesh.userData.joint?e.mesh.userData.joint===active.name:e.mesh.parent===active.g))flag=2;e.mesh.material=maskMaterial(e.id,flag)}renderer.setRenderTarget(maskRT);renderer.render(scene,camera)}finally{for(let e of outlineEntries)e.mesh.material=e.material;for(let e of edgeEntries)e.line.visible=show;grid.visible=true;scene.background=prevBackground;renderer.setRenderTarget(null)}
 outlineFX.uniforms.showEdges.value=show?1:0;outlineFX.uniforms.showParts.value=parts?1:0;renderer.render(quadScene,quadCamera);
}

function load(p,{syncLibrary=true}={}){ikDraftGoals.clear();if(!p||!Array.isArray(p.characters)||!Array.isArray(p.tracks)||!Number.isFinite(p.duration)||p.duration<=0||!Number.isFinite(p.fps)||p.fps<=0)throw Error('JSON không hợp lệ');p=migrate(p);if(syncLibrary)try{syncCharacters(p,JSON.parse(localStorage.getItem("ams-rc9-library")||"[]"));syncAssets(p,readAssets())}catch{}let report=validate(p);if(report.errors.length){showReport(report);throw Error('JSON có '+report.errors.length+' lỗi · xem mục Kiểm tra dữ liệu')}clearOutlines();for(let a of actors){scene.remove(a.root);let mats=new Set();a.root.traverse(o=>{if(o.isMesh)mats.add(o.material)});mats.forEach(m=>m.dispose())}for(let o of props){scene.remove(o);o.material.dispose();if(o.userData.visualProp)o.geometry.dispose()}selected=null;draft.clear();camDraft=null;clipboard=null;$('pastePose').disabled=true;revision++;project=p;grid.scale.set(floorSize(p)[0]/1200,1,floorSize(p)[2]/1200);project.cameraKeys=(p.cameraKeys||[]).sort((a,b)=>a[0]-b[0]);$('duration').value=p.duration;$('quickDuration').value=+p.duration.toFixed(3);$('time').step=1/p.fps;actors=p.characters.map(spec=>actor(spec));props=(p.objects||[]).map(spec=>makePropMesh(spec));initOutlines();$('time').max=p.duration;time=0;playing=false;$('selection').textContent='Camera';$('selection').classList.remove('selected');$('info').textContent=`${actors.length} nhân vật · ${actors.reduce((n,a)=>n+Object.keys(a.joints).length,0)} khớp\n${p.fps} FPS · ${p.duration}s · schema v${p.schemaVersion}`;showReport(report);refreshMarkers();invalidate();}
// v0.12: track -> node bindings are cached (rebuilt only when tracks/actors change).
let bindCache=null;
function bindings(){let tr=project.tracks;if(bindCache&&bindCache.tracks===tr&&bindCache.len===tr.length&&bindCache.actors===actors&&bindCache.revision===revision)return bindCache.list;let byId=new Map(actors.map(a=>[a.spec.id,a])),presets=[],list=[];
 for(let t of tr){let a=byId.get(t.actor);if(!a)continue;if(isPresetTrack(t)){presets.push({preset:t,a});continue}if(t.joint==='$root'){if(['x','y','z','yaw'].includes(t.axis))list.push({t,root:a.root,yaw:t.axis==='yaw'})}else{let g=a.joints[t.joint];if(g&&['x','y','z'].includes(t.axis))list.push({t,g})}}
 bindCache={tracks:tr,len:tr.length,actors,revision,list:[...presets,...list]};return bindCache.list}
function poseTracks(t=time){for(let a of actors){a.root.position.fromArray(a.spec.position);a.root.rotation.set(0,(a.spec.yaw||0)*rad,0);for(let g of Object.values(a.joints))g.rotation.set(0,0,0);}for(let b of bindings()){if(b.preset){let ch=presetChannels(b.preset);for(let k in ch){let [j,ax]=k.split('.'),g=b.a.joints[j];if(g)g.rotation[ax]=sample(ch[k],t)*rad}}else if(b.root){if(b.yaw)b.root.rotation.y=sample(b.t.keys,t)*rad;else b.root.position[b.t.axis]=sample(b.t.keys,t)}else b.g.rotation[b.t.axis]=sample(b.t.keys,t)*rad}}
// v0.12: render on demand (idle = no GPU work), important on Mac M1 8GB.
let dirty=true;const invalidate=()=>{dirty=true};for(let ev of ['pointerdown','pointerup','input','change','keydown','keyup','wheel','click'])window.addEventListener(ev,invalidate,{capture:true,passive:true});window.addEventListener('pointermove',()=>{if(drag||gizmo?.object||dotDrag||railDrag)dirty=true},{passive:true});window.addEventListener('resize',invalidate);document.addEventListener('visibilitychange',invalidate);
// Camera xem (viewCam) tách khỏi camera quay (cameraKeys + camDraft): xoay xem thoải mái, phát/tua không bị kéo về,
// không bao giờ ghi keyframe. Bật "Camera quay" (phím 0) mới chỉnh góc máy thật.
let shotView=false, viewCam=null;
const workspace=()=>document.body.dataset.workspace||'animation';
const workspaceLayer=()=>workspace()==='film'?'c':'m';
const allowsLayer=L=>workspace()!=='character'&&L===workspaceLayer();
// Khoá bộ phận: giữ bàn chân / bàn tay đứng yên trong không gian khi chỉnh cả người (chỉ để chỉnh, không lưu vào JSON).
let editingPinFrame=null;const pins=new Map(), pinGeo=new T.SphereGeometry(.05,16,12);
let ikDraftGoals=new Map();
let selected=null, draft=new Map(), camDraft=null, history=[], future=[], clipboard=null, revision=0;
const canvas=renderer.domElement, ray=new T.Raycaster(), pointer=new T.Vector2();
let objCache=null;function objectTrack(i,axis){let tr=project.tracks;if(!objCache||objCache.tracks!==tr||objCache.len!==tr.length||objCache.revision!==revision){let m=new Map();for(let t of tr)if(t.joint==='$root'&&t.actor.startsWith('@object:')&&!m.has(t.actor+'|'+t.axis))m.set(t.actor+'|'+t.axis,t);objCache={tracks:tr,len:tr.length,revision,m}}return objCache.m.get('@object:'+i+'|'+axis)}
function applyDraft(){for(let [g,v] of draft){g.position.copy(v.p);g.rotation.copy(v.r);g.scale.copy(v.s)}}
function cameraState(t=time){let k=project.cameraKeys;return k.length?[...[1,2,3,5,6,7].map((i,j)=>sampleCamera(k,t,i)),cameraLens(k,t)]:[0,15,5,0,1,0,DEFAULT_LENS]}
function setLens(mm){let f=lensToFov(mm);if(Math.abs(camera.fov-f)>1e-5){camera.fov=f;camera.updateProjectionMatrix()}}
// Camera state: [azimuth°, elevation°, distance, targetX, targetY, targetZ].
// Free navigation changes both position and target; old camera keys remain compatible.
function cameraBasis(state){let a=state[0]*rad,e=state[1]*rad;return {back:[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],right:[Math.cos(a),0,-Math.sin(a)],up:[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)]}}
function cameraPosition(state){return cameraBasis(state).back.map((v,i)=>state[i+3]+v*state[2])}
function translateCamera(state,vector,amount){for(let i=0;i<3;i++)state[i+3]+=vector[i]*amount;return state}
function turnCamera(state,dx,dy,free=false){let eye=free?cameraPosition(state):null;state[0]-=dx*.35;state[1]=Math.max(-89.5,Math.min(89.5,state[1]+dy*.35));if(eye){let {back}=cameraBasis(state);for(let i=0;i<3;i++)state[i+3]=eye[i]-back[i]*state[2]}return state}
function panCamera(state,dx,dy,height){let {right,up}=cameraBasis(state),speed=2*state[2]*Math.tan(camera.fov/2*rad)/Math.max(1,height);translateCamera(state,right,-dx*speed);translateCamera(state,up,dy*speed);return state}
function viewState(){return shotView||recording?(camDraft||cameraState()):(viewCam||(viewCam=[0,15,5,0,1,0,DEFAULT_LENS]))}
function cameraForEdit(){if(!shotView)return viewState();playing=false;if(selected&&$('tool').value==='camera')select(null);return camDraft||(camDraft=cameraState())}
function shotForEdit(){setShotView(true);return cameraForEdit()}
function setCam(st){if(shotView)camDraft=st;else viewCam=st}
function syncSteps(){$('stepMotion')?.classList.toggle('on',!shotView);$('stepCam')?.classList.toggle('on',shotView)}
function setShotView(on){on=workspace()==='film';if(shotView===on)return;shotView=on;syncSteps();if(project)refreshMarkers();{let sc=$('segScope');if(sc?.options.length){if(on)sc.value='@camera';else if(sc.value==='@camera')sc.value='all'}}if(on)playing=false;let b=$('shotViewBtn');if(b)b.classList.toggle('on',on);document.body.classList.toggle('shotview',on);$('status').textContent=on?'🎥 Đang nhìn qua camera quay · chỉnh góc máy sẽ lưu keyframe camera':'Camera xem · xoay thoải mái, không ghi keyframe';invalidate()}
function evaluate(t=time){pose(t);props.forEach((o,i)=>{let spec=project.objects[i];o.position.fromArray(spec.position);o.rotation.set(0,0,0);o.scale.fromArray(spec.size);for(let axis of ['x','y','z'])for(let [prefix,field,m] of [['p','position',1],['r','rotation',rad],['s','scale',1]]){let tr=objectTrack(i,prefix+axis);if(tr)o[field][axis]=sample(tr.keys,t)*m}});}
// v0.13 foot lock: planted feet stay fixed; FK values are kept so K never bakes the IK result.
const fkRot=new Map(),fkRoot=new Map();
function pose(t=time){poseTracks(t);fkRot.clear();fkRoot.clear();for(let a of actors){let e=actorTracks(project,a.spec.id);if(!e.contacts.L&&!e.contacts.R&&!project.livePins?.some(c=>c.actor===a.spec.id))continue;let local={pos:a.root.position.toArray(),yaw:a.root.rotation.y/rad,bodyScale:a.spec.bodyScale||1,bodyProportions:a.spec.bodyProportions,rot:{}};for(let [n,g] of Object.entries(a.joints))local.rot[n]=[g.rotation.x/rad,g.rotation.y/rad,g.rotation.z/rad];let ch={...footLock(project,a.spec.id,t,local),...livePinLock(project,a.spec.id,t,local)};if(a.root.position.distanceToSquared(new T.Vector3(...local.pos))>1e-16){fkRoot.set(a.root,a.root.position.clone());a.root.position.fromArray(local.pos)}for(let j in ch){let g=a.joints[j];fkRot.set(g,g.rotation.clone());g.rotation.set(ch[j][0]*rad,ch[j][1]*rad,ch[j][2]*rad)}}}
function draw(){evaluate();applyDraft();applyPins();if(actors.map(a=>a.spec.id).join(',')!==pinsKey)renderPins();let state=viewState();camera.position.fromArray(cameraPosition(state));camera.lookAt(state[3],state[4],state[5]);setLens(state[6]);camera.updateMatrixWorld(true);if(!gpuPreviewFrame()){if(sceneGPU&&!globalThis.__amsP3D?.on)sceneGPU.canvas.hidden=true;(globalThis.__amsP3D?.on?globalThis.__amsP3D.render():renderOutlined());renderGuides();renderGizmo();renderIKHandles();}$('time').value=time;$('clock').textContent=`${time.toFixed(2)}s / ${project.duration}s`;$('play').textContent=playing?'❚❚ Dừng':'▶ Phát'; $('cursor').style.left=(time/project.duration*100)+'%';updateActiveMarker();}
function resize(){let w=$('view').clientWidth,h=$('view').clientHeight;if(w<1||h<1)return;if(recordSize){renderer.setPixelRatio(1);renderer.setSize(recordSize[0],recordSize[1],false);w=recordSize[0];h=recordSize[1]}else{let ratio=ecoPreview()?0.75:$('detailResolution').checked?Math.max(1,Math.min(1.5,1920/w,1080/h)):1;renderer.setPixelRatio(ratio);renderer.setSize(w,h)}let size=renderer.getDrawingBufferSize(new T.Vector2());colorRT.setSize(size.x,size.y);maskRT.setSize(size.x,size.y);outlineFX.uniforms.pixel.value.set(1/size.x,1/size.y);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate()}$('detailResolution').onchange=resize;new ResizeObserver(resize).observe($('view'));let last=0;function tick(now){requestAnimationFrame(tick);if(!project)return;let cap=Number(document.getElementById('v1PreviewFPS')?.value)||60;if(playing&&!recording&&last&&now-last<1000/cap-1)return;let dt=Math.min(.1,(now-(last||now))/1000);last=now;if(!(playing||recording||held.size||dirty))return;dirty=false;navigateKeyboard(dt);if(playing){time+=dt*(recording?1:Number($('speed').value));if(!recording&&$('loopSel').checked){let ts=selTimes();if(ts.length>1&&time>=ts.at(-1))time=ts[0]}if(time>=project.duration){time=recording?project.duration:0;if(recording){playing=false;rec.stop()}}}draw()}requestAnimationFrame(tick);function save(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}$('download').onclick=()=>{save(new Blob([stringifyProject(project)],{type:'application/json'}),'project.json');$('status').textContent='Đã lưu nguyên JSON · giữ mọi key độc lập'};$('upload').onchange=async e=>{try{load(JSON.parse(await e.target.files[0].text()));history=[];future=[];autoSave()}catch(err){$('status').textContent=err.message}};let rec;$('record').onclick=()=>{if(recording)return;try{let mime=['video/webm;codecs=vp9','video/webm','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw Error('Trình duyệt không hỗ trợ ghi video');recordSize=VIDEO_SIZES[$('videoSize').value]||null;resize();rec=new MediaRecorder(renderer.domElement.captureStream(project.fps),{mimeType:mime});let chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};rec.onstop=()=>{recording=false;$('detailResolution').disabled=false;recordSize=null;resize();if($('withPrompt').checked)save(new Blob([makePrompt(project,{aspect:aspectLabel()})],{type:'text/plain'}),'prompt.txt');save(new Blob(chunks,{type:mime}),mime.includes('mp4')?'preview.mp4':'preview.webm');$('status').textContent='Đã xuất video'};held.clear();clearPins();draft.clear();camDraft=null;time=0;recording=true;$('detailResolution').disabled=true;playing=true;rec.start();$('status').textContent='Đang ghi video theo thời gian thực'}catch(e){recording=false;recordSize=null;resize();$('detailResolution').disabled=false;$('status').textContent=e.message}}; 
function seek(t){if(!project||!Number.isFinite(t))return;ikDraftGoals.clear();let next=Math.max(0,Math.min(project.duration,t));if(frameOf(next)!==frameOf(time))clearPins();time=next;playing=false;draft.clear();camDraft=null;draw();refreshMarkers()}
$('exactSeek').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(e.target.value!=='')seek(Number(e.target.value));e.target.blur()}};
function snapshot(){revision++;history.push(JSON.stringify({...project,__workspaceHistory:workspace()}));let bytes=history.reduce((n,s)=>n+s.length*2,0);while(history.length>1&&(history.length>30||bytes>96*1024*1024)){bytes-=history.shift().length*2}future=[]}
let commitPrior=0;
function trackDefault(actor,joint,axis){if(actor.startsWith('@object:')){let o=project.objects[Number(actor.slice(8))],i='xyz'.indexOf(axis[1]);return axis[0]==='p'?o.position[i]:axis[0]==='s'?o.size[i]:0}let a=actors.find(a=>a.spec.id===actor);if(joint==='$root')return axis==='yaw'?(a.spec.yaw||0):a.spec.position['xyz'.indexOf(axis)];return 0}
let pendingPoseEdits=null;
function put(actor,joint,axis,v){const e={actor,joint,axis,value:v,ease:easeChoice()};if(pendingPoseEdits)pendingPoseEdits.push(e);else project.tracks=independentEdits(project,time,[e]).tracks}

function select(s){if(workspace()==='film')s=null;selected=s;$('selection').textContent=s?.label||'Camera';$('selection').classList.toggle('selected',!!s);renderLegend();refreshMarkers()}
// One shared timeline. Sparse tracks preserve all existing motion markers on isolated manual edits.
const frameOf=t=>Math.round(t*project.fps);
const atFrame=(a,b)=>frameOf(a)===frameOf(b);
let markerButtons=new Map(), markerOptions=new Map(), markerFrames={m:new Set(),c:new Set()};
// Hai lớp key tách riêng: 'm' = chuyển động (nhân vật + vật thể/bối cảnh), 'c' = camera quay.
const LAYER_NAME={m:'chuyển động',c:'camera'},LAYER_LIB={m:'motion',c:'camera'};
function keyTimes(layer){let times=new Set();if(layer!=='c')for(let tr of project.tracks)for(let k of tr.keys)times.add(k[0]);if(layer!=='m')for(let k of project.cameraKeys)times.add(k[0]);return [...times].sort((x,y)=>x-y)}
function activeLayer(){return workspaceLayer()}
function updateActiveMarker(){if(!project)return;let f=frameOf(time),on=['m','c'].map(l=>markerButtons.get(l+f)).filter(Boolean),last=updateActiveMarker.last||[];if(on.length!==last.length||on.some((b,i)=>b!==last[i])){last.forEach(b=>b.classList.remove('active'));on.forEach(b=>b.classList.add('active'));updateActiveMarker.last=on;let o=markerOptions.get(f);$('markers').value=o?.value??''}let L=activeLayer();$('delKey').disabled=recording||!markerFrames[L].has(f);$('delKey').title=`Xoá TẤT CẢ key ${LAYER_NAME[L]} tại mốc này (Shift+Delete)`;$('allKey').disabled=recording;$('camKey').disabled=recording}
function refreshMarkers(){if(!project)return;let allTimes={m:keyTimes('m'),c:keyTimes('c')};markerFrames={m:new Set(allTimes.m.map(frameOf)),c:new Set(allTimes.c.map(frameOf))};let display={};for(let L of ['m','c']){let a=allTimes[L],step=Math.max(1,Math.ceil(a.length/1200));display[L]=a.filter((t,i)=>i%step===0||i===a.length-1||frameOf(t)===frameOf(time))}let dense=document.getElementById('v1Density');if(dense)dense.textContent=`${markerFrames.m.size+markerFrames.c.size} mốc · ${display.m.length+display.c.length} dấu hiển thị (mốc thật giữ nguyên; J/L duyệt tất cả).`;markerButtons.clear();markerOptions.clear();$('dots').replaceChildren();$('markers').replaceChildren();
 for(let L of [workspaceLayer()])for(let t of display[L]){let f=frameOf(t);if(markerButtons.has(L+f))continue;let b=document.createElement('button'),nm=L==='c'?'Key camera ':'Key chuyển động ';b.className='dot own '+(L==='c'?'cam':'motion');b.style.left=Math.min(100,t/project.duration*100)+'%';b.title=nm+t.toFixed(2)+'s · Chuột phải để xoá';b.setAttribute('aria-label',nm+t.toFixed(2)+' giây');b.onclick=e=>{if(dotDragged){dotDragged=false;return}if(e.shiftKey){toggleSel(L,f);return}seek(t)};b.onpointerdown=e=>dotDown(e,L,f);if(selLayer===L&&selFrames.has(f))b.classList.add('sel');b.oncontextmenu=e=>{e.preventDefault();deleteKey(t,L)};$('dots').append(b);markerButtons.set(L+f,b)}
 let all=new Map();for(let L of [workspaceLayer()])for(let t of display[L]){let f=frameOf(t),e=all.get(f)||{t,ls:new Set()};e.ls.add(L);all.set(f,e)}
 for(let [f,{t,ls}] of [...all].sort((a,b)=>a[0]-b[0])){let o=document.createElement('option');o.value=t;o.textContent=t.toFixed(2)+'s'+(ls.has('m')?' ◆':'')+(ls.has('c')?' 🎥':'');$('markers').append(o);markerOptions.set(f,o)}
 updateActiveMarker.last=null;updateActiveMarker();renderNotes();updateSelInfo()}
function deleteKey(t=time,L=activeLayer()){if(!project||recording||!allowsLayer(L))return;if(!keyTimes(L).some(k=>atFrame(k,t))){$('status').textContent=`Không có key ${LAYER_NAME[L]} tại mốc này`;return}snapshot();if(L==='m'){for(let tr of project.tracks)tr.keys=tr.keys.filter(k=>!atFrame(k[0],t));project.tracks=project.tracks.filter(tr=>tr.keys.length)}else project.cameraKeys=project.cameraKeys.filter(k=>!atFrame(k[0],t));seek(t);autoSave();$('status').textContent=`Đã xoá key ${LAYER_NAME[L]} tại ${t.toFixed(2)}s · Có thể hoàn tác`}
function saveCamera(){if(!allowsLayer('c'))return;let t=Math.min(project.duration,Math.round(time*project.fps)/project.fps),[a,e,d,x,y,z,lens]=camDraft||cameraState();if(!project.cameraKeys.length&&frameOf(t)>0){project.cameraKeys.push([0,0,15,5,'hold',0,1,0]);if(frameOf(commitPrior)>0)project.cameraKeys.push([commitPrior,0,15,5,'hold',0,1,0])}project.cameraKeys=project.cameraKeys.filter(k=>!atFrame(k[0],t));project.cameraKeys.push([t,a,e,d,easeChoice(),x,y,z,+(lens??DEFAULT_LENS).toFixed(2)]);project.cameraKeys.sort((a,b)=>a[0]-b[0])}
function saveNode(s){let g=s.g;if(s.kind==='joint'){let src=fkRot.has(g)&&!draft.has(g)?fkRot.get(g):g.rotation;for(let axis of ['x','y','z'])put(s.actor,s.name,axis,src[axis]/rad)}else if(s.kind==='actor'){let src=fkRoot.has(g)&&!draft.has(g)?fkRoot.get(g):g.position;for(let axis of ['x','y','z'])put(s.actor,'$root',axis,src[axis]);put(s.actor,'$root','yaw',g.rotation.y/rad)}else{for(let axis of ['x','y','z'])for(let [prefix,field,m] of [['p','position',1],['r','rotation',1/rad],['s','scale',1]])put('@object:'+s.index,'$root',prefix+axis,g[field][axis]*m)}}
// which: 'm' = chỉ key chuyển động (nhân vật + vật thể), 'c' = chỉ key camera, bỏ trống = lưu phần vừa chỉnh
// (tư thế/vật thể → key chuyển động, góc máy → key camera; chưa chỉnh gì thì theo lớp đang làm: camera quay → camera).
function nodeSelections(){return [...actors.flatMap(a=>[{kind:'actor',actor:a.spec.id,g:a.root},...Object.entries(a.joints).map(([name,g])=>({kind:'joint',actor:a.spec.id,name,g}))]),...props.map((g,index)=>({kind:'object',index,g}))]}
function commit(which){if(!project||recording||document.body.dataset.workspace==='character')return;if(workspace()==='film'){if(which&&which!=='c')return;which='c'}if(workspace()==='animation'&&which==='c')return;let doM,doC,mode=which||'auto';
 if(workspace()==='animation'&&!which&&camDraft)camDraft=null;if(mode==='m'||mode==='selected'||mode==='changed'){doM=true;doC=false}else if(mode==='c'){doM=false;doC=true}else{doM=draft.size>0;doC=!!camDraft;if(!doM&&!doC){doC=activeLayer()==='c';doM=!doC;mode='selected'}else mode='changed'}
 if(doM&&mode==='selected'&&!selected){$('status').textContent='Chọn nhân vật, khớp hoặc vật thể trước · Key toàn cảnh vẫn ở nút ◆';return}
 playing=false;time=Math.min(project.duration,Math.max(0,time));draw();
 let nodes=nodeSelections(),targets=doM?nodes.filter(n=>mode==='m'||(mode==='changed'?draft.has(n.g):selected.kind==='actor'?n.actor===selected.actor:n.g===selected.g||(selected.actor&&n.actor===selected.actor&&draft.has(n.g)))):[];
 // Full actor / scene snapshots retain compact hand presets unless a finger was edited explicitly.
 if(mode==='m'||(mode==='selected'&&selected?.kind==='actor'))targets=targets.filter(n=>{let f=/^([LR])_finger/.exec(n.name||'');return !f||draft.has(n.g)||!presetHands(n.actor).has(f[1])||project.tracks.some(t=>t.actor===n.actor&&t.joint===n.name)});
 if(!targets.length&&!doC){$('status').textContent='Không có thay đổi để lưu';return}
 let result=null;try{if(doM){pendingPoseEdits=[];for(let n of targets)saveNode(n);result=independentEdits(project,time,pendingPoseEdits,easeChoice())}}catch(e){$('status').textContent=e.message;return false}finally{pendingPoseEdits=null}
 snapshot();let prior=L=>keyTimes(L).filter(k=>frameOf(k)<frameOf(time)).at(-1)||0;
 if(doM){project.tracks=result.tracks;for(let g of ikDraftGoals.values())if(targets.some(n=>n.actor===g.actor)){project.studio=storeGoal(project,g.actor,g.joint,time,g).studio}for(let n of targets)draft.delete(n.g)}
 if(doC){commitPrior=prior('c');saveCamera();camDraft=null}
 let keepDraft=new Map(draft),keepCam=camDraft;seek(snapTime(project,time));draft.clear();keepDraft.forEach((v,g)=>draft.set(g,v));camDraft=keepCam;if(keepDraft.size||keepCam)draw();autoSave();
 $('status').textContent=`Đã lưu ${targets.length?targets.length+' bộ phận':''}${targets.length&&doC?' + ':''}${doC?'camera':''} · ${time.toFixed(2)}s`+(keepDraft.size||keepCam?' · còn chỉnh sửa chưa lưu':'')+(result?' · các key khác giữ nguyên (FK)':'');return true;
}
function pick(e){let hit=pickRay(e),r=canvas.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,best=null,bd=Infinity,v=new T.Vector3();for(let a of actors)for(let [name,g] of Object.entries(a.joints)){g.getWorldPosition(v).project(camera);if(v.z>1||v.z<-1)continue;let d=Math.hypot((v.x+1)/2*r.width-mx,(1-v.y)/2*r.height-my);if(d<bd){bd=d;best={a,name,g}}}
 if(best&&bd<=(hit?10:18)&&hit?.kind!=='object')return {kind:'joint',actor:best.a.spec.id,name:best.name,g:best.g,label:best.a.spec.id+' / '+best.name};return hit}
function pickRay(e){let r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);let hits=ray.intersectObjects([...actors.map(a=>a.root),...props],true);if(!hits.length)return null;let o=hits[0].object;for(let i=0;i<props.length;i++)if(o===props[i])return {kind:'object',index:i,g:o,label:objectName(project.objects[i],i)};for(let a of actors){let hitName=o.userData.joint,hitJoint=a.joints[hitName];if(hitJoint){for(let g=o;g;g=g.parent)if(g===a.root)return {kind:'joint',actor:a.spec.id,name:hitName,g:hitJoint,label:a.spec.id+' / '+hitName}}for(let g=o;g;g=g.parent){if(g===a.root)return {kind:'actor',actor:a.spec.id,g,label:a.spec.id};for(let [name,j] of Object.entries(a.joints))if(g===j)return {kind:'joint',actor:a.spec.id,name,g,label:a.spec.id+' / '+name}}}return null}
let drag=null;// RC20.1 — Co giãn nhân vật = đổi bodyScale của mẫu nhân vật trong kho (mọi instance cùng libraryId).
// Kéo dọc / phím mũi tên xem trước ngay; thả chuột mới ghi. Undo/redo khôi phục cả giá trị trong kho.
const LIB_KEY='ams-rc9-library',XBOT_HEIGHT_CM=179.2;
let scaleDraft=null;
function readLib(){try{return JSON.parse(localStorage.getItem(LIB_KEY)||'[]')}catch{return []}}
function writeLibScale(map){let list=readLib(),hit=false;for(let a of list)if(Object.hasOwn(map,a.libraryId)&&Number.isFinite(map[a.libraryId])){a.bodyScale=map[a.libraryId];hit=true}if(!hit)return;localStorage.setItem(LIB_KEY,JSON.stringify(list));window.dispatchEvent(new CustomEvent('ams-library-changed'))}
function scaleGroup(id){let c=project.characters.find(c=>c.id===id);if(!c)return [];return project.characters.filter(x=>c.libraryId?x.libraryId===c.libraryId:x.id===id)}
const clampScale=v=>Math.round(Math.min(20,Math.max(.05,v))*100)/100;
function sayScale(id,v,base){let n=scaleGroup(id).length;$('status').textContent=`${id} · cao ≈ ${Math.round(XBOT_HEIGHT_CM*v)} cm · scale ${v.toFixed(2)}${base!==undefined&&v!==base?' (trước: '+base.toFixed(2)+')':''}${n>1?' · áp dụng cho '+n+' nhân vật cùng mẫu':''}`}
function previewActorScale(id,factor){if(!project||recording||exporting)return;let c=project.characters.find(c=>c.id===id);if(!c)return;if(!scaleDraft||scaleDraft.actor!==id)scaleDraft={actor:id,base:c.bodyScale||1,value:c.bodyScale||1};scaleDraft.value=clampScale(scaleDraft.value*factor);let v=scaleDraft.value;for(let x of scaleGroup(id)){x.bodyScale=v;let a=actors.find(a=>a.spec.id===x.id);if(a){a.spec.bodyScale=v;a.root.scale.setScalar(v)}}pose(time);invalidate();sayScale(id,v,scaleDraft.base)}
function commitActorScale(){let d=scaleDraft;scaleDraft=null;if(!d||!project)return;let group=scaleGroup(d.actor);if(d.value===d.base){for(let x of group)x.bodyScale=d.base;return}let lib=project.characters.find(c=>c.id===d.actor)?.libraryId;for(let x of group)x.bodyScale=d.base;snapshot();if(lib){let h=JSON.parse(history.at(-1));h.__libraryScale={[lib]:d.base};history[history.length-1]=JSON.stringify(h)}for(let x of group)x.bodyScale=d.value;let errors=validate(project).errors;if(errors.length){for(let x of group)x.bodyScale=d.base;history.pop();rebuildScene();$('status').textContent=errors[0];return}if(lib)writeLibScale({[lib]:d.value});rebuildScene();pickJoint(d.actor,'$root');autoSave();invalidate();sayScale(d.actor,d.value,d.base)}
canvas.style.touchAction='none';canvas.oncontextmenu=e=>e.preventDefault();canvas.onpointerdown=e=>{if(!project||recording)return;if(gizmo.object&&gizmo.axis)return;e.preventDefault();document.activeElement?.blur?.();let mode=$('tool').value;if(shotView||mode!=='camera')playing=false;if(mode!=='camera'&&e.button===0){let s=pick(e);if(s){if(mode==='ik')s=ikSelection(s);if((mode==='move'||mode==='scale')&&s.kind==='joint'){let a=actors.find(a=>a.spec.id===s.actor);s={kind:'actor',actor:s.actor,g:a.root,label:s.actor}}select(s)}else select(null)}else if(mode==='camera')select(null);drag={x:e.clientX,y:e.clientY,cam:mode==='camera'||e.button!==0||!selected,pan:e.button===2||e.button===1||e.shiftKey||$('cameraMode').value==='pan'};if(mode==='ik'&&!drag.cam&&selected){drag.ik=beginIK(selected,e)||beginBodyIK(selected,e);if(!drag.ik){$('status').textContent='IK: chọn tay, chân, khuỷu, gối, hông, cột sống, cổ, đầu hoặc vai';drag=null;return}}canvas.setPointerCapture(e.pointerId)};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;commitActorScale()};
canvas.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(drag.cam){let state=cameraForEdit();if(drag.pan)panCamera(state,dx,dy,canvas.clientHeight);else turnCamera(state,dx,dy,$('cameraMode').value==='fly');invalidate()}else if(drag.ik){moveIK(drag.ik,e);invalidate()}else if(selected){let g=selected.g,mode=$('tool').value;if(mode==='move'){let v=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(dx*.008).addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),-dy*.008);g.position.add(v)}else if(mode==='scale'&&selected.kind==='object'){g.scale.multiplyScalar(Math.exp(-dy*.01))}else if(mode==='scale'){if(selected.actor)previewActorScale(selected.actor,Math.exp(-dy*.004));return}else{let axis=$('axis').value;if(selected.kind==='actor')axis='y';g.rotation[axis]+=(dx-dy)*.012;clampJoint(g)}draft.set(g,{p:g.position.clone(),r:g.rotation.clone(),s:g.scale.clone()})}};
// One wheel handler in every viewport mode: no legacy trackpad interception.
$('view').addEventListener('wheel',e=>{if(!project||recording)return;e.preventDefault();let state=cameraForEdit(),w=viewportWheel(e,canvas.clientHeight);if(w.action==='pan')panCamera(state,w.dx,w.dy,canvas.clientHeight);else if(w.action==='orbit')turnCamera(state,w.dx,w.dy,$('cameraMode').value==='fly');else state[2]=wheelDistance(state[2],w.dy);invalidate()},{passive:false});
const held=new Set(),navKeys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
function editingText(e){let el=e.target;return el?.isContentEditable||el?.matches?.('textarea,select,input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=file])')}
function togglePlay(){if(!project||recording)return;ikDraftGoals.clear();held.clear();clearPins();draft.clear();camDraft=null;playing=!playing;if(playing&&time>=project.duration)time=0;draw()}
// Shortcuts share the same actions as the visible controls.
function setTool(mode){if(document.body.dataset.workspace==='film')mode='camera';$('tool').value=mode;$('tool').onchange();$('status').textContent='Chế độ: '+$('tool').selectedOptions[0].textContent}
function setAxis(axis){$('axis').value=axis;$('status').textContent='Trục '+axis.toUpperCase()}
function jumpKey(direction){let f=frameOf(time),ks=keyTimes(activeLayer());let t=direction<0?ks.slice().reverse().find(k=>frameOf(k)<f):ks.find(k=>frameOf(k)>f);if(t!==undefined)seek(t);else $('status').textContent='Không còn keyframe theo hướng này'}
function nudgeSelected(direction,large){if(!selected)return;let g=selected.g,mode=$('tool').value,axis=$('axis').value;playing=false;if(mode==='rotate'){if(selected.kind==='actor')axis='y';g.rotation[axis]+=direction*(large?15:2)*rad;clampJoint(g)}else if(mode==='move'){if(selected.kind==='joint'){let a=actors.find(a=>a.spec.id===selected.actor);g=a.root;select({kind:'actor',actor:a.spec.id,g,label:a.spec.id})}g.position[axis]+=direction*(large?.1:.01)}else if(mode==='scale'&&selected.kind==='object'){g.scale[axis]=Math.max(.001,g.scale[axis]*Math.exp(direction*(large?.1:.02)))}else if(mode==='scale'&&selected.actor){previewActorScale(selected.actor,Math.exp(direction*(large?.1:.02)));commitActorScale();return}else return;draft.set(g,{p:g.position.clone(),r:g.rotation.clone(),s:g.scale.clone()});draw()}
window.addEventListener('keydown',e=>{
 if(!project||recording||editingText(e)||e.altKey)return;
 let c=e.code,mod=e.ctrlKey||e.metaKey;
 if(mod){if(c==='KeyC'||c==='KeyV'){e.preventDefault();if(!e.repeat)(c==='KeyC'?copyPose:pastePose)();return}if(c==='KeyZ'||c==='KeyY'){e.preventDefault();if(!e.repeat)(c==='KeyY'||e.shiftKey?$('redo'):$('undo')).click()}return}
 const tools={Digit1:'camera',Digit2:'rotate',Digit3:'move',Digit4:'scale',Digit8:'ik'},axes={KeyX:'x',KeyY:'y',KeyZ:'z'},modes={Digit5:'orbit',Digit6:'pan',Digit7:'fly'};
 if(tools[c]||axes[c]||modes[c]){e.preventDefault();if(e.repeat)return;if(tools[c])setTool(tools[c]);else if(axes[c])setAxis(axes[c]);else{$('cameraMode').value=modes[c];$('cameraMode').onchange()}return}
 if(c==='KeyO'){e.preventDefault();if(!e.repeat)(e.shiftKey?clearPins():togglePinSelected());return}
 if(c==='Digit0'||c==='Numpad0'){e.preventDefault();if(!e.repeat)setShotView(!shotView);return}
 if(c==='Space'||e.key===' '){e.preventDefault();if(!e.repeat)togglePlay();return}
 if(c==='Delete'||c==='Backspace'){e.preventDefault();if(workspace()==='film'){if(!e.repeat)selFrames.size?deleteSelection():deleteKey();return}if(!e.repeat){if(e.shiftKey)selFrames.size?deleteSelection():deleteKey();else $('scopeDelete').click()}return}
 if(['KeyC','KeyV','KeyG','KeyT'].includes(c)){e.preventDefault();if(!e.repeat){if(c==='KeyC')copyPose();if(c==='KeyV')pastePose();if(c==='KeyG')$('ghost').checked=!$('ghost').checked;if(c==='KeyT')$('trail').checked=!$('trail').checked;}return}
 if(c==='KeyK'){e.preventDefault();if(!e.repeat)commit();return}
 if(c==='KeyJ'||c==='KeyL'){e.preventDefault();if(!e.repeat)jumpKey(c==='KeyJ'?-1:1);return}
 if(c==='Comma'||c==='Period'){e.preventDefault();seek(time+(c==='Comma'?-1:1)*(e.shiftKey?1:1/project.fps));return}
 if(c==='Home'||c==='End'){e.preventDefault();seek(c==='Home'?0:project.duration);return}
 if(c==='KeyH'){e.preventDefault();if(!e.repeat)$('homeCamera').click();return}
 if(c==='Escape'){e.preventDefault();select(null);held.clear();if(selFrames.size){selFrames.clear();refreshMarkers()}return}
 if(c==='KeyP'||c==='KeyM'||c==='KeyN'){e.preventDefault();if(!e.repeat)(c==='KeyP'?doApplyPose:c==='KeyM'?doMirror:doNote)();return}
 if($('tool').value!=='camera'){if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(c)){e.preventDefault();nudgeSelected(c==='ArrowLeft'||c==='ArrowDown'?-1:1,e.shiftKey)}return}
 if(!navKeys.has(c))return;if(!c.startsWith('Shift'))e.preventDefault();held.add(c)
});
window.addEventListener('keyup',e=>held.delete(e.code));window.addEventListener('blur',()=>held.clear());document.addEventListener('visibilitychange',()=>held.clear());
function navigateKeyboard(dt){if(!project||recording||$('tool').value!=='camera'||!held.size)return;let n=(a,b)=>Number(held.has(a))-Number(held.has(b)),x=n('KeyD','KeyA')+n('ArrowRight','ArrowLeft'),y=n('KeyE','KeyQ'),z=n('KeyS','KeyW'),screenY=n('ArrowUp','ArrowDown');if(!(x||y||z||screenY))return;let state=cameraForEdit(),{right,up,back}=cameraBasis(state),speed=Math.max(.5,state[2]*.6)*dt*(held.has('ShiftLeft')||held.has('ShiftRight')?3:1);let v=right.map((r,i)=>r*x+back[i]*z+up[i]*screenY+(i===1?y:0)),len=Math.hypot(...v);if(len)translateCamera(state,v,speed/Math.max(1,len))}
$('cameraMode').onchange=()=>{ $('tool').value='camera';select(null);held.clear();$('navHint').textContent=({orbit:'Kéo trái để xoay quanh điểm nhìn. Kéo phải hoặc Shift + kéo để dịch điểm nhìn. Lăn chuột để zoom.',pan:'Kéo trái để dịch camera ngang/dọc. Lăn chuột để zoom. Đổi sang Xoay quanh điểm để xoay.',fly:'Kéo trái để đổi hướng nhìn tại vị trí hiện tại. WASD để đi tới/lùi/trái/phải, Q/E xuống/lên, lăn chuột để zoom.'})[$('cameraMode').value];$('cameraMode').blur()};
$('axis').onchange=()=> $('axis').blur();$('ease').onchange=()=> $('ease').blur();
$('clearPins').onclick=e=>{clearPins();e.currentTarget.blur()};
$('shotViewBtn')?.addEventListener('click',e=>{setShotView(!shotView);e.currentTarget.blur()});
$('homeCamera').onclick=()=>{if(!project||recording)return;let st=cameraForEdit();setCam([0,15,5,0,1,0,st[6]??DEFAULT_LENS]);draw()};
$('play').onclick=togglePlay;$('reset').onclick=()=>seek(0);$('time').oninput=()=>seek(+$('time').value);$('go').onclick=()=>seek(+$('seek').value);$('markers').onchange=()=>{if($('markers').value!=='')seek(+$('markers').value);$('markers').blur()};$('allKey').onclick=()=>commit('m');$('camKey').onclick=()=>commit('c');$('stepMotion').onclick=e=>{setShotView(false);e.currentTarget.blur()};$('stepCam').onclick=e=>{setShotView(true);e.currentTarget.blur()};syncSteps();$('tool').onchange=()=>{held.clear();if($('tool').value==='camera')select(null);$('tool').blur()};
$('delKey').onclick=()=>deleteKey();
function restore(from,to){if(!from.length)return;let candidate=JSON.parse(from.at(-1));if(candidate.__workspaceHistory!==workspace()){$('status').textContent='Hoàn tác tại Studio đã tạo thay đổi gần nhất';return}delete candidate.__workspaceHistory;let libScale=candidate.__libraryScale;delete candidate.__libraryScale;let t=time,old=selected&&{kind:selected.kind,actor:selected.actor,name:selected.name,index:selected.index},entry={...project,__workspaceHistory:workspace()};if(libScale){let lib=readLib();entry.__libraryScale=Object.fromEntries(Object.keys(libScale).map(k=>[k,lib.find(a=>a.libraryId===k)?.bodyScale]));writeLibScale(libScale)}to.push(JSON.stringify(entry));from.pop();load(candidate);seek(t);if(old?.actor&&actors.some(a=>a.spec.id===old.actor))pickJoint(old.actor,old.name||'$root');else if(old?.kind==='object'&&props[old.index])selectObjIndex(old.index);autoSave()}$('undo').onclick=()=>restore(history,future);$('redo').onclick=()=>restore(future,history);
$('setDuration').onclick=()=>{let d=+$('duration').value,max=lastEvent(project);if(d>=max&&d>=1){snapshot();project.duration=d;$('time').max=d;seek(time);autoSave()}else $('status').textContent='Thời lượng không hợp lệ hoặc cắt mất keyframe'};
$('agent').onclick=()=>{scene.updateMatrixWorld(true);let data={time,units:'meters/degrees',camera:camDraft||cameraState(),cameraPose:{position:cameraPosition(camDraft||cameraState()),target:(camDraft||cameraState()).slice(3,6),lensMM:(camDraft||cameraState())[6],fovDeg:+camera.fov.toFixed(2)},characters:actors.map(a=>({id:a.spec.id,...(a.spec.name?{name:a.spec.name}:{}),...(a.spec.desc?{desc:a.spec.desc}:{}),position:a.root.position.toArray(),joints:Object.fromEntries(Object.entries(a.joints).map(([n,g])=>[n,{position:g.getWorldPosition(new T.Vector3()).toArray(),rotation:g.rotation.toArray().slice(0,3).map(x=>x/rad)}]))})),objects:props.map((g,i)=>({index:i,name:objectName(project.objects[i],i),...(project.objects[i].desc?{desc:project.objects[i].desc}:{}),position:g.position.toArray(),rotation:g.rotation.toArray().slice(0,3).map(x=>x/rad),size:g.scale.toArray()}))};save(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'position.json')};

// v0.11: IK is an editing operation; exported files still use existing FK tracks.
function worldPos(g){return g.getWorldPosition(new T.Vector3())}
function rememberNode(g){draft.set(g,{p:g.position.clone(),r:g.rotation.clone(),s:g.scale.clone()})}
function ikSelection(s){if(s.kind!=='joint')return s;let m=s.name.match(/^([LR])_(finger\d+_\d+|toe\d+_\d+|forearm)$/);if(!m)return s;let a=actors.find(a=>a.spec.id===s.actor),name=m[1]+'_'+(m[2].startsWith('toe')?'ankle':'wrist');return {...s,name,g:a.joints[name],label:s.actor+' / '+name}}
function cursorRay(e){let r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return ray.ray}
function beginIK(s,e){if(s.kind!=='joint')return null;let m=s.name.match(/^([LR])_(wrist|ankle|elbow|knee)$/);if(!m)return null;let a=actors.find(a=>a.spec.id===s.actor),leg=['ankle','knee'].includes(m[2]),j=a.joints,upper=j[m[1]+'_'+(leg?'hip':'shoulder')],mid=j[m[1]+'_'+(leg?'knee':'elbow')],end=s.g,one=end===mid;
 scene.updateMatrixWorld(true);let origin=worldPos(end),normal=camera.getWorldDirection(new T.Vector3()),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,origin),hit=cursorRay(e).intersectPlane(plane,new T.Vector3());if(!hit)return null;
 let start=worldPos(upper),middle=worldPos(mid),direction=origin.clone().sub(start).normalize(),bend=middle.clone().sub(start);bend.addScaledVector(direction,-bend.dot(direction));if(bend.lengthSq()<1e-8){bend.set(0,0,leg?1:-1).applyQuaternion(a.root.getWorldQuaternion(new T.Quaternion()));bend.addScaledVector(direction,-bend.dot(direction))}if(bend.lengthSq()<1e-8)bend.crossVectors(direction,new T.Vector3(1,0,0));if(bend.lengthSq()<1e-8)bend.set(0,1,0);
 return {upper,mid,end,one,plane,offset:origin.clone().sub(hit),bend:bend.normalize(),initialDirection:direction,body:a,leg,originRoot:a.root.position.clone(),bodyStart:new Map(['spine','chest','L_clavicle','R_clavicle'].map(n=>[j[n],j[n].rotation.clone()])),support:['L','R'].filter(side=>!leg||side!==m[1]).map(side=>({side,pos:worldPos(j[side+'_ankle']),q:j[side+'_ankle'].getWorldQuaternion(new T.Quaternion())})).filter(x=>x.pos.y<.13)};}
function alignBone(g,from,to){if(from.lengthSq()<1e-12||to.lengthSq()<1e-12)return;let before=g.rotation.clone(),w=g.getWorldQuaternion(new T.Quaternion()),parent=g.parent.getWorldQuaternion(new T.Quaternion()),delta=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());g.quaternion.copy(parent.invert().multiply(delta).multiply(w));let next=g.rotation.clone();for(let ax of ['x','y','z'])next[ax]+=Math.round((before[ax]-next[ax])/(2*Math.PI))*2*Math.PI;g.rotation.copy(next);g.updateWorldMatrix(false,true)}
// ---- Giới hạn khớp: mọi thao tác xoay đều nằm trong biên độ thật của khớp (bảng LIMITS trong core.js) ----
const jointNameCache=new WeakMap();
function jointNameOfGroup(g){if(jointNameCache.has(g))return jointNameCache.get(g);let n=null;for(let a of actors)for(let [k,j] of Object.entries(a.joints))if(j===g)n=k;jointNameCache.set(g,n);return n}
// Một hướng có hai cách ghi Euler XYZ: (x,y,z) và (x+180°, 180°−y, z+180°). Chỉ chặn khi CẢ HAI cách đều ra ngoài biên độ;
// nếu cách thứ hai nằm trong biên độ thì đổi sang cách ghi đó (hướng khớp không đổi), tránh giật tay / chân sai chỗ.
function jointFit(g){let n=jointNameOfGroup(g);if(!n)return null;let lim={};for(let ax of ['x','y','z'])lim[ax]=jointLimit(n,ax);if(!lim.x&&!lim.y&&!lim.z)return null;
 const r=g.rotation,D=180/Math.PI,cands=[[r.x*D,r.y*D,r.z*D],[r.x*D+180,180-r.y*D,r.z*D+180]];
 const fit=(v,l)=>{if(!l)return {v,bad:0};let w=((v+180)%360+360)%360-180,opts=[v,w,w-360,w+360].filter(c=>c>=l[0]-1e-6&&c<=l[1]+1e-6);if(opts.length)return {v:opts.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a),bad:0};
  let dist=b=>Math.abs(((w-b+180)%360+360)%360-180),c=dist(l[0])<=dist(l[1])?l[0]:l[1];return {v:c,bad:dist(c)}};
 let best=null;for(let c of cands){let f=['x','y','z'].map((ax,k)=>fit(c[k],lim[ax])),bad=f.reduce((s,o)=>s+o.bad,0);if(!best||bad<best.bad-1e-9)best={f,bad}}
 return {bad:best.bad,out:best.f.map(o=>o.v/D)}}
// độ vượt biên độ (độ) của khớp ở hướng hiện tại, 0 = hợp lệ
function limitBad(g){let f=jointFit(g);return f?f.bad:0}
function clampJoint(g){let f=jointFit(g);if(!f)return false;let r=g.rotation,out=f.out,ch=['x','y','z'].some((ax,k)=>Math.abs(out[k]-r[ax])>1e-9);
 if(ch){r.set(out[0],out[1],out[2]);g.updateWorldMatrix(false,true)}return ch}
// xoay g thêm một góc quanh trục thế giới, giữ Euler liền mạch
function turnWorld(g,axis,ang){let dq=new T.Quaternion().setFromAxisAngle(axis,ang),before=g.rotation.clone(),w=g.getWorldQuaternion(new T.Quaternion()),parent=g.parent.getWorldQuaternion(new T.Quaternion());g.quaternion.copy(parent.invert().multiply(dq).multiply(w));let next=g.rotation.clone();for(let ax of ['x','y','z'])next[ax]+=Math.round((before[ax]-next[ax])/(2*Math.PI))*2*Math.PI;g.rotation.copy(next);g.updateWorldMatrix(false,true)}
// Khuỷu / gối là bản lề: chỉ gập quanh trục X của chính nó, y = z = 0.
function isHinge(g){return /_(elbow|knee)$/.test(jointNameOfGroup(g)||'')}
function hingeToward(g,from,to,f){let r=g.rotation;r.y=0;r.z=0;g.updateWorldMatrix(false,true);let ax=new T.Vector3(1,0,0).applyQuaternion(g.getWorldQuaternion(new T.Quaternion())),a=from.clone().addScaledVector(ax,-from.dot(ax)),b=to.clone().addScaledVector(ax,-to.dot(ax));
 if(a.lengthSq()>1e-10&&b.lengthSq()>1e-10)r.x+=Math.atan2(new T.Vector3().crossVectors(a,b).dot(ax),a.dot(b))*f;g.updateWorldMatrix(false,true);clampJoint(g)}
// Khuỷu / gối đang khoá: chỉ gập bản lề cho đúng góc giữa bắp tay và hướng cẳng tay lúc khoá (dir), rồi xoay vai / háng
// quanh trục bắp tay để cẳng tay chỉ đúng hướng đó. Không ép hướng xoay 3D của khuỷu (tránh vặn khuỷu sai trục).
function aimHinge(upper,mid,child,dir){let A=worldPos(upper),B=worldPos(mid),u=B.clone().sub(A);if(u.lengthSq()<1e-10)return;u.normalize();
 let n=jointNameOfGroup(mid)||'',knee=/_knee$/.test(n),lim=jointLimit(n,'x')||(knee?[-10,160]:[-160,10]),th=Math.acos(Math.max(-1,Math.min(1,u.dot(dir))))*(180/Math.PI);
 th=Math.max(lim[0],Math.min(lim[1],knee?th:-th));mid.rotation.set(th*rad,0,0);mid.updateWorldMatrix(false,true);
 if(!upper||Math.abs(th)<.5)return;let f=worldPos(child).sub(worldPos(mid)),a=f.addScaledVector(u,-f.dot(u)),b=dir.clone().addScaledVector(u,-dir.dot(u));
 if(a.lengthSq()>1e-10&&b.lengthSq()>1e-10)turnWorld(upper,u,Math.atan2(new T.Vector3().crossVectors(a,b).dot(u),a.dot(b)))}
// Vai / háng vượt biên độ: xoay quanh trục (khớp trên → đích) — bàn tay / bàn chân vẫn đúng chỗ — tìm góc xoay nhỏ nhất
// làm khớp hợp lệ, thay vì kẹp từng trục Euler (kẹp kiểu đó làm tay lệch khỏi đích và giật).
function fitTwist(upper,u,maxAng=Math.PI){if(limitBad(upper)<.01)return true;if(u.lengthSq()<1e-10)return false;u=u.clone().normalize();const base=upper.rotation.clone(),at=ang=>{upper.rotation.copy(base);upper.updateWorldMatrix(false,true);if(ang)turnWorld(upper,u,ang);return limitBad(upper)<.01};
 for(let k=1;k*5*rad<=maxAng+1e-9;k++)for(let sg of [1,-1]){let hi=sg*k*5*rad;if(at(hi)){let lo=sg*(k-1)*5*rad;for(let i=0;i<8;i++){let m=(lo+hi)/2;if(at(m))hi=m;else lo=m}at(hi);return true}}
 at(0);return false}
// IK 2 đoạn kiểu bản lề: khuỷu / gối CHỈ gập quanh trục X của nó (khuỷu âm, gối dương, trong giới hạn, không gập ngược).
// Vai / háng ngắm chuỗi vào đích theo cung ngắn nhất, rồi xoay quanh trục chuỗi về hướng gập ik.bend. ik.bend được cập nhật
// sau mỗi lần giải (hướng khuỷu đi liền mạch theo tay, không bám một hướng cố định lúc bắt đầu kéo nên không vặn / lật bắp tay).
// Nếu tư thế vượt biên độ vai / háng và không xoay được về hợp lệ (hoặc phải lật bắp tay đột ngột khi tay còn sát chuột) thì giữ tư thế hợp lệ trước đó (tay dừng ở giới hạn, không giật).
function solveIK(ik,target){let {upper,mid,end,one}=ik;let A=worldPos(upper);const snap=[upper.rotation.clone(),mid.rotation.clone()],wasOk=limitBad(upper)<.01,far=worldPos(end).distanceTo(target)>.08;
 const finish=u=>{if(fitTwist(upper,u,wasOk&&!far?35*rad:Math.PI))return;if(wasOk){upper.rotation.copy(snap[0]);mid.rotation.copy(snap[1]);upper.updateWorldMatrix(false,true)}else clampJoint(upper)};
 if(one){let B=worldPos(mid),u=target.clone().sub(A);if(u.lengthSq()<1e-12)return;alignBone(upper,B.sub(A),u);finish(u);return}
 let nm=jointNameOfGroup(mid)||'',knee=/_knee$/.test(nm),lim=jointLimit(nm,'x')||(knee?[-10,160]:[-160,10]),d=target.distanceTo(A);
 mid.rotation.y=0;mid.rotation.z=0;
 const distAt=x=>{mid.rotation.x=x;mid.updateWorldMatrix(false,true);return worldPos(end).distanceTo(A)};
 let lo=0,hi=(knee?lim[1]:lim[0])*rad,x;
 if(d>=distAt(lo))x=lo;else if(d<=distAt(hi))x=hi;else{let a=lo,b=hi;for(let i=0;i<28;i++){let m=(a+b)/2;if(distAt(m)>d)a=m;else b=m}x=(a+b)/2}
 mid.rotation.x=x;mid.updateWorldMatrix(false,true);
 let C=worldPos(end);alignBone(upper,C.sub(A),target.clone().sub(A));
 let u=target.clone().sub(A);if(u.lengthSq()>1e-10&&Math.abs(x)>1e-3&&ik.bend){u.normalize();let kp=worldPos(mid).sub(A),pp=ik.bend.clone();kp.addScaledVector(u,-kp.dot(u));pp.addScaledVector(u,-pp.dot(u));
  if(kp.lengthSq()>1e-10&&pp.lengthSq()>1e-10){kp.normalize();pp.normalize();turnWorld(upper,u,Math.atan2(new T.Vector3().crossVectors(kp,pp).dot(u),kp.dot(pp)))}}
 finish(target.clone().sub(A));
 let w=worldPos(end).sub(A),kp=worldPos(mid).sub(A);if(w.lengthSq()>1e-10){w.normalize();kp.addScaledVector(w,-kp.dot(w));if(kp.lengthSq()>1e-8)ik.bend=kp.normalize()}}
// Khoá khớp: khớp nào cũng khoá được (vị trí + hướng trong không gian). Mỗi khớp khoá được giữ bằng cách xoay
// các khớp cha nằm giữa nó và khớp khoá gần nhất phía trên (khớp khoá phía trên coi như cố định).
const PIN_QUICK=[['L_wrist','Tay T'],['R_wrist','Tay P'],['L_ankle','Chân T'],['R_ankle','Chân P'],['L_elbow','Khuỷu T'],['R_elbow','Khuỷu P'],['L_knee','Gối T'],['R_knee','Gối P'],['head','Đầu'],['chest','Ngực'],['hips','Hông']];
const PIN_ALL=['hips','spine','chest','neck','head',...['L','R'].flatMap(s=>['clavicle','shoulder','elbow','forearm','wrist','hip','knee','ankle'].map(b=>s+'_'+b))];
function pinLabel(n){return PIN_QUICK.find(l=>l[0]===n)?.[1]||jointVN(n)}
// các khớp được phép xoay để giữ khớp n đúng chỗ (từ gốc ra ngọn)
function pinChain(n){let m=/^([LR])_(.+)$/.exec(n),s=m?.[1],b=m?m[2]:n,f;
 if(b==='wrist')return [s+'_shoulder',s+'_elbow'];if(b==='ankle')return [s+'_hip',s+'_knee'];
 if(b==='elbow')return [s+'_clavicle',s+'_shoulder'];if(b==='forearm')return [s+'_clavicle',s+'_shoulder',s+'_elbow'];if(b==='knee')return [s+'_hip'];if(b==='shoulder')return [s+'_clavicle'];
 if(n==='head')return ['spine','chest','neck'];if(n==='neck')return ['spine','chest'];if(n==='chest')return ['spine'];
 if((f=/^(finger|toe)(\d)_(\d)$/.exec(b))){let r=[];for(let k=0;k<+f[3];k++)r.push(`${s}_${f[1]}${f[2]}_${k}`);return r}
 return []}
function jointNameOf(a,g){for(let [n,j] of Object.entries(a.joints))if(j===g)return n;return null}
// tên các khớp tổ tiên của n, dừng ở khớp khoá gần nhất (không gồm khớp khoá đó)
function freeAncestors(a,n){let out=new Set();for(let g=a.joints[n]?.parent;g&&g!==a.root;g=g.parent){let k=jointNameOf(a,g);if(!k)break;if(pins.has(a.spec.id+'|'+k))break;out.add(k)}return out}
function isUnder(a,n,top){for(let g=a.joints[n];g&&g!==a.root;g=g.parent)if(g===a.joints[top])return true;return false}
function pinDepth(a,n){let d=0;for(let g=a.joints[n];g&&g!==a.root;g=g.parent)d++;return d}
function addPin(a,n){let k=a.spec.id+'|'+n;if(pins.has(k)||!a.joints[n])return false;scene.updateMatrixWorld(true);let g=a.joints[n],r=/finger|toe/.test(n)?.4:1,marker=new T.Mesh(pinGeo,new T.MeshBasicMaterial({color:0xff3b5c,depthTest:false,transparent:true,opacity:.85}));marker.scale.setScalar(r);marker.renderOrder=1000;marker.position.copy(worldPos(g));scene.add(marker);
 editingPinFrame=frameOf(time);pins.set(k,{actor:a.spec.id,end:n,pos:worldPos(g),q:g.getWorldQuaternion(new T.Quaternion()),marker,solved:null});return true}
function dropPin(k){let p=pins.get(k);if(!p)return;scene.remove(p.marker);p.marker.material.dispose();pins.delete(k)}
function togglePin(actorId,end){if(!project||recording)return;let k=actorId+'|'+end,a=actors.find(a=>a.spec.id===actorId);if(!a)return;
 if(pins.has(k)){dropPin(k);$('status').textContent='Đã mở khoá '+pinLabel(end)+' của '+actorId}
 else if(addPin(a,end))$('status').textContent='📌 Đã khoá '+pinLabel(end)+' của '+actorId+' tại key hiện tại · đổi key sẽ mở khóa, K lưu tư thế';
 renderPins();invalidate()}
function togglePinAll(actorId){if(!project||recording)return;let a=actors.find(a=>a.spec.id===actorId);if(!a)return;let all=PIN_ALL.every(n=>pins.has(actorId+'|'+n));
 if(all){for(let n of PIN_ALL)dropPin(actorId+'|'+n);$('status').textContent='Đã mở khoá cả người '+actorId}
 else{for(let n of PIN_ALL)addPin(a,n);$('status').textContent='📌 Đã khoá mọi khớp thân, tay, chân của '+actorId+' · chọn một khớp và chỉnh: khớp đó cùng các khớp con đi theo, phần còn lại đứng yên'}
 renderPins();invalidate()}
function togglePinSelected(){if(!selected||selected.kind!=='joint'){$('status').textContent='Chọn một khớp rồi bấm O để khoá / mở';return}togglePin(selected.actor,selected.name)}
function clearPins(){if(!pins.size)return;for(let k of [...pins.keys()])dropPin(k);pinGood=null;pinGoodKey='';renderPins();invalidate();$('status').textContent='Đã mở khoá tất cả bộ phận'}
const sameRot=(r,s)=>!!s&&Math.abs(r.x-s.x)<1e-6&&Math.abs(r.y-s.y)<1e-6&&Math.abs(r.z-s.z)<1e-6;
// Khoá khớp là ràng buộc cứng: khớp khoá luôn nằm đúng chỗ. Chạy sau applyDraft mỗi lần vẽ:
// 1) giải để mọi khớp khoá về đúng chỗ; 2) nếu thao tác vừa rồi (kéo người, xoay thân, IK…) làm khớp khoá không giữ được nữa
// thì lùi thao tác đó về đúng giới hạn (chia đôi giữa trạng thái hợp lệ gần nhất và trạng thái vừa thử).
// Xoay trực tiếp một khớp khoá chỉ đổi hướng của nó, vị trí khoá giữ nguyên.
const PIN_TOL=.003;let pinGood=null,pinGoodKey='';
function pinNodes(list){let s=new Set();for(let {a} of list){s.add(a.root);for(let g of Object.values(a.joints))s.add(g)}return [...s]}
function pinSnap(nodes){return new Map(nodes.map(g=>[g,{p:g.position.clone(),r:g.rotation.clone()}]))}
function pinRestore(snap){for(let [g,v] of snap){g.position.copy(v.p);g.rotation.copy(v.r)}scene.updateMatrixWorld(true)}
function pinMix(a,b,f){for(let [g,v] of a){let w=b.get(g);if(!w)continue;g.position.lerpVectors(v.p,w.p,f);g.rotation.set(v.r.x+(w.r.x-v.r.x)*f,v.r.y+(w.r.y-v.r.y)*f,v.r.z+(w.r.z-v.r.z)*f)}scene.updateMatrixWorld(true)}
function hingeChild(a,n){let m=/^([LR])_(elbow|knee)$/.exec(n);return m?a.joints[m[1]+(m[2]==='elbow'?'_forearm':'_ankle')]:null}
function pinAimOk(a,p,end){let hc=hingeChild(a,p.end);if(!hc)return end.getWorldQuaternion(new T.Quaternion()).angleTo(p.q)<.005;
 let want=hc.position.clone().normalize().applyQuaternion(p.q),got=worldPos(hc).sub(worldPos(end)).normalize();return want.dot(got)>.99999&&Math.abs(end.rotation.y)+Math.abs(end.rotation.z)<1e-6}
function solvePins(list){let worst=0,bad=null;
 for(let {p,a} of list){let end=a.joints[p.end];
  // hông khoá: dời gốc nhân vật để hông về đúng chỗ (cả người đứng yên)
  if(p.end==='hips'){let d=p.pos.clone().sub(worldPos(end));if(d.lengthSq()>1e-10){let inv=a.root.parent.matrixWorld.clone().invert(),w=a.root.getWorldPosition(new T.Vector3()).add(d);a.root.position.copy(w.applyMatrix4(inv));a.root.updateWorldMatrix(false,true)}}
  let cur=worldPos(end);if(!(cur.distanceTo(p.pos)<5e-4&&pinAimOk(a,p,end))){
   let free=freeAncestors(a,p.end),chain=pinChain(p.end).filter(n=>free.has(n)).map(n=>a.joints[n]).filter(Boolean),limb=/_(wrist|ankle)$/.test(p.end)&&chain.length===2;
   if(limb){let [upper,mid]=chain,A=worldPos(upper),B=worldPos(mid),dir=p.pos.clone().sub(A).normalize(),bend=B.clone().sub(A);bend.addScaledVector(dir,-bend.dot(dir));
    if(bend.lengthSq()<1e-8)bend.set(0,0,p.end.endsWith('ankle')?1:-1).applyQuaternion(a.root.getWorldQuaternion(new T.Quaternion()));
    solveIK({upper,mid,end,one:false,bend:bend.normalize(),initialDirection:dir},p.pos)}
   else if(chain.length)solveChain(chain,end,p.pos);
   let hc=hingeChild(a,p.end);
   if(hc){let sh=a.joints[p.end.replace(/_(elbow|knee)$/,m=>m==='_elbow'?'_shoulder':'_hip')];aimHinge(free.has(jointNameOfGroup(sh))?sh:null,end,hc,hc.position.clone().normalize().applyQuaternion(p.q))}
   else{let before=end.rotation.clone(),pq=end.parent.getWorldQuaternion(new T.Quaternion());end.quaternion.copy(pq.invert().multiply(p.q));let next=end.rotation.clone();for(let ax of ['x','y','z'])next[ax]+=Math.round((before[ax]-next[ax])/(2*Math.PI))*2*Math.PI;end.rotation.copy(next);end.updateWorldMatrix(false,true);clampJoint(end)}
   scene.updateMatrixWorld(true)}
  p.solved=end.rotation.clone();
  let miss=worldPos(end).distanceTo(p.pos);p.miss=miss;if(miss>worst){worst=miss;bad=p}}
 return {worst,bad}}
function applyPins(){if(!pins.size)return;if(editingPinFrame!==frameOf(time)){clearPins();return}for(let p of pins.values())p.marker.visible=!recording&&!playing;if(playing||recording)return;scene.updateMatrixWorld(true);
 let list=[...pins.values()].map(p=>({p,a:actors.find(a=>a.spec.id===p.actor)})).filter(({p,a})=>{if(!a||!a.joints[p.end]){p.marker.visible=false;return false}return true});
 list.sort((x,y)=>pinDepth(x.a,x.p.end)-pinDepth(y.a,y.p.end));
 // xoay trực tiếp khớp khoá → nhận hướng mới, vị trí vẫn khoá
 for(let {p,a} of list){let g=a.joints[p.end],d=draft.get(g);if((d&&p.solved&&!sameRot(d.r,p.solved))||(drag?.ik&&(drag.ik.end===g||drag.ik.eff===g)))p.q=g.getWorldQuaternion(new T.Quaternion())}
 let key=time+'|'+revision+'|'+[...pins.keys()].join(',');if(key!==pinGoodKey||!draft.size){pinGoodKey=key;pinGood=null}
 let nodes=pinNodes(list),tried=pinSnap(nodes),r=solvePins(list),limit=pinGood?Math.max(PIN_TOL,pinGood.worst)+1e-4:Infinity,held=false;
 if(r.worst>limit){held=true;let lo=0,hi=1,best=null,bestR=null;
  for(let i=0;i<8;i++){let f=(lo+hi)/2;pinRestore(pinGood.snap);pinMix(pinGood.snap,tried,f);let rr=solvePins(list);if(rr.worst<=limit){lo=f;best=pinSnap(nodes);bestR=rr}else hi=f}
  pinRestore(best||pinGood.snap);r=bestR||{worst:pinGood.worst,bad:null};for(let {p,a} of list){p.solved=a.joints[p.end].rotation.clone();p.q=a.joints[p.end].getWorldQuaternion(new T.Quaternion());p.miss=worldPos(a.joints[p.end]).distanceTo(p.pos)}}
 pinGood={snap:pinSnap(nodes),worst:r.worst};
 // ghi vào draft những gì đã đổi để K lưu
 for(let g of nodes){let v=tried.get(g);if(draft.has(g)||!v.p.equals(g.position)||!sameRot(v.r,g.rotation))rememberNode(g)}
 for(let {p} of list)p.marker.material.color.setHex(p.miss>.008?0xffa31a:0xff3b5c);
 if(held)$('status').textContent='🔒 Khớp đang khoá giữ lại · không kéo xa hơn được · mở khoá khớp đó nếu muốn đi tiếp';
 else if(r.worst>.008&&r.bad)$('status').textContent=`📌 ${pinLabel(r.bad.end)} của ${r.bad.actor} lệch ${(r.worst*100).toFixed(1)} cm ở frame này (chuyển động có sẵn đi quá tầm) · chỉnh lại thân cho gần`}
let pinsKey='';
function renderPins(){let host=$('pinRows');if(!host)return;pinsKey=actors.map(a=>a.spec.id).join(',');host.replaceChildren();
 const btn=(label,on,title,fn)=>{let b=document.createElement('button');b.textContent=label;b.title=title;b.classList.toggle('on',on);b.onclick=()=>{fn();b.blur()};return b};
 for(let a of actors){let row=document.createElement('div');row.className='row pinrow';row.style.cssText='display:grid;margin-bottom:6px';let h=document.createElement('b');h.textContent=a.spec.id;h.style.gridColumn='1/-1';row.append(h);
  for(let [end,label] of PIN_QUICK){let on=pins.has(a.spec.id+'|'+end);row.append(btn(label,on,(on?'Mở khoá ':'Khoá ')+jointVN(end)+' của '+a.spec.id,()=>togglePin(a.spec.id,end)))}
  let all=PIN_ALL.every(n=>pins.has(a.spec.id+'|'+n));row.append(btn('Cả người',all,all?'Mở khoá mọi khớp của '+a.spec.id:'Khoá mọi khớp thân, tay, chân của '+a.spec.id,()=>togglePinAll(a.spec.id)));
  let extra=[...pins.values()].filter(p=>p.actor===a.spec.id&&!PIN_QUICK.some(q=>q[0]===p.end));
  if(extra.length&&!all)for(let p of extra)row.append(btn('✕ '+jointVN(p.end),true,'Mở khoá '+jointVN(p.end),()=>togglePin(a.spec.id,p.end)));
  else if(extra.length&&all){let n=extra.filter(p=>!PIN_ALL.includes(p.end));for(let p of n)row.append(btn('✕ '+jointVN(p.end),true,'Mở khoá '+jointVN(p.end),()=>togglePin(a.spec.id,p.end)))}
  host.append(row)}
 $('clearPins').disabled=!pins.size;$('pinTag').textContent=pins.size?pins.size+' đang khoá':'O';syncPinBtn()}
// Nút "Khoá khớp": chọn khớp nào thì bấm một lần là khoá / mở khoá khớp đó.
function syncPinBtn(){let j=selected?.kind==='joint'?selected:null,on=!!j&&pins.has(j.actor+'|'+j.name),name=j?jointVN(j.name):'';
 for(let [id,long] of [['pinSelBtn',false],['pinSelBtn2',true]]){let b=$(id);if(!b)continue;b.disabled=!j||recording;b.classList.toggle('on',on);
  let txt=!j?(long?'📌 Khoá khớp đang chọn (chọn một khớp trước)':'📌 Khoá khớp'):on?(long?'🔓 Mở khoá '+name+' của '+j.actor:'🔓 Mở khoá'):(long?'📌 Khoá '+name+' của '+j.actor:'📌 Khoá khớp');
  if(b.firstChild?.nodeType===3)b.firstChild.textContent=txt;else b.prepend(txt);b.title=j?(on?'Mở khoá ':'Khoá ')+name+' của '+j.actor+' (O)':'Chọn một khớp rồi bấm để khoá / mở khoá (O)'}}
for(let id of ['pinSelBtn','pinSelBtn2'])$(id)?.addEventListener('click',e=>{togglePinSelected();syncPinBtn();e.currentTarget.blur()});
// IK thân: hông (hoặc khớp háng) = kéo cả người; cột sống / ngực / cổ / đầu = uốn chuỗi cột sống; vai / xương đòn = nhún vai.
const SPINE_IK={spine:['chest',['spine']],chest:['chest',['spine']],neck:['neck',['spine','chest']],head:['head',['spine','chest','neck']]};
function beginBodyIK(s,e){let a=actors.find(a=>a.spec.id===s.actor);if(!a)return null;let n=s.kind==='actor'?'hips':s.name,m=/^([LR])_(clavicle|shoulder|hip)$/.exec(n||'');
 scene.updateMatrixWorld(true);let grab=s.kind==='actor'?a.root:s.g,origin=worldPos(grab),plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),origin),hit=cursorRay(e).intersectPlane(plane,new T.Vector3());if(!hit)return null;
 if(n==='hips'||m?.[2]==='hip')return {plane,last:hit,root:a.root,label:a.spec.id+' (cả người)'};
 let spec=m?[m[1]+'_shoulder',['spine','chest',m[1]+'_clavicle']]:SPINE_IK[n];if(!spec)return null;let eff=a.joints[spec[0]],chain=spec[1].map(k=>a.joints[k]);if(!eff||chain.some(g=>!g))return null;
 return {plane,last:hit,eff,chain,goal:worldPos(eff)}}
function rotateToward(g,from,to,f){if(isHinge(g)){hingeToward(g,from,to,f);return}let full=new T.Quaternion().setFromUnitVectors(from,to),dq=new T.Quaternion().slerp(full,f),before=g.rotation.clone(),w=g.getWorldQuaternion(new T.Quaternion()),parent=g.parent.getWorldQuaternion(new T.Quaternion());g.quaternion.copy(parent.invert().multiply(dq).multiply(w));let next=g.rotation.clone();for(let ax of ['x','y','z'])next[ax]+=Math.round((before[ax]-next[ax])/(2*Math.PI))*2*Math.PI;g.rotation.copy(next);g.updateWorldMatrix(false,true);clampJoint(g)}
// CCD chia đều độ uốn cho các đốt (mỗi lượt chỉ xoay một nửa) để cột sống cong mềm, không gập ở một đốt.
function solveChain(chain,eff,goal){for(let it=0;it<16;it++){for(let i=chain.length-1;i>=0;i--){let g=chain[i],p=worldPos(g),from=worldPos(eff).sub(p),to=goal.clone().sub(p);if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)continue;rotateToward(g,from.normalize(),to.normalize(),.5)}if(worldPos(eff).distanceTo(goal)<5e-4)break}}
function moveBodyIK(ik,e){let hit=cursorRay(e).intersectPlane(ik.plane,new T.Vector3());if(!hit)return;let d=hit.clone().sub(ik.last);ik.last=hit;
 if(ik.root){ik.root.position.add(d);ik.root.updateWorldMatrix(false,true);rememberNode(ik.root);$('status').textContent='IK · kéo '+ik.label+(pins.size?' · bộ phận đã khoá giữ nguyên':'')+' · K để lưu';return}
 ik.goal.add(d);solveChain(ik.chain,ik.eff,ik.goal);ik.chain.forEach(rememberNode);$('status').textContent='IK · '+selected.label+' · K để lưu toàn cảnh'}
function moveIK(ik,e){if(ik.root||ik.chain)return moveBodyIK(ik,e);let hit=cursorRay(e).intersectPlane(ik.plane,new T.Vector3());if(!hit)return;let target=hit.add(ik.offset);if($('fullIK').checked&&!ik.one&&ik.body)solveCoordinatedIK(ik,target);else solveIK(ik,target);rememberNode(ik.upper);if(!ik.one){rememberNode(ik.mid);if(ik.body&&ik.bend?.lengthSq()>1e-8){let joint=jointNameOfGroup(ik.end);if(/^[LR]_(wrist|ankle)$/.test(joint))ikDraftGoals.set(ik.body.spec.id+'|'+joint,{actor:ik.body.spec.id,joint,target:target.toArray(),pole:ik.bend.toArray(),rotation:ik.end.getWorldQuaternion(new T.Quaternion()).toArray()})}}$('status').textContent='IK · '+selected.label+' · sai số '+(worldPos(ik.end).distanceTo(target)*100).toFixed(1)+' cm · K lưu phần chỉnh'}
// Copy the evaluated scene (including drafts), then paste as one normal all-scene keyframe.
function sceneNodes(){return [...actors.flatMap(a=>[a.root,...Object.values(a.joints)]),...props]}
function sceneSignature(){return JSON.stringify([actors.map(a=>[a.spec.id,Object.keys(a.joints)]),props.map((g,i)=>[project.objects[i].id??i,project.objects[i].size])])}
function copyPose(){if(!project||recording||workspace()!=='animation')return;playing=false;draw();clipboard={signature:sceneSignature(),nodes:sceneNodes().map(g=>({p:g.position.clone(),r:g.rotation.clone(),s:g.scale.clone()})),cam:[...(camDraft||cameraState())]};$('pastePose').disabled=false;$('status').textContent='Đã sao chép toàn cảnh tại '+time.toFixed(2)+'s · Tua rồi bấm V'}
function pastePose(){if(!project||recording||!clipboard||workspace()!=='animation')return;if(clipboard.signature!==sceneSignature()){$('status').textContent='Cảnh đã thay đổi, hãy sao chép lại';return}playing=false;let L=activeLayer();if(L==='c'){camDraft=clipboard.cam.slice();commit('c')}else{draft.clear();sceneNodes().forEach((g,i)=>draft.set(g,clipboard.nodes[i]));commit('m')}$('status').textContent=`Đã dán và lưu key ${LAYER_NAME[L]} tại ${time.toFixed(2)}s`}
$('copyPose').onclick=copyPose;$('pastePose').onclick=pastePose;for(let id of ['ghost','trail','ghostGap','speed'])$(id).onchange=()=>$(id).blur();
// One explicit recoverable local backup, never silently replaces the default project.
const backupKey='ai-motion-studio:'+location.pathname+':backup';
function backupInfo(){try{let raw=localStorage.getItem(backupKey);if(!raw){$('restoreBackup').disabled=true;return}let b=JSON.parse(raw);$('restoreBackup').disabled=false;$('backupStatus').textContent='Bản tự lưu: '+new Date(b.savedAt).toLocaleString('vi-VN');}catch(e){$('restoreBackup').disabled=true;$('backupStatus').textContent='Không đọc được bản tự lưu trên trình duyệt'}}
function autoSave(){try{localStorage.setItem(backupKey,JSON.stringify({savedAt:Date.now(),time,project}));backupInfo()}catch(e){$('backupStatus').textContent='Tự lưu thất bại (bộ nhớ trình duyệt). Hãy xuất JSON.'}}
$('restoreBackup').onclick=()=>{if(!project||recording)return;try{let b=JSON.parse(localStorage.getItem(backupKey));if(!b?.project)return;if(!confirm('Khôi phục bản tự lưu? Hãy xuất JSON hiện tại trước nếu cần giữ.'))return;snapshot();load(b.project);seek(b.time||0);$('status').textContent='Đã khôi phục bản tự lưu · Có thể hoàn tác'}catch(e){$('status').textContent='Không khôi phục được: '+e.message}};backupInfo();
// Lightweight helper lines in their own scene; excluded from mask and recording.
const guideScene=new T.Scene(), guideMaterials=[new T.LineBasicMaterial({color:0x52b9ff,transparent:true,opacity:.48,depthTest:false}),new T.LineBasicMaterial({color:0xffa04b,transparent:true,opacity:.48,depthTest:false}),new T.LineBasicMaterial({color:0xffdf6b,transparent:true,opacity:.9,depthTest:false})];let guideCache='';
function clearGuides(){for(let g of [...guideScene.children]){guideScene.remove(g);g.geometry.dispose()}}
function lineGuide(points,mat,segments=false){if(points.length<2)return;let geo=new T.BufferGeometry().setFromPoints(points);guideScene.add(segments?new T.LineSegments(geo,mat):new T.Line(geo,mat))}
function ghostPoints(){let points=[];for(let a of actors){if(selected?.actor&&selected.actor!==a.spec.id)continue;for(let [n,g] of Object.entries(a.joints)){if(/finger|toe/.test(n)||g.parent===a.root)continue;points.push(worldPos(g.parent),worldPos(g))}}return points}
function guidePoint(t){if(!selected)return new T.Vector3().fromArray(cameraPosition(cameraState(t)));return worldPos(selected.g)}
function renderGuides(){if(recording||playing||(!$('ghost').checked&&!$('trail').checked))return;let gap=Number($('ghostGap').value),key=[revision,time,selected?JSON.stringify([selected.kind,selected.actor,selected.name,selected.index]):'camera',$('ghost').checked,$('trail').checked,gap].join('|');if(key!==guideCache){guideCache=key;clearGuides();try{if($('ghost').checked){for(let [sign,mat] of [[-1,guideMaterials[0]],[1,guideMaterials[1]]]){let t=Math.max(0,Math.min(project.duration,time+sign*gap));if(t===time)continue;evaluate(t);scene.updateMatrixWorld(true);lineGuide(ghostPoints(),mat,true)}}if($('trail').checked){let lo=Math.max(0,time-1),hi=Math.min(project.duration,time+1),pts=[];for(let i=0;i<=24;i++){let t=lo+(hi-lo)*i/24;if(selected){evaluate(t);scene.updateMatrixWorld(true)}pts.push(guidePoint(t))}lineGuide(pts,guideMaterials[2])}}finally{evaluate();applyDraft();scene.updateMatrixWorld(true)}}if(guideScene.children.length){let old=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(guideScene,camera);renderer.autoClear=old}}
{const sp=new URLSearchParams(location.search).get('scene'),initUrl=/^[a-zA-Z0-9_.-]+\.json$/.test(sp||'')?'./'+sp:'./project.json';fetch(initUrl,{cache:'no-store'}).then(r=>r.json()).then(p=>{load(p);if(sp)$('status').textContent=`Đã nạp cảnh ${sp} · bấm Space hoặc ▶ Phát để xem`}).catch(e=>$('status').textContent=e.message)}

// ---------- v0.12: version check, validator panel, JSON optimizer, hand presets ----------
{let meta=document.querySelector('meta[name=app-version]')?.content;if(meta!==APP_VERSION)$('status').textContent=`Cảnh báo: giao diện v${meta} nhưng engine v${APP_VERSION} · tải lại cứng (Cmd+Shift+R)`}
function showReport(r){let el=$('validation');if(!el)return;let lines=[...r.errors.map(m=>'✖ '+m),...r.warnings.map(m=>'⚠ '+m)];el.textContent=lines.length?lines.slice(0,60).join('\n')+(lines.length>60?`\n… còn ${lines.length-60} mục`:''):'✔ Dữ liệu hợp lệ';$('validationSummary').textContent=`Kiểm tra dữ liệu · ${r.errors.length} lỗi · ${r.warnings.length} cảnh báo`;$('validationBox').open=r.errors.length>0;if(r.errors.length)showTab('export')}
$('validateBtn').onclick=()=>{if(!project)return;let r=validate(project);showReport(r);$('validationBox').open=true;$('status').textContent=`Kiểm tra: ${r.errors.length} lỗi, ${r.warnings.length} cảnh báo`};
$('optimizeBtn').onclick=()=>{if(!project||recording)return;let t=time,{project:out,report}=optimize(project);if(report.keysAfter===report.keysBefore&&report.tracksAfter===report.tracksBefore){$('status').textContent='JSON đã gọn, không có key dư';return}snapshot();load(out);seek(t);autoSave();$('status').textContent=`Đã tối ưu: ${report.keysBefore} → ${report.keysAfter} key · Có thể hoàn tác`};
function presetHands(actorId){return new Set(project.tracks.filter(t=>t.actor===actorId&&isPresetTrack(t)).map(t=>t.joint[0]))}
for(let [k,v] of Object.entries(HAND_PRESETS)){let o=document.createElement('option');o.value=k;o.textContent=v.label;$('handPreset').append(o)}$('handPreset').value='relaxed';
function applyHandPreset(){if(!project||recording)return;let name=$('handPreset').value,s=selected;if(!s?.actor){$('status').textContent='Chọn nhân vật hoặc một khớp tay trước';return}let side=$('handSide').value,sides=side==='auto'?(/^([LR])_/.exec(s.name||'')?[s.name[0]]:['L','R']):side==='both'?['L','R']:[side];playing=false;let edits=[];for(let sd of sides){let ang=presetAngles(name,sd);for(let j of fingerJoints(sd))for(let ax of 'xyz')edits.push({actor:s.actor,joint:j,axis:ax,value:ang[j][ax]})}try{let result=independentEdits(project,time,edits,easeChoice());snapshot();project.tracks=result.tracks;let a=actors.find(a=>a.spec.id===s.actor);for(let sd of sides)for(let j of fingerJoints(sd))draft.delete(a.joints[j]);afterEdit('Preset tay · chỉ key hiện tại · các key khác giữ nguyên')}catch(e){$('status').textContent=e.message}}
$('applyPreset').onclick=applyHandPreset;for(let id of ['handPreset','handSide'])$(id).onchange=()=>$(id).blur();

// ======================= v0.13 editor: gizmo, libraries, timeline ops, notes, report, export, agent API =======================
let recordSize=null;const VIDEO_SIZES={view:null,'1280x720':[1280,720],'720x1280':[720,1280],'1080x1080':[1080,1080],'1920x1080':[1920,1080]};
function aspectLabel(){let v=$('videoSize').value;return {'1280x720':'16:9','1920x1080':'16:9','720x1280':'9:16','1080x1080':'1:1'}[v]||'theo khung xem'}
function easeChoice(){let v=$('ease').value;if(v!=='bezier')return v;let n=$('bezier').value.split(',').map(Number);return n.length===4&&n.every(Number.isFinite)?`cubic-bezier(${n.join(',')})`:'smooth'}
$('ease').onchange=()=>{$('bezier').style.display=$('ease').value==='bezier'?'':'none';$('ease').blur()};
// --- XYZ gizmo on the selected joint / actor / object (separate scene: never in the mask pass or the video) ---
const gizmoScene=new T.Scene(),gizmo=new TransformControls(camera,canvas);gizmo.setSize(.75);gizmoScene.add(gizmo.getHelper?.()||gizmo);let gizmoPrev=null;
gizmo.addEventListener('mouseDown',()=>{playing=false;gizmoPrev=gizmo.object?.rotation.clone()});
gizmo.addEventListener('objectChange',()=>{let g=gizmo.object;if(!g)return;if(gizmoPrev){let r=g.rotation;for(let ax of ['x','y','z'])r[ax]+=Math.round((gizmoPrev[ax]-r[ax])/(2*Math.PI))*2*Math.PI;gizmoPrev=r.clone()}if(selected?.kind==='object'&&$('tool').value==='scale')for(let ax of ['x','y','z'])g.scale[ax]=Math.max(.001,g.scale[ax]);if($('tool').value==='rotate'&&clampJoint(g))gizmoPrev=g.rotation.clone();rememberNode(g);$('status').textContent=(selected?.label||'')+' · K để lưu keyframe toàn cảnh';invalidate()});
gizmo.addEventListener('change',invalidate);
function syncGizmo(){let mode=$('tool').value,s=selected,show=!recording&&!playing&&s&&$('gizmoOn').checked&&((mode==='rotate')||(mode==='move'&&s.kind!=='joint')||(mode==='scale'&&s.kind==='object'));if(!show){if(gizmo.object)gizmo.detach();return}let m={rotate:'rotate',move:'translate',scale:'scale'}[mode];if(gizmo.mode!==m)gizmo.setMode(m);gizmo.setSpace(mode==='rotate'&&s.kind==='joint'?'local':'world');let yOnly=mode==='rotate'&&s.kind==='actor';gizmo.showX=!yOnly;gizmo.showZ=!yOnly;if(gizmo.object!==s.g)gizmo.attach(s.g)}
// RC20.3: with the IK tool (8) every character shows drag handles, drawn on top:
// orange = wrists/ankles (2-bone IK), blue = elbows/knees/head/chest, green = hips (whole body).
const ikHandleScene=new T.Scene(),ikHandleGeo=new T.SphereGeometry(1,16,12),ikHandleMats=new Map();
const IK_HANDLE={L_wrist:[.045,0xffa63d],R_wrist:[.045,0xffa63d],L_ankle:[.05,0xffa63d],R_ankle:[.05,0xffa63d],L_elbow:[.03,0x6fd3ff],R_elbow:[.03,0x6fd3ff],L_knee:[.032,0x6fd3ff],R_knee:[.032,0x6fd3ff],head:[.05,0x6fd3ff],chest:[.04,0x6fd3ff],hips:[.055,0x9dff7a]};
function ikHandleMat(c,sel){let k=c+'|'+sel;if(!ikHandleMats.has(k))ikHandleMats.set(k,new T.MeshBasicMaterial({color:sel?0xffffff:c,transparent:true,opacity:sel?.95:.75,depthTest:false,depthWrite:false}));return ikHandleMats.get(k)}
function renderIKHandles(){if(!project||recording||exporting||$('tool').value!=='ik'||workspace()==='film')return;let i=0;scene.updateMatrixWorld(true);for(const a of actors){let s=a.spec.bodyScale||1;for(const [n,[r,c]] of Object.entries(IK_HANDLE)){let g=a.joints[n];if(!g)continue;let m=ikHandleScene.children[i]||ikHandleScene.add(new T.Mesh(ikHandleGeo)).children[i];i++;let sel=selected?.actor===a.spec.id&&(selected.name===n||n==='hips'&&selected.kind==='actor');m.visible=true;m.position.copy(worldPos(g));m.scale.setScalar(r*s*(sel?1.35:1));m.material=ikHandleMat(c,sel)}}for(;i<ikHandleScene.children.length;i++)ikHandleScene.children[i].visible=false;let old=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(ikHandleScene,camera);renderer.autoClear=old}
function renderGizmo(){syncGizmo();if(!gizmo.object)return;let old=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(gizmoScene,camera);renderer.autoClear=old}
// --- shared helpers ---
function afterEdit(msg){revision++;$('time').max=project.duration;$('duration').value=project.duration;$('quickDuration').value=+project.duration.toFixed(3);refreshMarkers();autoSave();invalidate();if(msg)$('status').textContent=msg}
function needActor(){if(!selected?.actor){$('status').textContent='Chọn một nhân vật (bấm vào thân/khớp) trước';return null}return selected.actor}
function clearActorDraft(id){let a=actors.find(a=>a.spec.id===id);if(!a)return;draft.delete(a.root);for(let g of Object.values(a.joints))draft.delete(g)}
const nowT=()=>Math.min(project.duration,Math.round(time*project.fps)/project.fps);
// --- pose library ---
for(let [k,v] of Object.entries(POSES)){let o=document.createElement('option');o.value=k;o.textContent=v.label;$('poseSel').append(o)}
function applyIsolatedPose(id,fn){let planned={...project,tracks:project.tracks.map(tr=>tr.actor===id?{...tr,keys:tr.keys.slice()}:tr)};fn(planned);let t=nowT(),desired=evalLocal(planned,id,t),edits=poseEdits(project,id,t,desired,easeChoice());if(!edits.length)return;let result=independentEdits(project,t,edits,easeChoice());project.tracks=result.tracks}
function doApplyPose(){if(!project||recording)return;let id=needActor();if(!id)return;playing=false;snapshot();try{applyIsolatedPose(id,p=>applyPose(p,id,$('poseSel').value,nowT(),{ease:easeChoice(),ground:$('poseGround').checked}));clearActorDraft(id);afterEdit(`Tư thế "${POSES[$('poseSel').value].label}" · ${id} tại ${nowT().toFixed(2)}s`)}catch(e){$('status').textContent=e.message}}
function doMirror(){if(!project||recording)return;let id=needActor();if(!id)return;playing=false;draw();let a=actors.find(a=>a.spec.id===id),rot={};for(let [n,g] of Object.entries(a.joints)){let r=fkRot.has(g)&&!draft.has(g)?fkRot.get(g):g.rotation;rot[n]=[r.x/rad,r.y/rad,r.z/rad]}snapshot();try{applyIsolatedPose(id,p=>mirrorPose(p,id,nowT(),{rot,ease:easeChoice()}))}catch(e){history.pop();$('status').textContent=e.message;return}clearActorDraft(id);afterEdit(`Đã lật trái ↔ phải tư thế ${id} tại ${nowT().toFixed(2)}s`)}
function resetIndependent(which){if(!project||recording||!selected?.actor){$('status').textContent='Chọn nhân vật trước';return}let a=actors.find(a=>a.spec.id===selected.actor),n=selected.name||'',match=/^([LR])_(hip|knee|ankle|toe|clavicle|shoulder|elbow|forearm|wrist|finger)/.exec(n);if(which==='limb'&&!match){$('status').textContent='Chọn khớp thuộc tay hoặc chân cần reset';return}playing=false;let list=Object.keys(a.joints);if(which==='limb'){let leg=/^(hip|knee|ankle|toe)$/.test(match[2]);list=list.filter(j=>j.startsWith(match[1]+'_')&&(leg?/_(hip|knee|ankle|toe)/:/_(clavicle|shoulder|elbow|forearm|wrist|finger)/).test(j))}try{let edits=list.flatMap(j=>[... 'xyz'].map(axis=>({actor:a.spec.id,joint:j,axis,value:0}))),result=independentEdits(project,time,edits,easeChoice());snapshot();clearPins();project.tracks=result.tracks;for(let j of list)draft.delete(a.joints[j]);afterEdit('Đã reset '+(which==='limb'?'tay/chân':'tư thế nhân vật')+' tại key hiện tại · key khác giữ nguyên');seek(time)}catch(e){$('status').textContent=e.message}}
$('independentResetLimb').onclick=()=>resetIndependent('limb');$('independentResetPose').onclick=()=>resetIndependent('pose');
$('independentDetach').onclick=()=>{if(!project||recording)return;let id=needActor();if(!id)return;if(draft.size||camDraft){$('status').textContent='Lưu hoặc bỏ chỉnh sửa đang dở trước';return}if(!project.tracks.some(tr=>tr.actor===id&&tr.axis==='contact')&&!project.livePins?.some(x=>x.actor===id)){$('status').textContent='Nhân vật không có khóa theo đoạn';return}if(!confirm('Chuyển khóa chân/Live IK của '+id+' thành tư thế tại các key hiện có? Tư thế giữa key sẽ được nội suy lại. Có thể Ctrl+Z.'))return;try{let q=detachActorConstraints(project,id,easeChoice());if(!q)return;snapshot();playing=false;clearPins();project.tracks=q.tracks;project.livePins=q.livePins;afterEdit();seek(time);$('status').textContent='Đã tách khóa theo đoạn · '+id+' · các key có thể chỉnh độc lập'}catch(e){$('status').textContent=e.message}};
$('applyPose').onclick=doApplyPose;$('mirrorPose').onclick=doMirror;$('poseSel').onchange=()=>$('poseSel').blur();
// --- motion library ---
function fillMotions(){let cur=$('motionSel').value;$('motionSel').replaceChildren();for(let [k,v] of Object.entries(listMotions(project))){let o=document.createElement('option');o.value=k;o.textContent=(v.builtIn?'':'★ ')+v.label;$('motionSel').append(o)}if(cur)$('motionSel').value=cur;if(!$('motionSel').value)$('motionSel').selectedIndex=0;motionParamsUI()}
function motionParamsUI(){let m=listMotions(project)[$('motionSel').value];let ps=new Set(m?.params||[]);for(let [id,p] of [['mDistanceL','distance'],['mDirectionL','direction'],['mHeightL','height'],['mSideL','side']])$(id).style.display=ps.has(p)?'':'none'}
$('motionSel').onchange=()=>{motionParamsUI();$('motionSel').blur()};
function doAddMotion(){if(!project||recording)return;let id=needActor();if(!id)return;playing=false;let name=$('motionSel').value,num=x=>{let v=parseFloat($(x).value);return Number.isFinite(v)?v:undefined},o={speed:num('mSpeed')||1,duration:num('mDuration'),distance:num('mDistance'),direction:num('mDirection')||0,height:num('mHeight'),side:$('mSide').value};
 snapshot();try{let q=structuredClone(project),r=applyMotion(q,id,name,nowT(),o);project.tracks=q.tracks;project.duration=q.duration;project.notes=q.notes;clearActorDraft(id);afterEdit(`＋ ${listMotions(project)[name].label} · ${id} · ${r.start.toFixed(2)}–${r.end.toFixed(2)}s (Space để xem, J/L nhảy key)`)}catch(e){history.pop();$('status').textContent=e.message}}
$('addMotion').onclick=doAddMotion;
// --- timeline: select / drag / copy / stretch keyframes ---
let selFrames=new Set(),selLayer='m',dotDragged=false,dotDrag=null,railDrag=null;const fr=t=>Math.round(t*project.fps);
function toggleSel(L,f){if(!allowsLayer(L))return;if(selLayer!==L){selFrames.clear();selLayer=L}selFrames.has(f)?selFrames.delete(f):selFrames.add(f);refreshMarkers()}
function selTimes(){return keyTimes(selLayer).filter(t=>selFrames.has(fr(t)))}
function updateSelInfo(){let ts=selTimes();$('selInfo').textContent=ts.length?`Đã chọn ${ts.length} mốc ${LAYER_NAME[selLayer]} (${ts[0].toFixed(2)}–${ts.at(-1).toFixed(2)}s)`:'Kéo trên thanh để chọn vùng keyframe';for(let id of ['scaleRange','pasteRange','deleteRange','saveClip'])$(id).disabled=!ts.length;$('saveClip').disabled||=selLayer==='c'}
function dotDown(e,L,f){if(e.button!==0||recording||!allowsLayer(L))return;e.stopPropagation();let frames=selLayer===L&&selFrames.has(f)?[...selFrames]:[f];dotDrag={x:e.clientX,L,frames,copy:e.altKey,moved:false,df:0,w:$('rail').clientWidth};window.addEventListener('pointermove',dotMove);window.addEventListener('pointerup',dotUp,{once:true})}
function dotMove(e){if(!dotDrag)return;let dx=e.clientX-dotDrag.x;if(!dotDrag.moved&&Math.abs(dx)<4)return;dotDrag.moved=true;dotDrag.df=Math.round(dx/dotDrag.w*project.duration*project.fps);for(let f of dotDrag.frames){let b=markerButtons.get(dotDrag.L+f);if(b)b.style.left=Math.max(0,Math.min(100,(f+dotDrag.df)/project.fps/project.duration*100))+'%'}$('status').textContent=`${dotDrag.copy?'Sao chép':'Dời'} ${dotDrag.frames.length} mốc ${dotDrag.df>=0?'+':''}${(dotDrag.df/project.fps).toFixed(2)}s (giữ Alt khi bấm để sao chép)`}
function dotUp(){window.removeEventListener('pointermove',dotMove);let d=dotDrag;dotDrag=null;if(!d?.moved)return;dotDragged=true;setTimeout(()=>dotDragged=false,0);if(!d.df){refreshMarkers();return}snapshot();moveKeys(project,d.frames,d.df/project.fps,{copy:d.copy,layer:LAYER_LIB[d.L]});selLayer=d.L;selFrames=new Set(d.frames.map(f=>f+d.df).filter(f=>f>=0));afterEdit(`${d.copy?'Đã sao chép':'Đã dời'} ${d.frames.length} mốc ${(d.df/project.fps).toFixed(2)}s · Có thể hoàn tác`);seek(Math.max(0,time))}
$('rail').addEventListener('pointerdown',e=>{if(e.button!==0||!project||recording||e.target.closest('.dot'))return;let r=$('rail').getBoundingClientRect();railDrag={x0:e.clientX,r,L:workspaceLayer()};$('railSel').style.display='none';window.addEventListener('pointermove',railMove);window.addEventListener('pointerup',railUp,{once:true})});
function railMove(e){if(!railDrag)return;let {x0,r}=railDrag,a=Math.max(r.left,Math.min(x0,e.clientX)),b=Math.min(r.right,Math.max(x0,e.clientX));if(b-a<4)return;Object.assign($('railSel').style,{display:'block',left:(a-r.left)+'px',width:(b-a)+'px',top:railDrag.L==='c'?'50%':'0',height:'50%'})}
function railUp(e){window.removeEventListener('pointermove',railMove);let d=railDrag;railDrag=null;$('railSel').style.display='none';if(!d)return;let {x0,r}=d,toT=x=>Math.max(0,Math.min(1,(x-r.left)/r.width))*project.duration;if(Math.abs(e.clientX-x0)<4){selFrames.clear();seek(toT(e.clientX));return}let t1=toT(Math.min(x0,e.clientX)),t2=toT(Math.max(x0,e.clientX));if(!e.shiftKey||selLayer!==d.L)selFrames.clear();selLayer=d.L;for(let t of keyTimes(d.L))if(t>=t1-1e-9&&t<=t2+1e-9)selFrames.add(fr(t));refreshMarkers()}
function deleteSelection(){if(!allowsLayer(selLayer))return;let n=selFrames.size;if(!n)return;snapshot();deleteFrames(project,[...selFrames],{layer:LAYER_LIB[selLayer]});selFrames.clear();afterEdit(`Đã xoá ${n} mốc · Có thể hoàn tác`);seek(time)}
$('deleteRange').onclick=deleteSelection;
$('pasteRange').onclick=()=>{let ts=selTimes();if(!ts.length)return;let delta=nowT()-ts[0];if(Math.abs(delta)<1e-9){$('status').textContent='Tua tới mốc muốn dán trước';return}snapshot();moveKeys(project,ts.map(fr),delta,{copy:true,layer:LAYER_LIB[selLayer]});selFrames=new Set(ts.map(t=>fr(t+delta)));afterEdit(`Đã sao chép ${ts.length} mốc tới ${nowT().toFixed(2)}s`);seek(time)};
$('scaleRange').onclick=()=>{let ts=selTimes(),k=parseFloat($('scaleFactor').value);if(ts.length<2||!(k>0)){$('status').textContent='Chọn ≥ 2 mốc và hệ số > 0 (0.5 = nhanh gấp đôi)';return}snapshot();let r=scaleRange(project,ts[0],ts.at(-1),k,{layer:LAYER_LIB[selLayer]});selFrames=new Set(ts.map(t=>fr(ts[0]+(t-ts[0])*k)));afterEdit(`Đã co giãn ×${k} · các key phía sau dời ${r.shift>=0?'+':''}${r.shift.toFixed(2)}s`);seek(time)};
$('saveClip').onclick=()=>{if(selLayer==='c'){$('status').textContent='Đang chọn key camera · hãy chọn vùng trên hàng chuyển động';return}let id=needActor(),ts=selTimes();if(!id||ts.length<2){if(id)$('status').textContent='Chọn vùng ≥ 2 mốc';return}let name=prompt('Tên chuyển động (lưu vào thư viện của dự án):',id+'_clip');if(!name)return;snapshot();extractClip(project,id,ts[0],ts.at(-1),{name:name.trim(),label:name.trim()});fillMotions();$('motionSel').value=name.trim();afterEdit(`Đã lưu "${name}" (${(ts.at(-1)-ts[0]).toFixed(2)}s) vào thư viện chuyển động`)};
// --- notes (motion intent) ---
function renderNotes(){let el=$('notes');el.replaceChildren();el.classList.toggle('empty',!(project.notes||[]).length);for(let [i,n] of (project.notes||[]).entries()){let d=document.createElement('div');d.className='note';d.style.left=Math.min(100,n.t/project.duration*100)+'%';if(n.until!==undefined)d.style.width=Math.max(.6,(n.until-n.t)/project.duration*100)+'%';d.textContent=n.text;d.title=`${n.t.toFixed(2)}${n.until!==undefined?'–'+n.until.toFixed(2):''}s · ${n.text}\nBấm: tới · Nhấp đúp: sửa · Chuột phải: xoá`;d.style.top=(i%2)*15+'px';d.onclick=()=>seek(n.t);d.ondblclick=()=>{let t=prompt('Sửa ghi chú:',n.text);if(t==null)return;snapshot();n.text=t;afterEdit('Đã sửa ghi chú')};d.oncontextmenu=e=>{e.preventDefault();snapshot();project.notes.splice(i,1);afterEdit('Đã xoá ghi chú · Có thể hoàn tác')};el.append(d)}}
function doNote(){if(!project||recording)return;let ts=selTimes(),text=prompt('Ghi chú ý đồ tại '+nowT().toFixed(2)+'s (vd: A đấm thẳng, B né trái):');if(!text)return;snapshot();addNote(project,{t:ts.length>1?ts[0]:nowT(),until:ts.length>1?ts.at(-1):undefined,text,actor:selected?.actor});afterEdit('Đã thêm ghi chú')}
$('addNote').onclick=doNote;
// --- automatic check & AI report ---
function showFullReport(r){let el=$('validation');el.replaceChildren();let rows=[...r.validation.errors.map(m=>({sev:'error',message:m})),...r.validation.warnings.map(m=>({sev:'warning',message:m})),...r.motion.map(i=>({sev:i.severity,message:`${i.from?.toFixed?.(2)??''}${i.to!==undefined&&i.to!==i.from?'–'+i.to.toFixed(2):''}s ${i.message}`,fix:i.fix,i}))];
 if(!rows.length){el.textContent='✔ Không phát hiện lỗi chuyển động';}for(let row of rows.slice(0,120)){let d=document.createElement('div');d.className='issue '+row.sev;d.textContent=(row.sev==='error'?'✖ ':row.sev==='warning'?'⚠ ':'ℹ ')+row.message;if(row.fix)d.title='Cách sửa: '+row.fix;if(row.i?.from!==undefined)d.onclick=()=>{seek(row.i.from);let a=actors.find(a=>a.spec.id===row.i.actor);if(a)select({kind:'actor',actor:a.spec.id,g:a.root,label:a.spec.id})};el.append(d)}
 $('validationSummary').textContent=`Kiểm tra · ${r.summary.errors} lỗi · ${r.summary.warnings} cảnh báo`;$('validationBox').open=true;showTab('export')}
$('validateBtn').onclick=()=>{if(!project)return;let r=fullReport(project);showFullReport(r);$('status').textContent=`Kiểm tra chuyển động: ${r.summary.errors} lỗi, ${r.summary.warnings} cảnh báo · bấm từng dòng để tới chỗ lỗi`};
$('reportBtn').onclick=()=>{if(!project)return;let r=fullReport(project);showFullReport(r);save(new Blob([JSON.stringify(r,null,1)],{type:'application/json'}),'motion-report.json');$('status').textContent='Đã xuất motion-report.json · đưa cho Claude Code kèm project.json để tự sửa'};
$('promptBtn').onclick=()=>{if(!project)return;let txt=makePrompt(project,{aspect:aspectLabel()});save(new Blob([txt],{type:'text/plain'}),'prompt.txt');navigator.clipboard?.writeText(txt).catch(()=>{});$('status').textContent='Đã xuất prompt.txt (và chép vào clipboard)'};
for(let id of ['videoSize','gizmoOn','poseGround','mSide'])$(id).addEventListener('change',()=>{$(id).blur();invalidate()});
fillMotions();{let _load=load;load=function(p,...options){_load(p,...options);fillMotions();selFrames.clear();updateSelInfo()}}
// --- agent API in the browser console: same commands as the CLI ---
window.ams={version:APP_VERSION,catalog,get project(){return JSON.parse(JSON.stringify(project))},
 run(cmds){snapshot();let t=time,r=runCommands(project,Array.isArray(cmds)?cmds:[cmds]);load(r.project);seek(Math.min(t,project.duration));afterEdit('AI: đã chạy '+r.results.length+' lệnh');return r.results},
 report(){return fullReport(project)},prompt(o){return makePrompt(project,o)},brief(level='detailed'){return makeAiBrief(project,{level})},inspect(t=time){return inspect(project,t)},bake(o){return bakeProject(project,o)},load(json){snapshot();load(json);seek(0);autoSave()}};
$('bakeBtn').onclick=()=>{if(!project)return;$('status').textContent='Đang bake…';setTimeout(()=>{let {project:out,report}=bakeProject(project);save(new Blob([JSON.stringify(out)],{type:'application/json'}),'project-v011.json');$('status').textContent=`Đã xuất JSON chuẩn v0.11: ${report.keys} key, sai lệch tối đa ${report.maxJointError_mm} mm (ghi chú không có trong v0.11)`},20)};

// ======================= v0.14: manual editing comfort =======================
// Auto-key: batch edited channels and preserve other existing motion markers.
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('ams:'+k);localStorage.setItem('ams:'+k,v)}catch(e){return null}};
if(pref('autoKey')==='0')$('autoKey').checked=false;$('autoKey').onchange=()=>{pref('autoKey',$('autoKey').checked?'1':'0');$('autoKey').blur();$('status').textContent=$('autoKey').checked?'Auto-key BẬT: key độc lập, giữ nguyên tư thế các key khác':'Auto-key TẮT: nhớ bấm K để lưu'};
function autoCommit(){if(workspace()!=='animation'||!project||recording||!$('autoKey').checked||(!draft.size&&!camDraft))return;let t=time;if(commit())$('status').textContent='✓ Key độc lập tại '+t.toFixed(2)+'s · các key FK khác giữ nguyên (Ctrl+Z hoàn tác)' + (selected?.actor&&(project.tracks.some(x=>x.actor===selected.actor&&x.axis==='contact')||project.livePins?.some(x=>x.actor===selected.actor))?' · có khóa theo đoạn, dùng Tách khóa nếu cần':'')}
gizmo.addEventListener('mouseUp',()=>setTimeout(autoCommit,0));
canvas.addEventListener('pointerup',()=>{if(draft.size)setTimeout(autoCommit,0)});
let arrowTimer=null;window.addEventListener('keyup',e=>{if(/^Arrow/.test(e.code)&&$('tool').value!=='camera'&&draft.size){clearTimeout(arrowTimer);arrowTimer=setTimeout(autoCommit,250)}});
// --- quick joint picker ---
const GROUPS=[['Thân',j=>/^(hips|spine|chest|neck|head)$/.test(j)],['Tay trái',j=>/^L_(clavicle|shoulder|elbow|forearm|wrist)$/.test(j)],['Tay phải',j=>/^R_(clavicle|shoulder|elbow|forearm|wrist)$/.test(j)],['Chân trái',j=>/^L_(hip|knee|ankle)$/.test(j)],['Chân phải',j=>/^R_(hip|knee|ankle)$/.test(j)],['Ngón tay trái',j=>/^L_finger/.test(j)],['Ngón tay phải',j=>/^R_finger/.test(j)],['Ngón chân',j=>/_toe/.test(j)]];
const PARENT=Object.fromEntries(RIG.map(([n,p])=>[n,p])),CHILD={};for(let [n,p] of RIG)if(p&&!CHILD[p])CHILD[p]=n;
function syncPicker(){let el=$('jointPick'),s=selected;el.replaceChildren();if(!s?.actor&&s?.kind!=='object'){let o=document.createElement('option');o.textContent='— chọn nhân vật trên màn hình hoặc Tab —';o.value='';el.append(o);el.value='';return}
 if(s.kind==='object'){let o=document.createElement('option');o.textContent=s.label;el.append(o);return}
 let a=actors.find(a=>a.spec.id===s.actor),o=document.createElement('option');o.value='$root';o.textContent=s.actor+' · toàn thân (di chuyển / quay)';el.append(o);
 for(let [g,f] of GROUPS){let og=document.createElement('optgroup');og.label=g;for(let j of Object.keys(a.joints).filter(f)){let op=document.createElement('option');op.value=j;op.textContent=jointVN(j)+' · '+j;og.append(op)}el.append(og)}el.value=s.kind==='joint'?s.name:'$root'}
function pickJoint(actorId,name){let a=actors.find(a=>a.spec.id===actorId);if(!a)return;if(name!=='$root'&&!a.joints[name])name='$root';if(name==='$root'||!name)select({kind:'actor',actor:a.spec.id,g:a.root,label:a.spec.id});else select({kind:'joint',actor:a.spec.id,name,g:a.joints[name],label:a.spec.id+' / '+name});if($('tool').value==='camera')setTool('rotate');invalidate()}
$('jointPick').onchange=()=>{if(selected?.actor)pickJoint(selected.actor,$('jointPick').value);$('jointPick').blur()};
{let _sel=select;select=function(s){_sel(s);syncPicker();renderInspector()}}
// --- inspector: exact numbers for the selection (wheel = small step, Shift+wheel = big step, object uses its unit mm/cm/m) ---
function inspectorRows(){let s=selected;if(!s)return [];let g=s.g;const deg=(obj,ax)=>({get:()=>obj[ax]/rad,set:v=>{obj[ax]=v*rad},step:1,fine:.1,decimals:1,unit:'°'}),m=(obj,ax)=>({get:()=>obj[ax],set:v=>{obj[ax]=v},step:.01,fine:.005,decimals:3,unit:'m'});
 if(s.kind==='joint')return [['Xoay',['x','y','z'].map(ax=>({ax,...deg(g.rotation,ax)}))]];
 if(s.kind==='actor')return [['Vị trí (m)',['x','y','z'].map(ax=>({ax,...m(g.position,ax)}))],['Hướng',[{ax:'yaw',...deg(g.rotation,'y')}]]];
 let o=project?.objects?.[s.index],u=objectUnit(o),um=UNIT_META[u]||UNIT_META.cm;
 const uField=(obj,ax,minM)=>({get:()=>metersToUnit(obj[ax],u),set:v=>{let vm=unitToMeters(v,u);obj[ax]=minM!=null?Math.max(minM,vm):vm},step:um.step,fine:um.fine,decimals:um.decimals,unit:u});
 return [[`Vị trí (${u})`,['x','y','z'].map(ax=>({ax,...uField(g.position,ax,null)}))],['Xoay (°)',['x','y','z'].map(ax=>({ax,...deg(g.rotation,ax)}))],[`Kích thước (${u})`,['x','y','z'].map(ax=>({ax,...uField(g.scale,ax,.001)}))]]}
let inspInputs=[];
function renderInspector(){let el=$('inspector');el.replaceChildren();inspInputs=[];for(let [title,fields] of inspectorRows()){let lab=document.createElement('div');lab.className='inspTitle';lab.textContent=title;el.append(lab);for(let f of fields){let w=document.createElement('label');w.className='insp';w.textContent=f.ax.toUpperCase();let i=document.createElement('input');i.type='number';i.step=f.step;i.title=f.unit==='°'?'độ · cuộn chuột: ±1° (Shift ±10°)':`đơn vị ${f.unit} · cuộn chuột: ±${f.step}${f.unit}`;
  const apply=v=>{if(!Number.isFinite(v)||!selected)return;playing=false;f.set(v);if(selected.kind==='joint')clampJoint(selected.g);rememberNode(selected.g);invalidate();draw()};
  i.onchange=()=>{apply(parseFloat(i.value));autoCommit()};i.onkeydown=e=>{if(e.key==='Enter')i.blur()};
  i.addEventListener('wheel',e=>{e.preventDefault();let v=f.get()+(e.deltaY<0?1:-1)*f.step*(e.shiftKey?10:1),dec=f.decimals??(f.unit==='°'?1:3);apply(+v.toFixed(4));i.value=+v.toFixed(dec);clearTimeout(i._t);i._t=setTimeout(autoCommit,400)},{passive:false});
  w.append(i);el.append(w);inspInputs.push([i,f])}}updateInspector()}
function updateInspector(){for(let [i,f] of inspInputs)if(document.activeElement!==i)i.value=+f.get().toFixed(f.decimals??(f.unit==='°'?1:3))}
{let _draw=draw;draw=function(){_draw();updateInspector()}}
// --- keyboard: [ parent, ] child, Tab next character, R reset joint ---
window.addEventListener('keydown',e=>{if(workspace()!=='animation'||!project||recording||editingText(e)||e.ctrlKey||e.metaKey||e.altKey||$('helpDlg').open)return;let c=e.code;
 if(c==='Tab'){e.preventDefault();if(!actors.length)return;let i=actors.findIndex(a=>a.spec.id===selected?.actor),n=actors[(i+(e.shiftKey?-1:1)+actors.length)%actors.length];pickJoint(n.spec.id,selected?.kind==='joint'?selected.name:'$root');return}
 if((c==='BracketLeft'||c==='BracketRight')&&selected?.actor){e.preventDefault();let cur=selected.kind==='joint'?selected.name:null,next=c==='BracketLeft'?(cur?PARENT[cur]:null):(cur?CHILD[cur]:'hips');pickJoint(selected.actor,next||'$root');return}
 if(c==='KeyR'&&selected){e.preventDefault();if(e.repeat)return;playing=false;let g=selected.g;if(selected.kind==='joint')g.rotation.set(0,0,0);else if(selected.kind==='object')g.rotation.set(0,0,0);else return;rememberNode(g);draw();$('status').textContent=selected.label+' về 0°';autoCommit()}},true);
// --- loop playback inside the selected key range ---
{let _toggle=togglePlay;togglePlay=function(){let ts=selTimes();if(!playing&&$('loopSel').checked&&ts.length>1&&(time<ts[0]||time>=ts.at(-1)))time=ts[0];_toggle()}}
$('play').onclick=()=>togglePlay();
// --- collapsible panels remember their state ---
for(let d of document.querySelectorAll('details[data-key]')){let v=pref('panel:'+d.dataset.key);if(v!==null)d.open=v==='1';d.addEventListener('toggle',()=>pref('panel:'+d.dataset.key,d.open?'1':'0'))}
syncPicker();
// checkboxes give focus back so Space / shortcuts keep working
for(let cb of document.querySelectorAll('input[type=checkbox]'))cb.addEventListener('change',()=>cb.blur());

// ======================= v0.15: UI shell (tabs, floating toolbar, help) =======================
function showTab(name){if(document.querySelector(`.tabs button[data-tab="${name}"]`)?.classList.contains('rc8Off'))return;if(!document.querySelector(`.tab[data-tab="${name}"]`))name='edit';for(let b of document.querySelectorAll('.tabs button'))b.classList.toggle('on',b.dataset.tab===name);for(let t of document.querySelectorAll('.tab'))t.classList.toggle('on',t.dataset.tab===name);pref('tab',name)}
for(let b of document.querySelectorAll('.tabs button'))b.addEventListener('click',()=>{showTab(b.dataset.tab);b.blur()});
showTab(pref('tab')||'edit');
// floating toolbar drives the (hidden) tool / axis / camera selects, and mirrors keyboard changes
for(let b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>{if(recording)return;setTool(b.dataset.tool);b.blur();syncToolbar();invalidate()});
for(let b of document.querySelectorAll('[data-axis]'))b.addEventListener('click',()=>{setAxis(b.dataset.axis);b.blur();syncToolbar()});
for(let b of document.querySelectorAll('[data-cam]'))b.addEventListener('click',()=>{$('cameraMode').value=b.dataset.cam;$('cameraMode').onchange();b.blur();syncToolbar();invalidate()});
function syncToolbar(){let t=$('tool').value,a=$('axis').value,c=$('cameraMode').value;
 for(let b of document.querySelectorAll('[data-tool]'))b.classList.toggle('on',b.dataset.tool===t);
 for(let b of document.querySelectorAll('[data-axis]'))b.classList.toggle('on',b.dataset.axis===a);
 for(let b of document.querySelectorAll('[data-cam]'))b.classList.toggle('on',b.dataset.cam===c);
 $('axisSeg').classList.toggle('dim',t==='camera'||t==='ik');$('camSeg').classList.toggle('dim',t!=='camera')}
{let _d=draw;draw=function(){_d();syncToolbar()}}
window.addEventListener('keyup',syncToolbar);syncToolbar();
// help dialog
$('helpBtn').onclick=()=>{$('helpDlg').showModal();$('helpBtn').blur()};$('helpClose').onclick=()=>$('helpDlg').close();
$('helpDlg').addEventListener('click',e=>{if(e.target===$('helpDlg'))$('helpDlg').close()});
window.addEventListener('keydown',e=>{if(e.key==='?'&&!editingText(e)&&!$('helpDlg').open){e.preventDefault();$('helpDlg').showModal()}});
// full status text on hover (the bar truncates long messages)
new MutationObserver(()=>{$('status').title=$('status').textContent}).observe($('status'),{childList:true,characterData:true,subtree:true});
// context hint at the bottom of the viewport follows the active tool
const TOOL_HINT={rotate:'Bấm khớp để chọn · kéo vòng màu để xoay · chỉnh số chính xác ở cột phải',move:'Bấm nhân vật / vật thể · kéo mũi tên màu để di chuyển theo trục',scale:'Vật thể: kéo khối màu theo trục · Nhân vật: kéo lên/xuống hoặc ↑↓ để đổi chiều cao (lưu vào kho)',ik:'Kéo chấm cam ở cổ tay/cổ chân · chấm xanh: khuỷu, gối · kéo đầu / cổ / ngực / cột sống để uốn thân · kéo hông để dời cả người · vai để nhún vai'},CAM_HINT={orbit:'Kéo trái để xoay quanh điểm nhìn · kéo phải hoặc Shift + kéo để dịch · lăn chuột để zoom',pan:'Kéo để dịch camera ngang / dọc · lăn chuột để zoom',fly:'Kéo để đổi hướng nhìn · WASD đi, Q/E xuống/lên · lăn chuột để zoom'};
{let _s=syncToolbar;syncToolbar=function(){_s();let t=$('tool').value,h=t==='camera'?CAM_HINT[$('cameraMode').value]:TOOL_HINT[t];if(h&&$('navHint').textContent!==h)$('navHint').textContent=h}}
{let upd=()=>{let w=$('motionSel').value==='walk';$('motionHint').textContent=w?'Quãng đường âm = bước lùi, vẫn nhìn về phía trước.':'Chọn nhân vật trước. Chuyển động nối từ tư thế hiện tại, tự khoá chân và ghi chú.'};$('motionSel').addEventListener('change',upd);upd()}
syncToolbar();
// while the help dialog is open, shortcuts are paused and Esc only closes it
window.addEventListener('keydown',e=>{if(!$('helpDlg').open)return;if(e.key==='Escape'||e.key==='?'){e.preventDefault();$('helpDlg').close()}e.stopImmediatePropagation()},true);

// ======================= v0.16: named props =======================
// Name / description of the selected prop (one undo step per edit, autosaved, exported in JSON + prompt)
let objEditSnap=false;const selObj=()=>selected?.kind==='object'?selected.index:null;
function updateObjMetricsUI(){
 let i=selObj(),box=$('objMetricsBox');if(i==null||!box||!project?.objects?.[i])return;
 let o=project.objects[i],g=props[i],u=objectUnit(o),sz=g?g.scale.toArray():o.size,pos=g?g.position.toArray():o.position;
 let bBox=g?new T.Box3().setFromObject(g):null,botM=bBox?bBox.min.y:pos[1]-sz[1]/2,topM=bBox?bBox.max.y:pos[1]+sz[1]/2;
 let hits=playing?[]:sceneCollisionsAt(project,time,{self:false}).filter(h=>h.target===i||h.viaProp===i||h.objectIndex===i||h.otherObjectIndex===i);
 let hitHtml=hits.length?`<div class="hitWarn">⚡ Đang va chạm: ${hits.slice(0,2).map(h=>h.label).join(' · ')}</div>`:'<div class="hitOk">✓ Không va chạm tại mốc hiện tại</div>';
 box.innerHTML=`<div>Kích thước (${u}): <b>${formatDimensions(sz,u)}</b>${u!=='m'?` <span class="hint">(${formatDimensions(sz,'m')})</span>`:''}</div>`+
  `<div>Đáy → sàn: <b>${formatScalar(botM,u)}</b> · Đỉnh: <b>${formatScalar(topM,u)}</b> · Đáy: <b>${(Math.abs(sz[0]*sz[2])).toFixed(2)} m²</b></div>`+hitHtml;
}
function syncObjCard(){let i=selObj(),card=$('objCard');card.hidden=i==null;$('handCard').hidden=i!=null;$('jointPick').hidden=i!=null;$('jointCardTitle').textContent=i!=null?`Vị trí · xoay · kích thước (${objectUnit(project?.objects?.[i])})`:'Khớp';if(i==null)return;let o=project.objects[i];if(document.activeElement!==$('objName'))$('objName').value=objectName(o,i);if(document.activeElement!==$('objDesc'))$('objDesc').value=o.desc||'';$('objShape').value=PROP_SHAPES[o.shape]?o.shape:'';if($('objUnit'))$('objUnit').value=objectUnit(o);if($('objTerrain'))$('objTerrain').checked=!!o.terrain;updateObjMetricsUI()}
function editObj(field,v){let i=selObj();if(i==null)return;if(!objEditSnap){snapshot();objEditSnap=true}let o=project.objects[i];if(field==='desc'){v=v.trim();if(v)o.desc=v;else delete o.desc}else o.name=v;renderLegend();renderLabels(true)}
function finishObjEdit(){let i=selObj();if(i!=null){let o=project.objects[i];if(!(o.name||'').trim())o.name=`Vật thể ${i+1}`;o.name=o.name.trim();selected.label=o.name;$('selection').textContent=o.name;syncObjCard();renderLegend();renderLabels(true)}if(objEditSnap){objEditSnap=false;autoSave();$('status').textContent='Đã lưu tên / mô tả vật thể · Ctrl+Z để hoàn tác'}}
$('objName').addEventListener('input',()=>editObj('name',$('objName').value));$('objDesc').addEventListener('input',()=>editObj('desc',$('objDesc').value));
for(let id of ['objName','objDesc']){$(id).addEventListener('change',finishObjEdit);$(id).addEventListener('blur',finishObjEdit)}
$('objName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('objName').blur()}});
{let _sel=select;select=function(s){if(objEditSnap)finishObjEdit();_sel(s);syncObjCard();renderLabels(true)}}
// Legend: click a row to select that character / prop
{let _rl=renderLegend;renderLegend=function(){_rl();[...$('legend').children].forEach((row,k)=>{row.title='Bấm để chọn';row.onclick=()=>{if(recording)return;if(k<actors.length){let a=actors[k];select({kind:'actor',actor:a.spec.id,g:a.root,label:a.spec.id})}else{let i=k-actors.length;select({kind:'object',index:i,g:props[i],label:objectName(project.objects[i],i)});if($('tool').value==='camera')setTool('move')}invalidate()}})}}
// Floating name tags over props (DOM overlay: never captured in the recorded video)
let labelEls=[];
// Name tags: props (top of the box) and characters (above the head). DOM overlay → never in the recorded video.
function renderLabels(force){let box=$('labels');if(!project||!box)return;let show=$('showLabels').checked&&!recording;box.style.display=show?'':'none';if(!show)return;
 let n=props.length+actors.length;if(force||labelEls.length!==n){box.replaceChildren();labelEls=[];props.forEach((g,i)=>{let d=document.createElement('div');d.className='objLabel';d.style.setProperty('--c',outlineColor(actors.length+i));box.append(d);labelEls.push(d)});actors.forEach((a,k)=>{let d=document.createElement('div');d.className='objLabel charLabel';d.style.setProperty('--c',outlineColor(k));box.append(d);labelEls.push(d)})}
 let w=$('view').clientWidth,h=$('view').clientHeight,v=new T.Vector3(),c=new T.Vector3();
 const place=(d,anchorTop,anchorMid,text,tip,on)=>{if(d.textContent!==text)d.textContent=text;d.title=tip||'';let p=anchorTop.project(camera),m=anchorMid.project(camera),vis=m.z<1&&m.z>-1&&Math.abs(m.x)<1.05&&Math.abs(m.y)<1.05;d.style.display=vis?'':'none';if(!vis)return;
  let x=((p.z<1?p.x:m.x)+1)/2*w,y=(1-(p.z<1?p.y:m.y))/2*h;d.style.left=Math.min(w-60,Math.max(60,x)).toFixed(1)+'px';d.style.top=Math.min(h-4,Math.max(24,y)).toFixed(1)+'px';d.classList.toggle('on',!!on)};
 props.forEach((g,i)=>{let o=project.objects[i],u=objectUnit(o),dimOn=$('showDims')?.checked;g.getWorldPosition(c);v.copy(c);v.y+=Math.abs(g.scale.y)/2;let txt=objectName(o,i)+(dimOn?` · ${formatDimensions(g.scale.toArray(),u)}`:'');place(labelEls[i],v.clone(),c.clone(),txt,o.desc,selected?.kind==='object'&&selected.index===i)});
 actors.forEach((a,k)=>{a.joints.head.getWorldPosition(c);v.copy(c);v.y+=.24;let sp=a.spec,dimOn=$('showDims')?.checked,hCm=(estimateHeightM(sp.bodyScale||1,sp.bodyProportions)*100).toFixed(0);let base=sp.name?`${sp.id} · ${sp.name}`:sp.id;place(labelEls[props.length+k],v.clone(),c.clone(),base+(dimOn?` · ${hCm} cm`:''),sp.desc,selected?.actor===sp.id)})}
{let _d=draw;draw=function(){_d();renderLabels()}}
$('showLabels').addEventListener('change',()=>{pref('labels',$('showLabels').checked?'1':'0');renderLabels(true);invalidate()});if(pref('labels')==='0')$('showLabels').checked=false;
{let _load=load;load=function(p,...options){_load(p,...options);renderLabels(true);syncObjCard()}}

// ======================= v0.17: add / duplicate / delete props, character names =======================
function rebuildScene(){let t=time;load(project);seek(Math.min(t,project.duration))}
function selectObjIndex(i){select({kind:'object',index:i,g:props[i],label:objectName(project.objects[i],i)});if($('tool').value==='camera'||$('tool').value==='ik')setTool('move')}
function syncPropEquip(s){let el=$('propEquipWho'),cur=el.value;el.replaceChildren(new Option('Đặt vào cảnh (không cầm)','floor'));for(let a of actors)for(let j of ['R_wrist','L_wrist'])el.append(new Option(`${a.spec.id}${a.spec.name?' · '+a.spec.name:''} — ${HOLD_JOINTS[j]}`,a.spec.id+'|'+j));let wanted=s?.actor?s.actor+'|'+(s.name==='L_wrist'?'L_wrist':s.name==='R_wrist'?'R_wrist':cur.startsWith(s.actor+'|')?cur.split('|')[1]:'R_wrist'):cur;if(!el.dataset.ready&&actors.length){wanted=actors[0].spec.id+'|R_wrist';el.dataset.ready='1'}if([...el.options].some(o=>o.value===wanted))el.value=wanted;else if(actors.length)el.value=actors[0].spec.id+'|R_wrist'}
function doAddProp(key){let d=PROP_SHAPES[key];if(!d||!project||recording)return;playing=false;let st=viewState(),target=$('propEquipWho').value,auto=target!=='floor'&&Object.hasOwn(AUTO_GRIP_FRACTION,key),[who,j]=target.split('|');if(auto&&handOccupied(project,who,j,nowT())>=0){$('status').textContent='Tay này đang cầm vật thể khác. Chọn tay còn lại hoặc thả vật thể trước.';return}if(draft.size)commit();snapshot();let position=[+st[3].toFixed(2),+(d.size[1]/2).toFixed(3),+st[5].toFixed(2)],i=auto?addEquippedProp(project,key,who,j,nowT(),{position}):addObject(project,{name:d.label,desc:d.desc,shape:key,color:d.color,size:d.size.slice(),position});rebuildScene();selectObjIndex(i);setTool('move');autoSave();$('status').textContent=auto?`${who} — ${HOLD_JOINTS[j]} đang cầm ${objectName(project.objects[i],i)} · đã tự đặt chuôi vào tay`:`Đã thêm ${objectName(project.objects[i],i)} vào cảnh`;}
{let _sel=select;select=function(s){_sel(s);syncPropEquip(s)}}
{let _load=load;load=function(p,...options){_load(p,...options);syncPropEquip()}}

function doAddObject(){if(!project||recording)return;playing=false;let st=viewState();snapshot();let i=addObject(project,{position:[+st[3].toFixed(2),.25,+st[5].toFixed(2)],size:[.5,.5,.5]});rebuildScene();selectObjIndex(i);setTool('move');showTab('edit');autoSave();$('status').textContent=`Đã thêm "${objectName(project.objects[i],i)}" · gõ tên ở tab Chỉnh, kéo mũi tên để đặt vị trí`;setTimeout(()=>{$('objName').focus();$('objName').select()},30)}
function doDuplicateObject(){let i=selObj();if(i==null||recording)return;playing=false;snapshot();let j=duplicateObject(project,i,time);rebuildScene();selectObjIndex(j);autoSave();$('status').textContent=`Đã nhân bản thành "${objectName(project.objects[j],j)}"`}
function doDeleteObject(){let i=selObj();if(i==null||recording)return;playing=false;let name=objectName(project.objects[i],i);snapshot();removeObject(project,i);rebuildScene();select(null);autoSave();$('status').textContent=`Đã xoá "${name}" · Ctrl+Z để hoàn tác`}
$('addObj').onclick=()=>{doAddObject();$('addObj').blur()};$('addObj2').onclick=doAddObject;$('dupObj').onclick=doDuplicateObject;
{let sel=$('objShape'),groups={};sel.append(new Option('Hộp',''));for(let [k,d] of Object.entries(PROP_SHAPES))(groups[d.group]??=[]).push([k,d]);
 for(let [g,items] of Object.entries(groups)){let og=document.createElement('optgroup');og.label=g;for(let [k,d] of items)og.append(new Option(d.label,k));sel.append(og)}
 sel.onchange=()=>{let i=selObj();if(i==null||recording)return;snapshot();let o=project.objects[i];if(sel.value)o.shape=sel.value;else delete o.shape;rebuildScene();selectObjIndex(i);autoSave();invalidate();sel.blur();$('status').textContent='Đã đổi hình dáng · kích thước giữ nguyên, chỉnh bằng Co giãn nếu cần'};
 let host=$('propLib');for(let [g,items] of Object.entries(groups)){let h=document.createElement('div');h.className='proplabel';h.textContent=g;let grid=document.createElement('div');grid.className='propgrid';for(let [k,d] of items){let b=document.createElement('button'),u=d.unit||'cm',dim=formatDimensions(d.size,u);b.innerHTML=`<span>${d.label}</span><small>${dim}</small>`;b.title=`Thêm ${d.label} (${dim}) theo lựa chọn tay hoặc đặt vào cảnh`;b.onclick=()=>{doAddProp(k);b.blur()};grid.append(b)}host.append(h,grid)}}$('delObj').onclick=doDeleteObject;
// Character display name / description (id stays the key used by tracks)
let charEditSnap=false;const selChar=()=>selected?.actor?project.characters.find(c=>c.id===selected.actor):null;
function syncCharCard(){let c=selChar();$('charCard').hidden=!c;if(!c)return;if(c.name&&selected){let t=`${c.id} · ${c.name}`+(selected.kind==='joint'?' / '+selected.name:'');if($('selection').textContent!==t)$('selection').textContent=t}$('charId').textContent='mã '+c.id;if(document.activeElement!==$('charName'))$('charName').value=c.name||'';if(document.activeElement!==$('charDesc'))$('charDesc').value=c.desc||''}
function editChar(field,v){let c=selChar();if(!c)return;if(!charEditSnap){snapshot();charEditSnap=true}v=field==='name'?v:v.trim();if(v.trim())c[field]=v;else delete c[field];renderLegend();renderLabels(true)}
function finishCharEdit(){let c=selChar();if(c&&typeof c.name==='string'){c.name=c.name.trim();if(!c.name)delete c.name}syncCharCard();if(charEditSnap){charEditSnap=false;autoSave();renderLegend();renderLabels(true);$('status').textContent='Đã lưu tên / mô tả nhân vật · Ctrl+Z để hoàn tác'}}
$('charName').addEventListener('input',()=>editChar('name',$('charName').value));$('charDesc').addEventListener('input',()=>editChar('desc',$('charDesc').value));
for(let id of ['charName','charDesc']){$(id).addEventListener('change',finishCharEdit);$(id).addEventListener('blur',finishCharEdit)}
$('charName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('charName').blur()}});
{let _sel=select;select=function(s){if(charEditSnap)finishCharEdit();_sel(s);syncCharCard()}}
{let _load=load;load=function(p,...options){_load(p,...options);syncCharCard()}}

// ======================= v0.18: ai-brief.json =======================
if(pref('briefLevel'))$('briefLevel').value=pref('briefLevel');$('briefLevel').addEventListener('change',()=>pref('briefLevel',$('briefLevel').value));
$('briefBtn').onclick=()=>{if(!project||recording)return;playing=false;$('status').textContent='Đang tạo ai-brief.json…';$('briefBtn').disabled=true;setTimeout(()=>{try{let lv=$('briefLevel').value,b=makeAiBrief(project,{level:lv}),txt=stringifyBrief(b);save(new Blob([txt],{type:'application/json'}),'ai-brief.json');let kb=txt.length/1024,size=kb>1024?(kb/1024).toFixed(1)+' MB':Math.round(kb)+' KB';
 $('status').textContent=`Đã xuất ai-brief.json (${size}, ${b.beats.length} nhịp, ${b.trajectory.samples} mẫu)`+(kb>400?' · file lớn: AI chat giới hạn độ dài thì chọn mức Chuẩn':'')}catch(e){$('status').textContent='Không tạo được ai-brief: '+e.message}finally{$('briefBtn').disabled=false}},20)};

// ======================= v0.19: characters hold and release props =======================
const _hv=new T.Vector3(),_hq=new T.Quaternion(),_he=new T.Euler(),_ho=new T.Quaternion();
function applyAttachments(t){if(!project)return;props.forEach((g,i)=>{if(draft.has(g))return;let h=attachAt(project,i,t);if(!h)return;let a=actors.find(a=>a.spec.id===h.to),j=a?.joints[h.joint];if(!j)return;j.updateWorldMatrix(true,false);j.getWorldPosition(_hv);j.getWorldQuaternion(_hq);
 g.position.set(...h.offset).applyQuaternion(_hq).add(_hv);_ho.setFromEuler(_he.set(h.rot[0]*rad,h.rot[1]*rad,h.rot[2]*rad,'XYZ'));g.quaternion.copy(_hq).multiply(_ho)})}
{let _ad=applyDraft;applyDraft=function(){_ad();applyAttachments(time)}}
// moving / rotating a held prop changes the grip of the current hold (saved with the keyframe)
{let _c=commit;commit=function(which){let regrip=[];if(project&&which!=='c')props.forEach((g,i)=>{if(!draft.has(g)||(which==='selected'&&selected?.g!==g))return;let h=attachAt(project,i,time);if(h)regrip.push({i,h,pos:g.getWorldPosition(new T.Vector3()),q:g.getWorldQuaternion(new T.Quaternion())})});let before=revision,committed=_c(which);
 if(!regrip.length||revision===before)return committed;for(let r of regrip){let a=actors.find(a=>a.spec.id===r.h.to),j=a?.joints[r.h.joint];if(!j)continue;j.updateWorldMatrix(true,false);let jp=j.getWorldPosition(new T.Vector3()),jq=j.getWorldQuaternion(new T.Quaternion()),inv=jq.clone().invert();
  let off=r.pos.clone().sub(jp).applyQuaternion(inv),rq=inv.multiply(r.q),e=new T.Euler().setFromQuaternion(rq,'XYZ'),tr=project.tracks.find(x=>x.actor==='@object:'+r.i&&x.axis==='attach'),k=tr?.keys.find(k=>Math.abs(k[0]-r.h.from)<1e-9);
  if(k)k[1]={...k[1],offset:off.toArray().map(v=>+v.toFixed(4)),rot:[e.x,e.y,e.z].map(v=>+(v/rad).toFixed(2))}}revision++;autoSave();invalidate();draw();$('status').textContent='Đã chỉnh kiểu cầm (áp dụng cho cả lần cầm này) · Ctrl+Z để hoàn tác';return committed}}
// hold panel
function fillHoldWho(){let el=$('holdWho'),cur=el.value;el.replaceChildren();for(let a of actors)for(let [j,lab] of Object.entries(HOLD_JOINTS)){let o=document.createElement('option');o.value=a.spec.id+'|'+j;o.textContent=`${a.spec.name?a.spec.id+' · '+a.spec.name:a.spec.id} — ${lab}`;el.append(o)}if(cur&&[...el.options].some(o=>o.value===cur))el.value=cur}
function nearestHand(i){let g=props[i],v=g.getWorldPosition(new T.Vector3()),best=null,bd=Infinity;for(let a of actors)for(let j of ['R_wrist','L_wrist']){let d=a.joints[j].getWorldPosition(new T.Vector3()).distanceTo(v);if(d<bd){bd=d;best=a.spec.id+'|'+j}}return best}
function syncHoldCard(){let i=selObj();$('holdCard').hidden=i==null;if(i==null)return;fillHoldWho();let h=attachAt(project,i,time),holds=propHolds(project,i);
 if(h){let a=project.characters.find(c=>c.id===h.to);$('holdState').textContent=`Đang được ${a?.name?h.to+' · '+a.name:h.to} cầm (${HOLD_JOINTS[h.joint]||h.joint}) từ ${h.from.toFixed(2)}s`;$('holdWho').value=h.to+'|'+h.joint}
 else{$('holdState').textContent=holds.length?`Tự do lúc này · có ${holds.length} lần cầm: `+holds.map(x=>`${x.by} ${x.from.toFixed(1)}–${x.to.toFixed(1)}s`).join(', '):'Tự do (chưa ai cầm)';if(document.activeElement!==$('holdWho')){let n=nearestHand(i);if(n)$('holdWho').value=n}}
 $('releaseBtn').disabled=$('dropBtn').disabled=$('snapGripBtn').disabled=!h}
function holdAction(fn,msg){let i=selObj();if(i==null||recording)return;playing=false;if(draft.size)commit();snapshot();try{let r=fn(i);rebuildScene();selectObjIndex(i);autoSave();$('status').textContent=msg(r,i)}catch(e){history.pop();$('status').textContent=e.message}}
$('grabBtn').onclick=()=>holdAction(i=>{let [who,j]=$('holdWho').value.split('|'),opt={handPreset:$('autoHand').checked?'auto':null};return !$('keepGripPose').checked&&/^[LR]_wrist$/.test(j)?equipObject(project,i,who,j,time,opt):grabObject(project,i,who,j,time,opt)},(r,i)=>`Đã gắn "${objectName(project.objects[i],i)}" tại ${nowT().toFixed(2)}s`);
$('releaseBtn').onclick=()=>holdAction(i=>releaseObject(project,i,time,{handPreset:$('autoHand').checked?'auto':null}),(r,i)=>`Đã thả "${objectName(project.objects[i],i)}" tại ${r.t.toFixed(2)}s · tua tới sau rồi kéo vật thể tới chỗ rơi (tự keyframe)`);
$('dropBtn').onclick=()=>holdAction(i=>dropObject(project,i,time),(r,i)=>`⤓ "${objectName(project.objects[i],i)}" rơi xuống sàn lúc ${r.landAt.toFixed(2)}s tại x=${r.landing[0]}, z=${r.landing[2]} · chỉnh lại keyframe tuỳ ý`);
$('snapGripBtn').onclick=()=>holdAction(i=>snapToHand(project,i,time),(r,i)=>`Đã đặt "${objectName(project.objects[i],i)}" khít vào lòng bàn tay · xoay vật thể nếu muốn đổi hướng`);
$('holdWho').addEventListener('change',()=>$('holdWho').blur());
{let _sel=select;select=function(s){_sel(s);syncHoldCard()}}
{let _sk=seek;seek=function(t){_sk(t);syncHoldCard()}}
{let _load=load;load=function(p,...options){_load(p,...options);syncHoldCard()}}

// ======================= v0.19: JSON panel (copy out / paste in) =======================
let jsonDirty=false;
function jsonInfo(msg,kind){let el=$('jsonInfo');el.textContent=msg;el.className='hint'+(kind?' '+kind:'')}
const jsonSize=t=>{let kb=new Blob([t]).size/1024;return kb>1024?(kb/1024).toFixed(1)+' MB':Math.max(1,Math.round(kb))+' KB'};
function fillJson(txt,label){$('jsonText').value=txt;jsonDirty=false;$('jsonText').scrollTop=0;jsonInfo(`${label} · ${jsonSize(txt)} · ${txt.split('\n').length} dòng`)}
function fillProject(){fillJson(stringifyProject(project),'Project hiện tại')}
function openJson(){if(!project)return;playing=false;if(!jsonDirty||!$('jsonText').value.trim())fillProject();$('jsonDlg').showModal();$('jsonText').focus();$('jsonText').setSelectionRange(0,0)}
$('jsonBtn').onclick=()=>{openJson();$('jsonBtn').blur()};$('jsonBtn2').onclick=openJson;$('jsonClose').onclick=()=>$('jsonDlg').close();
$('jsonDlg').addEventListener('click',e=>{if(e.target===$('jsonDlg'))$('jsonDlg').close()});
window.addEventListener('keydown',e=>{if(!$('jsonDlg').open)return;if(e.key==='Escape'){e.preventDefault();$('jsonDlg').close()}e.stopImmediatePropagation()},true);
$('jsonText').addEventListener('input',()=>{jsonDirty=true;jsonInfo('Đã sửa · bấm Kiểm tra hoặc Nạp vào cảnh')});
$('jsonFill').onclick=fillProject;
$('jsonFillBrief').onclick=()=>{jsonInfo('Đang tạo ai-brief…');setTimeout(()=>{try{fillJson(stringifyBrief(makeAiBrief(project,{level:$('briefLevel').value})),'ai-brief ('+$('briefLevel').selectedOptions[0].textContent.split('·')[0].trim()+')')}catch(e){jsonInfo(e.message,'err')}},20)};
$('jsonClear').onclick=()=>{$('jsonText').value='';jsonDirty=true;$('jsonText').focus();jsonInfo('Ô trống · dán JSON vào (Cmd/Ctrl+V)')};
$('jsonCopy').onclick=async()=>{let t=$('jsonText').value;if(!t.trim()){jsonInfo('Ô đang trống','err');return}try{await navigator.clipboard.writeText(t);jsonInfo(`✓ Đã sao chép ${jsonSize(t)} vào clipboard`,'ok')}catch(e){$('jsonText').focus();$('jsonText').select();let okc=false;try{okc=document.execCommand('copy')}catch(_){}jsonInfo(okc?`✓ Đã sao chép ${jsonSize(t)}`:'Trình duyệt chặn sao chép tự động · nội dung đã được bôi đen, bấm Cmd/Ctrl+C',okc?'ok':'err')}};
$('jsonPaste').onclick=async()=>{try{let t=await navigator.clipboard.readText();if(!t.trim()){jsonInfo('Clipboard trống','err');return}$('jsonText').value=t;jsonDirty=true;checkJson()}catch(e){$('jsonText').focus();$('jsonText').select();jsonInfo('Trình duyệt chặn đọc clipboard · bấm vào ô rồi Cmd/Ctrl+V','err')}};
function jsonKind(v){if(Array.isArray(v))return v.length&&v.every(x=>x&&typeof x.op==='string')?'commands':'unknown';if(v&&typeof v==='object'){if(Array.isArray(v.commands))return 'commands';if(v.format==='ai-motion-studio/ai-brief')return 'brief';if(Array.isArray(v.characters)&&Array.isArray(v.tracks))return 'project'}return 'unknown'}
function parseJsonBox(){let t=$('jsonText').value.trim();if(!t)throw Error('Ô đang trống · dán JSON vào trước');try{return JSON.parse(t)}catch(e){let m=/position (\d+)/.exec(e.message),where='';if(m){let pos=+m[1],before=t.slice(0,pos),line=before.split('\n').length,col=pos-before.lastIndexOf('\n');where=` (dòng ${line}, cột ${col})`;$('jsonText').focus();$('jsonText').setSelectionRange(pos,Math.min(t.length,pos+1))}throw Error('JSON sai cú pháp'+where+': '+e.message.replace(/ in JSON at position \d+.*$/,''))}}
function checkJson(){try{let v=parseJsonBox(),k=jsonKind(v);
 if(k==='project'){let r=validate(migrate(v));if(r.errors.length){jsonInfo(`Project có ${r.errors.length} lỗi: ${r.errors.slice(0,3).join(' · ')}`,'err');return null}jsonInfo(`✓ Project hợp lệ · ${v.characters.length} nhân vật, ${(v.objects||[]).length} vật thể, ${v.duration}s${r.warnings.length?' · '+r.warnings.length+' cảnh báo':''} · Nạp sẽ thay toàn bộ cảnh`,'ok');return {k,v}}
 if(k==='commands'){let cmds=Array.isArray(v)?v:v.commands,r=runCommands(project,cmds),bad=r.results.filter(x=>!x.ok);if(bad.length){jsonInfo(`${bad.length}/${cmds.length} lệnh lỗi: `+bad.slice(0,3).map(b=>`#${b.i} ${b.op}: ${b.error}`).join(' · '),'err');return null}jsonInfo(`✓ ${cmds.length} lệnh hợp lệ · Nạp sẽ áp vào cảnh hiện tại`,'ok');return {k,v:cmds,result:r.project}}
 if(k==='brief'){jsonInfo('Đây là ai-brief (để gửi AI đọc), không nạp vào cảnh được · dán project.json hoặc danh sách lệnh','err');return null}
 jsonInfo('Không nhận ra JSON này · cần project (có characters + tracks) hoặc danh sách lệnh [{"op":…}]','err');return null}catch(e){jsonInfo(e.message,'err');return null}}
$('jsonCheck').onclick=checkJson;
$('jsonApply').onclick=()=>{let c=checkJson();if(!c||recording)return;let t=time;snapshot();try{if(c.k==='project'){load(c.v);seek(0);$('status').textContent='Đã nạp project từ bảng JSON · Ctrl+Z để quay lại cảnh cũ'}else{load(c.result);seek(Math.min(t,project.duration));$('status').textContent=`Đã áp ${c.v.length} lệnh từ bảng JSON · Ctrl+Z để hoàn tác`}autoSave();jsonDirty=false;$('jsonDlg').close()}catch(e){history.pop();jsonInfo('Không nạp được: '+e.message,'err')}};
// ======================= v0.20: reference video / image over the viewport =======================
const ref={kind:null,url:null,name:'',tg:null};
function refPrefs(){try{return JSON.parse(pref('ref')||'{}')||{}}catch(e){return {}}}
function saveRefPrefs(){let o=refPrefs();o.opacity=+$('refOpacity').value;o.flip=$('refFlip').checked;if(ref.name){o.last=ref.name;o.files=o.files||{};delete o.files[ref.name];o.files[ref.name]={offset:+$('refOffset').value||0,rate:+$('refRate').value||1};let ks=Object.keys(o.files);while(ks.length>20)delete o.files[ks.shift()]}pref('ref',JSON.stringify(o))}
function refTarget(){return (+$('refOffset').value||0)+time*(+$('refRate').value||1)}
function refInfo(){let v=$('refVideo');if(!ref.kind){let last=refPrefs().last;$('refInfo').textContent=last?`Lần trước: ${last} · chọn lại file để dùng tiếp (giữ chỉnh lệch cũ).`:'Chưa có. Kéo thả file vào khung 3D cũng được.';return}
 $('refInfo').textContent=ref.kind==='image'?`Ảnh: ${ref.name}`:`${ref.name} · dài ${Number.isFinite(v.duration)?v.duration.toFixed(2)+'s':'…'} · đang hiện giây ${v.currentTime.toFixed(2)}${$('refLayer').classList.contains('out')?' (ngoài video)':''}`}
function syncRef(){let L=$('refLayer'),v=$('refVideo'),on=!!ref.kind&&$('refShow').checked&&!recording;if(L.hidden===on){L.hidden=!on;$('refBtn').classList.toggle('on',on)}if(ref.kind!=='video')return;if(!on){if(!v.paused)v.pause();ref.tg=null;return}
 let tg=refTarget(),d=v.duration,out=tg<0||(Number.isFinite(d)&&tg>d+1e-3);if(out!==L.classList.contains('out')){L.classList.toggle('out',out);refInfo()}if(out){if(!v.paused)v.pause();ref.tg=null;return}
 if(playing){let r=Math.min(16,Math.max(.0625,Number($('speed').value)*(+$('refRate').value||1)));if(Math.abs(v.playbackRate-r)>1e-6)v.playbackRate=r;if(v.paused){v.currentTime=tg;v.play().catch(()=>{})}else if(!v.seeking&&Math.abs(v.currentTime-tg)>.15)v.currentTime=tg;ref.tg=null}
 else{let was=!v.paused;if(was)v.pause();if(was||ref.tg==null||Math.abs(ref.tg-tg)>1e-4){ref.tg=tg;v.currentTime=tg}}}
{let _draw=draw;draw=function(...a){let r=_draw.apply(this,a);try{syncRef()}catch(e){}return r}}
// currentTime may lag right after pause/seek → re-check once the browser reports a settled frame
function refFix(){let v=$('refVideo');if(ref.kind!=='video'||playing||recording||!$('refShow').checked||v.seeking)return;let tg=refTarget();if(tg<0||tg>v.duration)return;if(Math.abs(v.currentTime-tg)>.002){ref.tg=tg;v.currentTime=tg}}
function refKind(f){return f.type.startsWith('video/')||/\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)?'video':f.type.startsWith('image/')||/\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name)?'image':null}
function setRef(file){if(!file)return;let kind=refKind(file);if(!kind){$('status').textContent='Không phải video / ảnh: '+file.name;return}
 clearRef(true);ref.kind=kind;ref.name=file.name;ref.url=URL.createObjectURL(file);let L=$('refLayer');L.className=kind;L.classList.toggle('flip',$('refFlip').checked);
 let sv=refPrefs().files?.[file.name];$('refOffset').value=sv?sv.offset:0;$('refRate').value=sv?sv.rate:1;
 if(kind==='video'){let v=$('refVideo');v.onloadedmetadata=()=>{refInfo();syncRef()};v.onseeked=()=>{refInfo();refFix()};v.onpause=refFix;v.onerror=()=>{if(ref.kind==='video')$('status').textContent='Trình duyệt không mở được video này · thử .mp4 (H.264) hoặc .webm'};v.src=ref.url}else $('refImg').src=ref.url;
 $('refShow').disabled=false;$('refClear').disabled=false;for(let el of [$('refOffset'),$('refRate'),...document.querySelectorAll('[data-refnudge]')])el.disabled=kind!=='video';
 $('refShow').checked=true;saveRefPrefs();refInfo();syncRef();$('status').textContent=`Tham chiếu: ${file.name} · B ẩn/hiện · chỉnh độ đậm, lệch thời gian ở tab Cảnh`}
function clearRef(keep){let v=$('refVideo');v.pause();v.onerror=null;v.removeAttribute('src');v.load();$('refImg').removeAttribute('src');if(ref.url)URL.revokeObjectURL(ref.url);ref.kind=null;ref.url=null;ref.name='';ref.tg=null;$('refLayer').className='';$('refLayer').hidden=true;$('refBtn').classList.remove('on');
 if(!keep){$('refShow').checked=false;$('refShow').disabled=true;$('refClear').disabled=true;for(let el of [$('refOffset'),$('refRate'),...document.querySelectorAll('[data-refnudge]')])el.disabled=true;refInfo()}}
function toggleRef(){if(!ref.kind){$('refFile').click();return}$('refShow').checked=!$('refShow').checked;syncRef();$('status').textContent=$('refShow').checked?'Hiện tham chiếu':'Ẩn tham chiếu'}
$('refFile').onchange=e=>{setRef(e.target.files[0]);e.target.value=''};
$('refClear').onclick=()=>{clearRef();$('status').textContent='Đã bỏ tham chiếu'};
$('refShow').onchange=()=>syncRef();
$('refBtn').onclick=()=>{toggleRef();$('refBtn').blur()};
$('refOpacity').oninput=()=>{$('refLayer').style.opacity=$('refOpacity').value/100;saveRefPrefs()};
$('refFlip').onchange=()=>{$('refLayer').classList.toggle('flip',$('refFlip').checked);saveRefPrefs()};
for(let id of ['refOffset','refRate'])$(id).addEventListener('input',()=>{saveRefPrefs();syncRef()});
for(let b of document.querySelectorAll('[data-refnudge]'))b.onclick=()=>{let k=b.dataset.refnudge,f=1/(project?.fps||30),d=k==='-f'?-f:k==='+f'?f:+k;$('refOffset').value=+((+$('refOffset').value||0)+d).toFixed(4);saveRefPrefs();syncRef();b.blur()};
window.addEventListener('keydown',e=>{if(e.code!=='KeyB'||!project||recording||editingText(e)||e.ctrlKey||e.metaKey||e.altKey||$('helpDlg').open||$('jsonDlg').open)return;e.preventDefault();if(!e.repeat)toggleRef()});
{let o=refPrefs();if(o.opacity)$('refOpacity').value=o.opacity;$('refLayer').style.opacity=$('refOpacity').value/100;$('refFlip').checked=!!o.flip;clearRef()}
// drag & drop: video/image → reference · project .json → open · my-library.json → merge library. Never let the browser navigate away.
for(let ev of ['dragover','drop'])window.addEventListener(ev,e=>{if([...(e.dataTransfer?.types||[])].includes('Files'))e.preventDefault()});
{let vp=document.querySelector('.viewport'),depth=0,hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
 vp.addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();depth++;vp.classList.add('drop')});
 vp.addEventListener('dragover',e=>{if(hasFiles(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
 vp.addEventListener('dragleave',()=>{if(--depth<=0){depth=0;vp.classList.remove('drop')}});
 vp.addEventListener('drop',async e=>{e.preventDefault();depth=0;vp.classList.remove('drop');let f=e.dataTransfer.files[0];if(!f||recording)return;
  if(/\.json$/i.test(f.name)||f.type==='application/json'){try{let j=JSON.parse(await f.text());if(j?.type==='ams-my-library'){importLib(j);return}if(jsonKind(j)!=='project')throw Error(f.name+': không phải project JSON');snapshot();load(j);seek(0);autoSave();$('status').textContent=`Đã mở ${f.name} · Ctrl+Z để quay lại cảnh cũ`}catch(err){$('status').textContent=err.message}}else setRef(f)})}

// ======================= v0.20: personal library (poses + clips reused in every project) =======================
let myLib=newLibrary();try{let raw=localStorage.getItem('ams:mylib');if(raw)myLib=normLibrary(JSON.parse(raw))}catch(e){}
function saveMyLib(){try{localStorage.setItem('ams:mylib',JSON.stringify(myLib));return true}catch(e){$('status').textContent='Bộ nhớ trình duyệt đầy · bấm Xuất file để giữ thư viện rồi xoá bớt';return false}}
function editorRot(id){draw();let a=actors.find(a=>a.spec.id===id),rot={};for(let [n,g] of Object.entries(a.joints)){let r=fkRot.has(g)&&!draft.has(g)?fkRot.get(g):g.rotation;rot[n]=[r.x/rad,r.y/rad,r.z/rad]}return rot}
function fillPoses(){let S=$('poseSel'),cur=S.value;S.replaceChildren();let g=document.createElement('optgroup');g.label='Có sẵn';for(let [k,v] of Object.entries(POSES))g.append(new Option(v.label,k));S.append(g);
 let ks=Object.keys(myLib.poses);if(ks.length){let m=document.createElement('optgroup');m.label='★ Của anh';for(let k of ks)m.append(new Option('★ '+k,'my:'+k));S.append(m)}if(cur)S.value=cur;if(!S.value)S.selectedIndex=0}
doApplyPose=function(){if(!project||recording)return;let id=needActor();if(!id)return;playing=false;let v=$('poseSel').value,my=v.startsWith('my:'),pose=my?myLib.poses[v.slice(3)]:v,label=my?v.slice(3):POSES[v]?.label||v;if(!pose){$('status').textContent='Tư thế không còn trong thư viện';return}
 snapshot();try{applyIsolatedPose(id,p=>applyPose(p,id,pose,nowT(),{ease:easeChoice(),ground:$('poseGround').checked}));clearActorDraft(id);afterEdit(`Tư thế "${label}" · ${id} tại ${nowT().toFixed(2)}s`)}catch(e){history.pop();$('status').textContent=e.message}};
$('applyPose').onclick=()=>doApplyPose();
$('savePose').onclick=()=>{if(!project||recording)return;let id=needActor();if(!id)return;playing=false;let rot=editorRot(id),name=prompt('Tên tư thế (lưu vào thư viện của anh):','Tư thế '+(Object.keys(myLib.poses).length+1));if(!name?.trim())return;
 let n=libPut(myLib,'poses',name,capturePose(project,id,nowT(),{rot}));if(!saveMyLib()){delete myLib.poses[n];return}refreshMy();$('poseSel').value='my:'+n;$('status').textContent=`★ Đã lưu tư thế "${n}" · P để áp cho nhân vật khác`};
fillMotions=function(){let S=$('motionSel'),cur=S.value;S.replaceChildren();let gB=document.createElement('optgroup'),gP=document.createElement('optgroup'),gM=document.createElement('optgroup');gB.label='Có sẵn';gP.label='Trong cảnh này';gM.label='★ Của anh';
 for(let [k,v] of Object.entries(listMotions(project)))(v.builtIn?gB:gP).append(new Option(v.builtIn?v.label:'★ '+v.label,k));for(let k of Object.keys(myLib.motions))gM.append(new Option('★ '+k,'my:'+k));
 S.append(gB);if(gP.children.length)S.append(gP);if(gM.children.length)S.append(gM);if(cur)S.value=cur;if(!S.value)S.selectedIndex=0;motionParamsUI()};
{const _mpu=motionParamsUI;motionParamsUI=function(){let v=$('motionSel').value,my=v.startsWith('my:');if(my)for(let [id,on] of [['mDistanceL',0],['mDirectionL',1],['mHeightL',0],['mSideL',1]])$(id).style.display=on?'':'none';else _mpu();let custom=my||!listMotions(project)[v]?.builtIn,o=$('mSide').options;o[0].text=custom?'Gốc':'Phải';o[1].text=custom?'Lật trái↔phải':'Trái'}}
{const _add=doAddMotion;doAddMotion=function(){let S=$('motionSel'),v=S.value;if(!project||recording||!v.startsWith('my:'))return _add();let clip=myLib.motions[v.slice(3)];if(!clip){$('status').textContent='Đòn không còn trong thư viện';return}if(!needActor())return;
 let k=useLibMotion(project,clip,v.slice(3));fillMotions();S.value=k;try{_add()}finally{fillMotions();S.value=v;motionParamsUI()}};$('addMotion').onclick=()=>doAddMotion()}
$('saveClip').onclick=()=>{if(selLayer==='c'){$('status').textContent='Đang chọn key camera · hãy chọn vùng trên hàng chuyển động';return}let id=needActor(),ts=selTimes();if(!id||ts.length<2){if(id)$('status').textContent='Chọn vùng ≥ 2 mốc';return}let name=prompt('Tên đòn / chuyển động (lưu vào thư viện của anh, dùng cho mọi cảnh):','Đòn '+(Object.keys(myLib.motions).length+1));if(!name?.trim())return;name=name.trim();
 snapshot();let clip=extractClip(project,id,ts[0],ts.at(-1)),k=useLibMotion(project,clip,name),n=libPut(myLib,'motions',name,clip),ok=saveMyLib();if(!ok)delete myLib.motions[n];refreshMy();$('motionSel').value=ok?'my:'+n:k;motionParamsUI();afterEdit(`★ Đã lưu "${ok?n:k}" (${(ts.at(-1)-ts[0]).toFixed(2)}s)${ok?' vào thư viện của anh':' vào cảnh này'} · dùng lại ở tab Thư viện`)};
function libBtn(t,title,fn){let b=document.createElement('button');b.textContent=t;b.title=title;b.onclick=()=>{b.blur();fn()};return b}
function renderMyLib(){let box=$('myLib');box.replaceChildren();for(let kind of ['poses','motions'])for(let [k,v] of Object.entries(myLib[kind])){let row=document.createElement('div'),tag=document.createElement('small'),nm=document.createElement('span'),info=document.createElement('small');row.className='li';row.dataset.kind=kind;row.dataset.name=k;
  tag.textContent=kind==='poses'?'Tư thế':'Đòn';nm.textContent=k;nm.title=k;info.textContent=kind==='motions'?(+v.duration).toFixed(2)+'s':'';row.append(tag,nm,info,libBtn('Dùng','Áp cho nhân vật đang chọn tại mốc này',()=>useMy(kind,k)),libBtn('✎','Đổi tên',()=>renameMy(kind,k)),libBtn('✕','Xoá khỏi thư viện',()=>deleteMy(kind,k)));box.append(row)}
 let np=Object.keys(myLib.poses).length,nm=Object.keys(myLib.motions).length;$('myLibInfo').textContent=np+nm?`${np} tư thế · ${nm} đòn`:'Chưa có gì. Lưu tư thế ở trên, hoặc chọn vùng trên timeline rồi bấm ★ Lưu chuyển động.';$('myLibExport').disabled=!(np+nm)}
function refreshMy(){fillPoses();fillMotions();renderMyLib()}
function useMy(kind,k){if(kind==='poses'){$('poseSel').value='my:'+k;doApplyPose()}else{$('motionSel').value='my:'+k;motionParamsUI();doAddMotion()}}
function renameMy(kind,k){let n=prompt('Tên mới:',k);if(!n?.trim()||n.trim()===k)return;let item=myLib[kind][k];delete myLib[kind][k];let nn=libPut(myLib,kind,n,item);saveMyLib();refreshMy();$('status').textContent=`Đã đổi tên "${k}" → "${nn}"`}
function deleteMy(kind,k){if(!confirm(`Xoá "${k}" khỏi thư viện của anh? (cảnh đã dùng vẫn giữ nguyên)`))return;delete myLib[kind][k];saveMyLib();refreshMy();$('status').textContent=`Đã xoá "${k}" khỏi thư viện`}
function importLib(j){let r=mergeLibrary(myLib,j);if(!saveMyLib())return;refreshMy();$('status').textContent=`Đã nạp thư viện: thêm ${r.added}${r.same?` · ${r.same} đã có`:''}`}
$('myLibExport').onclick=()=>{save(new Blob([JSON.stringify(myLib)],{type:'application/json'}),'my-library.json');$('status').textContent='Đã xuất my-library.json · kéo thả vào app (hoặc Nạp file) để dùng lại'};
$('myLibFile').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{importLib(JSON.parse(await f.text()))}catch(err){$('status').textContent='Không nạp được: '+err.message}};
window.addEventListener('storage',e=>{if(e.key!=='ams:mylib')return;try{myLib=normLibrary(JSON.parse(e.newValue||'{}'))}catch(err){myLib=newLibrary()}refreshMy()});
// JSON panel also accepts a my-library file
{const _kind=jsonKind;jsonKind=v=>v?.type==='ams-my-library'?'library':_kind(v);
 const _check=checkJson;checkJson=function(){let v;try{v=parseJsonBox()}catch(e){jsonInfo(e.message,'err');return null}if(jsonKind(v)!=='library')return _check();try{let L=normLibrary(v);jsonInfo(`✓ Thư viện: ${Object.keys(L.poses).length} tư thế, ${Object.keys(L.motions).length} đòn · Nạp sẽ gộp vào thư viện của anh (cảnh không đổi)`,'ok');return {k:'library',v}}catch(e){jsonInfo(e.message,'err');return null}};
 $('jsonCheck').onclick=()=>checkJson();const _apply=$('jsonApply').onclick;$('jsonApply').onclick=()=>{let v;try{v=JSON.parse($('jsonText').value)}catch(e){return _apply()}if(jsonKind(v)!=='library')return _apply();if(checkJson()){importLib(v);jsonDirty=false;$('jsonDlg').close()}}}
Object.assign(window.ams,{myLib:()=>JSON.parse(JSON.stringify(myLib)),ref:()=>({kind:ref.kind,name:ref.name,target:refTarget(),shown:!$('refLayer').hidden,videoTime:$('refVideo').currentTime,paused:$('refVideo').paused})});
refreshMy();
// ======================= v0.21: exports for every pipeline — control video MP4, Google Flow pack, glTF / BVH =======================
let exporting=false;
{const _d=draw;draw=function(...a){if(exporting)return;return _d.apply(this,a)}}
const EXPORT_BTNS=['ctlBtn','flowBtn','glbBtn','bvhBtn','record'];
function exportRange(kind){if(kind!=='sel')return [0,project.duration];let ts=selTimes();if(ts.length<2)throw Error('Chọn vùng ≥ 2 mốc trên timeline trước (hoặc chọn Phạm vi "Cả cảnh")');return [ts[0],ts.at(-1)]}
function exportSize(){let s=VIDEO_SIZES[$('videoSize').value];if(s)return s.slice();return [Math.max(16,$('view').clientWidth&~1),Math.max(16,$('view').clientHeight&~1)]}
const safeName=s=>String(s).replace(/[^\p{L}\p{N}_-]+/gu,'_').slice(0,40)||'x';
async function withExport(size,fn){if(!project||recording)return;hideGPU();let prev=time;exporting=true;recording=true;playing=false;held.clear();draft.clear();camDraft=null;for(let id of EXPORT_BTNS)$(id).disabled=true;if(size){recordSize=size;resize()}
 try{return await fn()}catch(e){$('status').textContent='Không xuất được: '+(e?.message||e);console.warn(e);return null}finally{if(size){recordSize=null;resize()}exporting=false;recording=false;for(let id of EXPORT_BTNS)$(id).disabled=false;time=prev;draw()}}
function frameAt(t){time=t;evaluate();applyDraft();let st=cameraState(t);camera.position.fromArray(cameraPosition(st));camera.lookAt(st[3],st[4],st[5]);setLens(st[6]);camera.updateMatrixWorld(true)}
// depth: linear camera distance, near = white
const depthMat=new T.ShaderMaterial({uniforms:{near:{value:1},far:{value:10}},vertexShader:'varying float vz;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vz=-mv.z;gl_Position=projectionMatrix*mv;}',fragmentShader:'uniform float near;uniform float far;varying float vz;void main(){float d=1.0-clamp((vz-near)/(far-near),0.0,1.0);gl_FragColor=vec4(vec3(d),1.0);}'});
const depthFloor=new T.Mesh(new T.PlaneGeometry(80,80).rotateX(-Math.PI/2),depthMat);depthFloor.raycast=()=>{};
function depthRange(t0,t1){let mn=Infinity,mx=-Infinity,see=(q,c,f)=>{let d=V.dot(V.sub(q,c.pos),f);if(d>0){mn=Math.min(mn,d);mx=Math.max(mx,d)}};
 for(let t of frameTimes(project,t0,t1)){let c=cameraAt(project,t),f=c.back.map(v=>-v);for(let a of project.characters){let w=fk(evalPose(project,a.id,t));for(let n of ['head','hips','L_wrist','R_wrist','L_ankle','R_ankle','L_toe2_1','R_toe2_1'])see(w.pos[n],c,f)}(project.objects||[]).forEach((o,i)=>see(propTransform(project,i,t).pos,c,f))}
 if(!Number.isFinite(mn))return [.5,12];return [Math.max(.05,mn-.4),mx+2.5]}
function renderDepth(){depthFloor.scale.set(floorSize(project)[0]/8000,1,floorSize(project)[2]/8000);let bg=scene.background;scene.background=new T.Color(0);grid.visible=false;for(let e of edgeEntries)e.line.visible=false;scene.add(depthFloor);scene.overrideMaterial=depthMat;
 try{renderer.setRenderTarget(null);renderer.render(scene,camera)}finally{scene.overrideMaterial=null;depthFloor.removeFromParent();grid.visible=true;scene.background=bg;for(let e of edgeEntries)e.line.visible=$('showOutlines').checked}}
const poseCanvas=document.createElement('canvas');
function renderPose(W,H){let ctx=poseCanvas.getContext('2d'),v=new T.Vector3(),inv=camera.matrixWorldInverse,proj=q=>{v.set(q[0],q[1],q[2]).applyMatrix4(inv);if(v.z>-camera.near)return null;v.set(q[0],q[1],q[2]).project(camera);return [(v.x+1)/2*W,(1-v.y)/2*H]};
 drawOpenPose(ctx,project.characters.map(c=>poseKeypoints(fk(evalPose(project,c.id,time)))),proj,{width:W,height:H});return poseCanvas}
const MODE_LABEL={mannequin:'ma-nơ-canh',pose:'khung xương OpenPose',depth:'độ sâu'};
async function encodeVideo(mode,t0,t1,[W,H],tag=''){if(!window.isSecureContext)throw Error('xuất MP4 cần mở app qua https (GitHub Pages) hoặc localhost');if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')throw Error('trình duyệt chưa hỗ trợ xuất MP4 (cần Chrome / Edge bản mới hoặc Safari 16.4+)');
 let mod;try{mod=await import('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.mjs')}catch(e){throw Error('không tải được bộ ghép MP4 (cần mạng)')}
 let fps=project.fps,bitrate=Math.max(2e6,Math.round(W*H*fps*.2)),pick=null;
 for(let [mc,codec] of [['avc','avc1.640028'],['avc','avc1.4d0028'],['avc','avc1.42e01f'],['vp9','vp09.00.40.08'],['av1','av01.0.08M.08']]){try{let s=await VideoEncoder.isConfigSupported({codec,width:W,height:H,bitrate,framerate:fps});if(s.supported){pick=[mc,codec];break}}catch(e){}}
 if(!pick)throw Error('không có bộ mã hoá video phù hợp với khung '+W+'×'+H);
 let target=new mod.ArrayBufferTarget(),muxer=new mod.Muxer({target,video:{codec:pick[0],width:W,height:H,frameRate:fps},fastStart:'in-memory'}),err=null,enc=new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m),error:e=>err=e});
 enc.configure({codec:pick[1],width:W,height:H,bitrate,framerate:fps,...(pick[0]==='avc'?{avc:{format:'avc'}}:{})});
 if(mode==='depth'){let r=depthRange(t0,t1);depthMat.uniforms.near.value=r[0];depthMat.uniforms.far.value=r[1]}if(mode==='pose'){poseCanvas.width=W;poseCanvas.height=H}
 let ts=frameTimes(project,t0,t1);for(let i=0;i<ts.length;i++){if(err)throw err;frameAt(ts[i]);let src=renderer.domElement;if(mode==='pose')src=renderPose(W,H);else if(mode==='depth')renderDepth();else renderOutlined();
  let fr=new VideoFrame(src,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});enc.encode(fr,{keyFrame:i%(fps*2)===0});fr.close();
  while(enc.encodeQueueSize>6)await new Promise(r=>setTimeout(r,2));if(i%8===0){$('status').textContent=`Đang xuất ${tag}${MODE_LABEL[mode]}: ${Math.round(i/ts.length*100)}%`;await new Promise(r=>setTimeout(r,0))}}
 await enc.flush();if(err)throw err;enc.close();muxer.finalize();return {data:new Uint8Array(target.buffer),codec:pick[1],frames:ts.length}}
$('ctlBtn').onclick=()=>{let mode=$('ctlMode').value,range;try{range=exportRange($('ctlRange').value)}catch(e){$('status').textContent=e.message;return}let size=exportSize();
 withExport(size,async()=>{let [t0,t1]=range,modes=mode==='all'?['mannequin','pose','depth']:[mode],files=[],info;
  for(let [k,m] of modes.entries()){let r=await encodeVideo(m,t0,t1,size,modes.length>1?`(${k+1}/3) `:'');files.push({name:`control-${m==='pose'?'openpose':m}.mp4`,data:r.data});info=r}
  if(files.length>1)save(new Blob([zipStore(files)],{type:'application/zip'}),'control-videos.zip');else save(new Blob([files[0].data],{type:'video/mp4'}),files[0].name);
  $('status').textContent=`Đã xuất ${files.map(f=>f.name).join(', ')} · ${size.join('×')} · ${info.frames} khung · ${(t1-t0).toFixed(2)}s · ${info.codec.startsWith('avc')?'H.264':info.codec}`})};
async function pngAt(t){frameAt(t);renderOutlined();let b=await new Promise(r=>renderer.domElement.toBlob(r,'image/png'));return new Uint8Array(await b.arrayBuffer())}
$('flowBtn').onclick=()=>{let range;try{range=exportRange($('flowRange').value)}catch(e){$('status').textContent=e.message;return}let size=exportSize();
 withExport(size,async()=>{let fp=makeFlowPack(project,{t0:range[0],t1:range[1],seg:+$('flowSeg').value,aspect:aspectLabel()}),files=[{name:'00-HUONG-DAN.txt',data:fp.readme},{name:'prompts.txt',data:fp.text}];
  for(let [i,f] of fp.frames.entries()){$('status').textContent=`Đang chụp khung ${i+1}/${fp.frames.length}…`;files.push({name:'khung/'+f.file,data:await pngAt(f.t)});await new Promise(r=>setTimeout(r,0))}
  save(new Blob([zipStore(files)],{type:'application/zip'}),'flow-pack.zip');$('status').textContent=`Đã xuất flow-pack.zip · ${fp.segments.length} đoạn, ${fp.frames.length} khung ${size.join('×')} · mở 00-HUONG-DAN.txt`})};
$('glbBtn').onclick=()=>{if(!project)return;try{let [W,H]=exportSize(),g=makeGLB(project,{aspect:W/H});save(new Blob([g],{type:'model/gltf-binary'}),'scene.glb');$('status').textContent=`Đã xuất scene.glb · ${(g.length/1024).toFixed(0)} KB · ${project.characters.length} nhân vật có xương, ${(project.objects||[]).length} vật thể, camera · Blender: File → Import → glTF 2.0`}catch(e){$('status').textContent='Không xuất được: '+e.message}};
$('bvhBtn').onclick=()=>{if(!project)return;try{let ids=project.characters.map(c=>c.id);if(!ids.length)throw Error('cảnh chưa có nhân vật');if(ids.length===1){save(new Blob([makeBVH(project,ids[0])],{type:'text/plain'}),safeName(ids[0])+'.bvh')}else save(new Blob([zipStore(ids.map(id=>({name:safeName(id)+'.bvh',data:makeBVH(project,id)})))],{type:'application/zip'}),'bvh.zip');
 $('status').textContent=`Đã xuất ${ids.length>1?'bvh.zip ('+ids.join(', ')+')':ids[0]+'.bvh'} · ${Math.round(project.duration*project.fps)+1} frame · Blender: File → Import → Motion Capture (.bvh)`}catch(e){$('status').textContent='Không xuất được: '+e.message}};
Object.assign(window.ams,{glb:()=>makeGLB(project),bvh:id=>makeBVH(project,id),flow:o=>makeFlowPack(project,o)});
// ======================= v0.22: readable graphics (toon shading, contact shadows, floor) + faster handling =======================
// --- Vietnamese joint names (ids stay the same in JSON)
const VN_BASE={hips:'Hông (gốc)',spine:'Lưng',chest:'Ngực',neck:'Cổ',head:'Đầu',clavicle:'Xương đòn',shoulder:'Vai',elbow:'Khuỷu tay',forearm:'Cẳng tay',wrist:'Cổ tay',hip:'Háng',knee:'Gối',ankle:'Cổ chân'},FINGER_VN=['cái','trỏ','giữa','áp út','út'];
function jointVN(n){let m=/^([LR])_(.+)$/.exec(n),side=m?(m[1]==='L'?' trái':' phải'):'',b=m?m[2]:n,f;if(f=/^finger(\d)_(\d)$/.exec(b))return `Ngón ${FINGER_VN[+f[1]]} đốt ${+f[2]+1}${side}`;if(f=/^toe(\d)_(\d)$/.exec(b))return `Ngón chân ${+f[1]+1} đốt ${+f[2]+1}${side}`;return (VN_BASE[b]||b)+side}
{const _sp=syncPicker;syncPicker=function(...a){let r=_sp.apply(this,a);for(let o of $('jointPick').options)if(o.value&&o.value!=='$root'&&o.textContent===o.value)o.textContent=`${jointVN(o.value)} · ${o.value}`;return r}}
{const cap=document.querySelector('.selhead .cap'),_sel=select;select=function(s,...a){let r=_sel.call(this,s,...a);syncPinBtn();cap.textContent=s?.kind==='joint'?'Đang chọn · '+jointVN(s.name):'Đang chọn';$('selection').title=$('selection').textContent;markOwnKeys();return r}}
syncPicker();
let hover=null,hoverEv=null,hoverRaf=0;
// --- lights + toon materials (3 tones), light follows the camera so every angle reads well
const hemi=new T.HemisphereLight(0xffffff,0x8c93a0,.62*Math.PI),keyLight=new T.DirectionalLight(0xffffff,.48*Math.PI);scene.add(hemi,keyLight);
const toonGrad=new T.DataTexture(new Uint8Array([70,160,255]),3,1,T.RedFormat);toonGrad.minFilter=toonGrad.magFilter=T.NearestFilter;toonGrad.generateMipmaps=false;toonGrad.needsUpdate=true;
scene.fog=new T.Fog(0x182332,13,40);
function applyShading(){let on=$('shade').checked,cache=new Map(),conv=m=>{if(!m)return m;if(on){if(!m.isMeshBasicMaterial)return m;if(!cache.has(m)){let t=new T.MeshToonMaterial({color:m.color.clone(),gradientMap:toonGrad,vertexColors:m.vertexColors,side:m.side,transparent:m.transparent,opacity:m.opacity});t.userData.basic=m;cache.set(m,t)}return cache.get(m)}return m.userData?.basic||m};
 for(let a of actors)a.root.traverse(o=>{if(o.isMesh)o.material=conv(o.material)});for(let o of props)o.material=conv(o.material)}
// --- floor, contact shadows, hover ring, IK handles: children of the grid so the outline mask pass and depth export skip them
const fx=new T.Group();grid.add(fx);
const floorMesh=new T.Mesh(new T.PlaneGeometry(200,200).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x1d2b3d}));floorMesh.position.y=-.004;floorMesh.raycast=()=>{};fx.add(floorMesh);
const blobTex=(()=>{let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(0,0,0,1)');r.addColorStop(.55,'rgba(0,0,0,.55)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
const blobGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);let blobs=[];
function blob(){let m=new T.Mesh(blobGeo,new T.MeshBasicMaterial({map:blobTex,color:0x000000,transparent:true,depthWrite:false,fog:false}));m.raycast=()=>{};m.renderOrder=1;fx.add(m);blobs.push(m);return m}
function buildFx(){for(let m of blobs){m.removeFromParent();m.material.dispose()}blobs=[];for(let a of actors)a.fx={L:blob(),R:blob(),hips:blob()};props.forEach(o=>o.userData.blob=blob())}
const tv=new T.Vector3(),tw=new T.Vector3(),tq=new T.Quaternion(),box=new T.Box3();
function updateShadows(){floorMesh.scale.set(floorSize(project)[0]/20000,1,floorSize(project)[2]/20000);let on=$('floorFx').checked;floorMesh.visible=on;for(let m of blobs)m.visible=on;if(!on)return;
 for(let a of actors){if(!a.fx)continue;a.root.updateMatrixWorld(true);for(let s of ['L','R']){let g=a.joints[s+'_ankle'],m=a.fx[s];g.localToWorld(tv.set(0,-.025,.07));g.localToWorld(tw.set(0,-.025,.3));let sole=tv.y-.03,h=Math.max(0,sole),k=1+h*1.6,contact=sole<.015;
   m.position.set(tv.x,.003,tv.z);m.rotation.set(0,Math.atan2(tw.x-tv.x,tw.z-tv.z),0);m.scale.set(.2*k,1,.34*k);m.material.opacity=contact?.62:.42*Math.max(0,1-h/.9)}
  let hp=a.joints.hips.getWorldPosition(tv),hm=a.fx.hips;hm.position.set(hp.x,.002,hp.z);hm.scale.set(.75,1,.75);hm.material.opacity=.2*Math.max(0,Math.min(1,(2-hp.y)/1.1))}
 props.forEach(o=>{let m=o.userData.blob;if(!m)return;box.setFromObject(o);let sx=box.max.x-box.min.x,sz=box.max.z-box.min.z,low=Math.max(0,box.min.y);m.position.set((box.min.x+box.max.x)/2,.002,(box.min.z+box.max.z)/2);m.rotation.set(0,0,0);m.scale.set(sx*1.25+.05,1,sz*1.25+.05);m.material.opacity=.45*Math.max(0,1-low/1.2)})}
const ringGeo=new T.RingGeometry(.78,1,28),hoverRing=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthTest:false,depthWrite:false,fog:false}));hoverRing.renderOrder=999;hoverRing.raycast=()=>{};hoverRing.visible=false;fx.add(hoverRing);
const IK_JOINTS=['L_wrist','R_wrist','L_ankle','R_ankle','L_elbow','R_elbow','L_knee','R_knee','hips','spine','chest','neck','head','L_shoulder','R_shoulder'],ikMatMain=new T.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:.9,depthTest:false,depthWrite:false,fog:false}),ikMatPole=new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.85,depthTest:false,depthWrite:false,fog:false});let ikRings=[];
function updateOverlays(){let ik=$('tool').value==='ik'&&!recording;while(ikRings.length<actors.length*IK_JOINTS.length){let m=new T.Mesh(ringGeo,ikRings.length%IK_JOINTS.length<4?ikMatMain:ikMatPole);m.renderOrder=998;m.raycast=()=>{};fx.add(m);ikRings.push(m)}
 ikRings.forEach((m,i)=>{let a=actors[Math.floor(i/IK_JOINTS.length)],j=IK_JOINTS[i%IK_JOINTS.length];m.visible=ik&&!!a;if(!m.visible)return;a.joints[j].getWorldPosition(m.position);m.quaternion.copy(camera.quaternion);let main=i%IK_JOINTS.length<4,d=camera.position.distanceTo(m.position);m.scale.setScalar((main?.022:.016)*d)});
 let h=hover?.g;hoverRing.visible=!!h&&!recording&&!drag;if(hoverRing.visible){h.getWorldPosition(hoverRing.position);hoverRing.quaternion.copy(camera.quaternion);let d=camera.position.distanceTo(hoverRing.position);hoverRing.scale.setScalar((hover.kind==='joint'?(/_(finger|toe)\d/.test(hover.name)?.008:.014):.03)*d)}}
{const _ro=renderOutlined;renderOutlined=function(...a){keyLight.position.set(-.55,.8,.65).applyQuaternion(camera.quaternion);try{updateShadows();updateOverlays()}catch(e){}return _ro.apply(this,a)}}
{const _init=initOutlines;initOutlines=function(...a){applyShading();buildFx();return _init.apply(this,a)}}
for(let [id,key] of [['shade','shade'],['floorFx','floorFx']]){let v=pref(key);if(v!==null)$(id).checked=v==='1';$(id).addEventListener('change',()=>{pref(key,$(id).checked?'1':'0');if(!project)return;if(id==='shade'){clearOutlines();initOutlines()}draw()})}
if(project){clearOutlines();initOutlines();draw()}
// --- hover: highlight the joint / object under the mouse + its name
function hoverLabel(s){if(s.kind==='joint'){let c=project.characters.find(c=>c.id===s.actor);return `${s.actor}${c?.name?' · '+c.name:''} — ${jointVN(s.name)}`}return s.label}
canvas.addEventListener('pointermove',e=>{if(drag||!project||recording||e.buttons)return;hoverEv=e;if(hoverRaf)return;hoverRaf=requestAnimationFrame(()=>{hoverRaf=0;let ev=hoverEv,mode=$('tool').value,s=null;if(!(gizmo.object&&gizmo.axis)){s=pick(ev);if(s&&mode==='ik')s=ikSelection(s);if(s&&mode==='move'&&s.kind==='joint')s={kind:'actor',actor:s.actor,g:actors.find(a=>a.spec.id===s.actor).root,label:s.actor}}
 let key=s?[s.kind,s.actor,s.name,s.index].join('|'):'';if(key!==(hover?[hover.kind,hover.actor,hover.name,hover.index].join('|'):'')){hover=s;invalidate()}let tip=$('hoverTip');canvas.style.cursor=s?'pointer':'';if(s){let r=canvas.getBoundingClientRect();tip.textContent=hoverLabel(s);tip.style.left=(ev.clientX-r.left)+'px';tip.style.top=(ev.clientY-r.top)+'px';tip.hidden=false}else tip.hidden=true})});
canvas.addEventListener('pointerleave',()=>{if(hover){hover=null;invalidate()}$('hoverTip').hidden=true;canvas.style.cursor=''});
canvas.addEventListener('pointerdown',()=>{$('hoverTip').hidden=true},true);
// --- timeline: second ticks + keys of the selected character / object stand out
function renderTicks(){let el=$('ticks');if(!project)return;let d=project.duration;if(el.dataset.d===String(d))return;el.dataset.d=d;el.replaceChildren();let major=d<=20?1:d<=60?5:d<=180?10:d<=300?20:60,minor=d<=4?.25:d<=12?.5:major/5;
 for(let t=minor;t<d-1e-6;t+=minor){let i=document.createElement('i'),isMajor=Math.abs(t/major-Math.round(t/major))<1e-6;i.style.left=(t/d*100)+'%';if(isMajor){i.className='major';let b=document.createElement('b');b.textContent=Math.round(t)+'s';b.style.left=(t/d*100)+'%';el.append(b)}el.append(i)}}
function markOwnKeys(){if(!project)return;let s=selected,own=null;if(s?.actor){own=new Set();for(let tr of project.tracks)if(tr.actor===s.actor)for(let k of tr.keys)own.add(frameOf(k[0]))}else if(s?.kind==='object'){own=new Set();for(let tr of project.tracks)if(tr.actor==='@object:'+s.index)for(let k of tr.keys)own.add(frameOf(k[0]))}
 for(let [f,b] of markerButtons)b.classList.toggle('dim',!!own&&!own.has(f))}
{const _rm=refreshMarkers;refreshMarkers=function(...a){let r=_rm.apply(this,a);renderTicks();markOwnKeys();return r}}
refreshMarkers();
// --- F: frame the selection (nothing selected → whole scene)
function frameSelected(){if(!project||recording)return;if(shotView)playing=false;let st=viewState().slice(),c=new T.Vector3(),d;
 if(selected?.kind==='joint'){selected.g.getWorldPosition(c);d=/finger|wrist|toe|ankle/.test(selected.name)?1.3:1.9}
 else if(selected?.kind==='actor'){box.setFromObject(selected.g);box.getCenter(c);d=3.4}
 else if(selected?.kind==='object'){box.setFromObject(selected.g);box.getCenter(c);d=Math.max(1.4,box.getSize(tv).length()*2.2)}
 else{box.makeEmpty();for(let a of actors)box.expandByObject(a.root);for(let o of props)box.expandByObject(o);if(box.isEmpty())return;box.getCenter(c);d=Math.max(2.5,box.getSize(tv).length()*1.25)}
 if(shotView)cameraForEdit();setCam([st[0],st[1],+d.toFixed(3),+c.x.toFixed(3),+c.y.toFixed(3),+c.z.toFixed(3),st[6]??DEFAULT_LENS]);draw();$('status').textContent='F · camera nhìn vào '+(selected?selected.label:'cả cảnh')+(shotView?' (Auto-key sẽ lưu góc máy khi chỉnh tiếp · H về góc mặc định)':' · camera xem, không ghi keyframe')}
window.addEventListener('keydown',e=>{if(e.code!=='KeyF'||!project||recording||editingText(e)||e.ctrlKey||e.metaKey||e.altKey||$('helpDlg').open||$('jsonDlg').open)return;e.preventDefault();if(!e.repeat)frameSelected()});
Object.assign(window.ams,{hover:()=>hover&&{kind:hover.kind,actor:hover.actor,name:hover.name,label:$('hoverTip').textContent},frameSelected});
// stale hover after keys / wheel / playback → clear it (the mouse has not moved over a fresh target)
function clearHover(){if(hover){hover=null;invalidate()}$('hoverTip').hidden=true;canvas.style.cursor=''}
window.addEventListener('keydown',clearHover,true);canvas.addEventListener('wheel',clearHover,{passive:true});{const _tp=togglePlay;togglePlay=function(...a){clearHover();return _tp.apply(this,a)}}
// ======================= v0.23: smoother handling =======================
// Camera tool: a plain click on a joint / object selects it and switches to Rotate (drag still orbits)
CAM_HINT.orbit+=' · bấm khớp để chỉnh';
{let down=null;canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,b:e.button,mode:$('tool').value,shift:e.shiftKey}},true);
 canvas.addEventListener('pointerup',e=>{let d=down;down=null;if(workspace()==='film'||!d||!project||recording||d.mode!=='camera'||d.b!==0||d.shift||Math.hypot(e.clientX-d.x,e.clientY-d.y)>4)return;let s=pick(e);if(!s)return;setTool('rotate');select(s);invalidate();$('status').textContent=`Đã chọn ${s.label} · chuyển sang Xoay (2) · kéo vòng màu hoặc chữ X/Y/Z để chỉnh`},true)}
// Wheel over the timeline steps frames (Shift = 10 frames); trackpads accumulate small deltas
{let acc=0;const step=e=>{if(!project||recording)return;e.preventDefault();acc+=e.deltaY*(e.deltaMode===1?16:1);if(Math.abs(acc)<24)return;let n=Math.sign(acc)*(e.shiftKey?10:1);acc=0;let f=Math.round(time*project.fps)+n;seek(Math.max(0,Math.min(project.duration,f/project.fps)));$('status').textContent=`${time.toFixed(2)}s · frame ${Math.round(time*project.fps)} (lăn chuột: từng frame, Shift: 10)`};
 for(let id of ['rail','time','notes'])$(id).addEventListener('wheel',step,{passive:false})}
// Drag the X / Y / Z letter of a number field to scrub (½ step per px, Shift ×10, Alt ×0.1); release = auto-key
{const _ri=renderInspector;renderInspector=function(...a){let r=_ri.apply(this,a);for(let [i,f] of inspInputs){let w=i.parentElement;if(!w||w._scrub)continue;w._scrub=true;w.title=(f.unit==='°'?'Kéo ngang để xoay':'Kéo ngang để dời')+' · Shift nhanh ×10 · Alt chậm ×0.1';
  w.addEventListener('click',e=>{if(e.target===w)e.preventDefault()});// a click on the letter must not move focus into the field (shortcuts keep working)
  w.addEventListener('pointerdown',e=>{if(e.target!==w||e.button!==0||!selected||recording)return;e.preventDefault();let x0=e.clientX,v0=f.get(),moved=false;w.setPointerCapture(e.pointerId);w.classList.add('scrub');playing=false;
   const mv=ev=>{let dx=ev.clientX-x0;if(!moved&&Math.abs(dx)<2)return;moved=true;let k=ev.shiftKey?10:ev.altKey?.1:1,v=+(v0+dx*f.step*.5*k).toFixed(4);f.set(v);if(selected.kind==='joint')clampJoint(selected.g);rememberNode(selected.g);i.value=+v.toFixed(f.unit==='°'?1:3);invalidate()};
   const up=()=>{w.removeEventListener('pointermove',mv);w.classList.remove('scrub');if(moved)autoCommit()};w.addEventListener('pointermove',mv);w.addEventListener('pointerup',up,{once:true});w.addEventListener('pointercancel',up,{once:true})})}return r}}

// ======================= 3D thật: nhân vật có skin + bối cảnh + bóng đổ, render ngay trong cảnh này =======================
// Đây là chế độ xem duy nhất: khung ams chạy ẩn làm bộ điều khiển (dữ liệu, IK, khoá chân),
// còn mọi thứ người dùng thấy và bấm (chọn khớp, vòng xoay XYZ, đánh dấu) bám theo xương của nhân vật 3D.
{
 const ENVS=[['studio','Studio'],['dojo','Võ đường'],['day','Ban ngày'],['dusk','Hoàng hôn'],['night','Đêm trăng']];
 let charKey='',on=true,lib=null,loading=null,stage=null,group3d=null,propKey='',exporting3d=false;
 const rigs=new Map(),templates=new Map(),pendingModels=new Map(),failedModels=new Map();
  const markScene=new T.Scene(),markGeo=new T.SphereGeometry(1,20,14);
 const markSel=new T.Mesh(markGeo,new T.MeshBasicMaterial({color:0xffd84a,depthTest:false,depthWrite:false,toneMapped:false}));
 const markHov=new T.Mesh(markGeo,new T.MeshBasicMaterial({color:0x8fd8ff,transparent:true,opacity:.75,depthTest:false,depthWrite:false,toneMapped:false}));
 markScene.add(markSel,markHov);
 const _p=new T.Vector3(),_q=new T.Quaternion(),_s=new T.Vector3();
 // ---- thanh công cụ ----
 const css=document.createElement('style');css.textContent='#p3dBar{display:flex;gap:6px;align-items:center}#p3dBar select{max-width:130px}body:not(.rig-light) label:has(#showOutlines),body:not(.rig-light) label:has(#showParts){display:none}';document.head.append(css);
  const bar=document.createElement('div');bar.id='p3dBar';
 const envSel=document.createElement('select');envSel.title='Bối cảnh 3D';for(let [v,l] of ENVS)envSel.append(new Option(l,v));
 const modelSummary=document.createElement('span');modelSummary.className='hint';modelSummary.id='sceneModelSummary';modelSummary.title='Đổi model trong Character Studio';
 bar.append(envSel,modelSummary);$('record').parentElement.before(bar);$('record').title='Xuất video 3D theo từng frame (khổ chọn ở tab Xuất)';
 const say=m=>{$('status').textContent=m};
 function renderChars(){modelSummary.textContent=actors.map(a=>a.spec.id+': '+modelName(a.spec)).join(' · ');}
 // Shared cache: Character Studio and scene use the same source, separate skeleton instances.
 function ensureModel(id){if(templates.has(id))return Promise.resolve(templates.get(id));if(pendingModels.has(id))return pendingModels.get(id);let p=loadModel(id).then(o=>{templates.set(id,o);failedModels.delete(id);invalidate();return o}).catch(e=>{failedModels.set(id,e.message);say('Model 3D: '+e.message);invalidate();throw e}).finally(()=>pendingModels.delete(id));pendingModels.set(id,p);return p}
 function init(){return loading||(loading=(async()=>{say('Đang nạp 3D…');
  const [R,S,LM]=await Promise.all([import('./3d/retarget.js'),import('./3d/stage.js'),import('./3d/lens.js')]);
  lib={R,S};if(!stage){lens=new LM.LensFX(renderer);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  stage=new S.Stage(renderer);group3d=new T.Group();group3d.visible=false;scene.add(group3d);group3d.add(stage.envGroup,stage.propGroup);
  if(project?.studio?.lighting&&[...envSel.options].some(o=>o.value===project.studio.lighting))envSel.value=project.studio.lighting;setEnv(envSel.value,false);}
  await ensureModel('Xbot');
  renderChars();say('3D sẵn sàng · Lăn chuột / 2 ngón dọc: zoom · Shift+cuộn: dịch · Alt+cuộn: xoay · nhấp đúp để đặt tâm xoay');invalidate()})().catch(e=>{loading=null;say('Không nạp được 3D: '+e.message);throw e}))}
 function envIntensity(root){let k=(stage?.envIntensity??1)*LS.amb;root.traverse(o=>{if(!o.isMesh)return;for(let m of [].concat(o.material))if(m&&'envMapIntensity' in m)m.envMapIntensity=k})}
 function setEnv(v,force=true){stage.setEnvironment(v);envDefaults(force);envIntensity(group3d);invalidate()}
 function rigFor(a){let id=modelId(a.spec),key=rigKey(a.spec),r=rigs.get(a.spec.id);if(r&&r.key===key){scaleRig(r.rig,a.spec.bodyScale||1);tintRig(r.rig,a.spec);return r.rig}if(r){disposeRig(r.rig);rigs.delete(a.spec.id)}
  if(!templates.has(id)){if(!failedModels.has(id))ensureModel(id).catch(()=>{});return null;}
  if(failedModels.has(key))return null;
  try{let rig=makeCharacterRig(templates.get(id),a.spec);envIntensity(rig.wrap);group3d.add(rig.wrap);rigs.set(a.spec.id,{rig,key});return rig}catch(e){failedModels.set(key,e.message);say(a.spec.id+': '+e.message);return null}}
 // Xương 3D tương ứng với một khớp ams (để chọn, đặt vòng xoay, đánh dấu).
 function boneFor(rig,n){let b=rig.bones,m;if(!n)return null;
  if(n==='hips')return b.Hips;if(n==='spine')return b.Spine;if(n==='chest')return b.Spine1||b.Spine;if(n==='neck')return b.Neck;if(n==='head')return b.Head;
  if((m=/^([LR])_(\w+?)$/.exec(n))){let S=m[1]==='L'?'Left':'Right',j=m[2],f;
   if((f=/^finger(\d)_(\d)$/.exec(j)))return b[S+'Hand'+['Thumb','Index','Middle','Ring','Pinky'][+f[1]]+(+f[2]+1)]||b[S+'Hand'];
   if(/^toe/.test(j))return b[S+'ToeBase']||b[S+'Foot'];
   return b[S+{clavicle:'Shoulder',shoulder:'Arm',elbow:'ForeArm',forearm:'ForeArm',wrist:'Hand',hip:'UpLeg',knee:'Leg',ankle:'Foot'}[j]]||null}
  return null}
 function jointPos3D(actorId,n,out=new T.Vector3()){let r=rigs.get(actorId),b=r&&boneFor(r.rig,n);if(b){b.getWorldPosition(out);if(/^[LR]_forearm$/.test(n)){let hand=boneFor(r.rig,n[0]+'_wrist');if(hand)out.lerp(hand.getWorldPosition(new T.Vector3()),.5)}return out;}let g=actors.find(a=>a.spec.id===actorId)?.joints[n];return g?g.getWorldPosition(out):null}
 // Tô sáng nhẹ nhân vật đang chọn / đang trỏ chuột.
 function glow(rig,level){if(rig.glow===level)return;rig.glow=level;let c=level===2?0x16324a:level===1?0x0b1824:0;rig.model.traverse(o=>{if(o.isMesh)for(let m of [].concat(o.material))if(m.emissive)m.emissive.setHex(c)})}
 function worldOf(a){let pos={},q={};for(let [n,g] of Object.entries(a.joints)){g.matrixWorld.decompose(_p,_q,_s);pos[n]=_p.toArray();q[n]=_q.toArray()}return {pos,q}}
 // ---- render ----
 function render3D(){if(!stage||!group3d||!templates.has('Xbot')){let visible=actors.map(a=>a.root.visible);try{actors.forEach(a=>a.root.visible=false);renderer.setRenderTarget(null);renderer.render(scene,camera)}finally{actors.forEach((a,i)=>a.root.visible=visible[i])}return}
  scene.updateMatrixWorld(true);
  let alive=new Set(),center=new T.Vector3(),n=0,hipsPts=[];
  for(let a of actors){alive.add(a.spec.id);let rig=rigFor(a),w=worldOf(a);if(!rig)continue;lib.R.applyPose(rig,w,nm=>{let g=a.joints[nm];return g?[g.rotation.x/rad,g.rotation.y/rad,g.rotation.z/rad]:null});center.add(_p.fromArray(w.pos.hips));hipsPts.push(w.pos.hips);n++}
  for(let [id,r] of rigs)if(!alive.has(id)){disposeRig(r.rig);rigs.delete(id)}
  let ak=JSON.stringify(actors.map(a=>[a.spec.id,modelId(a.spec),modelName(a.spec)]));if(ak!==charKey){charKey=ak;renderChars()}
  for(let [id,r] of rigs)glow(r.rig,recording?0:selected?.actor===id?2:hover?.actor===id?1:0);
  let pk=JSON.stringify((project.objects||[]).map(o=>[o.name,o.desc,o.color,o.shape]));if(pk!==propKey){propKey=pk;stage.buildProps(project.objects);envIntensity(stage.propGroup)}
  stage.updateProps(props.map(o=>({pos:o.position.toArray(),q:o.quaternion.toArray(),size:o.scale.toArray()})));
  if(n){center.divideScalar(n);center.y=0;let r=1;for(let h of hipsPts)r=Math.max(r,Math.hypot(h[0]-center.x,h[2]-center.z)+1.2);stage.fitShadow(center,r)}
  const hidden=[];for(let a of actors)a.root.traverse(o=>{if(o.isMesh&&o.visible){o.visible=false;hidden.push(o)}});for(let o of props)if(o.visible){o.visible=false;hidden.push(o)}
  const bg=scene.background,fog=scene.fog,env=scene.environment,tm=renderer.toneMapping,te=renderer.toneMappingExposure,gv=grid.visible,ac=renderer.autoClear;
  try{scene.background=stage.scene.background;scene.fog=stage.scene.fog;scene.environment=stage.scene.environment;grid.visible=false;group3d.visible=true;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=LS.exposure;applyLights(center);if(fullGPUFrame(scene,camera))return;drawLens();
   // đánh dấu khớp đang chọn / đang trỏ trên thân 3D
   if(!recording){let sj=selected?.kind==='joint'?jointPos3D(selected.actor,selected.name,markSel.position):null,hj=hover?.kind==='joint'&&!(selected?.actor===hover.actor&&selected?.name===hover.name)?jointPos3D(hover.actor,hover.name,markHov.position):null;
    markSel.visible=!!sj;markHov.visible=!!hj;
    for(let m of [markSel,markHov])if(m.visible)m.scale.setScalar(Math.max(.012,camera.position.distanceTo(m.position)*.012));
    if(sj||hj){renderer.autoClear=false;renderer.toneMapping=T.NoToneMapping;renderer.render(markScene,camera)}}
  }finally{scene.overrideMaterial=null;scene.background=bg;scene.fog=fog;scene.environment=env;renderer.toneMapping=tm;renderer.toneMappingExposure=te;grid.visible=gv;group3d.visible=false;renderer.autoClear=ac;for(let o of hidden)o.visible=true;}}

 // ---- Ánh sáng (lưu trên trình duyệt) ----
 const LKEY='ams-3d-light',LDEF={exposure:1,keyI:1,az:null,el:null,keyColor:null,amb:1,rimI:0,rimColor:'#9cc4ff',soft:3};
 let LS={...LDEF,...(()=>{try{return JSON.parse(localStorage.getItem(LKEY))||{}}catch{return {}}})()};
 const saveL=()=>{try{localStorage.setItem(LKEY,JSON.stringify(LS))}catch{}};
 let rim=null,keyBase=null;
 function envDefaults(force=true){let k=stage.key;keyBase=k?{i:k.intensity,c:'#'+k.color.getHexString()}:null;
  if(k&&(force||LS.az==null)){let d=k.position.clone().sub(k.target.position).normalize();LS.az=Math.round(Math.atan2(d.x,d.z)/rad);LS.el=Math.round(Math.asin(d.y)/rad);LS.keyColor=keyBase.c}
  stage.envGroup.traverse(o=>{if(o.isLight&&o!==k&&o.userData.baseI==null)o.userData.baseI=o.intensity});syncPanel()}
 function applyLights(center){let k=stage.key;
  if(k&&keyBase){k.intensity=keyBase.i*LS.keyI;k.color.set(LS.keyColor||keyBase.c);let a=LS.az*rad,e=LS.el*rad;k.position.copy(k.target.position).add(new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(30));k.shadow.radius=LS.soft;k.shadow.blurSamples=Math.max(8,LS.soft*4)}
  stage.envGroup.traverse(o=>{if(o.isLight&&o!==k&&o.userData.baseI!=null)o.intensity=o.userData.baseI*LS.amb});
  if(!rim){rim=new T.DirectionalLight('#ffffff',0);group3d.add(rim,rim.target)}
  rim.intensity=LS.rimI;rim.color.set(LS.rimColor);let a=((LS.az??0)+180)*rad,e=35*rad;rim.target.position.copy(center||new T.Vector3());rim.position.copy(rim.target.position).add(new T.Vector3(Math.sin(a)*Math.cos(e)*20,Math.sin(e)*20,Math.cos(a)*Math.cos(e)*20))}
 const lightBtn=document.createElement('button');lightBtn.textContent='💡 Ánh sáng';lightBtn.title='Chỉnh đèn, phơi sáng, bóng đổ';
 const panel=document.createElement('div');panel.id='p3dLight';panel.hidden=true;
 css.textContent+='#p3dLight{position:fixed;top:52px;right:340px;z-index:50;width:260px;background:var(--panel);border:1px solid var(--line2);border-radius:8px;padding:10px 12px;display:grid;gap:7px;box-shadow:0 8px 24px #0008}#p3dLight label{display:grid;grid-template-columns:92px 1fr 38px;align-items:center;gap:6px;font-size:12px}#p3dLight input[type=range]{width:100%;height:auto;padding:0}#p3dLight input[type=color]{height:24px;padding:0 2px;width:100%}#p3dLight output{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}#p3dLight b{font-size:12px}';
 const FIELDS=[['exposure','Phơi sáng',.3,2.5,.05],['keyI','Đèn chính',0,3,.05],['az','Hướng đèn (°)',-180,180,1],['el','Độ cao đèn (°)',3,88,1],['keyColor','Màu đèn chính'],['amb','Sáng môi trường',0,3,.05],['rimI','Đèn viền',0,6,.1],['rimColor','Màu đèn viền'],['soft','Bóng mềm',1,10,.5]];
 const inputs={};
 panel.append(Object.assign(document.createElement('b'),{textContent:'Ánh sáng 3D'}));
 for(let [k,label,min,max,step] of FIELDS){let l=document.createElement('label'),i=document.createElement('input'),o=document.createElement('output');l.append(label,i);
  if(min==null){i.type='color'}else{i.type='range';i.min=min;i.max=max;i.step=step;l.append(o)}
  i.oninput=()=>{LS[k]=i.type==='color'?i.value:+i.value;o.textContent=i.type==='color'?'':(+i.value).toFixed(step<1?2:0);if(k==='amb')envIntensity(group3d);saveL();invalidate()};inputs[k]={i,o};panel.append(l)}
 const resetL=document.createElement('button');resetL.textContent='Về mặc định của bối cảnh';resetL.onclick=()=>{Object.assign(LS,LDEF);envDefaults();envIntensity(group3d);saveL();invalidate()};panel.append(resetL);
 function syncPanel(){for(let [k,{i,o}] of Object.entries(inputs)){let v=LS[k];if(v==null)continue;i.value=v;if(o)o.textContent=i.type==='color'?'':(+v).toFixed(+i.step<1?2:0)}}
 document.body.append(panel);
 lightBtn.onclick=()=>{panel.hidden=!panel.hidden;lightBtn.blur();syncPanel()};
 bar.append(lightBtn);

 // ---- Ống kính: xoá phông + mờ chuyển động (chỉ khi nhìn qua camera quay và khi xuất video) ----
 // Lấy nét = khoảng cách camera → điểm nhìn, tiêu cự = ống kính: cả hai đã nằm trong key camera nên nét chạy theo key.
 const ZKEY='ams-3d-lens',ZDEF={dof:true,fstop:2.8,shift:0,mb:true,shutter:180,samples:8};
 let ZS={...ZDEF,...(()=>{try{return JSON.parse(localStorage.getItem(ZKEY))||{}}catch{return {}}})()};
 const saveZ=()=>{try{localStorage.setItem(ZKEY,JSON.stringify(ZS))}catch{}};
 let lens=null;
 const lensFor=st=>({focus:Math.max(.05,st[2]+ZS.shift),focal:st[6]??DEFAULT_LENS,fstop:ZS.fstop});
 // đặt lại xương 3D + vật thể theo khung ams vừa evaluate
 function repose(){scene.updateMatrixWorld(true);
  for(let a of actors){let r=rigs.get(a.spec.id);if(!r)continue;lib.R.applyPose(r.rig,worldOf(a),nm=>{let g=a.joints[nm];return g?[g.rotation.x/rad,g.rotation.y/rad,g.rotation.z/rad]:null})}
  stage.updateProps(props.map(o=>({pos:o.position.toArray(),q:o.quaternion.toArray(),size:o.scale.toArray()})))}
 function placeCamera(st){camera.position.fromArray(cameraPosition(st));camera.lookAt(st[3],st[4],st[5]);setLens(st[6]);camera.updateMatrixWorld(true)}
 function lensActive(){return !!lens&&(shotView||recording)&&(ZS.dof||ZS.mb)}
 function blurActive(){return ZS.mb&&ZS.samples>1&&(recording||(!playing&&!draft.size&&!drag&&!pins.size))}
 function drawLens(){
  if(ecoPreview()||!lensActive()){renderer.setRenderTarget(null);renderer.render(scene,camera);return}
  const st=viewState(),dof=ZS.dof?lensFor(st):null;
  if(!blurActive()){lens.render(scene,camera,[()=>null],dof);return}
  const n=Math.round(ZS.samples),span=ZS.shutter/360/project.fps,keyed=!camDraft,camPos=camera.position.clone(),camQ=camera.quaternion.clone(),mm=st[6];
  const at=k=>Math.max(0,Math.min(project.duration,time+((k+.5)/n-.5)*span));   // màn trập mở đều quanh frame, tư thế key nằm giữa vệt nhoè
  const samples=[...Array(n)].map((_,k)=>()=>{let t=at(k);evaluate(t);applyDraft();applyPins();repose();
   if(!keyed)return dof;let s=cameraState(t);placeCamera(s);return ZS.dof?lensFor(s):null});
  try{lens.render(scene,camera,samples,dof)}
  finally{evaluate();applyDraft();applyPins();repose();camera.position.copy(camPos);camera.quaternion.copy(camQ);setLens(mm);camera.updateMatrixWorld(true)}}
 const lensBtn=document.createElement('button');lensBtn.id='p3dLensBtn';lensBtn.textContent='🎞 Ống kính';lensBtn.title='Xoá phông và mờ chuyển động cho camera quay';
 const zpanel=document.createElement('div');zpanel.id='p3dLens';zpanel.hidden=true;
 css.textContent+='#p3dLens{position:fixed;top:52px;right:340px;z-index:50;width:280px;background:var(--panel);border:1px solid var(--line2);border-radius:8px;padding:10px 12px;display:grid;gap:7px;box-shadow:0 8px 24px #0008}#p3dLens label{display:grid;grid-template-columns:110px 1fr 44px;align-items:center;gap:6px;font-size:12px}#p3dLens label.chk{grid-template-columns:auto 1fr}#p3dLens input[type=range]{width:100%;height:auto;padding:0}#p3dLens output{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}#p3dLens b{font-size:12px}#p3dLens .hint{font-size:11px;color:var(--muted);line-height:1.4}';
 const zin={},zinfo=document.createElement('div');zinfo.className='hint';
 const ZFIELDS=[['dof','Xoá phông (DOF)'],['fstop','Khẩu độ f/',[1.4,2,2.8,4,5.6,8,11,16,22]],['shift','Dời nét (m)',-3,3,.05],['mb','Mờ chuyển động'],['shutter','Màn trập (°)',45,360,15],['samples','Số mẫu',2,16,1]];
 zpanel.append(Object.assign(document.createElement('b'),{textContent:'Ống kính camera quay'}));
 for(let [k,label,a,b,step] of ZFIELDS){let l=document.createElement('label'),i,o=document.createElement('output');
  if(typeof ZDEF[k]==='boolean'){i=document.createElement('input');i.type='checkbox';l.className='chk';l.append(i,label);i.onchange=()=>{ZS[k]=i.checked;saveZ();syncZ();invalidate()}}
  else if(Array.isArray(a)){i=document.createElement('select');for(let v of a)i.append(new Option('f/'+v,v));l.append(label,i);i.onchange=()=>{ZS[k]=+i.value;saveZ();syncZ();invalidate()}}
  else{i=document.createElement('input');i.type='range';i.min=a;i.max=b;i.step=step;l.append(label,i,o);i.oninput=()=>{ZS[k]=+i.value;saveZ();syncZ();invalidate()}}
  zin[k]={i,o};zpanel.append(l)}
 const resetZ=document.createElement('button');resetZ.textContent='Về mặc định';resetZ.onclick=()=>{ZS={...ZDEF};saveZ();syncZ();invalidate()};
 zpanel.append(zinfo,resetZ);
 function syncZ(){for(let [k,{i,o}] of Object.entries(zin)){let v=ZS[k];if(i.type==='checkbox')i.checked=!!v;else i.value=v;if(o)o.textContent=k==='shift'?(v>0?'+':'')+(+v).toFixed(2):String(v)}
  let st=project?(camDraft||cameraState()):null,f=st&&lensFor(st);
  zinfo.textContent=(f?`Đang lấy nét ở ${f.focus.toFixed(2)} m (điểm nhìn của camera${ZS.shift?' + dời nét':''}) · ống ${(+f.focal).toFixed(0)}mm f/${ZS.fstop}. `:'')+'Chỉ hiện khi nhìn qua camera quay (phím 0) và khi xuất video. Mờ chuyển động hiện khi dừng phát; lúc đang phát chỉ có xoá phông cho nhẹ máy.'}
 document.body.append(zpanel);
 lensBtn.onclick=()=>{if(workspace()!=='film')return;zpanel.hidden=!zpanel.hidden;if(!zpanel.hidden)panel.hidden=true;lensBtn.blur();syncZ()};
 {const _lb=lightBtn.onclick;lightBtn.onclick=()=>{_lb();if(!panel.hidden)zpanel.hidden=true}}
 bar.append(lensBtn);

 // ---- Camera dễ điều khiển hơn ----
 // Nhấp đúp: lấy chỗ nhấp (nhân vật / khớp / vật thể) làm tâm xoay camera.
 canvas.addEventListener('dblclick',e=>{if(!project||recording)return;let s=pick(e),p=new T.Vector3();
  if(s?.g){if(!(s.kind==='joint'&&jointPos3D(s.actor,s.name,p)))s.g.getWorldPosition(p);if(s.kind==='actor')p.y+=1}else{let r=canvas.getBoundingClientRect();ray3.setFromCamera(ptr3.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);if(!ray3.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),p))return}
  let state=cameraForEdit(),eye=cameraPosition(state);state[3]=p.x;state[4]=p.y;state[5]=p.z;let d=Math.hypot(eye[0]-p.x,eye[1]-p.y,eye[2]-p.z);state[2]=Math.max(.6,Math.min(d,6));
  let back=[eye[0]-p.x,eye[1]-p.y,eye[2]-p.z].map(v=>v/(d||1));state[1]=Math.asin(Math.max(-1,Math.min(1,back[1])))/rad;state[0]=Math.atan2(back[0],back[2])/rad;
  $('status').textContent='Tâm xoay camera: '+(s?.label||'mặt sàn')+' · F để lấy nét vùng đang chọn';invalidate()});
 globalThis.__amsP3D={get on(){return on},setRigPreview(){return false},render:render3D,retryModels(){zpanel.hidden=true;panel.hidden=true;failedModels.clear();if(!templates.has('Xbot'))init().catch(()=>{});invalidate()},setEnvironment(v){if([...envSel.options].some(o=>o.value===v)){envSel.value=v;if(stage&&stage.kind!==v)setEnv(v)}}};
 // Bấm trúng thân nhân vật 3D → chọn khớp ams gần điểm bấm nhất (đoạn xương khớp đó điều khiển).
 const ray3=new T.Raycaster(),ptr3=new T.Vector2(),segA=new T.Vector3(),segB=new T.Vector3(),cp=new T.Vector3(),seg=new T.Line3();
 const THICK=[[/^(hips|spine|chest)$/,.16],[/^head$|^neck$/,.11],[/shoulder$|clavicle$/,.065],[/elbow$|forearm$/,.055],[/wrist$/,.05],[/_hip$/,.09],[/knee$/,.07],[/ankle$/,.06]];
 const thick=n=>{if(/finger/.test(n))return .013;for(let [re,v] of THICK)if(re.test(n))return v;return .03};
 const sa=new T.Vector3(),sb=new T.Vector3();
 const PICK=[['hips','Hips','Spine'],['spine','Spine','Spine1'],['chest','Spine1','Neck'],['neck','Neck','Head'],['head','Head','HeadTopEnd'],
  ...['L','R'].flatMap(s=>{let S=s==='L'?'Left':'Right';return [[s+'_clavicle',S+'Shoulder',S+'Arm'],[s+'_shoulder',S+'Arm',S+'ForeArm'],[s+'_elbow',S+'ForeArm',S+'Hand'],[s+'_forearm',S+'ForeArm',S+'Hand'],[s+'_wrist',S+'Hand',S+'HandMiddle1'],[s+'_hip',S+'UpLeg',S+'Leg'],[s+'_knee',S+'Leg',S+'Foot'],[s+'_ankle',S+'Foot',S+'ToeBase'],
   ...['Thumb','Index','Middle','Ring','Pinky'].flatMap((F,f)=>[0,1,2].map(k=>[`${s}_finger${f}_${k}`,S+'Hand'+F+(k+1),S+'Hand'+F+(k+2)]))]})];
 function pick3D(e){let r=canvas.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,best=null;
  const toScreen=v=>{let p=v.clone().project(camera);return {x:(p.x+1)/2*r.width,y:(1-p.y)/2*r.height,z:p.z}};
  for(let a of actors){let rr=rigs.get(a.spec.id);if(!rr)continue;let b=rr.rig.bones,sc=rr.rig.wrap.scale.x;
   for(let [n,ka,kb] of PICK){let A0=b[ka],B0=b[kb];if(!A0||!a.joints[n])continue;A0.getWorldPosition(sa);if(B0)B0.getWorldPosition(sb);else sb.copy(sa).add(new T.Vector3(0,.18,0));if(/_elbow$/.test(n))sb.lerp(sa,.5);else if(/_forearm$/.test(n))sa.lerp(sb,.5);
    if(n==='head'&&!b.HeadTopEnd)sb.copy(sa).add(new T.Vector3(0,.18,0));
    let A=toScreen(sa),B=toScreen(sb);if(A.z>1||B.z>1)continue;
    let dx=B.x-A.x,dy=B.y-A.y,L=dx*dx+dy*dy,u=L?Math.max(0,Math.min(1,((mx-A.x)*dx+(my-A.y)*dy)/L)):0,px=A.x+u*dx,py=A.y+u*dy,d=Math.hypot(mx-px,my-py);
    let mid=sa.clone().lerp(sb,u),dist=camera.position.distanceTo(mid),rad3=thick(n)*r.height/(2*dist*Math.tan(camera.fov*Math.PI/360));
    if(d>rad3+3)continue;let score=d/Math.max(1,rad3)+dist*.3;/* ưu tiên đoạn xương gần chỗ bấm nhất trên màn hình, độ sâu chỉ để phân xử */if(!best||score<best.score)best={score,dist,a,name:n}}}
  if(!best)return null;ray3.setFromCamera(ptr3.set(mx/r.width*2-1,-my/r.height*2+1),camera);let propHit=ray3.intersectObjects(props,false)[0];if(propHit&&propHit.distance<best.dist-.25)return null;
  return {kind:'joint',actor:best.a.spec.id,name:best.name,g:best.a.joints[best.name],label:best.a.spec.id+' / '+best.name}}
 // Vòng xoay XYZ đặt tại khớp của thân 3D (dữ liệu vẫn ghi vào khớp ams tương ứng).
 {const gUpd=gizmo.updateMatrixWorld;if(gUpd)gizmo.updateMatrixWorld=function(force){gUpd.call(this,force);
   if(!on||!lib||!this.object||selected?.kind!=='joint'||this.object!==selected.g)return;
   if(!jointPos3D(selected.actor,selected.name,this.worldPosition))return;
   this.eye.copy(this.cameraPosition).sub(this.worldPosition).normalize();T.Object3D.prototype.updateMatrixWorld.call(this,force)}}
 // Khi 3D đã sẵn sàng: chỉ chọn theo thân 3D hoặc vật thể; khung que ẩn không còn bắt chuột.
 {const basePick=pick;pick=function(e){if(on){let h=basePick(e);let s=lib&&templates.has('Xbot')?pick3D(e):null;if(s)return s;return h?.kind==='object'?h:null}return basePick(e)}}
 // ---- bật / tắt ----
 init().then(()=>{renderChars();invalidate()}).catch(()=>{});
 // Động tác có sẵn của Xbot (idle, walk, run, agree, headShake + 2 tư thế), chuyển sẵn sang khớp ams.
 // Gộp vào "Thư viện của anh" một lần; xoá trong thư viện thì không tự thêm lại.
 (async()=>{const KEY='ams:xbotlib:v2';if(localStorage.getItem(KEY))return;try{let j=await (await fetch('./3d/xbot-motions.json?v=2')).json();for(let kind of ['poses','motions'])for(let k of Object.keys(myLib[kind]))if(/^Xbot · /.test(k))delete myLib[kind][k];let r=mergeLibrary(myLib,j);if(saveMyLib()){localStorage.setItem(KEY,'1');refreshMy();say(`Đã thêm ${r.added} động tác/tư thế Xbot vào Thư viện của anh (★ Xbot · …)`)}}catch(e){console.warn('Không nạp được động tác Xbot',e)}})();
 envSel.onchange=()=>{envSel.blur();if(stage)setEnv(envSel.value)};
 // ---- xuất video 3D theo từng frame (thay cho ghi màn hình khi đang bật 3D) ----
 let cancel=false;
 async function export3D(){hideGPU();if(exporting3d){cancel=true;return}if(!lib){say('3D đang nạp, thử lại sau giây lát');return}
  try{await init();await Promise.all(actors.map(a=>ensureModel(modelId(a.spec))));if(actors.some(a=>!rigFor(a)))throw Error('Có model không thể tạo rig')}catch(e){say('Không thể xuất: '+e.message);return}
  let [w,h]=VIDEO_SIZES[$('videoSize').value]||[1920,1080];w-=w%2;h-=h%2;exporting3d=true;cancel=false;$('record').textContent='■ Huỷ xuất 3D';
  let mb,out,src;
  try{mb=await import('https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/+esm');
   let codec='avc',format=new mb.Mp4OutputFormat({fastStart:'in-memory'}),ext='mp4',mime='video/mp4';
   if(!(await mb.canEncodeVideo('avc',{width:w,height:h}))){codec='vp9';format=new mb.WebMOutputFormat();ext='webm';mime='video/webm'}
   playing=false;held.clear();draft.clear();camDraft=null;recording=true;recordSize=[w,h];resize();
   out=new mb.Output({format,target:new mb.BufferTarget()});src=new mb.CanvasSource(renderer.domElement,{codec,bitrate:mb.QUALITY_VERY_HIGH});out.addVideoTrack(src,{frameRate:project.fps});await out.start();
   let frames=Math.max(1,Math.round(project.duration*project.fps));
   for(let i=0;i<frames;i++){if(cancel){await out.cancel();say('Đã huỷ xuất video 3D');return}time=i/project.fps;draw();await src.add(i/project.fps,1/project.fps);if(i%5===0)say(`Đang xuất 3D ${w}×${h}: ${Math.round((i+1)/frames*100)}%`)}
   await out.finalize();let blob=new Blob([out.target.buffer],{type:mime});save(blob,`preview-3d-${w}x${h}.${ext}`);say(`Đã xuất video 3D ${w}×${h} (${(blob.size/1e6).toFixed(1)} MB)`)}
  catch(e){say('Lỗi xuất video 3D: '+e.message);console.error(e)}
  finally{exporting3d=false;recording=false;recordSize=null;resize();$('record').textContent='● Ghi video';draw()}}
 window.addEventListener('click',e=>{if(!e.target.closest?.('#record')||!on)return;e.stopPropagation();e.preventDefault();export3D()},true);
 Object.assign(window.ams,{previs:{get on(){return on},debug:{gizmo,jointPos3D,camera,canvas,rigs,ik:{solveIK,clampJoint,togglePin,applyPins,get actors(){return actors}}},env:v=>{envSel.value=v;envSel.onchange()},ready:()=>init(),pickAt:(x,y)=>{let s=pick3D({clientX:x,clientY:y});return s&&s.label}}});
}

/* ======================= v0.24.7: thanh kéo cho khớp, nhân vật, vật thể, camera, chuyển động ======================= */
{
 const SPAN={full:null,'40':40,'10':10};let spanMode=pref('sliderSpan')||'full';if(!(spanMode in SPAN))spanMode='full';
 const fmt=(v,unit)=>+(+v).toFixed(unit==='°'?1:unit==='mm'?0:unit==='cm'?1:3);
 /* phạm vi gốc của một trường: góc khớp theo giới hạn sinh học, còn lại theo loại và đơn vị mm/cm/m */
 function baseRange(kind,group,ax,name,v,unit='m'){
  if(kind==='joint'){let l=jointLimit(name,ax);return l?[l[0],l[1]]:[-180,180]}
  let fac=(UNIT_META[unit]?.factor)||1;
  if(/^Kích thước/.test(group)){let lo=unit==='mm'?5:unit==='cm'?.5:.01;return [lo,Math.max(5*fac,Math.ceil(v*2))]}
  if(group==='Hướng'||/^Xoay/.test(group))return [Math.floor((v-180)/90)*90,Math.ceil((v+180)/90)*90];
  if(ax==='y'&&kind!=='cam')return [Math.min(0,Math.floor(v-1*fac)),Math.max(3*fac,Math.ceil(v+2*fac))];
  return [Math.floor(v-8*fac),Math.ceil(v+8*fac)]}
 /* chế độ mịn: thanh chỉ phủ ±N quanh giá trị lúc bắt đầu, nên mỗi pixel nhích rất ít */
 function windowRange(b,v,unit,fixed){let n=SPAN[spanMode];if(!n||fixed)return b;let fac=(UNIT_META[unit]?.factor)||1,w=unit==='°'?n:(n/40)*fac;let lo=Math.max(b[0],v-w),hi=Math.min(b[1],v+w);if(hi-lo<1e-6){lo=b[0];hi=b[1]}return [lo,hi]}
 const sliders=[];
 function makeRow(host,label,f,meta,onLive,onDone){
  let row=document.createElement('div');row.className='slrow'+(label.length>2?' wide':'');let lab=document.createElement('span');lab.textContent=label;
  let r=document.createElement('input');r.type='range';let n=document.createElement('input');n.type='number';n.step=meta.step;
  let lim=document.createElement('div');lim.className='lim';let lo=document.createElement('span'),hi=document.createElement('span');lim.append(lo,hi);
  let s={r,n,f,meta,lo,hi,drag:false};
  const bounds=()=>{let v=f.get(),b=baseRange(meta.kind,meta.group,meta.ax,meta.name,v,meta.unit);if(meta.range)b=meta.range(v);let [a,c]=windowRange(b,v,meta.unit,meta.fixed);r.min=a;r.max=c;r.step=meta.fine;lo.textContent=fmt(a,meta.unit)+meta.unit;hi.textContent=fmt(c,meta.unit)+meta.unit;s.base=b};
  s.bounds=bounds;
  const live=v=>{if(!Number.isFinite(v))return;v=Math.max(s.base[0],Math.min(s.base[1],v));onLive(v);n.value=fmt(v,meta.unit);if(!s.drag)r.value=v};
  r.addEventListener('pointerdown',()=>{s.drag=true});
  r.addEventListener('input',()=>{s.drag=true;live(+r.value)});
  r.addEventListener('change',()=>{s.drag=false;onDone();bounds();r.value=f.get()});
  r.addEventListener('blur',()=>{s.drag=false});
  r.addEventListener('keydown',e=>{if(!/^Arrow(Left|Right|Up|Down)$/.test(e.key))return;e.preventDefault();e.stopPropagation();let d=(/Right|Up/.test(e.key)?1:-1)*meta.fine*(e.shiftKey?10:1);live(+(f.get()+d).toFixed(4));r.value=f.get();clearTimeout(s.t);s.t=setTimeout(()=>{onDone();bounds();r.value=f.get()},400)});
  n.onchange=()=>{live(parseFloat(n.value));onDone();bounds();r.value=f.get()};n.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')n.blur()};
  row.append(lab,r,n,lim);host.append(row);bounds();r.value=f.get();n.value=fmt(f.get(),meta.unit);sliders.push(s);return s}
 function syncSliders(){for(let s of sliders){if(!s.r.isConnected||s.drag)continue;let v=s.f.get();if(document.activeElement!==s.r)s.bounds();if(document.activeElement!==s.n)s.n.value=fmt(v,s.meta.unit);s.r.value=v}}

 /* bảng thông số của đối tượng đang chọn: X/Y/Z giờ có thanh kéo + giới hạn hai đầu */
 const _ri=renderInspector;
 renderInspector=function(...a){let res=_ri.apply(this,a);let el=$('inspector');for(let i=sliders.length-1;i>=0;i--)if(!sliders[i].r.isConnected||sliders[i].host===el)sliders.splice(i,1);
  let rows=inspectorRows();if(!rows.length){el.classList.remove('sl');return res}
  el.replaceChildren();el.classList.add('sl');inspInputs=[];
  let s0=selected;
  let bar=document.createElement('div');bar.className='fine';bar.style.gridColumn='1/-1';bar.innerHTML='Độ mịn thanh <select><option value="full">Toàn dải</option><option value="40">±40° quanh vị trí</option><option value="10">±10° (rất mịn)</option></select>';
  let sel=bar.querySelector('select');sel.value=spanMode;sel.title='Thu hẹp dải của thanh quanh giá trị hiện tại để nhích chính xác hơn (vị trí: ±1 m / ±25 cm)';
  sel.onchange=()=>{spanMode=sel.value;pref('sliderSpan',spanMode);sel.blur();for(let s of sliders)if(s.r.isConnected){s.bounds();s.r.value=s.f.get()}};
  el.append(bar);
  for(let [title,fields] of rows){let lab=document.createElement('div');lab.className='inspTitle';lab.textContent=title;el.append(lab);
   for(let f of fields){let unit=f.unit,meta={kind:s0.kind,group:title,ax:f.ax,name:s0.name,unit,step:f.step,fine:f.fine??(unit==='°'?.1:.005)};
    let s=makeRow(el,f.ax.toUpperCase(),f,meta,v=>{if(!selected)return;playing=false;f.set(v);if(selected.kind==='joint')clampJoint(selected.g);rememberNode(selected.g);invalidate();draw()},()=>autoCommit());s.host=el;
    if(s0.kind==='joint'){s.r.title=`Giới hạn khớp ${f.ax.toUpperCase()}: ${s.base[0]}° → ${s.base[1]}°`}}}
  return res};
 const _ui=updateInspector;updateInspector=function(){_ui();syncSliders()};

 /* camera: luôn có thanh kéo, kể cả khi đang chọn khớp */
 const CAM=[['Ngang',0,'°',{range:v=>[Math.round(v)-180,Math.round(v)+180]}],['Dọc',1,'°',{range:()=>[-89.5,89.5],fixed:true}],['Xa',2,'m',{range:v=>[.3,Math.max(30,Math.ceil(v*1.5))],fixed:true}],['Tâm X',3,'m',{}],['Tâm Y',4,'m',{}],['Tâm Z',5,'m',{}],['Tiêu cự',6,'mm',{range:()=>[10,200],fixed:true,step:1,fine:.5}]];
 let camHost=$('camInsp');
 if(camHost){for(let [label,k,unit,extra] of CAM){let f={get:()=>project?(camDraft||cameraState())[k]:[0,15,5,0,1,0][k],set:v=>{let st=shotForEdit();st[k]=v}};
   let s=makeRow(camHost,label,f,{kind:'cam',group:'cam',ax:'xyz'[k-3]||'',unit,step:unit==='°'?1:.01,fine:unit==='°'?.1:.005,...extra},v=>{if(!project||recording||workspace()!=='film')return;f.set(v);draw()},()=>autoCommit());s.host=camHost}
  /* nút tiêu cự hay dùng khi quay phim (khung 35mm) */
  let lensBar=document.createElement('div');lensBar.className='lensbar';
  for(let mm of [14,18,24,35,50,85,135]){let b=document.createElement('button');b.textContent=mm;b.title=`Ống kính ${mm}mm · góc dọc ${lensToFov(mm).toFixed(1)}°`;b.onclick=()=>{if(!project||recording||workspace()!=='film')return;let st=shotForEdit();st[6]=mm;draw();autoCommit();b.blur()};lensBar.append(b)}
  let fovInfo=document.createElement('div');fovInfo.className='lim';fovInfo.style.cssText='display:block;margin:0;font-size:11px';
  camHost.append(lensBar,fovInfo);
  const tag=$('camTag');const _d=draw;draw=function(){_d();syncSliders();if(tag)tag.textContent=!shotView?'góc nhìn thao tác':camDraft?'chưa lưu · K':'đang nhìn qua';let mm=project?(camDraft||cameraState())[6]:DEFAULT_LENS;fovInfo.textContent=`Ống ${(+mm).toFixed(1)}mm · góc dọc ${lensToFov(mm).toFixed(1)}° · ${mm<24?'góc rộng':mm<40?'tiêu chuẩn rộng':mm<70?'như mắt người':mm<110?'chân dung':'tele, nén hậu cảnh'}`;for(let b of lensBar.children)b.classList.toggle('on',Math.abs(+b.textContent-mm)<.3)}}

 /* thông số chuyển động: thêm thanh kéo dưới mỗi ô số */
 for(let [id,min,max,step] of [['mSpeed',.1,3,.05],['mDuration',.1,10,.05],['mDistance',0,10,.05],['mDirection',-180,180,1],['mHeight',0,2,.01]]){
  let n=$(id);if(!n)continue;let r=document.createElement('input');r.type='range';r.className='fsl';r.min=min;r.max=max;r.step=step;r.value=n.value||n.placeholder||min;r.setAttribute('aria-label',n.parentElement.firstChild.textContent.trim());
  r.oninput=()=>{n.value=r.value;n.dispatchEvent(new Event('input',{bubbles:true}))};r.onchange=()=>{n.dispatchEvent(new Event('change',{bubbles:true}));r.blur()};
  n.addEventListener('input',()=>{if(n.value!=='')r.value=n.value});n.after(r)}
 renderInspector();
}

// ---- Đoạn giữa 2 keyframe: chỉnh độ mượt (đường cong nhanh / chậm) và thời lượng ----
// Ease của một đoạn nằm ở key đích (key tại t1) của từng track, nên đổi đoạn = đổi ease của các key tại t1.
{
 $('animeSource').textContent=ANIME_SOURCE.startsWith('native fallback')?'Nội suy dự phòng · không tải được Anime.js từ CDN; tải lại trang để thử lại':'Nguồn: '+ANIME_SOURCE;
 const EASE_UI=[['smooth','Mượt'],['linear','Đều'],['easeIn','Tăng tốc'],['easeOut','Giảm tốc'],['easeInOut','Chậm–nhanh–chậm'],['strike','Lực đánh'],['overshoot','Nảy quá đà'],['hold','Giữ / cắt'],['cubic-bezier(0.9,0,0.9,0.15)','Khựng rồi lao'],['cubic-bezier(0.05,0.8,0.1,1)','Lao rồi khựng'],...ANIME_PRESETS];
 const BEZ_OF={smooth:[.4,0,.6,1],linear:[.33,.33,.67,.67],easeIn:[.55,0,.9,.35],easeOut:[.1,.65,.45,1],easeInOut:[.65,0,.35,1],strike:[.6,0,.95,.55],overshoot:[.34,1.56,.64,1],hold:[1,0,1,0]};
 const cv=$('segCurve'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height,YMIN=-.35,YMAX=1.35,PAD=10;
 const px=x=>PAD+x*(W-2*PAD),py=y=>H-PAD-(y-YMIN)/(YMAX-YMIN)*(H-2*PAD),ux=X=>(X-PAD)/(W-2*PAD),uy=Y=>YMIN+(H-PAD-Y)/(H-2*PAD)*(YMAX-YMIN);
 let seg=null,segSig='',bez=null,dragH=-1,dragSnap=false;
 function segTimes(){let sc=workspace()==='film'?'@camera':$('segScope').value;if(sc==='@camera')return keyTimes('c');if(sc==='all')return keyTimes('m');return [...new Set(scopeTracks().flatMap(t=>t.keys.map(k=>k[0])))].sort((a,b)=>a-b)}
 function segment(){if(!project)return null;let ks=segTimes(),f=frameOf(time);let i=ks.findIndex(k=>frameOf(k)>f);if(i<0)i=ks.length-1;if(i<1)return null;return {t0:ks[i-1],t1:ks[i]}}
 function scopeTracks(){let sc=$('segScope').value;return project.tracks.filter(t=>t.axis!=='attach'&&t.axis!=='contact'&&(sc==='all'||sc===t.actor))}
 function useCam(){return workspace()==='film'}
 function endKeys(){let out=[];if(!seg||workspace()==='character')return out;if(!useCam())for(let tr of scopeTracks()){let k=tr.keys.find(k=>atFrame(k[0],seg.t1));if(k)out.push({k,i:2})}if(useCam())for(let k of project.cameraKeys)if(atFrame(k[0],seg.t1))out.push({k,i:4});return out}
 function currentEase(){let c=new Map();for(let {k,i} of endKeys()){let e=k[i]||'smooth';c.set(e,(c.get(e)||0)+1)}return [...c.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||null}
 const easeName=e=>!e?'—':EASE_UI.find(x=>x[0]===e)?.[1]||(e.startsWith('cubic-bezier')?'Tuỳ chỉnh':e);
 function setEase(e,{save=true}={}){if(recording||workspace()==='character')return false;let ks=endKeys();if(!ks.length){$('status').textContent='Đoạn này không có key nào ở mốc cuối trong phạm vi đã chọn';return false}for(let {k,i} of ks){if(i===4){while(k.length<5)k.push(0);k[4]=e}else k[2]=e}revision++;if(save){autoSave();$('status').textContent=`Đoạn ${seg.t0.toFixed(2)}→${seg.t1.toFixed(2)}s: ${easeName(e)} · ${ks.length} key · Ctrl+Z để hoàn tác`}invalidate();return true}
 function drawCurve(e){ctx.clearRect(0,0,W,H);ctx.fillStyle='#0f1722';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#2a3a4e';ctx.lineWidth=1;ctx.setLineDash([3,3]);for(let y of [0,1]){ctx.beginPath();ctx.moveTo(PAD,py(y));ctx.lineTo(W-PAD,py(y));ctx.stroke()}ctx.setLineDash([]);
  ctx.fillStyle='#8da0b6';ctx.font='10px system-ui';ctx.fillText('nhanh',W-PAD-30,PAD+8);ctx.fillText('thời gian →',PAD+2,H-2);
  if(!e)return;ctx.strokeStyle='#4cb3ff';ctx.lineWidth=2.5;ctx.beginPath();for(let s=0;s<=80;s++){let u=s/80,v=easeValue(u,e);s?ctx.lineTo(px(u),py(v)):ctx.moveTo(px(u),py(v))}ctx.stroke();
  // chấm = vị trí của từng frame: chấm thưa là nhanh, chấm dày là chậm
  let n=Math.min(150,Math.max(2,Math.round((seg.t1-seg.t0)*project.fps)));ctx.fillStyle='#ffe06b';for(let s=0;s<=n;s++){let u=s/n;ctx.beginPath();ctx.arc(px(u),py(easeValue(u,e)),1.8,0,7);ctx.fill()}
  if(isAnimeEase(e)){bez=null;return}bez=e.startsWith('cubic-bezier')?e.slice(13,-1).split(',').map(Number):(BEZ_OF[e]||BEZ_OF.smooth).slice();
  ctx.strokeStyle='#ff4d5e';ctx.lineWidth=1;for(let [ax,ay,hx,hy] of [[0,0,bez[0],bez[1]],[1,1,bez[2],bez[3]]]){ctx.beginPath();ctx.moveTo(px(ax),py(ay));ctx.lineTo(px(hx),py(hy));ctx.stroke();ctx.fillStyle='#ff4d5e';ctx.beginPath();ctx.arc(px(hx),py(hy),5,0,7);ctx.fill()}}
 function sync(force){let s=segment(),sc=$('segScope').value,sig=[s?.t0,s?.t1,revision,sc,workspace()].join('|');if(!force&&sig===segSig)return;segSig=sig;seg=s;
  let card=$('segCard');for(let b of card.querySelectorAll('button,input'))b.disabled=!s||recording;
  if(!s){$('segInfo').textContent='Cần ít nhất 2 keyframe.';drawCurve(null);return}
  let e=currentEase();$('segInfo').textContent=`${s.t0.toFixed(2)}s → ${s.t1.toFixed(2)}s · ${(s.t1-s.t0).toFixed(2)}s · ${easeName(e)}${endKeys().length?'':' · không có key ở mốc cuối'}`;
  if(document.activeElement!==$('segDur'))$('segDur').value=(s.t1-s.t0).toFixed(2);
  for(let b of $('segEases').children)b.classList.toggle('on',b.dataset.e===e);drawCurve(e)}
 function fillScope(){let sel=$('segScope'),v=sel.value,opts=[['all','Chuyển động cả cảnh (nhân vật + vật thể)'],...actors.map(a=>[a.spec.id,'Chỉ nhân vật '+a.spec.id+(a.spec.name?' · '+a.spec.name:'')]),['@camera','🎥 Camera quay (key camera)']].filter(([id])=>workspace()==='film'?id==='@camera':id!=='@camera');
  if(sel.options.length===opts.length&&[...sel.options].every((o,i)=>o.value===opts[i][0]))return;sel.replaceChildren(...opts.map(([k,l])=>new Option(l,k)));sel.value=opts.some(o=>o[0]===v)?v:opts[0][0]}
 for(let [e,l] of EASE_UI){let b=document.createElement('button');b.textContent=l;b.dataset.e=e;b.onclick=()=>{if(!seg)return;snapshot();if(!setEase(e))history.pop();sync(true);b.blur()};$('segEases').append(b)}
 $('segScope').onchange=()=>{$('segScope').blur();sync(true)};
 const hit=ev=>{let r=cv.getBoundingClientRect();return [(ev.clientX-r.left)*W/r.width,(ev.clientY-r.top)*H/r.height]};
 cv.addEventListener('pointerdown',ev=>{if(!seg||!bez||recording)return;let [X,Y]=hit(ev),d0=Math.hypot(X-px(bez[0]),Y-py(bez[1])),d1=Math.hypot(X-px(bez[2]),Y-py(bez[3]));dragH=d0<=d1?0:1;if(Math.min(d0,d1)>40){dragH=-1;return}cv.setPointerCapture(ev.pointerId);dragSnap=false;ev.preventDefault()});
 cv.addEventListener('pointermove',ev=>{if(dragH<0)return;let [X,Y]=hit(ev),x=Math.min(1,Math.max(0,ux(X))),y=Math.min(YMAX,Math.max(YMIN,uy(Y)));bez[dragH*2]=+x.toFixed(3);bez[dragH*2+1]=+y.toFixed(3);if(!dragSnap){snapshot();dragSnap=true}if(setEase(`cubic-bezier(${bez.join(',')})`,{save:false})){segSig='';sync(true);draw()}});
 cv.addEventListener('pointerup',()=>{if(dragH<0)return;dragH=-1;if(dragSnap){autoSave();$('status').textContent=`Đoạn ${seg.t0.toFixed(2)}→${seg.t1.toFixed(2)}s: đường cong tuỳ chỉnh cubic-bezier(${bez.join(', ')}) · Ctrl+Z để hoàn tác`}});
 function retime(newDur){if(recording||workspace()==='character')return;if(!seg||!(newDur>0))return;let k=newDur/(seg.t1-seg.t0);if(Math.abs(k-1)<1e-3)return;let pf=frameOf(time)-frameOf(seg.t0),t0=seg.t0;snapshot();let r=scaleRange(project,seg.t0,seg.t1,k,{layer:useCam()?'camera':'motion'});afterEdit(`Đoạn dài ${newDur.toFixed(2)}s · các key phía sau dời ${r.shift>=0?'+':''}${r.shift.toFixed(2)}s`);seek(Math.min(project.duration,t0+Math.max(0,pf)*k/project.fps))}
 $('segDur').addEventListener('change',()=>{let v=parseFloat($('segDur').value);if(v>0&&seg)retime(Math.max(1/project.fps,Math.round(v*project.fps)/project.fps));$('segDur').blur()});
 $('segFaster').onclick=e=>{if(seg)retime(Math.max(1/project.fps,Math.round((seg.t1-seg.t0)*.8*project.fps)/project.fps));e.currentTarget.blur()};
 $('segSlower').onclick=e=>{if(seg)retime(Math.round((seg.t1-seg.t0)*1.25*project.fps)/project.fps);e.currentTarget.blur()};
 $('segPlay').onclick=e=>{if(!seg)return;selLayer=useCam()?'c':'m';selFrames=new Set([frameOf(seg.t0),frameOf(seg.t1)]);refreshMarkers();$('loopSel').checked=true;let t0=seg.t0;seek(t0);togglePlay();e.currentTarget.blur();$('status').textContent='Đang phát lặp đoạn này · Space để dừng · bỏ tích Lặp vùng để phát tiếp'};
 const _draw=draw;draw=function(){_draw();if(!project)return;fillScope();if(!playing)sync()};
}

// ======================= v0.32: scoped key editing + shared timeline lanes =======================
{
 const picker=$('actorQuick'),lanes=$('scopeLanes'),info=$('scopeInfo'),saveBtn=$('scopeSave'),delBtn=$('scopeDelete');
 let laneSig='',laneRows=[],paintFrame=-1,paintWidth=-1;
 function scope(){if(workspace()==='film')return {camera:true};if(selected?.kind==='object')return {actor:'@object:'+selected.index};if(selected?.actor)return {actor:selected.actor,joint:selected.kind==='joint'?selected.name:null};return null}
 function label(sc){if(sc?.camera)return 'Camera';if(!sc)return 'Chưa chọn';if(sc.actor.startsWith('@object:'))return objectName(project.objects[+sc.actor.slice(8)],+sc.actor.slice(8));return sc.actor+(sc.joint?' / '+jointVN(sc.joint):' · cả nhân vật')}
 function syncQuick(){let val=selected?.actor||'',sig=JSON.stringify(actors.map(a=>[a.spec.id,a.spec.name]));if(picker.dataset.sig!==sig){picker.dataset.sig=sig;picker.replaceChildren(new Option('Chọn nhân vật…',''),...actors.map(a=>new Option(a.spec.id+(a.spec.name?' · '+a.spec.name:''),a.spec.id)))}picker.value=val}
 function choose(sc){if(sc.camera){setShotView(true);setTool('camera');select(null);return}setShotView(false);if(sc.actor.startsWith('@object:')){let i=+sc.actor.slice(8);selectObjIndex(i);if($('tool').value==='camera')setTool('move')}else pickJoint(sc.actor,sc.joint||'$root')}
 function refreshLanes(force=false){if(!project)return;syncQuick();let sc=scope(),sig=JSON.stringify([revision,sc,project.duration,project.fps,actors.map(a=>a.spec.id),props.length]);if(!force&&sig===laneSig)return;laneSig=sig;lanes.replaceChildren();laneRows=[];paintFrame=-1;
  let scopes=[...actors.map(a=>({actor:a.spec.id})),...props.map((_,i)=>({actor:'@object:'+i}))];if(workspace()==='film')scopes=[{camera:true}];if(sc?.joint){let i=scopes.findIndex(x=>x.actor===sc.actor);scopes.splice(i+1,0,sc)}
  for(let item of scopes){let row=document.createElement('div'),btn=document.createElement('button'),cv=document.createElement('canvas'),frames=scopeFrames(project,item);row.className='scopeRow';row.classList.toggle('isSelected',JSON.stringify(sc)===JSON.stringify(item));btn.textContent=label(item);btn.title=label(item)+' · '+frames.length+' mốc';btn.onclick=()=>{choose(item);refreshLanes(true);invalidate();btn.blur()};cv.tabIndex=0;cv.title='Bấm để tua; gần dấu sẽ bắt đúng keyframe';cv.setAttribute('aria-label',label(item)+' timeline');cv.onpointerdown=e=>{if(recording)return;let r=cv.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),f=x*project.duration*project.fps,best=frames.reduce((b,k)=>Math.abs(k-f)<Math.abs(b-f)?k:b,Infinity);choose(item);seek(Math.abs(best-f)<7/r.width*project.duration*project.fps?best/project.fps:snapTime(project,x*project.duration));refreshLanes(true)};cv.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();e.stopPropagation();let f=frameOf(time),v=e.key==='ArrowLeft'?frames.slice().reverse().find(k=>k<f):frames.find(k=>k>f);if(v!=null)seek(v/project.fps)};row.append(btn,cv);lanes.append(row);laneRows.push({cv,frames,item})}
  paintLanes();
 }
 function paintLanes(){if(!project||lanes.hidden)return;let f=frameOf(time),w0=lanes.clientWidth;if(f===paintFrame&&w0===paintWidth)return;paintFrame=f;paintWidth=w0;for(let {cv,frames,item} of laneRows){let w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)continue;let d=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}let ctx=cv.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle='#101923';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#2c3b4c';for(let k=0;k<=10;k++){let x=k*w/10;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}let total=project.duration*project.fps;let bins=new Set();for(let f of frames){let x=Math.round(Math.max(4,Math.min(w-4,f/total*w)));if(bins.has(x))continue;bins.add(x);ctx.fillStyle=item.camera?'#65baff':item.joint?'#f8d782':'#e98391';ctx.beginPath();ctx.moveTo(x,h/2-4);ctx.lineTo(x+4,h/2);ctx.lineTo(x,h/2+4);ctx.lineTo(x-4,h/2);ctx.fill()}ctx.fillStyle='#f5f7fa';ctx.fillRect(Math.min(w-1,time/project.duration*w),0,1,h)}}
 function syncStatus(){if(!project)return;let sc=scope(),n=sc?!!laneRows.find(r=>JSON.stringify(r.item)===JSON.stringify(sc))?.frames.includes(frameOf(time)):false;info.textContent=`${label(sc)} · frame ${frameOf(time)}${n?' · có key':''}${draft.size?' · '+draft.size+' chỉnh sửa chưa lưu':''}`;saveBtn.disabled=recording||!sc;delBtn.disabled=recording||!sc||!n}
 picker.onchange=()=>{if(recording)return;if(picker.value){setShotView(false);pickJoint(picker.value,'$root');showTab('edit')}else select(null);picker.blur();invalidate()};
 saveBtn.onclick=()=>{if(recording)return;let sc=scope();if(sc)commit(sc.camera?'c':'selected');invalidate()};
 delBtn.onclick=()=>{if(recording)return;let sc=scope();if(!sc||!scopeFrames(project,sc).includes(frameOf(time)))return;snapshot();let n=removeScopedFrame(project,sc,time);seek(time);autoSave();$('status').textContent=`Đã xoá ${n} key kênh · chỉ ${label(sc)} · Ctrl+Z để hoàn tác`;invalidate()};
 $('scopeToggle').onclick=()=>{lanes.hidden=!lanes.hidden;$('scopeToggle').textContent=lanes.hidden?'Hiện track':'Ẩn track';if(!lanes.hidden)refreshLanes(true);invalidate()};
 const oldDraw=draw;draw=function(){oldDraw();if(!project||exporting)return;refreshLanes();syncStatus();paintLanes()};
 const oldLoad=load;load=function(p,...options){oldLoad(p,...options);clearPins();gizmo.detach();select(null);renderPins();laneSig='';refreshLanes(true);invalidate()};
 const oldSelect=select;select=function(s){oldSelect(s);if(project){refreshLanes();syncStatus();invalidate()}};
 new ResizeObserver(()=>{paintFrame=-1;paintLanes()}).observe(lanes);
 // Expose scoped editing to existing console automation without altering schema.
 Object.assign(window.ams,{selectJoint:pickJoint,seek,saveSelected:()=>commit('selected'),scopeFrames:()=>scopeFrames(project,scope()),saveChanged:()=>commit('changed')});
}

// v0.34 coordinated IK: the existing hinge solver remains authoritative for each limb.
function solveCoordinatedIK(ik,target){
 const a=ik.body,j=a.joints,w=Number($('ikStrength').value);
 if(!w){solveIK(ik,target);return}
 // Start from the drag baseline so repeated pointer events cannot accumulate torso drift.
 const locked=n=>pins.has(a.spec.id+'|'+n);
 if(!locked('hips'))a.root.position.copy(ik.originRoot);
 for(const [g,r] of ik.bodyStart)if(!locked(jointNameOfGroup(g)))g.rotation.copy(r);
 a.root.updateWorldMatrix(false,true);solveIK(ik,target);
 if(!ik.leg){for(let i=0;i<3;i++){if(worldPos(ik.end).distanceTo(target)<.012)break;
  for(const n of ['spine','chest',jointNameOfGroup(ik.upper).replace('shoulder','clavicle')]){let g=j[n];if(!g||locked(n))continue;let p=worldPos(g),from=worldPos(ik.end).sub(p),to=target.clone().sub(p);if(from.lengthSq()>1e-9&&to.lengthSq()>1e-9)rotateToward(g,from.normalize(),to.normalize(),w*.16)}solveIK(ik,target)}}
 if(!locked('hips')&&worldPos(ik.end).distanceTo(target)>.008){let residual=target.clone().sub(worldPos(ik.end));let d=rootAssist(residual.toArray(),.22,w*.65);a.root.position.add(new T.Vector3(...d));a.root.updateWorldMatrix(false,true);solveIK(ik,target)}
 if($('ikGround').checked){for(const s of ik.support){if(locked(s.side+'_ankle')||locked(s.side+'_hip')||locked(s.side+'_knee'))continue;let upper=j[s.side+'_hip'],mid=j[s.side+'_knee'],end=j[s.side+'_ankle'],dir=s.pos.clone().sub(worldPos(upper)).normalize(),bend=worldPos(mid).sub(worldPos(upper));bend.addScaledVector(dir,-bend.dot(dir));if(bend.lengthSq()<1e-8)bend.set(0,0,1).applyQuaternion(a.root.quaternion);solveIK({upper,mid,end,one:false,bend:bend.normalize(),initialDirection:dir},s.pos);end.quaternion.copy(end.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(s.q));clampJoint(end);end.updateWorldMatrix(false,true);[upper,mid,end].forEach(rememberNode)}}
 if(!a.root.position.equals(ik.originRoot)||draft.has(a.root))rememberNode(a.root);for(const [g,r] of ik.bodyStart)if(!sameRot(g.rotation,r)||draft.has(g))rememberNode(g);
}

// Motion Lab: isolated scalar graph edits and a non-destructive, frame-sampled layer stack.
{
 const ga=$('graphActor'),gj=$('graphJoint'),gx=$('graphAxis'),gc=$('graphCanvas'),ctx=gc.getContext('2d'),gi=$('graphInfo'),ma=$('mixActor'),mm=$('mixMask'),mi=$('mixInfo');
 let chosen=-1,dragKey=null,graphSig='',actorSig='',layers=[],bounds=null,previewRaf=0;
 const option=(text,value)=>new Option(text,value), opts=(el,items,preferred=el.value)=>{el.replaceChildren(...items.map(([v,l])=>option(l,v)));if(items.some(([v])=>v===preferred))el.value=preferred};
 opts(mm,Object.entries(MASKS));
 function graphTrack(){return project?.tracks.find(t=>t.actor===ga.value&&t.joint===gj.value&&t.axis===gx.value)}
 function graphAxes(){opts(gx,(gj.value==='$root'?['x','y','z','yaw']:['x','y','z']).map(a=>[a,a.toUpperCase()]));chosen=-1;graphSig='';keyFields();paintGraph(true)}
 function graphJoints(want=gj.value){opts(gj,[['$root','Toàn thân'],...RIG.map(([n])=>[n,jointVN(n)])],want);graphAxes()}
 function syncActors(){if(!project)return;let sig=project.characters.map(c=>c.id+'|'+c.name).join(';');if(sig===actorSig)return;actorSig=sig;let items=project.characters.map(c=>[c.id,c.id+(c.name?' · '+c.name:'')]);opts(ga,items,ga.value||selected?.actor);opts(ma,items,ma.value||selected?.actor);graphJoints();renderLayers()}
 function selectedKey(){return graphTrack()?.keys[chosen]}
 function keyFields(){let k=selectedKey();$('graphSet').disabled=$('graphDelete').disabled=!k||recording;$('graphAdd').disabled=!ga.value||recording;if(k){$('graphTime').value=+k[0].toFixed(5);$('graphValue').value=+k[1].toFixed(5);let e=k[2]||'smooth';if(!Array.from($('graphEase').options).some(o=>o.value===e))$('graphEase').append(option(e,e));$('graphEase').value=e}else{$('graphTime').value='';$('graphValue').value=''}}
 function paintGraph(force=false){if(!project||!gc.clientWidth)return;let tr=graphTrack(),keys=dragKey?.preview||tr?.keys||[],sig=[revision,ga.value,gj.value,gx.value,chosen,time,gc.clientWidth,gc.clientHeight].join('|');if(!force&&sig===graphSig)return;graphSig=sig;let w=gc.clientWidth,h=gc.clientHeight,d=Math.min(2,devicePixelRatio||1);gc.width=Math.round(w*d);gc.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);ctx.fillStyle='#0e1722';ctx.fillRect(0,0,w,h);let left=44,right=w-10,top=13,bottom=h-25,lo=0,hi=0;for(let k of keys){lo=Math.min(lo,k[1]);hi=Math.max(hi,k[1])}if(dragKey)({lo,hi}=dragKey.bounds);else{let pad=Math.max((hi-lo)*.18,gj.value==='$root'&&gx.value!=='yaw'?.15:8);lo-=pad;hi+=pad}let dur=project.duration, X=t=>left+(right-left)*t/dur,Y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);bounds={left,right,top,bottom,lo,hi,dur,X,Y};ctx.font='10px system-ui';ctx.lineWidth=1;for(let i=0;i<=4;i++){let y=top+(bottom-top)*i/4,v=hi-(hi-lo)*i/4;ctx.strokeStyle='#28394b';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillStyle='#98adc1';ctx.fillText(v.toFixed(1),3,y+3);let x=left+(right-left)*i/4;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke();ctx.fillText((dur*i/4).toFixed(1)+'s',x-10,h-7)}if(keys.length){ctx.strokeStyle='#62c7ff';ctx.lineWidth=1.8;ctx.beginPath();for(let i=0;i<=Math.max(120,w);i++){let t=dur*i/Math.max(120,w),y=Y(sample(keys,t));if(i)ctx.lineTo(X(t),y);else ctx.moveTo(X(t),y)}ctx.stroke();for(let i=0;i<keys.length;i++){let k=keys[i],x=X(k[0]),y=Y(k[1]);ctx.fillStyle=i===chosen?'#ffe178':'#80c9fb';ctx.beginPath();ctx.arc(x,y,i===chosen?5:3,0,Math.PI*2);ctx.fill()}}ctx.strokeStyle='#e47b8c';ctx.beginPath();ctx.moveTo(X(time),top);ctx.lineTo(X(time),bottom);ctx.stroke();gi.textContent=keys.length?`${keys.length} key · ${gj.value==='$root'&&gx.value!=='yaw'?'mét':'độ'} · kéo điểm hoặc nhập số · đỏ: playhead`:'Chưa có key trục này. Bấm + Key tại playhead để bắt đầu.'}
 function editGuard(){if(!project||recording)return false;if(draft.size||camDraft){$('status').textContent='Lưu hoặc bỏ chỉnh sửa đang dở trước khi dùng Motion Lab';return false}playing=false;return true}
 function changeGraph(t,v,e){if(!editGuard())return;let tr=graphTrack();if(!tr||!tr.keys[chosen])return;try{let copy=structuredClone(tr),old=tr.keys[chosen][0],k=editGraphKey(project,copy,chosen,t,v,e);if(atFrame(old,k[0])){let result=independentEdits(project,k[0],[{actor:tr.actor,joint:tr.joint,axis:tr.axis,value:k[1],ease:k[2]}]);snapshot();project.tracks=result.tracks}else{snapshot();tr.keys=copy.keys}afterEdit('Đã sửa key '+ga.value+' / '+gj.value+' / '+gx.value);seek(k[0]);chosen=graphTrack().keys.findIndex(x=>atFrame(x[0],k[0]));keyFields();paintGraph(true)}catch(err){gi.textContent=err.message}}

 ga.onchange=()=>graphJoints();gj.onchange=graphAxes;gx.onchange=()=>{chosen=-1;keyFields();paintGraph(true)};
 $('graphFollow').onclick=()=>{if(!selected?.actor)return;ga.value=selected.actor;graphJoints(selected.kind==='joint'?selected.name:'$root');keyFields()};
 $('graphSet').onclick=()=>{if($('graphTime').value===''||$('graphValue').value==='')return;changeGraph(Number($('graphTime').value),Number($('graphValue').value),$('graphEase').value)};
 $('graphAdd').onclick=()=>{if(!editGuard()||!ga.value)return;let l=evalLocal(project,ga.value,time),j=gj.value,a=gx.value,v=j==='$root'?(a==='yaw'?l.yaw:l.pos['xyz'.indexOf(a)]):(l.rot[j]?.['xyz'.indexOf(a)]||0);try{let r=independentEdits(project,time,[{actor:ga.value,joint:j,axis:a,value:v,ease:$('graphEase').value}]);snapshot();project.tracks=r.tracks;afterEdit('Đã thêm key trục '+a+' · bảo toàn key khác');chosen=graphTrack().keys.findIndex(k=>atFrame(k[0],time));keyFields();paintGraph(true)}catch(e){gi.textContent=e.message}};

 $('graphDelete').onclick=()=>{if(!editGuard()||!selectedKey())return;let tr=graphTrack();snapshot();tr.keys.splice(chosen,1);if(!tr.keys.length)project.tracks=project.tracks.filter(t=>t!==tr);chosen=-1;afterEdit('Đã xoá key riêng trục');keyFields();paintGraph(true)};
 gc.onpointerdown=e=>{if(!editGuard()||!bounds)return;let r=gc.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,keys=graphTrack()?.keys||[],best=-1,dist=11;for(let i=0;i<keys.length;i++){let k=keys[i],dd=Math.hypot(bounds.X(k[0])-x,bounds.Y(k[1])-y);if(dd<dist){dist=dd;best=i}}if(best<0){chosen=-1;seek(snapTime(project,(x-bounds.left)/(bounds.right-bounds.left)*bounds.dur));keyFields();paintGraph(true);return}chosen=best;keyFields();dragKey={bounds:{...bounds},preview:structuredClone(keys),startX:x,startY:y,moved:false};gc.setPointerCapture(e.pointerId);paintGraph(true)};
 gc.onpointermove=e=>{if(!dragKey)return;let r=gc.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,b=dragKey.bounds;if(Math.hypot(x-dragKey.startX,y-dragKey.startY)>3)dragKey.moved=true;if(!dragKey.moved)return;let tr={...graphTrack(),keys:dragKey.preview};try{editGraphKey(project,tr,chosen,(x-b.left)/(b.right-b.left)*b.dur,b.hi-(y-b.top)/(b.bottom-b.top)*(b.hi-b.lo),tr.keys[chosen][2]);paintGraph(true)}catch(err){gi.textContent=err.message}};
 gc.onpointerup=()=>{if(!dragKey)return;let d=dragKey,k=d.preview[chosen];dragKey=null;if(d.moved)changeGraph(k[0],k[1],k[2]);else{seek(k[0]);keyFields();paintGraph(true)}};gc.onpointercancel=()=>{dragKey=null;paintGraph(true)};
 function renderLayers(){let host=$('mixLayers');host.replaceChildren();for(let i=0;i<layers.length;i++){let l=layers[i],box=document.createElement('div');box.className='mixLayer';let row=document.createElement('div');row.className='row';let check=document.createElement('input');check.type='checkbox';check.checked=l.enabled;check.title='Bật / tắt layer';check.onchange=()=>l.enabled=check.checked;let name=document.createElement('input');name.type='text';name.value=l.name;name.style.flex='1';name.onchange=()=>l.name=name.value;row.append(check,name);for(let [text,fn] of [['↑',()=>{if(i){[layers[i-1],layers[i]]=[layers[i],layers[i-1]];renderLayers()}}],['↓',()=>{if(i<layers.length-1){[layers[i+1],layers[i]]=[layers[i],layers[i+1]];renderLayers()}}],['×',()=>{layers.splice(i,1);renderLayers()}]]){let b=document.createElement('button');b.textContent=text;b.onclick=fn;row.append(b)}box.append(row);let target=document.createElement('select');opts(target,project.characters.map(c=>[c.id,'Đích: '+c.id]),l.actor);target.onchange=()=>l.actor=target.value;let mask=document.createElement('select');opts(mask,Object.entries(MASKS),l.mask);mask.onchange=()=>l.mask=mask.value;let mode=document.createElement('select');opts(mode,[['override','Override'],['additive','Additive']],l.mode);mode.onchange=()=>l.mode=mode.value;let r=document.createElement('div');r.className='row';r.append(target,mask,mode);box.append(r);let controls=document.createElement('div');controls.className='row';for(let [label,k,min,max,step] of [['Bắt đầu','start',0,Math.max(project.duration,1),.1],['Weight','weight',0,1,.05],['Fade (s)','fade',0,60,.05]]){let lab=document.createElement('label'),inp=document.createElement('input');lab.className='field';lab.textContent=label;inp.type='number';inp.min=min;inp.max=max;inp.step=step;inp.value=l[k];inp.onchange=()=>{let v=Number(inp.value);if(Number.isFinite(v))l[k]=Math.max(min,Math.min(max,v));inp.value=l[k]};lab.append(inp);controls.append(lab)}box.append(controls);let small=document.createElement('small');small.textContent=l.duration.toFixed(2)+'s · '+l.tracks.length+' kênh';box.append(small);host.append(box)}mi.textContent=layers.length?`${layers.length} layer · thứ tự từ trên xuống · layer dưới ghi đè sau`:'Chưa có layer. Lấy đoạn chuyển động hoặc mở file layer JSON.';for(let id of ['mixPreview','mixApply','mixSave'])$(id).disabled=!layers.length}
 function mixAction(fn){if(!editGuard())return;try{fn()}catch(e){mi.textContent=e.message}}
 $('mixCapture').onclick=()=>mixAction(()=>{layers.push(captureLayer(project,ma.value,Number($('mixFrom').value),Number($('mixTo').value),mm.value));renderLayers()});
 $('mixSave').onclick=()=>save(new Blob([JSON.stringify({format:'ams-layers-1',layers},null,2)],{type:'application/json'}),'motion-layers.json');
 $('mixImport').onchange=async e=>{try{let data=JSON.parse(await e.target.files[0].text());if(data.format!=='ams-layers-1'||!Array.isArray(data.layers))throw Error('Không phải AMS layers');for(let l of data.layers)validateLayer(l,project);layers=data.layers;renderLayers()}catch(err){mi.textContent=err.message}finally{e.target.value=''}};
 $('mixApply').onclick=()=>mixAction(()=>{let p=composeLayers(project,layers);let errors=validate(p).errors;if(errors.length)throw Error(errors[0]);snapshot();project.tracks=p.tracks;afterEdit('Đã bake layer vào timeline · Ctrl+Z hoàn tác');layers=[];renderLayers();seek(time)});
 // Preview in a modal: temporary project used only for synchronous render, no save or changes to source.
 const dlg=document.createElement('dialog');dlg.id='layerPreviewDialog';dlg.innerHTML='<div style="padding:12px;display:grid;gap:8px"><b>Preview Motion Layers · rig nhẹ</b><canvas id="layerPreviewCanvas" style="width:100%;max-height:60vh;object-fit:contain;background:#0e1722"></canvas><div class="row"><button id="layerPreviewPlay">Dừng / phát</button><input id="layerPreviewTime" type="range" min="0" step="0.033333" style="flex:1"><button id="layerPreviewClose">Đóng</button></div><small id="layerPreviewClock"></small></div>';document.body.append(dlg);
 let preview=null,pt=0,run=false,last=0;
 function previewFrame(now){if(!preview||!dlg.open)return;if(run&&last)pt=(pt+Math.min(.1,(now-last)/1000))%preview.duration;last=now;let base=project,old=time;try{project=preview;time=pt;evaluate(pt);let state=viewState();camera.position.fromArray(cameraPosition(state));camera.lookAt(state[3],state[4],state[5]);setLens(state[6]);camera.updateMatrixWorld(true);renderer.render(scene,camera);let c=$('layerPreviewCanvas'),src=renderer.domElement;if(c.width!==src.width||c.height!==src.height){c.width=src.width;c.height=src.height}c.getContext('2d').drawImage(src,0,0);$('layerPreviewTime').value=pt;$('layerPreviewClock').textContent=pt.toFixed(2)+' / '+preview.duration.toFixed(2)+'s'}catch(e){mi.textContent=e.message;dlg.close()}finally{project=base;time=old}if(dlg.open)previewRaf=requestAnimationFrame(previewFrame)}
 $('mixPreview').onclick=()=>mixAction(()=>{preview=composeLayers(project,layers);pt=time;run=true;last=0;$('layerPreviewTime').max=preview.duration;dlg.showModal();previewRaf=requestAnimationFrame(previewFrame)});
 $('layerPreviewTime').oninput=e=>{pt=Number(e.target.value);run=false};$('layerPreviewPlay').onclick=()=>run=!run;$('layerPreviewClose').onclick=()=>dlg.close();dlg.addEventListener('close',()=>{cancelAnimationFrame(previewRaf);preview=null;invalidate()});dlg.addEventListener('keydown',e=>{e.stopPropagation()});dlg.addEventListener('keyup',e=>e.stopPropagation());
 const prevDraw=draw;draw=function(){prevDraw();if(!project||exporting)return;syncActors();if(gc.clientWidth){if(!dragKey&&chosen>=0&&!selectedKey()){chosen=-1;keyFields()}paintGraph()}};
 const prevLoad=load;load=function(p,...options){prevLoad(p,...options);chosen=-1;dragKey=null;actorSig='';graphSig='';syncActors();keyFields();paintGraph(true)};
 new ResizeObserver(()=>paintGraph(true)).observe(gc);if(project){syncActors();keyFields();renderLayers()}
 Object.assign(window.ams,{captureLayer:(id,a,b,mask)=>captureLayer(project,id,a,b,mask),composeLayers:ls=>composeLayers(project,ls)});
}

// Smart Motion: explicit range bake, transactional edits and undo.
{
 const say=m=>{$('smartInfo').textContent=m;$('status').textContent=m};
 const actor=$('smartActor'),mask=$('smartMask');for(let [k,v] of Object.entries(MASKS))mask.append(new Option(v,k));
 let sig='';function sync(){if(!project)return;let ids=project.characters.map(c=>c.id),s=ids.join('|');if(s!==sig){let old=actor.value;actor.replaceChildren(...project.characters.map(c=>new Option(c.name?c.id+' · '+c.name:c.id,c.id)));if(ids.includes(old))actor.value=old;sig=s}let i=selObj();let h=i==null?null:attachAt(project,i,time);$('smartGripNow').disabled=$('smartGripRange').disabled=!h||!/_wrist$/.test(h.joint)||recording;}
 const oldDraw=draw;draw=function(){oldDraw();if(!exporting)sync()};const oldSelect=select;select=function(s){oldSelect(s);sync();if(s?.actor)actor.value=s.actor};
 function bounds(){let a=Number($('smartStart').value),b=Number($('smartEnd').value);if($('smartStart').value===''||$('smartEnd').value==='')throw Error('Nhập đủ khoảng thời gian');return [a,b]}
 function action(fn){if(!project||recording)return;if(draft.size||camDraft){say('Lưu hoặc bỏ chỉnh sửa đang dở trước');return}playing=false;try{let r=fn();if(!r)return;let errors=validate(r.project).errors;if(errors.length)throw Error(errors[0]);snapshot();project.tracks=r.project.tracks;seek(time);afterEdit(r.msg);say(r.msg)}catch(e){say(e.message)}}
 function grip(a,b){let i=selObj();if(i==null)throw Error('Chọn đạo cụ đang được cầm');let r=twoHandGrip(project,i,a,b,{spacing:Number($('smartSpacing').value)});if(r.unreachable)throw Error('Không bake: '+r.unreachable+' frame lệch >6 cm (tối đa '+(r.worst*100).toFixed(1)+' cm). Hãy đưa tay chính gần thân hơn hoặc đổi khoảng cách tay phụ.');return {...r,msg:`Đã bake cầm hai tay · ${r.frames} frame · sai số tối đa ${(r.worst*100).toFixed(1)} cm · Ctrl+Z hoàn tác`}}
 $('smartGripNow').onclick=()=>action(()=>grip(nowT(),nowT()));$('smartGripRange').onclick=()=>{let i=selObj();if(i==null)return;$('smartStart').value=nowT();let h=attachAt(project,i,time),tr=project.tracks.find(t=>t.actor==='@object:'+i&&t.axis==='attach'),next=tr?.keys.find(k=>k[0]>time+1e-7);$('smartEnd').value=Math.max(nowT(),Math.min(project.duration,next?next[0]-1/project.fps:project.duration,nowT()+2));if(h)actor.value=h.to;showTab('motionlab')};
 $('smartStartHere').onclick=()=>$('smartStart').value=nowT();$('smartEndHere').onclick=()=>$('smartEnd').value=nowT();
 $('smartBakeGrip').onclick=()=>action(()=>grip(...bounds()));$('smartMirror').onclick=()=>action(()=>({project:mirrorRange(project,actor.value,...bounds(),mask.value),msg:'Đã lật tư thế theo đoạn · giữ nguyên root, camera và đạo cụ'}));
 $('smartSmooth').onclick=()=>action(()=>{let r=smoothKeys(project,actor.value,...bounds(),mask.value,Number($('smartStrength').value));if(!r.count){say('Không có key trung gian phù hợp');return null}return {...r,msg:'Đã làm mượt '+r.count+' key · giữ điểm đầu/cuối và đoạn Hold/Strike/Overshoot'}});
 $('smartContacts').onclick=()=>action(()=>{let r=autoContacts(project,actor.value);if(!r.added){say('Không tìm được đoạn chân trụ mới; chân có contact cũ không bị sửa');return null}return {...r,msg:'Đã thêm '+r.added+' đoạn khóa chân · giữ contact cũ'}});
 $('smartPath').onclick=()=>action(()=>({project:offsetPath(project,actor.value,...bounds(),Number($('smartX').value),Number($('smartZ').value),Number($('smartArc').value)),msg:'Đã thêm đường di chuyển root · không tự sinh bước chân, kiểm tra contact nếu cần'}));
 for(let b of document.querySelectorAll('[data-smart-view]'))b.onclick=()=>{if(!project||recording)return;if(shotView&&camDraft){say('Lưu camera quay trước khi đổi góc xem');return}setShotView(false);let st=viewState().slice(),[a,e]=b.dataset.smartView.split(',').map(Number);st[0]=a;st[1]=e;setCam(st);invalidate()};$('smartFocus').onclick=()=>{if(!project||recording)return;if(shotView&&camDraft){say('Lưu camera quay trước khi focus');return}setShotView(false);frameSelected()};
 sync();Object.assign(window.ams,{smartGrip:(i,a,b,o)=>twoHandGrip(project,i,a,b,o),smartMirror:(id,a,b,m)=>mirrorRange(project,id,a,b,m),smartContacts:id=>autoContacts(project,id)});
}

// v0.41 Production Studio. All edits are explicit, undoable, and schema-v2-compatible.
{
 const say=m=>$('status').textContent=m, host=$('prodTree'), actorEl=$('prodActor'), joints=$('prodJoints'), camEl=$('prodCameras'), qgrid=$('prodQuadGrid');let sig='',balanceSig='',quad=false,lastQuad=0,report=null;
 const button=(label,fn,cls)=>{let b=document.createElement('button');b.textContent=label;b.onclick=fn;if(cls)b.className=cls;return b};
 const textEl=(tag,txt)=>{let e=document.createElement(tag);e.textContent=txt;return e};
 function guard(){if(!project||recording)return false;if(draft.size||camDraft){say('Lưu hoặc bỏ chỉnh sửa đang dở trước');return false}playing=false;return true}
 function change(fn,msg){if(!guard())return;try{let next=fn();let v=validate(next);if(v.errors.length)throw Error(v.errors[0]);let t=time;snapshot();project.tracks=next.tracks;project.cameraKeys=next.cameraKeys||[];if(next.production!==undefined)project.production=next.production;else delete project.production;revision++;seek(t);afterEdit(typeof msg==='function'?msg():msg);sync(true)}catch(e){say(e.message)}}
 function bounds(){let a=$('prodStart'),b=$('prodEnd');if(a.value===''||b.value==='')throw Error('Nhập đủ Đầu và Cuối');return [+a.value,+b.value]}
 function fillJoints(){let old=new Set([...joints.selectedOptions].map(o=>o.value));joints.replaceChildren(...RIG.map(([n])=>{let o=new Option(jointVN(n),n);o.selected=old.has(n);return o}))}
 function setGroup(re){for(let o of joints.options)o.selected=re.test(o.value)}
 actorEl.onchange=()=>{fillJoints();balanceSig='';invalidate()};$('prodArms').onclick=()=>setGroup(/^[LR]_(clavicle|shoulder|elbow|forearm|wrist)$/);$('prodLegs').onclick=()=>setGroup(/^[LR]_(hip|knee|ankle)$/);$('prodClear').onclick=()=>setGroup(/a^/);
 $('prodRotate').onclick=()=>change(()=>rotateGroup(project,actorEl.value,[...joints.selectedOptions].map(o=>o.value),nowT(),$('prodAxis').value,+$('prodDelta').value),'Đã ghi key nhóm khớp · Ctrl+Z hoàn tác');
 $('prodStartHere').onclick=()=>$('prodStart').value=nowT();$('prodEndHere').onclick=()=>$('prodEnd').value=nowT();
 $('prodBalance').onclick=()=>{let r;change(()=>{r=bakeBalance(project,actorEl.value,...bounds(),{strength:+$('prodBalanceStrength').value});if(!r.changed)throw Error(`Không có frame cần chỉnh hoặc IK không đạt (${r.skipped} frame bỏ qua)`);return r.project},()=>`Đã cân bằng ${r.changed} frame · bỏ qua ${r.skipped} · sai số chân tối đa ${(r.worst*100).toFixed(1)} cm (trước contact solver)`)};
 function setView(s){if(!project||recording)return;setCam(s.slice());invalidate()}
 function angle(a,e){let s=viewState().slice();s[0]=a;s[1]=e;setView(s)}
 for(let b of document.querySelectorAll('[data-pview]'))b.onclick=()=>{if(project)angle(...b.dataset.pview.split(',').map(Number))};
 $('prodCamAdd').onclick=()=>change(()=>addCamera(project,$('prodCamName').value,viewState().slice()),'Đã lưu camera tĩnh');
 $('prodCamView').onclick=()=>{let c=production(project).cameras.find(c=>c.id===camEl.value);if(c)setView(c.state)};
 $('prodCamReplace').onclick=()=>change(()=>{let q=structuredClone(project),d=production(q),c=d.cameras.find(c=>c.id===camEl.value);if(!c)throw Error('Chọn camera');c.state=viewState().slice();q.production=d;return q},'Đã cập nhật camera · ghép lại shot để cập nhật timeline');
 $('prodCamDelete').onclick=()=>change(()=>{let q=structuredClone(project),d=production(q),id=camEl.value;if(d.shots.some(s=>s.camera===id))throw Error('Camera đang được shot sử dụng');d.cameras=d.cameras.filter(c=>c.id!==id);q.production=d;return q},'Đã xóa camera');
 $('prodShotAdd').onclick=()=>change(()=>addShot(project,$('prodShotName').value,camEl.value,...bounds()),'Đã thêm shot');
 $('prodBaseReset').onclick=()=>{if(confirm('Lấy timeline camera hiện tại làm nền cho các shot?'))change(()=>{let q=structuredClone(project),d=production(q);d.baseCameraKeys=structuredClone(q.cameraKeys||[]);q.production=d;return q},'Đã cập nhật camera nền')};
 $('prodCompile').onclick=()=>{if(confirm('Ghép các shot vào camera timeline? Camera key hiện tại sẽ được bake; Ctrl+Z có thể hoàn tác.'))change(()=>compileShots(project),'Đã ghép camera shot vào timeline · dùng được cho video, GLB và storyboard')};
 function sync(force=false){if(!project)return;let s=String(revision);if(force||s!==sig){let d=production(project);sig=s;let a=actorEl.value,c=camEl.value;actorEl.replaceChildren(...project.characters.map(c=>new Option(c.name?`${c.id} · ${c.name}`:c.id,c.id)));if(project.characters.some(c=>c.id===a))actorEl.value=a;fillJoints();camEl.replaceChildren(...d.cameras.map(c=>new Option(c.name,c.id)));if(d.cameras.some(x=>x.id===c))camEl.value=c;let opened=new Set([...host.querySelectorAll('details[open]')].map(x=>x.dataset.actor));host.replaceChildren();for(let a of project.characters){let row=document.createElement('details');row.dataset.actor=a.id;row.open=opened.has(a.id);let sum=textEl('summary',a.id+(a.name?' · '+a.name:''));row.append(sum,button('Chọn toàn thân',()=>{pickJoint(a.id,'$root');actorEl.value=a.id;fillJoints()}));for(let [j] of RIG.filter(x=>!/(finger|toe)/.test(x[0])))row.append(button('↳ '+jointVN(j),()=>pickJoint(a.id,j)));host.append(row)}(project.objects||[]).forEach((o,i)=>host.append(button('Vật thể · '+objectName(o,i),()=>selectObjIndex(i))));if(workspace()==='film')host.append(button('Camera quay',()=>{select(null);setShotView(true)}));let list=$('prodShots');list.replaceChildren();for(let sh of d.shots){let row=document.createElement('div');row.className='row';row.append(button(`${sh.start.toFixed(2)}–${sh.end.toFixed(2)}s · ${sh.name}`,()=>{seek(sh.start);let c=d.cameras.find(c=>c.id===sh.camera);if(c)setView(c.state)}),button('×',()=>change(()=>{let q=structuredClone(project),d=production(q);d.shots=d.shots.filter(s=>s.id!==sh.id);q.production=d;return q},'Đã xóa shot · ghép lại để cập nhật timeline')));list.append(row)}let events=contactEvents(project),el=$('prodEvents'),rail=$('prodContactRail');el.replaceChildren();rail.replaceChildren();for(let sh of d.shots){let b=button(sh.name,()=>seek(sh.start),'shot');b.style.left=(100*sh.start/project.duration)+'%';b.style.width=(100*(sh.end-sh.start)/project.duration)+'%';b.title=sh.name;rail.append(b)}for(let ev of events.slice(0,500)){let title=`${ev.t.toFixed(2)}s · ${ev.actor} ${ev.joint}: ${ev.label}`;el.append(button(title,()=>seek(ev.t)));let b=button('',()=>seek(ev.t),'contact');b.title=title;b.style.left=Math.min(99.4,100*ev.t/project.duration)+'%';rail.append(b)}if(!events.length)el.textContent='Chưa có contact / cầm thả';report=null;$('prodIssues').textContent='Bấm quét để xem lỗi cảnh hiện tại'}
 if(!playing&&actorEl.value&&document.querySelector('.tab[data-tab=production]').classList.contains('on')){let k=[revision,time,actorEl.value].join('|');if(k!==balanceSig){balanceSig=k;try{let b=balanceInfo(project,actorEl.value,time);$('prodBalanceInfo').textContent=b.airborne?'Không có chân trụ':`Chân trụ: ${b.feet.join(', ')} · lệch trọng tâm ước tính ${(b.error*100).toFixed(1)} cm`}catch(e){$('prodBalanceInfo').textContent=e.message}}}}
 $('prodValidate').onclick=()=>{if(!guard())return;try{report=fullReport(project);let el=$('prodIssues');el.replaceChildren(textEl('small',`${report.summary.errors} lỗi · ${report.summary.warnings} cảnh báo · ${report.summary.info} thông tin`));for(let m of report.validation.errors.concat(report.validation.warnings))el.append(textEl('small',m));for(let m of report.motion.slice(0,150)){let b=button(`${m.severity==='error'?'Lỗi':'Cảnh báo'} ${m.from??0}s · ${m.message}`,()=>{seek(m.from||0);if(m.actor?.startsWith('@object:'))selectObjIndex(+m.actor.split(':')[1]);else if(actors.some(a=>a.spec.id===m.actor))pickJoint(m.actor,m.joint||'$root')});b.title=m.fix||'';el.append(b)}if(report.motion.length>150)el.append(textEl('small','Còn mục khác trong báo cáo JSON'))}catch(e){say(e.message)}};
 $('prodReport').onclick=()=>{if(!project||recording)return;try{save(new Blob([JSON.stringify(fullReport(project),null,2)],{type:'application/json'}),'motion-report.json')}catch(e){say(e.message)}};
 // 4-view lightweight previews. Render only on demand, throttle during playback, use existing WebGL context.
 let views=[['Camera quay',null],['Trước',[0,0]],['Bên phải',[90,0]],['Trên',[0,89.5]]];for(let [name,dir] of views){let b=button('',()=>{quad=false;qgrid.hidden=true;$('prodQuad').textContent='4 góc';if(dir)angle(...dir);else setShotView(true);invalidate()});b.append(document.createElement('canvas'),textEl('span',name+' · bấm để chỉnh'));qgrid.append(b)}
 $('prodQuad').onclick=()=>{quad=!quad;qgrid.hidden=!quad;$('prodQuad').textContent=quad?'Đóng 4 góc':'4 góc';invalidate()};
 function quadRender(){if(!quad||recording||exporting)return;let now=performance.now();if(playing&&now-lastQuad<150)return;lastQuad=now;let st=viewState().slice(),original={pos:camera.position.clone(),q:camera.quaternion.clone(),fov:camera.fov};try{for(let [i,[,dir]] of views.entries()){let s=dir?[dir[0],dir[1],...st.slice(2)]:cameraState(time);camera.position.fromArray(cameraPosition(s));camera.lookAt(...s.slice(3,6));setLens(s[6]);camera.updateMatrixWorld(true);renderer.setRenderTarget(null);renderer.render(scene,camera);let c=qgrid.children[i].querySelector('canvas');let w=Math.min(640,canvas.width),h=Math.max(1,Math.round(w*canvas.height/canvas.width));if(c.width!==w||c.height!==h){c.width=w;c.height=h}c.getContext('2d').drawImage(canvas,0,0,w,h)}}finally{camera.position.copy(original.pos);camera.quaternion.copy(original.q);camera.fov=original.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);(globalThis.__amsP3D?.on?globalThis.__amsP3D.render():renderOutlined());renderGizmo()}}
 $('prodFull').onclick=()=>{let on=document.body.classList.toggle('prodFull');$('prodFull').textContent=on?'Thoát toàn màn hình':'Toàn màn hình';requestAnimationFrame(()=>{resize();invalidate()})};
 let menu=document.createElement('div');menu.id='prodMenu';menu.hidden=true;document.body.append(menu);function openMenu(x,y){if(workspace()!=='animation')return;menu.replaceChildren(button('Focus đối tượng (F)',()=>{frameSelected();menu.hidden=true}),button('Key vùng chọn',()=>{$('scopeSave').click();menu.hidden=true}),button('Khóa / mở khớp',()=>{togglePinSelected();menu.hidden=true}),button('Mở Studio',()=>{showTab('production');menu.hidden=true}),button('Xem 4 góc',()=>{$('prodQuad').click();menu.hidden=true}));menu.hidden=false;menu.style.left=Math.max(0,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(0,Math.min(y,innerHeight-menu.offsetHeight-8))+'px'}$('prodContext').onclick=e=>openMenu(e.clientX,e.clientY);canvas.addEventListener('contextmenu',e=>{if(!e.altKey)return;e.preventDefault();openMenu(e.clientX,e.clientY)});document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&e.target!==$('prodContext'))menu.hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.hidden=true;if(document.body.classList.contains('prodFull'))$('prodFull').click();if(quad)$('prodQuad').click()}});
 // Synchronized image pack, identical camera/time, original schema and AI brief included.
 const pngBytes=async c=>{let blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw Error('Không chụp được ảnh PNG');return new Uint8Array(await blob.arrayBuffer())};
 $('prodExport').onclick=()=>{if(!guard())return;let ts;try{ts=storyboardTimes(project,...bounds(),$('prodFrames').value,+$('prodCount').value)}catch(e){say(e.message);return}let control=$('prodControl').checked;withExport([960,540],async()=>{let a=ts[0],b=ts.at(-1),files=[{name:'project.json',data:stringifyProject(project)},{name:'ai-brief.json',data:JSON.stringify(makeAiBrief(project,{level:'detailed'}))},{name:'contacts.json',data:JSON.stringify(contactEvents(project))}],frames=[],dr=depthRange(a,b);depthMat.uniforms.near.value=dr[0];depthMat.uniforms.far.value=dr[1];poseCanvas.width=960;poseCanvas.height=540;for(let [i,t] of ts.entries()){let name=`frame-${String(i+1).padStart(3,'0')}`,rgb=`rgb/${name}.png`,pose=`openpose/${name}.png`,depth=`depth/${name}.png`;say(`Storyboard ${i+1}/${ts.length}`);frameAt(t);renderOutlined();files.push({name:rgb,data:await pngBytes(canvas)});if(control){files.push({name:pose,data:await pngBytes(renderPose(960,540))});renderDepth();files.push({name:depth,data:await pngBytes(canvas)})}frames.push({t,rgb,...(control?{openpose:pose,depth}:{}),camera:cameraAt(project,t),shot:production(project).shots.find(s=>t>=s.start&&t<s.end)?.name||null,actors:project.characters.map(c=>({id:c.id,pose:evalPose(project,c.id,t)})),props:(project.objects||[]).map((o,i)=>({name:objectName(o,i),...propTransform(project,i,t)}))});await new Promise(r=>setTimeout(r,0))}files.push({name:'manifest.json',data:JSON.stringify({format:'ams-storyboard-1',width:960,height:540,depthRange:control?dr:null,frames},null,2)});save(new Blob([zipStore(files)],{type:'application/zip'}),'storyboard-ai.zip');say(`Đã xuất ${ts.length} mốc đồng bộ RGB${control?' + Depth + OpenPose':''}`)})};
 // Named scene library uses IndexedDB, separate from the existing single-scene autosave.
 function db(){return new Promise((resolve,reject)=>{let r=indexedDB.open('ams-production',1);r.onupgradeneeded=()=>r.result.createObjectStore('scenes',{keyPath:'name'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
 async function store(mode,op){let d=await db();try{return await new Promise((resolve,reject)=>{let tx=d.transaction('scenes',mode),r=op(tx.objectStore('scenes'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
 async function library(){let el=$('prodLibrary');try{let all=await store('readonly',s=>s.getAll());el.replaceChildren();for(let item of all.sort((a,b)=>b.savedAt-a.savedAt)){let row=document.createElement('div');row.className='row';row.append(button(item.name,()=>{if(!guard()||!confirm('Mở cảnh '+item.name+'?'))return;try{snapshot();load(item.project);seek(Math.min(item.time||0,project.duration));autoSave();say('Đã mở '+item.name)}catch(e){say(e.message)}}),button('JSON',()=>save(new Blob([stringifyProject(item.project)],{type:'application/json'}),safeName(item.name)+'.json')),button('×',async()=>{if(!confirm('Xóa cảnh đã lưu '+item.name+'?'))return;try{await store('readwrite',s=>s.delete(item.name));await library()}catch(e){say(e.message)}}));el.append(row)}if(!all.length)el.textContent='Chưa có cảnh lưu'}catch(e){el.textContent='Không mở được thư viện: '+e.message}}
 $('prodProjectSave').onclick=async()=>{if(!guard())return;let name=$('prodProjectName').value.trim();if(!name){say('Nhập tên cảnh');return}try{let old=await store('readonly',s=>s.get(name));if(old&&!confirm('Ghi đè cảnh '+name+'?'))return;await store('readwrite',s=>s.put({name,project:structuredClone(project),time,savedAt:Date.now()}));await library();say('Đã lưu '+name)}catch(e){say('Không lưu được: '+e.message)}};library();
 const oldDraw=draw;draw=function(...args){let r=oldDraw(...args);if(project&&!recording&&!exporting){sync();quadRender()}return r};const oldLoad=load;load=function(p,...options){let r=oldLoad(p,...options);sig='';balanceSig='';if(project){$('prodStart').value=0;$('prodEnd').value=Math.min(2,project.duration);sync(true)}return r};
 if(project)sync(true);Object.assign(window.ams,{production:()=>production(project),balance:(id,t)=>balanceInfo(project,id,t),contacts:()=>contactEvents(project)});
}

// v0.42 Editorial: synchronized timeline and non-destructive clip exports.
{
 const status=m=>$('status').textContent=m;
 const guard=()=>{if(!project||recording)return false;if(draft.size||camDraft){status('Lưu hoặc bỏ chỉnh sửa đang dở trước');return false}playing=false;return true};
 const range=()=>{let a=$('prodStart').value,b=$('prodEnd').value;if(a===''||b==='')throw Error('Nhập đủ Đầu và Cuối');return [+a,+b]};
 const run=fn=>{if(!guard())return;try{fn()}catch(e){status(e.message)}};
 const downloadJson=(name,x)=>save(new Blob([JSON.stringify(x,null,2)],{type:'application/json'}),name);
 function preview(){let n=+$('edSpeed').value;$('edDuration').textContent=project&&n>=.1&&n<=4?`${project.duration.toFixed(2)}s → ${(Math.max(1,Math.round(project.duration*project.fps/n))/project.fps).toFixed(2)}s`:'Tốc độ 0.1–4×'}
 $('edSpeed').oninput=preview;for(let b of document.querySelectorAll('[data-ed-speed]'))b.onclick=()=>{$('edSpeed').value=b.dataset.edSpeed;preview()};
 $('edRetime').onclick=()=>run(()=>{let old=project.duration,q=retimeScene(project,+$('edSpeed').value),factor=q.duration/old,t=time*factor;snapshot();selFrames=new Set([...selFrames].map(f=>Math.round(f*factor)));project.duration=q.duration;project.tracks=q.tracks;project.cameraKeys=q.cameraKeys||[];for(let k of ['notes','intendedContacts','production','livePins'])if(q[k]!==undefined)project[k]=q[k];for(let id of ['prodStart','prodEnd']){let e=$(id);if(e.value!=='')e.value=Math.min(q.duration,Math.max(0,+e.value*factor)).toFixed(6)}revision++;seek(t);afterEdit(`Đã đổi tốc độ cảnh · ${q.duration.toFixed(2)}s`);$('info').textContent=`${actors.length} nhân vật · ${actors.reduce((n,a)=>n+Object.keys(a.joints).length,0)} khớp\n${project.fps} FPS · ${q.duration.toFixed(2)}s · schema v${project.schemaVersion}`;$('edClips').replaceChildren();preview()});
 $('edPreview').onclick=()=>run(()=>{let rs=clipRanges(project,...range(),+$('edSeconds').value,{byShot:$('edShot').checked}),host=$('edClips');host.replaceChildren();rs.forEach(([a,b],i)=>{let el=document.createElement('button');el.textContent=`Clip ${i+1} · ${a.toFixed(2)}–${b.toFixed(2)}s`;el.onclick=()=>seek(a);host.append(el)});status(`${rs.length} clip · dùng chung trạng thái tại ranh giới`)});
 $('edExtract').onclick=()=>run(()=>{let q=extractScene(project,...range());save(new Blob([stringifyProject(q)],{type:'application/json'}),'scene-clip.json');status('Đã xuất đoạn độc lập · không đổi cảnh gốc')});
 $('edPack').onclick=()=>run(()=>{let pack=makeClipPack(project,...range(),+$('edSeconds').value,{byShot:$('edShot').checked});save(new Blob([pack.zip()],{type:'application/zip'}),'scene-clips.zip');status(`Đã xuất ${pack.manifest.clips.length} clip + trạng thái nối`)});
 $('edState').onclick=()=>run(()=>{downloadJson('scene-state.json',sceneState(project,time));status('Đã xuất trạng thái toàn cảnh')});
 document.querySelector('.tabs button[data-tab="production"]').addEventListener('click',preview);preview();Object.assign(window.ams,{retimeScene:s=>retimeScene(project,s),extractScene:(a,b)=>extractScene(project,a,b),clipRanges:(a,b,s,o)=>clipRanges(project,a,b,s,o)});
}

// v0.43: editable duration directly on timeline, procedural walking and motion capture.
{
 const say=m=>$('status').textContent=m, info=m=>$('mocapInfo').textContent=m;
 const guard=()=>{if(!project||recording)return false;if(draft.size||camDraft){say('Lưu hoặc bỏ chỉnh sửa đang dở trước');return false}playing=false;return true};
 function change(fn,msg,{factor=1}={}){if(!guard())return;try{let q=fn(),errors=validate(q).errors;if(errors.length)throw Error(errors[0]);snapshot();let t=time*factor;project.tracks=q.tracks;project.duration=q.duration;project.cameraKeys=q.cameraKeys||[];for(let k of ['notes','intendedContacts','production','livePins'])if(q[k]!==undefined)project[k]=q[k];else delete project[k];selFrames.clear();for(let id of ['prodStart','prodEnd']){let e=$(id);if(e.value!=='')e.value=Math.min(q.duration,Math.max(0,+e.value*factor)).toFixed(6)}$('info').textContent=`${actors.length} nhân vật · ${actors.reduce((n,a)=>n+Object.keys(a.joints).length,0)} khớp\n${project.fps} FPS · ${q.duration.toFixed(2)}s · schema v${project.schemaVersion}`;afterEdit(msg);seek(t);$('edClips').replaceChildren();return true}catch(e){say(e.message);return false}}
 function resizeTo(d,mode=$('durationMode').value){if(!project)return;let factor=mode==='stretch'?Math.round(d*project.fps)/project.fps/project.duration:1;change(()=>resizeTimeline(project,d,mode),mode==='stretch'?'Đã co giãn mọi chuyển động':'Đã đổi độ dài, giữ nguyên keyframe',{factor})}
 $('setDuration').onclick=()=>resizeTo(Number($('duration').value));$('quickDurationSet').onclick=()=>resizeTo(Number($('quickDuration').value));$('quickDuration').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();resizeTo(Number(e.target.value));e.target.blur()}};
 $('durationMore').onclick=()=>resizeTo(project.duration+10,'keep');for(let b of document.querySelectorAll('[data-duration]'))b.onclick=()=>resizeTo(+b.dataset.duration);$('durationFit').onclick=()=>resizeTo(Math.max(1/project.fps,Math.ceil(lastEvent(project)*project.fps-1e-8)/project.fps),'keep');
 $('walkHere').onclick=()=>{try{let a=actors.find(a=>a.spec.id===$('prodActor').value);if(!a)throw Error('Chọn nhân vật');let p=a.root.position;$('walkPoints').value+=($('walkPoints').value.trim()?'\n':'')+p.x.toFixed(2)+', '+p.z.toFixed(2)}catch(e){say(e.message)}};
 $('walkApply').onclick=()=>{let id=$('prodActor').value;if(!confirm('Tạo bước chân, ghi đè chuyển động '+id+' trong đoạn?'))return;change(()=>{let pts=$('walkPoints').value.trim().split(/\n+/).filter(Boolean).map(s=>s.trim().split(/[\s,;]+/).map(Number));return walkWaypoints(project,id,nowT(),+$('walkSeconds').value,pts,{run:$('walkMode').value==='run'}).project},'Đã tạo bước chân qua waypoint · Ctrl+Z hoàn tác')};
 let captured=null,cancel=false;function ready(data){if(!Array.isArray(data?.frames)||data.frames.length<2)throw Error('JSON cần frames [{t, worldLandmarks}]');captured=data;$('mocapSave').disabled=false;$('mocapApply').disabled=false;info(`${data.frames.length} mẫu · ${data.frames.filter(f=>f.worldLandmarks?.length===33).length} nhận diện được. Chọn nhân vật và playhead rồi áp dụng.`)}
 $('mocapAnalyze').onclick=async()=>{cancel=false;$('mocapAnalyze').disabled=true;$('mocapCancel').disabled=false;try{ready(await captureVideo($('mocapVideo').files[0],{from:+$('mocapFrom').value,seconds:+$('mocapSeconds').value,fps:+$('mocapFps').value,maxSamples:budget(project,'frames'),progress:info,cancelled:()=>cancel}))}catch(e){info(e.message+' · Có thể nhập landmark JSON thay thế.')}finally{$('mocapAnalyze').disabled=false;$('mocapCancel').disabled=true}};$('mocapCancel').onclick=()=>cancel=true;
 $('mocapJson').onchange=async e=>{try{let data=JSON.parse(await e.target.files[0].text());ready(data)}catch(e){info(e.message)}finally{e.target.value=''}};
 $('mocapSave').onclick=()=>{if(captured)save(new Blob([JSON.stringify(captured)],{type:'application/json'}),'mocap-landmarks.json')};
 $('mocapApply').onclick=()=>{if(!captured)return;let id=$('prodActor').value;if(!confirm('Áp mocap vào '+id+' tại '+time.toFixed(2)+'s? Các khớp cơ thể liên quan sẽ bị ghi đè.'))return;let result;if(change(()=>{result=importPoseFrames(project,id,nowT(),captured.frames,{smoothing:+$('mocapSmooth').value});return result.project},'Đã áp mocap · Ctrl+Z hoàn tác'))info(`Đã áp ${result.valid} mẫu, bỏ ${result.skipped} mẫu thiếu khớp · kết thúc ${result.end.toFixed(2)}s`)};
 Object.assign(window.ams,{resizeTimeline:(d,mode)=>resizeTimeline(project,d,mode),walkWaypoints:(id,t,d,pts,o)=>walkWaypoints(project,id,t,d,pts,o),importPoseFrames:(id,t,frames,o)=>importPoseFrames(project,id,t,frames,o)});
}

// v0.44: target controls, persistent world-space pins and camera-follow baking.
{
 const $info=$('targetInfo'),say=m=>{$info.textContent=m;$('status').textContent=m};
 const actorId=()=>$('prodActor').value;
 const xyz=()=>['targetX','targetY','targetZ'].map(id=>{if($(id).value.trim()==='')throw Error('Nhập đủ XYZ');return Number($(id).value)});
 const setXYZ=v=>['targetX','targetY','targetZ'].forEach((id,i)=>$(id).value=v[i].toFixed(4));
 const bounds=()=>{if($('prodStart').value===''||$('prodEnd').value==='')throw Error('Nhập Đầu/Cuối trong Studio');return [+$('prodStart').value,+$('prodEnd').value]};
 function run(fn){if(!project||recording)return;try{fn()}catch(e){say(e.message)}}
 function refresh(){let el=$('targetPins'),old=el.value;el.replaceChildren(...(project?.livePins||[]).map((c,i)=>new Option(`${c.actor} · ${jointVN(c.joint)}${c.reference?' → '+(c.reference.kind==='actor'?c.reference.actor+'/'+c.reference.joint:objectName(project.objects[c.reference.index],c.reference.index)):''} · ${c.from.toFixed(2)}–${c.to.toFixed(2)}s`,String(i))));if([...el.options].some(o=>o.value===old))el.value=old;$('targetRemove').disabled=!el.options.length}
 function apply(fn,msg){run(()=>{if(draft.size||camDraft)throw Error('Lưu hoặc bỏ chỉnh sửa đang dở trước');playing=false;let q=fn(),e=validate(q).errors;if(e.length)throw Error(e[0]);snapshot();project.tracks=q.tracks;project.cameraKeys=q.cameraKeys||[];for(let k of ['livePins','production'])if(q[k]!==undefined)project[k]=q[k];else delete project[k];afterEdit();seek(time);refresh();say(typeof msg==='function'?msg():msg)})}
 $('targetSelected').onclick=()=>run(()=>{if(!selected?.g)throw Error('Chọn khớp hoặc đối tượng trong viewport');draw();setXYZ(worldPos(selected.g).toArray())});
 $('targetTop').onclick=()=>run(()=>{if(selected?.kind!=='object')throw Error('Chọn vật thể');let box=new T.Box3().setFromObject(selected.g),center=box.getCenter(new T.Vector3());setXYZ([center.x,box.max.y,center.z]);say('Đã lấy đỉnh hộp bao; không phải bề mặt chính xác của lưới')});
 $('targetCurrent').onclick=()=>run(()=>{let l=evalPose(project,actorId(),time);if(!l)throw Error('Chọn nhân vật');setXYZ(fk(l).pos[$('targetJoint').value])});
 $('targetWarp').onclick=()=>{let r;apply(()=>{r=warpRoot(project,actorId(),...bounds(),xyz(),{carry:$('targetCarry').checked,yaw:$('targetYaw').value.trim()===''?null:+$('targetYaw').value});return r.project},()=>`Warp Δ ${r.delta.map(v=>v.toFixed(2)).join(', ')}m${r.contactWarning?' · Có khóa điểm/foot contact: kiểm tra trượt chân hoặc ngoài tầm với.':''}`)};
 $('semanticTouch').onclick=()=>{let r;apply(()=>{if(!selected?.actor)throw Error('Chọn nhân vật đích trong viewport');if(!['L_wrist','R_wrist'].includes($('targetJoint').value))throw Error('Chọn cổ tay trái hoặc phải');r=planTouch(project,{actor:actorId(),targetActor:selected.actor,hand:$('targetJoint').value==='L_wrist'?'left':'right',landmark:$('semanticLandmark').value,approach:$('semanticApproach').value,from:bounds()[0],to:bounds()[1],fade:+$('targetFade').value,fullBody:$('targetFullBody').checked});return r.project},()=>`Hướng ${r.direction} · sai số lòng bàn tay ${(r.maxPalmError*100).toFixed(1)} cm · xuyên xấp xỉ ${(r.penetration*100).toFixed(1)} cm${r.warning?' · cần chỉnh lại':''}`)};
 $('targetPin').onclick=()=>apply(()=>{let [from,to]=bounds();return addLivePin(project,{actor:actorId(),joint:$('targetJoint').value,from,to,target:xyz(),fade:+$('targetFade').value,orientation:$('targetOrientation').checked,assist:$('targetAssist').checked,fullBody:$('targetFullBody').checked})},'Đã thêm khóa IK thời gian thực · Ctrl+Z hoàn tác');
 $('targetDynamic').onclick=()=>apply(()=>{let [from,to]=bounds(),id=actorId(),joint=$('targetJoint').value,ref,w;if(selected?.kind==='object'){ref={kind:'object',index:selected.index};w=propTransform(project,selected.index,from)}else if(selected?.kind==='joint'||selected?.kind==='actor'){let j=selected.kind==='actor'?'$root':selected.name;ref={kind:'actor',actor:selected.actor,joint:j};let f=fk(evalPose(project,selected.actor,from));w={pos:f.pos[j],q:f.q[j]}}else throw Error('Chọn khớp nhân vật khác hoặc vật thể trong viewport');let current=fk(evalPose(project,id,from)).pos[joint];ref.offset=$('targetKeepOffset').checked?Q.rot(Q.inv(w.q),V.sub(current,w.pos)):[0,0,0];return addLivePin(project,{actor:id,joint,from,to,target:current,reference:ref,fade:+$('targetFade').value,orientation:$('targetOrientation').checked,assist:$('targetAssist').checked,fullBody:$('targetFullBody').checked})},'Đã thêm khóa động · phát timeline để kiểm tra');
 const polishSay=m=>{$('polishInfo').textContent=m;say(m)};
 $('polishBlend').onclick=()=>apply(()=>blendBridge(project,actorId(),...bounds(),{mask:$('polishMask').value,root:$('polishRoot').checked}),'Đã nối tư thế bằng quaternion · Ctrl+Z hoàn tác');
 $('polishScan').onclick=()=>run(()=>{let all=sceneCollisionsAt(project,time);polishSay(all.length?all.map(x=>x.label).join(' · '):'Không phát hiện va chạm giữa nhân vật, vũ khí và vật thể tại playhead')});
 // Collision scans and root repair run off the UI thread. Stale results cannot overwrite edits.
 let polishJob=null;
 function stopPolish(message){if(polishJob){polishJob.terminate();polishJob=null}for(let id of ['polishRange','polishScanAll','polishAvoid'])if($(id))$(id).disabled=false;$('polishCancel').disabled=true;if(message)polishSay(message)}
 function startPolish(kind,options,onDone){run(()=>{if(draft.size||camDraft)throw Error('Lưu hoặc bỏ chỉnh sửa đang dở trước');stopPolish();let [a,b]=bounds(),id=actorId(),rev=revision;playing=false;let worker=new Worker(new URL('./motion-worker.js?v=1.0.0-rc.22',import.meta.url),{type:'module'});polishJob=worker;for(let key of ['polishRange','polishScanAll','polishAvoid'])if($(key))$(key).disabled=true;$('polishCancel').disabled=false;polishSay(kind==='avoid'?'Đang tính sửa đường đi…':'Đang quét va chạm…');worker.onmessage=({data})=>{if(polishJob!==worker)return;stopPolish();if(!data.ok){polishSay(data.error);return}if(revision!==rev||recording||draft.size||camDraft){polishSay('Dự án đã thay đổi; bỏ kết quả cũ. Chạy lại nếu cần.');return}run(()=>onDone(data.result))};worker.onerror=e=>{if(polishJob===worker)stopPolish('Không khởi chạy được worker: '+(e.message||'kiểm tra localhost/HTTPS'))};worker.postMessage({kind,project,id,a,b,options})})}
 $('polishCancel').onclick=()=>stopPolish('Đã hủy tác vụ · không thay đổi dự án');
 $('polishRange').onclick=()=>startPolish('scan',{substeps:+$('polishDensity').value},r=>{let el=$('polishEvents');el.replaceChildren(...r.events.slice(0,150).map(h=>{let b=document.createElement('button');b.textContent=`${h.from.toFixed(2)}–${h.to.toFixed(2)}s · ${h.kind==='floor'?'Sàn':h.kind==='self'?'Tự xuyên':h.kind==='actor'?h.target:objectName(project.objects[h.target],h.target)} · ${(h.depth*100).toFixed(1)} cm${h.joint?' · '+h.joint:''}`;b.onclick=()=>{if(draft.size||camDraft){polishSay('Lưu hoặc bỏ chỉnh sửa đang dở trước');return}playing=false;seek(h.peakTime);if(h.kind==='object'&&props[h.target])selectObjIndex(h.target)};return b}));polishSay(`${r.frames}/${r.samples} mẫu có va chạm · sâu nhất ${(r.worst*100).toFixed(1)} cm · ${r.events.length} nhóm lỗi${r.events.length>150?' (hiện 150)':''}`)});
 $('polishScanAll')?.addEventListener('click',()=>startPolish('scanAll',{substeps:+$('polishDensity').value},r=>{let el=$('polishEvents');el.replaceChildren(...r.events.slice(0,150).map(h=>{let b=document.createElement('button');b.textContent=`${h.from.toFixed(2)}–${h.to.toFixed(2)}s · ${h.label}`;b.onclick=()=>{if(draft.size||camDraft){polishSay('Lưu hoặc bỏ chỉnh sửa đang dở trước');return}playing=false;seek(h.peakTime);if(h.kind==='object'&&props[h.target])selectObjIndex(h.target);else if(h.objectIndex!=null&&props[h.objectIndex])selectObjIndex(h.objectIndex);else if(h.actor)pickJoint(h.actor,'$root')};return b}));polishSay(`Toàn cảnh: ${r.frames}/${r.samples} mẫu va chạm · sâu nhất ${(r.worst*100).toFixed(1)} cm · ${r.events.length} cụm va chạm`)}));
 $('polishAvoid').onclick=()=>startPolish('avoid',{maxShift:+$('polishShift').value},result=>{if(!result.changed){polishSay(`Không chỉnh được frame nào · còn ${result.remaining} frame lỗi, bảo vệ ${result.skipped}`);return}apply(()=>result.project,()=>{let m=`Đã chỉnh ${result.changed} frame · còn ${result.remaining} frame va chạm · bảo vệ ${result.skipped} · sâu nhất ${(result.worst*100).toFixed(1)} cm`;$('polishInfo').textContent=m;return m})});
 $('targetRemove').onclick=()=>apply(()=>removeLivePin(project,Number($('targetPins').value)),'Đã xóa khóa điểm');
 $('targetMeasure').onclick=()=>run(()=>{let e=pinErrors(project,time);say(e.length?e.map(x=>`${x.actor}/${jointVN(x.joint)}: ${(x.error*100).toFixed(2)} cm`).join(' · '):'Không có khóa điểm tại playhead')});
 $('targetFollow').onclick=()=>apply(()=>followCamera(project,actorId(),$('targetCameraJoint').value,...bounds()),'Đã tạo key camera bám nhân vật · bật Camera quay để xem');
 let originalLoad=load;load=function(p,...options){stopPolish();$('polishEvents').replaceChildren();originalLoad(p,...options);refresh()};let originalAfterEdit=afterEdit;afterEdit=function(msg){originalAfterEdit(msg);$('polishEvents').replaceChildren();refresh()};document.querySelector('.tabs button[data-tab="production"]').addEventListener('click',refresh);refresh();
 Object.assign(window.ams,{planTouch:o=>planTouch(project,o),warpRoot:(id,a,b,v,o)=>warpRoot(project,id,a,b,v,o),addLivePin:o=>addLivePin(project,o),pinErrors:t=>pinErrors(project,t),followCamera:(id,j,a,b,o)=>followCamera(project,id,j,a,b,o)});
}

// v1.0 RC — Production Studio. Worker transactions, revision guards and local checkpoints.
{
 const info=$('v1Status'),say=m=>{info.textContent=m;$('status').textContent=m},num=id=>{let v=$(id).value;if(v.trim()===''||!Number.isFinite(+v))throw Error('Nhập số hợp lệ: '+id);return +v},vec=(id,n)=>{let v=$(id).value.split(',').map(s=>s.trim());if(v.length!==n||v.some(s=>!s||!Number.isFinite(+s)))throw Error('Nhập '+n+' tọa độ, phân cách dấu phẩy');return v.map(Number)},id=()=>$('prodActor').value,bounds=()=>[num('prodStart'),num('prodEnd')],text=id=>$(id).value;
 let job=null;
 function stop(message){if(job){job.terminate();job=null}for(let b of document.querySelectorAll('[data-v1-work]'))b.disabled=false;$('v1Cancel').disabled=true;if(message)say(message)}
 function guard(){if(!project||recording||exporting)throw Error('Đợi xuất/ghi hình kết thúc');if(draft.size||camDraft)throw Error('Lưu hoặc bỏ chỉnh sửa đang dở trước')}
 function commitProject(q,message){let errors=validate(q).errors;if(errors.length)throw Error(errors[0]);let t=time,a=id(),range=['prodStart','prodEnd'].map(k=>Number($(k).value)||0),old=selected&&{kind:selected.kind,actor:selected.actor,name:selected.name,index:selected.index};snapshot();load(q);seek(Math.min(t,project.duration));$('prodStart').value=Math.min(range[0],project.duration);$('prodEnd').value=Math.min(range[1],project.duration);if(project.characters.some(c=>c.id===a))$('prodActor').value=a;$('v1ReadIdentity').click();if(old?.actor&&project.characters.some(c=>c.id===old.actor))pickJoint(old.actor,old.name||'$root');else if(old?.kind==='object'&&props[old.index])selectObjIndex(old.index);afterEdit();if(project.studio?.lighting&&globalThis.__amsP3D?.setEnvironment)globalThis.__amsP3D.setEnvironment(project.studio.lighting);say(message)}
 function work(kind,args,done){try{guard();stop();playing=false;let rev=revision;let w=new Worker(new URL('./studio-worker.js?v=1.0.0-rc.22',import.meta.url),{type:'module'});job=w;for(let b of document.querySelectorAll('[data-v1-work]'))b.disabled=true;$('v1Cancel').disabled=false;say('Đang xử lý '+kind+'…');w.onmessage=({data})=>{if(job!==w)return;stop();if(!data.ok){say(data.error);return}if(rev!==revision||recording||exporting||draft.size||camDraft){say('Dự án đã thay đổi; kết quả cũ bị bỏ qua');return}try{done(data.result)}catch(e){say(e.message)}};w.onerror=e=>{if(job===w)stop('Không chạy được Worker: '+(e.message||'mở qua localhost/HTTPS'))};w.postMessage({kind,project,args})}catch(e){stop(e.message)}}
 const bind=(el,kind,args,msg,after)=>{$(el).onclick=()=>{try{work(kind,args(),r=>{commitProject(r.project||r,typeof msg==='function'?msg(r):msg);after?.(r)})}catch(e){say(e.message)}}};
 $('v1All').onclick=()=>{if(project){$('prodStart').value=0;$('prodEnd').value=project.duration;say('Chọn toàn cảnh')}};$('v1Cancel').onclick=()=>stop('Đã hủy · dự án không đổi');
 bind('rc2Ragdoll','ragdoll',()=>[id(),...bounds(),{impulse:num('rc2Impulse'),direction:num('rc2Direction'),vertical:num('rc2Vertical'),drive:num('rc2Drive'),damping:num('rc2Damping'),recovery:num('rc2Recovery'),hit:text('rc2Hit')}],r=>`Đã bake ragdoll · ${r.frames} mẫu · ${r.contacts} bước chạm sàn · dịch chuyển tối đa ${r.peak.toFixed(2)}m`);
 bind('rigidRagdoll','rigid',()=>[id(),...bounds(),{impulse:num('rc2Impulse'),direction:num('rc2Direction'),vertical:num('rc2Vertical'),drive:num('rc2Drive'),damping:num('rc2Damping'),recovery:num('rc2Recovery'),hit:text('rc2Hit'),substeps:num('rigidHz'),iterations:num('rigidIterations')}],r=>`Rapier · đã bake · ${r.frames} mẫu · ${r.contacts} bước chạm sàn · dịch chuyển tối đa ${r.peak.toFixed(2)}m`);
 bind('v1Impact','impact',()=>[id(),...bounds(),{force:num('v1Force'),direction:num('v1Direction'),damping:num('v1Damping')}],r=>`Đã bake phản ứng lực · ${r.skipped} mẫu pin được bảo vệ`);
 bind('v1Ballistic','ballistic',()=>[id(),...bounds(),{vertical:num('v1Vertical'),horizontal:num('v1Horizontal'),direction:num('v1Direction')}],r=>`Quỹ đạo ${r.flight.toFixed(2)}s · ngang ${r.distance.toFixed(2)}m`);
 bind('v1JointRepair','joints',()=>[id(),...bounds(),{maxDegrees:num('v1JointAngle')}],r=>`Đã sửa ${r.changed} mẫu · bảo vệ ${r.skipped} · điểm lỗi ${r.before.toFixed(4)} → ${r.after.toFixed(4)}`);
 bind('v1ScriptApply','script',()=>[text('v1Script'),id(),nowT()],r=>`Đã tạo ${r.count} lệnh · kết thúc ${r.end.toFixed(2)}s`);
 const matchOpts=()=>({group:text('v1MatchGroup'),speed:num('v1MatchSpeed'),blend:num('v1Blend')});
 $('v1Match').onclick=()=>{try{work('match',[id(),nowT(),matchOpts()],r=>{$('v1Matches').replaceChildren(...r.map(x=>{let d=document.createElement('div');d.textContent=`${x.name} @ ${x.phase.toFixed(2)}s · cost ${x.score.toFixed(4)} · ${x.travel.toFixed(2)}m/s`;return d}));say(r.length?`Đã tìm ${r.length} ứng viên · cost càng thấp càng gần`:'Không có ứng viên')})}catch(e){say(e.message)}};
 bind('v1Insert','insert',()=>[id(),nowT(),matchOpts()],r=>`Chèn ${r.name} @ ${r.phase.toFixed(2)}s · đến ${r.end.toFixed(2)}s`);
 bind('v1Ambient','ambient',()=>[id(),...bounds(),{strength:num('v1AmbientStrength')}],'Đã thêm chuyển động nhẹ');
 bind('v1Grip','grip',()=>[id(),...bounds(),{side:text('v1Hand'),diameter:num('v1Diameter')}],'Đã bake độ cong ngón tay');
 bind('v1Build','world',()=>[text('v1World'),{x:num('v1WorldX'),z:num('v1WorldZ'),scale:num('v1WorldScale')}],r=>`Thêm ${r.added} cấu trúc (${WORLD_SPECS[text('v1World')]?.label||text('v1World')})`);
 {const syncWorldSpec=()=>{let sp=WORLD_SPECS[$('v1World')?.value],sc=Number($('v1WorldScale')?.value)||1,el=$('v1WorldInfo');if(sp&&el){let sz=sp.baseSize.map(v=>v*sc);el.textContent=`Kích thước bao: ${formatDimensions(sz,'m')} (${formatDimensions(sz,'cm')}) · ${sp.parts} cấu kiện · ${sp.desc}`}};$('v1World')?.addEventListener('change',syncWorldSpec);$('v1WorldScale')?.addEventListener('input',syncWorldSpec);syncWorldSpec()}
 bind('v1Terrain','terrain',()=>[id(),...bounds(),{maxLift:num('v1Lift')}],r=>`Đã sửa ${r.changed} mẫu · bỏ qua ${r.skipped} · sai số ${(100*r.worst).toFixed(2)}cm`);
 bind('v1Route','route',()=>[id(),nowT(),num('v1RouteSeconds'),vec('v1Dest',2),{run:$('v1Run').checked}],r=>`A* ${r.points.length} waypoint · ${r.distance.toFixed(2)}m · đến ${r.end.toFixed(2)}s`);
 bind('v1Camera','camera',()=>[...bounds(),{mode:text('v1CameraMode'),actor:id(),azimuth:num('v1Azimuth'),orbit:num('v1Orbit'),aspect:(canvas.width||960)/(canvas.height||540)}],'Đã tạo camera tracking · Ctrl+Z hoàn tác',()=>setShotView(true));
 bind('v1Look','look',()=>[id(),...bounds(),vec('v1LookXYZ',3)],'Đã tạo key quay đầu');
 $('v1ReadIdentity').onclick=()=>{let c=project?.characters.find(c=>c.id===id());if(!c)return;for(let [key,v] of Object.entries({v1CharName:c.name||'',v1CharDesc:c.desc||'',v1Wardrobe:c.identity?.wardrobe||'',v1Reference:c.identity?.reference||'',v1Expression:c.identity?.expression||''}))$(key).value=v;say('Đọc nhận diện '+c.id)};
 $('prodActor').addEventListener('change',()=>$('v1ReadIdentity').click());
 bind('v1Identity','identity',()=>[id(),{name:text('v1CharName'),description:text('v1CharDesc'),wardrobe:text('v1Wardrobe'),reference:text('v1Reference'),expression:text('v1Expression')}],'Đã lưu nhận diện nhân vật');
 const episodeFields={v1Series:'series',v1Episode:'episode',v1Scene:'scene',v1Style:'style',v1Environment:'environment',v1Lighting:'lighting'};
 $('v1ReadEpisode').onclick=()=>{let m=project?.studio||{};for(let [k,v] of Object.entries(episodeFields))$(k).value=m[v]||(v==='lighting'?'studio':'');say('Đọc thông tin cảnh')};
 bind('v1EpisodeSave','episode',()=>[Object.fromEntries(Object.entries(episodeFields).map(([k,v])=>[v,text(k)]))],'Đã lưu thông tin sản xuất');
 $('v1Package').onclick=()=>{try{work('pack',[...bounds(),num('v1ClipSeconds')],r=>{save(new Blob([r.bytes],{type:'application/zip'}),'production-pack.zip');say(`Đã xuất ${r.manifest.clips.length} clip · JSON, prompt và trạng thái nối`)})}catch(e){say(e.message)}};
 $('v1Multi').onclick=async()=>{try{guard();let file=$('v1MultiFile').files[0];if(!file||file.size>50*1024*1024)throw Error('Chọn landmark JSON dưới 50 MB');let rev=revision,at=nowT(),data=JSON.parse(await file.text());if(rev!==revision)throw Error('Dự án đã thay đổi');work('multi',[at,data],r=>commitProject(r.project,r.reports.map(x=>`${x.id}: ${x.valid} mẫu`).join(' · ')))}catch(e){say(e.message)}};
 // Preview-only performance options; record/export never use reduced quality.
 try{$('v1Eco').checked=localStorage.getItem('ams-v1-eco')==='1';$('v1PreviewFPS').value=localStorage.getItem('ams-v1-preview-fps')||'60'}catch{}
 function quality(){try{localStorage.setItem('ams-v1-eco',$('v1Eco').checked?'1':'0');localStorage.setItem('ams-v1-preview-fps',$('v1PreviewFPS').value)}catch{}resize();invalidate()}
 $('v1Eco').onchange=quality;$('v1PreviewFPS').onchange=quality;$('v1GPU').textContent='WebGL · WebGPU preview tùy chọn';
 // IndexedDB checkpoint history with separate names/timestamps. Never overwrite on save.
 function db(){return new Promise((ok,no)=>{let r=indexedDB.open('ams-v1-checkpoints',1);r.onupgradeneeded=()=>r.result.createObjectStore('versions',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
 async function tx(mode,fn){let d=await db();try{return await new Promise((ok,no)=>{let t=d.transaction('versions',mode),r=fn(t.objectStore('versions'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}}
 async function checkpoints(){try{let all=await tx('readonly',s=>s.getAll()),host=$('v1Checkpoints');host.replaceChildren();for(let x of all.sort((a,b)=>b.savedAt-a.savedAt)){let row=document.createElement('div');row.className='row';let button=(label,fn)=>{let b=document.createElement('button');b.textContent=label;b.onclick=fn;return b};row.append(button(`${x.name} · ${new Date(x.savedAt).toLocaleString('vi-VN')}`,()=>{try{guard();if(confirm('Khôi phục checkpoint?'))commitProject(x.project,'Khôi phục '+x.name)}catch(e){say(e.message)}}),button('JSON',()=>save(new Blob([stringifyProject(x.project)],{type:'application/json'}),`checkpoint-${x.id}.json`)),button('×',async()=>{if(confirm('Xóa checkpoint?'))try{await tx('readwrite',s=>s.delete(x.id));await checkpoints()}catch(e){say(e.message)}}));host.append(row)}if(!all.length)host.textContent='Chưa có checkpoint'}catch(e){$('v1Checkpoints').textContent='Không đọc được IndexedDB: '+e.message}}
 $('v1Checkpoint').onclick=async()=>{try{guard();let name=text('v1CheckpointName').trim();if(!name)throw Error('Nhập tên checkpoint');await tx('readwrite',s=>s.add({name,savedAt:Date.now(),project:structuredClone(project)}));await checkpoints();say('Đã lưu checkpoint '+name)}catch(e){say(e.message)}};checkpoints();
 const budgetFields={frames:'budgetFrames',keys:'budgetKeys',actorFrames:'budgetActors',clips:'budgetClips'};
 function budgetUI(){for(let [k,i] of Object.entries(budgetFields))$(i).value=budget(project,k)}
 function budgetPreset(v){for(let [k,i] of Object.entries(budgetFields))$(i).value=v[k]}
 $('budgetEco').onclick=()=>budgetPreset({frames:18000,keys:300000,actorFrames:3600,clips:24});$('budgetMax').onclick=()=>budgetPreset({frames:360000,keys:12000000,actorFrames:120000,clips:600});
 $('budgetApply').onclick=()=>{try{guard();stop();let values=Object.fromEntries(Object.entries(budgetFields).map(([k,i])=>[k,Number($(i).value)]));if(Object.values(values).some(x=>!Number.isSafeInteger(x)||x<1))throw Error('Nhập số nguyên dương cho ngân sách');snapshot();project.studio={...project.studio,workBudget:values};autoSave();say('Đã đổi ngân sách xử lý')}catch(e){say(e.message)}};
 const oldLoad=load;load=function(p,...options){stop();let r=oldLoad(p,...options);budgetUI();$('v1ReadIdentity').click();$('v1ReadEpisode').click();if(project.studio?.lighting)globalThis.__amsP3D?.setEnvironment?.(project.studio.lighting);return r};if(project)budgetUI();
 Object.assign(window.ams,{studioVersion:'1.0-rc.2',runStudio:(kind,args=[])=>work(kind,args,r=>commitProject(r.project||r,'Đã áp dụng '+kind))});
 if(project){$('v1ReadIdentity').click();$('v1ReadEpisode').click()}
}

// Full-scene WebGPU on the opt-in r180 entry, leaving the normal WebGL pipeline untouched.
function fullGPUFrame(s,cam){if(!sceneGPU?.ready||!$('fullGPU').checked||!playing||recording||exporting||!$('prodQuadGrid').hidden){if(sceneGPU)sceneGPU.canvas.hidden=true;return false}let ratio=ecoPreview()?.75:1;let ok=sceneGPU.render(s,cam,$('view').clientWidth,$('view').clientHeight,ratio,renderer.toneMappingExposure);sceneGPU.canvas.hidden=!ok;return ok}
{let box=$('fullGPU');box.disabled=T.REVISION!=='180'||!navigator.gpu||!globalThis.isSecureContext;box.title=box.disabled?'Mở index-webgpu.html trên HTTPS/localhost có WebGPU':'';
 box.onchange=async()=>{let gen=++sceneGPUGeneration;sceneGPU?.dispose();sceneGPU=null;if(!box.checked){invalidate();return}if($('rc2GPU').checked){$('rc2GPU').checked=false;$('rc2GPU').onchange()}let c=document.createElement('canvas');c.className='gpuPreview';c.hidden=true;$('view').append(c);try{let {SceneWebGPU}=await import('./full-webgpu.js');let x=new SceneWebGPU(c,m=>{if(gen!==sceneGPUGeneration)return;box.checked=false;gpuStatus('WebGL dự phòng · '+m);invalidate()});sceneGPU=x;await x.init();if(gen!==sceneGPUGeneration){x.dispose();return}gpuStatus('WebGPU 3D sẵn sàng · phát cảnh 3D');invalidate()}catch(e){c.remove();if(gen===sceneGPUGeneration){box.checked=false;sceneGPU?.dispose();sceneGPU=null;gpuStatus('WebGL dự phòng · '+e.message);invalidate()}}};}
// RC2: native GPU preview, isolated from the editable WebGL canvas.
function gpuStatus(m){$('v1GPU').textContent=m;$('rc2GPUState').textContent=m}
function hideGPU(){if(sceneGPU)sceneGPU.canvas.hidden=true;if(gpuMode&&!gpuMode.canvas.hidden){gpuMode.canvas.hidden=true;if(gpuMode.ready)gpuStatus('WebGL chỉnh sửa · WebGPU chờ phát Rig')}}
function gpuPreviewFrame(){if(!gpuMode?.ready||!$('rc2GPU').checked||!playing||recording||exporting||globalThis.__amsP3D?.on||!$('prodQuadGrid').hidden){hideGPU();return false}const c=gpuMode.canvas;let ratio=ecoPreview()?.75:1;let ok=gpuMode.render([...actors.map(a=>a.root),...props,grid],camera,Math.round($('view').clientWidth*ratio),Math.round($('view').clientHeight*ratio));const wasHidden=c.hidden;c.hidden=!ok;if(ok&&wasHidden)gpuStatus('WebGPU · đang phát Rig');return ok}
{const box=$('rc2GPU');box.checked=false;box.disabled=true;box.title='RC17 chỉ hiển thị model có skin. Dùng WebGPU 3D đầy đủ nếu hỗ trợ.';box.onchange=async()=>{const gen=++gpuGeneration;if(box.checked&&$('fullGPU').checked){$('fullGPU').checked=false;$('fullGPU').onchange()}if(gpuMode){gpuMode.dispose();gpuMode.canvas.remove();gpuMode=null}if(!box.checked){gpuStatus('WebGL · chỉnh sửa và xuất phim');invalidate();return}const c=document.createElement('canvas');c.className='gpuPreview';c.hidden=true;c.setAttribute('aria-hidden','true');$('view').append(c);const instance=new RigWebGPU(c,m=>{if(gen!==gpuGeneration)return;box.checked=false;gpuStatus('WebGL dự phòng · '+m);$('status').textContent=m;invalidate()});gpuMode=instance;gpuStatus('Khởi tạo WebGPU…');try{await instance.init();if(gen!==gpuGeneration){instance.dispose();return}globalThis.__amsP3D?.setRigPreview?.();gpuStatus('WebGPU sẵn sàng · bấm Phát');invalidate()}catch(e){if(gen!==gpuGeneration)return;box.checked=false;gpuStatus('WebGL dự phòng · '+e.message);c.remove();invalidate()}};document.addEventListener('visibilitychange',()=>{if(document.hidden)hideGPU()});}

$('record').addEventListener('click',hideGPU,true);document.addEventListener('click',e=>{if(e.target.closest('[data-tab=export],#prodPack,#prodExport'))hideGPU()},true);

// RC5: exact-frame precision inspector + zoomable, grouped timeline.
{
 const status=m=>$('status').textContent=m, guard=()=>{if(!project||recording||exporting)throw Error('Dừng phát/xuất trước');if(draft.size||camDraft)throw Error('Lưu K hoặc bỏ chỉnh sửa đang dở trước');playing=false}, run=fn=>{try{guard();fn()}catch(e){status(e.message);$('rc5IKInfo').textContent=e.message;$('rc5TimelineInfo').textContent=e.message}}, apply=(q,msg)=>{let v=validate(q);if(v.errors.length)throw Error(v.errors[0]);snapshot();project.tracks=q.tracks;project.cameraKeys=q.cameraKeys;project.studio=q.studio;afterEdit(msg);seek(time);syncInspector(true);$('rc5TimelineInfo').textContent=msg;paintTimeline(true)}, actorId=()=>{let id=selected?.actor||$('actorQuick').value;if(!id)throw Error('Chọn nhân vật trước');return id};
 const inputVector=(prefix,n)=>Array.from({length:n},(_,i)=>Number($(prefix+i).value)), setVector=(prefix,values)=>values.forEach((x,i)=>$(prefix+i).value=+x.toFixed(5));
 let inspectorSig='',lastGoal=null;
 // RC20.3 + RC21: each X/Y/Z box gets a slider with live 3D preview while dragging;
 // editing rc5Rot automatically releases rc5KeepOrientation so orientation edits never snap back.
 const IK_SLIDE={rc5Pos:[.5,.005,'Đích'],rc5Pole:[1,.01,'Pole'],rc5Rot:[180,1,'Hướng']},ikSlides=[],ikSlideDraft=new Set();
 function clearIKSlideDraft(){for(const g of ikSlideDraft)draft.delete(g);ikSlideDraft.clear()}
 function previewIKSlide(){if(!project||recording||exporting||playing)return;for(const k of draft.keys())if(!ikSlideDraft.has(k))return;clearIKSlideDraft();let id=selected?.actor||$('actorQuick').value,j=$('rc5Limb').value,a=actors.find(x=>x.spec.id===id);if(!a)return;let l=evalPose(project,id,time);if(!l)return;let w=fk(l),s=j[0],arm=j.endsWith('wrist'),up=s+(arm?'_shoulder':'_hip'),mid=s+(arm?'_elbow':'_knee'),target=inputVector('rc5Pos',3),pole=inputVector('rc5Pole',3),rotQ=($('rc5KeepOrientation').checked&&lastGoal)?lastGoal.rotation:Q.euler(...inputVector('rc5Rot',3).map(x=>x*rad));let sol=solveHinge(w,l,up,mid,j,target,rotQ,pole,arm?-1:1);if(!sol)return;let lim=$('rc5Limits').checked;for(const [jn,vals] of Object.entries(sol)){let g=a.joints[jn];if(!g)continue;let clamped=vals.map((v,k)=>{let b=lim?jointLimit(jn,'xyz'[k]):null;return (b?Math.max(b[0],Math.min(b[1],v)):v)*rad});let e=new T.Euler(clamped[0],clamped[1],clamped[2]);draft.set(g,{p:g.position.clone(),r:e,s:g.scale.clone()});ikSlideDraft.add(g)}let testRot={...l.rot};for(const [jn,vals] of Object.entries(sol)){testRot[jn]=vals.map((v,k)=>{let b=lim?jointLimit(jn,'xyz'[k]):null;return b?Math.max(b[0],Math.min(b[1],v)):v})}let err=V.len(V.sub(fk({...l,rot:testRot}).pos[j],target));$('rc5IKInfo').textContent=`Xem trước IK · ${id} · sai số ${(err*100).toFixed(2)}cm · thả chuột để lưu`;invalidate()}
 for(const [p,[span,step,name]] of Object.entries(IK_SLIDE))for(let i=0;i<3;i++){let n=$(p+i),r=document.createElement('input');r.type='range';r.className='fsl';r.step=step;r.setAttribute('aria-label',name+' '+'XYZ'[i]);n.after(r);ikSlides.push({p,n,r,span});const unlockRot=()=>{if(p==='rc5Rot'&&$('rc5KeepOrientation').checked)$('rc5KeepOrientation').checked=false};r.oninput=()=>{n.value=r.value;unlockRot();previewIKSlide()};r.onchange=()=>{n.value=r.value;unlockRot();r.blur();if($('rc5AutoApply').checked){clearIKSlideDraft();$('rc5Apply').click()}};n.addEventListener('input',()=>{r.value=n.value;unlockRot();previewIKSlide()})}
 function recenterIK(){for(const s of ikSlides){let v=Number(s.n.value)||0;if(s.p==='rc5Pos'){s.r.min=+(v-s.span).toFixed(3);s.r.max=+(v+s.span).toFixed(3)}else{s.r.min=-s.span;s.r.max=s.span}s.r.value=v}}
 recenterIK();
 function syncInspector(force=false){if(!project||ikSlideDraft.size&&!force)return;let id=selected?.actor||$('actorQuick').value,j=$('rc5Limb').value;if(!id)return;let s=[revision,frameOf(time),id,j].join('|');if(!force&&s===inspectorSig)return;inspectorSig=s;clearIKSlideDraft();let g=readGoal(project,id,j,time);lastGoal=g;setVector('rc5Pos',g.target);setVector('rc5Pole',g.pole);setVector('rc5Rot',Q.toEuler(g.rotation).map(x=>x/rad));recenterIK();$('rc5IKInfo').textContent=`${id} · frame ${frameOf(time)} · ${g.saved?'Mục tiêu IK đã lưu':'Đọc từ tư thế FK hiện tại'} · chỉ key này`;}
 $('rc5Limb').onchange=()=>{clearIKSlideDraft();syncInspector(true);invalidate()};$('rc5Read').onclick=()=>{clearIKSlideDraft();run(()=>syncInspector(true));invalidate()};$('rc5Apply').onclick=()=>{clearIKSlideDraft();run(()=>{let id=actorId(),j=$('rc5Limb').value,g={target:inputVector('rc5Pos',3),pole:inputVector('rc5Pole',3),rotation:Q.euler(...inputVector('rc5Rot',3).map(x=>x*rad))};if($('rc5KeepOrientation').checked&&lastGoal)g.rotation=lastGoal.rotation;let r=setPrecisionGoal(project,id,j,time,g,{limits:$('rc5Limits').checked,ease:easeChoice()});apply(r.project,`IK key độc lập · sai số ${(r.error*100).toFixed(2)}cm · hướng ${r.orientationError.toFixed(1)}°`);$('rc5IKInfo').textContent+=` · sai số ${(r.error*100).toFixed(2)}cm`})};
 for(let b of document.querySelectorAll('[data-rc5-pole]'))b.onclick=()=>run(()=>{let id=actorId(),l=evalLocal(project,id,time),w=fk(l),v=b.dataset.rc5Pole.split(',').map(Number);setVector('rc5Pole',Q.rot(w.q.$root,v));recenterIK();});
 $('rc5Balance').onclick=()=>run(()=>{let id=actorId(),r=balanceInfo(project,id,time);$('rc5IKInfo').textContent=r.airborne?'Không có chân trụ':`Trọng tâm lệch ${(r.error*100).toFixed(1)}cm · chân trụ ${r.feet.join(', ')} · dùng Balance trong Studio nếu cần sửa đoạn`});
 let locks=()=>project.studio?.manualLocks||[];
 $('rc5Lock').onclick=()=>{try{if(!project||recording)throw Error('Dừng xuất trước');let id=actorId(),f=frameOf(time),old=locks(),on=old.some(x=>x.actor===id&&x.frame===f);snapshot();project.studio={...project.studio,manualLocks:on?old.filter(x=>x.actor!==id||x.frame!==f):[...old,{actor:id,frame:f}]};afterEdit(on?'Đã mở bảo vệ key':'Đã bảo vệ key khỏi chỉnh IK/FK thủ công');syncInspector(true);paintTimeline(true)}catch(e){status(e.message)}};
 let timelineDragging=false;let dialog=$('rc5Timeline'),zoom=1,start=0,groupId='',chosen=new Set(),timelineSig='',rows=[],copy=null;
 function range(){let d=project.duration,w=Math.max(1/project.fps,d/zoom);start=Math.max(0,Math.min(d-w,start));return [start,start+w]}
 function timelineGroup(){return timelineGroups(project).find(g=>g.id===groupId&&(workspace()==='film'?g.camera:!g.camera))}
 function paintTimeline(force=false){if(!project||!dialog.open||timelineDragging)return;let [a,b]=range(),groups=timelineGroups(project).filter(g=>workspace()==='film'?g.camera:!g.camera),sig=[revision,groupId,zoom,start,frameOf(time),[...chosen].join(','),$('rc5Expand').checked].join('|');if(!force&&timelineSig===sig)return;timelineSig=sig;$('rc5Window').textContent=`${a.toFixed(2)}–${b.toFixed(2)}s · ${zoom.toFixed(1)}× · ${chosen.size} key chọn`;$('rc5Rows').replaceChildren();rows=[];let ruler=$('rc5Ruler');ruler.replaceChildren(...Array.from({length:9},(_,i)=>{let el=document.createElement('span');el.textContent=(a+(b-a)*i/8).toFixed(2)+'s';return el}));
  let visible=groups.filter(g=>!g.group||$('rc5Expand').checked);for(let g of visible){let row=document.createElement('div'),label=document.createElement('button'),cv=document.createElement('canvas');row.className='rc5Track'+(g.id===groupId?' selected':'');label.textContent=(g.group?'↳ ':'')+g.label;label.onclick=()=>{groupId=g.id;chosen.clear();if(g.actor&&!g.actor.startsWith('@'))pickJoint(g.actor,g.joint||'$root');else if(g.camera){setShotView(true);select(null)}else if(g.actor)selectObjIndex(+g.actor.slice(8));paintTimeline(true)};row.append(label,cv);$('rc5Rows').append(row);let frames=groupFrames(project,g),width=Math.max(10,cv.clientWidth),height=25,dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);let ctx=cv.getContext('2d');ctx.scale(dpr,dpr);ctx.fillStyle='#121d2a';ctx.fillRect(0,0,width,height);ctx.strokeStyle='#334458';for(let i=0;i<=8;i++){ctx.beginPath();ctx.moveTo(width*i/8,0);ctx.lineTo(width*i/8,height);ctx.stroke()}let bins=new Set();for(let f of frames){let t=f/project.fps;if(t<a||t>b)continue;let x=Math.round((t-a)/(b-a)*width);if(bins.has(x)&&!(g.id===groupId&&chosen.has(f)))continue;bins.add(x);ctx.fillStyle=g.id===groupId&&chosen.has(f)?'#f9d46d':g.camera?'#65baff':g.group?'#7ed9c8':'#e98391';if(locks().some(l=>l.actor===g.actor&&l.frame===f))ctx.fillStyle='#f29a40';ctx.beginPath();ctx.moveTo(x,5);ctx.lineTo(x+5,12);ctx.lineTo(x,19);ctx.lineTo(x-5,12);ctx.fill()}if(time>=a&&time<=b){ctx.fillStyle='#fff';ctx.fillRect((time-a)/(b-a)*width,0,1,height)}
   cv.onpointerdown=e=>{if(recording)return;let r=cv.getBoundingClientRect(),t=a+(b-a)*(e.clientX-r.left)/r.width,f=Math.round(t*project.fps),best=frames.reduce((x,k)=>Math.abs(k-f)<Math.abs(x-f)?k:x,Infinity);if(g.id!==groupId){groupId=g.id;chosen.clear()}if(Math.abs(best-f)<=Math.max(1,8/r.width*(b-a)*project.fps)){if(e.shiftKey){chosen.has(best)?chosen.delete(best):chosen.add(best)}else if(!chosen.has(best)){chosen.clear();chosen.add(best)}timelineDragging=true;seek(best/project.fps);let x0=e.clientX,initial=[...chosen],dragged=false;cv.setPointerCapture?.(e.pointerId);cv.onpointermove=ev=>{if(Math.abs(ev.clientX-x0)>6)dragged=true};cv.onpointercancel=()=>{timelineDragging=false;paintTimeline(true)};cv.onpointerup=ev=>{timelineDragging=false;if(dragged)run(()=>{let df=Math.round((ev.clientX-x0)/r.width*(b-a)*project.fps);if(df){let q=transferKeys(project,g,initial,df,{copy:ev.altKey});chosen=new Set(initial.map(x=>x+df));apply(q,'Đã dời/copy key trong track')}});paintTimeline(true)};}else{chosen.clear();seek(t)}paintTimeline(true)};rows.push({cv,g})}
 }
 $('rc5OpenTimeline').onclick=()=>run(()=>{zoom=1;start=0;$('rc5Zoom').value=1;groupId=workspace()==='film'?'camera':selected?.actor||project.characters[0]?.id||'';copy=null;chosen.clear();dialog.showModal();paintTimeline(true)});$('rc5CloseTimeline').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{timelineDragging=false});$('rc5Expand').onchange=()=>paintTimeline(true);$('rc5Zoom').oninput=()=>{let center=time;zoom=+ $('rc5Zoom').value;start=center-project.duration/zoom/2;paintTimeline(true)};$('rc5Rows').addEventListener('wheel',e=>{if(!project)return;if(e.shiftKey){start+=Math.sign(e.deltaY)*(range()[1]-start)*.2}else{let [a,b]=range(),r=$('rc5Rows').getBoundingClientRect(),u=Math.max(0,Math.min(1,(e.clientX-r.left-140)/Math.max(1,r.width-140))),anchor=a+u*(b-a);zoom=Math.max(1,Math.min(256,zoom*Math.exp(-e.deltaY*.002)));start=anchor-u*project.duration/zoom;$('rc5Zoom').value=zoom}e.preventDefault();paintTimeline(true)},{passive:false});
 $('rc5Prev').onclick=()=>{start-=project.duration/zoom*.7;paintTimeline(true)};$('rc5Next').onclick=()=>{start+=project.duration/zoom*.7;paintTimeline(true)};$('rc5Fit').onclick=()=>{zoom=1;start=0;$('rc5Zoom').value=1;paintTimeline(true)};
 $('rc5Copy').onclick=()=>run(()=>{let g=timelineGroup();if(!g||!chosen.size)throw Error('Chọn key trước (Shift để chọn nhiều)');copy={g,frames:[...chosen],revision};$('rc5TimelineInfo').textContent=`Đã chọn ${chosen.size} key để sao chép · tua tới đích rồi Dán`});$('rc5Paste').onclick=()=>run(()=>{if(!copy||copy.revision!==revision||!!copy.g.camera!==(workspace()==='film'))throw Error('Copy đã cũ, chọn lại key');let df=frameOf(time)-Math.min(...copy.frames),q=transferKeys(project,copy.g,copy.frames,df,{copy:true});chosen=new Set(copy.frames.map(x=>x+df));groupId=copy.g.id;apply(q,'Đã dán các key vào track gốc')});$('rc5Move').onclick=()=>run(()=>{let g=timelineGroup();if(!g||!chosen.size)throw Error('Chọn key trước');let df=Number($('rc5Delta').value);if(!Number.isInteger(df))throw Error('Nhập số frame nguyên');let q=transferKeys(project,g,[...chosen],df);chosen=new Set([...chosen].map(x=>x+df));apply(q,'Đã dời các key')});
 $('rc5Compare').onclick=()=>run(()=>{let g=timelineGroup(),ts=[...chosen].sort((a,b)=>a-b);if(!g?.actor||g.actor.startsWith('@')||ts.length!==2)throw Error('Chọn đúng hai key của nhân vật');let r=comparePoses(project,g.actor,ts[0]/project.fps,ts[1]/project.fps);$('rc5TimelineInfo').textContent=r.slice(0,5).map(x=>`${jointVN(x.joint)} ${(x.distance*100).toFixed(1)}cm`).join(' · ')});
 // Command palette delegates to the existing workspace search.
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();let q=$('rc2Search');if(q){q.focus();q.select()}else $('rc5OpenTimeline').click()}},true);
 // Combat lab: detect likely contact and draw the attack arc in a lightweight 2D plot.
 let combatSig='';function syncCombat(){if(!project)return;let s=project.characters.map(c=>c.id).join('|');if(s===combatSig)return;combatSig=s;for(let k of ['rc5Attack','rc5Defend']){let el=$(k),old=el.value;el.replaceChildren(...project.characters.map(c=>new Option(c.name||c.id,c.id)));if(project.characters.some(c=>c.id===old))el.value=old}if($('rc5Attack').value===$('rc5Defend').value&&project.characters.length>1)$('rc5Defend').selectedIndex=1}
 let report=null,reportRevision=-1;$('rc5Scan').onclick=()=>run(()=>{let from=Number($('rc5From').value),to=Number($('rc5To').value);report=scanStrike(project,$('rc5Attack').value,$('rc5Defend').value,$('rc5StrikeJoint').value,from,to,{radius:Number($('rc5Radius').value)});reportRevision=revision;let host=$('rc5Hits');host.replaceChildren();for(let h of report.events){let b=document.createElement('button');b.textContent=`${h.t.toFixed(3)}s · ${jointVN(h.zone)} · ${h.speed.toFixed(2)}m/s`;b.onclick=()=>seek(h.t);host.append(b)}if(!report.events.length)host.textContent='Không thấy tiếp xúc trong vùng mẫu';let cv=$('rc5Arc'),ctx=cv.getContext('2d'),w=cv.width,h=cv.height;ctx.clearRect(0,0,w,h);let lo=Infinity,hi=-Infinity;for(let a of report.arc){lo=Math.min(lo,a.clearance);hi=Math.max(hi,a.clearance)}lo=Math.min(lo,0);hi=Math.max(hi,.01);let y=v=>h-8-(v-lo)/(hi-lo||1)*(h-16);ctx.strokeStyle='#73879b';ctx.beginPath();ctx.moveTo(0,y(0));ctx.lineTo(w,y(0));ctx.stroke();ctx.strokeStyle='#70d5c3';ctx.beginPath();report.arc.forEach((a,i)=>{let x=i/Math.max(1,report.arc.length-1)*w;i?ctx.lineTo(x,y(a.clearance)):ctx.moveTo(x,y(a.clearance))});ctx.stroke();status(`${report.events.length} điểm tiếp xúc tiềm năng · đường dưới 0 = giao hitbox`)});
 $('rc5HitNote').onclick=()=>run(()=>{if(!report?.events.length||reportRevision!==revision)throw Error('Quét lại đòn sau khi sửa cảnh');snapshot();project.notes=[...(project.notes||[]),...report.events.map(h=>({t:h.t,text:`IMPACT ${h.attacker} → ${h.defender} / ${h.zone}`}))].sort((a,b)=>a.t-b.t);afterEdit('Đã thêm dấu impact');seek(time)});
 const oldDraw=draw;draw=function(){oldDraw();if(!project||exporting)return;syncCombat();if(!playing){syncInspector();let id=selected?.actor||$('actorQuick').value;$('rc5Lock').textContent=locks().some(x=>x.actor===id&&x.frame===frameOf(time))?'Mở bảo vệ key':'Bảo vệ key';}paintTimeline()};
 const oldSelect=select;select=function(s){oldSelect(s);if(s?.name&&/^[LR]_(wrist|ankle)$/.test(s.name))$('rc5Limb').value=s.name;inspectorSig='';invalidate()};
 Object.assign(window.ams,{precisionGoal:(id,j,t,g,o)=>setPrecisionGoal(project,id,j,t,g,o),getIKGoal:(id,j,t)=>readGoal(project,id,j,t),scanStrike:(...args)=>scanStrike(project,...args),transferKeys:(...args)=>transferKeys(project,...args)});
}

// RC22: Metric UI, Per-Object Units, 3D Collision & Dimension Overlays, and Choreography-as-Code Studio.
Object.assign(window.ams,{
 metricScene:(t=time)=>metricScene(project,t),
 sceneCollisionsAt:(t=time)=>sceneCollisionsAt(project,t),
 Choreographer,
 compileChoreography,
 runChoreo:code=>{const res=evaluateChoreographyCode(code);snapshot();load(res.project);seek(0);autoSave();return res},
 setFloorCm:size=>{snapshot();setFloorCm(project,size);rebuildScene();autoSave()},
 addObjectCm:({name,positionCm,sizeCm,unit='cm'})=>{let size=toMeters(sizeCm),position=toMeters(positionCm);if(size.some(x=>x<=0))throw Error('Positive dimensions required');snapshot();let i=addObject(project,{name,position,size,unit});rebuildScene();autoSave();return i}
});

// Object unit, terrain flag, and 1-click drop-to-floor controls
$('objUnit')?.addEventListener('change',()=>{
 let i=selObj();if(i==null||recording)return;
 snapshot();project.objects[i].unit=$('objUnit').value;
 syncObjCard();renderInspector();renderLabels(true);autoSave();invalidate();
 $('objUnit').blur();
 $('status').textContent=`Đã đổi đơn vị đo của "${objectName(project.objects[i],i)}" sang ${$('objUnit').value}`;
});
$('objTerrain')?.addEventListener('change',()=>{
 let i=selObj();if(i==null||recording)return;
 snapshot();if($('objTerrain').checked)project.objects[i].terrain=true;else delete project.objects[i].terrain;
 updateObjMetricsUI();autoSave();invalidate();
 $('status').textContent=$('objTerrain').checked?'Đã bật bề mặt địa hình (terrain) · chân nhân vật đứng trên đỉnh không tính xuyên':'Đã tắt bề mặt địa hình';
});
$('objDropFloorBtn')?.addEventListener('click',()=>{
 let i=selObj();if(i==null||recording)return;
 playing=false;let g=props[i],bBox=new T.Box3().setFromObject(g),dy=-bBox.min.y;
 if(Math.abs(dy)<1e-5){$('status').textContent='Đáy vật thể đã chạm mặt sàn (0)';return}
 g.position.y+=dy;g.updateMatrixWorld(true);rememberNode(g);
 if($('autoKey').checked)commit('selected');else{draw();$('status').textContent='Đã hạ đáy chạm sàn · bấm K để lưu key'}
 updateObjMetricsUI();renderLabels(true);
});

// Live 3D Dimension Wireframe & Real-Time Collision Spheres / Normals / Badges (excluded from video export)
const overlay3DScene=new T.Scene();
const dimLineMat=new T.LineBasicMaterial({color:0x65d6ff,transparent:true,opacity:.85,depthTest:false});
const floorDropMat=new T.LineBasicMaterial({color:0xffd166,transparent:true,opacity:.8,depthTest:false});
const hitWireMat=new T.LineBasicMaterial({color:0xff4d6d,transparent:true,opacity:.92,depthTest:false});
const hitNormMat=new T.LineBasicMaterial({color:0xffe066,transparent:true,opacity:.95,depthTest:false});
const hitSphereGeo=new T.SphereGeometry(1,14,10),hitSphereMat=new T.MeshBasicMaterial({color:0xff2e55,transparent:true,opacity:.88,depthTest:false,depthWrite:false});
const badgeHost=document.createElement('div');badgeHost.id='collisionBadges';badgeHost.setAttribute('aria-hidden','true');badgeHost.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';$('view')?.append(badgeHost);
let overlaySig='';

function clear3DOverlay(){
 for(const ch of [...overlay3DScene.children]){
  overlay3DScene.remove(ch);
  if(ch.geometry&&ch.geometry!==hitSphereGeo&&ch.geometry!==boxEdges)ch.geometry.dispose();
 }
 badgeHost.replaceChildren();
}
function renderStudioOverlays(){
 if(!project||recording||exporting){if(overlay3DScene.children.length||badgeHost.childElementCount)clear3DOverlay();return}
 if(selected?.kind==='object')updateObjMetricsUI();
 const showD=!!$('showDims')?.checked,showC=!!$('showCollisions')?.checked&&workspace()!=='film';
 if(!showD&&!showC){if(overlay3DScene.children.length||badgeHost.childElementCount){clear3DOverlay();overlaySig=''}return}
 clear3DOverlay();
 // 1. Selected object 3D CAD bounding box + floor elevation drop-line
 if(showD&&selected?.kind==='object'&&props[selected.index]){
  const g=props[selected.index],cad=new T.LineSegments(boxEdges,dimLineMat);
  cad.position.copy(g.position);cad.quaternion.copy(g.quaternion);cad.scale.copy(g.scale).multiplyScalar(1.01);
  overlay3DScene.add(cad);
  const bBox=new T.Box3().setFromObject(g);
  if(Math.abs(bBox.min.y)>.005){
   const cx=(bBox.min.x+bBox.max.x)/2,cz=(bBox.min.z+bBox.max.z)/2;
   const dropGeo=new T.BufferGeometry().setFromPoints([new T.Vector3(cx,bBox.min.y,cz),new T.Vector3(cx,0,cz)]);
   overlay3DScene.add(new T.Line(dropGeo,floorDropMat));
  }
 }
 // 2. Live 3D Collision Contact Points, Push-Out Normals, Collider Boxes & Badges
 if(showC){
  const hits=sceneCollisionsAt(project,time,{self:false}).slice(0,12);
  const w=$('view').clientWidth,h=$('view').clientHeight,highlightedObjs=new Set();
  for(const hit of hits){
   if(hit.point){
    const sp=new T.Mesh(hitSphereGeo,hitSphereMat);
    sp.position.fromArray(hit.point);
    sp.scale.setScalar(Math.max(.024,Math.min(.075,hit.depth*.8+.02)));
    overlay3DScene.add(sp);
    if(hit.normal){
     const p0=new T.Vector3().fromArray(hit.point),p1=p0.clone().addScaledVector(new T.Vector3().fromArray(hit.normal),.18+hit.depth);
     overlay3DScene.add(new T.Line(new T.BufferGeometry().setFromPoints([p0,p1]),hitNormMat));
    }
    const proj=new T.Vector3().fromArray(hit.point).project(camera);
    if(proj.z>-1&&proj.z<1&&Math.abs(proj.x)<1.02&&Math.abs(proj.y)<1.02){
     const tag=document.createElement('div');tag.className='collisionBadge';tag.textContent='⚡ '+hit.label;
     tag.style.left=((proj.x+1)/2*w).toFixed(1)+'px';tag.style.top=((1-proj.y)/2*h).toFixed(1)+'px';
     badgeHost.append(tag);
    }
   }
   for(const oi of [hit.kind==='object'?hit.target:null,hit.viaProp,hit.objectIndex,hit.otherObjectIndex]){
    if(Number.isInteger(oi)&&props[oi]&&!highlightedObjs.has(oi)){
     highlightedObjs.add(oi);
     const tf=propTransform(project,oi,time);
     for(const col of objectColliders(project.objects[oi],tf)){
      const wf=new T.LineSegments(boxEdges,hitWireMat);
      wf.position.fromArray(col.pos);wf.quaternion.fromArray(col.q);wf.scale.fromArray(col.size);
      overlay3DScene.add(wf);
     }
    }
   }
  }
 }
 if(overlay3DScene.children.length){
  let old=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(overlay3DScene,camera);renderer.autoClear=old;
 }
}
for(const id of ['showDims','showCollisions']){
 if(pref(id)==='0'&&$(id))$(id).checked=false;
 $(id)?.addEventListener('change',()=>{pref(id,$(id).checked?'1':'0');renderLabels(true);invalidate()});
}
{const _d=draw;draw=function(...a){let r=_d.apply(this,a);if(!exporting)try{renderStudioOverlays()}catch(e){}return r}}

// Interactive Measurement & Collision Modal (replaces raw JSON-only dump while keeping JSON toggle)
const metricButton=document.createElement('button');metricButton.className='rc9Metric';metricButton.textContent='📐 Đo lường & Va chạm';metricButton.style.cssText='position:fixed;bottom:12px;right:12px;z-index:90';document.body.append(metricButton);
metricButton.onclick=()=>{
 let d=document.createElement('dialog');d.className='metricDlg';
 let viewUnit='auto';
 const renderModal=()=>{
  let report=metricScene(project,time),hits=sceneCollisionsAt(project,time);
  d.replaceChildren();
  let head=document.createElement('div');head.className='dlghead';head.style.padding='0 0 10px';
  let title=document.createElement('h3');title.textContent=`📐 Đo lường & Va chạm Cảnh (${time.toFixed(2)}s)`;
  let close=document.createElement('button');close.className='icon';close.textContent='✕';close.onclick=()=>d.close();
  head.append(title,close);d.append(head);

  let bar=document.createElement('div');bar.className='rc5Toolbar';
  let flInput=document.createElement('input');flInput.style.width='155px';flInput.value=report.floor.sizeCm.join(', ');
  let flApply=document.createElement('button');flApply.textContent='Áp dụng sàn (cm)';
  flApply.onclick=()=>{try{window.ams.setFloorCm(flInput.value.split(',').map(Number));renderModal()}catch(e){alert(e.message)}};
  let uSel=document.createElement('select');
  for(const [val,lbl] of [['auto','Theo đơn vị riêng từng vật'],['cm','Xem tất cả theo cm'],['m','Xem tất cả theo m'],['mm','Xem tất cả theo mm']])uSel.append(new Option(lbl,val));
  uSel.value=viewUnit;uSel.onchange=()=>{viewUnit=uSel.value;renderModal()};
  bar.append('Sàn X,Y,Z (cm): ',flInput,flApply,' · Đơn vị bảng: ',uSel);d.append(bar);

  // Characters table
  let cTitle=document.createElement('h4');cTitle.style.margin='8px 0 4px';cTitle.textContent=`Nhân vật (${report.characters.length})`;d.append(cTitle);
  let cTbl=document.createElement('table');cTbl.className='metricTable';
  cTbl.innerHTML='<thead><tr><th>Mã / Tên</th><th>Chiều cao đứng</th><th>Bao hiện tại (Rộng×Cao×Sâu)</th><th>Vị trí Root</th></tr></thead><tbody></tbody>';
  for(const c of report.characters){
   let u=viewUnit==='auto'?'cm':viewUnit,tr=document.createElement('tr');
   tr.innerHTML=`<td><b>${c.id}</b> · ${c.name}</td><td>${formatScalar(c.estimatedHeightCm/100,u)}</td><td>${formatDimensions(c.bounds.sizeCm.map(v=>v/100),u)}</td><td>${c.rootCm.map(v=>formatScalar(v/100,u,{withUnit:false})).join(', ')} ${u}</td>`;
   cTbl.tBodies[0].append(tr);
  }
  d.append(cTbl);

  // Objects & Structures table with live per-object unit selector
  let oTitle=document.createElement('h4');oTitle.style.margin='10px 0 4px';oTitle.textContent=`Đồ vật & Cấu trúc (${report.objects.length})`;d.append(oTitle);
  if(report.objects.length){
   let oTbl=document.createElement('table');oTbl.className='metricTable';
   oTbl.innerHTML='<thead><tr><th>Tên</th><th>Loại</th><th>Đơn vị gốc</th><th>Kích thước (X×Y×Z)</th><th>Đáy → sàn</th></tr></thead><tbody></tbody>';
   for(const o of report.objects){
    let u=viewUnit==='auto'?o.unit:viewUnit,tr=document.createElement('tr');
    let tdName=document.createElement('td');tdName.innerHTML=`<b>${o.name}</b> <small class="hint">(${o.shape})</small>`;
    let tdKind=document.createElement('td');tdKind.textContent=o.terrain?'Địa hình (terrain)':o.isStructure?'Cấu trúc':'Đồ vật / Đạo cụ';
    let tdUnit=document.createElement('td'),sel=document.createElement('select');
    for(const uu of UNITS)sel.append(new Option(uu,uu));sel.value=o.unit;
    sel.onchange=()=>{snapshot();project.objects[o.index].unit=sel.value;syncObjCard();renderInspector();renderLabels(true);autoSave();renderModal()};
    tdUnit.append(sel);
    let tdSize=document.createElement('td');tdSize.textContent=formatDimensions(o.sizeM,u);
    let tdBot=document.createElement('td');tdBot.textContent=formatScalar(o.bottomElevationM,u);
    tr.append(tdName,tdKind,tdUnit,tdSize,tdBot);oTbl.tBodies[0].append(tr);
   }
   d.append(oTbl);
  }else{let p=document.createElement('p');p.className='hint';p.textContent='Chưa có vật thể hoặc cấu trúc trong cảnh.';d.append(p)}

  // Collisions summary
  let hTitle=document.createElement('h4');hTitle.style.margin='10px 0 4px';hTitle.textContent=`Va chạm tại ${time.toFixed(2)}s (${hits.length})`;d.append(hTitle);
  let hBox=document.createElement('div');hBox.className='hint';
  hBox.textContent=hits.length?hits.map(x=>'⚡ '+x.label).join(' · '):'✓ Không có va chạm xuyên vật thể / nhân vật / sàn tại mốc hiện tại.';
  d.append(hBox);

  let rawDet=document.createElement('details');rawDet.style.marginTop='10px';
  let sum=document.createElement('summary');sum.style.cursor='pointer';sum.textContent='Xem JSON đo lường chi tiết (metricScene)';
  let pre=document.createElement('pre');pre.style.cssText='max-height:220px;overflow:auto;background:#0e1620;padding:8px;border-radius:6px;font-size:11px';pre.textContent=JSON.stringify(report,null,2);
  rawDet.append(sum,pre);d.append(rawDet);
 };
 renderModal();
 d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
};

// Choreography-as-Code Presets & Studio Dialog (`</> AI Code` + `▶ Thử cảnh A đấm B`)
const CHOREO_PRESETS={
 '10cm':`// Cảnh theo đúng yêu cầu của anh (bản chuẩn 10 cm):
// A chạy tới đấm B -> B thủ thế đỡ, trượt văng ra xa đúng 10 cm -> B chạy lại bật nhảy đấm A!
const scene = new Choreographer({ fps: 30 })
  .cast('A', { name: 'Võ sĩ A (Xanh)', pos: ['-2.6m', 0, 0], face: 'B', pose: 'guard', color: '#65caff' })
  .cast('B', { name: 'Võ sĩ B (Cam)',  pos: ['80cm', 0, 0],  face: 'A', pose: 'block', color: '#ff9865' })
  .prop('Mốc đứng đầu B (80 cm)',   { shape: 'box', pos: ['80cm', '1cm', '-55cm'], size: [3, 2, 30], unit: 'cm', color: '#4ea8de', terrain: true })
  .prop('Mốc sau văng +10 cm (90 cm)', { shape: 'box', pos: ['90cm', '1cm', '-55cm'], size: [3, 2, 30], unit: 'cm', color: '#ff6b6b', terrain: true })
  .wait(0.25)

  // Pha 1: A chạy tới đấm toàn lực -> B thủ thế đỡ cứng, văng trượt lùi đúng 10 cm!
  // Sau cú đấm bị chặn, A bật lùi chiến thuật 2.15 m giữ thế thủ.
  .strike({
    attacker: 'A', defender: 'B',
    approach: 'run', move: 'heavy_punch', side: 'R',
    defense: 'block', hitstop: 0.06,
    reaction: { type: 'skid_back', distance: '10cm' },
    afterStrike: { type: 'retreat', distance: '2.15m', speed: 1.85 }
  })
  .wait(0.12)

  // Pha 2: B chạy bứt tốc lại gần, bật nhảy cao 52 cm và đấm trên không trúng ngực A!
  .strike({
    attacker: 'B', defender: 'A',
    approach: 'run', approachSpeed: 3.6,
    move: 'jump_punch', side: 'R', jumpHeight: '52cm', jumpDistance: '1.35m',
    target: 'chest', defense: 'hit', hitstop: 0.06,
    reaction: { type: 'hit_stagger', distance: '65cm' }
  })
  .autoCamera({ mode: 'combat_dynamic' })
  .compile({ tail: 0.6 });`,
 '10m':`// Bản Đại chiến Anime (trường hợp văng xa 10 m = 1000 cm):
// A lao tới đấm B -> B khóa tay thủ thế nhưng bị đẩy văng xa 10 m -> B chạy nước rút quay lại nhảy đấm A!
const scene = new Choreographer({ fps: 30, floorCm: [2800, 2, 1600] })
  .cast('A', { name: 'Võ sĩ A (Xanh)', pos: ['-3.2m', 0, 0], face: 'B', pose: 'guard', color: '#65caff' })
  .cast('B', { name: 'Võ sĩ B (Cam)',  pos: ['0.8m', 0, 0],  face: 'A', pose: 'block', color: '#ff9865' })
  .wait(0.25)
  .strike({
    attacker: 'A', defender: 'B',
    approach: 'dash', move: 'heavy_punch', side: 'R',
    defense: 'block', hitstop: 0.08,
    reaction: { type: 'skid_back', distance: '10m' }
  })
  .wait(0.2)
  .strike({
    attacker: 'B', defender: 'A',
    approach: 'dash', move: 'jump_punch', side: 'R', jumpHeight: '65cm', jumpDistance: '1.6m',
    target: 'chest', defense: 'hit', hitstop: 0.08,
    reaction: { type: 'knockback', distance: '3.2m', height: '75cm' }
  })
  .autoCamera({ mode: 'combat_dynamic' })
  .compile({ tail: 0.7 });`,
 'clash':`// Hai nhân vật lao vào giữa sân đọ lực (Clash), giữ căng 0.45s rồi nổ xung lực bật văng mỗi người 2.2 m!
const scene = new Choreographer({ fps: 30 })
  .cast('A', { name: 'Chiến binh A', pos: ['-3m', 0, 0], face: 'B', pose: 'guard', color: '#65caff' })
  .cast('B', { name: 'Chiến binh B', pos: ['3m', 0, 0],  face: 'A', pose: 'guard', color: '#ff9865' })
  .wait(0.2)
  .clash({ a: 'A', b: 'B', hold: 0.45, pushApart: '2.2m' })
  .wait(0.15)
  .strike({
    attacker: 'A', defender: 'B',
    approach: 'dash', move: 'jump_punch', jumpHeight: '55cm',
    target: 'chest', defense: 'hit',
    reaction: { type: 'knockback', distance: '3m', height: '70cm' }
  })
  .autoCamera({ mode: 'combat_dynamic' })
  .compile({ tail: 0.6 });`
};

{
 const dlg=$('choreoDlg'),txt=$('choreoText'),info=$('choreoInfo');
 const sayChoreo=(m,cls='')=>{if(!info)return;info.textContent=m;info.className='hint'+(cls?' '+cls:'')};
 const formatTelemetry=res=>{
  const t=res.telemetry;if(!t)return `✓ Project hợp lệ (${res.project.duration}s)`;
  const beats=t.beats.filter(b=>b.kind==='strike').map(b=>`${b.attacker}→${b.defender} @${b.impactTime.toFixed(2)}s (IK ${b.ikErrorMm}mm, dời ${b.defenderDisplacementCm}cm)`).join(' · ');
  return `✓ ${res.project.duration}s @ ${res.project.fps}fps · ${t.validation.errors} lỗi, ${t.validation.warnings} cảnh báo`+(beats?' · '+beats:'');
 };
 if(txt&&!txt.value)txt.value=CHOREO_PRESETS['10cm'];
 $('choreoBtn')?.addEventListener('click',()=>{if(recording)return;playing=false;if(txt&&!txt.value.trim())txt.value=CHOREO_PRESETS['10cm'];dlg.showModal();$('choreoBtn').blur()});
 $('choreoClose')?.addEventListener('click',()=>dlg.close());
 dlg?.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
 window.addEventListener('keydown',e=>{if(!dlg?.open)return;if(e.key==='Escape'){e.preventDefault();dlg.close()}e.stopImmediatePropagation()},true);
 for(const b of document.querySelectorAll('[data-choreo-preset]')){
  b.addEventListener('click',()=>{txt.value=CHOREO_PRESETS[b.dataset.choreoPreset]||'';try{sayChoreo(formatTelemetry(evaluateChoreographyCode(txt.value)),'ok')}catch(e){sayChoreo(e.message,'err')}});
 }
 $('choreoCopyPrompt')?.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(AI_CHOREO_PROMPT);sayChoreo('✓ Đã sao chép System Prompt chuẩn dạy AI viết code vào clipboard!','ok')}
  catch{txt.value=AI_CHOREO_PROMPT;txt.focus();txt.select();sayChoreo('Đã đưa Prompt dạy AI vào ô soạn thảo · bấm Cmd/Ctrl+C để copy','ok')}
 });
 $('choreoCheck')?.addEventListener('click',()=>{
  try{sayChoreo(formatTelemetry(evaluateChoreographyCode(txt.value)),'ok')}catch(e){sayChoreo('✖ '+e.message,'err')}
 });
 const applyChoreoCode=(code,closeAfter=false)=>{
  if(recording)return;
  const res=evaluateChoreographyCode(code);
  snapshot();
  if(workspace()!=='animation')document.querySelector('#rc8Nav button[data-workspace="animation"]')?.click();
  load(res.project);seek(0);autoSave();
  if(closeAfter&&dlg?.open)dlg.close();
  playing=true;last=0;invalidate();
  $('status').textContent='▶ Đang phát cảnh tạo bằng Code · '+formatTelemetry(res);
 };
 $('choreoRun')?.addEventListener('click',()=>{try{applyChoreoCode(txt.value,true)}catch(e){sayChoreo('✖ '+e.message,'err')}});
 $('tryDemoFightBtn')?.addEventListener('click',e=>{e.currentTarget.blur();try{if(txt)txt.value=CHOREO_PRESETS['10cm'];applyChoreoCode(CHOREO_PRESETS['10cm'],false)}catch(err){$('status').textContent=err.message}});
}

// RC8: reusable character definitions; animation tracks remain scene-local.
Object.assign(window.ams,{workspaceActors:()=>structuredClone(project?.characters||[]),workspaceSelect:id=>{if(id)pickJoint(id,'$root');else select(null);if(id){$('prodActor').value=id;$('v1ReadIdentity').click()}},workspaceAdd:template=>{if(workspace()!=='animation')throw Error('Chỉ thêm nhân vật trong Animation Studio');if(!project||recording||exporting||draft.size||camDraft)throw Error('Dừng ghi/phát và lưu chỉnh sửa trước');let q=structuredClone(project),i=1;while(q.characters.some(c=>c.id==='C'+i))i++;let id='C'+i,c={...structuredClone(template),id,position:[q.characters.length*.9,0,0],yaw:0,color:template.color||'#65caff'};q.characters.push(c);let errors=validate(q).errors;if(errors.length)throw Error(errors[0]);snapshot();let t=time;load(q);seek(Math.min(t,q.duration));pickJoint(id,'$root');afterEdit('Đã thêm '+id);return id}});

Object.assign(window.ams,{workspaceSync:list=>{if(!project||workspace()!=='character')return;if(recording||exporting||draft.size||camDraft)throw Error('Lưu chỉnh sửa hiện tại trước');let q=structuredClone(project);syncCharacters(q,list);let t=time;load(q,{syncLibrary:false});seek(t);autoSave()},workspacePause:()=>{playing=false},workspaceReady:()=>!!project&&actors.length===project.characters.length&&props.length===(project.objects||[]).length});

Object.assign(window.ams,{workspacePropPreview:(host,a)=>makePropMesh({...a,position:[0,a.size[1]/2,0]},host),workspaceAddAsset:a=>{if(workspace()!=='animation')throw Error('Chỉ đặt tài nguyên trong Animation Studio');if(!project||recording||exporting||draft.size||camDraft)throw Error('Lưu chỉnh sửa trước');snapshot();let i=addObject(project,{...a,position:[0,a.shape==='floor'?-a.size[1]/2:a.size[1]/2,0]});project.objects[i].assetId=a.assetId;project.objects[i].shape=a.shape;rebuildScene();selectObjIndex(i);autoSave();return i},workspaceSyncAssets:()=>{if(draft.size||camDraft||recording||exporting)throw Error('Lưu chỉnh sửa trước');let t=time;load(project);seek(t);autoSave()}});

// RC12: single playhead, independent workspace editing cameras and selections.
Object.assign(window.ams,{
 workspaceCanSwitch:()=>{if(recording||exporting)throw Error('Dừng xuất phim trước');if(draft.size||camDraft)throw Error('Lưu key bằng K hoặc tua để bỏ chỉnh sửa trước khi đổi Studio');if(drag||dotDrag||railDrag)throw Error('Kết thúc thao tác kéo trước');},
 workspaceEnter:mode=>{if(!project)return;revision++;playing=false;held.clear();clearPins();ikDraftGoals.clear();selFrames.clear();selLayer=workspaceLayer();clipboard=null;$('pastePose').disabled=true;$('loopSel').checked=false;gizmo.detach();select(null);setTool('camera');setShotView(mode==='film');$('segScope').dataset.sig='';refreshMarkers();invalidate();},
 workspaceLinkExisting:library=>{if(!project)return library;const r=linkSceneCharacters(project,library,()=>crypto.randomUUID());if(r.changed){let t=time;load(r.project,{syncLibrary:false});seek(t);autoSave()}return r.library;}
});
// ======================= RC16: jump between keyframes of the selected scope (buttons ◀◆ ◆▶ + J/L) =======================
// Scope = scope(): selected joint → that joint's keys (its lane), character → character, object → object, Camera Studio → camera; nothing selected → every key of the active layer.
let navCache={k:null,frames:[],label:''};
function navScope(){if(activeLayer()==='c')return {camera:true};if(selected?.kind==='object')return {actor:'@object:'+selected.index};if(selected?.actor)return {actor:selected.actor,joint:selected.kind==='joint'?selected.name:null};return null}
function navFrames(){let sc=navScope(),key=[revision,JSON.stringify(sc),activeLayer(),project.tracks.length,project.cameraKeys.length,project.duration,project.fps].join('|');if(navCache.k===key)return navCache.frames;
 let frames=sc?scopeFrames(project,sc):[],label='';
 if(sc&&frames.length)label=sc.camera?' của camera':sc.joint?` của ${sc.actor} · ${jointVN(sc.joint)}`:String(sc.actor).startsWith('@object:')?' của vật thể':` của ${sc.actor}`;
 else if(sc?.joint){let a=scopeFrames(project,{actor:sc.actor});if(a.length){frames=a;label=` của ${sc.actor}`}}
 if(!frames.length){frames=[...new Set(keyTimes(activeLayer()).map(t=>frameOf(t)))].sort((a,b)=>a-b);label=''}
 let N=Math.round(project.duration*project.fps);frames=frames.filter(f=>f>=0&&f<=N);navCache={k:key,frames,label};return frames}
jumpKey=function(dir){if(!project||recording)return false;let fs=navFrames(),f=frameOf(time),t=dir<0?[...fs].reverse().find(k=>k<f):fs.find(k=>k>f);if(t===undefined){$('status').textContent=(dir<0?'Đang ở key đầu':'Đang ở key cuối')+navCache.label;return false}
 seek(t/project.fps);$('status').textContent=`◆ Key ${fs.indexOf(t)+1}/${fs.length}${navCache.label} · ${(t/project.fps).toFixed(2)}s`;return true};
function updateKeyPos(){let el=$('keyPos');if(!project||!el)return;let fs=navFrames(),f=frameOf(time),i=fs.indexOf(f),txt=i>=0?`◆ ${i+1}/${fs.length}`:(()=>{let n=fs.filter(k=>k<f).length;return n&&n<fs.length?`◇ ${n}–${n+1}/${fs.length}`:`◇ ${fs.length} key`})();if(el.textContent!==txt)el.textContent=txt;el.classList.toggle('on',i>=0);el.title='Key trong phạm vi'+(navCache.label||': toàn bộ')}
{const _d=draw;draw=function(...a){let r=_d.apply(this,a);if(!exporting)try{updateKeyPos()}catch(e){}return r}}
for(let [id,dir] of [['prevKey',-1],['nextKey',1]]){let b=$(id),timer=null;if(!b)continue;const stop=()=>{clearTimeout(timer);clearInterval(timer);timer=null};
 b.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();stop();playing=false;if(jumpKey(dir)===false)return;timer=setTimeout(()=>{timer=setInterval(()=>{if(jumpKey(dir)===false)stop()},140)},380)});
 for(let ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,stop);b.addEventListener('click',e=>{if(e.detail===0)jumpKey(dir)});b.addEventListener('keydown',e=>{if(e.key===' ')e.preventDefault()})}
if(project)draw();
