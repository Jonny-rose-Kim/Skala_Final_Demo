# 장비별 구조 근거와 가정

치수는 모두 `config/geometry/*.json`에 있고 `assumed`로 표시한다. 어느 값도 특정 제조사 도면, 실측, 공정 조건이 아니다. 아래에서 "근거"는 구조를 그렇게 잡은 이유이고 "가정"은 이 프로젝트가 임의로 정한 값이다.

## 공통 wafer handling station (CCP, Remote)

CCP와 Remote는 같은 station 모듈(`src/equipment/handling/`)을 쓴다. 순서는 FOUP, EFEM 대기 robot, load lock, 진공 transfer blade, slit valve, chamber다. CCP에서 Remote로 이어지는 직렬 경로는 없다.

- Load port: deck 깊이 440 mm, 높이 900 mm. Dock plate가 30 mm 밀어 FOUP door 면을 EFEM opening에 붙인다. Door opener는 FOUP door를 60 mm 당긴 뒤 340 mm 내린다. Opening은 360 x 300 mm. Opening이 뚫린 frame plate는 EFEM 앞벽과 같은 면에 있어서 dock한 FOUP의 앞 테두리가 plate 앞 2 mm에서 멈춘다. Door를 내리는 guide rail 두 개는 opening 양옆 바깥, 당긴 door와 같은 깊이(door opener 구역 80 mm 안)에 있다. 처음에는 rail 하나를 opening 가운데 뒤쪽에 세웠는데, robot이 FOUP로 손을 넣는 길과 대기 자세의 link가 그 rail을 지나가서 옮겼다.
- HMI: EFEM 앞면 operator 쪽 swing arm. 화면은 load port deck 폭 바깥에 있어서 OHT가 FOUP를 들어 올리는 수직 공간을 막지 않는다.
- EFEM: 깊이 840 mm, 폭 1100 mm, 높이 2.0 m, 위에 180 mm FFU. Panel은 점검용 cover이며 cover 제거와 door 열림은 다른 상태다.
- 대기 robot: 바닥형 SCARA. Base, Z column(stroke 380 mm), link 1, link 2(각 280 mm), wrist, backside fork end effector가 각각 joint와 component다. Fork tine은 FOUP slot rib과 load lock support pin 사이로 지나가도록 안쪽 88 mm, 바깥쪽 118 mm 사이에 있다. 회전할 때는 wafer를 robot 축 위로 당겨 swing 반지름을 줄인다.
- Load lock: 길이 440 mm, 폭 500 mm. 300 mm wafer, support pin 4개(지름 6 mm), 2단 blade, 대기 door gate의 후퇴 공간이 들어가는지 config validation이 확인한다. 이전의 200 mm block은 이 조건을 만족하지 못해 바꿨다.
- 대기 door와 slit valve는 동시에 열리지 않는다. Pump-down과 vent는 scripted 단계이며 압력 관측을 만들지 않는다.
- Slit valve: gate는 load lock 쪽 면에서 slit을 막고, 열릴 때 body 아래 bonnet 안으로 내려간다. Bonnet과 actuator는 chamber 바닥 flange 바깥 반지름에 매달린다. 처음에는 gate가 chamber 쪽에 있었고 bonnet과 gate rod가 바닥 flange 안으로 들어갔다(Remote는 flange가 slit 바로 아래까지 나와 있어서 chamber 쪽 gate로는 피할 수 없었다).
- 진공 blade: 2단 telescopic(1단 carriage, 2단 blade), 두께 3 mm. Guide rail과 actuator housing이 load lock 안에 있고 slit valve를 지날 때만 gate가 열려 있다.
- Pedestal(CCP)은 transfer 위치를 100 mm에서 70 mm로 낮추고 lift pin stroke를 44 mm로 늘렸다. Remote stage는 process 105 mm, transfer 50 mm, pin stroke 37 mm다. Blade가 stage에 닿지 않게 하려는 값이다.
- Lift pin 구동부(lift hoop)는 그리지 않는다. Pin과 함께 움직이는 hoop는 stroke 끝에서 pedestal 속으로 들어가고, 내린 pedestal 아래에는 hoop가 들어갈 높이가 없다(CCP 25 mm, Remote 10 mm).
- Z 방향 인계: robot이 slot 아래에서 올라가며 wafer를 들고, support pin 위에 내려놓고 내려간다. Blade와 lift pin도 같은 방식이다. Holder는 접촉 높이를 지나는 순간 바뀐다.

