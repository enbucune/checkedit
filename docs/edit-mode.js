// Chế độ tự đổi khi chọn khớp (Animation Studio). RC21.124: đang ở IK thì GIỮ IK cho mọi khớp —
// trước đây chọn vai / xương đòn / háng / ngón… (từ panel, timeline, thanh vai, chấm đầu ngón chân) làm công cụ tự nhảy sang Xoay.
// Đang Xoay: chọn cổ tay / cổ chân thì sang IK (trừ khi anh đã tự chọn Xoay cho loại khớp đó).
export const kindOf = n => n.replace(/^[LR]_/, '');
export function wantMode(s, cur, override = new Map()) {
  if (!s || s.kind !== 'joint' || /^acc:/.test(s.name)) return null;
  if (cur === 'ik') return null; // IK là lựa chọn của người dùng: không tự đổi sang Xoay
  const k = kindOf(s.name);
  if (override.has(k)) return override.get(k);
  if (/^(wrist|ankle)$/.test(k)) return 'ik';
  return 'rotate';
}
