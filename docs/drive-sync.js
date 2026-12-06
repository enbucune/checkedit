// RC21.67 · Lưu lên Google Drive (Drive API, đăng nhập Google trong trình duyệt).
// Thư mục gốc do anh dán link; studio tự tạo các mục con và xếp file vào đúng mục:
//   Cảnh/            cảnh đang làm (.json, tự lưu đè) · Cảnh/Bản lưu/ bản lưu theo mốc giờ
//   Kho/             gói kho .zip (nhân vật, bối cảnh, phụ kiện, model 3D đã nhập)
//   Video/           video xem trước, video điều khiển, gói Flow
//   3D/              GLB, BVH
//   AI/              prompt, brief, storyboard cho AI
//   Khác/            báo cáo, file còn lại
// Client ID và link thư mục chỉ nằm trong trình duyệt (localStorage), không nằm trong mã nguồn.

export const FOLDERS = { scene: 'Cảnh', checkpoint: 'Bản lưu', kho: 'Kho', video: 'Video', d3: '3D', ai: 'AI', other: 'Khác' };
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const SCOPE = 'https://www.googleapis.com/auth/drive';

// file xuất → mục nào
export function routeFor(name) {
  const n = String(name || '').toLowerCase();
  if (/^ai-studio-kho.*\.zip$/.test(n) || n === 'my-library.json') return 'kho';
  if (/\.(mp4|webm|mov)$/.test(n) || /^(control-videos|flow-pack)\.zip$/.test(n)) return 'video';
  if (/\.(glb|gltf|bvh|fbx|obj)$/.test(n) || n === 'bvh.zip') return 'd3';
  if (/^(prompt\.txt|ai-brief\.json|storyboard-ai\.zip)$/.test(n)) return 'ai';
  if (/^project(-v\d+)?\.json$/.test(n)) return 'scene';
  if (/^(motion-report|position|motion-layers)\.json$/.test(n)) return 'other';
  if (/\.json$/.test(n)) return 'scene';
  return 'other';
}

// link / id thư mục Drive → id
export function folderIdFrom(text) {
  const s = String(text || '').trim();
  const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(s);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{10,}$/.test(s) ? s : null;
}

export const safeFileName = s => String(s || '').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Cảnh chưa đặt tên';
export const stamp = (d = new Date()) => { const p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}-${p(d.getMinutes())}`; };
const q = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";

// Lõi gọi Drive API: fetch + token được truyền vào (test giả lập được).
export function createDrive({ fetch: f = globalThis.fetch?.bind(globalThis), token }) {
  const cache = new Map();
  const call = async (url, opt = {}) => {
    const r = await f(url, { ...opt, headers: { Authorization: 'Bearer ' + (await token()), ...(opt.headers || {}) } });
    if (!r.ok) { let msg = ''; try { msg = (await r.json())?.error?.message || ''; } catch {} const e = Error('Google Drive báo lỗi ' + r.status + (msg ? ': ' + msg : '')); e.status = r.status; throw e; }
    return r;
  };
  const list = async (parent, { name, folder } = {}) => {
    let query = `${q(parent)} in parents and trashed=false`;
    if (name != null) query += ` and name=${q(name)}`;
    if (folder === true) query += ` and mimeType=${q(FOLDER_MIME)}`;
    if (folder === false) query += ` and mimeType!=${q(FOLDER_MIME)}`;
    const url = `${API}?q=${encodeURIComponent(query)}&fields=${encodeURIComponent('files(id,name,modifiedTime,size,mimeType)')}&orderBy=modifiedTime%20desc&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    return (await (await call(url)).json()).files || [];
  };
  const ensureFolder = async (parent, name) => {
    const key = parent + '/' + name;
    if (cache.has(key)) return cache.get(key);
    const p = (async () => {
      const hit = (await list(parent, { name, folder: true }))[0];
      if (hit) return hit.id;
      const r = await call(`${API}?fields=id&supportsAllDrives=true`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parent] }) });
      return (await r.json()).id;
    })();
    cache.set(key, p);
    try { return await p; } catch (e) { cache.delete(key); throw e; }
  };
  const ensurePath = async (root, parts) => { let id = root; for (const n of parts) id = await ensureFolder(id, n); return id; };
  // ghi file: có sẵn cùng tên thì ghi đè (overwrite), chưa có thì tạo mới. ≤ 5 MB gửi 1 lần, lớn hơn gửi kiểu resumable.
  const put = async (parent, name, blob, { overwrite = true, mime } = {}) => {
    const type = mime || blob.type || 'application/octet-stream';
    const old = overwrite ? (await list(parent, { name, folder: false }))[0] : null;
    const meta = old ? {} : { name, parents: [parent], mimeType: type };
    const base = old ? `${UP}/${old.id}` : UP, method = old ? 'PATCH' : 'POST';
    if (blob.size <= 5 * 1024 * 1024) {
      const b = 'ams' + Math.random().toString(36).slice(2);
      const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, blob, `\r\n--${b}--`]);
      const r = await call(`${base}?uploadType=multipart&fields=id,name,modifiedTime&supportsAllDrives=true`, { method, headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body });
      return r.json();
    }
    const s = await call(`${base}?uploadType=resumable&fields=id,name,modifiedTime&supportsAllDrives=true`, { method, headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(blob.size) }, body: JSON.stringify(meta) });
    const loc = s.headers.get('Location');
    if (!loc) throw Error('Google Drive không trả địa chỉ tải lên');
    const r = await call(loc, { method: 'PUT', headers: { 'Content-Type': type }, body: blob });
    return r.json();
  };
  const read = async id => (await call(`${API}/${id}?alt=media&supportsAllDrives=true`)).text();
  return { list, ensureFolder, ensurePath, put, read, call };
}