## CCP PECVD (`config/geometry/ccp-pecvd-300-v1.json`, v1.3.0)

Chamber 내부 구조와 치수는 `docs/geometry-assumptions.md` 그대로다. 외부에 process enclosure, HMI, 점검 panel, 관찰창, 가스·RF·배기 facility interface plate를 붙였다.

계측 seed는 기존 센서 ID를 그대로 둔다. Slit gate limit switch가 있고 viewport OES는 설치 후보로만 둔다. 자세한 대응은 `docs/sensor-crosswalk.md`.

## Remote ICP PECVD (`config/geometry/remote-icp-pecvd-300-v1.json`, v1.1.0)

근거: ICP로 여기한 upstream 방전과 downstream precursor 투입 구조는 Park, Rhee(2004)와 Lucovsky(1989)의 remote PECVD 사례를 따른다. Oxford ICPCVD 자료는 ICP라는 이름만으로 remote 구조를 단정할 수 없다는 점을 확인하는 데 썼다. 구조만 참고했고 치수와 공정 조건은 가져오지 않았다.

- 방전관: quartz, 내경 100 mm, 벽 6 mm, 길이 280 mm. 관 끝은 금속 clamp로 잡는다.
- Coil: 구리관 지름 9.5 mm, 4 turn, pitch 36 mm, 관 외벽에서 10 mm 띄움. 관 내부나 wafer 위에는 금속 전극이 없다.
- Housing: 알루미늄, 내경 300 mm, 높이 330 mm. Source viewport는 225도 방향, OES 본체는 housing 밖. 점검 보기에서 housing cover를 떼면 coil과 관이 보인다.
- Transport section: 내경 100 mm, 길이 120 mm. 60도 방향 source pressure tap은 후보로만 둔다.
- Precursor injection ring: 내경 360 mm, 구멍 36개. RF를 걸지 않는 수동 분배 부품이며 CCP showerhead처럼 보이지 않게 단면을 작게 했다.
- Source gas와 precursor는 다른 panel, 다른 line이다. 새 bias, ion filter, Faraday shield는 넣지 않았고 power, match, 센서를 중복해 만들지 않았다.
- 발광: 주 glow는 관 안 coil 구간, afterglow는 transport section 안에서만 그린다. Wafer 위에는 glow slab을 만들지 않는다.
- Liner: 바닥 1 mm 위에서 242 mm까지. Slit(60 ~ 110 mm)과 배기 port(4 ~ 64 mm)가 모두 liner 높이 안에 들어가고 각각 liner에도 구멍이 있다. 이전 liner는 60 mm에서 시작해서 slit 바닥과 높이가 같았고, 그래서 slit 구멍이 빠진 채 그려져 blade와 wafer가 liner 벽을 지나갔다.

## Rotary STI CMP (`config/geometry/sti-cmp-rotary-300-v1.json`, v1.1.0)

근거: Applied Materials CMP 자료의 face-down polishing, post-polish clean과 dry 흐름, Reflexion LK의 window-in-pad endpoint, EBARA 자료의 pad, slurry, dresser 관계를 구조 참고로 썼다. 1 platen, 1 head는 seed이며 산업 표준 개수가 아니다. Polishing 부분(platen, head, conditioner, slurry, optical endpoint)의 치수는 v1.0.0과 같다.

Front end는 새로 만들었다. 이전에는 wafer가 FOUP slot에서 load cup으로 바로 옮겨졌다.

