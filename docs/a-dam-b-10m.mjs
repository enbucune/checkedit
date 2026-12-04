// Cảnh thử nghiệm (bản Anime đại chiến — trường hợp ý anh là văng xa 10 m = 1000 cm):
// "A chạy tới đấm B · B thủ thế nhưng bị lực đấm hất văng xa 10 m, rồi B chạy nước rút quay lại nhảy đấm A!"
import { Choreographer } from './choreography.js';

const scene = new Choreographer({ fps: 30, floorCm: [2800, 2, 1600] })
  .cast('A', {
    name: 'Võ sĩ A (Xanh)',
    desc: 'võ sĩ áo xanh tung cú đấm xung kích cực mạnh',
    pos: ['-3.2m', 0, 0],
    face: 'B',
    pose: 'guard',
    color: '#65caff',
  })
  .cast('B', {
    name: 'Võ sĩ B (Cam)',
    desc: 'võ sĩ áo cam thủ thế chịu lực văng 10 m rồi bứt tốc phản công',
    pos: ['0.8m', 0, 0],
    face: 'A',
    pose: 'block',
    color: '#ff9865',
  })
  .wait(0.25)

  // Pha 1: A chạy lao vào đấm B -> B khóa tay thủ thế nhưng bị thổi văng lùi đúng 10 m!
  .strike({
    attacker: 'A',
    defender: 'B',
    approach: 'dash',
    move: 'heavy_punch',
    side: 'R',
    defense: 'block',
    hitstop: 0.08,
    reaction: { type: 'skid_back', distance: '10m' },
    note: 'Pha 1: A lao tới đấm toàn lực · B thủ thế bị đẩy văng xa 10 m',
  })

  .wait(0.2)

  // Pha 2: Từ khoảng cách 10 m, B bứt tốc chạy ngược trở lại, bật nhảy cao 65 cm đấm gục A!
  .strike({
    attacker: 'B',
    defender: 'A',
    approach: 'dash',
    approachSpeed: 5.4,
    move: 'jump_punch',
    side: 'R',
    jumpHeight: '65cm',
    jumpDistance: '1.6m',
    target: 'chest',
    defense: 'hit',
    hitstop: 0.08,
    reaction: { type: 'knockback', distance: '3.2m', height: '75cm' },
    note: 'Pha 2: B chạy nước rút 10 m quay lại, bật nhảy đấm văng A!',
  })

  .autoCamera({ mode: 'combat_dynamic' })
  .compile({ tail: 0.7 });
