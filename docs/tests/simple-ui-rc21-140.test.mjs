// RC21.140 · Giao diện gọn: không mất công cụ nào, thông báo đúng loại, lối tắt nối đúng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {toastKind} from '../simple-ui.js';
const src=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('thông báo: việc vừa làm có nút Hoàn tác, lời nhắc hiện vàng, trạng thái thường thì không làm phiền',()=>{
 for(const t of ['Tay trái tại 1.67s: đã dời 47.7 cm · Ctrl+Z để hoàn tác','Đã xoá 3 mốc · Có thể hoàn tác','＋ Đi bộ · A · 0.00–2.97s (Space để xem, J/L nhảy key)','✓ Key độc lập tại 0.70s · các key FK khác giữ nguyên (Ctrl+Z hoàn tác)'])assert.equal(toastKind(t),'undo',t);
 for(const t of ['Bấm chọn nhân vật trước','Chọn vùng ≥ 2 mốc','Kéo đầu phát vào một đoạn đi hoặc chạy của nhân vật này trước, rồi đặt hướng nhìn','Lối đi quá ngắn · vẽ dài hơn một chút','Đoạn này đã sửa key bằng tay · mở tab Chuyển động'])assert.equal(toastKind(t),'warn',t);
 for(const t of ['','Chế độ: Xoay khớp / vật thể','1.23s · frame 37 (lăn chuột: từng frame, Shift: 10)','Đã chọn A / R_wrist · chuyển sang Xoay (2)','◆ Key 3/12 · 1.40s'])assert.equal(toastKind(t),null,t);
});
test('mọi tên nhóm được đổi / thu gọn đều có thật trong app, và chỉ ẩn chứ không gỡ',()=>{
 const ui=src('simple-ui.js'),files=fs.readdirSync(new URL('../',import.meta.url)).filter(f=>/\.js$|^index\.html$/.test(f)&&f!=='simple-ui.js'),all=files.map(src).join('\n').replaceAll('&amp;','&');
 const pats=[...ui.slice(ui.indexOf('const GROUPS'),ui.indexOf('function panel')).matchAll(/\[\/\^([^/]+?)\$?\/,/g)].map(m=>m[1]);assert.ok(pats.length>=20,pats.length+' nhóm');assert.deepEqual(pats.filter(t=>!all.includes(t)),[]);
 assert.ok(!/\.remove\(\)/.test(ui),'không gỡ phần tử nào khỏi giao diện');assert.match(ui,/sxOld/);
});
test('nạp sau cùng, nút trên khung 3D nối đúng chỗ, bảng phím tắt có hướng dẫn mới',()=>{
 const h=src('index.html');assert.match(h,/import\('\.\/motion-trail-ui\.js\?v=[^']+'\)\)(\.then\(\(\)=>import\('\.\/clips-ui\.js\?v=[^']+'\)\))?(\.then\(\(\)=>import\('\.\/holds-ui\.js\?v=[^']+'\)\))?\.then\(\(\)=>import\('\.\/simple-ui\.js\?v=/);assert.match(src('path-walk-ui.js'),/__amsPathUI = \{ start/);assert.match(h,/Phóng to \/ thu nhỏ timeline/);assert.match(h,/nút Vẽ lối đi/);
});