- Dry EFEM: 깊이 840 mm. Backside fork를 가진 바닥형 dry robot이 FOUP와 transfer tower 사이를 오간다. Dry robot은 dry wafer만 잡는다.
- Transfer tower(EFEM 뒷벽에 걸침): 아래가 spin dryer, 위가 flip station이다. Flip station은 jaw 두 개로 wafer edge를 잡은 상태에서만 180도 돈다(face up에서 face down).
- Wet robot: 지붕 beam 두 개에 Z housing을 얹은 overhead SCARA다. Column이 아래로 내려오고 link 1, link 2, wrist drop post, 밀봉 roll actuator, edge-grip fork가 차례로 매달린다. Fork는 tip stop과 pusher로 wafer edge를 clamp하고, clamp한 상태에서만 roll 축으로 뒤집는다. 처음 만든 바닥형은 wrist drop post가 회전 자세에서 자기 column을 지나가는 문제가 있어 overhead로 바꿨다. Overhead이면 robot 축 아래에 아무것도 없어서 wafer를 축 아래로 당겨 돌리고 뒤집을 수 있다.
- Load cup: edge pin 3개(30, 150, 270도, 높이 20 mm). Wet robot fork가 pin 사이로 지나가며 alcove 옆 opening으로 들어간다. Head는 위쪽 hatch로 wafer를 집는다.
- Brush cleaner: 위아래 PVA brush roller 한 쌍, edge drive roller 두 조, rinse nozzle, drain, shutter가 있는 opening.
- End-effector rinse station: dirty-wet wafer를 옮긴 wet robot fork를 DIW로 헹구는 box. 이 단계를 지난 뒤에만 clean-wet wafer를 잡는다(clean-ready 상태는 presentation flag).
- Spin dryer: vacuum chuck이 bowl 안으로 60 mm 내려가 돈다. Wet robot은 wet side shutter로 넣고, dry robot은 EFEM 쪽 dry side shutter로 꺼낸다. 두 shutter는 동시에 열리지 않는다.
- 순서: FOUP에서 dry pick, flip, load cup, head, polish, load cup, wet robot이 clamp한 채 face up으로 뒤집기, cleaner, fork rinse, clean-wet 인계, dryer, dry robot, FOUP. 젖은 wafer는 FOUP로 돌아가지 않는다.
- Dry robot 대기와 회전: transfer tower가 EFEM 안으로 120 mm 들어와 있어서 robot 축에서 tower 면까지 260 mm뿐이다. 그래서 FOUP를 볼 때는 wafer 중심을 축에서 105 mm 앞에, tower를 볼 때는 85 mm 앞에 두고 돈다. 앞쪽은 손목 hub, 뒤쪽은 wafer 가장자리가 tower에서 15 mm 떨어진다. FOUP와 tower 사이를 돌 때는 link 1이 EFEM 앞쪽으로 지나가는 방향으로 돈다.
- Flip station rotor: 양쪽 jaw 블록이 각각 짧은 축으로 +Z actuator와 -Z bearing에 물린다. 두 블록을 잇는 bar가 wafer와 fork 사이를 가로지르지 않는다.
- Fork rinse: wet robot은 fork 끝이 rinse box 뒷벽 10 mm 앞에 올 때까지만 넣는다.
- Spin dryer bowl의 안쪽으로 굽은 가장자리는 wafer 가장자리보다 10 mm 바깥에 있다.
- Conditioning은 head가 물러난 뒤의 ex-situ 방식 그대로다. Slurry와 물은 illustrative 효과다.

계측(C-MP-01 ~ 12)은 `src/equipment/cmp/measurement.ts`에 있다. Zone과 ring pressure는 regulator outlet의 gauge 압력이며 contact pressure map이 아니다.

## OHT와 FOUP (`config/geometry/oht-bay-v1.json`, v1.1.0)

근거: Muratec과 Daifuku 자료의 rail vehicle, hoist, FOUP, load port 관계만 참고했다. SEMI E84는 범위 확인용이며 구현하지 않았다.

