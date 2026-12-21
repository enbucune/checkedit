import * as THREE from 'three';
import { shared } from '../shaders.js';

// One draw for the fire halos. Depth-tested quads stay behind the ramparts.
export function addCourtLights(keep) {
  const centers = [],
    size = [],
    uv = [],
    indices = [];
  function add(x, y, z, r) {
    const i = size.length;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      centers.push(x, y, z);
      uv.push(u, v);
      size.push(r);
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (const s of [-1, 1]) {
    add(s * 44, 23.85, 25, 4.15);
    add(s * 27, 16.25, 18, 3.74);
    add(s * 4, 16.2, 9.88, 2.65);
    add(s * 2.68, 14, 6.6, 1.75);
    add(s * 9.1, 11.58, 24.4, 1.43);
    for (let i = 0; i < 5; i++) add(s * (11.5 + 5 * i), 5.46, 24.89, 1.69);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(centers, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('radius', new THREE.Float32BufferAttribute(size, 1));
  geo.setIndex(indices);
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: shared.uTime, night: shared.uNight },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time;
      attribute float radius;
      varying vec2 v;
      varying float amount;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float pulse=sin(time*10.+position.x*2.)*.06+sin(time*17.+position.z)*.043;
        p.xy+=uv*radius*length(modelViewMatrix[0].xyz)*(1.+pulse);
        v=uv;
        amount=(1.+pulse)*(1.-smoothstep(200.,390.,-p.z))*smoothstep(.4,2.,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float amount;
      uniform float night;
      void main(){
        float d=length(v);
        float k=pow(max(0.,1.-d),3.);
        gl_FragColor=vec4(vec3(1.,.32,.038)*k+vec3(1.,.72,.15)*pow(k,4.),amount*(.84+.52*night));
      }`,
  });
  const lights = new THREE.Mesh(geo, mat);
  keep.getMatrixAt(0, lights.matrix);
  lights.matrixAutoUpdate = false;
  lights.name = 'orcCourtFirelight';
  keep.add(lights);
}
