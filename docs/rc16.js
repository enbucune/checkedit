// RC16 · layout for 1440×900: bigger viewport, core edit controls first. DOM moves only — every original element keeps its id and handlers.
const $=id=>document.getElementById(id);
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem('rc16:'+k);localStorage.setItem('rc16:'+k,v)}catch(e){return null}};

// ---------- timeline: 1-row transport, duration in the scope row, "Timeline chi tiết" in the legend row
function compactTimeline(){
 const scr=document.querySelector('.scopeControls'),qd=$('quickDuration'),lab=qd?.closest('label.field');
 if(scr&&lab&&!lab.classList.contains('rc16dur')){const wrap=document.createElement('span');wrap.className='rc16dur';const t=document.createElement('span');t.className='rc16durLab';t.textContent='Thời lượng';
  for(const n of [...lab.childNodes])if(n.nodeType===3&&n.textContent.trim())n.textContent='';lab.classList.add('rc16dur');qd.title='Thời lượng cảnh (giây)';
  const info=$('scopeInfo'),before=info?info.nextSibling:null;wrap.append(t,lab);for(const id of ['durationMode','quickDurationSet','durationMore'])if($(id))wrap.append($(id));scr.insertBefore(wrap,before||$('scopeToggle'))}
 const leg=document.querySelector('.raillegend'),open=$('rc5OpenTimeline'),tools=$('timelineTools');if(leg&&tools&&tools.parentElement!==leg)leg.append(tools);if(leg&&open&&open.parentElement!==leg)leg.append(open);
}
// ---------- 3D / lighting / lens bar → studio row
// the idle hint of the range tools is redundant with the rail tooltip → hide it, keep real selection info
function selInfoHint(){const si=$('selInfo');if(!si)return;const sync=()=>{si.classList.toggle('rc16hint',/^Kéo trên thanh/.test(si.textContent.trim()));si.title=si.textContent};new MutationObserver(sync).observe(si,{childList:true,characterData:true,subtree:true});sync()}
function moveBar(){const bar=$('p3dBar'),nav=$('rc8Nav');if(!bar||!nav||bar.parentElement===nav)return;nav.insertBefore(bar,$('rc8ModeHint'))}
// ---------- drag handle: shrink the timeline to grow the viewport (double-click = auto)
function splitter(){const tl=document.querySelector('.timeline'),stage=document.querySelector('.stage');if(!tl||!stage||tl.querySelector('.rc16split'))return;
 const h=document.createElement('div');h.className='rc16split';h.title='Kéo lên / xuống để chia chỗ khung 3D và timeline · nhấp đúp: tự động';tl.prepend(h);
 const apply=px=>{if(px)stage.style.setProperty('--rc16-tl',px+'px');else stage.style.removeProperty('--rc16-tl');window.dispatchEvent(new Event('resize'))};
 const saved=+pref('tl');if(saved>0)apply(saved);
 h.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();h.setPointerCapture(e.pointerId);h.classList.add('drag');const bottom=stage.getBoundingClientRect().bottom,max=Math.round(stage.clientHeight*.75);
  const mv=ev=>{let px=Math.round(Math.max(120,Math.min(max,bottom-ev.clientY)));apply(px);pref('tl',String(px))};
  const up=()=>{h.classList.remove('drag');h.removeEventListener('pointermove',mv)};h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up,{once:true});h.addEventListener('pointercancel',up,{once:true})});
 h.addEventListener('dblclick',()=>{apply(0);pref('tl','0')})}
// ---------- right panel: tools/library drawer, "Khớp" first and open when a joint is picked
function toolsDrawer(){const tools=document.querySelector('.rc2Tools'),lib=$('rc8Library');if(!tools||tools.closest('.rc16Drawer'))return;
 const d=document.createElement('details'),s=document.createElement('summary');d.className='rc16Drawer';s.textContent='Công cụ nhanh · kho nhân vật & bối cảnh';tools.before(d);d.append(s,tools);if(lib)d.append(lib);
 d.open=pref('drawer')==='1';d.addEventListener('toggle',()=>pref('drawer',d.open?'1':'0'));
 // hide the drawer when everything in it is hidden by the current workspace
 const sync=()=>{d.hidden=[...d.children].filter(c=>c!==s).every(c=>c.hidden||c.style.display==='none')};for(const c of [tools,lib])if(c)new MutationObserver(sync).observe(c,{attributes:true,attributeFilter:['hidden','style']});sync()}
const ORDER=['Khớp','Keyframe mới','Bàn tay','Khoá bộ phận','Đoạn giữa 2 keyframe','IK chính xác','IK phối hợp','Công cụ'];
const nameOf=d=>(d.querySelector(':scope>summary')?.textContent||'').trim();
function editGroups(){const tab=document.querySelector('.tabbody>.tab[data-tab="edit"]');if(!tab)return null;const groups=[...tab.querySelectorAll(':scope>details.rc2Group')];
 const ranked=ORDER.map(p=>groups.find(g=>nameOf(g).startsWith(p))).filter(Boolean);for(const g of [...ranked].reverse())tab.prepend(g);
 const first=!pref('groups');for(const g of groups){const k='grp:'+nameOf(g),v=pref(k);if(v!==null)g.open=v==='1';else if(first)g.open=/^(Khớp|Keyframe mới)/.test(nameOf(g));g.addEventListener('toggle',()=>pref(k,g.open?'1':'0'))}pref('groups','1');
 return groups.find(g=>nameOf(g).startsWith('Khớp'))}
function followSelection(jointGroup){const sel=$('selection');if(!sel||!jointGroup)return;let last='';
 new MutationObserver(()=>{const t=sel.textContent;if(t===last)return;last=t;if(!/ \/ /.test(t)||!document.querySelector('.tabbody>.tab[data-tab="edit"].on'))return;if(!jointGroup.open)jointGroup.open=true;
  const body=jointGroup.closest('.tabbody');if(body){const r=jointGroup.getBoundingClientRect(),b=body.getBoundingClientRect();if(r.top<b.top||r.top>b.bottom-60)body.scrollTop+=r.top-b.top-4}}).observe(sel,{childList:true,characterData:true,subtree:true})}
// ---------- metric button joins the viewport toolbar
function metricButton(){const m=document.querySelector('.rc9Metric'),bar=document.querySelector('.viewport .toolbar');if(!m||!bar||m.closest('.toolbar'))return;const seg=document.createElement('div');seg.className='seg';const pin=$('pinSelBtn')?.closest('.seg');(pin||bar.lastElementChild).after(seg);
 const disp=m.style.display;m.style.cssText='';if(disp)m.style.display=disp;seg.append(m);new MutationObserver(()=>{seg.hidden=m.style.display==='none'||m.hidden}).observe(m,{attributes:true,attributeFilter:['style','hidden']});seg.hidden=m.style.display==='none'||m.hidden}

compactTimeline();selInfoHint();moveBar();splitter();toolsDrawer();followSelection(editGroups());metricButton();
window.dispatchEvent(new Event('resize'));
window.ams&&Object.assign(window.ams,{rc16:{tl:v=>{const s=document.querySelector('.stage');if(v===undefined)return getComputedStyle(s).getPropertyValue('--rc16-tl');v?s.style.setProperty('--rc16-tl',v+'px'):s.style.removeProperty('--rc16-tl');window.dispatchEvent(new Event('resize'))}}});