- Rail: I형 단면, z -5.2 ~ 5.6 m, 아랫면 높이 2.9 m, hanger 간격 1.2 m(turnbuckle 포함), 2.4 m마다 이음판, 양 끝 end stop과 완충재. 레일 옆에 비접촉 급전선 두 가닥과 insulator가 있다.
- Bogie: 구동 바퀴가 하부 flange 위를 web 양쪽에서 구른다. Side plate가 flange 가장자리를 감싸고, web 양옆에 guide roller가 있다. 앞 bogie 바깥에 구동 motor와 감속기, 반대쪽에 급전 pickup이 있다.
- Body: 0.50 x 0.42 x 0.80 m, 앞뒤 cover, bumper, 상태 lamp, 아랫면 hoist window, 전방과 하강 obstruction sensor와 bracket.
- Hoist: belt 4개(길이는 scale로만 바뀜), belt 출구 guide pulley, stroke 1.5 m. Gripper plate 위에 finger guide rail, finger actuator, belt clamp block이 있다.
- Gripper finger: +X 쪽 finger A와 -X 쪽 finger B가 안쪽으로 닫힌다. 이전 revision은 finger 축 방향이 반대라서 닫을 때 바깥으로 움직였다. Open gap 170 mm, closed gap 100 mm이고 둘 다 아래쪽 lip 사이 간격이다. Finger 다리는 lip보다 20 mm 바깥에 있어서 닫혀도 flange(120 mm) 가장자리에서 10 mm 떨어진다. Finger 높이는 38 mm로, 잡은 FOUP의 flange 윗면이 gripper plate 아래 presence sensor에 닿고 lip이 flange 바로 아래에 들어간다.
- FOUP: 0.42 x 0.335 x 0.39 m, 25 slot(pitch 10 mm, slot 1 높이 65 mm), top flange 120 x 12 x 120 mm, handle, kinematic coupling pad 3개. OHT는 닫힌 FOUP만 나른다. Hoist가 내려간 상태로 주행하지 않는다.
- FOUP 안의 웨이퍼: slot마다 웨이퍼 표시가 하나씩 있고, 시나리오가 주는 carrier slot map에서 점유된 slot의 웨이퍼만 보인다. 지금 시연의 lot은 W-01 한 장(slot 13)이다. Slot map은 scripted 상태이며 load port wafer mapping sensor의 결과가 아니다(그런 센서는 모델에 없다).
- FOUP 단면 보기: seat 축(웨이퍼 stack 중심)을 지나는 평면으로 door 반대쪽 절반을 잘라 낸다. Shell, handle, slot rib, flange, coupling은 상자 부품을 그 평면으로 자르고 잘린 자리에 단면 cap을 붙인다. 웨이퍼는 revolve 형상이라 같은 평면에서 sector로 잘린다. Door는 앞쪽 절반에 있어서 잘리지 않는다. 보기 전용이며 FOUP door, OHT, load port 상태와 무관하다. X-ray에서는 shell과 door만 투명해지고 slot rib은 불투명하게 남아 slot 위치가 보인다.
- Bay: load port seat 세 개(CCP, Remote, CMP)가 x = -1.974 m 선 위, 높이 0.9 m에 있다. 장비 front end가 길어지면서 seat가 바깥으로 나와 rail과 CMP 위치를 함께 옮겼다(`config/equipment/instances.json`, instances-v4).

계측(O-MP-01 ~ 08)은 `src/equipment/oht/measurement.ts`에 있다. Scripted travel, hoist, gripper 값은 Preview status이며 encoder와 switch channel은 비어 있다.

## 현재 bay 장비 가정 (2026-11-24)

결정, ID, 근거 구분은 `docs/equipment-migration.md`, 치수는 각 config에 있다.

**Producer SE 기반 (`config/geometry/producer-se-twin-v1.json`):**
- Cell A는 기존 CCP chamber geometry v1.3.0을 재사용한다.
- Transfer chamber는 0.90 m이고 linear blade shuttle로 지난다.
- Cell B는 +Z로 0.72 m 떨어진 거울 대칭 정적 copy다(2026-12-07, 아래 참고).
- MOD-02와 MOD-03은 외형만 있다.
- RPS(remote chamber clean)는 2026-12-07부터 cell pair 공유로 있다.

**Tactras 기반 (`tactras-oxide-rie-v1.json`):**
- 상부 전극은 접지이고 gap은 75 mm다.
- 하부는 ESC(298 mm), 냉각 base, focus ring(300-370 mm), 절연 ring, ground shield다.
- Lift pin stroke는 60 mm다.
- Transfer chamber는 1.45 m다.
- PM-02부터 PM-05까지는 외형만 있다.
- 단일 RF는 프로젝트가 선택한 대표 구성이다.

