// RC21.77 · Thẻ "Tư thế trung gian": kéo thanh để tư thế tại mốc hiện tại nghiêng dần về key trước / key sau.
// Nằm ngay dưới thẻ "Đoạn giữa 2 keyframe". Cả lần kéo = 1 bước hoàn tác (Ctrl+Z).
import {capture,relativePose,betweenPose,writePose} from './tween.js';
import {MASKS} from './animation-tools.js';

const $=id=>document.getElementById(id),E=()=>globalThis.__amsEdit;
const JOINT_LABEL='Khớp đang chọn';

function build(){
 const seg=$('segCard');if(!seg||$('tweenCard'))return null;
 const card=document.createElement('div');card.className='card';card.id='tweenCard';
 const opts=[['all',MASKS.all],['joint',JOINT_LABEL],...Object.entries(MASKS).filter(([k])=>!['all','accessories'].includes(k))].map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
 card.innerHTML=`<h4>Tư thế trung gian</h4>
 <div class="stack">
  <p class="hint" id="tweenInfo">—</p>
  <div class="row"><select id="tweenMask" aria-label="Áp dụng cho" style="flex:1;min-width:0">${opts}</select>
   <label class="toggle" title="Trộn cả vị trí và hướng của người (hông), không chỉ góc khớp"><input id="tweenRoot" type="checkbox" checked> Vị trí</label></div>
  <div class="row" style="align-items:center;gap:6px"><span class="hint" style="margin:0">◀ trước</span>
   <input id="tweenSlider" type="range" min="-100" max="100" step="1" value="0" style="flex:1;min-width:0" aria-label="Nghiêng tư thế về key trước hoặc key sau">
   <span class="hint" style="margin:0">sau ▶</span></div>
  <div class="row"><button id="tweenQ1" title="Tư thế ở 1/4 quãng từ key trước tới key sau">¼</button><button id="tweenHalf" title="Tư thế chính giữa key trước và key sau">½</button><button id="tweenQ3" title="Tư thế ở 3/4 quãng từ key trước tới key sau">¾</button><span class="hint" id="tweenVal" style="margin:0 0 0 auto">0%</span></div>
  <p class="hint">Đứng ở mốc cần chỉnh rồi kéo: sang trái là giống key trước hơn, sang phải là giống key sau hơn. Thả tay là ghi key tại mốc này. Nút ¼ ½ ¾ đặt tư thế đúng vị trí giữa hai key. Ctrl+Z để hoàn tác.</p>
 </div>`;
 seg.after(card);return card}

function target(){let e=E(),s=e?.selected;if(!s?.actor||String(s.actor).startsWith('@'))return null;return {id:s.actor,joint:s.kind==='joint'?s.name:null}}
function options(){let tg=target(),mask=$('tweenMask').value;return {mask,joint:tg?.joint,root:$('tweenRoot').checked}}
function now(){let e=E();return Math.min(e.duration,Math.round(e.time*e.fps)/e.fps)}
const ease=()=>$('ease')?.value||'smooth';
const fmt=t=>t===null?'—':t.toFixed(2)+'s';

let cap=null,sig='';
function info(){let e=E(),card=$('tweenCard');if(!e||!card)return;
 card.hidden=e.workspace!=='animation';if(card.hidden)return;
 let tg=target(),o=options(),k=[e.revision,e.time,tg?.id,tg?.joint,o.mask,o.root].join('|');if(k===sig||cap)return;sig=k;
 $('tweenRoot').disabled=o.mask!=='all';
 let msg,ok=false,both=false;
 if(!e.project)msg='Chưa có cảnh';
 else if(!tg)msg='Chọn nhân vật hoặc một khớp trên màn hình trước';
 else if(o.mask==='joint'&&!tg.joint)msg='Đang chọn cả người · chọn một khớp, hoặc đổi sang vùng khác';
 else{let c=capture(e.project,tg.id,now(),o);if(!c)msg=`${tg.id}: vùng này chưa có keyframe nào`;else{ok=true;both=c.A&&c.B;msg=`${tg.id}${o.mask==='joint'?' / '+tg.joint:''} · trước ${fmt(c.prev)} · sau ${fmt(c.next)}`}}
 $('tweenInfo').textContent=msg;$('tweenSlider').disabled=!ok;for(let b of ['tweenQ1','tweenHalf','tweenQ3'])$(b).disabled=!both}

function start(){if(cap)return true;let e=E(),tg=target();if(!e?.project||!tg)return false;let c=capture(e.project,tg.id,now(),options());if(!c)return false;if(!e.tweenBegin())return false;cap=c;return true}
function apply(pose){try{E().tweenLive(p=>writePose(p,cap,pose,ease()))}catch(err){$('status').textContent=err.message}}
function finish(label){if(!cap)return;let c=cap;cap=null;sig='';E().tweenEnd(`Tư thế trung gian ${c.id} · ${c.t.toFixed(2)}s: ${label} · Ctrl+Z để hoàn tác`)}

function wire(){
 const sl=$('tweenSlider'),val=$('tweenVal');
 sl.addEventListener('input',()=>{if(!start()){sl.value=0;return}let v=+sl.value;val.textContent=(v>0?'+':'')+v+'%';apply(relativePose(cap,v/100))});
 sl.addEventListener('change',()=>{let v=+sl.value;finish(v<0?`${-v}% về key trước`:v>0?`${v}% về key sau`:'giữ nguyên');sl.value=0;val.textContent='0%';info()});
 for(let [id,u] of [['tweenQ1',.25],['tweenHalf',.5],['tweenQ3',.75]])$(id).addEventListener('click',()=>{if(!start())return;try{apply(betweenPose(cap,u))}catch(err){$('status').textContent=err.message}finish(`${u*100}% từ key trước tới key sau`);info()});
 for(let id of ['tweenMask','tweenRoot'])$(id).addEventListener('change',()=>{sig='';info()});
 setInterval(info,250);info()}

if(build())wire();
