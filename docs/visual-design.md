# 시각 설계

재질, 조명, 플라즈마 표현, 보기 모드, 화질 설정을 정리한 문서다.

## 재질 (`src/materials/materialLibrary.ts`)

metallic-roughness 방식 PBR 재질을 씬 전체에서 공유한다.

| 이름 | 사용 부품 | 표현 |
| --- | --- | --- |
| `aluminum_machined` | 몸체, 리드, 플랜지, 샤워헤드, 페데스탈, 스템 | albedo 0.86, metallic 1, roughness 0.36. 가는 선반 가공 자국 normal map을 쓰고, UV를 미터 단위로 잡아서 가공 자국이 회전 방향을 따라간다. metallic 텍스처의 G 채널로 roughness에 변화를 준다 |
| `aluminum_anodized` | 라이너, 펌핑 배플 | 더 어둡고 roughness 0.62, 가공면 normal map |
| `stainless` | 배관, 밸브, 피팅, 샤프트, 벨로즈 | roughness 0.30, 가는 헤어라인 normal map |
| `painted_housing` | 매칭 네트워크, 가스 패널, 펌프, RF 발생기, 프레임 | 비금속 회색(0.62), roughness 0.5 |
| `ceramic` | 아이솔레이터 링, 부싱, 에지 인슐레이터, 에지 링, 리프트 핀, 가스 절연관 | 살짝 누런 흰색, 미세한 반점 normal map |
| `quartz` | 뷰포트 창 | 알파 0.28 블렌딩, roughness 0.04, IOR 1.46 |
| `silicon_wafer` | 웨이퍼 | 어두운(0.17) 연마 금속 느낌, roughness 0.18. IBL은 페이스플레이트가 천장을 가리는 것을 반영하지 못해서 환경광 세기를 낮췄다 |
| `copper`, `nichrome`, `dark_steel` | RF 스트랩, 히터 발열체, 볼트/소켓/케이블 | 기본값 |
| 단면 캡 | 단면 보기의 잘린 면 | albedo × 0.3, roughness 0.85, 비금속 |

투시 재질은 처음 필요할 때 기본 재질을 복제해서 만들고 캐시해 둔다(알파 블렌딩, depth pre-pass, bump/roughness 텍스처 제거). 불투명도는 화면 설정 값이다.

## 조명 (`src/scene/lighting.ts`, `src/materials/environment.ts`)

- IBL: 클린룸을 흉내 낸 RGBE 파노라마(천장 조명 패널 격자, 무채색 벽, 어두운 바닥)를 메모리에서 만들고 `HDRCubeTexture`로 prefilter한다. 환경광 세기는 외관 조명일 때 0.75, 내부 관찰 조명일 때 0.9다.
- 주광은 directional light이고 PCF 그림자를 쓴다(그림자 맵 2048/1024, `forceBackFacesOnly`, bias 0.0015, normal bias 0.02). 보조광으로 hemispheric light를 더한다.
- 내부 관찰 프리셋에서는 카메라를 따라다니는 point light(헤드램프)를 추가하고 주광을 줄인다.
- 플라즈마가 주변 표면을 비추는 효과는 볼륨 중심에 둔 point light로 표현한다. 세기는 시나리오 세기와 glow 값에 비례하고, 색은 프리셋의 중심 색을 쓰며, 가까운 내부 메시에만 적용된다. 복사 전달을 계산한 것이 아니라 조명으로 근사한 것이다.
- 후처리: `DefaultRenderingPipeline`(HDR)에 FXAA, MSAA, ACES 톤 매핑을 적용하고 노출 0.88, 대비 1.05로 맞췄다. 블룸, 렌즈 플레어, 모션 블러, 색수차, 피사계 심도는 기본으로 꺼 두었다. High 화질에서는 약한 SSAO2(geometry buffer 기반)를 켠다.
- 배경: 조명 영향을 받지 않는 배경 구를 두어 WebGL2와 WebGPU에서 톤 매핑된 배경 색이 똑같이 나오게 했다.

