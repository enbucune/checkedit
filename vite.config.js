import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

// Thư mục AI Motion Studio. Đổi bằng biến môi trường AMS_DIR nếu bạn chuyển thư mục.
const AMS_DIR = path.resolve(process.env.AMS_DIR || '/Users/meochan/Downloads/ai-motion-studio');

// Liệt kê và phục vụ các cảnh .json của ams (chỉ đọc, chỉ trong AMS_DIR).
function amsScenes() {
  const isScene = f => f.endsWith('.json') && !/-v011|ai-brief|schema|commands|package/.test(f);
  return {
    name: 'ams-scenes',
    configureServer(server) {
      server.middlewares.use('/ams/list', (req, res) => {
        const out = [];
        for (const dir of ['', 'scenes']) {
          const abs = path.join(AMS_DIR, dir);
          if (!fs.existsSync(abs)) continue;
          for (const f of fs.readdirSync(abs)) if (isScene(f) && fs.statSync(path.join(abs, f), { throwIfNoEntry: false })?.isFile()) out.push(dir ? `${dir}/${f}` : f);
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(out));
      });
      server.middlewares.use('/ams/file', (req, res) => {
        const rel = new URL(req.url, 'http://x').searchParams.get('path') || '';
        const abs = path.resolve(AMS_DIR, rel);
        if (!abs.startsWith(AMS_DIR + path.sep) || !abs.endsWith('.json') || !fs.existsSync(abs)) {
          res.statusCode = 404; res.end('not found'); return;
        }
        try {
          const root = fs.realpathSync(AMS_DIR), file = fs.realpathSync(abs);
          if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) { res.statusCode = 404; res.end('not found'); return; }
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(fs.readFileSync(file));
        } catch { res.statusCode = 404; res.end('not found'); }
      });
    },
  };
}

// Khi build để đặt trong thư mục previs/ của trang ams: KHÔNG đóng gói core.js mà dùng chính
// core.js của trang (previs/assets/x.js → ../../core.js), để hai bên luôn cùng một phiên bản.
export default defineConfig(({ command }) => ({
  base: './',
  resolve: { alias: command === 'serve' ? { '@ams': AMS_DIR } : {} },
  build: {
    rollupOptions: {
      external: id => id.startsWith('@ams/'),
      output: { paths: id => (id.startsWith('@ams/') ? '../../' + id.slice(5) : id) },
    },
  },
  server: { port: 5180, fs: { allow: [AMS_DIR, path.resolve('.')] } },
  plugins: [amsScenes()],
}));
