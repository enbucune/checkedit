// Nhãn địa danh, bảng thông tin, bản đồ nhỏ.
import * as THREE from 'three';
import { world, heightAt, regionAt, uvAt, srcToWorld, H_SCALE, KM_PER_UNIT } from './world.js';

const $ = (id) => document.getElementById(id);
const vn = (n, d = 0) => n.toLocaleString('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: d });

export class Labels {
  constructor(sites, onPick) {
    this.root = $('labels');
    this.items = [];
    const add = (text, cls, pos, range, pick, wide = false) => {
      const el = document.createElement('div');
      el.className = `label ${cls}`;
      el.textContent = text;
      if (pick) el.addEventListener('click', pick);
      this.root.appendChild(el);
      this.items.push({ el, pos, range, wide });
    };
    for (const s of sites) {
      const capital = s.kind === 'capital';
      add((capital ? '★ ' : '○ ') + s.name, capital ? 'capital' : 'city', new THREE.Vector3(s.wx, s.wy + (capital ? 14 : 7), s.wz), capital ? [0, 2200] : [0, 750], () => onPick(s));
    }
    // tên quốc gia đặt đúng chỗ như trên bản đồ
    const regionSpots = { 1: [375, 285], 2: [745, 232], 3: [1128, 262], 4: [292, 495], 5: [695, 445], 6: [1147, 535], 7: [725, 718], 8: [1570, 455] };
    for (const r of world.meta.regions) {
      const capital = world.meta.allCities.find(c => c.region === r.id && c.kind === 'capital');
      const anchor = regionSpots[r.id] ?? (capital && [capital.x, capital.y - 43]);
      if (!anchor) continue;
      const [x, z] = srcToWorld(...anchor);
      add(r.name, 'region', new THREE.Vector3(x, 60, z), [350, 1e9], null, true);
    }
    for (const s of world.meta.seas) {
      const [x, z] = srcToWorld(s.x, s.y);
      add(s.name, 'sea', new THREE.Vector3(x, 4, z), [250, 1e9], null, true);
    }
    this.visible = true;
    this.v = new THREE.Vector3();
  }

  // nhãn cho đền chùa, quân sự, hang động
  addPlaces(places, onPick) {
    const style = { temple: '☸ ', fort: '⚔ ', cave: '◓ ', race: '✦ ', eco: '❀ ', wonder: '✧ ' };
    for (const [kind, list] of Object.entries(places)) {
      for (const s of list) {
        const el = document.createElement('div');
        el.className = `label city ${kind}`;
        el.textContent = style[kind] + s.name + (s.race ? ` · ${s.race}` : '');
        el.addEventListener('click', () => onPick(s));
        this.root.appendChild(el);
        this.items.push({ el, pos: new THREE.Vector3(s.wx, s.wy + 7, s.wz), range: [14, 520], wide: false });
      }
    }
  }

  toggle() {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? '' : 'none';
  }

  update(camera) {
    if (!this.visible) return;
    const w = window.innerWidth, h = window.innerHeight;
    for (const it of this.items) {
      const d = camera.position.distanceTo(it.pos);
      this.v.copy(it.pos).project(camera);
      let show = this.v.z < 1 && this.v.z > -1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05 && d > it.range[0] && d < it.range[1];
      // bay thấp thì chỉ hiện tên vùng ở gần, tránh chồng chữ phía chân trời
      if (it.wide && d > 900 + camera.position.y * 4) show = false;
      // ẩn nhãn bị núi che
      if (show && d < 3200) {
        for (let i = 1; i < 40 && show; i++) {
          const t = i / 41;
          const x = camera.position.x + (it.pos.x - camera.position.x) * t;
          const y = camera.position.y + (it.pos.y - camera.position.y) * t;
          const z = camera.position.z + (it.pos.z - camera.position.z) * t;
          if (heightAt(x, z) > y + 2) show = false;
        }
      }
      it.el.style.display = show ? '' : 'none';
      if (show) it.el.style.transform = `translate(-50%,-100%) translate(${(this.v.x * 0.5 + 0.5) * w}px,${(-this.v.y * 0.5 + 0.5) * h}px)`;
    }
  }
}

export class Hud {
  constructor(sites) {
    this.sites = sites;
    this.timer = 0;
    this.frames = 0;
    this.last = performance.now();
  }

  update(camera, controls) {
    this.frames++;
    const now = performance.now();
    if (now - this.last < 250) return;
    const fps = (this.frames * 1000) / (now - this.last);
    this.frames = 0;
    this.last = now;
    const p = camera.position;
    const region = regionAt(p.x, p.z);
    const ground = heightAt(p.x, p.z);
    let best = null, bd = Infinity;
    for (const s of this.sites) {
      const d = Math.hypot(s.wx - p.x, s.wz - p.z);
      if (d < bd) [best, bd] = [s, d];
    }
    $('place').textContent = region ? region.name : 'Biển khơi';
    $('near').textContent = bd * KM_PER_UNIT < 60 ? `Đang ở ${best.name}` : `Gần ${best.name} · ${vn(bd * KM_PER_UNIT)} km`;
    $('alt').textContent = `${vn(p.y / H_SCALE / 1000, 1)} km`;
    $('ground').textContent = ground > 0 ? `${vn(ground / H_SCALE)} m` : 'mặt biển';
    $('speed').textContent = `${vn(controls.speed * KM_PER_UNIT)} km/s`;
    $('fps').textContent = `${vn(fps)} fps`;
  }
}

export class Minimap {
  constructor(onPick) {
    this.box = $('minimap');
    this.box.style.maxWidth = `calc((100vh - 120px) * ${world.meta.srcWidth / world.meta.srcHeight})`;
    this.marker = $('marker');
    this.img = this.box.querySelector('img');
    this.img.addEventListener('click', (e) => {
      const r = this.img.getBoundingClientRect();
      const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
      onPick(world.originX + (u - 0.5) * world.sizeX, world.originZ + (v - 0.5) * world.sizeZ);
    });
    $('expand').addEventListener('click', () => this.toggle());
  }

  toggle() {
    this.box.classList.toggle('big');
  }

  update(camera, yaw) {
    const [u, v] = uvAt(camera.position.x, camera.position.z);
    this.marker.style.left = `${THREE.MathUtils.clamp(u, 0, 1) * 100}%`;
    this.marker.style.top = `${THREE.MathUtils.clamp(v, 0, 1) * 100}%`;
    this.marker.style.transform = `translate(-50%,-50%) rotate(${-yaw}rad)`;
  }
}