## 플라즈마 볼륨 (`src/plasma/**`)

- 프록시 원기둥: 반지름은 전극 반지름에 halo 여유를 더한 값이고, 높이는 전극 간격과 정확히 같다. 그래서 웨이퍼나 페이스플레이트와 겹치지 않는다.
- 안쪽 면만 그린다(면 방향을 뒤집고 back-face culling). 깊이 테스트와 깊이 쓰기는 끄고, premultiplied alpha로 블렌딩하며, `alphaIndex -10`으로 유리나 투시 외피보다 먼저 그린다.
- 프래그먼트 셰이더는 광선과 원기둥의 교차를 수식으로 구해 [t0, t1] 구간을 얻는다. 카메라가 볼륨 안에 있을 때를 위해 `t0 = max(t0, 0)`으로 두고, `t1 = min(t1, opaqueDepth / cos)`로 불투명 물체 뒤쪽을 잘라낸다. opaqueDepth는 `DepthRenderer`가 불투명 메시의 카메라 공간 Z만 기록한 값이다(투명 외피, 유리, 보조 표시, 플라즈마 자신은 제외). 샘플 수는 고정이고(High 48, Balanced 24), 픽셀마다 interleaved gradient noise로 시작 위치를 조금씩 흔든다. 시간에 따라 바뀌는 난수는 쓰지 않는다.
- 밀도: 반지름 방향으로 부드럽게 옅어지고(edge softness), 축 방향으로는 양쪽 전극 근처에 어두운 쉬스 띠가 있다(`sheathFraction`, 개발자 설정). 가장자리를 약간 밝게 하고, 3D value noise `f(position, time, seed)`로 변화를 준다.
- 단면: 계산된 제거 구간을 샘플마다 `atan2`로 판정하므로 형상의 단면 캡과 정확히 맞는다.
- GLSL(WebGL2)과 WGSL(WebGPU) 코드는 uniform 의미가 같다. WGSL을 직접 작성했기 때문에 twgsl WASM을 내려받지 않아도 된다. 두 백엔드에서 결과가 같다는 것은 QA 스크린샷으로 확인했다.
- 시각 설정 값: 표시 여부, glow 세기, 불투명도, 색 프리셋(겉모습으로 이름 붙임), edge softness, 공간 변화, 애니메이션 속도, 시드, 플라즈마 조명 켜기/끄기. 화면에서 바꾸는 패널은 없고 기본값으로 그린다. 개발자 설정으로 sheath fraction과 halo margin이 있다. 물리량 이름을 붙인 파라미터는 없다.
- `render_source = "illustrative"`다. 뷰포트 오른쪽 위의 VISUAL DEMO · Illustrative 표시가 이 점을 알린다.

## 시나리오 (`config/visual/illustrative-cycle-v1.json`)

| 구간 | 시간 | 내용 |
| --- | --- | --- |
| 꺼짐 | 0–1.5초 | |
| 점화 연출 | 1.5–4초 | 정해진 패턴으로 몇 번 깜빡인 뒤 밝아짐 |
| 안정 | 4–14초, 이후 Extinguish를 누를 때까지 유지 | ±2.5% 범위에서 천천히 변함 |
| 소멸 연출 | 14–16.5초 | 서서히 어두워지다가 마지막에 약하게 깜빡이며 꺼짐 |
| 꺼짐 | 16.5–18초 | |

앱을 열면 꺼짐과 점화를 거쳐 안정 상태가 되고, 안정 구간 끝(13.999초)에서 재생 위치가 멈춘다. 그 뒤로는 안정 상태가 계속 유지되며, 플라즈마 노이즈와 느린 밝기 변화도 계속 움직인다. 부품을 보는 동안 플라즈마가 꺼지지 않게 하려는 것이다. Extinguish 버튼을 누르면 소멸 연출로 넘어가고, 끝까지 재생된 뒤 꺼진 상태로 멈춘다. 반복 재생은 하지 않으며, Play나 Restart를 누르면 다시 처음부터 시작한다. Extinguish 버튼은 안정 구간에서만 누를 수 있다.

