import * as T from 'three';
import { loadBlendModels } from '../blendModels.js';
import { fires, mainView, ground } from './royalPlan.js';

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
  scene.background = new T.Color(0x171417);
  const bowl = fires.map(([x, y, z, r]) => new T.Vector4(x, y + 2.97 * r, z, r));
  const mat = new T.ShaderMaterial({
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
        new T.SpriteMaterial({
          map,
          color,
          opacity,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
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
        new T.MeshBasicMaterial({
          map,
          color: 0xc7deff,
          transparent: true,
          opacity: 0.33,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        }),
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
    new T.PointsMaterial({
      map,
      color: 0xffd59a,
      size: 0.052,
      transparent: true,
      opacity: 0.59,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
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
    for (const [x, d] of [
      [5.28, 8.12],
      [4.25, 26],
      [5.38, 26.8],
      [5.1, 33],
      [8.18, 19],
      [9.31, 19.75],
      [13.1, 26],
    ]) {
      const z = d + (s === 1 && d > 10 ? 0.86 : 0);
      shadow(s * x, z, 0.85, 0.62, 0.93);
      shadow(s * x, z + 0.34, 1.26, 1.67, 0.61);
    }
    shadow(s * 5.72, 9, 1.5, 1.6, 0.91);
    shadow(s * 4.8, 44, 2.67, 2.68, 0.98);
  }
  shadow(0, 45, 5, 3.8, 0.88);
  shadow(0, 32, 6, 1.46, 0.83);
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  return t;
}

// Like the other indoor rooms, use local coordinates and restore the world camera on exit.
export class OrcHall {
  constructor(group) {
    this.active = false;
    this.wantsExit = false;
    const fort = group.getObjectByName('orcFortress');
    if (!fort?.count) return;
    fort.updateWorldMatrix(true, false);
    this.matrix = new T.Matrix4();
    fort.getMatrixAt(0, this.matrix);
    this.matrix.premultiply(fort.matrixWorld);
    this.inverse = this.matrix.clone().invert();
    this.local = new T.Vector3();
  }
  preload() {
    if (!this.task)
      this.task = createRoyal()
        .then((room) => (this.room = room))
        .catch((e) => {
          console.warn(e);
          return null;
        });
    return this.task;
  }
  approach(camera, controls) {
    if (!this.inverse) return;
    const p = this.local.copy(camera.position).applyMatrix4(this.inverse);
    if (Math.abs(p.x) < 40 && p.z > -20 && p.z < 56 && p.y < 52) this.preload();
    if (this.room && Math.abs(p.x) < 2.7 && p.z < 7.6 && p.z > -0.5 && p.y >= 9.68 && p.y < 18.3)
      this.enter(camera, controls);
  }
  enter(camera, controls) {
    if (!this.room || !this.matrix || this.active) return;
    this.active = true;
    this.wantsExit = false;
    this.saved = { near: camera.near, far: camera.far, fov: camera.fov };
    const [x, y, z, u, v, w, fov] = mainView;
    Object.assign(camera, { near: 0.07, far: 150, fov });
    camera.updateProjectionMatrix();
    controls.stopAuto();
    controls.place(x, y, z, 0, Math.atan2(v - y, z - w));
    controls.bounds = (p) => {
      p.x = T.MathUtils.clamp(p.x, -16.1, 16.1);
      p.z = T.MathUtils.clamp(p.z, -48, 3.94);
      if (p.z >= 3.77 && Math.abs(p.x) < 2.58 && p.y < 7) this.wantsExit = true;
      let floor = ground(p.x, p.z);
      if (Math.abs(p.x) < 2.75 && p.z < -43) floor += 1.1;
      if (Math.abs(p.x) > 11.1 && p.y > 5.34) floor = Math.max(floor, 6);
      p.y = T.MathUtils.clamp(p.y, floor + 1.32, 19);
    };
    document.getElementById('sanctuary').hidden = true;
    document.getElementById('caveName').textContent = 'Đại sảnh vua Orc';
    document.body.classList.add('incave');
  }
  render(renderer, camera, time) {
    this.room.render(renderer, camera, time);
  }
  leave(camera, controls) {
    this.active = false;
    this.wantsExit = false;
    controls.bounds = null;
    Object.assign(camera, this.saved);
    camera.updateProjectionMatrix();
    const pos = new T.Vector3(0, 12.35, 13.5).applyMatrix4(this.matrix),
      dir = new T.Vector3(0, 0, 1).transformDirection(this.matrix);
    controls.place(pos.x, pos.y, pos.z, Math.atan2(-dir.x, -dir.z), -0.055);
    document.body.classList.remove('incave');
  }
}
