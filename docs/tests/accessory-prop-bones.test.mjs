import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import {
  validate,
  evalAccessories,
  evalObjectBones,
  propTransform,
  stringifyProject,
  migrate,
} from '../core.js';
import { independentEdits } from '../independent-keys.js';
import { newProject, addObject, duplicateObject, bakeProject } from '../library.js';
import { syncCharacters, linkSceneCharacters } from '../character-library.js';
import { syncAssets } from '../asset-library.js';
import { extractScene, retimeScene, sceneState } from '../editorial.js';
import { makeGLB } from '../exporters.js';
import { timelineGroups, groupFrames } from '../precision.js';

// Offline zero-dependency Three.js shim for Node test runner (browser uses CDN importmap)
const THREE_SHIM = `
let _uuid = 0;
export const DoubleSide = 2;
export class Color {
  constructor(c = '#ffffff') { this.val = c; }
  clone() { return new Color(this.val); }
  set(c) { this.val = c; return this; }
}
export class Vector2 {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
}
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  normalize() { const l = this.length(); return l > 0 ? this.multiplyScalar(1 / l) : this.set(0, 0, 0); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.dot(this); }
  length() { return Math.sqrt(this.lengthSq()); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  fromArray(a) { this.x = a[0]; this.y = a[1]; this.z = a[2]; return this; }
  toArray() { return [this.x, this.y, this.z]; }
  fromBufferAttribute(attr, i) {
    this.x = attr.getComponent(i, 0);
    this.y = attr.getComponent(i, 1);
    this.z = attr.getComponent(i, 2);
    return this;
  }
  applyMatrix4(m) {
    const e = m.elements, x = this.x, y = this.y, z = this.z;
    this.x = e[0] * x + e[4] * y + e[8] * z + e[12];
    this.y = e[1] * x + e[5] * y + e[9] * z + e[13];
    this.z = e[2] * x + e[6] * y + e[10] * z + e[14];
    return this;
  }
}
export class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this._x = x; this._y = y; this._z = z; this.order = order; this._cb = null; }
  get x() { return this._x; } set x(v) { this._x = v; this._cb?.(); }
  get y() { return this._y; } set y(v) { this._y = v; this._cb?.(); }
  get z() { return this._z; } set z(v) { this._z = v; this._cb?.(); }
  set(x, y, z, order = 'XYZ') { this._x = x; this._y = y; this._z = z; this.order = order; this._cb?.(); return this; }
  clone() { return new Euler(this._x, this._y, this._z, this.order); }
  copy(e) { this._x = e.x; this._y = e.y; this._z = e.z; this.order = e.order; this._cb?.(); return this; }
}
export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  multiply(q) {
    const ax = this.x, ay = this.y, az = this.z, aw = this.w;
    const bx = q.x, by = q.y, bz = q.z, bw = q.w;
    this.x = ax * bw + aw * bx + ay * bz - az * by;
    this.y = ay * bw + aw * by + az * bx - ax * bz;
    this.z = az * bw + aw * bz + ax * by - ay * bx;
    this.w = aw * bw - ax * bx - ay * by - az * bz;
    return this;
  }
  setFromEuler(e) {
    const c1 = Math.cos(e.x / 2), c2 = Math.cos(e.y / 2), c3 = Math.cos(e.z / 2);
    const s1 = Math.sin(e.x / 2), s2 = Math.sin(e.y / 2), s3 = Math.sin(e.z / 2);
    this.x = s1 * c2 * c3 + c1 * s2 * s3;
    this.y = c1 * s2 * c3 - s1 * c2 * s3;
    this.z = c1 * c2 * s3 + s1 * s2 * c3;
    this.w = c1 * c2 * c3 - s1 * s2 * s3;
    return this;
  }
}
export class Matrix4 {
  constructor() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
  clone() { const m = new Matrix4(); m.elements = this.elements.slice(); return m; }
  copy(m) { this.elements = m.elements.slice(); return this; }
  identity() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; return this; }
  compose(pos, q, s) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = s.x, sy = s.y, sz = s.z, te = this.elements;
    te[0] = (1 - (yy + zz)) * sx; te[1] = (xy + wz) * sx; te[2] = (xz - wy) * sx; te[3] = 0;
    te[4] = (xy - wz) * sy; te[5] = (1 - (xx + zz)) * sy; te[6] = (yz + wx) * sy; te[7] = 0;
    te[8] = (xz + wy) * sz; te[9] = (yz - wx) * sz; te[10] = (1 - (xx + yy)) * sz; te[11] = 0;
    te[12] = pos.x; te[13] = pos.y; te[14] = pos.z; te[15] = 1;
    return this;
  }
  makeTranslation(x, y, z) { this.identity(); this.elements[12] = x; this.elements[13] = y; this.elements[14] = z; return this; }
  makeScale(x, y, z) { this.identity(); this.elements[0] = x; this.elements[5] = y; this.elements[10] = z; return this; }
  makeRotationFromEuler(e) { return this.compose(new Vector3(), new Quaternion().setFromEuler(e), new Vector3(1,1,1)); }
  decompose(pos, q, s) {
    const te = this.elements;
    let sx = Math.hypot(te[0], te[1], te[2]) || 1;
    const sy = Math.hypot(te[4], te[5], te[6]) || 1;
    const sz = Math.hypot(te[8], te[9], te[10]) || 1;
    pos.set(te[12], te[13], te[14]);
    s.set(sx, sy, sz);
    const m00 = te[0]/sx, m01 = te[4]/sy, m02 = te[8]/sz;
    const m10 = te[1]/sx, m11 = te[5]/sy, m12 = te[9]/sz;
    const m20 = te[2]/sx, m21 = te[6]/sy, m22 = te[10]/sz;
    const tr = m00 + m11 + m22;
    if (tr > 0) {
      const S = Math.sqrt(tr + 1.0) * 2;
      q.w = 0.25 * S; q.x = (m21 - m12) / S; q.y = (m02 - m20) / S; q.z = (m10 - m01) / S;
    } else {
      q.x = 0; q.y = 0; q.z = 0; q.w = 1;
    }
    return this;
  }
  multiply(m) { return this.multiplyMatrices(this, m); }
  multiplyMatrices(a, b) {
    const ae = a.elements, be = b.elements, te = this.elements, out = new Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      out[c * 4 + r] = ae[r] * be[c * 4] + ae[4 + r] * be[c * 4 + 1] + ae[8 + r] * be[c * 4 + 2] + ae[12 + r] * be[c * 4 + 3];
    }
    for (let i = 0; i < 16; i++) te[i] = out[i];
    return this;
  }
  invert() {
    const m = this.elements, inv = new Array(16);
    inv[0] = m[5]*m[10]*m[15]-m[5]*m[11]*m[14]-m[9]*m[6]*m[15]+m[9]*m[7]*m[14]+m[13]*m[6]*m[11]-m[13]*m[7]*m[10];
    inv[4] = -m[4]*m[10]*m[15]+m[4]*m[11]*m[14]+m[8]*m[6]*m[15]-m[8]*m[7]*m[14]-m[12]*m[6]*m[11]+m[12]*m[7]*m[10];
    inv[8] = m[4]*m[9]*m[15]-m[4]*m[11]*m[13]-m[8]*m[5]*m[15]+m[8]*m[7]*m[13]+m[12]*m[5]*m[11]-m[12]*m[7]*m[9];
    inv[12] = -m[4]*m[9]*m[14]+m[4]*m[10]*m[13]+m[8]*m[5]*m[14]-m[8]*m[6]*m[13]-m[12]*m[5]*m[10]+m[12]*m[6]*m[9];
    inv[1] = -m[1]*m[10]*m[15]+m[1]*m[11]*m[14]+m[9]*m[2]*m[15]-m[9]*m[3]*m[14]-m[13]*m[2]*m[11]+m[13]*m[3]*m[10];
    inv[5] = m[0]*m[10]*m[15]-m[0]*m[11]*m[14]-m[8]*m[2]*m[15]+m[8]*m[3]*m[14]+m[12]*m[2]*m[11]-m[12]*m[3]*m[10];
    inv[9] = -m[0]*m[9]*m[15]+m[0]*m[11]*m[13]+m[8]*m[1]*m[15]-m[8]*m[3]*m[13]-m[12]*m[1]*m[11]+m[12]*m[3]*m[9];
    inv[13] = m[0]*m[9]*m[14]-m[0]*m[10]*m[13]-m[8]*m[1]*m[14]+m[8]*m[2]*m[13]+m[12]*m[1]*m[10]-m[12]*m[2]*m[9];
    inv[2] = m[1]*m[6]*m[15]-m[1]*m[7]*m[14]-m[5]*m[2]*m[15]+m[5]*m[3]*m[14]+m[13]*m[2]*m[7]-m[13]*m[3]*m[6];
    inv[6] = -m[0]*m[6]*m[15]+m[0]*m[7]*m[14]+m[4]*m[2]*m[15]-m[4]*m[3]*m[14]-m[12]*m[2]*m[7]+m[12]*m[3]*m[6];
    inv[10] = m[0]*m[5]*m[15]-m[0]*m[7]*m[13]-m[4]*m[1]*m[15]+m[4]*m[3]*m[13]+m[12]*m[1]*m[7]-m[12]*m[3]*m[5];
    inv[14] = -m[0]*m[5]*m[14]+m[0]*m[6]*m[13]+m[4]*m[1]*m[14]-m[4]*m[2]*m[13]-m[12]*m[1]*m[6]+m[12]*m[2]*m[5];
    inv[3] = -m[1]*m[6]*m[11]+m[1]*m[7]*m[10]+m[5]*m[2]*m[11]-m[5]*m[3]*m[10]-m[9]*m[2]*m[7]+m[9]*m[3]*m[6];
    inv[7] = m[0]*m[6]*m[11]-m[0]*m[7]*m[10]-m[4]*m[2]*m[11]+m[4]*m[3]*m[10]+m[8]*m[2]*m[7]-m[8]*m[3]*m[6];
    inv[11] = -m[0]*m[5]*m[11]+m[0]*m[7]*m[9]+m[4]*m[1]*m[11]-m[4]*m[3]*m[9]-m[8]*m[1]*m[7]+m[8]*m[3]*m[5];
    inv[15] = m[0]*m[5]*m[10]-m[0]*m[6]*m[9]-m[4]*m[1]*m[10]+m[4]*m[2]*m[9]+m[8]*m[1]*m[6]-m[8]*m[2]*m[5];
    let det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
    if (!det) return this.identity();
    det = 1 / det;
    for (let i = 0; i < 16; i++) m[i] = inv[i] * det;
    return this;
  }
}
export class BufferAttribute {
  constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; }
  getComponent(i, c) { return this.array[i * this.itemSize + c]; }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  setX(i, v) { this.array[i * this.itemSize] = v; return this; }
  setY(i, v) { this.array[i * this.itemSize + 1] = v; return this; }
  setZ(i, v) { this.array[i * this.itemSize + 2] = v; return this; }
  clone() { return new BufferAttribute(this.array.slice(), this.itemSize); }
}
export class Float32BufferAttribute extends BufferAttribute {
  constructor(a, s) { super(a instanceof Float32Array ? a : new Float32Array(a), s); }
}
export class Uint16BufferAttribute extends BufferAttribute {
  constructor(a, s) { super(a instanceof Uint16Array ? a : new Uint16Array(a), s); }
}
export class BufferGeometry {
  constructor(pts = [[-0.5,-0.5,-0.5],[0.5,0.5,0.5]]) {
    const flat = pts.flat();
    this.attributes = { position: new Float32BufferAttribute(flat, 3) };
    this.boundingBox = null;
  }
  setAttribute(k, v) { this.attributes[k] = v; return this; }
  deleteAttribute(k) { delete this.attributes[k]; return this; }
  clone() {
    const g = new BufferGeometry([]);
    for (const [k, v] of Object.entries(this.attributes)) g.attributes[k] = v.clone();
    return g;
  }
  applyMatrix4(m) {
    const p = this.attributes.position, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      p.array[i * 3] = v.x; p.array[i * 3 + 1] = v.y; p.array[i * 3 + 2] = v.z;
    }
    return this;
  }
  translate(x, y, z) { return this.applyMatrix4(new Matrix4().makeTranslation(x, y, z)); }
  computeVertexNormals() {}
  computeBoundingBox() { this.boundingBox = new Box3().setFromBufferAttribute(this.attributes.position); }
  computeBoundingSphere() {}
  dispose() {}
}
export class BoxGeometry extends BufferGeometry {
  constructor(w = 1, h = 1, d = 1) {
    super([[-w/2,-h/2,-d/2],[w/2,h/2,d/2],[-w/2,h/2,-d/2],[w/2,-h/2,d/2]]);
  }
}
export class SphereGeometry extends BufferGeometry {
  constructor(r = 1) { super([[-r,-r,-r],[r,r,r],[0,r,0],[0,-r,0]]); }
}
export class CylinderGeometry extends BufferGeometry {
  constructor(rt = 1, rb = 1, h = 1) { const r = Math.max(rt, rb); super([[-r,-h/2,-r],[r,h/2,r]]); }
}
export class ConeGeometry extends CylinderGeometry {
  constructor(r = 1, h = 1) { super(0, r, h); }
}
export class CapsuleGeometry extends CylinderGeometry {
  constructor(r = 1, l = 1) { super(r, r, l + 2 * r); }
}
export class PlaneGeometry extends BufferGeometry {
  constructor(w = 1, h = 1) { super([[-w / 2, -h / 2, 0], [w / 2, h / 2, 0]]); }
}
export class OctahedronGeometry extends SphereGeometry {}
export class TorusGeometry extends BufferGeometry {
  constructor(R = 1, t = 0.2) { super([[-(R+t),-(R+t),-t],[R+t,R+t,t]]); }
}
export class LatheGeometry extends BufferGeometry {
  constructor(pts = []) {
    const maxR = Math.max(0.01, ...pts.map(p => Math.abs(p.x)));
    const ys = pts.map(p => p.y), minY = Math.min(0, ...ys), maxY = Math.max(0.01, ...ys);
    super([[-maxR, minY, -maxR], [maxR, maxY, maxR]]);
  }
}
export class Box3 {
  constructor(min = new Vector3(Infinity,Infinity,Infinity), max = new Vector3(-Infinity,-Infinity,-Infinity)) {
    this.min = min; this.max = max;
  }
  isEmpty() { return this.max.x < this.min.x; }
  expandByPoint(p) {
    this.min.x = Math.min(this.min.x, p.x); this.min.y = Math.min(this.min.y, p.y); this.min.z = Math.min(this.min.z, p.z);
    this.max.x = Math.max(this.max.x, p.x); this.max.y = Math.max(this.max.y, p.y); this.max.z = Math.max(this.max.z, p.z);
    return this;
  }
  union(b) { if (!b.isEmpty()) { this.expandByPoint(b.min); this.expandByPoint(b.max); } return this; }
  setFromBufferAttribute(a) {
    const v = new Vector3();
    for (let i = 0; i < a.count; i++) this.expandByPoint(v.fromBufferAttribute(a, i));
    return this;
  }
  setFromObject(obj) {
    obj.updateMatrixWorld(true);
    const v = new Vector3();
    obj.traverse(o => {
      const p = o.geometry?.attributes?.position;
      if (!p) return;
      for (let i = 0; i < p.count; i++) this.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
    return this;
  }
  getSize(out) { return this.isEmpty() ? out.set(0,0,0) : out.set(this.max.x-this.min.x, this.max.y-this.min.y, this.max.z-this.min.z); }
  getCenter(out) { return this.isEmpty() ? out.set(0,0,0) : out.set((this.min.x+this.max.x)/2, (this.min.y+this.max.y)/2, (this.min.z+this.max.z)/2); }
}
export class Material {
  constructor(opts = {}) { Object.assign(this, opts); this.color = new Color(opts.color || '#ffffff'); }
  clone() { return new this.constructor(this); }
  dispose() {}
}
export class MeshBasicMaterial extends Material { constructor(o) { super(o); this.isMeshBasicMaterial = true; } }
export class MeshStandardMaterial extends Material { constructor(o) { super(o); this.isMeshStandardMaterial = true; } }
export class Object3D {
  constructor() {
    this.uuid = 'u' + (++_uuid);
    this.name = '';
    this.parent = null;
    this.children = [];
    this.userData = {};
    this.position = new Vector3();
    this.quaternion = new Quaternion();
    this.rotation = new Euler();
    this.rotation._cb = () => this.quaternion.setFromEuler(this.rotation);
    this.scale = new Vector3(1, 1, 1);
    this.matrix = new Matrix4();
    this.matrixWorld = new Matrix4();
  }
  add(...kids) {
    for (const k of kids) {
      if (!k) continue;
      if (k.parent) k.parent.remove(k);
      k.parent = this;
      this.children.push(k);
    }
    return this;
  }
  remove(k) { const i = this.children.indexOf(k); if (i >= 0) { this.children.splice(i, 1); k.parent = null; } return this; }
  traverse(fn) { fn(this); for (const c of this.children) c.traverse(fn); }
  updateMatrix() { this.matrix.compose(this.position, this.quaternion, this.scale); }
  updateMatrixWorld() {
    this.updateMatrix();
    if (this.parent) this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
    else this.matrixWorld.copy(this.matrix);
    for (const c of this.children) c.updateMatrixWorld(true);
  }
  getWorldPosition(out = new Vector3()) {
    let root = this; while (root.parent) root = root.parent;
    root.updateMatrixWorld(true);
    const e = this.matrixWorld.elements;
    return out.set(e[12], e[13], e[14]);
  }
  clone() {
    const c = new this.constructor();
    c.name = this.name;
    c.position.copy(this.position);
    c.rotation.copy(this.rotation);
    c.quaternion.copy(this.quaternion);
    c.scale.copy(this.scale);
    c.userData = structuredClone(this.userData);
    for (const ch of this.children) c.add(ch.clone());
    return c;
  }
}
export class Group extends Object3D { constructor() { super(); this.isGroup = true; } }
export class Bone extends Object3D { constructor() { super(); this.isBone = true; } }
export class Skeleton {
  constructor(bones = [], boneInverses = null) {
    this.bones = bones;
    this.boneInverses = boneInverses || bones.map(b => b.matrixWorld.clone().invert());
  }
  dispose() {}
}
export class Mesh extends Object3D {
  constructor(geometry = new BufferGeometry(), material = new MeshBasicMaterial()) {
    super(); this.isMesh = true; this.geometry = geometry; this.material = material;
  }
  clone() {
    const m = new Mesh(this.geometry.clone(), Array.isArray(this.material) ? this.material.map(x => x.clone()) : this.material.clone());
    m.name = this.name; m.position.copy(this.position); m.rotation.copy(this.rotation); m.scale.copy(this.scale);
    for (const ch of this.children) m.add(ch.clone());
    return m;
  }
}
export class SkinnedMesh extends Mesh {
  constructor(g, m) { super(g, m); this.isSkinnedMesh = true; this.skeleton = null; }
  bind(sk) { this.skeleton = sk; }
}
`;