타임라인에서 재생, 일시정지, 처음부터 다시, 위치 이동, 구간 바로가기, 배속을 지원한다. 단계와 밝기는 재생 위치로, 노이즈는 효과 시간(재생 위치 + 유지한 시간)으로 계산한다. 위치를 옮기거나 처음부터 다시 하면 유지 시간이 0으로 돌아가므로 같은 위치는 항상 같은 화면이 된다.

## 보기 모드

| 모드 | 구현 |
| --- | --- |
| 조립 (Assembled) | 외피는 불투명하다. 내부는 뷰포트 창으로 보이고, 플라즈마는 깊이 텍스처 덕분에 가려야 할 곳에서 가려진다 |
| 단면 (Cutaway) | 구간 형상 재생성과 단면 캡(90ms 디바운스), 방위각 기준 숨김, 플라즈마 셰이더의 같은 구간 잘라내기. 방위각과 각도 폭은 장비 기본값이나 카메라 preset이 정하고, 포트 위치에 맞춰 경계를 보정한다 |
| 투시 (X-ray) | 외피 부품을 인스턴스별 투명 재질(불투명도 0.18)로 바꾼다. 내부와 플라즈마가 보인다 |
| FOUP 단면 (FOUP section) | FOUP만 seat 축을 지나는 평면으로 뒤쪽 절반을 자르고 단면 캡을 붙인다. 선택한 장비, 보기 모드와 상관없이 켜고 끄며, 켜져 있는 동안 뷰포트 왼쪽 위에 웨이퍼 수와 slot map을 띄운다 |
| 분해 (Exploded) | 부품별 transform node에 표시용 오프셋을 준다. 플라즈마, 가스 배관, RF 스트랩, 동축 케이블은 숨긴다. 0으로 돌리면 정확히 원래 위치로 돌아온다 |
| 부품 관찰 | Focus(부품 범위로 카메라 이동), component tree에서 숨기기/보이기, 하이라이트(플라즈마와 보조 표시는 stencil에서 제외) |

카메라 프리셋은 전체 보기, 측면 단면, 웨이퍼 근접, 샤워헤드 아랫면(분해 상태에서 들어 올린 페이스플레이트 아래에 카메라를 둠), 분해 보기가 있다.

## 화질

| 프리셋 | 최대 DPR | MSAA | 플라즈마 샘플 수 | 그림자 맵 | SSAO |
| --- | --- | --- | --- | --- | --- |
| High | 2.0 | 4 | 48 | 2048 | 켬 |
| Balanced | 1.25 | 2 | 24 | 1024 | 끔 |

Auto 모드는 프레임 시간 이동 평균(EMA)이 2.5초 동안 26ms를 넘으면 Balanced로, 6초 동안 11ms 아래면 High로 바꾼다. 전환은 8초에 한 번까지만 하고, 250ms가 넘는 멈춤은 계산에서 뺀다. 프리셋을 바꿔도 셰이더나 GPU 리소스를 다시 만들지 않고 uniform 값과 렌더 타깃 크기만 바꾼다.

## 보조 표시 (선택)

- 가스 흐름: 조명 영향을 받지 않는 가는 관과 화살표 콘이 `presentation_time`에 맞춰 움직인다. 공급관 구멍, 페이스플레이트, 페데스탈 가장자리, 배플 슬롯, 배기 포트 같은 실제 통로를 따라가지만 어디까지나 개념도다.
- 부품 라벨: DOM으로 그린다. 겹치면 우선순위가 낮은 라벨을 숨기고, 낮은 주기로 광선을 쏴서 부품에 가려졌는지 확인한다.
- 쉬스 개념 영역: 양쪽 전극 근처에 반투명 링을 그린다. 계산한 경계가 아니라 개념을 보여주는 표시라고 명시한다.

## 2026-11-12 확장: 추가된 재질과 효과

