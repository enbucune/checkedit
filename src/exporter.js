// Xuất video chính xác theo từng frame (không phụ thuộc tốc độ máy) bằng WebCodecs qua mediabunny.
import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, QUALITY_VERY_HIGH, canEncodeVideo } from 'mediabunny';

export async function exportVideo({ canvas, width, height, fps, duration, renderAt, onProgress, isCancelled }) {
  let codec = 'avc', format = new Mp4OutputFormat({ fastStart: 'in-memory' }), ext = 'mp4', mime = 'video/mp4';
  if (!(await canEncodeVideo('avc', { width, height }))) {
    codec = 'vp9'; format = new WebMOutputFormat(); ext = 'webm'; mime = 'video/webm';
    if (!(await canEncodeVideo('vp9', { width, height }))) throw new Error('Trình duyệt này không mã hoá được video (cần Chrome/Edge/Safari mới).');
  }
  const output = new Output({ format, target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec, bitrate: QUALITY_VERY_HIGH });
  output.addVideoTrack(source, { frameRate: fps });
  let started = false, completed = false;
  try {
    if (isCancelled?.()) return null;
    await output.start(); started = true;
    const frames = Math.max(1, Math.round(duration * fps));
    for (let i = 0; i < frames; i++) {
      if (isCancelled?.()) return null;
      await renderAt(i / fps);
      if (isCancelled?.()) return null;
      await source.add(i / fps, 1 / fps);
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