**CELLESTA-i MD 기반 (`cellesta-i-md-v1.json`):**
- 4 port 중 두 번째가 active다.
- Pass station은 EFEM 뒷벽에 걸쳐 있다.
- Transfer robot의 end effector는 0.45 m로, wrist가 PM-01 밖에 남는다.
- Cup은 안쪽과 바깥쪽 회수 channel이 있다. 2026-12-07부터 guide cup 3단이 한 lift로 transfer / chemical / rinse·dry 높이를 오간다.
- Chuck는 support pin 6개와 edge pin으로 받친다.
- Swing arm에 nozzle 3개(약액 / UPW / IPA)가 있고, park 위치는 cup 밖이다.

**2026-12-07 사실성 개선 (template 1.1.0, 근거는 각 config의 `note`와 `docs/status.md`):**
- **Producer (`producer-se-ccp-cell-1.1.0`):**
  - Cell A와 B가 정사각 twin 몸체 하나를 공유한다. 두 bore 사이 공유 벽은 최소 130 mm이고, cell 간격은 0.72 m다(이전 1.05 m 정적 copy를 대체).
  - Cell B는 중간면 기준 거울 대칭이다. 포트도 대칭이라 두 cell의 배기 포트가 공유 벽을 향한다.
  - 배기는 공통 채널 → throttle valve → isolation valve → pump 하나다(US5855681). Viewport는 바깥 면(270°), pressure tap은 뒷면(0°)으로 옮겼다.
  - 공정 gas는 T로 나뉜다. 원격 플라즈마 세정원 하나와 중앙 feed block을 두 cell이 같이 쓴다(US10428426).
  - Gas panel은 cell 뒤쪽(+X)으로 옮겼다.
  - 바뀌지 않은 것: transfer chamber는 cell A 앞에만 있다. Cell B의 slit 포트는 transfer chamber와 이어지지 않는다(대표 설계 한계).
- **Tactras (`tactras-oxide-rie-1.1.0`):**
  - 배기는 측면 포트 → pendulum형 APC valve → elbow → turbo pump(controller 포함) → backing valve → subfab foreline이다. APC 형식과 pump 크기는 가정이다.
  - He와 냉각수 line은 -Z 쪽으로 내려간다.
  - PM 뒤쪽에 전장 rack(TMP controller, ESC HV, 온도 controller, DC 전원)을 두었다. 상부 전극 DC 급전 cable도 추가했다(US7951262). 전압과 setpoint 값은 없다.
  - 상부 냉각 plate 단면에 냉각수 channel 3개가 보인다.
- **CELLESTA (`cellesta-i-md-clean-1.1.0`):**
  - 단일 guard 대신 한 lift로 움직이는 3단 guide cup을 두었다(US8881751). Partition은 186 mm로 옮겼고, 바깥 drain은 바깥 channel 안에 있다.
  - 밀폐 chamber 벽(shutter 개구 포함)과 cup 높이의 deck, 천장 FFU와 grille, 저습 N2 ring(US9881784)을 추가했다.
  - 속이 빈 spindle을 지나는 뒷면 nozzle을 추가했다(US10276425).
  - Manifold와 filter는 deck 아래로 내렸다.
- **공통:**
  - 신호탑은 4단(적·황·녹·청)이다.
  - 경고 라벨, LOTO, EMO, 배관 tag, 명판은 일반 fab 표지이고 domain id만 쓴다. 제조사 로고는 넣지 않았다.

**2026-12-08 (3차) 배치와 마감 보정 (시각 검토 블로커 대응):**
- **OHT rail 높이 (`clw08v2-oht-1.2.0`):**
  - Rail 아래면을 2.9 m에서 3.3 m로 올렸다. 차체 아래면이 2.84 m가 되어 EFEM 상단(Producer 2.18 m, Tactras 2.28 m)보다 0.56 m 이상 높다.
  - 이전 높이에서는 눈높이 시점에서 차체가 장비 정면과 명판을 가렸다.
  - Hoist stroke는 1.8 m다. 세 load port 모두 hoist 연장이 1.481 m로 stroke 안에 든다(`validate:config` bay reach).
  - 실제 fab의 rail 높이는 건물마다 다르다. 이 값은 가정이다.
