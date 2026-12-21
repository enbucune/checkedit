import { defineConfig } from 'vite';

// Đường dẫn tương đối để chạy trong thư mục con của GitHub Pages.
export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: { world: 'index.html', orc: 'orc.html', throne:'throne.html' } } },
});
