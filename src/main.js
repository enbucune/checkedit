import * as THREE from 'three';
import './style.css';
import { loadWorld, updateShadows, srcToWorld, world, heightAt } from './world.js';
import { shared, setTimeOfDay } from './shaders.js';
import { Terrain } from './terrain.js';
import { createSky, createOcean, Clouds } from './environment.js';
import { Vegetation } from './vegetation.js';
import { GroundCover } from './groundcover.js';
import { Life } from './life.js';
import { Effects } from './effects.js';
import { Weather } from './weather.js';
import { createWaterfalls } from './waterfalls.js';
import { Soundscape } from './audio.js';
import { createSettlements, Birds } from './settlements.js';
import { FlyControls } from './controls.js';
import { createLandmarks } from './landmarks.js';
import { CaveSystem } from './cave.js';
import { createRaces } from './races.js';
import { Wildlife } from './wildlife.js';
import { createEcosystems } from './ecosystems.js';
import { Labels, Hud, Minimap } from './ui.js';

const $ = (id) => document.getElementById(id);

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  $('app').appendChild(renderer.domElement);

  await loadWorld();
  shared.uNoise.value = world.tex.noise;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 1, 80000);

  const terrain = new Terrain();
  const ocean = createOcean();
  const clouds = new Clouds();
  const vegetation = new Vegetation();
  const settlements = createSettlements();
  const birds = new Birds();
  const cover = new GroundCover();
  const life = new Life(settlements);
  const landmarks = createLandmarks(settlements); // trước Effects: góp khói hương, khói lửa
  const races = createRaces(settlements);
  const taken = [...races.places, ...landmarks.places.temple, ...landmarks.places.fort, ...landmarks.places.cave];
  const ecosystems = createEcosystems(settlements, taken); // trước Effects để có hơi nước suối nóng
  scene.add(ecosystems.group);
  const wildlife = new Wildlife(settlements);
  scene.add(wildlife.group);
  const effects = new Effects(settlements);
  scene.add(cover.group, life.group, effects.group, landmarks.group, races.group);
  scene.add(createSky(), terrain.mesh, ocean, vegetation.group, settlements.group, birds.mesh, clouds.mesh);

  const controls = new FlyControls(camera, renderer.domElement);
  const goCity = (s) => controls.flyTo(s.wx, s.wz, s.kind === 'capital' ? 34 : 24, s.kind === 'capital' ? 52 : 38);
  const labels = new Labels(settlements.sites, goCity);
  const hud = new Hud(settlements.sites);
  const minimap = new Minimap((x, z) => {
    leaveCave();
    controls.flyTo(x, z, 70, 100);
  });

  const caves = new CaveSystem();
  const leaveCave = () => caves.active && caves.leave(camera, controls);
  const goPlace = (s) => {
    leaveCave();
    controls.flyTo(s.wx, s.wz, s.view[0], s.view[1], s.view[2]);
  };
  landmarks.places.race = races.places;
  landmarks.places.eco = ecosystems.places;
  labels.addPlaces(landmarks.places, goPlace);
  // lần lượt đi qua từng địa điểm cùng loại
  const cursor = { temple: -1, fort: -1, cave: -1, race: -1, eco: -1 };
  const nextPlace = (kind) => {
    const list = landmarks.places[kind];
    if (!list.length) return;
    cursor[kind] = (cursor[kind] + 1) % list.length;
    goPlace(list[cursor[kind]]);
  };
  const enterCave = (s) => {
    caves.enter(s, camera, controls, landmarks.places.cave.indexOf(s));
    $('caveName').textContent = s.name;
  };
  $('leaveCave').addEventListener('click', leaveCave);

  const overview = () => {
    leaveCave();
    controls.place(0, 3100, 2300, 0, -0.94);
  };
  overview();

  let weather = null;

  // ---- thời gian trong ngày
  const timeInput = $('time');
  let shadowTimer = 0;
  const applyTime = (immediate) => {
    const h = parseFloat(timeInput.value);
    setTimeOfDay(h);
    weather?.capture();
    $('timeLabel').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
    clearTimeout(shadowTimer);
    if (immediate) updateShadows(shared.uSunDir.value);
    else shadowTimer = setTimeout(() => updateShadows(shared.uSunDir.value), 180);
  };
  timeInput.addEventListener('input', () => applyTime(false));
  applyTime(true);
  weather = new Weather();
  scene.add(weather.group);
  const weatherButton = $('weather');
  const nextWeather = () => {
    weatherButton.textContent = `Thời tiết: ${weather.cycleMode().label} (K)`;
    weatherButton.blur();
  };
  weatherButton.addEventListener('click', nextWeather);
  const waterfalls = createWaterfalls();
  scene.add(waterfalls.group);
  const sound = new Soundscape();
  weather.onThunder = (d) => sound.thunder(d);
  const soundButton = $('sound');
  const toggleSound = async () => {
    soundButton.blur();
    soundButton.textContent = `Âm thanh: ${(await sound.toggle()) ? 'Bật' : 'Tắt'} (V)`;
  };
  soundButton.addEventListener('click', toggleSound);

  // ---- thanh quốc gia
  const bar = $('nations');
  const capitals = world.meta.regions.map((r) => settlements.sites.find((s) => s.region === r.id && s.kind === 'capital'));
  const button = (text, color, onClick) => {
    const b = document.createElement('button');
    b.textContent = text;
    if (color) b.style.borderBottomColor = color;
    b.addEventListener('click', () => {
      onClick();
      b.blur();
    });
    bar.appendChild(b);
  };
  button('0 Toàn cảnh', null, () => {
    controls.stopAuto();
    overview();
  });
  world.meta.regions.forEach((r, i) => button(`${i + 1} ${r.name}`, r.color, () => goCity(capitals[i])));
  button('T Bay tự động', null, () => {
    leaveCave();
    controls.startTour();
  });
  button('J Đền chùa', '#e8862a', () => nextPlace('temple'));
  button('N Quân sự', '#c0392b', () => nextPlace('fort'));
  button('G Hang động', '#7fd8ff', () => nextPlace('cave'));
  button('R Chủng tộc', '#b080ff', () => nextPlace('race'));
  button('Y Sinh cảnh', '#60d890', () => nextPlace('eco'));

  const toggleBorders = () => {
    const u = terrain.material.uniforms.uBorders;
    u.value = u.value ? 0 : 1;
  };
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT') return;
    if (e.code === 'Digit0') {
      controls.stopAuto();
      overview();
    }
    const n = /^Digit([1-7])$/.exec(e.code);
    if (n) {
      leaveCave();
      goCity(capitals[+n[1] - 1]);
    }
    if (e.code === 'KeyT') {
      leaveCave();
      controls.startTour();
    }
    if (e.code === 'KeyJ') nextPlace('temple');
    if (e.code === 'KeyN') nextPlace('fort');
    if (e.code === 'KeyG') nextPlace('cave');
    if (e.code === 'KeyR') nextPlace('race');
    if (e.code === 'KeyY') nextPlace('eco');
    if (e.code === 'KeyX') leaveCave();
    if (e.code === 'KeyV') toggleSound();
    if (e.code === 'KeyK') nextWeather();
    if (e.code === 'KeyB') toggleBorders();
    if (e.code === 'KeyL') labels.toggle();
    if (e.code === 'KeyM') minimap.toggle();
    if (e.code === 'KeyH') $('help').classList.toggle('hidden');
    if (e.code === 'KeyU') document.body.classList.toggle('clean');
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // tự hạ/nâng độ phân giải để giữ chuyển động mượt trên mọi máy
  const maxRatio = Math.min(window.devicePixelRatio, 1.5);
  let ratio = maxRatio, acc = 0, samples = 0;
  const adaptResolution = (raw) => {
    if (raw > 0.25 || document.hidden) return;
    acc += raw;
    if (++samples < 45) return;
    const avg = acc / samples;
    acc = samples = 0;
    const next = avg > 0.021 ? Math.max(0.65, ratio - 0.15) : avg < 0.0175 ? Math.min(maxRatio, ratio + 0.1) : ratio;
    if (next !== ratio) {
      ratio = next;
      renderer.setPixelRatio(ratio);
    }
  };

  const clock = new THREE.Timer();
  let time = 0;
  function frame() {
    clock.update();
    adaptResolution(clock.getDelta());
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    shared.uTime.value = time;
    controls.update(dt);

    // bay sát cửa hang thì vào trong; trong hang chỉ vẽ cảnh hang
    if (!caves.active && !controls.jump && !controls.tour) {
      const mouth = landmarks.places.cave.find((s) => s.mouth.distanceTo(camera.position) < 2.6);
      if (mouth) enterCave(mouth);
    }
    if (caves.active) {
      if (caves.wantsExit) leaveCave();
      else {
        camera.updateMatrixWorld();
        caves.render(renderer, camera, time);
        return;
      }
    }

    // mặt phẳng gần thay đổi theo độ cao để tránh z-fighting ở bờ biển
    const above = camera.position.y - Math.max(heightAt(camera.position.x, camera.position.z), 0);
    const near = THREE.MathUtils.clamp(above * 0.06, 0.5, 40);
    if (Math.abs(near - camera.near) > camera.near * 0.1) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    shared.uFogDensity.value = THREE.MathUtils.lerp(0.00042, 0.000045, THREE.MathUtils.smoothstep(camera.position.y, 80, 2200));

    weather.update(camera, dt);
    waterfalls.update(camera, renderer.domElement.height);
    sound.update(camera, dt, { rain: weather.rain, storm: weather.storm, night: shared.uNight.value, falls: waterfalls.falls });
    ocean.position.set(camera.position.x, 0, camera.position.z);
    terrain.update(camera);
    vegetation.update(camera);
    cover.update(camera);
    settlements.update(time, camera);
    landmarks.update(time, camera);
    races.update(time, camera);
    ecosystems.update(time, camera);
    wildlife.update(camera, time);
    birds.update(camera, time);
    life.update(camera, time, shared.uNight.value);
    effects.update(camera, time, dt, renderer.domElement.height);
    clouds.update(camera, dt);
    renderer.render(scene, camera);

    labels.update(camera);
    minimap.update(camera, controls.yaw);
    hud.update(camera, controls);
  }
  renderer.setAnimationLoop(frame);
  $('loading').remove();

  // tiện cho việc kiểm tra từ console
  window.__world = { ecosystems, wildlife, races, landmarks, caves, enterCave, waterfalls, sound, weather, effects, life, cover, renderer, camera, controls, terrain, vegetation, settlements, frame, srcToWorld, heightAt, scene };
}

main().catch((err) => {
  console.error(err);
  $('loading').textContent = `Lỗi khi dựng thế giới: ${err.message}`;
});