- **Load port module:**
  - 반송 대상 port(procedural)와 idle port(GLB)의 정면을 같게 맞췄다: 20 mm 돌출 frame, 연회색 deck, graphite 기둥, 상태 lamp.
  - 대상 port frame의 창은 FOUP 외곽보다 크다. 그래서 dock된 FOUP는 창 안에 앉는다. Frame 앞면은 undock 위치 FOUP 문 면보다 10 mm 뒤에 있어서 hoist로 내려오는 FOUP와 겹치지 않는다.
  - 이전에는 대상 port가 EFEM 면과 같은 높이의 판뿐이었다. 그래서 FOUP가 두 idle port 사이의 선반에 놓인 것처럼 보였다.
- **배관 끝 처리:**
  - Transfer chamber pump line은 바닥을 관통해 subfab으로 내려간다. Collar와 중간 flange가 있다.
  - CELLESTA drain 2개는 cup 아래 union 뒤에서 굵은 drain 관(반경 = port 반경 + 5 mm)으로 바뀌고, 바닥을 관통해 subfab drain header(그리지 않음)로 간다. Channel port 반경 4 mm는 그대로라서 channel 검증과 맞는다.
  - Duct hanger는 deck 아래 고정판과 너트로 끝난다.
  - Tactras 공정 gas line은 gas box 앞면의 bulkhead fitting에서 나와 lid gas inlet의 face-seal fitting으로 들어간다. 이전 경로는 box 안을 지나 앞면에서 fitting 없이 나왔다.
  - Slit valve actuator(station과 chamber 공통)는 실린더 head flange와 막힌 end cap, air fitting으로 끝난다. 노출된 piston rod 끝은 없다.
  - RF coax는 발생기 위에서 느슨한 S자로 휘었다가 match로 올라간다.
- **CELLESTA cup 배기:** 수평 run을 cup 바닥 아래 0.28 m에서 0.34 m로 내렸다. Duct가 spindle 아래 rotary union보다 낮게 지나가서, 아래에서 본 시점에서 union 끝이 duct를 뚫는 것처럼 보이지 않는다.
- **Gas panel 출구:** Producer와 chamber형 도구의 공정 gas line은 gas panel 윗면의 bulkhead fitting에서 나온다.
- **Producer RPS:** 측면에 겹쳐 그려 얇은 판처럼 보이던 fin 7장을 지웠다.
- **CELLESTA 대비:** Cup 벽과 chuck은 흰 수지, guide는 회색 수지, chamber 벽과 deck은 짙은 도장이다. 재질 선택은 대비를 위한 가정이다.

**2026-12-09 남은 지적 정리 (4차 검토의 (b) 항목):**
- **Tactras 하부 RF feed (`tactras-oxide-rie-1.2.0`):**
  - Column 아래를 bottom cover로 닫았다. He와 냉각수 line은 cover를 지나 축에서 비켜난 위치(He x 0.045 m, 냉각수 (0.04, -0.04)·(0.075, 0))에서 -Z로 꺾인다. 이전에는 냉각수 line이 축 근처를 가로질렀다.
  - RF feed는 동축이다. Copper rod(Ø30 mm)가 PTFE sleeve 안에 있고, base 아래 clamp로 고정된다. Cover 아래에는 접지 feed tube가 match 상단 출력 feedthrough(PTFE boss, 접지 flange)까지 감싼다. 모두 sector 부품이라 단면에 rod, sleeve, shield가 hatch로 보인다. 이전에는 잘린 면 cap이 없는 rod가 두 가닥 구리선처럼 보였다.
  - 구성은 대표 가정이다. 실제 TEL 하부 feed의 치수나 sleeve 재질을 확인한 것이 아니다.