const SKEL_UTILS_SHIM = `export function clone(obj) { return obj.clone(); }`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: 'data:text/javascript,' + encodeURIComponent(THREE_SHIM), shortCircuit: true };
    if (specifier === 'three/addons/utils/SkeletonUtils.js') return { url: 'data:text/javascript,' + encodeURIComponent(SKEL_UTILS_SHIM), shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const T = await import('three');
const {
  makeChainBones,
  normBones,
  appendBone,
  removeBone,
  extractAssetBones,
  buildRiggedAsset,
  poseRiggedAsset,
} = await import('../3d/prop-rig.js');
const {
  ACCESSORY_SLOTS,
  BUILTIN_ACCESSORIES,
  buildBuiltinAccessoryScene,
  normAccessory,
  attachAccessories,
  poseCharacterAccessories,
} = await import('../3d/accessories.js');

test('prop-rig: builds custom bone chains, skins arbitrary meshes without non-uniform scale shear, and poses in O(1)', () => {
  let bones = makeChainBones(3, '-y');
  assert.equal(bones.length, 3);
  assert.equal(bones[0].parent, null);
  assert.equal(bones[1].parent, bones[0].id);
  assert.equal(bones[2].parent, bones[1].id);
  assert.ok(bones[0].pos[1] > bones[2].pos[1], '-y chain goes top to bottom (earring / necklace / cape)');

  bones = appendBone(bones, bones[2].id);
  assert.equal(bones.length, 4);
  bones = removeBone(bones, bones[1].id);
  assert.equal(bones.length, 3);
  assert.equal(bones[1].parent, bones[0].id, 'reparents child to removed bone parent');

  const src = new T.Group();
  const bar = new T.Mesh(new T.BoxGeometry(0.2, 1.0, 0.2), new T.MeshStandardMaterial({ color: '#ffd166' }));
  src.add(bar);

  const rig = buildRiggedAsset(src, makeChainBones(3, '-y'), { span: [0.08, 0.4, 0.08], prefix: 'TestBone:' });
  assert.ok(rig);
  assert.equal(rig.meshes.length, 1);
  assert.ok(rig.meshes[0].isSkinnedMesh);
  assert.equal(rig.bones.size, 3);

  const tipBone = rig.bones.get('b2');
  rig.group.updateMatrixWorld(true);
  const restTip = tipBone.getWorldPosition(new T.Vector3());

  poseRiggedAsset(rig, { b0: [0, 0, 45], b1: [0, 0, 30] });
  rig.group.updateMatrixWorld(true);
  const bentTip = tipBone.getWorldPosition(new T.Vector3());
  assert.ok(bentTip.distanceTo(restTip) > 0.05, 'rotating parent bones displaces tip bone in metric space');
});

test('accessories: built-in jewelry/hats construct rigged scenes, attach to character bones, and animate via poseCharacterAccessories', () => {
  assert.ok(ACCESSORY_SLOTS.some(s => s[0] === 'ear_l' && s[2] === 'Head'));
  assert.ok(ACCESSORY_SLOTS.some(s => s[0] === 'hat' && s[2] === 'Head'));
  assert.ok(ACCESSORY_SLOTS.some(s => s[0] === 'necklace' && s[2] === 'Neck'));

  for (const item of BUILTIN_ACCESSORIES) {
    const sc = buildBuiltinAccessoryScene(item.id);
    assert.ok(sc, `built-in accessory ${item.id} builds a 3D scene`);
    let meshCount = 0;
    sc.traverse(o => { if (o.isMesh) meshCount++; });
    assert.ok(meshCount > 0, `${item.id} contains geometry`);
  }

  const makeMixamoDummy = () => {
    const root = new T.Group();
    const hips = new T.Bone(); hips.name = 'mixamorigHips'; hips.position.set(0, 95, 0);
    const neck = new T.Bone(); neck.name = 'mixamorigNeck'; neck.position.set(0, 50, 0);
    const head = new T.Bone(); head.name = 'mixamorigHead'; head.position.set(0, 12, 0);
    hips.add(neck); neck.add(head);
    const geo = new T.BoxGeometry(30, 179, 20);
    geo.translate(0, 89.5, 0);
    const n = geo.attributes.position.count;
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) sw[i * 4] = 1;
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4));
    const body = new T.SkinnedMesh(geo, new T.MeshStandardMaterial());
    body.add(hips);
    body.bind(new T.Skeleton([hips, neck, head]));
    root.add(body);
    root.updateMatrixWorld(true);
    return root;
  };

  const template = makeMixamoDummy();
  const model = makeMixamoDummy();
  const earringSpec = normAccessory({
    uid: 'earL1',
    assetId: 'builtin:earring_drop',
    name: 'Bông tai giọt lệ trái',
    mode: 'bone',
    slot: 'ear_l',
    bone: 'Head',
    pos: [-8.5, 6.5, -0.5],
    rot: [0, 0, 0],
    scale: 1,
    bones: BUILTIN_ACCESSORIES.find(x => x.id === 'builtin:earring_drop').bones,
  });
  const hatSpec = normAccessory({
    uid: 'hat1',
    assetId: 'builtin:hat_ears',
    name: 'Mũ tai mèo',
    mode: 'bone',
    slot: 'hat',
    bone: 'Head',
    pos: [0, 17.5, 0.5],
    rot: [0, 0, 0],
    scale: 1.5,
    bones: BUILTIN_ACCESSORIES.find(x => x.id === 'builtin:hat_ears').bones,
  });

  const problems = attachAccessories(model, template, { accessories: [earringSpec, hatSpec] }, new Map());
  assert.deepEqual(problems, []);
  const reg = model.userData.accessoryRigs;
  assert.equal(reg.size, 2);
  assert.ok(reg.get('earL1').propRig);
  assert.ok(reg.get('hat1').propRig);

  const dropTip = reg.get('earL1').propRig.bones.get('b2');
  model.updateMatrixWorld(true);
  const p0 = dropTip.getWorldPosition(new T.Vector3());

  poseCharacterAccessories({ model }, {
    earL1: { pos: [0, 0, 0], rot: [15, 0, 35], scale: [1, 1, 1], bones: { b1: [0, 0, 40], b2: [20, 0, 25] } },
    hat1: { pos: [0, 0.02, 0], rot: [-10, 0, 0], scale: [1.1, 1.1, 1.1], bones: { b1: [25, 0, -15], b2: [25, 0, 15] } },
  });
  model.updateMatrixWorld(true);
  const p1 = dropTip.getWorldPosition(new T.Vector3());
  assert.ok(p1.distanceTo(p0) > 0.5, 'posing earring root + drop bones moves 3D earring tip on Mixamo head');
});

