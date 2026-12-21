import { OrcHall } from './orc/royal.js';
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
import { createWaterfalls, waterfallView } from './waterfalls.js';
import { Soundscape } from './audio.js';
import { createSettlements, Birds } from './settlements.js';
import { FlyControls } from './controls.js';
import { createLandmarks } from './landmarks.js';
import { planKingdoms, reserveRealm } from './kingdom.js';
import { createArmy } from './army.js';
import { createTrade } from './trade.js';
import { createCrowds } from './crowds.js';
import { createOrcCapital } from './orcCapital.js';
import { CaveSystem } from './cave.js';
import { createRaces } from './races.js';
import { Wildlife } from './wildlife.js';
import { createEcosystems } from './ecosystems.js';
import { createWonders, reserveWonders } from './wonders.js';
import { loadBlendModels } from './blendModels.js';
import { LodSwitch } from './lodSwitch.js';
import { applyWorldSize } from './worldScale.js';
import { Outline } from './outline.js';
import { SoftShade } from './softShade.js';
import { HallSystem } from './hall.js';
import { TownClutter } from './townClutter.js';
import { DesertDetail } from './desertDetail.js';
import { ForestFloor } from './forestFloor.js';
import { Countryside } from './countryside.js';
import { Shoreline } from './shoreline.js';
import { Highlands } from './highlands.js';
import { Riverside } from './riverside.js';
import { Wetlands } from './wetlands.js';
import { Roadside } from './roadside.js';
import { Festival } from './festival.js';
import { Critters } from './critters.js';
import { Sacred } from './sacred.js';
import { NightSky } from './nightsky.js';
import { Orchard, orchardModels } from './orchard.js';
import { Workcamps } from './workcamps.js';
import { Hotsprings } from './hotsprings.js';
import { Ruins } from './ruins.js';
import { Fishing } from './fishing.js';
import { Steppe } from './steppe.js';
import { Terraces } from './terraces.js';
import { Pottery } from './pottery.js';
import { Sunflowers } from './sunflowers.js';
import { SaltFields } from './saltfields.js';
import { Bamboo } from './bamboo.js';
import { Coracles } from './coracles.js';
import { Banyan } from './banyan.js';
import { MonkeyBridge } from './monkeybridge.js';
import { Pasture } from './pasture.js';
import { Ferry } from './ferry.js';
import { Market } from './market.js';
import { Torii } from './torii.js';
import { Garden } from './garden.js';
import { Temple } from './temple.js';
import { Castle } from './castle.js';
import { BonOdori } from './bonodori.js';
import { swapBlend } from './models.js';
import { Labels, Hud, Minimap } from './ui.js';
import { captureFrame, downloadCanvas } from './capture.js';
import { settings, captureSize, captureLabel, createSettingsPanel } from './settings.js';

