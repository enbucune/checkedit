// Xuất video chính xác theo từng frame (không phụ thuộc tốc độ máy) bằng WebCodecs qua mediabunny.
import { frameSchedule } from './frames.js';
import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, QUALITY_VERY_HIGH, canEncodeVideo } from 'mediabunny';

export async function exportVideo({ canvas, width, height, fps, duration, renderAt, onProgress, isCancelled }) {
  let codec = 'avc', format = new Mp4OutputFormat({ fastStart: 'in-memory' }), ext = 'mp4', mime = 'video/mp4';
  if (!(await canEncodeVideo('avc', { width, height }))) {
    codec = 'vp9'; format = new WebMOutputFormat(); ext = 'webm'; mime = 'video/webm';
    if (!(await canEncodeVideo('vp9', { width, height }))) throw new Error('Trình duyệt này không mã hoá được video (cần Chrome/Edge/Safari mới).');
  }
  const output = new Output({ format, target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec, bitrate: QUALITY_VERY_HIGH });
  // frameRate làm mediabunny làm tròn mọi thời lượng về lưới khung: chỉ đặt khi cảnh tròn khung,
  // không thì khung cuối ngắn (ví dụ 0,01 s của cảnh 1,01 s) bị làm tròn mất.
  const aligned = Math.abs(duration * fps - Math.round(duration * fps)) < 1e-6;
  output.addVideoTrack(source, aligned ? { frameRate: fps } : {});
  let started = false, completed = false;
  try {
    if (isCancelled?.()) return null;
    await output.start(); started = true;
    const sched = frameSchedule(duration, fps), frames = sched.length;
    for (let i = 0; i < frames; i++) {
      if (isCancelled?.()) return null;
      await renderAt(sched[i].t);
      if (isCancelled?.()) return null;
      await source.add(sched[i].t, sched[i].dur);
      onProgress?.((i + 1) / frames);
      // Let the browser process the cancel button and paint progress.
      if (i % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (isCancelled?.()) return null;
    await output.finalize(); completed = true;
    return { blob: new Blob([output.target.buffer], { type: mime }), ext, codec };
  } finally {
    if (started && !completed) { try { await output.cancel(); } catch {} }
  }
}