// ---------------- Giao diện + nối vào studio (chỉ chạy trong trình duyệt) ----------------
const LS = { client: 'ams-drive-client-id', folder: 'ams-drive-folder', auto: 'ams-drive-autosave', exports: 'ams-drive-exports' };

export function installDriveUI(E) {
  if (typeof document === 'undefined' || !E) return null;
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const get = k => localStorage.getItem(LS[k]) || '', set = (k, v) => localStorage.setItem(LS[k], v);
  let accessToken = '', tokenExp = 0, tokenClient = null, pendingToken = null, drive = null, lastRev = -1, saving = false, lastSaved = '', lastError = '';

  document.head.append(el('style', { id: 'driveCss', textContent: `
#driveWrap{position:relative;display:inline-flex;margin-left:auto;flex:none}
#driveBtn.on{border-color:#2ecc71;color:#bff5d4}
#driveBtn.err{border-color:#ff5d6c;color:#ffc2c8}
#drivePop{position:absolute;top:calc(100% + 6px);right:0;z-index:60;width:320px;max-width:90vw;padding:10px;display:grid;gap:7px;background:var(--panel,#161b22);border:1px solid var(--line2,#334);border-radius:9px;box-shadow:0 8px 28px #000a;font-size:12px}
#drivePop[hidden]{display:none}
#drivePop label{display:grid;gap:3px;color:var(--muted,#8b98a8)}
#drivePop label.chk{display:flex;align-items:center;gap:6px;color:var(--text,#e6ebf1)}
#drivePop input[type=text]{width:100%;min-width:0;padding:4px 6px;font-size:12px}
#drivePop .row{display:flex;gap:6px;flex-wrap:wrap}
#drivePop .row button{flex:1 1 auto;padding:4px 8px;font-size:12px}
#drivePop .st{color:var(--muted,#8b98a8);line-height:1.4;overflow-wrap:anywhere}
#drivePop .st.ok{color:#7ee2a8}#drivePop .st.err{color:#ff9aa5}
#drivePop .list{display:grid;gap:3px;max-height:180px;overflow:auto}
#drivePop .list button{text-align:left;padding:3px 6px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#drivePop .list small{color:var(--muted,#8b98a8);margin-left:6px}
#drivePop .setup[hidden],#drivePop .list[hidden]{display:none}
` }));

  const btn = el('button', { id: 'driveBtn', type: 'button', textContent: 'Drive', title: 'Lưu cảnh và file xuất lên thư mục Google Drive' });
  const pop = el('div', { id: 'drivePop', hidden: true });
  const wrap = el('span', { id: 'driveWrap' }, [btn, pop]);
  (document.querySelector('header.topbar') || document.body).append(wrap); // luôn thấy ở cả 3 studio

  const st = el('div', { className: 'st' });
  const sceneIn = el('input', { type: 'text', id: 'driveScene', placeholder: 'Cảnh chưa đặt tên' });
  const clientIn = el('input', { type: 'text', id: 'driveClient', placeholder: 'xxxx.apps.googleusercontent.com', value: get('client') });
  const folderIn = el('input', { type: 'text', id: 'driveFolder', placeholder: 'Dán link thư mục Google Drive', value: get('folder') });
  const setup = el('div', { className: 'setup', style: 'display:grid;gap:7px' }, [
    el('label', {}, ['Client ID (Google Cloud)', clientIn]),
    el('label', {}, ['Thư mục Drive (link)', folderIn])]);
  const connectBtn = el('button', { type: 'button', id: 'driveConnect', textContent: 'Kết nối Google Drive' });
  const saveBtn = el('button', { type: 'button', id: 'driveSaveNow', textContent: 'Lưu ngay' });
  const ckBtn = el('button', { type: 'button', id: 'driveCheckpoint', textContent: 'Lưu bản mốc' });
  const openBtn = el('button', { type: 'button', id: 'driveOpen', textContent: 'Mở cảnh từ Drive' });
  const setupBtn = el('button', { type: 'button', id: 'driveSetupToggle', textContent: 'Cài đặt' });
  const autoChk = el('input', { type: 'checkbox', id: 'driveAuto', checked: get('auto') !== '0' });
  const expChk = el('input', { type: 'checkbox', id: 'driveExports', checked: get('exports') !== '0' });
  const list = el('div', { className: 'list', hidden: true });
  pop.append(st, el('label', {}, ['Tên cảnh (tên file trong mục Cảnh)', sceneIn]), setup,
    el('label', { className: 'chk' }, [autoChk, 'Tự lưu cảnh lên Drive khi có thay đổi']),
    el('label', { className: 'chk' }, [expChk, 'File xuất (video, 3D, AI, kho) cũng lưu lên Drive']),
    el('div', { className: 'row' }, [connectBtn, setupBtn]), el('div', { className: 'row' }, [saveBtn, ckBtn, openBtn]), list);

  const sceneName = () => safeFileName(sceneIn.value || E.project?.sceneName || '');
  const ready = () => !!(get('client') && folderIdFrom(get('folder')));
  const connected = () => !!accessToken && Date.now() < tokenExp;
  const show = (msg, kind = '') => { st.textContent = msg; st.className = 'st' + (kind ? ' ' + kind : ''); };
  const refresh = () => {
    const c = connected();
    btn.classList.toggle('on', c && !lastError); btn.classList.toggle('err', !!lastError);
    btn.textContent = c ? (saving ? 'Drive: đang lưu' : 'Drive: đã nối') : 'Drive';
    connectBtn.textContent = c ? 'Ngắt kết nối' : 'Kết nối Google Drive';
    for (const b of [saveBtn, ckBtn, openBtn]) b.disabled = !c || !E.project;
    setup.hidden = ready() && !setupOpen;
    if (lastError) show(lastError, 'err');
    else if (!ready()) show('Dán Client ID và link thư mục Drive, rồi bấm Kết nối.');
    else if (!c) show('Chưa kết nối. Bấm Kết nối Google Drive để đăng nhập.');
    else show(lastSaved ? 'Đã lưu lên Drive lúc ' + lastSaved + ' · ' + FOLDERS.scene + '/' + sceneName() + '.json' : 'Đã kết nối. Cảnh sẽ lưu vào mục ' + FOLDERS.scene + '.', 'ok');
  };
  let setupOpen = false;
  setupBtn.onclick = () => { setupOpen = !setupOpen; refresh(); };
  btn.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; if (!pop.hidden) { sceneIn.value = E.project?.sceneName || sceneIn.value; refresh(); } btn.blur(); };
  document.addEventListener('pointerdown', e => { if (!pop.hidden && !wrap.contains(e.target)) pop.hidden = true; });
  clientIn.onchange = () => { set('client', clientIn.value.trim()); tokenClient = null; refresh(); };
  folderIn.onchange = () => { const id = folderIdFrom(folderIn.value); if (folderIn.value && !id) { lastError = 'Link thư mục Drive không đúng'; } else { lastError = ''; set('folder', folderIn.value.trim()); drive = null; } refresh(); };
  autoChk.onchange = () => set('auto', autoChk.checked ? '1' : '0');
  expChk.onchange = () => set('exports', expChk.checked ? '1' : '0');
  sceneIn.onchange = () => { const v = sceneIn.value.trim(); if (E.project && (E.project.sceneName || '') !== v) E.mutate?.(p => { if (v) p.sceneName = v; else delete p.sceneName; }, 'Đã đặt tên cảnh: ' + (v || 'chưa đặt tên')); refresh(); };

  // ---- đăng nhập Google (Google Identity Services) ----
  const loadGIS = () => globalThis.google?.accounts?.oauth2 ? Promise.resolve() : new Promise((ok, no) => {
    const s = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onload = () => ok(); s.onerror = () => no(Error('Không tải được thư viện đăng nhập Google (kiểm tra mạng)')); document.head.append(s);
  });
  const requestToken = (prompt) => new Promise(async (ok, no) => {
    try {
      await loadGIS();
      if (!tokenClient) tokenClient = google.accounts.oauth2.initTokenClient({ client_id: get('client'), scope: SCOPE, callback: () => {} });
      tokenClient.callback = r => { if (r.error) { no(Error('Đăng nhập Google không thành công: ' + r.error)); return; } accessToken = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) || 3600) * 1000 - 60000; ok(accessToken); };
      tokenClient.error_callback = r => no(Error(r?.type === 'popup_closed' ? 'Đã đóng cửa sổ đăng nhập Google' : 'Không mở được cửa sổ đăng nhập Google (trình duyệt chặn popup?)'));
      tokenClient.requestAccessToken({ prompt });
    } catch (e) { no(e); }
  });
  const token = async () => {
    if (connected()) return accessToken;
    if (!pendingToken) pendingToken = requestToken('').finally(() => { pendingToken = null; });
    return pendingToken;
  };
  const getDrive = () => drive || (drive = createDrive({ token }));
  const root = () => folderIdFrom(get('folder'));

  connectBtn.onclick = async () => {
    if (connected()) { try { globalThis.google?.accounts?.oauth2?.revoke?.(accessToken, () => {}); } catch {} accessToken = ''; tokenExp = 0; lastError = ''; refresh(); return; }
    if (!ready()) { setupOpen = true; lastError = !get('client') ? 'Thiếu Client ID' : 'Thiếu link thư mục Drive'; refresh(); return; }
    lastError = ''; show('Đang mở cửa sổ đăng nhập Google…');
    try {
      await requestToken('consent');
      for (const k of ['scene', 'kho', 'video', 'd3', 'ai', 'other']) await getDrive().ensureFolder(root(), FOLDERS[k]);
      lastRev = -1; setupOpen = false;
    } catch (e) { lastError = e.message; }
    refresh();
  };

  // ---- lưu cảnh ----
  const sceneBlob = () => new Blob([JSON.stringify(E.project)], { type: 'application/json' });
  const saveScene = async ({ checkpoint = false } = {}) => {
    if (!E.project || !connected()) return;
    saving = true; refresh();
    try {
      const d = getDrive(), name = sceneName();
      if (checkpoint) await d.put(await d.ensurePath(root(), [FOLDERS.scene, FOLDERS.checkpoint]), `${name} ${stamp()}.json`, sceneBlob(), { overwrite: false });
      else { await d.put(await d.ensureFolder(root(), FOLDERS.scene), name + '.json', sceneBlob()); }
      lastSaved = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); lastError = '';
      const s = $('status'); if (s && checkpoint) s.textContent = 'Đã lưu bản mốc lên Drive: ' + FOLDERS.scene + '/' + FOLDERS.checkpoint;
    } catch (e) { lastError = e.status === 401 ? 'Phiên Google hết hạn · bấm Kết nối lại' : e.message; if (e.status === 401) { accessToken = ''; tokenExp = 0; } }
    saving = false; refresh();
  };
  saveBtn.onclick = () => { lastRev = E.revision; saveScene(); };
  ckBtn.onclick = () => saveScene({ checkpoint: true });
  // tự lưu: 8 giây sau thay đổi cuối cùng (không lưu giữa lúc đang kéo / phát / ghi)
  let changedAt = 0;
  setInterval(() => {
    if (!autoChk.checked || !connected() || !E.project || saving) return;
    const rev = E.revision;
    if (rev !== lastRev) { if (!changedAt) changedAt = Date.now(); if (Date.now() - changedAt < 8000 || E.playing || E.unsaved) return; lastRev = rev; changedAt = 0; saveScene(); }
  }, 2000);

  // ---- mở cảnh từ Drive ----
  openBtn.onclick = async () => {
    if (!list.hidden) { list.hidden = true; return; }
    list.hidden = false; list.replaceChildren(el('div', { className: 'st', textContent: 'Đang đọc mục ' + FOLDERS.scene + '…' }));
    try {
      const d = getDrive(), files = (await d.list(await d.ensureFolder(root(), FOLDERS.scene), { folder: false })).filter(f => /\.json$/i.test(f.name));
      list.replaceChildren(...(files.length ? files.map(f => {
        const b = el('button', { type: 'button', title: 'Mở ' + f.name }, [f.name.replace(/\.json$/i, ''), el('small', { textContent: new Date(f.modifiedTime).toLocaleString('vi-VN') })]);
        b.onclick = async () => {
          if (E.unsaved && !confirm('Có chỉnh sửa chưa ghi key. Vẫn mở cảnh khác?')) return;
          try { const p = JSON.parse(await d.read(f.id)); globalThis.ams.load(p); sceneIn.value = p.sceneName || f.name.replace(/\.json$/i, ''); lastRev = E.revision; list.hidden = true; const s = $('status'); if (s) s.textContent = 'Đã mở cảnh từ Drive: ' + f.name; }
          catch (e) { lastError = 'Không mở được ' + f.name + ': ' + e.message; refresh(); }
        };
        return b;
      }) : [el('div', { className: 'st', textContent: 'Mục ' + FOLDERS.scene + ' chưa có cảnh nào.' })]));
    } catch (e) { lastError = e.message; list.hidden = true; refresh(); }
  };

  // ---- file xuất: tải về máy như cũ, đồng thời gửi lên đúng mục trên Drive ----
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const name = this.download, href = this.href;
    if (name && href?.startsWith('blob:') && expChk.checked && connected()) {
      const kind = routeFor(name), scene = kind === 'scene' && /^project/.test(name);
      fetch(href).then(r => r.blob()).then(async blob => {
        const d = getDrive(), dir = await d.ensureFolder(root(), FOLDERS[kind]);
        const fname = kind === 'kho' ? name : scene ? sceneName() + '.json' : `${sceneName()} ${stamp()} ${name}`;
        await d.put(dir, fname, blob, { overwrite: scene || name === 'my-library.json' });
        const s = $('status'); if (s) s.textContent = 'Đã lưu lên Drive: ' + FOLDERS[kind] + '/' + fname;
      }).catch(e => { lastError = 'Lưu ' + name + ' lên Drive lỗi: ' + e.message; refresh(); });
    }
    return origClick.call(this);
  };

  refresh();
  return { refresh, saveScene, get connected() { return connected(); } };
}
