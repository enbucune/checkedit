import * as T from 'three';
import { loadBlendModels } from '../blendModels.js';
import { fires, ground, guards, door, HALL_SCALE } from './royalPlan.js';
import { setScissor } from '../outline.js';

const DARK = 0x171417;
// Vật liệu có sẵn của three đổi màu khác nhau khi vẽ lên canvas và lên bộ đệm. Ép cùng một kiểu
// để sảnh nhìn từ ngoài cổng và nhìn từ bên trong giống hệt nhau.
const sameColor = (m) => {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor = sRGBTransferOETF(gl_FragColor);');
  };
  return m;
};

// Wrapping fractal texture. Fixed seed keeps the same stone grain across shots.
function grain() {
  let seed = 3721;
  const n = 512,
    out = new Float32Array(n * n);
  for (let size = 4; size <= n; size *= 2) {
    const a = Float32Array.from(
      { length: size * size },
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296 - 0.5,
    );
    const at = (i, j) => a[(j % size) * size + (i % size)];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = (i * size) / n,
          y = (j * size) / n,
          l = x | 0,
          t = y | 0,
          u = x - l,
          v = y - t;
        out[j * n + i] +=
          ((at(l, t) * (1 - u) + at(l + 1, t) * u) * (1 - v) + (at(l, t + 1) * (1 - u) + at(l + 1, t + 1) * u) * v) *
          Math.pow(4 / size, 0.26);
      }
  }
  const tex = new T.DataTexture(
    Uint8Array.from(out, (x) => T.MathUtils.clamp(128 + x * 132, 0, 255)),
    n,
    n,
    T.RedFormat,
  );
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
const vs = `
attribute vec2 fx;
uniform float clock;
varying vec3 P,N,C;
varying float heat;
void main(){
 P=position;N=normal;C=color;heat=step(fx.x,-1.1);
 if(heat>.5 && C.b<.5)P.x+=.058*sin(clock*6.+P.y*6.+P.z);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
}`;
const fs = `
uniform sampler2D grain,contact;
uniform float clock;
uniform vec4 bowl[12];
varying vec3 P,N,C;
varying float heat;
void main(){
 // đứng ngoài mặt cửa: chỉ thấy phần sảnh lọt qua ô cửa, không đè lên vách hầm
 float out_=cameraPosition.z-DOOR_Z;
 if(out_>0.){
  vec2 q=mix(cameraPosition.xy,P.xy,out_/max(1e-4,cameraPosition.z-P.z));
  if(P.z>DOOR_Z||abs(q.x)>DOOR_HALF||q.y>DOOR_TOP)discard;
 }
 if(heat>.5){ gl_FragColor=vec4(C.b>.5?vec3(.96,.98,1.):vec3(1.,.42+.57*C.g,.04+.38*C.g),1.); return;}
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),v=normalize(cameraPosition-P);
 vec3 w=pow(abs(n),vec3(6.));w/=max(.001,w.x+w.y+w.z);
 vec3 p=P*.132;
 float a=texture2D(grain,p.zy).r*w.x+texture2D(grain,p.xz).r*w.y+texture2D(grain,p.xy).r*w.z;
 vec2 uv=P.xy+P.zy*vec2(.78,.34)+.37*P.yz;
 float b=texture2D(grain,uv*.79).r;
 float f=texture2D(grain,uv*2.16).r;
 float grit=.49*a+.37*b+.14*f;
 vec3 albedo=C*clamp(.93+(grit-.5)*1.85+(f-.5)*.7,.28,2.);
 vec3 light=vec3(.235,.235,.26)+vec3(.55,.55,.65)*max(0.,dot(n,normalize(vec3(-.42,.86,.57))));
 float center=exp(-.011*P.x*P.x);
 light+=center*vec3(.92,.77,.6)*(.34+.66*max(0.,n.z));
 float spec=0.;
 float ao=1.;if (P.y<.08 || abs(P.y-5.04)<.04)ao=texture2D(contact,vec2((P.x+18.)/36.,(5.-P.z)/57.)).r;
 for(int i=0;i<12;i++){
  vec3 q=bowl[i].xyz-P;float r=bowl[i].w;
  float d2=dot(q,q);
  float fade=max(0.,1.-d2*.01);
  vec3 L=normalize(q);
  float flicker=1.+.076*sin(9.*clock+q.z+float(i))+.035*cos(clock*17.+q.x);
  float k=fade*fade*17.*r*r*flicker/(1.2+d2);
  light+=vec3(1.45,.53,.106)*k*(.17+.83*max(0.,dot(n,L)));
  spec+=pow(max(0.,dot(n,normalize(L+v))),24.)*k*.24;
  if(q.y>1.25)ao*=smoothstep(.05,1.85*r,length(q.xz))*.7+.3;
 }
 float rim=pow(1.-abs(dot(v,n)),3.);
 float wash=exp(-pow(abs(abs(P.x)-9.)*.25,2.)-pow(abs(P.y-13.)*.15,2.));
 light+=vec3(.69,.84,1.1)*wash*(.34+max(0.,-n.x*sign(P.x))+.61*rim);
 light+=vec3(.29,.31,.36)*rim;
 vec3 col=albedo*light*ao+spec*vec3(1.,.54,.22)*(.4+b)+.011*wash;
 // Gold catches firelight at grazing angles. A softer pool of light isolates the throne.
 float brass=smoothstep(.04,.19,C.g-C.b)*smoothstep(.07,.25,C.r-C.g);
 float velvet=smoothstep(.11,.29,C.r-4.*C.g);
 float throne=exp(-.066*P.x*P.x-.061*(P.z+46.)*(P.z+46.));
 float onFloor=(1.-smoothstep(.04,.18,abs(P.y)))*max(0.,n.y);
 float thread=.92+.08*cos(P.y*103.)*cos(P.x*87.);
 col*=mix(1.,thread,velvet);
 col+=albedo*throne*vec3(.95,.72,.43)*(.45+.65*max(0.,n.z));
 col+=brass*vec3(.75,.44,.11)*(.1+.48*rim+.64*spec);
 col+=onFloor*vec3(.18,.12,.08)*ao*max(0.,grit-.29)*(.38+rim);
 float fog=smoothstep(12.,72.,distance(cameraPosition,P));
 col+=vec3(.013,.014,.018)*fog;
 col=pow(max(col,vec3(0.)),vec3(.49));
 col=clamp(col*(1.26-.22*col)-.055,0.,1.);
 gl_FragColor=vec4(col,1.);
}`;
function glowMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.14, 0.66],
    [0.37, 0.24],
    [0.7, 0.066],
    [1, 0],
  ])
    grad.addColorStop(r, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export async function createRoyal() {
  const { orcThrone } = await loadBlendModels('models/orc-throne.glb', { raw: true });
  if (!orcThrone) throw Error('Không tải được mô hình ngai vua Orc');
  const scene = new T.Scene(),
    clock = { value: 0 };
  const bowl = fires.map(([x, y, z, r]) => new T.Vector4(x, y + 2.97 * r, z, r));
  const mat = new T.ShaderMaterial({
    defines: { DOOR_Z: door.z.toFixed(3), DOOR_HALF: (door.half + 0.012).toFixed(3), DOOR_TOP: (door.height + 0.02).toFixed(3) },
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { grain: { value: grain() }, contact: { value: contacts() }, clock, bowl: { value: bowl } },
    vertexShader: vs,
    fragmentShader: fs,
  });
  scene.add(new T.Mesh(orcThrone, mat));
  const map = glowMap(),
    sprite = (x, y, z, w, h, color, opacity) => {
      const s = new T.Sprite(
        sameColor(
          new T.SpriteMaterial({
            map,
            color,
            opacity,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        ),
      );
      s.position.set(x, y, z);
      s.scale.set(w, h, 1);
      scene.add(s);
      return s;
    };
  const glows = bowl.map(({ x, y, z, w }) => sprite(x, y, z, 6 * w, 6 * w, 0xff600e, 0.64));
  for (const s of [-1, 1])
    for (const d of [19, 28, 37, 46, 39, 47]) {
      const inner = d === 39 || d === 47;
      sprite((inner ? 10.6 : 16) * s, 16, -d + 0.8, 7, 11, 0xc9daff, 0.68);
      const m = new T.Mesh(
        new T.PlaneGeometry(3.9, 22),
        sameColor(new T.MeshBasicMaterial({
          map,
          color: 0xc7deff,
          transparent: true,
          opacity: 0.33,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        })),
      );
      m.rotation.z = -s * 0.74;
      m.position.set(s * (inner ? 6 : 10.4), 10.9, -d + 1);
      scene.add(m);
    }
  const smoke = bowl.flatMap(({ x, y, z, w }) =>
    [0, 1, 2].map((j) => {
      const s = sprite(x, y + w * (1.2 + j * 0.58), z, w * (1.8 + j * 0.43), 2.5 * w, 0xaea7a2, 0.16);
      s.material.blending = T.NormalBlending;
      return { s, x, y, w, j };
    }),
  );
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 2400 }, (_, i) =>
        i % 3 === 0
          ? Math.sin(i * 71.7) * 16
          : i % 3 === 1
            ? Math.abs(Math.cos(i * 17.8)) * 17
            : -Math.abs(Math.sin(i * 75.4)) * 48,
      ),
      3,
    ),
  );
  const motes = new T.Points(
    dust,
    sameColor(new T.PointsMaterial({
      map,
      color: 0xffd59a,
      size: 0.052,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })),
  );
  scene.add(motes);
  return {
    scene,
    render(renderer, camera, time = 0) {
      clock.value = time;
      for (const { s, x, y, w, j } of smoke) {
        const u = (time * 0.19 + j / 3) % 1;
        s.position.setX(x + w * (0.09 + 0.43 * u) * Math.sin(u * 6 + x));
        s.position.y = y + w * (0.74 + u * 3.55);
        s.material.opacity = 0.31 * Math.sin(u * Math.PI);
      }
      glows.forEach((g, i) => (g.material.opacity = 0.62 + 0.09 * Math.sin(time * 9 + i)));
      motes.position.y = 0.31 * Math.sin(time * 0.49);
      renderer.render(scene, camera);
    },
  };
}

