// RC21.59 · Bối cảnh dựng sẵn: tạo cảnh mới, đổi bối cảnh (giữ nhân vật + chuyển động), bỏ bối cảnh.
// Thuần dữ liệu (chạy được ở web, CLI, test). Khối bối cảnh do preset tạo được đánh dấu `scenery:true`;
// khối của hang (có `visual`) cũng tính là bối cảnh. Đạo cụ người dùng tự thêm không bị đụng tới.
import {runCommands} from './library.js';

const floor=(desc,color,size=[14,.1,14])=>({op:'object',name:'Nền',desc,shape:'floor',size,position:[0,-.05,0],color,terrain:true});
export const SCENE_PRESETS={
 studio:{label:'Studio trống',cmds:[{op:'lighting',value:'studio'}]},
 dojo:{label:'Võ đường gỗ',cmds:[{op:'lighting',value:'dojo'},floor('sàn gỗ sồi đánh bóng, vân gỗ ấm','#8a6a48'),
  {op:'object',name:'Vách sau',desc:'vách gỗ tối, treo bức thư pháp chữ Võ',shape:'wall',size:[10,3.2,.2],position:[0,1.6,-4.5],color:'#5a4230'},
  {op:'object',name:'Vách trái',desc:'vách giấy shoji khung gỗ, ánh đèn ấm xuyên qua',shape:'wall',size:[.2,3.2,9],position:[-5,1.6,0],color:'#d9cfb8'},
  {op:'object',name:'Vách phải',desc:'vách giấy shoji khung gỗ, giá binh khí gỗ',shape:'wall',size:[.2,3.2,9],position:[5,1.6,0],color:'#d9cfb8'},
  {op:'object',name:'Giá binh khí',desc:'giá gỗ cắm côn, thương, kiếm gỗ',size:[1.6,1.6,.4],position:[3.8,.8,-3.9],color:'#6b4a2e'}]},
 alley:{label:'Hẻm phố đêm',cmds:[{op:'lighting',value:'night'},floor('đường nhựa ướt sau mưa, vũng nước phản chiếu đèn neon','#26282e',[8,.1,16]),{op:'world',kind:'alley',z:-1},
  {op:'object',name:'Biển neon',desc:'biển neon hồng chữ BAR nhấp nháy',size:[1.2,.5,.08],position:[1.85,3,-2],rotation:-90,color:'#ff4fa3'}]},
 forest:{label:'Rừng (ảnh thật · HDRI)',cmds:[{op:'lighting',value:'forest-sunset'}]},/* RC21.69 · cây, đồi, đất do bối cảnh 3D vẽ, vùng giữa 13 m phẳng cho nhân vật */
 temple:{label:'Đền bậc đá (hoàng hôn)',cmds:[{op:'lighting',value:'dusk'},floor('sân cỏ trước đền, lối đá rải sỏi','#3f5a32'),{op:'world',kind:'stairs',z:3},
  {op:'object',name:'Thềm đá',desc:'thềm đá xám trước cổng đền, rêu ở mép',size:[3,.84,2.4],position:[0,.42,6.12],color:'#8793a0',terrain:true},
  {op:'object',name:'Cổng đền',desc:'cổng tam quan gỗ lim sơn son, mái ngói rêu phong',shape:'house',size:[4,3.6,1],position:[0,2.64,7.6],color:'#7a2e22'}]},
 arena:{label:'Đấu trường đá',cmds:[{op:'lighting',value:'day'},floor('sân cát vàng nén chặt, vết chân ngổn ngang','#b59a6a',[16,.1,16]),
  ...[[-4.5,-4.5],[4.5,-4.5],[-4.5,4.5],[4.5,4.5]].map(([x,z],i)=>({op:'object',name:'Cột đá '+(i+1),desc:'cột đá sa thạch chạm hoa văn, đỉnh treo cờ đỏ',size:[.6,4,.6],position:[x,2,z],color:'#b8a07a'})),
  {op:'object',name:'Tường vòng sau',desc:'tường đá khán đài, bậc ngồi đổ nát',shape:'wall',size:[14,2.4,.6],position:[0,1.2,-7],color:'#9c8462'},
  {op:'object',name:'Tường vòng trái',desc:'tường đá khán đài, cờ rách bay',shape:'wall',size:[.6,2.4,14],position:[-7,1.2,0],color:'#9c8462'},
  {op:'object',name:'Tường vòng phải',desc:'tường đá khán đài, giá vũ khí gỉ',shape:'wall',size:[.6,2.4,14],position:[7,1.2,0],color:'#9c8462'}]},
 cave:{label:'Hang rồng · Cinematic',cmds:[{op:'environment',kind:'dragon-cave',quality:'high'}]},
};
export const isScenery=o=>!!(o&&(o.scenery||o.visual));

// Danh sách lệnh cho cảnh mới: preset + 2 nhân vật đối mặt ở giữa vùng trống.
export function newSceneCommands(kind,{duration=10}={}){let s=SCENE_PRESETS[kind];if(!s)throw Error('Không có bối cảnh '+kind);
 return [{op:'reset',duration},...s.cmds,
  {op:'character',id:'A',name:'Nhân vật A',position:[-1.2,0,0],yaw:90},{op:'character',id:'B',name:'Nhân vật B',position:[1.2,0,0],yaw:-90},
  {op:'pose',actor:'A',name:'stand',at:0},{op:'pose',actor:'B',name:'stand',at:0},{op:'frame',actors:['A','B'],at:0,azimuth:20,elevation:10,padding:1.8}]}

// Áp lệnh rồi đánh dấu mọi khối mới thêm là bối cảnh.
function applyPreset(p,cmds){let n=(p?.objects||[]).length,r=runCommands(p,cmds),bad=r.results.find(x=>!x.ok);if(bad)throw Error(`lệnh ${bad.op}: ${bad.error}`);let q=r.project;(q.objects||[]).forEach((o,i)=>{if(i>=n&&!o.visual)o.scenery=true});return q}

export function newScene(kind,opts){let cmds=newSceneCommands(kind,opts),[head,...rest]=cmds,p=runCommands(null,[head]).project;return applyPreset(p,rest)}

// Xoá bối cảnh (khối scenery/visual, environment, cỡ sàn riêng), giữ nhân vật, chuyển động, camera, đạo cụ.
export function clearScenery(p){let idx=(p.objects||[]).map((o,i)=>isScenery(o)?i:-1).filter(i=>i>=0).reverse(),r=runCommands(p,idx.map(index=>({op:'removeObject',index}))),bad=r.results.find(x=>!x.ok);if(bad)throw Error(bad.error);let q=r.project;delete q.environment;delete q.floorSizeCm;if(q.studio)q.studio.lighting='studio';return q}

export function swapScenery(p,kind){let s=SCENE_PRESETS[kind];if(!s)throw Error('Không có bối cảnh '+kind);return applyPreset(clearScenery(p),s.cmds)}