- 재질 preset 추가: painted_dark, polymer_pad(groove가 있는 polyurethane pad), polymer_white(PPS, PEEK 계열 부품), rubber_membrane, foup_polymer, safety_marking, belt_fabric. `src/materials/materialLibrary.ts`.
- Remote source glow: CCP와 같은 ray-march shader를 discharge tube 내부 bounds로 그린다. transport section의 afterglow는 같은 shader를 낮은 강도로 한 번 더 쓰며 toggle로 끈다. wafer 위에는 glow가 없다.
- CMP: slurry stream(얇은 tube), pad 위 film(반투명 disc), optical path(선)와 footprint(disc). footprint는 window가 wafer 아래에 있을 때만 보인다.
- OHT: belt는 길이를 scale로만 바꾼다. rail frame overlay는 station seating 영역과 접근점, travel 0 m 표시를 그린다.
- 계측 marker: instrument body는 호박색 구, measurement point는 청록색 diamond, optical path는 초록 선. marker는 센서 형상이 아니다.
- 단면: 회전 부품은 각자 축 기준으로 같은 방위의 sector를 제거한다. 단면 중에는 자전 표시를 멈춘다.
- Bay overview는 장비 윤곽과 라벨을 우선하고 비활성 장비는 plasma step 수를 줄인다.

## 2026-11-16: 상세 장비 모델

- 거리별 보기: bay 전체에서는 tool 외장, load port, OHT와 rail, 통로, 서비스 영역이 보이고(cover 닫힘), 장비를 고르면 그 장비의 cover가 떨어져 robot, load lock, wet zone, 배관이 보인다. 가까이 가면 joint, end effector, gate, sensor bracket, flange, 이음판 같은 fine 부품이 보인다. Fine 부품은 카메라가 4.5 m보다 멀고 비활성인 장비에서 숨긴다(`lod: "fine"`).
- Cover: panel 부품에 `cover` 표시가 있다. Auto는 선택한 장비만 열고, Closed와 Removed는 전체에 적용한다. Cover 제거는 보기 전용이며 door와 gate, shutter 열림은 시나리오의 scripted 값으로만 바뀐다.
- 재질 추가: painted_offwhite(장비 외장), polymer_gray(PVC shutter, splash shield, wet deck 부품), wafer_front(wafer frontside 반쪽). 내부는 machined aluminum, stainless, ceramic, quartz, polymer, rubber가 서로 다르게 보이도록 기존 preset을 나눠 썼다. Bloom은 계속 꺼 둔다.
- Wafer는 두 겹이다. Frontside 반쪽은 wafer_front, backside 반쪽은 silicon_wafer이고 두 반쪽은 내부 면만 공유해서 z-fighting이 없다. Face up과 face down이 화면에서 구분된다.
- 움직이는 부품과 고정 부품: robot link와 end effector는 흰 계열 도장이나 ceramic, base와 beam은 어두운 강재, shutter와 gate는 회색 polymer로 나눴다.
- 환경(`src/scene/fabEnvironment.ts`, `config/environment/fab-bay-v1.json`): raised floor 타일(통로와 서비스 영역은 막힌 타일, 장비 영역은 타공 타일), 통로 노란 선, 천장 T-bar grid와 FFU, 조명 panel, 벽, 후면 cable tray와 배관과 배기 duct, 장비 facility interface로 내려가는 drop. 장비나 계측 대상이 아니며 선택되지 않는다. 카메라가 천장보다 높으면 천장을, 벽 바깥이면 그 벽을 숨긴다. QA 캡처에서는 `qa/shoot.mjs`의 `env` 옵션으로 끈다.
- 장비 좌표는 그대로 m, +Y 위, Babylon 왼손 좌표계다. 바닥 높이와 장비 위치는 config에서 온다.

## 2026-12-07: 현장감(원격 관제)과 표지

