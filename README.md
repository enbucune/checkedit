# Bản Đồ Thế Giới 3D

Thế giới Three.js dựng từ `public/map.webp`: 8 quốc gia, 32 thành phố, bay lượn tự do.
Làng xóm và công trình được quy hoạch theo địa hình: xem [docs/quy-hoach.md](docs/quy-hoach.md).

## Chạy

```bash
npm install
```

```bash
npm run dev
```

Chơi trực tuyến: https://enbucune.github.io/meochano2/ (tự cập nhật mỗi khi đẩy lên nhánh `main`).

Mở http://localhost:5173 . Bản tĩnh để đưa lên máy chủ: `npm run build` (kết quả trong `dist/`).

## Sự sống trong thế giới

- **Cây cỏ:** 11 loại cây (thông, thông tuyết, cây lá rộng, cổ thụ, đào, phong đỏ, tre, bách, cọ, xương rồng) và đá;
  cỏ, hoa, bụi, lau sậy mọc quanh nơi đang bay và lay theo gió.
- **Con người:** làng quê, ruộng, đụn rơm, bãi rào, cối xay gió quay, chợ, cờ, cầu, bến thuyền, hải đăng;
  người và xe ngựa đi trên đường; cư dân đi lại trong phố (đêm vắng hơn); ruộng có luống và nông dân làm đồng quanh làng;
  công trình có vân ngói, gạch khi nhìn gần.
- **Động vật:** trâu, bò, cừu, ngựa, hươu, đoàn lạc đà, cá heo, cá voi, chim, bướm, vịt bơi trên sông hồ (có thuyền nan đi kèm vài khúc).
- **Không khí:** khói bếp; tuyết ở phương bắc, cánh hoa, lá đỏ, bụi cát tùy vùng; đom đóm, đèn trời, pháo hoa và dãy đèn lồng đỏ ở kinh đô ban đêm; khinh khí cầu.
- **Thời tiết & nước:** mưa, giông có sấm chớp, cầu vồng sau mưa, thác nước trên núi.
- **Âm thanh:** gió, sóng, mưa, thác, chim, dế, sấm, tổng hợp trong trình duyệt (mặc định tắt).

## Chi tiết cận cảnh khi bay thấp

Khi bay sát đất (dưới khoảng 80 đơn vị), bốn lớp đồ vật được dựng quanh camera theo từng ô:

- **Phố làng** (`src/townClutter.js`): sân lát đá, hàng rào, giếng, chum vại, xe cút kít, luống rau, khóm hoa,
  dây phơi, ghế, sạp chợ ở trung tâm, đèn, thùng hàng.
- **Sa mạc** (`src/desertDetail.js`): gợn và cồn cát, cỏ khô, cụm xương rồng, cây chết, đá phong hóa, xương và sọ thú,
  phế tích, lều du mục có lạc đà, vết đoàn buôn, ốc đảo có cọ.
- **Tầng rừng** (`src/forestFloor.js`): gỗ đổ phủ rêu, gốc rỗng, cây con, bụi phỉ, dương xỉ tổ chim, nấm phễu, bụi gai,
  đá rêu, thảm lá rụng, cây có tổ ong, cây bị sét đánh.
- **Đồng quê** (`src/countryside.js`): cột mốc, miếu, quán nước, tường đá, đèn đá, xe bò dọc đường;
  cây đơn, tảng đá, đống rơm, cổng, chuồng, bù nhìn, giếng, cầu ván, vệt hoa dại trên đồng.

- **Bờ biển, bờ hồ** (`src/shoreline.js`): đá bãi, vỏ ốc, sao biển, vũng triều ở mép nước; gỗ trôi, cỏ cát trên bãi;
  thuyền úp quay ra biển, giàn phơi lưới, chòi chài trên cọc.
- **Núi cao** (`src/highlands.js`, từ khoảng 1.200 m): đá vụn, mỏm đá, hoa núi, cỏ khô, đụn tuyết trên cao,
  thông chết, mô đá, dây cờ phướn, am ẩn sĩ.

- **Ven sông** (`src/riverside.js`): đá cuội bờ sông, lá súng có hoa, lờ tre ở chỗ nông; bến giặt có bậc đá, guồng nước
  ở mép nước, thuyền nan có mui buộc bờ, lửa trại có nồi treo (sáng về đêm), hàng đá kê lối qua đoạn sông hẹp,
  đèn hoa đăng hình sen thả trôi gần thành phố (sáng về đêm). Mẫu Blender `public/models/river.glb` (`tools/blender/river.py`).

![Mẫu ven sông](tools/blender/river.png)

- **Guồng nước có việc**: bánh guồng quay, gáo múc nước đổ vào máng tre, máng dẫn qua bờ xuống ruộng mạ ngập nước;
  bọt trắng quẫy dưới chân guồng. Lửa trại phập phồng.