- **바닥에 서는 장치:**
  - Bottom match(0.26 × 0.20 × 0.24 m)는 frame 하부 brace 위에 놓인 rail 두 개에 서고, 모서리 고정 clip이 있다. 중심 높이는 -0.612 m(이전 -0.52 m, 공중)다. Generator coax는 frame 바깥으로 올라와 match 측면 connector로 들어간다.
  - RF generator 중심을 -0.748 m로 내려 12 mm foot가 바닥(-0.85 m)에 닿는다(이전 4.4 cm 떠 있음).
  - PM 전장 rack 중심을 -0.42 m로 내리고 30 mm leveling foot 4개를 달았다(이전 8.6 cm 떠 있음).
  - `validateTactrasConfig`가 세 장치의 바닥·rail 접촉, match가 frame 다리 사이와 He·냉각수 꺾임 아래에 들어가는지 검사한다.
  - He, 냉각수, foreline이 바닥을 지나는 곳에 관통 collar를 달았고, 관은 바닥 아래로 이어진다.
- **Producer RPS 받침대:** 세정원은 두 lid 사이 twin body 윗면에 선 4기둥 받침대(받침판, 중간 tie, 발판) 위에 있다. 기둥은 두 lid 원(반지름 0.335 m)과 bolt head 밖에 선다. 이전에는 feed block 위 짧은 관 하나에 얹혀 있었다. 받침대 형상은 가정이다.
- **배관 ID 마커:** Wrap-around 띠(`src/geometry/pipeMarkers.ts`, atlas `pipe_markers.png`)에 배관 이름과 흐름 화살표만 쓴다. 압력, 유량, 화학 조성 값은 없다. 색은 ANSI/ASME A13.1 구분을 따른다: 노랑·검정은 공정 gas와 IPA, 주황·검정은 부식성 배기·약액·drain, 초록·흰색은 물(냉각수, PCW, DIW), 파랑·흰색은 He·N2, 회색·흰색은 foreline·일반 배기다. 붙인 곳은 아래와 같다.
  - Producer: 공정 gas line, cell B 분기, 공통 foreline
  - Tactras: 공정 gas line, foreline, He, 냉각수 공급·회수
  - CELLESTA: drain 두 개, 산 배기 riser, 약액·DIW·IPA 공급선, 약액 recycle line
  - 공통: transfer chamber 배기 line
  - Bay utility chase: PCW 공급·회수와 N2 header, 배기 duct(3 m 간격), 장비별 N2·배기 drop
- **장비 정면 구분:** 같은 EFEM 생성기를 쓰는 세 장비 정면을 달리했다.
  - HMI 정적 배치도가 장비마다 다르다: PRODUCER-01은 twin module A/B 세 개, ETCH-01은 직사각 cluster(LL 두 개, 선형 transfer, PM-01~05), CLEAN-01은 indexer, pass station, PM 5단, 약액 공급.
  - ETCH-01 EFEM 정면 위에 짙은 header 띠(0.2 m)와 0.6 m 명판을 달았다. CLEAN-01은 회색 띠(0.18 m)와 0.52 m 명판이다. PRODUCER-01은 흰 벽에 0.34 m 명판 그대로다.
  - 띠 색과 명판 크기는 장비를 구분하려는 가정이다. OEM의 실제 외관을 따르지 않았고 logo도 없다.
- **HMI arm:** 벽 고정판, 각관 arm, pivot 기둥과 hub로 화면 하우징을 받친다. 이전 관은 화면에 닿지 않고 2 cm 아래에서 끝나 J자 케이블처럼 보였다.
- **Rack 라벨:** "TMP CONTROLLER"와 "TEMP CONTROLLER"가 헷갈려서 "TURBO PUMP CTRL", "CHUCK TEMP CTRL"로 바꿨다.

**CLW-08v2 기반 (`clw08v2-oht-v1.json`):**
- 기존 OHT 기구를 쓰고, rail은 z -7.0에서 5.8 m까지다.
- 차체와 carrier bay end wall은 GLB다.
- 2026-11-25부터 차체는 SK hynix 팹 OHT 공개 사진을 참고한 외형이다.
  - SK hynix 로고와 호기 번호 V001(instance OHT-01)을 넣었다.
  - 경고 라벨, LED 표시창, 비상정지, 센서 창 3개가 있다.
  - Template revision은 1.1.0이고, `vehicle_face_fittings` asset을 추가했다.
  - 앞뒤 면 배치와 둥근 shell은 사진을 따랐다. 크기는 config envelope(0.54 x 0.93 x 0.84 m)에 맞춘 가정이고, 사진의 실제 차량과 높이·폭 비율이 다르다.