- **조명:** 주광 색을 클린룸 LED에 가까운 중성-차가운 백색(0.97, 0.985, 1.0)으로 바꿨다. SSAO는 radius 0.06, strength 1.0으로 키워서 패널 이음새, 상부 box 아래, cabinet 사이에 접촉 그림자가 생긴다(High만).
- **신호탑:** EFEM 위 신호탑은 4단(위에서부터 적·황·녹·청, SEMI 순서) lens다. `src/scene/signalLamps.ts`가 인스턴스마다 lens 재질을 복제하고, `src/presentation/signalStatus.ts` 규칙에 따라 발광시킨다.
  - 점등 규칙(시연 스크립트에서만 계산):
    - 녹색: 장비가 wafer를 표시하는 동안
    - 황색: wafer가 없는 동안
    - 청색: FOUP가 그 장비의 load port에 있는 동안
    - 적색: 켜지지 않는다(시연에 alarm 출처가 없다)
  - 장비 상태 보고나 SEMI E10 상태가 아니다.
- **표지 atlas:** `scripts/assets/make-signage.py`가 `tool_signage.png`(2048×1024)를 만든다. Blender 외장과 Babylon procedural 부품이 같은 atlas를 쓴다.
  - 내용: ISO 7010 스타일 경고(고전압·고온·부식성·주의), LOTO, EMO 판, 배관 tag, 장치 tag, module 명판
  - Procedural 쪽 재질은 `signage`(alpha test 0.5, zOffset -2)다. 명판에는 domain id만 쓰고, 운전 값과 제조사 로고는 없다.
  - EMO는 module 문과 EFEM 정면에 있다. 빨간 버섯 머리, 노란 collar, EMO 판으로 구성된다.
- **관제 HUD(`overlays.opsHud`, 기본 켬, TopBar 토글 `ops-hud-toggle`):**
  - 뷰포트 네 모서리 bracket
  - 하단 줄: 재생 상태, 대상 장비, 보기 모드와 카메라 preset, presentation timecode, "scripted · 실측 아님"
  - Bay overview label에 상태 줄을 붙였다. 시연 스크립트 단계, 신호탑 점등과 같은 4색 점, "scripted · data unbound"를 보여 준다.
  - 실시간 값, LIVE 표시, 가짜 계측값은 넣지 않았다.

## 2026-12-07 (2차): 8/10 목표 개선 라운드

- **반사 환경:** bay 자체를 굽는 `public/env/fab_bay.env`(`node qa/bake-env.mjs`)를 기본 IBL로 쓴다. 베이크할 때만 천장 LED 발광을 7배로 올려 금속에 천장 하이라이트가 비치게 한다. `?env=studio`로 예전 HDRI를 강제할 수 있다.
- **그림자와 AO:** 4단 `CascadedShadowGenerator`를 쓴다. GLB 외장은 Blender Cycles로 AO를 굽는다(도구당 2048 atlas 1장, `AO_UV`, glTF occlusion texCoord 1). MeshData에 선택적 `uvs2`를 추가했다. 끄려면 `NO_AO=1`을 준다.
- **톤:** exposure 0.98, contrast 1.14, 약한 vignette, 밝은 픽셀만 받는 bloom(threshold 0.92)을 쓴다.
  - Scene fog는 쓰지 않는다. WebGPU에서 fragment input 한도(16)를 넘어서 렌더가 깨지는 것을 확인했다.
- **마감(`src/materials/finishes.ts`):** 도장면 clearcoat, GLB stainless와 aluminium anisotropy, 연기색 관찰창 유리, 화면 유리를 적용한다.
  - Procedural 금속에는 anisotropy를 쓰지 않는다. Roughness noise와 겹쳐 반짝이 잡음이 생기기 때문이다.
  - FOUP shell은 clearcoat이고, 호박색 창판은 반투명이며 그 뒤 벽은 열어 두었다.
- **단면 cap:** 재질별로 밝은 도면색과 hatch를 쓴다(금속은 45° 선, 세라믹은 점, 수지는 무늬 없음).
  - 단면 기본 방향은 slit valve·transfer 쪽(180°)을 피한다. Producer는 285°/95°, Tactras는 280°/100°다.
