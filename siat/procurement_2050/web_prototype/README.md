# web_prototype — 2050 조달청 체험관 three.js 프로토타입 (4차 에셋)

`../exports/*.glb`를 **읽기 전용으로 import**한다(`import.meta.glob`, 복사본 없음). 축·extras·홀로그램 규약은 `../exports/README.md`와 `manifest_*.json`을 따른다.

```bash
npm install
npm run dev                      # http://localhost:5173
npm run build && npm run preview # http://localhost:4173 (파일 감시 없음)
```

UI 테마: `src/theme-pixel.css`(크림색 종이 창 + 픽셀 테두리)와 `src/pixel.js`(문자 격자로 찍은 픽셀 아이콘 · 테두리). 제목용 픽셀 폰트는 [갈무리(Galmuri)](https://github.com/quiple/galmuri) `galmuri@2.40.3`, SIL Open Font License 1.1.

고정 버전: `three@0.186.1`, `three-mesh-bvh@0.9.15`, `vite@8.3.4`(8.3.2는 개발 서버 보안 권고가 있어 8.3.4로 올림). `.npmrc`는 `save-exact=true`.

> **OneDrive 주의:** 이 폴더는 OneDrive 안에 있다. 파일 내용이 바뀌지 않아도 OneDrive가 감시 이벤트를 일으켜 `npm run dev`가 페이지를 저절로 새로고침할 수 있다. 오래 테스트하거나 시연할 때는 `npm run build && npm run preview`를 쓰거나, 폴더를 OneDrive 밖으로 옮긴다.

## 흐름과 조작
0. **시작 화면**(`src/intro.js` · `intro.css`, 마크업은 `index.html`의 `#start`): ① 첫 출근 환영(2040년 5월 22일 화요일) · 용어 → ② 조작법 · 설정(마우스 감도 · 위아래 반전 · 시작 시점 · 길안내 · 빛 번짐 · 전체화면, `localStorage`의 `proto.settings`) → **[시작하기]** → 엘리베이터 문이 열리고, 바로 앞의 나르미가 인수인계 대화(`src/talk.js`, 13줄)를 시작한다. 오늘의 목표는 이 대화에서 알려 주며, 왼쪽 위 목표 카드에서 지금 설명하는 칸이 켜진다. 대화는 건너뛸 수 없고 저절로 넘어가지도 않으며, 그동안 달이는 걷지 않는다(→ · E · Enter · 클릭으로 다음, ←로 이전). 나르미는 합니다체로 말한다.
1. 플레이어는 **달이**(`dari_player.glb`)로, 1인칭으로 진행한다.
   - 카메라는 `DARI_FP_CAMERA` 위치(1.65 m, 0.3 m 앞)에 둔다.
   - 1인칭에서는 머리 메시를 숨긴다.
   - 충돌 캡슐은 r 0.35 / h 1.8 그대로다.
2. **WASD**로 이동하고, **Shift**로 빠르게 걷고, **마우스**로 시점을 돌린다. 화면·버튼은 **클릭/E**로 조작하고, **Esc**로 패널을 닫는다.
3. VR 헤드셋이 있는 곳의 트리거 안에서 **E/클릭**을 누르면 원격조종이 시작된다.
   - 북동쪽 VR 원격조종 스테이션 포드 A(`TRG_TELEOP_A`): 스마트 비축 창고 씬(`warehouse_*.glb`)의 창고 나르미
   - 포드 B(`TRG_TELEOP_B`): 본관 나르미
   - 공급망 부스 VR 공간(`TRG_VR_SUPPLY`, 수납장 자리): 창고 나르미
   - 조달 요청 부스 VR 공간(`TRG_VR_REQUEST`, 수납장 자리): 본관 나르미
   - 앵커에 `display_mode:"fullscreen"`이 있으면(`vr:true`면 기본값) 브라우저 전체화면으로 바뀐다. 이때 "VR 연결 중" 전환이 나오고, 1인칭 HUD가 숨겨지고, 로봇 3인칭 화면만 보인다.
   - WebXR(`immersive-vr`)을 지원하는 브라우저와 헤드셋이 있으면 XR 세션으로 들어간다. 헤드셋 실기기 테스트는 아직 안 했다.
4. 원격조종 중 조작:
   - **WASD**로 카메라 기준으로 이동한다(최고 `max_speed_mps` 1.2). 몸체는 `turn_rate_dps` 90°/s로 이동 방향을 향해 돈다.
   - **마우스**로 3인칭 카메라를 돌린다. **V**는 로봇 시점(`CAMFP_VISOR`)으로 바꾼다.
   - **Q**(또는 Esc)를 누르면 전체화면이 풀리고, 그 VR 자리의 `type:"stand"` 앵커로 돌아와 받침대를 바라본다. 로봇은 가장 가까운 웨이포인트부터 다시 순찰한다.
5. **창고 출고 퀘스트**(창고 나르미를 원격조종할 때만):
   - 입고 탁자의 상자 앞에서 **F/E/클릭**으로 집는다. 대상 상자는 빛나고, 나르미는 날개를 앞으로 모은다.
   - 출고 바구니 앞(`ANCHOR_WH_DROP_BASKET`)에서 다시 누르면 바구니에 넣는다. 다른 곳에서 누르면 바닥에 내려놓는다(벽 안이면 거부).
   - 3개를 다 넣으면 "퀘스트 클리어!"와 걸린 시간이 나온다. 오른쪽 위 HUD와 `SCREEN_WH_QUEST`에 진행도가 보인다. **R**은 다시 하기다.
   - 들고 있는 채로 원격조종을 끝내면 상자는 제자리로 돌아간다.
6. **H**는 통계 오버레이(VR 모드에서도 표시), **B**는 블룸, **T**는 AgX↔ACES 톤매핑, **L**은 `HOLO_LAYER_*` 표시를 켜고 끈다.

## 구성
| 파일 | 내용 |
|---|---|
| `src/main.js` | 씬 2개(본관·창고)를 준비한다. 둘 다 RoomEnvironment PMREM + Hemisphere + 약한 Directional 조명을 쓴다. 이 밖에 에셋 로드, 원격조종 전환, 피드 렌더 타깃, FPS·draw call 오버레이, 디버그 핸들을 맡는다. |
| `src/physics.js` | `StaticWorld`: 씬마다 `COL_*`(`kind:"static"`)을 BVH로 묶고, `TRG_*`(`kind:"trigger"`)를 OBB로 판정한다. `CapsuleController`는 플레이어와 로봇이 같이 쓴다. `world.dynamic`의 원통끼리 서로 밀어내며, 자기 자신은 `owner`로 건너뛴다. |
| `src/avatar.js` | 달이: 루트 `type:"player_avatar"`, 1인칭 카메라 `type:"camera_rig"` + `mode:"first_person_player"`, 머리 `joint:"neck"`(1인칭에서 숨김), 팔 `joint:"shoulder"`(걸을 때 흔듦). |
| `src/robot.js` | 나르미: 씬의 `type:"robot_home"` 앵커마다 하나씩 인스턴스한다. `robot_waypoint`의 `next`/`dwell_s`를 같은 `unit`끼리만 따라간다. 순찰은 1 m/s 이하이고 캡슐 충돌을 적용한다. 6초 동안 막히면 다음 웨이포인트로 넘어간다. 머리는 2 m 안의 플레이어를 바라보고, pitch 범위는 루트 `joints` 문자열에서 읽는다. `kind:"dynamic"` 원통(r 0.629, h 2.4)으로 충돌한다. 반투명 바이저는 `depthWrite=false`다. |
| `src/teleop.js` | `ChaseCam`: `CAM3P_ANCHOR`(`look_at` → `CAM3P_TARGET`)의 팔 길이·`fov_deg`·`follow_lag_s`·`min_distance_m`를 쓴다. `collision:"spring_arm"`이면 타깃→앵커로 레이 5개를 쏴서 벽·랙에 막힐 때 즉시 당기고, 다시 늘릴 때는 천천히 늘린다. 팔이 접힐수록 카메라를 최대 54° 들어 올리고 시선을 로봇 앞으로 1.6 m 옮긴다(바구니 앞처럼 뒤가 막힌 곳에서 로봇 머리 너머가 보이게). 로봇 시점은 `type:"camera_rig"` + `mode:"first_person_robot"`이다. |
| `src/quest.js` | 창고 출고 퀘스트. 상자는 `type:"pickup"`(Group이어도 됨), 바구니는 트리거 `type:"drop_zone"`(`target_count`, `quest_title_ko`), 손 위치는 `type:"carry_socket"`이다. 없으면 임시 상자·바구니를 만든다. 들고 있을 때 캡슐 반경을 상자 앞면까지 넓힌다(손 0.846 + 상자 반 0.225 = 1.07 m, 상한 +0.5 m). 창고의 가장 좁은 통로(랙 D 끝 ↔ 출고 탁자)는 2.63 m다. |
| `src/interaction.js` | 화면 중앙에서 레이캐스트한다. 부스의 `clickable` `SCREEN_*`/`BTN_*`는 같은 `booth_id` 트리거 안에서만 조작된다. 나르미는 몸체를 바라보고 `max_distance_m`(2.2) 안이면 조작된다. 트리거의 `anchor`가 `target_robot` extras를 가진 앵커면 구역 동작(원격조종 시작)이 된다. |
| `src/screens.js` | CanvasTexture UI를 그린다(`flipY=false`). 본관: AI 부스, 요청 현황, 제목판(`ui_slot:"booth_title"` 전부), 원격조종 상태 A/B. 창고: `SCREEN_WH_STATUS/DOCK/PICK_IN/PICK_OUT/ZONE_A..D`. |
| `src/holo.js` | 투명 홀로 재질에 `depthWrite=false`, `renderOrder`, 스캔라인(`alphaMap` offset 흐름), 깜빡임을 적용한다. `HOLO_MASCOT`은 Y축 빌보드다. |

**피드 화면** `SCREEN_TELEOP_FEED`(`ui_slot:"teleop_feed"`)에는 창고 나르미의 3인칭 카메라 영상이 렌더 타깃으로 나온다. 크기는 609×320이고, 본관을 보는 카메라가 스테이션 16 m 안에 있을 때만 2프레임에 한 번 렌더한다.

## 성능
기준 기기는 인텔 내장 GPU + 200% 배율 노트북 화면(1440×900, 실제 2880×1800)이다. 여기서는 GPU의 픽셀 처리량과 캔버스 화면 업로드가 프레임 시간을 정한다.
- **적응형 해상도**: 시작 배율은 `min(devicePixelRatio, 2)`이다. 1초 평균이 2초 연속 45 fps 밑이면(30 fps 밑이면 바로) 배율을 내리고, 5초 연속 60 fps 가까이(17 ms 미만) 나오면 0.125씩 올려 본다. 17~22 ms 사이에서는 그대로 둔다. 범위는 0.75~최대다. 올린 뒤 3초 안에 다시 느려지면 60초 동안 올리지 않는다. 내렸는데 다음 1초가 10 % 넘게 빨라지지 않으면(CPU · draw call 병목) 되돌리고 60초 동안 내리지 않는다. 배율은 그리기 전에 바꾼다(그린 뒤에 바꾸면 캔버스가 지워진 채로 나가 한 프레임 깜빡인다). 현재 배율은 통계 오버레이(**H**) 맨 아래 `res` 줄에 보인다. XR 중에는 손대지 않는다.
- **캔버스 화면**(`CanvasScreen`): CPU 캔버스(`willReadFrequently`)를 쓴다. GPU 가속 캔버스는 WebGL로 올릴 때마다 동기화가 걸려 훨씬 느렸다.
- **주기적 다시 그리기**(`redrawSeen`): 이번 프레임에 그려지는 씬의 카메라 시야 안에 있는 화면만 다시 그린다. 피드 카메라에 비치는 창고 화면도 포함한다. 작게 보이면(반지름 < 거리×0.1) 2 Hz, 중간이면(< 거리×0.25) 절반 빈도로 그린다. 클릭 등으로 내용이 바뀔 때 부르는 `redraw()`는 그대로 바로 그린다.
- **거울**: 반사 패스는 본관 전체를 한 번 더 그린다(내장 GPU에서 약 6 ms). 거울이 화면에서 차지하는 넓이(네 꼭짓점을 near 평면에서 잘라 화면에 옮긴 넓이)가 12 %를 넘고 6 m 안이면 매 프레임, 12 %를 넘지만 멀거나 2~12 %면 2프레임, 2 % 아래면 4프레임에 한 번 반사를 다시 그린다. 시작 지점에서 나르미와 대화할 때(거울이 왼쪽 가장자리에 조금 걸림)는 4프레임에 한 번이다. 30 m 아래 거리(`CITY_BELOW`, 삼각형 약 45만 개)는 `CITY_LAYER`(5)라 반사 카메라가 그리지 않는다.
- **정적 메시 합치기**(`staticmerge.js`): 재질을 객체가 아니라 값(색 · 수치 · 텍스처 · defines)으로 비교해, 코드로 물건마다 만든 같은 재질도 한 덩어리로 합친다(`onBeforeCompile` · `clippingPlanes`가 있는 재질은 따로). 청소 로봇은 솔(통째로 돎)마다 · 몸체(바퀴 · 눈 제외)를 합쳐 40 → 15개, 정문 엘리베이터도 합친다. 시작 지점 정면 draw call 약 753 → 630.
- **천장 전광판**(`jumbotron.js`): 1280×720 캔버스를 시야 안에 있을 때만 다시 그린다(6 fps, 멀면 2 fps).
- **시작 화면**: 시작 화면이 3D를 덮는 동안 시뮬레이션 · 렌더를 쉬고, 로딩 끝에 `renderer.compileAsync`로 본관 셰이더를 미리 컴파일한다.

## 데이터 규약(이름 대신 userData로 찾는 것)
- 로봇 루트는 `type:"physical_ai"`, 홈 앵커는 `type:"robot_home"`이고, 앵커 이름이 로봇 id가 된다(예: `ANCHOR_NARMI_HOME_BASE`).
- VR 자리(포드·부스 VR 공간)는 `type:"interact"` + `target_robot`, `robot_scene`, `robot_home_anchor`, `display_mode`로 찾는다. 트리거는 `anchor`로 연결되고, 트리거에 `booth_id`가 있어도 VR 앵커가 우선이다.
  - 복귀 위치는 가장 가까운 `type:"stand"` 앵커다.
  - 상태 화면은 `SCREEN_TELEOP_STATUS_<포드>` 또는 `SCREEN_VR_<부스>`다.
- 스폰은 `type:"spawn"`으로 찾는다.

## 검증용 콘솔 핸들 `window.__proto`
- 1인칭 이동·조작: `walk([[x,z],...])`, `stopWalk()`, `stepUntil(promise)`, `step(n)`, `lookAtObject(name)`, `click()`
- 원격조종: `drive(x,y)`, `setCam(yawDeg,pitchDeg)`, `exitTeleop()`
- 측정: `benchmark(n)`, `stats`(`maxPenetration`, `maxRobotPenetration`, `minArm`)
- 해상도: `res`(현재 배율·자동 여부), `setRes(pr)`(고정, `null`이면 자동), `adaptResolution(dt)`(판단 로직만 돌려 보기)
- `step`/`stepUntil`은 고정 dt로 진행하므로 탭이 숨겨져 rAF가 멈춰도 동작한다.

## 알려진 한계 / 다음 단계
- WebXR 경로는 코드만 있고 헤드셋으로 테스트하지 않았다.
- 데스크톱 앱 내장 브라우저 창은 페이지 전체화면을 허용하지 않아서(오류 없이 무시됨) 실제 전체화면은 Chrome이나 Edge에서 확인해야 한다.
- 창고의 `ANCHOR_WH_CCTV_*`는 아직 연결하지 않았다. 퀘스트 점수는 걸린 시간만 표시한다(팀 점수표 연동 전).
- 순찰 경로는 직선이고 충돌하면 미끄러진다(내비메시 없음).
- 공유 메시를 InstancedMesh로 바꾸지 않았다. 입구 시점 draw call은 약 410이고, 거울 반사 패스를 더하면 약 525다.
- 거울에만 비치는 캔버스 화면은 시야 판정에서 빠져 2 Hz 밖에서는 멈춰 보일 수 있다.
- 레이캐스트는 clickable 메시만 검사한다.
