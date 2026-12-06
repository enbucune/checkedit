import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { routeFor, folderIdFrom, safeFileName, createDrive, FOLDERS } from '../drive-sync.js';
import { validate, migrate } from '../core.js';

test('RC21.67 · file xuất vào đúng mục', () => {
  assert.equal(routeFor('project.json'), 'scene');
  assert.equal(routeFor('project-v011.json'), 'scene');
  assert.equal(routeFor('ai-studio-kho-20261206-1200.zip'), 'kho');
  assert.equal(routeFor('my-library.json'), 'kho');
  assert.equal(routeFor('preview.mp4'), 'video');
  assert.equal(routeFor('preview.webm'), 'video');
  assert.equal(routeFor('control-videos.zip'), 'video');
  assert.equal(routeFor('flow-pack.zip'), 'video');
  assert.equal(routeFor('scene.glb'), 'd3');
  assert.equal(routeFor('bvh.zip'), 'd3');
  assert.equal(routeFor('Nam.bvh'), 'd3');
  assert.equal(routeFor('prompt.txt'), 'ai');
  assert.equal(routeFor('ai-brief.json'), 'ai');
  assert.equal(routeFor('storyboard-ai.zip'), 'ai');
  assert.equal(routeFor('motion-report.json'), 'other');
  assert.deepEqual(Object.values(FOLDERS), ['Cảnh', 'Bản lưu', 'Kho', 'Video', '3D', 'AI', 'Khác']);
});

test('RC21.67 · đọc link thư mục Drive, tên file an toàn', () => {
  assert.equal(folderIdFrom('https://drive.google.com/drive/folders/10sORasN75MKENgYZ4koy97Y-SY9PwMR8?usp=sharing'), '10sORasN75MKENgYZ4koy97Y-SY9PwMR8');
  assert.equal(folderIdFrom('10sORasN75MKENgYZ4koy97Y-SY9PwMR8'), '10sORasN75MKENgYZ4koy97Y-SY9PwMR8');
  assert.equal(folderIdFrom('xin chào'), null);
  assert.equal(safeFileName('Cảnh 1/đánh nhau: "a"'), 'Cảnh 1 đánh nhau a');
  assert.equal(safeFileName(''), 'Cảnh chưa đặt tên');
});

function fakeDrive() {
  const files = [{ id: 'root', name: 'ai studio', mimeType: 'application/vnd.google-apps.folder', parents: [] }], calls = [];
  let n = 0;
  const parse = s => Object.fromEntries([...s.matchAll(/(\w+)=\'((?:[^'\\]|\\.)*)\'/g)].map(m => [m[1], m[2].replace(/\\(.)/g, '$1')]));
  const f = async (url, opt = {}) => {
    calls.push({ url, method: opt.method || 'GET', auth: opt.headers?.Authorization });
    const u = new URL(url), json = o => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o), headers: new Map() });
    if (u.pathname === '/drive/v3/files' && (opt.method || 'GET') === 'GET') {
      const qq = u.searchParams.get('q'), parent = /'([^']+)' in parents/.exec(qq)[1], { name } = parse(qq.replace(/'[^']+' in parents/, ''));
      const folder = /mimeType='/.test(qq) ? true : /mimeType!=/.test(qq) ? false : null;
      return json({ files: files.filter(x => x.parents.includes(parent) && (name == null || x.name === name) && (folder == null || (x.mimeType === 'application/vnd.google-apps.folder') === folder)) });
    }
    if (u.pathname === '/drive/v3/files' && opt.method === 'POST') { const m = JSON.parse(opt.body); const x = { id: 'f' + ++n, ...m }; files.push(x); return json({ id: x.id }); }
    if (u.pathname.startsWith('/upload/drive/v3/files')) {
      const body = await opt.body.text(), meta = JSON.parse(/\r\n\r\n(\{.*?\})\r\n/s.exec(body)[1]), content = body.split('\r\n\r\n')[2].replace(/\r\n--ams\w+--$/, '');
      const id = u.pathname.split('/')[5];
      if (id) { const x = files.find(x => x.id === id); x.content = content; return json({ id }); }
      const x = { id: 'f' + ++n, ...meta, content }; files.push(x); return json({ id: x.id });
    }
    if (/\/drive\/v3\/files\/\w+$/.test(u.pathname) && u.searchParams.get('alt') === 'media') { const x = files.find(x => x.id === u.pathname.split('/').pop()); return { ok: true, status: 200, text: async () => x.content }; }
    return { ok: false, status: 404, json: async () => ({ error: { message: 'không có' } }) };
  };
  return { files, calls, fetch: f };
}

