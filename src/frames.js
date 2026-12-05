// Lịch khung khi xuất video: khung i bắt đầu ở i/fps; khung cuối ngắn lại để tổng thời lượng đúng bằng cảnh.
// RC21.18 · trước đây số khung = round(duration·fps): cảnh 1,01 s ở 30 fps chỉ ra video 1,00 s (hụt thời lượng).
export function frameSchedule(duration, fps) {
  const n = Math.max(1, Math.ceil(duration * fps - 1e-6)), out = [];
  for (let i = 0; i < n; i++) { const t = i / fps; out.push({ t, dur: Math.min(1 / fps, duration - t) }); }
  return out;
}
// Đạo cụ cần dựng lại khi đổi tên / mô tả / màu / hình mẫu (kiếm, rìu…) hoặc số lượng.
// RC21.18 · trước đây không so hình mẫu nên đổi hộp thành kiếm vẫn hiện hộp cũ.
export const propSignature = objects => JSON.stringify((objects || []).map(o => [o.name, o.desc, o.color, o.shape || null]));
