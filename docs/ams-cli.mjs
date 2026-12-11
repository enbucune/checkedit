import {metricScene} from './metric.js';
// AI Motion Studio CLI for agents. Same JSON + same functions as the web UI.
//   node ams-cli.mjs catalog                         → poses, motions, eases, commands, joints (JSON)
//   node ams-cli.mjs build <commands.json> <out.json> [--strict|--strict=errors] → run commands (file: [..] or {"base":"project.json","commands":[..]})
//                                                    a failing command is rolled back; --strict also rolls back commands that add errors/warnings
//                                                    prints ✔/✖ for every hit / evade / expect; exit 1 if one fails
//   node ams-cli.mjs check <project.json> [report.json] → validation + motion check (exit 1 on errors)
//   node ams-cli.mjs validate <project.json>
//   node ams-cli.mjs optimize <in.json> [out.json]   → lossless key reduction
//   node ams-cli.mjs fix <in.json> [out.json]        → auto-fix timeline, ±360° flips, joint limits, foot slide, floor sink & collisions
//   node ams-cli.mjs prompt <project.json> [16:9]    → video prompt text
//   node ams-cli.mjs inspect <project.json> <time>    → world positions, facing, contacts, distances between characters
//   node ams-cli.mjs bake <in.json> <out.json>       → plain v0.11 JSON (foot lock, presets, eases baked; opens in every version)
//   node ams-cli.mjs brief <in.json> <out.json> [standard|detailed|max] → ai-brief.json: scene written for another AI (beats, hits, poses, camera, joint trajectories)
//   node ams-cli.mjs glb <in.json> <out.glb>        → glTF binary: skinned mannequins + props + camera + animation (Blender / Unreal / Unity)
//   node ams-cli.mjs bvh <in.json> <actor> <out.bvh> → BVH motion capture of one character
//   node ams-cli.mjs flow <in.json> [seconds]        → Google Flow prompts (text-only, per segment)
//   node ams-cli.mjs contacts <in.json> [touchCm] [out.json] → who touches whom: part ↔ part, first-touch time, gap/depth (cm), impact m/s
//   node ams-cli.mjs graph <in.json> [nearCm] [out.json] → contact graph per pair: INTERSECTING / CONTACT / NEAR_GAP / DISJOINT spans
//   node ams-cli.mjs scenery <in.json> [out.json]   → scenery list + every character ↔ object / floor collision (exit 1 if a body goes into an object)
import fs from 'fs';import path from 'path';
import {migrate,validate,optimize,stringifyProject,fullReport} from './core.js';
import {runCommands,makePrompt,catalog,inspect,bakeProject,makeAiBrief,stringifyBrief,fixProjectLogic} from './library.js';
import {makeGLB,makeBVH,makeFlowPack} from './exporters.js';
import {contactReport,contactGraph} from './contact.js';
import {scanCollisionRange} from './motion-polish.js';import {objectName,propTransform} from './core.js';
const argv=process.argv.slice(2),flags=argv.filter(x=>x.startsWith('--')),args=argv.filter(x=>!x.startsWith('--')),[cmd,a,b]=args,read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const usage=()=>{console.log(fs.readFileSync(new URL(import.meta.url),'utf8').split('\n').slice(1,20).join('\n').replace(/^\/\/ ?/gm,''));process.exit(2)};
switch(cmd){
 case 'metric':{if(!a)usage();console.log(JSON.stringify(metricScene(migrate(read(a)),b===undefined?0:Number(b)),null,2));break}
 case 'catalog':{let out=JSON.stringify(catalog(),null,1);if(a)fs.writeFileSync(a,out+'\n');else console.log(out);break}
 case 'build':{if(!a||!b)usage();let spec=read(a),cmds=Array.isArray(spec)?spec:spec.commands,base=spec.base?read(path.resolve(path.dirname(a),spec.base)):spec.project||null;
  let sf=flags.find(f=>f.startsWith('--strict')),strict=sf?(sf==='--strict=errors'?'errors':true):false;let {project,results}=runCommands(base,cmds,{strict});fs.writeFileSync(b,stringifyProject(project));let rep=fullReport(project);
  console.log(`${results.filter(r=>r.ok).length}/${results.length} lệnh OK → ${b} · ${project.duration}s · kiểm tra: ${rep.summary.errors} lỗi, ${rep.summary.warnings} cảnh báo`);for(let r of results)if(!r.ok)console.log(`  ✖ lệnh #${r.i} ${r.op}: ${r.error}${r.rolledBack?' · đã hoàn tác lệnh này':''}`);
  // choreography: every hit / evade / expect says whether it worked and, if not, what to change
  for(let r of results.filter(r=>r.ok)){if(r.op==='combo'){console.log(`  ✔ combo: ${r.verified} nhịp, đến ${r.end.toFixed(2)}s`);for(let x of r.beats)if(x.at!=null)console.log(`    ${x.beat} ${x.action} @${x.at.toFixed(2)}s · ${x.attempts} lần thử · khe ${(x.finalGap*100).toFixed(1)} cm`)}
   else if(r.op==='pin')console.log(`  ✔ pin: sai số ${(r.maxError*1000).toFixed(1)} mm`);
   else if(r.op==='repair')console.log(`  repair: ${r.before.frames} → ${r.after.frames} mẫu va chạm`);
   else if(r.op==='fix')console.log(`  ✔ fix: ${r.fixed?r.actions.join(' · '):'không cần sửa'} (lỗi ${r.before.errors}→${r.after.errors}, cảnh báo ${r.before.warnings}→${r.after.warnings})`);
   else if(r.op==='audit'){for(let x of r.scans)console.log(`  audit ${x.actor}: ${x.frames}/${x.samples} mẫu va chạm`)}
   else if(r.op==='hit')console.log(`  ${r.landed?'✔':cmds[r.i]?.allow===false?'·':'✖'} hit @${+r.at.toFixed(3)}s${!r.landed&&cmds[r.i]?.allow===false?' (đòn sẽ bị né, allow:false)':''}: ${r.landed?`trúng, khe ${(r.gap*100).toFixed(1)} cm, lún tối đa ${(r.maxDepth*100).toFixed(1)} cm`:r.problem+' → '+r.suggest}`);
   else if(r.op==='evade')console.log(`  ${r.evaded?'✔':'✖'} evade: ${r.evaded?(r.needed?`né ${r.side==='L'?'trái':'phải'} ${r.distance} m, sớm ${r.early}s, khe ${(r.gap*100).toFixed(1)} cm (đứng yên thì ${(r.gapIfStill*100).toFixed(1)} cm)`:r.suggest):r.problem+' → '+r.suggest}`);
   else if(r.op==='expect')console.log(`  ${r.pass?'✔':'✖'} expect ${r.from}–${r.to}s: ${r.message}`)}
  const bad=results.some(r=>!r.ok||(r.op==='hit'&&!r.landed&&cmds[r.i]?.allow!==false)||(r.op==='evade'&&!r.evaded)||(r.op==='expect'&&!r.pass));
  for(let i of rep.motion.slice(0,15))console.log(`  ${i.severity==='error'?'✖':'⚠'} ${i.code} ${i.message} @${i.from}s → ${i.fix}`);process.exit(bad||rep.summary.errors?1:0)}
 case 'graph':{if(!a)usage();let near=b===undefined?5:Number(b);if(!(near>1))usage();let g=contactGraph(migrate(read(a)),{near:near/100}),out=args[3];if(out)fs.writeFileSync(out,JSON.stringify(g,null,1));console.log(g.rule);console.log(g.text);let bad=g.pairs.filter(P=>P.unintended==='INTERSECTING');if(bad.length)console.log(`✖ xuyên ngoài ý đồ: ${bad.map(P=>P.a+'↔'+P.b).join(', ')}`);if(out)console.log('→',out);process.exit(bad.length?1:0)}
 case 'check':{if(!a)usage();let rep=fullReport(migrate(read(a)));if(b)fs.writeFileSync(b,JSON.stringify(rep,null,1));for(let m of rep.validation.errors)console.log('✖',m);for(let m of rep.validation.warnings)console.log('⚠',m);for(let i of rep.motion)console.log(`${i.severity==='error'?'✖':i.severity==='warning'?'⚠':'ℹ'} ${i.code} ${i.from}–${i.to}s ${i.message} → ${i.fix}`);console.log(`${rep.summary.errors} lỗi, ${rep.summary.warnings} cảnh báo`);process.exit(rep.summary.errors?1:0)}
 case 'validate':{if(!a)usage();let r=validate(migrate(read(a)));for(let m of r.errors)console.log('✖',m);for(let m of r.warnings)console.log('⚠',m);console.log(`${r.errors.length} lỗi, ${r.warnings.length} cảnh báo`);process.exit(r.errors.length?1:0)}
 case 'optimize':{if(!a)usage();let p=migrate(read(a)),r=validate(p);if(r.errors.length){console.log(r.errors.join('\n'));process.exit(1)}let {project,report}=optimize(p);fs.writeFileSync(b||a,stringifyProject(project));console.log(`Tối ưu: ${report.keysBefore} → ${report.keysAfter} key, ${report.tracksBefore} → ${report.tracksAfter} track → ${b||a}`);break}
 case 'fix':{if(!a)usage();let r=fixProjectLogic(read(a));fs.writeFileSync(b||a,stringifyProject(r.project));console.log(`Sửa lỗi logic → ${b||a}: lỗi ${r.before.errors} → ${r.after.errors}, cảnh báo ${r.before.warnings} → ${r.after.warnings}`);for(let act of r.actions)console.log('  ✔',act);if(!r.actions.length)console.log('  ✔ Cảnh đã chuẩn, không có mục cần sửa');process.exit(r.after.errors?1:0)}
 case 'prompt':{if(!a)usage();console.log(makePrompt(migrate(read(a)),{aspect:b||'16:9'}));break}
 case 'inspect':{if(!a||b===undefined)usage();console.log(JSON.stringify(inspect(migrate(read(a)),+b),null,1));break}
 case 'bake':{if(!a||!b)usage();let p=migrate(read(a)),v=validate(p);if(v.errors.length){console.log(v.errors.join('\n'));process.exit(1)}let {project,report,intendedContacts}=bakeProject(p);fs.writeFileSync(b,JSON.stringify(project));let rep=fullReport({...project,intendedContacts});console.log(`Bake → ${b}: ${report.tracks} track, ${report.keys} key, sai lệch khớp tối đa ${report.maxJointError_mm} mm · kiểm tra bản bake: ${rep.summary.errors} lỗi, ${rep.summary.warnings} cảnh báo`);if(report.notes.length)console.log('Ghi chú (v0.11 không hiển thị, giữ ở file riêng):\n'+report.notes.map(n=>`  ${n.t}${n.until!==undefined?'–'+n.until:''}s ${n.text}`).join('\n'));break}
 case 'brief':{if(!a||!b)usage();let lv=args[3]||'detailed',p=migrate(read(a)),v=validate(p);if(v.errors.length){console.log(v.errors.join('\n'));process.exit(1)}let br=makeAiBrief(p,{level:lv}),txt=stringifyBrief(br);fs.writeFileSync(b,txt);console.log(`ai-brief (${lv}) → ${b}: ${(txt.length/1024).toFixed(0)} KB · ${br.beats.length} nhịp · ${br.trajectory.samples} mẫu × ${br.trajectory.joints.length} khớp`);for(let x of br.beats.filter(x=>x.result))console.log(`  ${x.from}s ${x.actor} ${x.action||''} → ${x.target||''}: ${x.result}${x.impact?` (${x.impact.with} → ${x.impact.on})`:''}`);break}
 case 'glb':{if(!a||!b)usage();let p=migrate(read(a)),v=validate(p);if(v.errors.length){console.log(v.errors.join('\n'));process.exit(1)}let g=makeGLB(p);fs.writeFileSync(b,g);console.log(`→ ${b} · ${(g.length/1024).toFixed(0)} KB · ${p.characters.length} nhân vật, ${(p.objects||[]).length} vật thể, camera, ${p.duration}s @ ${p.fps} fps`);break}
 case 'bvh':{let out=args[3];if(!a||!b||!out)usage();let p=migrate(read(a));fs.writeFileSync(out,makeBVH(p,b));console.log(`→ ${out} · ${b} · ${Math.round(p.duration*p.fps)+1} frame`);break}
 case 'contacts':{if(!a)usage();let touch=b===undefined?1:Number(b);if(!(touch>=0))usage();let r=contactReport(migrate(read(a)),{touch:touch/100}),out=args[3];if(out)fs.writeFileSync(out,JSON.stringify(r,null,1));console.log(r.rule);for(let P of r.pairs)console.log(`${P.a}–${P.b}: ${P.touched?r.hits.filter(h=>h.a===P.a&&h.b===P.b).length+' lần chạm':'không chạm'} · gần nhất ${(P.nearest.gap*100).toFixed(1)} cm lúc ${P.nearest.t}s (${P.a}.${P.nearest.partA} ↔ ${P.b}.${P.nearest.partB})`);for(let h of r.hits)console.log('  ',h.text);if(out)console.log('→',out);break}
 case 'flow':{if(!a)usage();let fp=makeFlowPack(migrate(read(a)),{seg:+b||2});console.log(fp.text);break}
 case 'scenery':{if(!a)usage();let p=migrate(read(a)),out={objects:(p.objects||[]).map((o,i)=>{let tf=propTransform(p,i,0);return {index:i,name:objectName(o,i),shape:o.shape||'box',terrain:!!o.terrain,center:tf.pos.map(v=>+v.toFixed(3)),size:tf.size.map(v=>+v.toFixed(3)),bottom:+(tf.pos[1]-tf.size[1]/2).toFixed(3),top:+(tf.pos[1]+tf.size[1]/2).toFixed(3)}}),collisions:[]};
  for(let o of out.objects)console.log(`  [${o.index}] ${o.name}${o.terrain?' (terrain)':''} · tâm ${o.center.join(', ')} · ${o.size.join('×')} m · đáy ${o.bottom} đỉnh ${o.top}`);
  for(let c of p.characters){let r=scanCollisionRange(p,c.id,0,p.duration);for(let e of r.events){if(e.kind==='floor'&&e.depth<.02)continue;let ob=e.kind==='object'&&out.objects[e.target];if(ob&&ob.terrain&&ob.top<=.02)continue;if(ob&&ob.terrain&&/^[LR]_(ankle|toe)/.test(e.joint||'')&&e.depth<=.06)continue;/* RC21.20 · bàn chân đứng trên mặt khối terrain: đệm bàn chân lún ≤ 6 cm như trên sàn *//* nền phẳng đặt dưới sàn (đỉnh ≤ 2 cm): bàn chân vốn ở Y=0 */let name=e.kind==='object'?objectName(p.objects[e.target],e.target):e.kind;out.collisions.push({actor:c.id,kind:e.kind,object:e.kind==='object'?name:undefined,index:e.target,joint:e.joint,depthCm:+(e.depth*100).toFixed(1),from:+e.from.toFixed(3),to:+e.to.toFixed(3)});console.log(`  ✖ ${c.id} xuyên ${e.kind==='object'?'"'+name+'"':e.kind} ${(e.depth*100).toFixed(1)} cm (${e.joint||''}) ${e.from.toFixed(2)}–${e.to.toFixed(2)}s`)}}
  let hard=out.collisions.filter(x=>x.kind==='object');console.log(`${out.objects.length} vật thể · ${hard.length} lần nhân vật xuyên vật thể`);if(b)fs.writeFileSync(b,JSON.stringify(out,null,1));process.exit(hard.length?1:0)}
 default:usage()}