- **Đầm lầy và đồng tuyết** (`src/wetlands.js`): gốc mục, cây chết đứng trong nước, sậy, nấm phát sáng về đêm,
  ếch trên lá súng, vũng rêu, cầu ván, chòi trên cọc; đụn tuyết, thông nhỏ phủ tuyết, đá phủ tuyết, băng treo,
  vết chân thú, người tuyết, xe trượt bỏ lại, lửa trại bỏ hoang. Mẫu Blender `public/models/wetland.glb`
  (`tools/blender/wetland.py`).

![Mẫu đầm lầy và đồng tuyết](tools/blender/wetland.png)

- **Cây sát camera dựng trên khung cành TreeGen**: trong khoảng 62 đơn vị quanh camera, cây lá rộng, phong, anh đào,
  thông, thông tuyết, dừa thay bằng mẫu chi tiết; thêm bạch dương và liễu rủ ven sông làm biến thể của cây lá rộng.
  Khung cành và chùm lá lấy từ [TreeGen / ProcThreeTree](https://github.com/SamG-Coder/ProcThreeTree) (MIT),
  lưu ở `tools/blender/treegen/*.json`; `tools/blender/treegen.py` vẽ lại theo kiểu anime (tán phồng mềm, sáng dần
  lên ngọn, cây kim thành tầng váy răng cưa) và xuất `public/models/treegen.glb`.

![Cây anime trên khung TreeGen](tools/blender/treegen.png)

- **Cỏ và bụi kiểu anime**: lá cỏ cong ba khúc, gốc sẫm ngọn sáng; bụi trong 42 đơn vị quanh camera dùng mẫu
  dựng trên khung TreeGen (phỉ và đỗ quyên nở hoa, `cGenBush`, `cGenAzalea`).
- **Ven đường** (`src/roadside.js`, do Antigravity viết): vết bánh xe, vũng nước, sỏi giữa đường; cột chỉ đường,
  ghế đá, đèn đá sáng về đêm gần thị trấn, miếu nhỏ có nến, hàng rào gỗ, cột mốc, hoa dại, lá rụng, xe rơm bỏ lại.

- **Hoa dại anime**: khóm hoa trong 34 đơn vị quanh camera dùng mẫu Blender `cGenFlowers` (cúc, cánh bướm, hoa chuông,
  bông nến; cánh nhận màu riêng từng khóm).
- **Lễ hội** (`src/festival.js`, do Antigravity viết): diều giấy có dây và đuôi bay trên làng ban ngày, đèn trời
  bay lên từ 19h đến 2h, dây cờ đuôi nheo và đèn lồng đỏ giăng ngang phố, cột cờ lễ hội phấp phới theo gió.

- **Lúa và rau anime**: gần camera, khóm lúa có lá cong rủ và ba bông trĩu hạt (chín vàng hoặc còn xanh theo ruộng),
  rau thành bắp cải lá xoè (`cGenGrain`, `cGenVeg`).
- **Sinh vật nhỏ** (`src/critters.js`, do Antigravity viết): bướm và ong trên đồng hoa, chuồn chuồn trên mặt nước,
  cá nhảy khỏi sông hồ kèm vòng sóng và tia nước, vịt mẹ dắt vịt con với vệt sóng chữ V; ban đêm chỉ còn cá nhảy.

- **Tre và bách anime**: gần camera, khóm tre có đốt sáng, cành nhỏ và lá mũi mác rủ; cây bách thuôn như ngọn lửa
  ghép từ các chùm phồng (`cGenBamboo`, `cGenCypress`).
- **Lối lên đền** (`src/sacred.js`, do Antigravity viết): trên đồi rừng, chuỗi cổng torii đỏ nối nhau lên dốc,
  bậc đá phủ rêu, hai hàng đèn đá sáng đêm, tượng jizo đội mũ yếm đỏ, cây thiêng quấn dây shimenawa, bảng ema,
  hồ rửa tay có gáo tre, hòn đá thiêng buộc thừng.

- **Đá và xương rồng anime**: gần camera, đá thành tảng gãy góc mặt phẳng có mũ rêu và cỏ chân đá (`cGenRock`);
  ở sa mạc và núi tuyết là đá trơn có sỏi vụn (`cGenRockBare`); xương rồng thân múi, tay cong, gai trắng, hoa đỏ
  trên ngọn (`cGenCactus`).
- **Trời đêm** (`src/nightsky.js`, do Antigravity viết): cực quang xanh ngọc - tím gợn sóng ở phía bắc, mạnh hơn khi
  ở vùng lạnh hoặc trên cao; sao băng vụt qua; dải Ngân Hà lấp lánh khi trời thật tối.

- **Cỏ nến anime** ven sông, hồ: gần camera thành khóm lá dài cong rủ với bông nến nâu có kim trắng (`cGenReed`).
- **Vườn quanh làng** (`src/orchard.js`, do Codex viết): vườn táo, cam, đào xếp hàng có thang tựa cây, giỏ quả,
  hàng rào thấp; giàn nho và luống chè chạy theo đường đồng mức, người hái chè đội nón; tổ ong có ong bay quanh.

- **Cây ăn trái anime**: gần camera, cây táo, cam, đào trong vườn có tán tròn ghép chùm phồng, quả có cuống nằm trên
  tán và lủng lẳng dưới tán (`cGenApple`, `cGenOrange`, `cGenPeach`). Vườn tránh rừng và lùm cây để cây rừng không
  mọc chen vào hàng vườn.
- **Mỏ đá và trại đốn gỗ** (`src/workcamps.js`, do Codex viết): cách làng một quãng, mỏ đá trên sườn đồi có vách cắt
  bậc thang, đá khối xếp chồng, cần trục gỗ treo khối đá lắc nhẹ, xe chở đá, đục búa; trại gỗ ở bìa rừng có đống gỗ,
  gốc cây có vòng năm, ngựa cưa, rìu cắm gốc, xe trâu, lán tre, đống lửa bốc khói.

- **Dương xỉ anime**: gần camera dưới tán rừng, khóm lá kép cong vòm, lá chét thon dần về ngọn, đọt non cuộn xoắn
  (`cGenFern`).
- **Suối nước nóng** (`src/hotsprings.js`, do Codex viết): trên núi lạnh, 2-4 hồ xanh ngọc nối bậc có viền đá phủ
  tuyết, hơi nước bốc lên, ống tre dẫn nước, mái nghỉ, hàng rào, khỉ tuyết ngâm mình và ngồi trên đá.

- **Nấm anime**: gần camera, cụm nấm đỏ chấm trắng có vòng váy dưới mũ, xen nấm nâu nhỏ và lá cỏ (`cGenShroom`).
  Hơi nước suối nóng đặc và bốc cao hơn để nhìn rõ trên nền tuyết.
- **Tàn tích cổ trong rừng** (`src/ruins.js`, do Codex viết): xa làng, nền đá lát vỡ phủ rêu, hàng cột đá gãy đổ,
  cổng vòm có dây leo nở hoa, đầu tượng khổng lồ mắt nhắm nửa chìm trong đất, bậc đá lên bệ có viên pha lê xanh
  xoay chậm và đốm sáng lơ lửng.

- **Diên vĩ anime**: gần camera ven nước, khóm lá kiếm xòe quạt với ba bông tím có cánh rủ chấm vàng, cánh đứng
  và nụ thon (`cGenIris`).
- **Bến câu cá**: gần làng ven hồ và sông, cầu gỗ có người ngồi câu với phao nhấp nhô, xuồng có người chèo và đèn lồng,
  cá bạc nhảy vòng cung kèm vòng sóng loang, chòi vó tre, giàn phơi cá, lau sậy và lá sen (`src/fishing.js`).
- **Trại du mục trên đồng cỏ** (`src/steppe.js`, do Codex viết): xa làng, trên đồng cỏ bằng không ruộng, 2-4 lều tròn
  sọc đỏ - xanh có khói bếp, đàn cừu cúi gặm cỏ, dê, ngựa buộc cọc phe phẩy đuôi, chó chăn cừu, người chăn cầm gậy,
  đống đá thiêng cắm cờ phướn năm màu bay, dây phơi thảm, xe gỗ, thùng sữa, đống cỏ khô. Cây rừng chừa trống quanh trại.

- **Cây thùa anime**: gần camera trên sa mạc, hoa thị lá dày nhọn xanh lam có sọc mép vàng nhạt và gai nâu ở ngọn (`cGenAgave`).
- **Ruộng bậc thang** (`src/terraces.js`, do Antigravity viết): trên sườn đồi thoải gần làng, 4-8 bậc ruộng cong theo
  đường đồng mức, mỗi cụm một mùa (nước soi trời, lúa non, lúa chín), người cấy đội nón cúi lom khom, trâu kéo bừa,
  ống tre dẫn nước có tia nước, chòi canh mái rạ, bù nhìn có dải vải bay, cò trắng đứng và lượn quanh ruộng.
- Cây rừng chừa trống quanh trại du mục và ruộng bậc thang (`CellScatter.occupiedAt`); người và xe không còn lội trên
  mặt hồ ở đoạn đường ngập.

- **Đá phủ tuyết anime**: gần camera vùng lạnh, tảng đá có mũ tuyết dày mềm tràn mép, tuyết đọng quanh chân và vài
  cọng cỏ khô (`cGenRockSnow`).
- **Làng gốm ven sông** (`src/pottery.js`, do Antigravity viết): gần bờ sông, cách làng một quãng, lò rồng gạch đỏ
  4-6 khoang vòm gạch thấp gối nhau bò lên dốc dưới dãy mái rạ bậc thang, cửa lò rực cam, ống khói bốc khói, sân phơi chum vại bình chậu men nâu, xanh ngọc, lam
  trắng, lán tre có thợ ngồi bàn xoay đang quay, kệ phơi bình, đống củi, đống đất sét, xe cút kít, người gánh gốm.
- **Đồng hướng dương** (`src/sunflowers.js`, do Antigravity viết): gần làng trên đất thoải, thửa hướng dương xếp hàng
  thẳng có lối đi giữa, xen bông nhỏ và nụ xanh; hoa quay mặt theo mặt trời theo giờ (sáng hướng đông, chiều hướng
  tây, đêm cúi gục), ong và bướm bay quanh, cô gái đội mũ rơm xách giỏ đi dọc lối, hàng rào gỗ, ghế, bù nhìn, giỏ hạt.

- **Khúc gỗ mục anime**: gần camera dưới tán rừng, thân đổ vỏ nâu có rãnh, mặt cắt vòng năm, đệm rêu trên lưng,
  nấm kệ cam chìa ngang, nấm mũ đỏ, dương xỉ con và một cây non mọc lên từ gỗ (`cGenLog`).
- **Gốc cây nấm kệ anime**: gần camera dưới tán rừng, rễ bạnh xòe, vỏ rãnh dọc, mặt cắt vòng năm, nấm kệ kem - cam
  tầng tầng quanh sườn, rêu một bên, chồi non trên mặt cắt và nấm nhỏ dưới chân (`cGenStump`).
- **Sỏi cuội và cỏ nến gần camera**: viên sỏi đơn thay bằng cụm 5 viên cuội tròn nhẵn có vệt rêu và cọng cỏ
  (`cGenPebbles`); khóm cỏ nến ven nước dùng mẫu cỏ nến anime (`cGenReed`).
- **Bụi cỏ anime gần camera**: trong vòng 16 đơn vị quanh camera, bụi cỏ thường thay bằng 18 lá cong xòe hai tông
  xanh và hai cọng bông cỏ hạt kem (`cGenGrass`), vẫn nhận màu theo vùng.
- **Ruộng muối ven biển** (`src/saltfields.js`): trên dải bờ phẳng sát biển, lưới ô ruộng có bờ đất, ô nước chạt xanh
  xen ô muối trắng có vệt cào; đống muối hình nón xếp hàng trên bờ, lán tranh chứa bao muối, thúng muối, cào gỗ;
  diêm dân đội nón lá cào muối qua lại và người gánh hai thúng muối đi dọc bờ ruộng. Cỏ không mọc trong ô ruộng.
- **Lũy tre làng** (`src/bamboo.js`): vòng bụi tre cao vút bao quanh xóm, thân tre có đốt cong vươn ra ngoài, lá xoè
  rủ như lông chim đung đưa trong gió, bụi tre non xen giữa, măng nhú dưới gốc, thảm lá tre khô; vòng tre chừa lối vào
  đúng chỗ đường đất đi vào làng. Không có ở sa mạc, vùng lạnh, đất đỏ; cây rừng không mọc chen vào vòng tre.
- **Thuyền thúng làng chài** (`src/coracles.js`): trên bãi cát sát biển, thuyền thúng tròn đan tre trét hắc ín nằm
  ngửa và úp phơi đáy, mái chèo, nong tre phơi cá trên giá; ngoài khơi gần bờ thuyền thúng bập bềnh xoay nhẹ theo
  sóng, ngư dân đội nón ngồi chèo hoặc đứng quăng chài, hàng phao cam đánh dấu lưới. Cây cỏ không mọc đè lên thúng.
- **Cây đa đầu làng** (`src/banyan.js`): ở chỗ đường đất đi vào xóm, cây đa cổ thụ thân nhiều gốc, rễ phụ buông thõng,
  tán rộng xanh thẫm; dưới gốc miếu nhỏ mái ngói đỏ có bát hương khói bay, ghế ngồi dưới tán; bên kia đường quán nước
  mái lá có chõng tre, ấm trà, chum nước, nải chuối, cụ già khăn xếp ngồi uống trà và người dắt xe đạp dừng chân.
- **Cầu khỉ qua lạch** (`src/monkeybridge.js`): gần làng, ở đoạn lạch sông hẹp, cầu tre một thân bắc võng qua mặt nước
  theo hướng ngắn nhất, chân tre chéo chữ X cắm xuống lòng sông, tay vịn tre; em bé đội nón đeo cặp dang tay đi qua
  lại; bên bờ cầu ao ván gỗ có cô gái áo bà ba ngồi giặt đồ cạnh chậu quần áo.
- **Bãi chăn trâu thả diều** (`src/pasture.js`): trên bãi cỏ trống ngoài rìa làng, trâu đen sừng cong cúi gặm cỏ và
  nhích bước chậm, em bé ngồi lưng trâu thổi sáo, cò trắng đứng cạnh chân trâu; em bé khác thả diều, dây diều vút lên
  trời, cánh diều đỏ vàng đuôi dài đung đưa theo gió; đàn cò trắng vỗ cánh bay lượn vòng trên bãi.
- **Bến đò qua sông** (`src/ferry.js`, do GPT viết): gần làng, ở đoạn sông rộng vừa, hai cầu bến gỗ hai bờ đối diện có
  lán chờ mái lá, cột đèn lồng đỏ, cọc buộc thuyền, biển "Bến đò"; dây chão võng băng qua sông có phao cam; đò gỗ có
  lan can, người lái đội nón chống sào, khách gánh hàng và con dê, đi qua lại giữa hai bến, dừng đón khách rồi quay về,
  vệt sóng loang sau đò; trên bờ thùng hàng, giỏ và chó nằm ngủ.
- **Chợ quê ven đường** (`src/market.js`, do GPT viết): bãi đất phẳng cạnh đường ra làng, cổng tre biển "Chợ", hai dãy sạp
  mái vải sọc nhiều màu bán trái cây, rau, cá, gạo, gốm, hoa và quán phở bốc khói; người bán ngồi sạp, khách gánh hàng,
  xách giỏ, dắt xe đạp đi qua lại lối giữa; lồng gà, xe ba gác, giỏ, thùng.
- **Đền thần xã cổng torii** (`src/torii.js`): ~30% làng có sườn đồi phía sau (không trùng hướng đường vào làng) mở
  một đường hầm cổng torii đỏ son xếp dày leo dốc, đá lát bậc dưới chân; cổng lớn đầu đường có đôi đèn đá và đôi cáo đá
  quàng yếm đỏ; trên đỉnh là điện thờ mái đồng xanh có chigi, katsuogi, thừng shimenawa treo giấy shide, hòm công đức,
  dây chuông, giá thẻ ema, cây tuyết tùng thiêng quấn thừng, cô miko quét sân và khách chắp tay trước điện.
- **Vườn Nhật bên làng** (`src/garden.js`): ~1/4 làng có vườn trên đất phẳng cách làng ~38 m: ao xanh viền đá có lá súng,
  đàn cá koi đỏ trắng bơi vòng quanh ao, cầu cong taikobashi đỏ son có người đứng cho cá ăn, bãi sỏi trắng cào vân sóng
  quanh ba tảng đá, đèn đá yukimi ba chân, tùng tỉa tán mây, phong đỏ momiji, chậu đá tsukubai có ống tre, trà thất mái lá
  cửa giấy shoji.
- **Chùa làng có tháp năm tầng** (`src/temple.js`): ~1/5 làng có chùa trên sân sỏi trắng cách làng ~56 m: cổng tam môn đỏ
  treo đèn lồng giấy lớn, lối đá, chính điện mái ngói cong có chuông lắc và hòm công đức, tháp năm tầng chóp sorin chín vòng,
  gác chuông đồng, lư hương khói tỏa, đèn đá kasuga, anh đào có cánh hoa xoay bay, nhà sư và người khấn.
- **Thành Nhật bên làng** (`src/castle.js`): một số làng có thành cách ~92 m: hào nước vuông có lá sen, nền đá ishigaki
  loe chân, tường trắng mái ngói, hai lầu góc, cổng lầu với bậc đá và cầu gỗ qua hào, thiên thủ các bốn tầng có đầu hồi
  chidori, mái cong kara, cá vàng shachihoko trên nóc; võ sĩ giáp đỏ gác cổng, cờ nobori, anh đào bốn góc, ninja trên mái.
- **Hội Bon Odori bên làng** (`src/bonodori.js`): ~1/4 làng có bãi hội cách ~72 m: lầu yagura quấn vải sọc đỏ trắng có
  trống taiko và người đánh trống, tám dây đèn lồng đỏ chăng ra cột quanh bãi (sáng về đêm), hai vòng người mặc yukata
  múa quay ngược chiều nhau, sạp hàng hội vớt cá vàng, takoyaki, mặt nạ, kẹo táo, trẻ con xách túi cá vàng.
- **Thế giới bằng tiếng Nhật**: toàn bộ giao diện, cài đặt, tên vùng, thành phố, biển, chùa, đồn, hang, tộc, thú
  hiển thị bằng tiếng Nhật (bảng tên ở `src/ja.js`, tên trong `data/world.json` được dịch lúc nạp); biển hiệu 3D
  「市場」「渡し場」 dựng bằng điểm ảnh từ phông Hiragino; bản đồ nhỏ dùng `public/map-ja.webp` do `tools/mapja.py`
  xóa chữ Việt trên `map.webp` gốc rồi in lại tên Nhật.

Bờ nước, núi cao, ven sông, đầm lầy dùng chung khung `src/scatter.js` (rải theo ô quanh camera, dựng dần trong 2,5 ms mỗi khung hình) và
mẫu Blender `public/models/shore.glb` (`tools/blender/shore.py`).

![Mẫu bờ biển và núi cao](tools/blender/shore.png)

Giếng, sạp chợ, xe cút kít, chum, cây khô, sọ bò, gỗ đổ, miếu và bù nhìn dùng mẫu Blender trong
`public/models/props.glb` (thiếu tệp thì dùng hình dựng bằng mã).

![Mẫu đồ vật cận cảnh](tools/blender/props.png)

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- props --export public/models/props.glb
```

## Đền chùa, quân sự, hang động

- **Đền chùa (J):** 7 quần thể có tam quan, chính điện, tháp, lầu chuông, lư hương, sư tăng; Đại Phật Tự và
  Thiền viện Thạch Nham có đại tượng Phật; Kim Sa có đền kim tự tháp bậc. Miếu nhỏ rải quanh làng.
- **Quân sự (N):** 7 pháo đài/đại doanh có tường thành, doanh trại, máy bắn đá, bia tập, đội hình duyệt binh,
  lính tuần; thủy trại có chiến thuyền; phong hỏa đài trên đồi.
- **Hang động (G):** 6 cửa hang trên sườn núi. Bay sát cửa để vào bên trong (thạch nhũ, tinh thể, hồ ngầm,
  bàn thờ cổ); lùi ra cửa hoặc bấm X để rời hang.

Tên các địa danh này là hư cấu, không có trên bản đồ gốc.

## Chủng tộc (R)

10 làng của 7 tộc, mỗi tộc có kiến trúc, trang phục và sinh hoạt riêng: Tiên tộc (cây thế giới, nhà trên cây),
Orc (trại có hàng chông, sảnh chiến, sói cưỡi), Người Lùn (cổng đá, lò rèn, xe goòng),
Người Cá (thủy cung san hô), Tiên Nấm (nhà nấm), Khổng Lồ (vòng đá), Xà Nhân (ốc đảo).

## Động vật hoang dã

17 loài theo sinh cảnh (hổ, gấu trúc, gấu nâu, gấu trắng, sói, cáo, lợn rừng, thỏ, voi, khỉ, chim cánh cụt,
hạc, hồng hạc, cá sấu, bọ cạp, công, ếch), cùng rồng phương Đông, rồng cánh và phượng hoàng trên trời.

## Sinh cảnh đặc biệt (Y)

Rừng Nấm Khổng Lồ, Đầm Lầy U Minh, Đầm Sen Bách Hoa, Đồng Pha Lê, Rạn San Hô Ngũ Sắc,
Thung Lũng Hoa Đào, Suối Khoáng Nóng, Nghĩa Địa Rồng.

## Kỳ cảnh (Z)

Sáu bối cảnh dựng tay để quay phim, bấm `Z` để đi lần lượt. Địa hình quanh mỗi nơi được nắn lại
(`src/sculpt.js`, chạy ngay khi nạp bản đồ): đồi, vách núi, lòng hồ, vịnh, thung lũng suối, đường mòn,
rừng và đồng cỏ không ruộng, nên cây cối, làng mạc và đường sá dựng sau đều tự bám theo.

- **Phế tích Thánh Điện Lục Lâm**: đền đá phủ rêu, cổng sáng phù văn, nước tràn bậc xuống hồ sen,
  vòm và cột đổ, đa cổ thụ rủ dây leo, một cây hoa tím, vách đá có thác, tia nắng, đom đóm, bướm.
- **Làng biên ải Phong Tàn**: nhà tranh thủng mái, nhà sập cháy còn bốc khói, hàng rào cọc,
  cổng gãy, tháp canh cờ rách, xe đổ, thùng, sọt, tên cắm đất, dây phơi vải, quạ bay.
- **Cảng Vân Nhai**: thành bậc thang bên biển, thành trì trên đỉnh, đại lộ bậc đá, chợ cảng,
  cầu tàu, thuyền neo và thuyền buồm, đê chắn sóng có hai hải đăng, vòm đá ngoài khơi, thác chảy qua các bậc.
- **Kim Liên Tự**: chùa mái vàng, cổng tam quan, gác chuông, sư tử đá, đỉnh hương.
  **Bay sát cửa chính điện để vào trong**: cột son thếp vàng, chuông đồng, phướn, cửa kính hoa sen,
  sàn gỗ bóng phản chiếu với mandala, đàn thờ ngọn lửa sen, khói hương, tia nắng.
- **Cao nguyên Thiên Bộc**: núi bàn đổ thác xuống hồ, cầu vồng, vòm đá trên đỉnh, biển mây, đồng hoa, cá chép.
- **Cổ Thụ Vân Đỉnh**: cây khổng lồ trên núi bàn, rễ rủ qua vách, thác xuống sông uốn khúc, đồng oải hương.

## Lãnh thổ

Các nhóm được đặt cách xa nhau để không chạm trán: làng chủng tộc cách nhau hơn 320 đơn vị (640 km) và cách
rìa thị trấn hơn 150; bầy thú dữ cách bầy loài khác ít nhất 62 đơn vị khi chọn chỗ ở; đường bay của rồng,
phượng không giao nhau. Thế giới chưa có cơ chế phát hiện hay chiến đấu.

Tên chủng tộc, làng và sinh cảnh là hư cấu thêm vào, không có trên bản đồ gốc.

## Chất lượng hình trên máy yếu (Mac M1 8 GB)

- **Xem:** vẽ ở độ nét gốc của màn hình (Retina = 2 điểm ảnh/điểm). Nếu máy không theo kịp thì hạ dần nhưng
  không bao giờ thấp hơn 1, nên hình không bị nhoè như trước (trước đây tối đa 1,5 và có thể tụt xuống 0,65).
- **Mặt đất:** shader chỉ tính lớp nào thật sự có mặt (cát, đất đỏ, ruộng, rừng, đá, tuyết, đường). Ra hình như cũ,
  nhanh hơn khoảng 20% ở độ nét Retina.
- **Chụp ảnh làm phim (P):** ảnh 3840×2160 được vẽ ở 7680×4320 theo từng ô 1024 điểm (có MSAA), rồi gộp 2×2
  trong không gian màu tuyến tính. Mỗi điểm có khoảng 16 mẫu khử răng cưa. Mất khoảng 1–2 giây, cần thêm
  khoảng 100 MB RAM, và không phụ thuộc tốc độ khung hình lúc xem. Nhãn và giao diện không nằm trong ảnh.
  Tắt biên giới (B) trước khi chụp nếu không muốn thấy đường biên.
- **Cài đặt (O):** chọn độ nét khi xem (tự động / luôn nét nhất / tiết kiệm pin) và thông số chụp: khung hình
  16:9, 2.39:1, 4:3, 1:1, 9:16; cạnh dài 1920/2560/3840; khử răng cưa 1×/2×/3×; PNG hoặc JPEG. Cài đặt được lưu lại.

### Duyệt giảm đa giác mẫu Blender

Mở `http://localhost:5173/tools/lod-review.html` khi chạy `npm run dev`. Mỗi mẫu trong `public/models/*.glb`
có thanh kéo số đa giác cho 4 mốc khoảng cách (Sát, Gần, Vừa, Xa), bên trái là bản gốc, bên phải là bản mới.
Mức đã duyệt nằm trong `src/lodApproved.json`, kèm vân tay hình gốc lúc duyệt (`fp`) và ngày duyệt (`at`).
Thế giới dựng sẵn 4 bản (meshoptimizer, `src/lodSimplify.js`) và đổi bản theo khoảng cách (`src/lodSwitch.js`):
cây, bụi, cỏ gần camera đổi từng cây; vật đặt lẻ đổi theo khoảng cách của nó.

Thêm mẫu mới hoặc sửa mẫu trong Blender: trang duyệt gắn nhãn **★ Mẫu mới** hoặc **⚠ Mẫu đã sửa** (vân tay lệch),
lọc "Cần duyệt" để xem riêng. Mẫu đã sửa giữ hình gốc trong thế giới cho tới khi duyệt lại.

## Điều khiển

| Phím / thao tác | Tác dụng |
|---|---|
| Kéo chuột (nhấp đúp để khóa chuột) | Nhìn quanh |
| W A S D | Bay |
| Space / E, Q / C | Lên, xuống |
| Shift, con lăn | Tăng tốc, chỉnh tốc độ |
| 1–7, 0 | Bay tới thủ đô, toàn cảnh |
| J, N, G, R, Y, Z | Lần lượt tới đền chùa, nơi quân sự, hang động, làng chủng tộc, sinh cảnh, kỳ cảnh |
| T | Chuyến bay tự động |
| K | Đổi thời tiết: tự động, quang, mưa, giông bão |
| V | Bật/tắt âm thanh |
| B, L, M, H, U | Biên giới, nhãn, bản đồ lớn, trợ giúp, ẩn giao diện |
| P | Chụp ảnh siêu nét theo cài đặt (mặc định 4K PNG) |
| O | Bảng cài đặt: độ nét khi xem; khung hình, độ phân giải, khử răng cưa, định dạng ảnh chụp |

Nhấp tên thành phố hoặc một điểm trên bản đồ nhỏ để bay tới. Thanh "Giờ" đổi ngày/đêm.
Cảm ứng: một ngón nhìn quanh, hai ngón mở ra/chụm lại để bay tới/lùi.

## Tỷ lệ

Thước trên bản đồ cho 3.000 km = 351 px, nên thế giới rộng khoảng 12.400 × 9.300 km.
Ở tỷ lệ 1:100.000.000, mô hình tương ứng rộng khoảng 12,4 cm (1 cm = 1.000 km).
Trong cảnh, 1 đơn vị = 2 km theo phương ngang. Độ cao được phóng đại khoảng 34 lần;
nhà và cây cũng lớn hơn thật rất nhiều để còn nhìn thấy được.

## Sửa thế giới

Sửa `tools/mapdata.py` (thành phố, dãy núi, sông, hồ, đường, biên giới) rồi chạy
`npm run world` (cần Python với numpy, scipy, Pillow).

| Tệp | Nội dung |
|---|---|
| `tools/generate.py` | Sinh độ cao (có xói mòn), sông, sinh thái |
| `src/terrain.js` | Địa hình nhiều mức chi tiết và vật liệu |
| `src/environment.js` | Trời, biển, mây |
| `src/vegetation.js`, `src/groundcover.js` | Cây cối, cỏ hoa |
| `src/settlements.js` | Thành phố, làng, cầu, thuyền, chim |
| `src/life.js`, `src/effects.js` | Người, thú, hiệu ứng |
| `src/landmarks.js`, `src/cave.js` | Đền chùa, quân sự, hang động |
| `src/races.js`, `src/wildlife.js`, `src/ecosystems.js` | Chủng tộc, thú hoang, sinh cảnh |
| `src/sitekit.js` | Công cụ chọn chỗ và đặt địa điểm |
| `src/weather.js`, `src/waterfalls.js`, `src/audio.js` | Thời tiết, thác, âm thanh |
| `src/controls.js`, `src/ui.js` | Điều khiển bay, nhãn, bản đồ nhỏ |

## Tham khảo

Ý tưởng chia mức chi tiết địa hình (CDLOD, morph đỉnh) theo hướng của
[felixpalmer/lod-terrain](https://github.com/felixpalmer/lod-terrain). Mã trong dự án được viết mới.

### Chi tiết cận cảnh từ Blender

![Tám mẫu cận cảnh](tools/blender/accents.png)

Xuất riêng bộ mẫu từ thư mục gốc dự án trên macOS bằng lệnh sau.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- accents --export public/models/accents.glb
```

Đèn lồng, hàng rào và đụn rơm chuyển sang mẫu gần trong phạm vi 42 đơn vị.
Dương xỉ, nấm, thùa, cỏ nến và đá phủ tuyết thu nhỏ dần từ 17 tới 28 đơn vị.

![Hải đăng, cầu, thuyền và nông trại](tools/blender/coast.png)

Cùng lệnh trên cũng xuất tám mẫu trong `tools/blender/coast.py`. Các mẫu này thay
thế hải đăng, bến gỗ, cầu đá, thuyền, thân và cánh cối xay, lều, luống rau khi
đến gần. Thuyền và cánh quay dùng chung chuyển động với bản xa. Ban đêm,
hải đăng quét một chùm sáng mô phỏng, mờ dần theo khoảng cách tới camera.

### Hang động và đài sen

Nhấn G để tới cửa hang, bay vào bằng W, nhấn I để đến góc nhìn đài sen hoặc X để ra ngoài.
Sáu hang dùng chung năm mẫu. Màu tinh thể tùy từng hang. Hang Hỏa Diệm có dung nham
thay cho nước. Khi thiếu tệp GLB, cảnh dùng lại mẫu hình học đơn giản.

![Ảnh minh họa đài sen dựng bằng Blender Cycles](tools/blender/grotto.png)

Dựng lại bộ mẫu hang bằng lệnh sau.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- grotto --export public/models/grotto.glb
```

### Rừng và thác nước

Dùng phím F hoặc nút Thác nước để chuyển giữa các điểm nhìn. Góc nhìn được tính
từ địa hình thực tế, hướng về phía thượng nguồn. Cây và lớp phủ sát đất dùng
chung vùng loại trừ theo bề rộng của dòng chảy. Các cụm đá rêu, đá phủ tuyết và
hoa diên vĩ ven thác chỉ hiển thị khi ở gần.

![Minh họa các mẫu rừng ven suối trong Blender](tools/blender/ravine.png)

Dựng lại sáu mẫu bằng lệnh sau.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- ravine --export public/models/ravine.glb
```

### Kiến trúc làng chủng tộc

Nhấn R để xem lần lượt các làng. Khi đến gần, cảnh chuyển sang mẫu Blender
ở khoảng cách 68 đơn vị tính từ mặt cầu bao nhóm công trình. Khi bay ra ngoài
82 đơn vị, cảnh trở lại mẫu đơn giản. Từng mẫu có thể hoạt động độc lập nếu
tệp GLB thiếu một phần. Đường đi vòng của cư dân được chọn lúc dựng làng dựa
trên diện tích chiếm chỗ ước tính của các công trình chính.

![Kiến trúc bảy chủng tộc dựng trong Blender](tools/blender/hamlets.png)

Dựng lại bộ mẫu làng bằng lệnh sau.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- hamlets --export public/models/hamlets.glb
```

### Sinh cảnh và sinh vật dưới nước

Nhấn Y để xem tám sinh cảnh. Mặt hồ được chia thành 64 hướng và 16 vòng.
Lá sen, hoa sen và quỹ đạo bơi dùng mép trong của bờ để kiểm tra khoảng trống.
Cá tạo vòng sóng ở điểm tiếp nước. Mẫu gần có thêm phiến nấm, gân lá,
nhánh san hô, vảy mai rùa và các cụm hoa. Khi thiếu GLB, cảnh vẫn dùng mẫu cũ.

![Bộ mẫu sinh cảnh render trong Blender](tools/blender/biomes.png)

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- biomes --export public/models/biomes.glb
```

### Hươu và Nghĩa Địa Rồng

Nhấn Y để chuyển sinh cảnh. Ở Nghĩa Địa Rồng, bốn bộ xương nghiêng theo
địa hình dọc trục sống lưng. Khi đến gần hươu, thân, đầu, chân và móng
được ghép từ năm mẫu dùng chung. Mỗi móng trụ tại một điểm trong 60%
chu kỳ bước. Hươu cúi đầu khi đi chậm. Khi ở xa hoặc thiếu gói fauna,
đàn hươu tiếp tục dùng mẫu đơn giản.

![Xương rồng trong Blender](tools/blender/fossil.png)
![Hươu theo tư thế bước từ Three.js, render trong Blender](tools/blender/stag.png)

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/blender/build.py -- fauna --export public/models/fauna.glb
node --test tools/stag.test.js
```