- **소품:**
  - RF 발생기, RPS, pump는 상세 유닛(`equipmentUnitMeshes`)이다.
  - Producer dry pump는 subfab에 있다고 보고 바닥 관통 collar로 표현한다.
  - Tactras gas box에 받침 기둥, coax 양 끝에 connector를 달았다.
  - CELLESTA:
    - 하부 cabinet frame과 바닥판을 두고, park cup에 받침을 달았다.
    - 뒷면 nozzle에 rotary union을 달고, duct hanger와 filter stand를 추가했다.
    - 대기 제어 volume overlay는 끄고 N2 ring 형상으로 대신한다.
  - Idle module 창 안에 어두운 내부 block을 두고, 문짝에 실제 창 구멍을 냈다.
- **화면:** HMI는 숫자 없는 정적 mimic 화면(`public/textures/hmi_mimic.png`)이다.
- **Bay 벽:** return air grille, 패널 이음새, 정면 양문, 소화기함, 벽 표지를 추가했다(`wall_details`).
- **UI:**
  - Timeline 단계 폭이 64 px보다 좁으면 tick으로 그리고 이름은 tooltip으로 보여 준다.
  - W-01 패널은 기본으로 접혀 있다.
  - Overview label에 지시선이 있다.
  - fps 표시는 fps와 ms/frame이 서로 맞는다.
  - Component tree 항목은 두 줄까지 줄바꿈한다.

## 2026-12-08 (3·4차): 블로커 정리와 사실성 라운드

- **결함 수정:**
  - `chamferedBox` UV는 면의 주 법선 축으로 m 단위 평면 투영한다. 예전 (x + z, y) 투영은 윗면과 아랫면의 v가 한 값으로 접혀 줄무늬로 보였다.
  - Machined aluminium은 등방성 미세 질감과 roughness 0.46(satin)이다. 큰 블록에 bay 환경이 띠로 비쳐 늘어난 텍스처처럼 보이던 문제다. 공용 roughness noise도 긴 줄무늬를 줄였다.
  - Producer plasma 조명은 gap을 향한 면(faceplate, wafer, edge ring, pedestal, lift pin)에만 준다. Point light는 그림자가 없어서 pumping ring과 liner가 단면에서 보라색으로 빛났다.
  - CELLESTA 액막은 wafer와 같은 sector로 자른다. 전체 원판이 잘린 사분면을 덮어 wafer가 반투명해 보였다.
  - SSAO는 radius 0.06, strength 1.0으로 되돌렸다. 0.12로 넓혔더니 EFEM처럼 좁은 함체 안이 줄무늬 AO 잡음으로 차서 측면 창 너머로 얼룩처럼 보였다. 바닥 접촉 음영은 아래 decal이 맡는다.
  - 창 유리(`quartz`, `glass_smoke`)는 반사를 약하고 부드럽게 했다(roughness 0.1~0.14, environmentIntensity 0.4~0.55).
  - Idle module 창 안의 어두운 block은 전용 재질(`paint_interior`)로 AO를 굽지 않는다. AO bake sample은 128이다.
- **배치:** 반송 대상 load port와 idle port의 정면을 같게 맞췄다. OHT rail을 3.3 m로 올렸다(`docs/equipment-assumptions.md` 2026-12-08).
- **바닥 접촉 음영(`src/scene/contactShadows.ts`):** 장비마다 바닥에 선 mesh의 평면 footprint를 canvas에 그려 blur한 뒤, 타일 위 9 mm에 어두운 alpha decal로 깐다. 물리 그림자를 계산하지 않는 시각 처리다.
- **Overview(dollhouse):** 앞벽이 숨으면 그 벽에 붙은 locker, 기둥, 벽쪽 FOUP buffer도 같이 숨는다(뒷면만 보이는 빈 판이 되기 때문).
- **조명:** 환경광 0.85, key 1.55, key 방향을 더 위에서 내리꽂게 했다. Exposure 1.04, contrast 1.2, KHR PBR neutral tone mapping을 유지한다(ACES는 흰 도장이 회색으로 눌려 쓰지 않았다). 바닥 타일은 roughness 0.42~0.5의 반광택이다.
  - 512 px 환경 베이크도 시험했다. 이미 어두워진 조명으로 다시 구워서 장면 평균 밝기가 20 % 떨어졌다. 256 px 베이크를 그대로 쓴다.