// Contact shadows under static props. A single small map for the whole nave.
function contacts() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 768);
  ctx.scale(512 / 36, 768 / 57);
  ctx.translate(18, 5);
  function shadow(x, d, w, h, a) {
    ctx.save();
    ctx.translate(x, d);
    ctx.scale(w, h);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(0,0,0,' + a + ')');
    gr.addColorStop(0.36, 'rgba(0,0,0,' + a * 0.86 + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  for (const s of [-1, 1]) {
    for (const d of [10, 18, 26, 34, 42]) shadow(s * 9.6, d, 4, 3.4, 0.95);
    for (const d of [15, 28]) shadow(s * 8.4, d, 3.7, 2.6, 0.9);
    shadow(s * 5.72, 9, 1.5, 1.6, 0.91);
    shadow(s * 4.8, 44, 2.67, 2.68, 0.98);
  }
  for (const [x, z] of guards) {
    const k = 1 / HALL_SCALE;
    shadow(x, -z, 0.95 * k, 0.8 * k, 0.93);
    shadow(x, -z + 0.2, 1.4 * k, 1.8 * k, 0.55);
  }
  shadow(0, 45, 5, 3.8, 0.88);
  shadow(0, 32, 6, 1.46, 0.83);
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  return t;
}

// Sảnh nối liền với hầm cổng thành: không đổi cảnh, không dời camera. Lòng núi trên địa hình nhỏ hơn
// sảnh nên hai không gian gặp nhau ở mặt phẳng cửa cuối hầm:
//  - đứng ngoài: vẽ sảnh trước, để lại độ sâu đúng ở mặt cửa, rồi thế giới vẽ đè lên phần gần hơn;
//  - đứng trong: vẽ thế giới (cắt bỏ mọi thứ phía trong mặt cửa) vào ô cửa, rồi vẽ sảnh đè lên.
const FORT_DOOR_Z = 2.12, FLOOR = 9.7; // cuối hầm và mặt sàn, toạ độ mẫu thành
const MOUTH_Z = 9, TOP = FLOOR + 9.45; // miệng hầm phía sân, trần hầm
const VISIBLE = 230; // xa hơn thì cửa chỉ còn vài điểm ảnh, dùng lòng sảnh có sẵn trong mẫu thành

export class OrcHall {
  constructor(group) {
    this.active = false; // camera đang ở trong hầm hoặc trong sảnh
    const fort = group.getObjectByName('orcFortress');
    if (!fort?.count) return;
    fort.updateWorldMatrix(true, false);
    this.matrix = new T.Matrix4();
    fort.getMatrixAt(0, this.matrix);
    this.matrix.premultiply(fort.matrixWorld);
    this.inverse = this.matrix.clone().invert();
    this.hall = new T.Matrix4()
      .makeTranslation(0, FLOOR, FORT_DOOR_Z - door.z * HALL_SCALE)
      .scale(new T.Vector3(HALL_SCALE, HALL_SCALE, HALL_SCALE))
      .premultiply(this.matrix);
    this.toHall = this.hall.clone().invert();
    const spin = new T.Quaternion(), size = new T.Vector3();
    this.hall.decompose(new T.Vector3(), spin, size);
    this.unit = size.x; // 1 đơn vị sảnh = bao nhiêu đơn vị thế giới
    this.unspin = spin.invert();
    this.camera = new T.PerspectiveCamera();
    this.point = new T.Vector3();
    this.last = new T.Vector3();
    this.inHall = new T.Vector3();
    this.eye = new T.Vector3();
    // khung cửa: chỉ ghi độ sâu
    const mask = new T.Mesh(
      new T.PlaneGeometry(6.1, TOP - FLOOR + 0.5),
      new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, depthFunc: T.AlwaysDepth }),
    );
    mask.position.set(0, (FLOOR + TOP) / 2, FORT_DOOR_Z + 0.02);
    mask.updateMatrix();
    mask.matrix.premultiply(this.matrix);
    mask.matrixAutoUpdate = false;
    mask.frustumCulled = false;
    this.mask = new T.Scene();
    this.mask.add(mask);
    // Đứng sát mặt cửa thì khung trên bị mặt cắt gần của camera gọt mất: xét từng tia nhìn thay thế.
    const near = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { ray: { value: new T.Matrix4() }, eye: { value: new T.Vector3() } },
        vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,0.,1.);}',
        fragmentShader: `uniform mat4 ray;uniform vec3 eye;varying vec2 q;
void main(){
 vec4 p=ray*vec4(q,1.,1.);vec3 d=p.xyz/p.w-eye;
 if(d.z>=0.)discard;
 vec2 a=eye.xy+d.xy*(${door.z.toFixed(3)}-eye.z)/d.z;
 if(abs(a.x)>${(door.half + 0.012).toFixed(3)}||a.y>${(door.height + 0.02).toFixed(3)}||a.y<-.02)discard;
 gl_FragDepth=0.;gl_FragColor=vec4(0.);
}`,
        colorWrite: false,
        depthFunc: T.AlwaysDepth,
      }),
    );
    near.frustumCulled = false;
    this.nearMask = new T.Scene();
    this.nearMask.add(near);
    this.nearUniforms = near.material.uniforms;
    this.corners = [-1, 1].flatMap((x) => [FLOOR - 0.1, TOP + 0.1].map((y) => new T.Vector3(3.05 * x, y, FORT_DOOR_Z).applyMatrix4(this.matrix)));
    this.normal = new T.Vector3(0, 0, 1).transformDirection(this.matrix); // hướng ra sân
  }

  /** Tải mô hình và dựng sẵn shader cho cả hai kiểu vẽ để tới gần không khựng. */
  preload(renderer, target = null) {
    if (!this.task)
      this.task = createRoyal()
        .then(async (room) => {
          const old = renderer.getRenderTarget();
          const warm = [];
          for (const rt of target ? [null, target] : [null]) {
            renderer.setRenderTarget(rt);
            warm.push(renderer.compileAsync(room.scene, this.camera));
          }
          renderer.setRenderTarget(old);
          await Promise.all(warm);
          return (this.room = room);
        })
        .catch((e) => {
          console.warn(e);
          return null;
        });
    return this.task;
  }

  update(camera, controls, renderer, target) {
    if (!this.inverse) return;
    const p = this.point.copy(camera.position).applyMatrix4(this.inverse);
    if (!this.task && Math.hypot(p.x, p.y - FLOOR, p.z) < VISIBLE * 1.6) this.preload(renderer, target);
    if (!this.room) {
      this.last.copy(p);
      return;
    }
    if (controls.jump || controls.tour) {
      // bay tới nơi khác từ trong sảnh: xuất phát ngoài cổng, không xuyên lòng núi
      if (this.active && controls.jump && p.z < MOUTH_Z)
        controls.jump.from.set(0, FLOOR + 3, MOUTH_Z + 4).applyMatrix4(this.matrix);
      this.release(controls);
    } else if (!this.active) {
      // dò cả đoạn vừa bay để bay nhanh cũng không vọt qua miệng hầm
      const q = new T.Vector3();
      for (let i = 1; i <= 8; i++) {
        q.lerpVectors(this.last, p, i / 8);
        if (Math.abs(q.x) < 3 && q.z < MOUTH_Z && q.z > FORT_DOOR_Z && q.y > FLOOR - 0.1 && q.y < TOP) {
          this.hold(q.applyMatrix4(this.matrix), camera, controls);
          break;
        }
      }
    }
    this.last.copy(camera.position).applyMatrix4(this.inverse);
  }

  hold(from, camera, controls) {
    this.active = true;
    this.inHall.copy(from).applyMatrix4(this.toHall);
    controls.bounds = (p) => this.bound(p, controls);
    this.bound(camera.position, controls);
  }

  release(controls) {
    if (!this.active) return;
    this.active = false;
    controls.bounds = null;
  }

  /** Đặt thẳng camera trong sảnh, nhìn về ngai (đường dẫn ?view=orc-hall). */
  goIn(camera, controls) {
    const p = new T.Vector3(0, 2.3, 1.5).applyMatrix4(this.hall), n = this.normal;
    controls.stopAuto();
    controls.place(p.x, p.y, p.z, Math.atan2(n.x, n.z), 0.13);
    this.hold(p.clone(), camera, controls);
  }

  // Giữ camera trong sảnh, qua đúng ô cửa, rồi trong hầm; ra khỏi miệng hầm thì thả.
  bound(world, controls) {
    const p = world.clone().applyMatrix4(this.toHall), was = this.inHall, clamp = T.MathUtils.clamp;
    const eye = 1.2 / this.unit, wall = 2.9, slim = door.half - 0.45;
    if (p.z > wall && was.z <= wall && (Math.abs(p.x) > door.half || p.y > door.height)) p.z = wall;
    if (p.z > wall) {
      p.x = clamp(p.x, -slim, slim);
      p.y = clamp(p.y, eye, door.height - 0.6 / this.unit);
    } else {
      p.x = clamp(p.x, -16.1, 16.1);
      p.z = Math.max(p.z, -48);
      let floor = ground(p.x, p.z);
      if (Math.abs(p.x) < 2.75 && p.z < -43) floor += 1.1;
      if (Math.abs(p.x) > 11.1 && p.y > 5.34) floor = Math.max(floor, 6);
      p.y = clamp(p.y, floor + eye, 22);
    }
    this.inHall.copy(p);
    world.copy(p).applyMatrix4(this.hall);
    if (p.z > door.z + (MOUTH_Z + 0.3 - FORT_DOOR_Z) / HALL_SCALE) this.release(controls);
  }

  /** Đứng trong sảnh (đã qua mặt cửa). */
  get inside() {
    return this.active && this.inHall.z <= door.z;
  }

  // Ô chữ nhật (điểm ảnh) chứa cửa trên màn hình, null nếu không thấy.
  doorRect(camera, width, height) {
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1, behind = 0;
    const v = new T.Vector4();
    for (const c of this.corners) {
      v.set(c.x, c.y, c.z, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
      if (v.w <= 0.02) {
        behind++;
        continue;
      }
      x0 = Math.min(x0, v.x / v.w);
      x1 = Math.max(x1, v.x / v.w);
      y0 = Math.min(y0, v.y / v.w);
      y1 = Math.max(y1, v.y / v.w);
    }
    if (behind === 4) return null;
    if (behind) return [0, 0, width, height];
    x0 = Math.max(0, Math.floor((x0 * 0.5 + 0.5) * width) - 1);
    y0 = Math.max(0, Math.floor((y0 * 0.5 + 0.5) * height) - 1);
    x1 = Math.min(width, Math.ceil((x1 * 0.5 + 0.5) * width) + 1);
    y1 = Math.min(height, Math.ceil((y1 * 0.5 + 0.5) * height) + 1);
    return x1 - x0 < 2 || y1 - y0 < 2 ? null : [x0, y0, x1 - x0, y1 - y0];
  }

  /** Trong sảnh và quay lưng với cửa: thế giới ngoài không cần cập nhật hay vẽ. */
  blind(camera) {
    if (!this.inside) return false;
    camera.updateMatrixWorld();
    return !this.doorRect(camera, 1000, 1000);
  }

  // Camera của thế giới đổi sang toạ độ sảnh. Tỉ lệ đều nên hình trùng khít từng điểm ảnh.
  follow(camera, near) {
    const c = this.camera;
    c.position.copy(camera.position).applyMatrix4(this.toHall);
    c.quaternion.copy(this.unspin).multiply(camera.quaternion);
    Object.assign(c, { fov: camera.fov, aspect: camera.aspect, zoom: camera.zoom, view: camera.view, near, far: near + 60 + VISIBLE });
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return c;
  }

  // Mặt cắt gần trùng mặt cửa (Lengyel), chia tỉ lệ để chân trời không bị cắt mất.
  skew(camera) {
    const n = this.normal.clone().transformDirection(camera.matrixWorldInverse);
    const at = this.corners[0].clone().applyMatrix4(camera.matrixWorldInverse);
    const w = Math.min(-n.dot(at), -0.03);
    let most = 0;
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const d = new T.Vector3(x, y, 0).applyMatrix4(camera.projectionMatrixInverse);
        most = Math.max(most, n.dot(d.multiplyScalar(-1 / d.z)));
      }
    if (most <= 0.001) return false;
    const a = 1.9999 / most, e = camera.projectionMatrix.elements;
    e[2] = a * n.x;
    e[6] = a * n.y;
    e[10] = a * n.z + 1;
    e[14] = a * w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return true;
  }

  /**
   * Vẽ thế giới cùng đại sảnh thành một khung hình. outline = lớp viền nét, null = vẽ thẳng.
   * Trả false khi không thấy cửa: người gọi vẽ thế giới như thường.
   */
  draw(renderer, scene, camera, time, outline) {
    if (!this.room) return false;
    camera.updateMatrixWorld();
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    const rect = this.doorRect(camera, size.x, size.y);
    const target = renderer.getRenderTarget(), auto = renderer.autoClear;
    if (!this.inside) {
      const p = this.point.copy(camera.position).applyMatrix4(this.inverse);
      if (!rect || p.z < FORT_DOOR_Z || p.length() > VISIBLE) return false;
      const under = (r, rt) => {
        setScissor(r, rt, null);
        r.clear();
        setScissor(r, rt, rect);
        r.autoClear = false;
        const gap = this.eye.copy(camera.position).applyMatrix4(this.toHall).z - door.z;
        const local = this.follow(camera, Math.max(0.07, gap * 0.3));
        this.room.render(r, local, time);
        r.clearDepth();
        if (gap * this.unit > 0.4) r.render(this.mask, camera);
        else {
          this.nearUniforms.eye.value.copy(this.eye);
          this.nearUniforms.ray.value.multiplyMatrices(local.matrixWorld, local.projectionMatrixInverse);
          r.render(this.nearMask, camera);
        }
        setScissor(r, rt, null);
      };
      if (outline) outline.render(renderer, scene, camera, { under });
      else {
        under(renderer, target);
        renderer.render(scene, camera);
      }
      renderer.autoClear = auto;
      return true;
    }
    const tint = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
    setScissor(renderer, target, null);
    renderer.setClearColor(DARK, 1);
    renderer.clear();
    renderer.setClearColor(tint, alpha);
    if (rect) {
      const keep = camera.projectionMatrix.clone();
      if (this.skew(camera)) {
        if (outline) outline.render(renderer, scene, camera, { rect, skewed: true });
        else {
          setScissor(renderer, target, rect);
          renderer.render(scene, camera);
          setScissor(renderer, target, null);
        }
      }
      camera.projectionMatrix.copy(keep);
      camera.projectionMatrixInverse.copy(keep).invert();
    }
    renderer.autoClear = false;
    renderer.clearDepth();
    this.room.render(renderer, this.follow(camera, 0.07), time);
    renderer.autoClear = auto;
    return true;
  }
}
