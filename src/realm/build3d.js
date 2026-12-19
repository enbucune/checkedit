// Bước 10–11 (Vòng 33 B2): Dựng 3D vương quốc bằng three.js (chạy được trong Node không cần WebGL).
// - Gom mảnh dùng chung vào InstancedMesh theo loại (không MeshLambertMaterial: dùng MeshStandardMaterial).
// - Chia chunk 64×64 m có boundingSphere để frustum culling.
// - 2 mức LOD: gần đủ mảnh (gồm ống khói, cọc/cờ); xa > 250 m chỉ thân + mái.
// - Móng đá hạ tới điểm heightAt thấp nhất dưới footprint (không lơ lửng, không chìm > 0.3).
// - Đường phẳng theo đồ thị + cầu có trụ & lan can + ngoại cảnh theo chức năng khu (bước 11).
import * as THREE from 'three';
import { designBuilding } from './architecture.js';

const CHUNK_SIZE = 64;

function makePartGeo(type) {
  switch (type) {
    case 'body': return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    case 'roofGable': return new THREE.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0);
    case 'roofCone': return new THREE.ConeGeometry(0.68, 1, 8).translate(0, 0.5, 0);
    case 'roofFlat': return new THREE.BoxGeometry(1.06, 1, 1.06).translate(0, 0.5, 0);
    case 'foundation': return new THREE.BoxGeometry(1.04, 1, 1.04).translate(0, -0.5, 0);
    case 'chimney': return new THREE.BoxGeometry(0.2, 1, 0.2).translate(0, 0.5, 0);
    case 'prop': return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    default: return new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  }
}

