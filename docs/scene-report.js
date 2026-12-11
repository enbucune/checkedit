// RC21.22 · Báo cáo sau khi chạy danh sách lệnh — dùng chung cho web (Bảng JSON) và CLI.
// Viết để dán NGƯỢC lại cho GPT / AI khác sửa: mỗi dòng = vấn đề + gợi ý sửa bằng số.
import {fullReport,objectName,propTransform} from './core.js';
import {scanCollisionRange} from './motion-polish.js';
const cm=v=>(v*100).toFixed(1);
// Nhân vật ↔ vật thể bối cảnh. Bỏ qua: sàn lún < 2 cm, nền phẳng terrain dưới sàn, đệm bàn chân ≤ 6 cm trên mặt khối terrain.
export function sceneryCollisions(p){let out=[];for(let c of p.characters||[]){let r;try{r=scanCollisionRange(p,c.id,0,p.duration)}catch(e){continue}for(let e of r.events){if(e.kind!=='object')continue;let o=p.objects?.[e.target];if(!o)continue;let tf=propTransform(p,e.target,0),top=tf.pos[1]+tf.size[1]/2;if(o.terrain&&top<=.02)continue;if(o.terrain&&/^[LR]_(ankle|toe)/.test(e.joint||'')&&e.depth<=.06)continue;out.push({actor:c.id,index:e.target,object:objectName(o,e.target),joint:e.joint,depth:e.depth,from:e.from,to:e.to})}}return out}
export function sceneReport(project,cmds,results,{scenery=true}={}){let lines=[],problems=0,warnings=0;const bad=s=>{problems++;lines.push('✖ '+s)},warn=s=>{warnings++;lines.push('⚠ '+s)}/* RC21.58 · cảnh báo nhẹ (mức warning): không bắt GPT sửa */,ok=s=>lines.push('✔ '+s);
 for(let r of results){let c=cmds[r.i]||{};if(!r.ok){bad(`lệnh thứ ${r.i+1} (${r.op}${c.actor?' · '+c.actor:''}): ${r.error}`);continue}
  if(r.op==='combo'){ok(`combo: ${r.verified} nhịp được xác minh, kết thúc ${r.end.toFixed(2)}s`);for(let b of r.beats)if(b.at!=null)ok(`  nhịp ${b.beat}: ${b.action} @${b.at.toFixed(2)}s, ${b.attempts} lần thử, khe ${cm(b.gap)} cm`)}
  else if(r.op==='pin')ok(`pin: sai số tối đa ${cm(r.maxError)} cm trên ${r.samples} mẫu`);
  else if(r.op==='repair'){ok(`repair: ${r.before.frames} → ${r.after.frames} mẫu có va chạm; ${r.changed} mẫu đã sửa`);if(r.after.frames)bad(`repair: còn ${r.after.frames} mẫu có va chạm (bao gồm sàn/terrain) — xem audit`)}
  else if(r.op==='fix')ok(`fix: ${r.fixed?r.actions.join(' · '):'cảnh đã sạch'} (lỗi ${r.before.errors}→${r.after.errors}, cảnh báo ${r.before.warnings}→${r.after.warnings})`)
  else if(r.op==='audit'){for(let s of r.scans)ok(`audit ${s.actor}: ${s.samples} mẫu, ${s.frames} mẫu có va chạm (bao gồm sàn/terrain), sâu nhất ${cm(s.worst)} cm`)}
  else if(r.op==='hit'){if(r.landed)ok(`lệnh thứ ${r.i+1} hit ${c.actor}→${c.target} @${+r.at.toFixed(2)}s: trúng (lún ${cm(r.maxDepth)} cm)`);else if(c.allow!==false)bad(`lệnh thứ ${r.i+1} hit ${c.actor}→${c.target} @${+r.at.toFixed(2)}s: ${r.problem} → ${r.suggest}`)}
  else if(r.op==='evade'){if(r.evaded)ok(`lệnh thứ ${r.i+1} evade ${c.actor}: né được, khe ${cm(r.gap)} cm`);else bad(`lệnh thứ ${r.i+1} evade ${c.actor}: ${r.problem} → ${r.suggest}`)}
  else if(r.op==='expect'){if(r.pass)ok(`lệnh thứ ${r.i+1} expect ${r.from}–${r.to}s`);else bad(`lệnh thứ ${r.i+1} expect ${r.from}–${r.to}s: ${r.message}`)}}
 let rep=fullReport(project);for(let m of rep.validation.errors)bad(m);for(let m of rep.validation.warnings)warn(m);
 for(let i of rep.motion.filter(i=>i.severity!=='info').slice(0,12))(i.severity==='error'?bad:warn)(`${i.code} ${i.message} @${i.from}–${i.to}s → ${i.fix}`);
 if(scenery)for(let x of sceneryCollisions(project))bad(`${x.actor} xuyên vật thể "${x.object}" (vật thể thứ ${x.index}, đếm từ 0) ${cm(x.depth)} cm (${x.joint||''}) lúc ${x.from.toFixed(2)}–${x.to.toFixed(2)}s → dời vật thể ra khỏi đường đi / vùng vung tay chân, hoặc đổi quãng đi; nếu là bậc / bục để đứng lên thì thêm "terrain":true`);
 let head=`${results.filter(r=>r.ok).length}/${results.length} lệnh chạy được · cảnh ${project.duration}s, ${project.characters.length} nhân vật, ${(project.objects||[]).length} vật thể · ${problems?problems+' vấn đề cần sửa':'không có vấn đề cần sửa'}${warnings?' · '+warnings+' cảnh báo nhẹ':''}`;
 return {problems,warnings,lines,head,text:`BÁO CÁO TỪ AI MOTION STUDIO\n${head}\n${lines.join('\n')}${problems?'\nHãy sửa đúng các mục ✖ ở trên và gửi lại TOÀN BỘ mảng lệnh JSON (bắt đầu bằng {"op":"reset"}).':''}${warnings?'\nCác mục ⚠ là cảnh báo nhẹ (chuyển động chưa thật mượt), cảnh vẫn dùng được: KHÔNG bắt buộc sửa; đừng đổi đòn hay nhịp chỉ vì ⚠.':''}`}}
// RC21.22 · lấy phần JSON từ cả câu trả lời chat (khối ```json, hoặc từ [ / { đầu tiên)
export function stripChat(t){let m=/```(?:json)?\s*\n([\s\S]*?)```/i.exec(t);if(m)return m[1].trim();if(/^[\[{]/.test(t))return t;let i=t.search(/[\[{]/),j=Math.max(t.lastIndexOf(']'),t.lastIndexOf('}'));return i>=0&&j>i?t.slice(i,j+1):t}