const $ = (id) => document.getElementById(id);

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  $('app').appendChild(renderer.domElement);

  await loadWorld();
  shared.uNoise.value = world.tex.noise;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 1, 80000);

  const terrain = new Terrain();
  const ocean = createOcean();
  const clouds = new Clouds();
  const faunaModels = loadBlendModels(new URL('models/fauna.glb', document.baseURI).href);
  const biomeModels = loadBlendModels(new URL('models/biomes.glb', document.baseURI).href);
  const villageModels = loadBlendModels(new URL('models/hamlets.glb', document.baseURI).href);
  const genTrees = loadBlendModels(new URL('models/treegen.glb', document.baseURI).href);
  const wetModels = loadBlendModels(new URL('models/wetland.glb', document.baseURI).href);
  const riverModels = loadBlendModels(new URL('models/river.glb', document.baseURI).href);
  const shoreModels = loadBlendModels(new URL('models/shore.glb', document.baseURI).href);
  const propModels = loadBlendModels(new URL('models/props.glb', document.baseURI).href);
  const ravineModels = loadBlendModels(new URL('models/ravine.glb', document.baseURI).href);
  const settlements = createSettlements();
  terrain.setCities(settlements.sites);
  reserveWonders(settlements.clearings); // đền chùa, làng chủng tộc, sinh cảnh tránh vùng kỳ cảnh
  // vương quốc: kinh đô, quân đội, giao thương theo quy hoạch kingdom.js (docs/vuong-quoc.md)
  const realm = planKingdoms(settlements.sites);
  reserveRealm(realm, settlements.clearings);
  terrain.setCities(settlements.sites); // ô phố kinh đô quay theo trục cổng chính
  const army = createArmy(realm, { settlements });
  const trade = createTrade(realm, { settlements });
  const crowds = createCrowds(realm, { settlements });
  const orcCapital = createOrcCapital(realm, { settlements });
  scene.add(army.group, trade.group, crowds.group, orcCapital.group);
  const birds = new Birds();
  const extras = loadBlendModels(new URL('models/accents.glb', document.baseURI).href);
  const grotto = await loadBlendModels(new URL('models/grotto.glb', document.baseURI).href);
  const fauna = await faunaModels;
  const life = new Life(settlements, fauna);
  const landmarks = createLandmarks(settlements, grotto); // trước Effects: góp khói hương, khói lửa
  const races = createRaces(settlements, await villageModels);
  const taken = [...races.places, ...landmarks.places.temple, ...landmarks.places.fort, ...landmarks.places.cave];
  const ecosystems = createEcosystems(settlements, taken, { ...(await biomeModels), ...fauna }); // trước Effects để có hơi nước suối nóng
  scene.add(ecosystems.group);
  // bỏ vùng giữ chỗ tạm: rừng và cỏ vẫn mọc quanh kỳ cảnh, chỉ lõi công trình là trống
  for (let i = settlements.clearings.length - 1; i >= 0; i--) if (settlements.clearings[i].reserve) settlements.clearings.splice(i, 1);
  const blend = await loadBlendModels(new URL('models/wonders.glb', document.baseURI).href);
  const accents = await extras;
  const ravine = await ravineModels;
  const waterfalls = createWaterfalls(ravine);
  const vegetation = new Vegetation(ravine, waterfalls.inStream, await genTrees);
  const cover = new GroundCover({ ...accents, ...ravine }, waterfalls.inStream, await genTrees);
  settlements.addDetail({ ...blend, ...accents });
  const wonders = createWonders(settlements, blend);
  scene.add(wonders.group);
  // chi tiết cận cảnh: sân nhà phố làng, sa mạc, tầng rừng, đồng quê (mẫu Blender props.glb)
  const props = await propModels;
  const yards = new TownClutter(settlements, props);
  const desert = new DesertDetail(settlements, props);
  const forestFloor = new ForestFloor(settlements, props);
  forestFloor.inStream = waterfalls.inStream;
  const countryside = new Countryside(settlements, props);
  const shoreKit = await shoreModels;
  const shore = new Shoreline(settlements, shoreKit);
  const highlands = new Highlands(settlements, shoreKit);
  const riverside = new Riverside(settlements, await riverModels);
  const wetlands = new Wetlands(settlements, await wetModels);
  const roadside = new Roadside(settlements);
  const festival = new Festival(settlements);
  const critters = new Critters();
  const sacred = new Sacred(settlements);
  const nightSky = new NightSky();
  const camps = new Workcamps(settlements);
  const onsen = new Hotsprings(settlements);
  const ruins = new Ruins(settlements);
  const fishing = new Fishing(settlements);
  const steppe = new Steppe(settlements);
  const terraces = new Terraces(settlements);
  const pottery = new Pottery(settlements);
  const sunflowers = new Sunflowers(settlements);
  const saltFields = new SaltFields(settlements);
  const bamboo = new Bamboo(settlements);
  const banyan = new Banyan(settlements);
  const monkeyBridge = new MonkeyBridge(settlements);
  const ferry = new Ferry(settlements);
  const market = new Market(settlements, {}, (x, z) => banyan.occupiedAt(x, z) || pasture.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z));
  const torii = new Torii(settlements, (x, z) => banyan.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || terraces.occupiedAt(x, z));
  const garden = new Garden(settlements, (x, z) => torii.occupiedAt(x, z) || banyan.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || terraces.occupiedAt(x, z));
  const temple = new Temple(settlements, (x, z) => garden.occupiedAt(x, z) || torii.occupiedAt(x, z) || banyan.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || terraces.occupiedAt(x, z));
  const castle = new Castle(settlements, (x, z) => temple.occupiedAt(x, z) || garden.occupiedAt(x, z) || torii.occupiedAt(x, z) || banyan.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || terraces.occupiedAt(x, z));
  const odori = new BonOdori(settlements, (x, z) => castle.occupiedAt(x, z) || temple.occupiedAt(x, z) || garden.occupiedAt(x, z) || torii.occupiedAt(x, z) || banyan.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || terraces.occupiedAt(x, z));
  const pasture = new Pasture(settlements, {}, (x, z) => odori.occupiedAt(x, z) || castle.occupiedAt(x, z) || temple.occupiedAt(x, z) || garden.occupiedAt(x, z) || torii.occupiedAt(x, z) || steppe.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || pottery.occupiedAt(x, z) || terraces.occupiedAt(x, z) || banyan.occupiedAt(x, z));
  const coracles = new Coracles(settlements, {}, (x, z) => saltFields.occupiedAt(x, z));
  cover.avoid = (x, z) => saltFields.panAt(x, z) || coracles.clearAt(x, z) || torii.occupiedAt(x, z) || garden.occupiedAt(x, z) || temple.occupiedAt(x, z) || castle.occupiedAt(x, z) || odori.occupiedAt(x, z);
  vegetation.avoid = (x, z) => steppe.occupiedAt(x, z) || terraces.occupiedAt(x, z) || pottery.occupiedAt(x, z) || sunflowers.occupiedAt(x, z) || saltFields.occupiedAt(x, z) || bamboo.occupiedAt(x, z) || coracles.occupiedAt(x, z) || banyan.occupiedAt(x, z) || pasture.occupiedAt(x, z) || ferry.occupiedAt(x, z) || market.occupiedAt(x, z) || torii.occupiedAt(x, z) || garden.occupiedAt(x, z) || temple.occupiedAt(x, z) || castle.occupiedAt(x, z) || odori.occupiedAt(x, z);
  // cây vườn gần: mẫu Blender cGenApple / cGenOrange / cGenPeach, cao bằng mẫu thô
  const orchard = new Orchard(settlements, swapBlend(orchardModels(), await genTrees, { appleTree: 'cGenApple', orangeTree: 'cGenOrange', peachTree: 'cGenPeach' }));
  scene.add(yards.group, desert.group, forestFloor.group, countryside.group, shore.group, highlands.group, riverside.group, wetlands.group, roadside.group, festival.group, critters.group, sacred.group, nightSky.group, orchard.group, camps.group, onsen.group, ruins.group, fishing.group, steppe.group, terraces.group, pottery.group, sunflowers.group, saltFields.group, bamboo.group, coracles.group, banyan.group, monkeyBridge.group, pasture.group, ferry.group, market.group, torii.group, garden.group, temple.group, castle.group, odori.group);
  const wildlife = new Wildlife(settlements);
  scene.add(wildlife.group);
  const effects = new Effects(settlements);
  scene.add(cover.group, life.group, effects.group, landmarks.group, races.group);
  scene.add(createSky(), terrain.mesh, ocean, vegetation.group, settlements.group, birds.mesh, clouds.mesh);
  const outline = new Outline();
  const softShade = new SoftShade(); // bóng khe góc: lúc chụp phim, hoặc cả lúc xem
  // vẽ cảnh ngoài trời: phong cách anime đi qua lớp viền nét
  const lodSwitch = new LodSwitch(scene); // đổi bản giảm đa giác đã duyệt theo khoảng cách
  const drawWorld = () => {
    const ink = settings.style === 'anime' ? outline : null;
    if (enableRoyal && royal.draw(renderer, scene, camera, time, ink)) return; // đại sảnh orc thấy qua cổng
    if (ink) ink.render(renderer, scene, camera);
    else renderer.render(scene, camera);
  };

  const controls = new FlyControls(camera, renderer.domElement);
  const goCity = (s) => controls.flyTo(s.wx, s.wz, s.kind === 'capital' ? 34 : 24, s.kind === 'capital' ? 52 : 38);
  const labels = new Labels(settlements.sites, goCity);
  const hud = new Hud(settlements.sites);
  const minimap = new Minimap((x, z) => {
    leaveCave();
    controls.flyTo(x, z, 70, 100);
  });

  const caves = new CaveSystem(grotto);
  const hall = new HallSystem();
  const royal = new OrcHall(orcCapital.group);
  const enableRoyal = new URLSearchParams(location.search).get("hall") !== "old";
  // cảnh trong nhà đang mở (hang động hoặc chính điện)
  const inside = () => (caves.active ? caves : hall.active ? hall : null);
  const leaveCave = () => inside()?.leave(camera, controls);
  const goPlace = (s) => {
    leaveCave();
    controls.flyTo(s.wx, s.wz, s.view[0], s.view[1], s.view[2]);
  };
  if (army.places.length) landmarks.places.fort = army.places; // phím N bay tới đại doanh, biên ải
  landmarks.places.race = races.places;
  landmarks.places.eco = ecosystems.places;
  landmarks.places.wonder = wonders.places;
  labels.addPlaces(landmarks.places, goPlace);
  // lần lượt đi qua từng địa điểm cùng loại
  const cursor = { temple: -1, fort: -1, cave: -1, race: -1, eco: -1, wonder: -1 };
  const nextPlace = (kind) => {
    const list = landmarks.places[kind];
    if (!list.length) return;
    cursor[kind] = (cursor[kind] + 1) % list.length;
    goPlace(list[cursor[kind]]);
  };
  const enterCave = (s) => {
    caves.enter(s, camera, controls, landmarks.places.cave.indexOf(s));
    $('caveName').textContent = s.name;
    $('sanctuary').hidden = false;
    $('sanctuary').textContent = grotto.lotusSanctum && grotto.votive ? 'Đài sen (I)' : 'Bàn thờ (I)';
  };
  $('sanctuary').addEventListener('click', () => caves.viewSanctuary(controls));
  $('leaveCave').addEventListener('click', leaveCave);

  const overview = () => {
    leaveCave();
    const tilt = 1.36;
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const distance = (Math.max(world.sizeZ * Math.sin(tilt), world.sizeX / camera.aspect) / Math.tan(halfFov)
      + world.sizeZ * Math.cos(tilt)) * 0.53;
    controls.place(world.originX, distance * Math.sin(tilt), world.originZ + distance * Math.cos(tilt), 0, -tilt);
  };
  overview();
  // Optional camera bookmark for reviewing the gate, including on a subdirectory deployment.
  const bookmark = new URLSearchParams(location.search).get('view');
  if (bookmark === 'orc-hall' || bookmark === 'orc-gate' || bookmark === 'orc-court') {
    const fort = orcCapital.group.getObjectByName('orcFortress');
    if (fort?.count) {
      fort.updateWorldMatrix(true, false);
      const transform = new THREE.Matrix4();
      fort.getMatrixAt(0, transform);
      transform.premultiply(fort.matrixWorld);
      const wide = bookmark === 'orc-court';
      if (wide) {
        camera.fov = 35;
        camera.updateProjectionMatrix();
      }
      const eye = (wide ? new THREE.Vector3(68, 65, 150) : new THREE.Vector3(0, 14, 22.3)).applyMatrix4(transform);
      const dir = (wide ? new THREE.Vector3(0, 6, 18) : new THREE.Vector3(0, 14.7, 9)).applyMatrix4(transform).sub(eye);
      controls.place(eye.x, eye.y, eye.z, Math.atan2(-dir.x, -dir.z), Math.atan2(dir.y, Math.hypot(dir.x, dir.z)));
    }
  }

  if (bookmark === "orc-hall" && enableRoyal && (await royal.preload(renderer, outline.rt))) royal.goIn(camera, controls);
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
  let fallIndex = -1;
  function nextWaterfall() {
    if (!waterfalls.falls.length) return;
    leaveCave();
    controls.stopAuto();
    fallIndex = (fallIndex + 1) % waterfalls.falls.length;
    const { eye, at } = waterfallView(waterfalls.falls[fallIndex]);
    const d = at.sub(eye);
    controls.place(eye.x, eye.y, eye.z, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }
  scene.add(waterfalls.group);
  window.__worldSize = applyWorldSize(scene); // cỡ chung cây / công trình / giống loài (worldScale.SIZE)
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
  const capitals = world.meta.regions.map((r) => {
    const s = settlements.sites.find((t) => t.region === r.id && t.kind === 'capital');
    if (s) return s;
    const c = (world.meta.allCities ?? []).find((k) => k.region === r.id && k.kind === 'capital'); // vùng không còn thành phố: bay tới chỗ cũ
    const [wx, wz] = c ? srcToWorld(c.x, c.y) : [0, 0];
    return { wx, wz, kind: 'region' };
  });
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
  button('F Thác nước', '#83dce5', nextWaterfall);
  button('G Hang động', '#7fd8ff', () => nextPlace('cave'));
  button('R Chủng tộc', '#b080ff', () => nextPlace('race'));
  button('Y Sinh cảnh', '#60d890', () => nextPlace('eco'));
  button('Z Kỳ cảnh', '#ffd27a', () => nextPlace('wonder'));


  const applyShade = () => {
    outline.shade = settings.shade === 'always' ? softShade : null;
    if (outline.shade) softShade.load().catch((err) => console.warn('Không tải được bóng khe góc', err));
  };

  // ---- chụp ảnh 4K siêu nét (P)
  let capturing = false;
  const shotButton = document.createElement('button');
  shotButton.textContent = captureLabel();
  shotButton.style.borderBottomColor = '#f0d060';
  const shoot = async () => {
    if (capturing) return;
    capturing = true;
    shotButton.blur();
    renderer.setAnimationLoop(null); // dừng thời gian để mọi ô cùng một khoảnh khắc
    try {
      if (settings.shade !== 'off') {
        await softShade.load().catch((err) => console.warn('Không tải được bóng khe góc', err));
        outline.shade = softShade;
      }
      const canvas = await captureFrame({
        renderer,
        camera,
        ...captureSize(),
        ss: settings.ss,
        wide: !!outline.shade && settings.style === 'anime',
        prepare: (viewH) => {
          camera.updateMatrixWorld();
          if (!inside()) updateScene(0, viewH);
        },
        draw: () => (inside() ? inside().render(renderer, camera, time) : drawWorld()),
        onProgress: (k) => (shotButton.textContent = `Đang chụp ${Math.round(k * 100)}%`),
      });
      const h = $('timeLabel').textContent.replace(':', 'h');
      const ext = settings.format === 'jpeg' ? 'jpg' : 'png';
      await downloadCanvas(canvas, `the-gioi-${canvas.width}x${canvas.height}-${h}-${Date.now().toString(36)}.${ext}`, settings.format);
    } catch (err) {
      console.error(err);
      alert(`Không chụp được: ${err.message}`);
    } finally {
      shotButton.textContent = captureLabel();
      capturing = false;
      applyShade();
      renderer.setAnimationLoop(frame);
    }
  };
  shotButton.addEventListener('click', shoot);
  bar.appendChild(shotButton);

  const toggleBorders = () => {
    panel.set('borders', !settings.borders);
    applySettings();
  };

  // ---- bảng cài đặt (O)
  const applySettings = () => {
    terrain.material.uniforms.uBorders.value = settings.borders ? 1 : 0;
    shared.uAnime.value = settings.style === 'anime' ? 1 : 0;
    applyShade();
    shotButton.textContent = captureLabel();
    ratio = settings.preview === 'saver' ? minRatio : maxRatio;
    acc = samples = 0;
    renderer.setPixelRatio(ratio);
  };
  const panel = createSettingsPanel({
    onChange: applySettings,
    status: () => `Đang vẽ ${ratio.toFixed(2).replace(/\.?0+$/, '')} điểm ảnh/điểm màn hình (tối đa ${maxRatio}) · ${$('fps').textContent}`,
  });
  button('O Cài đặt', '#a0a8b8', () => panel.toggle());
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.target.tagName === 'INPUT') return;
    if (e.code === 'Digit0') {
      controls.stopAuto();
      overview();
    }
    const n = /^Digit([1-8])$/.exec(e.code);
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
    if (e.code === 'KeyF' && !e.repeat) nextWaterfall();
    if (e.code === 'KeyG') nextPlace('cave');
    if (e.code === 'KeyR') nextPlace('race');
    if (e.code === 'KeyY') nextPlace('eco');
    if (e.code === 'KeyZ') nextPlace('wonder');
    if (e.code === 'KeyI' && caves.active) caves.viewSanctuary(controls);
    if (e.code === 'KeyX') leaveCave();
    if (e.code === 'KeyV') toggleSound();
    if (e.code === 'KeyK') nextWeather();
    if (e.code === 'KeyB') toggleBorders();
    if (e.code === 'KeyL') labels.toggle();
    if (e.code === 'KeyM') minimap.toggle();
    if (e.code === 'KeyH') $('help').classList.toggle('hidden');
    if (e.code === 'KeyU') document.body.classList.toggle('clean');
    if (e.code === 'KeyP') shoot();
    if (e.code === 'KeyO') panel.toggle();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Giữ chuyển động mượt mà không làm hình mờ: bắt đầu ở độ nét gốc của màn hình (Retina = 2),
  // chỉ hạ khi máy thật sự không theo kịp và không bao giờ thấp hơn 1 điểm ảnh/điểm màn hình.
  // Ảnh dùng làm phim thì chụp bằng phím P, luôn ở chất lượng tối đa bất kể máy nhanh hay chậm.
  const maxRatio = window.devicePixelRatio;
  const minRatio = Math.min(1, maxRatio);
  let ratio = maxRatio, acc = 0, samples = 0;
  const adaptResolution = (raw) => {
    if (raw > 0.25 || document.hidden || capturing || settings.preview !== 'auto') return;
    acc += raw;
    if (++samples < 45) return;
    const avg = acc / samples;
    acc = samples = 0;
    const next = avg > 0.024 ? Math.max(minRatio, ratio - 0.1) : avg < 0.018 ? Math.min(maxRatio, ratio + 0.1) : ratio;
    if (next !== ratio) {
      ratio = next;
      renderer.setPixelRatio(ratio);
    }
  };

  applySettings();

  // cập nhật mọi thứ trong cảnh theo camera; viewH là chiều cao khung hình (điểm ảnh) để tính cỡ hạt
  function updateScene(dt, viewH) {
    // mặt phẳng gần thay đổi theo độ cao để tránh z-fighting ở bờ biển
    const above = camera.position.y - Math.max(heightAt(camera.position.x, camera.position.z), 0);
    const near = royal.active ? 0.15 : THREE.MathUtils.clamp(above * 0.06, 0.5, 40);
    if (Math.abs(near - camera.near) > camera.near * 0.1) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    shared.uFogDensity.value = THREE.MathUtils.lerp(0.00042, 0.000045, THREE.MathUtils.smoothstep(camera.position.y, 80, 2200));

    weather.update(camera, dt);
    waterfalls.update(camera, viewH);
    sound.update(camera, dt, { rain: weather.rain, storm: weather.storm, night: shared.uNight.value, falls: waterfalls.falls });
    ocean.position.set(camera.position.x, 0, camera.position.z);
    terrain.update(camera);
    for (const m of [army, trade, crowds, orcCapital]) m.update(camera, shared.uTime.value, shared.uNight.value, +timeInput.value);
    vegetation.update(camera);
    cover.update(camera);
    yards.update(camera, time);
    desert.update(camera, time);
    forestFloor.update(camera, time);
    countryside.update(camera, time);
    shore.update(camera);
    highlands.update(camera);
    riverside.update(camera);
    wetlands.update(camera);
    roadside.update(camera);
    sacred.update(camera);
    orchard.update(camera, shared.uTime.value);
    camps.update(camera, shared.uTime.value);
    onsen.update(camera, shared.uTime.value);
    ruins.update(camera, shared.uTime.value);
    fishing.update(camera, shared.uTime.value);
    steppe.update(camera, shared.uTime.value);
    terraces.update(camera, shared.uTime.value);
    pottery.update(camera, shared.uTime.value);
    sunflowers.update(camera, shared.uTime.value, +timeInput.value);
    saltFields.update(camera, shared.uTime.value);
    bamboo.update(camera, shared.uTime.value);
    coracles.update(camera, shared.uTime.value);
    banyan.update(camera, shared.uTime.value);
    monkeyBridge.update(camera, shared.uTime.value);
    pasture.update(camera, shared.uTime.value);
    ferry.update(camera, shared.uTime.value);
    market.update(camera, shared.uTime.value);
    torii.update(camera, shared.uTime.value);
    garden.update(camera, shared.uTime.value);
    temple.update(camera, shared.uTime.value);
    castle.update(camera, shared.uTime.value);
    odori.update(camera, shared.uTime.value);
    festival.update(camera, shared.uTime.value, +timeInput.value);
    critters.update(camera, shared.uTime.value, +timeInput.value);
    nightSky.update(camera, shared.uTime.value, +timeInput.value);
    settlements.update(time, camera);
    landmarks.update(time, camera);
    races.update(time, camera);
    ecosystems.update(time, camera);
    wonders.update(time, camera);
    wildlife.update(camera, time);
    birds.update(camera, time);
    life.update(camera, time, shared.uNight.value);
    effects.update(camera, time, dt, viewH);
    clouds.update(camera, dt);
  }

  const clock = new THREE.Timer();
  let time = 0;
  function frame() {
    clock.update();
    adaptResolution(clock.getDelta());
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt;
    shared.uTime.value = time;
    controls.update(dt);
    if (enableRoyal) royal.update(camera, controls, renderer, outline.rt);

    // bay sát cửa hang thì vào trong; trong hang chỉ vẽ cảnh hang
    if (!inside() && !controls.jump && !controls.tour) {
      const mouth = landmarks.places.cave.find((s) => s.mouth.distanceTo(camera.position) < 2.6);
      if (!inside() && mouth) enterCave(mouth);
      const d = wonders.door;
      if (!inside() && d && Math.hypot(d.x - camera.position.x, d.y - camera.position.y, d.z - camera.position.z) < 2.6) {
        $('sanctuary').hidden = true;
        hall.enter(d, camera, controls);
        $('caveName').textContent = `${d.name} · Chính điện`;
      }
    }
    const room = inside();
    if (room) {
      if (room.wantsExit) leaveCave();
      else {
        camera.updateMatrixWorld();
        room.render(renderer, camera, time);
        return;
      }
    }

    // quay lưng với cửa trong đại sảnh orc: bên ngoài không thấy nên khỏi tính
    if (!royal.blind(camera)) {
      updateScene(dt, renderer.domElement.height);
      lodSwitch.update(camera);
    }
    drawWorld();

    labels.update(camera);
    minimap.update(camera, controls.yaw);
    hud.update(camera, controls);
  }
  renderer.setAnimationLoop(frame);
  $('loading').remove();

  // tiện cho việc kiểm tra từ console
  window.__world = { outline, softShade, realm, army, trade, crowds, orcCapital, odori, castle, temple, garden, torii, market, ferry, pasture, monkeyBridge, banyan, coracles, bamboo, saltFields, sunflowers, pottery, terraces, steppe, fishing, ruins, onsen, camps, orchard, nightSky, sacred, critters, festival, roadside, wetlands, riverside, shore, highlands, yards, desert, forestFloor, countryside, wonders, hall, royal, inside, shoot, captureFrame, updateScene, ecosystems, wildlife, races, landmarks, caves, enterCave, waterfalls, sound, weather, effects, life, cover, renderer, camera, controls, terrain, vegetation, settlements, frame, srcToWorld, heightAt, scene };
}

main().catch((err) => {
  console.error(err);
  $('loading').textContent = `Lỗi khi dựng thế giới: ${err.message}`;
});