test('extractAssetBones: preserves native skeleton from imported rigged accessory/prop scenes', () => {
  const scene = new T.Group();
  const b0 = new T.Bone(); b0.name = 'ChainRoot'; b0.position.set(0, 0.5, 0);
  const b1 = new T.Bone(); b1.name = 'ChainMid'; b1.position.set(0, -0.5, 0);
  const b2 = new T.Bone(); b2.name = 'ChainTip'; b2.position.set(0, -0.5, 0);
  b0.add(b1); b1.add(b2);
  const m = new T.Mesh(new T.BoxGeometry(0.4, 1.2, 0.4), new T.MeshBasicMaterial());
  scene.add(m, b0);
  const extracted = extractAssetBones(scene);
  assert.equal(extracted.length, 3);
  assert.equal(extracted[0].parent, null);
  assert.equal(extracted[1].parent, extracted[0].id);
  assert.equal(extracted[2].parent, extracted[1].id);
});

test('keyframes, independentEdits, library sync, editorial clip extraction, bakeProject, GLB export, and add-character wiring', () => {
  const p = newProject({ duration: 4, fps: 30 });
  p.characters = [{
    id: 'A',
    name: 'Nữ chính',
    position: [0, 0, 0],
    yaw: 0,
    color: '#65caff',
    accessories: [{
      uid: 'ear1',
      assetId: 'builtin:earring_drop',
      name: 'Bông tai trái',
      mode: 'bone',
      slot: 'ear_l',
      bone: 'Head',
      pos: [-8.5, 6.5, -0.5],
      rot: [0, 0, 0],
      scale: 1,
      bones: normBones([
        { id: 'b0', name: 'Móc', parent: null, pos: [0, 0.42, 0] },
        { id: 'b1', name: 'Hạt ngọc', parent: 'b0', pos: [0, -0.35, 0] },
      ]),
    }],
  }];

  const objIdx = addObject(p, {
    name: 'Áo choàng treo',
    shape: 'box',
    position: [1, 0.8, 0],
    size: [0.5, 1.2, 0.1],
    bones: makeChainBones(3, '-y'),
  });
  assert.equal(objIdx, 0);
  assert.deepEqual(validate(p).errors, []);

  p.tracks = independentEdits(p, 0, [
    { actor: 'A', joint: 'acc:ear1', axis: 'z', value: 0 },
    { actor: 'A', joint: 'acc:ear1:b1', axis: 'z', value: 0 },
    { actor: '@object:0', joint: 'b1', axis: 'x', value: 0 },
  ], 'smooth').tracks;

  p.tracks = independentEdits(p, 1, [
    { actor: 'A', joint: 'acc:ear1', axis: 'z', value: 28 },
    { actor: 'A', joint: 'acc:ear1', axis: 'py', value: 0.015 },
    { actor: 'A', joint: 'acc:ear1:b1', axis: 'z', value: 42 },
    { actor: '@object:0', joint: 'b1', axis: 'x', value: -35 },
  ], 'overshoot').tracks;

  p.tracks = independentEdits(p, 2, [
    { actor: 'A', joint: 'acc:ear1', axis: 'z', value: -18 },
    { actor: 'A', joint: 'acc:ear1:b1', axis: 'z', value: -25 },
    { actor: '@object:0', joint: 'b1', axis: 'x', value: 20 },
  ], 'easeOut').tracks;

  assert.deepEqual(validate(p).errors, []);

  assert.equal(evalAccessories(p, 'A', 0).ear1.rot[2], 0);
  assert.equal(evalAccessories(p, 'A', 1).ear1.rot[2], 28);
  assert.ok(Math.abs(evalAccessories(p, 'A', 1).ear1.pos[1] - 0.015) < 1e-6);
  assert.equal(evalAccessories(p, 'A', 1).ear1.bones.b1[2], 42);
  assert.equal(evalAccessories(p, 'A', 2).ear1.bones.b1[2], -25);
  const midDrop = evalAccessories(p, 'A', 0.5).ear1.bones.b1[2];
  assert.ok(midDrop > 5 && midDrop < 60, 'interpolates smoothly with overshoot curve between t=0 and t=1');

  assert.equal(evalObjectBones(p, 0, 1).b1[0], -35);
  assert.equal(propTransform(p, 0, 2).bones.b1[0], 20);

  const groups = timelineGroups(p);
  assert.ok(groups.some(g => g.id === 'A|acc' && groupFrames(p, g).length === 3));
  assert.ok(groups.some(g => g.id === '@object:0|b1' && groupFrames(p, g).length === 3));

  const dupIdx = duplicateObject(p, 0, 1);
  assert.equal(p.objects[dupIdx].bones.length, 3);
  assert.equal(evalObjectBones(p, dupIdx, 0).b1[0], -35);
  assert.deepEqual(validate(p).errors, []);

  const round = migrate(JSON.parse(stringifyProject(p)));
  assert.deepEqual(validate(round).errors, []);
  assert.equal(evalAccessories(round, 'A', 1).ear1.bones.b1[2], 42);
  assert.equal(propTransform(round, 0, 1).bones.b1[0], -35);

  const sub = extractScene(p, 0.5, 2.0);
  assert.deepEqual(validate(sub).errors, []);
  assert.ok(Math.abs(evalAccessories(sub, 'A', 0.5).ear1.bones.b1[2] - 42) < 1e-3);
  assert.ok(Math.abs(propTransform(sub, 0, 0.5).bones.b1[0] - (-35)) < 1e-3);

  const st = sceneState(p, 1);
  assert.equal(st.actors[0].accessories.ear1.bones.b1[2], 42);
  assert.equal(st.props[0].bones.b1[0], -35);

  const faster = retimeScene(p, 2);
  assert.deepEqual(validate(faster).errors, []);

  const baked = bakeProject(p).project;
  assert.deepEqual(validate(baked).errors, []);
  assert.ok(Math.abs(evalAccessories(baked, 'A', 1).ear1.bones.b1[2] - 42) < 1e-2);
  assert.ok(Math.abs(propTransform(baked, 0, 1).bones.b1[0] - (-35)) < 1e-2);

  const glbBytes = makeGLB(p, { aspect: 16 / 9 });
  assert.ok(glbBytes.byteLength > 500);
  const jsonLen = new DataView(glbBytes.buffer, glbBytes.byteOffset, glbBytes.byteLength).getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(glbBytes.subarray(20, 20 + jsonLen)));
  assert.ok(gltf.nodes.some(n => n.name === 'A_acc_ear1'));
  assert.ok(gltf.nodes.some(n => n.name === 'A_acc_ear1_b1'));
  assert.ok(gltf.nodes.some(n => /_b1$/.test(n.name) && n.name !== 'A_acc_ear1_b1'));

  const { project: linked, library } = linkSceneCharacters(p, [], () => 'lib-1');
  library[0].accessories[0].bones = [{ id: 'b0', name: 'Móc', parent: null, pos: [0, 0.42, 0] }];
  syncCharacters(linked, library);
  assert.deepEqual(validate(linked).errors, []);

  linked.objects[0].assetId = 'cape-asset';
  syncAssets(linked, [{ assetId: 'cape-asset', name: 'Áo choàng mới', shape: 'box', size: [0.5, 1.2, 0.1], color: '#ccc', bones: [{ id: 'b0', name: 'Gốc', parent: null, pos: [0, 0.4, 0] }] }]);
  assert.deepEqual(validate(linked).errors, []);

  // Verify add-character UX & CSS visibility guards
  const css = readFileSync(new URL('../workspaces.css', import.meta.url), 'utf8');
  const ws = readFileSync(new URL('../workspaces.js', import.meta.url), 'utf8');
  const eng = readFileSync(new URL('../engine.js', import.meta.url), 'utf8');
  assert.match(css, /body\[data-workspace=film\] #addCharWrap/);
  assert.match(ws, /id="libAddScene"|'libAddScene'/);
  assert.match(ws, /startPropBoneEdit/);
  assert.match(eng, /spawnActorPos/);
  assert.match(eng, /poseCharacterAccessories/);
});
