import * as THREE from 'three';

// Toạ độ theo đơn vị cảnh để gợn nước giữ cùng kích thước ở hai hồ.
export function cavePool(theme, radius, clock) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      clock, radius: { value: radius }, water: { value: new THREE.Color(theme.water) },
      glow: { value: new THREE.Color(theme.glow) },
    },
    defines: theme.lava ? { LAVA: 1 } : {},
    vertexShader: `
      varying vec2 local;
      varying vec3 worldPos;
      void main() {
        local = position.xz;
        vec4 w = modelMatrix * vec4(position, 1.);
        worldPos = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec3 worldPos;
      uniform float clock, radius;
      uniform vec3 water, glow;
      float hash(vec2 p) {
        vec3 k = fract(p.xyx * vec3(.1031, .1030, .0973));
        k += dot(k, k.yzx + 33.33);
        return fract((k.x + k.y) * k.z);
      }
      float noise2d(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y);
      }
      void main() {
        vec2 p = local;
        float rim = radius - length(p) - .88*noise2d(p*1.7);
        if (rim < 0.) discard;
        vec3 col;
        #ifdef LAVA
          vec2 q = p*.77 + vec2(.043,-.02)*clock;
          float crust = noise2d(q + .42*noise2d(q*3. + clock*.12));
          float cracks = 1.-smoothstep(.014,.095,abs(crust-.5));
          col = water*(.08+.23*crust) + (glow+vec3(.5,.18,.02))*cracks;
          col += water*.45*(1.-smoothstep(0.,.45,rim));
        #else
          vec2 q = p + vec2(.17,-.11)*clock;
          float ripple = sin(6.*length(p-vec2(3.,-2.))-clock*3.);
          vec2 slope = vec2(noise2d(q*2.3),noise2d(q.yx*3.1+clock*.3))-.5;
          vec3 n = normalize(vec3(slope.x*.36,1.,slope.y*.36+.037*ripple));
          vec3 eye = normalize(cameraPosition-worldPos);
          float fresnel = pow(1.-max(0.,dot(eye,n)),3.);
          vec3 light = normalize(vec3(-p.x,7.,-p.y));
          float spec = pow(max(dot(n,normalize(light+eye)),0.),85.);
          float foam = 1.-smoothstep(.0,.19,rim+.075*ripple);
          col = water*(.63+.18*ripple+.25*noise2d(q)) + glow*(.27*fresnel+spec+.28*foam);
        #endif
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 80).rotateX(-Math.PI / 2), mat);
  mesh.name = theme.lava ? 'LavaPool' : 'CaveLake';
  return mesh;
}