- **CELLESTA 단면:** cup 벽과 chuck은 흰 수지, guide는 회색 수지, chamber 벽과 deck은 짙은 도장이다. 단면 보기에서만 FFU 아래 냉백색 chamber 조명(spot, CELLESTA 부품만 비춤)을 켠다. 수지 단면 cap은 성긴 cross-hatch다.
- **표지:** EFEM 정면 경고 라벨과 EMO 판을 load port frame 위로 올리고 키웠다(0.095 m, EMO 0.12 m). 바닥 위치 번호는 정면(출입문 쪽)에서 바로 읽힌다.
- **UI:**
  - TopBar는 1920 px에서 한 줄이다. Instance select는 `PRODUCER-01 · PECVD` 형식이다. Reset, Focus, FOUP section은 2200 px 미만에서 아이콘만 보인다. Renderer와 fps는 badge 하나다.
  - Scenario select는 짧은 제목(`shortTitle`)을 쓰고, 전체 제목은 tooltip에 있다.
  - Timeline 위에 장비색 legend가 있다. 시간축 설명은 "시연 시간축 · 장비 연계"다.
  - 조작 안내는 8초 뒤 "?" chip으로 접힌다(hover/focus로 다시 펼침).
  - Overview tag 문구는 "시연 스크립트 · 실측 미연결"이다. 관제 HUD 모서리 bracket은 지웠다.
  - Overview를 벗어나면 camera preset이 "Free view"가 된다.
- **QA 캡처(`qa/shoot.mjs`):** pointer를 canvas 밖으로 옮기고, 장비 전환 뒤 camera fly-in이 끝나 자세가 고정될 때까지 다시 적용한 뒤 찍는다. 이전에는 backend마다 F02 구도가 달랐다.

## 2026-12-09: 남은 지적 정리 (4차 검토 (b) 항목)

- **배관 ID 마커(`src/geometry/pipeMarkers.ts`, 재질 `pipe_marker`):**
  - 배관을 감싸는 얇은 띠에 이름과 흐름 화살표를 그린다. Atlas는 `scripts/assets/make-signage.py`가 `pipe_markers.png`(2048 × 1024)로 따로 만든다. GLB에 들어가는 표지 atlas는 건드리지 않는다.
  - 글자는 수평 배관에서 기본 시점의 오른쪽으로, 수직 배관에서 위로 읽힌다. 흐름이 반대면 화살표만 뒤집힌 tile(`_rev`)을 쓴다.
  - 둘레에는 글자를 최대 4번 반복하고, 굵은 관에서는 사이를 띠 색으로 채운다. 반복을 제한하지 않았더니 foreline에서 글자가 14번 반복돼 줄무늬처럼 보였다.
  - 장비 마커는 `lod: "fine"`이라 멀리서는 숨는다. 잘리는 배관 위 마커는 `hide-in-sector`로 단면과 함께 사라진다.
- **HMI 화면:** `hmi_screen_producer`, `hmi_screen_etch`, `hmi_screen_clean`, 그리고 범용 `hmi_screen`이 있다. 제목 띠 accent 색도 장비마다 다르다(파랑, 주황, 청록). 모두 "ILLUSTRATIVE MIMIC · NO LIVE DATA" footer가 있고 값은 없다.
- **EFEM fascia:** `station.efem.fascia`(재질, 높이, 명판 폭)가 있으면 정면 위에 띠를 두고 명판을 그 가운데에 크게 붙인다. ETCH-01은 짙은 띠, CLEAN-01은 회색 띠다.
- **Tactras 하부:** RF feed가 동축 sector 부품(rod, PTFE sleeve, 접지 tube)이 되어 단면에서 hatch로 보인다. Match는 단면에서도 자르지 않는 닫힌 장치(`equipmentUnitMeshes`: bezel, 통풍구, 창, 손잡이)로, frame 하부 rail에 선다.

