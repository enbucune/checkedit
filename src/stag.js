import * as THREE from 'three';
import { heightAt } from './world.js';
import { instancedMaterial } from './models.js';

const parts = ['stagBody', 'stagHead', 'stagUpper', 'stagShin', 'stagHoof'];
const offsets = [0, .5, .25, .75];
const down = new THREE.Vector3(0, -1, 0);
const { smoothstep } = THREE.MathUtils;

export class StagHerd {
  constructor(group, assets, capacity, terrain = heightAt) {
    this.meshes = [];
    this.terrain = terrain;
    if (!parts.every(key => assets[key])) return;
    const material = instancedMaterial({ roofLines: false });
    for (const key of parts) {
      const mesh = new THREE.InstancedMesh(assets[key], material, capacity * (this.meshes.length < 2 ? 1 : 4));
      mesh.name = key;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.count = 0;
      group.add(mesh);
      this.meshes.push(mesh);
    }
    this.feet = offsets.map(() => new THREE.Vector3());
    this.body = new THREE.Matrix4();
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
    this.rotation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.hip = new THREE.Vector3();
    this.knee = new THREE.Vector3();
    this.axis = new THREE.Vector3();
  }

  begin() {
    for (const m of this.meshes) m.count = 0;
  }

  end() {
    for (const m of this.meshes) {
      m.visible = m.count > 0;
      if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }

  emit(index, matrix) {
    const mesh = this.meshes[index];
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, this.color);
  }

  segment(index, start, end, s) {
    const axis = this.axis.subVectors(end, start);
    this.scale.set(s, axis.length() / .18, s);
    this.rotation.setFromUnitVectors(down, axis.normalize());
    this.emit(index, this.matrix.compose(start, this.rotation, this.scale));
  }

  put(cam, a, angle, speed, color) {
    const mesh = this.meshes[0];
    if (!mesh || mesh.count >= mesh.instanceMatrix.count) return false;
    const { r, s } = a, dir = Math.sign(a.w);
    const x = a.x + r * Math.cos(angle), z = a.z + r * Math.sin(angle);
    if ((x-cam.x)**2 + (z-cam.z)**2 > 32**2 || Math.abs(cam.y-this.terrain(x,z)) > 32) return false;
    const dx = -Math.sin(angle)*dir, dz = Math.cos(angle)*dir;
    const yaw = Math.atan2(-dz, dx);
    const stride = .35*s*dir/r, travel = angle/stride;
    const { feet, body, matrix, hip, knee } = this;
    this.color.set(color);
    let ground = 0, rise = 0;
    for (let i = 0; i < 4; i++) {
      // Giữ cố định điểm tiếp đất trong 60% chu kỳ, sau đó nhấc và đưa chân tới.
      const cycle = travel + offsets[i], step = Math.floor(cycle);
      const u = smoothstep(cycle-step, .6, 1);
      const theta = (step-offsets[i]+.3+u)*stride;
      const fx = (i < 2 ? .15 : -.15)*s, fz = (i%2 ? .068 : -.068)*s;
      const radius = r-dir*fz;
      const px = a.x + Math.cos(theta)*radius - Math.sin(theta)*dir*fx;
      const pz = a.z + Math.sin(theta)*radius + Math.cos(theta)*dir*fx;
      const y = this.terrain(px,pz);
      ground += y;
      rise += i < 2 ? y : -y;
      const foot = feet[i].set(px,y+.057*s*Math.sin(Math.PI*u),pz);
      this.emit(4, matrix.makeRotationY(yaw + angle-theta).scale(this.scale.setScalar(s)).setPosition(foot));
      foot.y += .03*s;
    }
    const pitch = Math.atan2(rise, .6*s);
    const y = ground/4 + s*(.012 + .005*Math.sin(travel*4*Math.PI));
    body.makeRotationY(yaw).multiply(matrix.makeRotationZ(pitch)).scale(this.scale.setScalar(s)).setPosition(x,y,z);
    this.emit(0, body);
    const graze = 1-smoothstep(speed,.16,.65);
    hip.set(.15,.38,0).applyMatrix4(body);
    matrix.makeRotationZ(-1.85*graze + .045*Math.sin(travel*6.28+a.p));
    this.emit(1, matrix.premultiply(body).setPosition(hip));
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      hip.set(front ? .15 : -.15,.344,i%2 ? .068 : -.068).applyMatrix4(body);
      const foot = feet[i];
      // Hai đoạn chân bằng nhau, khớp gập theo hướng di chuyển.
      const bend = Math.sqrt(Math.max(0,(.18*s)**2-hip.distanceToSquared(foot)/4)) * (front ? -1 : 1);
      const along = (foot.x-hip.x)*dx + (foot.z-hip.z)*dz;
      const vertical = hip.y-foot.y;
      this.axis.set(dx*vertical,along,dz*vertical).normalize();
      knee.lerpVectors(hip,foot,.5).addScaledVector(this.axis,bend);
      this.segment(2,hip,knee,s);
      this.segment(3,knee,foot,s);
    }
    return true;
  }
}
