// Điều khiển bay: kéo chuột/chạm để nhìn, phím để bay, chuyến bay tự động, dịch chuyển mượt.
import * as THREE from 'three';
import { world, heightAt, srcToWorld } from './world.js';

// Khoảng rỗng khoét trong địa hình (hầm, đại sảnh trong núi): mỗi hàm nhận vị trí camera,
// trả { floor, ceil } (toạ độ thế giới) nếu camera đang ở trong, để không bị đẩy lên trên mặt núi.
export const carvedSpaces = [];
const carvedAt = (pos) => {
  for (const f of carvedSpaces) {
    const r = f(pos);
    if (r) return r;
  }
  return null;
};

export class FlyControls {
  constructor(camera, dom) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = -0.5;
    this.velocity = new THREE.Vector3();
    this.keys = new Set();
    this.speedMul = 1;
    this.speed = 0;
    this.jump = null;
    this.tour = null;
    this.touchForward = 0;
    this.bounds = null; // trong hang: hàm giữ camera trong lòng hang
    this.onUserInput = () => {};

    const pointers = new Map();
    let pinch = 0;
    dom.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      dom.setPointerCapture(e.pointerId);
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) {
        pinch = 0;
        this.touchForward = 0;
      }
    };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      const locked = document.pointerLockElement === dom;
      if (!prev && !locked) return;
      let dx = e.movementX, dy = e.movementY;
      if (!locked) {
        dx = e.clientX - prev[0];
        dy = e.clientY - prev[1];
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
      }
      if (pointers.size === 2) {
        // hai ngón: mở ra để bay tới, chụm lại để lùi
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.touchForward = THREE.MathUtils.clamp((d - pinch) / 80, -1, 1);
        else pinch = d;
        this.stopAuto();
        return;
      }
      if (dx || dy) this.stopAuto();
      this.yaw -= dx * 0.0032;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0032, -1.5, 1.5);
    });
    dom.addEventListener('dblclick', () => dom.requestPointerLock?.());
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.speedMul = THREE.MathUtils.clamp(this.speedMul * Math.exp(-e.deltaY * 0.0012), 0.1, 10);
        this.onUserInput();
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.metaKey) return;
      this.keys.add(e.code);
      if (/^(Key[WASDQEC]|Arrow|Space)/.test(e.code)) {
        e.preventDefault();
        this.stopAuto();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  stopAuto() {
    this.jump = null;
    this.tour = null;
  }

  place(x, y, z, yaw, pitch) {
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.velocity.set(0, 0, 0);
    this.apply();
  }

  // bay mượt tới một điểm, nhìn xuống mục tiêu
  flyTo(tx, tz, height = 38, distance = 62, yaw = this.yaw) {
    const ground = Math.max(heightAt(tx, tz), 0);
    const to = new THREE.Vector3(tx + Math.sin(yaw) * distance, ground + height, tz + Math.cos(yaw) * distance);
    const from = this.camera.position.clone();
    const dist = from.distanceTo(to);
    let dyaw = yaw - this.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    this.tour = null;
    this.jump = {
      t: 0,
      dur: THREE.MathUtils.clamp(dist / 900, 1.2, 4),
      from,
      to,
      lift: Math.min(dist * 0.22, 600),
      yaw0: this.yaw,
      dyaw,
      pitch0: this.pitch,
      pitch1: -Math.atan2(height - 3, distance),
    };
  }

  startTour() {
    const names = ['雲城', '盛州', '砂州', '藍城', '石州', '陽州', '中州'];
    const pts = [this.camera.position.clone()];
    for (const n of names) {
      const c = (world.meta.allCities ?? world.meta.cities).find((k) => k.name === n);
      const [x, z] = srcToWorld(c.x, c.y);
      pts.push(new THREE.Vector3(x - 20, Math.max(heightAt(x, z), 0) + 42, z + 70));
    }
    // thêm các đoạn lướt qua dãy núi tuyết
    const [mx, mz] = srcToWorld(470, 600);
    pts.splice(6, 0, new THREE.Vector3(mx, 190, mz));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.jump = null;
    this.tour = { curve, len: curve.getLength(), s: 0 };
  }

  apply() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt) {
    const cam = this.camera.position;
    const before = cam.clone();
    const ground = Math.max(heightAt(cam.x, cam.z), 0);
    if (this.jump) {
      const j = this.jump;
      j.t = Math.min(1, j.t + dt / j.dur);
      const k = j.t * j.t * (3 - 2 * j.t);
      cam.lerpVectors(j.from, j.to, k);
      cam.y += Math.sin(Math.PI * k) * j.lift;
      this.yaw = j.yaw0 + j.dyaw * k;
      this.pitch = j.pitch0 + (j.pitch1 - j.pitch0) * k - Math.sin(Math.PI * k) * 0.25;
      if (j.t >= 1) this.jump = null;
    } else if (this.tour) {
      const t = this.tour;
      t.s = Math.min(t.len, t.s + dt * 85);
      const u = t.s / t.len;
      const p = t.curve.getPointAt(u);
      const ahead = t.curve.getPointAt(Math.min(1, u + 140 / t.len));
      p.y = Math.max(p.y, heightAt(p.x, p.z) + 20);
      cam.lerp(p, Math.min(1, dt * 2.5));
      const dir = ahead.sub(cam);
      if (dir.lengthSq() > 25) {
        let d = Math.atan2(-dir.x, -dir.z) - this.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.yaw += d * Math.min(1, dt * 1.2);
        this.pitch += (-0.3 - this.pitch) * Math.min(1, dt);
      }
      if (u >= 1) this.tour = null;
    } else {
      const k = this.keys;
      const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + this.touchForward;
      const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const vert = (k.has('KeyE') || k.has('Space') ? 1 : 0) - (k.has('KeyQ') || k.has('KeyC') ? 1 : 0);
      const boost = k.has('ShiftLeft') || k.has('ShiftRight') ? 4 : 1;
      // càng cao bay càng nhanh
      const speed = this.bounds ? 11 * this.speedMul * Math.min(boost, 2.5) : THREE.MathUtils.clamp(10 + (cam.y - ground) * 0.9, 10, 900) * this.speedMul * boost;
      const cp = Math.cos(this.pitch);
      const f = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
      const r = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const target = f.multiplyScalar(fwd).addScaledVector(r, side);
      target.y += vert;
      if (target.lengthSq() > 1) target.normalize();
      target.multiplyScalar(speed);
      this.velocity.lerp(target, 1 - Math.exp(-dt * 5));
      cam.addScaledVector(this.velocity, dt);
    }
    if (this.bounds) {
      this.bounds(cam);
      this.speed = dt > 0 ? before.distanceTo(cam) / dt : 0;
      this.apply();
      return;
    }
    cam.x = THREE.MathUtils.clamp(cam.x, world.originX - world.sizeX, world.originX + world.sizeX);
    cam.z = THREE.MathUtils.clamp(cam.z, world.originZ - world.sizeZ, world.originZ + world.sizeZ);
    const carved = carvedAt(cam);
    if (carved) cam.y = THREE.MathUtils.clamp(cam.y, carved.floor + 1.2, carved.ceil - 0.6);
    else cam.y = THREE.MathUtils.clamp(cam.y, Math.max(heightAt(cam.x, cam.z), 0) + 1.6, Math.max(4200, world.sizeZ, world.sizeX / this.camera.aspect) * 1.1);
    this.speed = dt > 0 ? before.distanceTo(cam) / dt : 0;
    this.apply();
  }
}