test('RC21.67 · tạo mục con một lần, ghi đè file cùng tên, đọc lại được', async () => {
  const fake = fakeDrive(), d = createDrive({ fetch: fake.fetch, token: async () => 'tok' });
  const scene = await d.ensureFolder('root', 'Cảnh');
  assert.equal(await d.ensureFolder('root', 'Cảnh'), scene, 'không tạo trùng mục');
  const ck = await d.ensurePath('root', ['Cảnh', 'Bản lưu']);
  assert.equal(fake.files.filter(x => x.name === 'Cảnh').length, 1);
  assert.equal(fake.files.find(x => x.id === ck).parents[0], scene);
  await d.put(scene, 'Cảnh 1.json', new Blob(['{"a":1}'], { type: 'application/json' }));
  await d.put(scene, 'Cảnh 1.json', new Blob(['{"a":2}'], { type: 'application/json' }));
  const saved = fake.files.filter(x => x.name === 'Cảnh 1.json');
  assert.equal(saved.length, 1, 'lưu lại thì ghi đè, không đẻ thêm file');
  assert.equal(await d.read(saved[0].id), '{"a":2}');
  await d.put(ck, 'Cảnh 1 mốc.json', new Blob(['x']), { overwrite: false });
  await d.put(ck, 'Cảnh 1 mốc.json', new Blob(['y']), { overwrite: false });
  assert.equal(fake.files.filter(x => x.parents.includes(ck)).length, 2, 'bản mốc không ghi đè');
  assert.ok(fake.calls.every(c => c.auth === 'Bearer tok'));
  // một Drive mới (mở lại studio) tìm thấy mục cũ chứ không tạo thêm
  const d2 = createDrive({ fetch: fake.fetch, token: async () => 'tok' });
  assert.equal(await d2.ensureFolder('root', 'Cảnh'), scene);
});

test('RC21.67 · lỗi Drive báo rõ, mục lỗi không bị nhớ', async () => {
  let fail = true;
  const d = createDrive({ fetch: async () => fail ? { ok: false, status: 403, json: async () => ({ error: { message: 'insufficient permissions' } }) } : { ok: true, json: async () => ({ files: [{ id: 'x' }] }) }, token: async () => 't' });
  await assert.rejects(d.ensureFolder('root', 'Kho'), /403: insufficient permissions/);
  fail = false;
  assert.equal(await d.ensureFolder('root', 'Kho'), 'x');
});

test('RC21.67 · không có Client ID / link thư mục trong mã nguồn, nút Drive được nạp', () => {
  const src = readFileSync(new URL('../drive-sync.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\d+-[a-z0-9]+\.apps\.googleusercontent\.com/);
  assert.doesNotMatch(src, /10sORasN75MKENgYZ4koy97Y/);
  for (const f of ['index.html', 'index-webgpu.html']) assert.match(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /"\.\/drive-sync\.js":"\.\/drive-sync\.js\?v=/);
  assert.match(readFileSync(new URL('../edit-ui.js', import.meta.url), 'utf8'), /import\("\.\/drive-sync\.js"\)\.then\(m => m\.installDriveUI\(E\)\)/);
  assert.match(readFileSync(new URL('../engine.js', import.meta.url), 'utf8'), /get revision\(\)\{return revision\}/);
});

test('RC21.67 · tên cảnh nằm trong project, không làm hỏng kiểm tra dữ liệu', () => {
  const p = migrate({ schemaVersion: 1, fps: 30, duration: 2, characters: [], tracks: [], sceneName: 'Cảnh đánh nhau' });
  assert.equal(p.sceneName, 'Cảnh đánh nhau');
  assert.equal(validate(p).errors.length, 0);
});
