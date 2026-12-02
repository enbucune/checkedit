// Lưu model đã nhập (file .glb/.fbx gốc) trong IndexedDB của trình duyệt để mở lại trang vẫn còn.
// localStorage quá nhỏ cho file model (vài MB), nên dùng IndexedDB.
const DB = 'previs-models', STORE = 'models';

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'name' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((res, rej) => {
      const tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(req?.result);
      tx.onerror = tx.onabort = () => rej(tx.error);
    });
  } finally { db.close(); }
}

/** Lưu (hoặc ghi đè) một model: { name, kind: 'glb'|'fbx', blob }. */
export const saveModel = (name, kind, blob) => run('readwrite', s => s.put({ name, kind, blob, saved: Date.now() }));
/** Mọi model đã lưu, cũ trước mới sau. */
export const listModels = async () => ((await run('readonly', s => s.getAll())) || []).sort((a, b) => a.saved - b.saved);
export const deleteModel = name => run('readwrite', s => s.delete(name));

// Nhân vật nào dùng model nào (id nhân vật → tên model). Nhỏ nên để trong localStorage.
const ASSIGN_KEY = 'previs.assign';
export function loadAssignments() {
  try { return JSON.parse(localStorage.getItem(ASSIGN_KEY) || '{}'); } catch { return {}; }
}
export function saveAssignments(map) {
  try { localStorage.setItem(ASSIGN_KEY, JSON.stringify(Object.fromEntries(map))); } catch {}
}
