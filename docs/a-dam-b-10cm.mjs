// Cảnh thử nghiệm theo yêu cầu của anh (bản chuẩn 10 cm):
// "Nhân vật A chạy tới đấm nhân vật B · nhân vật B thủ thế, sau khi bị đấm văng/trượt ra xa đúng 10 cm,
//  rồi B chạy lại, bật nhảy lên không và đấm nhân vật A!"
import { Choreographer } from './choreography.js';

const scene = new Choreographer({ fps: 30 })
  .cast('A', {
    name: 'Võ sĩ A (Xanh)',
    desc: 'võ sĩ áo xanh, tốc độ nhanh, ra đòn dứt khoát',
    pos: ['-2.6m', 0, 0],
    face: 'B',
    pose: 'guard',
    color: '#65caff',
  })
  .cast('B', {
    name: 'Võ sĩ B (Cam)',
    desc: 'võ sĩ áo cam, thủ thế vững chắc, phản đòn bật nhảy mạnh mẽ',
    pos: ['80cm', 0, 0],
    face: 'A',
    pose: 'block',
    color: '#ff9865',
  })
  // Vạch mốc đo sàn bên cạnh B (80 cm -> 90 cm) để thấy trực quan độ trượt 10 cm trên khung 3D
  .prop('Mốc đứng ban đầu B (80 cm)', { shape: 'box', pos: ['80cm', '1cm', '-55cm'], size: [3, 2, 30], unit: 'cm', color: '#4ea8de', terrain: true })
  .prop('Mốc sau khi văng +10 cm (90 cm)', { shape: 'box', pos: ['90cm', '1cm', '-55cm'], size: [3, 2, 30], unit: 'cm', color: '#ff6b6b', terrain: true })

  .wait(0.25)

  // Pha 1: A chạy tới tung cú đấm mạnh -> B thủ thế đỡ cứng, trượt văng lùi chuẩn xác 10 cm!
  // Sau khi cú đấm bị B đỡ bật lại, A lùi chiến thuật 2.15 m để lấy thế thủ (tạo đà cho B phản công).
  .strike({
    attacker: 'A',
    defender: 'B',
    approach: 'run',
    move: 'heavy_punch',
    side: 'R',
    defense: 'block',
    hitstop: 0.06,
    reaction: { type: 'skid_back', distance: '10cm' },
    afterStrike: { type: 'retreat', distance: '2.15m', speed: 1.85 },
    note: 'Pha 1: A chạy tới đấm mạnh · B thủ thế đỡ, trượt văng đúng 10 cm',
  })

  .wait(0.12)

  // Pha 2: B bứt tốc chạy lại, bật nhảy cao 52 cm và tung cú đấm nhảy (Superman Jump-Punch) trúng ngực A!
  .strike({
    attacker: 'B',
    defender: 'A',
    approach: 'run',
    approachSpeed: 3.6,
    move: 'jump_punch',
    side: 'R',
    jumpHeight: '52cm',
    jumpDistance: '1.35m',
    target: 'chest',
    defense: 'hit',
    hitstop: 0.06,
    reaction: { type: 'hit_stagger', distance: '65cm' },
    note: 'Pha 2: B chạy lại, bật nhảy lên không và đấm trúng ngực A!',
  })

  .autoCamera({ mode: 'combat_dynamic' })
  .compile({ tail: 0.6 });