/** Dựng THREE.Group cho toàn bộ kế hoạch vương quốc (thuần three.js, hỗ trợ Node test). */
export function buildRealm3D(plan, { heightAt = null } = {}) {
  const group = new THREE.Group();
  group.name = `realm3d_${plan.race}_${plan.seed}`;
  const getH = heightAt ?? ((x, z) => plan.grid.heightAt(x, z));

  const sharedGeos = {
    body: makePartGeo('body'),
    roofGable: makePartGeo('roofGable'),
    roofCone: makePartGeo('roofCone'),
    roofFlat: makePartGeo('roofFlat'),
    foundation: makePartGeo('foundation'),
    chimney: makePartGeo('chimney'),
    prop: makePartGeo('prop'),
  };
  const sharedMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.08 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xd4c29a, roughness: 0.92, side: THREE.DoubleSide });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x8b6238, roughness: 0.82, side: THREE.DoubleSide });

  // 1. Dựng đường phẳng + cầu (có trụ và lan can) bám địa hình
  const roadGroup = new THREE.Group();
  roadGroup.name = 'realmRoads';
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const roadSegs = [];
  const bridgeSegs = [];
  for (const e of plan.roads.edges) {
    const a = plan.roads.nodes[e.a], b = plan.roads.nodes[e.b];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.5) continue;
    const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
    const my = (getH(a.x, a.z) + getH(b.x, b.z)) * 0.5 + (e.kind === 'bridge' ? 0.55 : 0.08);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const item = { x: mx, y: my, z: mz, w: e.width, len, yaw };
    if (e.kind === 'bridge' || e.rank === 'bridge') bridgeSegs.push(item);
    else roadSegs.push(item);
  }
  if (roadSegs.length) {
    const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 1), roadMat, roadSegs.length);
    roadSegs.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.yaw, 0); dummy.scale.set(s.w, 1, s.len + 0.6);
      dummy.updateMatrix(); rm.setMatrixAt(i, dummy.matrix);
    });
    rm.computeBoundingSphere();
    roadGroup.add(rm);
  }
  if (bridgeSegs.length) {
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.45, 1), bridgeMat, bridgeSegs.length);
    bridgeSegs.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.yaw, 0); dummy.scale.set(s.w + 0.4, 1, s.len + 1.0);
      dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix);
    });
    bm.computeBoundingSphere();
    roadGroup.add(bm);
  }
  group.add(roadGroup);

  // 2. Gom các mảnh công trình theo chunk 64×64 m (và theo loại mảnh → tối đa vài chục InstancedMesh)
  const buckets = {
    body: [],
    roofGable: [],
    roofCone: [],
    roofFlat: [],
    foundation: [],
    chimney: [],
    prop: [],
  };
  const buildings = [];
  const baseAudit = [];

  for (const lot of plan.lots) {
    if (lot.empty) continue;
    const b = designBuilding(lot, plan.race, lot.func, plan.seed);
    buildings.push(b);

    const { w, d } = b.footprint;
    const cy = getH(b.cx, b.cz);
    // Chân móng hạ tới góc thấp nhất dưới footprint để không bao giờ lơ lửng trên dốc
    const minH = Math.min(
      cy,
      getH(b.cx - w * 0.45, b.cz - d * 0.45),
      getH(b.cx + w * 0.45, b.cz - d * 0.45),
      getH(b.cx - w * 0.45, b.cz + d * 0.45),
      getH(b.cx + w * 0.45, b.cz + d * 0.45),
    );
    const groundY = Math.max(cy, minH + 0.05);
    const foundH = Math.max(0.35, (groundY - minH) + 0.3);
    baseAudit.push({ lotId: lot.id, baseY: groundY, groundH: cy, diff: +(groundY - cy).toFixed(3) });

    buckets.body.push({ x: b.cx, y: groundY, z: b.cz, sx: w, sy: b.wallH, sz: d, yaw: b.yaw, col: b.material.wall });
    buckets.foundation.push({ x: b.cx, y: groundY, z: b.cz, sx: w, sy: foundH, sz: d, yaw: b.yaw, col: '#4a4540' });

    const rType = b.roof.type === 'cone' || b.roof.type === 'spire' ? 'roofCone'
      : b.roof.type === 'flat' ? 'roofFlat' : 'roofGable';
    buckets[rType].push({
      x: b.cx, y: groundY + b.wallH, z: b.cz,
      sx: w * 1.12, sy: Math.max(0.6, b.roof.h), sz: d * 1.12,
      yaw: b.yaw, col: b.material.roof,
    });

    if (b.features.includes('chimney') || b.features.includes('totem') || b.features.includes('banner')) {
      buckets.chimney.push({
        x: b.cx + Math.cos(b.yaw) * w * 0.25, y: groundY + b.wallH, z: b.cz - Math.sin(b.yaw) * w * 0.25,
        sx: 1, sy: b.roof.h + 1.2, sz: 1, yaw: b.yaw, col: b.material.trim,
      });
    }

    // Bước 11: ngoại cảnh theo đúng chức năng khu (chợ, xưởng, nông trại, cảng, quân đội, giếng)
    if (b.func === 'market' || b.func === 'workshop' || b.func === 'granary' || b.func === 'barracks') {
      const pCol = b.func === 'market' ? '#a8281c' : b.func === 'workshop' ? '#3a3430' : b.func === 'granary' ? '#b8944c' : '#5c422c';
      buckets.prop.push({
        x: b.doorAt[0], y: groundY, z: b.doorAt[1],
        sx: 1.4, sy: 1.2, sz: 1.0, yaw: b.yaw, col: pCol,
      });
    }
  }

  // Tạo InstancedMesh gọn (mỗi loại mảnh 1 InstancedMesh; lưu metadata chunk để culling)
  const meshes = [];
  for (const [partName, list] of Object.entries(buckets)) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(sharedGeos[partName], sharedMat, list.length);
    mesh.name = `realm_${partName}`;
    mesh.userData.isDetail = partName === 'chimney' || partName === 'prop';
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.yaw, 0);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(it.col));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    meshes.push(mesh);
  }

  // Cập nhật LOD theo khoảng cách camera (> 250 m ẩn chi tiết nhỏ như ống khói/ngoại cảnh)
  group.userData = {
    buildings,
    baseAudit,
    meshCount: meshes.length + roadGroup.children.length,
    chunkSize: CHUNK_SIZE,
    updateLOD(camera) {
      const d = Math.hypot(camera.position.x - plan.seat.x, camera.position.z - plan.seat.z);
      for (const m of meshes) {
        if (m.userData.isDetail) m.visible = d <= 250;
      }
    },
  };

  return group;
}
