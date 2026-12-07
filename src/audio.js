// Âm thanh tổng hợp bằng Web Audio: gió, sóng, mưa, thác, chim, dế, sấm. Không cần tệp âm thanh.
import { heightAt } from './world.js';

export class Soundscape {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.timer = 0;
    this.nextChirp = 1;
    this.nextCricket = 1;
  }

  build() {
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    // một đoạn nhiễu nâu và nhiễu trắng lặp lại
    const make = (brown) => {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = brown ? last * 3.5 : w * 0.5;
      }
      return buf;
    };
    this.white = make(false);
    this.brown = make(true);
    const layer = (buffer, type, freq, q = 0.7) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.master);
      src.start(0, Math.random() * 3);
      return { gain: gain.gain, freq: filter.frequency };
    };
    this.wind = layer(this.brown, 'bandpass', 420, 0.5);
    this.waves = layer(this.brown, 'lowpass', 700);
    this.rain = layer(this.white, 'highpass', 1400);
    this.fall = layer(this.white, 'lowpass', 1100);
  }

  async toggle() {
    if (!this.ctx) this.build();
    this.enabled = !this.enabled;
    if (this.enabled) await this.ctx.resume();
    this.master.gain.setTargetAtTime(this.enabled ? 0.5 : 0, this.ctx.currentTime, 0.2);
    return this.enabled;
  }

  tone(from, to, start, dur, vol, type = 'sine') {
    const { ctx } = this;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, start);
    o.frequency.exponentialRampToValueAtTime(to, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  thunder(distance) {
    if (!this.enabled) return;
    const { ctx } = this;
    const t = ctx.currentTime + Math.min(2.5, distance / 220); // tiếng đến sau tia chớp
    const src = ctx.createBufferSource();
    src.buffer = this.brown;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(2.2 * Math.max(0.25, 1 - distance / 600), t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 3.8);
  }

  update(camera, dt, { rain, storm, night, falls }) {
    if (!this.enabled) return;
    this.timer -= dt;
    const now = this.ctx.currentTime;
    const p = camera.position;
    const alt = p.y - Math.max(heightAt(p.x, p.z), 0);
    const low = Math.max(0, 1 - alt / 90);
    if (this.timer <= 0) {
      this.timer = 0.25;
      let sea = 0;
      for (const r of [0, 25, 60]) {
        for (let a = 0; a < (r ? 8 : 1); a++) {
          if (heightAt(p.x + Math.cos(a * 0.785) * r, p.z + Math.sin(a * 0.785) * r) < -0.3) sea += r === 0 ? 3 : r === 25 ? 0.5 : 0.25;
        }
      }
      let near = 1e9;
      for (const f of falls) near = Math.min(near, Math.hypot(f.end[0] - p.x, f.end[1] - p.y, f.end[2] - p.z));
      const set = (param, v) => param.setTargetAtTime(v, now, 0.4);
      set(this.wind.gain, 0.12 + Math.min(0.55, alt / 500) + storm * 0.55);
      set(this.wind.freq, 300 + Math.min(500, alt) + storm * 300 + Math.sin(now * 0.4) * 80);
      set(this.waves.gain, Math.min(1, sea / 4) * low * (0.5 + 0.2 * Math.sin(now * 0.9)));
      set(this.rain.gain, rain * 0.45 * (alt < 200 ? 1 : 0.15));
      set(this.fall.gain, Math.max(0, 1 - near / 60) * 0.5);
      this.overSea = sea > 3;
    }
    const quiet = rain < 0.2 && low > 0.3 && !this.overSea;
    this.nextChirp -= dt;
    if (this.nextChirp <= 0) {
      this.nextChirp = 0.6 + Math.random() * 3;
      if (quiet && night < 0.4) {
        const f = 2200 + Math.random() * 2000;
        const n = 2 + ((Math.random() * 4) | 0);
        for (let i = 0; i < n; i++) this.tone(f, f * (1.15 + Math.random() * 0.35), now + i * 0.11, 0.08, 0.06 * low);
      }
    }
    this.nextCricket -= dt;
    if (this.nextCricket <= 0) {
      this.nextCricket = 0.35 + Math.random() * 0.5;
      if (quiet && night > 0.6) for (let i = 0; i < 4; i++) this.tone(4300, 4250, now + i * 0.05, 0.03, 0.035 * low, 'triangle');
    }
  }
}
