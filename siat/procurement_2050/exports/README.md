# exports — 2050 조달청 체험관 환경 패키지 (4차 최신)

## 6차 — 창고 출고 퀘스트 공간 + 나르미 운반 소켓 (최신)
- **게임 흐름:** 창고 나르미를 원격조종해 PICK_IN 테이블의 박스 3개를 출고 바구니에 담으면 퀘스트가 클리어된다. 판정과 진행도는 웹 엔진이 처리한다.
- **`warehouse_visual.glb` 추가분:**
  - `WH_QUEST_BOX_01..03`: 0.45 m 큐브, 원점은 중심. PICK_IN 테이블 롤러 위(z 0.92)에 놓여 있다.
    - extras: `type: pickup`, `item_id`(MASK / AIR_SENSOR / RATION), `label_ko`(방역 마스크 / 공기질 센서 / 비상 식량), `quest_id: wh_outbound`
    - 색 띠로 구분: 하늘·청록 발광·호박. 충돌 GLB에는 없다(런타임 이동).
  - `WH_QUEST_BASKET`: 0.9 × 0.9 m, 테두리 높이 0.78 m, 위치 (10.25, −8.8), PICK_OUT 테이블 동쪽. extras: `type: drop_target`, `accepts: pickup`, `target_count: 3`
  - `WH_QUEST_MARKS`: 바구니 바닥 링, 픽업 테이블 호박색 테두리, 청록 화살표
  - `WH_QUEST_POST` + `SCREEN_WH_QUEST`(1.2 × 0.6 m, `ui_slot: wh_quest`, 로봇이 다가오는 북쪽을 향함)
  - `ANCHOR_WH_DROP_BASKET`(10.25, −7.45, 바구니를 향함, `trigger: TRG_WH_BASKET`)
  - `ANCHOR_WH_QUEST`: 퀘스트 메타(`quest_title_ko`, `pickups`, `drop_zone`, `screen`, `start_anchor`)
- **`warehouse_colliders.glb` 추가분:**
  - `COL_WH_BASKET_N/S/E/W/BASE`, `COL_WH_QUEST_POST`
  - `TRG_WH_BASKET`: `kind: trigger`, `type: drop_zone`, `quest_id: wh_outbound`, `accepts: pickup`, `target_count: 3`, `quest_title_ko: 출고 바구니에 비축 물자 3개 담기`. 범위는 바구니 내부부터 테두리 위 0.4 m까지.
- **`narmi_robot.glb`:** `NARMI_CARRY_SOCKET`(부모 `NARMI_BODY`, `type: carry_socket`)
  - 위치: glTF (0, 1.10, −0.85) = 가슴 앞, 날개 사이. 허리 회전을 따라간다.
- **변경:** PICK_IN·PICK_OUT 테이블 위 장식 상자를 제거했다.
- **검증:**
  - 창고 시각·충돌 재임포트 PASS, 메시 이슈 0
  - 나르미(반경 0.63 m)가 순찰 6곳, PICK_IN·OUT, DROP_BASKET 모두 도달. 순찰 경로는 바구니 충돌과 겹치지 않는다.
  - 홀 쪽 GLB 6종 재임포트 PASS
- **6차 보완(three.js 세션 피드백):** PICK_IN·PICK_OUT 테이블과 바구니를 남쪽으로 0.5 m 옮겼다(테이블 y −9.3, 바구니 (10.25, −9.3), `ANCHOR_WH_DROP_BASKET` (10.25, −7.95), 픽업 앵커 y −8.05).
  - 랙 끝 ↔ PICK_OUT 테이블 통로: 2.13 m → 2.63 m
  - 투입 지점 뒤 랙까지 거리: 1.35 m → 1.85 m (3인칭 카메라 공간)
  - 재임포트 PASS, 동선 전 지점 도달. 크기: 창고 시각 2,943,536 B
- **크기:** 창고 시각 2,945,216 B / 49,018 tris (보완 전), 창고 충돌 35,944 B
- **백업:** `archive_r5/`
## 5차 — 부스 수납장 → VR 베이
- **변경:**
  - REQUEST·SUPPLY 부스의 수납장(`BOOTH_REQUEST_RACK`, `BOOTH_SUPPLY_RACKS`)과 충돌(`COL_BOOTH_REQUEST_RACK`, `COL_BOOTH_SUPPLY_RACK_L/R`)을 제거했다.
  - 원격조종 스테이션(TELEOP)은 그대로다.
- **새 VR 베이** (부스 로컬 (−2.65, 1.25), 입구 쪽 왼벽 옆, 레일 입구가 로비를 향함):
  - `BOOTH_<ID>_VRBAY`: 발판, 홀로그램 링, 안전 레일, VR 헤드셋 받침대
  - `SCREEN_VR_<ID>`: 왼벽 상태 화면
  - `ANCHOR_VR_STAND_<ID>` (`type: stand`)
  - `ANCHOR_INTERACT_VR_<ID>` (`type: interact`, `max_distance_m` 2.0, `trigger: TRG_VR_<ID>`)
  - `TRG_VR_<ID>` (`kind: trigger`, `anchor: ANCHOR_INTERACT_VR_<ID>`)
  - `COL_BOOTH_<ID>_VR_RAIL_W/E/N`, `COL_BOOTH_<ID>_VR_PEDESTAL`
- **조종 대상:**
  - SUPPLY: `target_robot: NARMI_WAREHOUSE`, `robot_scene: warehouse`, `robot_home_anchor: ANCHOR_NARMI_HOME_WAREHOUSE`
  - REQUEST: `target_robot: NARMI_BASE`, `robot_scene: hall`, `robot_home_anchor: ANCHOR_NARMI_HOME_BASE`
  - 공통: `view_mode: third_person`, `vr: true`
- **`display_mode: "fullscreen"`:** VR 베이와 원격조종 포드 A/B의 앵커 모두에 추가했다. VR 기기를 쓰면 로봇 3인칭 화면을 전체화면으로 보여 주라는 신호다(구현은 웹 엔진).
- **검증:**
  - GLB 6종 재임포트 PASS, 충돌 커버리지 누락 0, 이름 규칙 0
  - 시작점에서 `ANCHOR_VR_STAND_REQUEST/SUPPLY` 모두 도달, 진입 통로 1.4 m
  - 첫 배치(레일 입구가 부스 안쪽)는 SUPPLY 지도 테이블과의 틈이 0.6 m라 도달 실패 → 위치와 방향을 바꿔 해결
- **크기:** 홀 시각 2,599,580 B / 58,378 tris, 홀 충돌 119,872 B
- **백업:** `archive_r4/` (4차 홀 마스터·GLB)
## 4차 기준 현재 파일 (모두 재임포트 검증 PASS, `docs/logs/glb_validation.json`, `docs/logs/w_report.json`)
| 파일 | 크기 | 내용 |
|---|---|---|
| `procurement_hall_visual.glb` | 2,451,096 B | 본기지(로비) 시각 메시 147 + Empty 29, 53,630 tris. 홀로그램 텍스처 내장, VR 원격조종 스테이션 포함 |
| `procurement_hall_colliders.glb` | 111,068 B | 본기지 충돌·트리거(`TRG_TELEOP_A/B` 포함) |
| `narmi_robot.glb` | 554,544 B | **나르미 피지컬 AI 로봇**(공식 마스코트 기반, 2.4 m). 본기지·창고 두 곳에 같은 에셋을 인스턴스 |
| `dari_player.glb` | 316,696 B | **달이 플레이어 아바타**(1.95 m, 1인칭 카메라 앵커 `DARI_FP_CAMERA` 1.65 m) |
| `warehouse_visual.glb` | 2,800,612 B | **스마트 비축 창고**(별도 씬, 원점 = 바닥 중심) 46,212 tris, 재질 16 |
| `warehouse_colliders.glb` | 26,836 B | 창고 충돌(벽, 랙 열 4, 독, 피킹, 볼라드) |
| `manifest_{visual,colliders,narmi,dari,warehouse,warehouse_colliders}.json` | — | 오브젝트 전체 목록의 정본 |

**퇴역:** `physical_ai_guide.glb`, `manifest_robot.json` → `archive_r3/`. 홀 앵커 `ANCHOR_ROBOT_*`도 `ANCHOR_NARMI_*`로 교체됐다. 아래의 "피지컬 AI 로봇 GLB" 절은 3차 기록이다.

### 나르미 로봇 (`narmi_robot.glb`)
- **루트:** `NARMI_ROOT`. 원점은 바닥이고 정면은 glTF −Z다.
- **관절:**
  - `NARMI_BASE` (발·구동부)
  - `NARMI_BODY` 허리: Z
  - `NARMI_HEAD` 목: Z, X (−20..20°)
  - `NARMI_WING_L/R` 어깨: X, Y
- **눈 (8차):** `NARMI_EYE_L/R`(`type: eye`)는 머리의 자식이고, 피벗이 눈 중심이다. 로컬 Y(위)로 눌러 깜빡인다. 웃는 눈 `NARMI_EYE_HAPPY_L/R`(`type: face_expression`, `expression: happy`, `default_visible: false`)는 처음엔 숨겨 두고 대화 중에 눈 대신 보여 준다.
- **바이저:** `NARMI_VISOR`는 공식 "스마트 안경"을 표현한 반투명 HUD 바이저다(`M_Narmi_Visor`, BLEND).
- **충돌:** `COL_NARMI_BODY` (r 0.63 m, h 2.4 m, `kind: dynamic`)
- **상호작용:** `ANCHOR_INTERACT_NARMI`
- **원격조종 카메라:**
  - `CAM3P_ANCHOR`(로봇 뒤 4.1 m, 위 3.1 m) → `CAM3P_TARGET`(1.6 m). extras: `fov_deg` 70, `follow_lag_s` 0.15, `collision: spring_arm`, `min_distance_m` 1.2. **스프링 암 필수**: 창고 충전 독 뒤 공간은 약 3.4 m다.
  - `CAMFP_VISOR`: 로봇 1인칭 시점(선택)

### 달이 아바타 (`dari_player.glb`)
- **구성:** `DARI_ROOT` → `DARI_BODY`(+ `DARI_BAG` 비축가방), `DARI_HEAD`, `DARI_ARM_L/R`, `DARI_TAIL`
- **1인칭 카메라:** `DARI_FP_CAMERA` (1.65 m, 정면 −Z). 1인칭일 때는 머리 메시를 숨긴다.
- **게임용 캡슐:** `COL_DARI_BODY` extras 기준 r 0.35 m / h 1.8 m (모델 키 1.95 m와 별개)

### VR 원격조종 스테이션 (홀 NE 슬롯, `TELEOP_ROOT`)
- **포드 A → 창고 나르미**, **포드 B → 본기지 나르미**
- **앵커:** `ANCHOR_TELEOP_STAND_A/B`(포드 위), `ANCHOR_INTERACT_TELEOP_A/B`(VR 헤드셋 받침대)
  - extras: `target_robot`(NARMI_WAREHOUSE | NARMI_BASE), `robot_scene`(warehouse | hall), `robot_home_anchor`, `view_mode: third_person`, `vr: true`
- **화면:** `SCREEN_TELEOP_FEED`(로봇 3인칭 영상), `SCREEN_TELEOP_STATUS_A/B`, `LABEL_PLATE_TELEOP`
- **트리거:** `TRG_TELEOP_A/B`
- **본기지 나르미 앵커:** `ANCHOR_NARMI_HOME_BASE` + `ANCHOR_NARMI_WAYPOINT_01..06`

### 스마트 비축 창고 (`warehouse_visual.glb` / `warehouse_colliders.glb`)
- **크기:** 32 × 26 m, 높이 9.5 m. 축과 단위는 홀과 같다(Blender Z-up → glTF Y-up, 1 = 1 m).
- **앵커:**
  - `ANCHOR_NARMI_HOME_WAREHOUSE`(충전 독, 정면 −Z = 통로 방향)
  - `ANCHOR_WH_WAYPOINT_01..06`(순환, `next`/`dwell_s`)
  - `ANCHOR_WH_PICK_IN/OUT`(작업 정지 지점, `task`)
  - `ANCHOR_WH_CCTV_1..4`(보조 카메라)
  - `WH_SCENE_ORIGIN`
- **화면:** `SCREEN_WH_STATUS`(북쪽 벽 7 × 2.6 m), `SCREEN_WH_DOCK`, `SCREEN_WH_PICK_IN/OUT`, `SCREEN_WH_ZONE_A..D`
- **충돌:** `COL_WH_*`(랙 열은 열마다 박스 1개), `COL_FLOOR_WAREHOUSE`, `COL_CEILING_WAREHOUSE`
- **나르미:** 창고 GLB에는 포함하지 않는다. `narmi_robot.glb`를 홈 앵커에 인스턴스한다.

---

| 파일 | 크기 | 내용 |
|---|---|---|
| `procurement_hall_visual.glb` | 2,008,884 B | 시각 메시 140개(고유 메시 111개) + Empty 24개, 46,288 tris, 재질 28개(헬퍼 3개 포함), 홀로그램 PNG 텍스처 4장 내장 |
| `procurement_hall_colliders.glb` | 97,288 B | 충돌 박스/볼록 메시 73개 + 트리거 4개 + 루트 Empty 3개, 972 tris, 재질 없음 |
| `physical_ai_guide.glb` | 251,616 B | 피지컬 AI 안내 로봇(루트 원점 기준) 13 오브젝트, 5,416 tris, 관절 피벗·얼굴/가슴 홀로그램 화면·동적 충돌 원통 포함 |
| `manifest_visual.json` / `manifest_colliders.json` / `manifest_robot.json` | — | 오브젝트별 부모, 월드 위치(Blender/glTF 좌표), bbox, tris, 재질, custom props (**전체 오브젝트 목록의 정본**) |

> 2·3차 개선(전시 패널, 홀로그램, 마스코트, 로봇)으로 오브젝트가 늘었다. 아래 목록은 v1 구성과 추가분이며, 이름 전체는 매니페스트가 정본이다.

생성 스크립트: `scripts/p4_export.py`. 검증 스크립트: `scripts/p4_reimport.py` → `docs/logs/glb_validation.json`

## 축 · 스케일 · 기준점
- **단위 1 = 1 m.** 스케일이 적용되지 않은 오브젝트는 없다(모든 오브젝트 scale = 1, 재임포트 확인).
- **glTF는 +Y up이다.** Blender (x, y, z) → glTF (x, z, −y)로 변환된다.
  - Blender +Z(위) → glTF +Y
  - Blender +Y(북쪽, 입구→AI 부스) → glTF **−Z**
  - Blender +X(동쪽, SUPPLY 쪽) → glTF +X
- **월드 원점:** 키오스크 중심 바닥(0, 0, 0). 바닥 윗면은 높이 0이다.
- `PLAYER_SPAWN`은 glTF (0, 0, 18.2)에 있고 회전이 없으므로 **−Z 방향(three.js 기본 forward)** 을 바라본다. 이 방향이 홀 중심축이다.
- `HELPER_AXIS_REF`는 Blender (−20, −20, 0) = glTF (−20, 0, 20)에 있는 1 m 축 기즈모다. 빨강 = +X, 초록 = Blender +Y(glTF −Z), 파랑 = 위. 엔진에서 축 변환을 확인한 뒤 숨기거나 삭제한다.

## 시각 GLB 포함 오브젝트 (103)
- **10_ARCHITECTURE (33):** `FLOOR_HALL`, `FLOOR_VESTIBULE`, `FLOOR_INLAYS`, `FLOOR_GUIDE_MAIN`, `FLOOR_GUIDE_REQUEST`, `FLOOR_GUIDE_AI_REVIEW`, `FLOOR_GUIDE_SUPPLY`, `WALL_PERIMETER`, `WALL_ENTRANCE_LINTEL`, `WALL_SKIRTING`, `WALL_COVE`, `WALL_FIN_S_01..04`, `WALL_FIN_N_01..04`, `WALL_FIN_W_01..02`, `WALL_FIN_E_01..02`, `PORTAL_NORTH`, `PORTAL_ENTRANCE`, `CEILING_MAIN`, `CEILING_COFFER`, `CEILING_COFFER_LIGHT`, `CEILING_LIGHT_STRIPS`, `VESTIBULE_WALLS`, `VESTIBULE_DOOR_GLASS`, `VESTIBULE_CEILING`, `EXTERIOR_BACKDROP`
- **20_BOOTH_MODULES (41):** 부스마다 `BOOTH_<ID>_ROOT`(Empty, 부스 전체의 부모), `_SHELL`, `_ACCENT`, `_CROWN`, `_WALLDISPLAY`, `LABEL_PLATE_<ID>`
  - AI_REVIEW: `_CONSOLE`, `_MONITOR_A/B/C`, `_SIDEPANELS`, `SCREEN_AI_REVIEW_MAIN/BID_A/BID_B/BID_C/DESK/CRITERIA/AUDIT`, `BTN_AI_REVIEW_APPROVE/RETURN`
  - REQUEST: `_COUNTER`, `_RACK`, `SCREEN_REQUEST_COUNTER/WALL`, `BTN_REQUEST_SUBMIT`
  - SUPPLY: `_MAP_TABLE`, `_RACKS`, `SCREEN_SUPPLY_MAP/WALL`
- **30_PROPS (14):** `KIOSK_INFO`, `KIOSK_BALANCE_RING`, `SCREEN_KIOSK_S/E/N/W`, `WELCOME_TOTEM`, `SCREEN_WELCOME`, `BENCH_W/E`, `PLANTER_SW/SE/ENTRY_W/ENTRY_E`
- **50_INTERACTION_ANCHORS (14 Empty):** `PLAYER_SPAWN`, `ANCHOR_STAND_<ID>`, `ANCHOR_INTERACT_<ID>`(부스 3개 + `INFO_KIOSK`), `ANCHOR_LABEL_<ID>`, `ANCHOR_BOOTH_SLOT_FUTURE_NW/NE`
- **99_EXPORT_HELPERS (1):** `HELPER_AXIS_REF`

부스 소속 앵커·화면·버튼은 `BOOTH_<ID>_ROOT`의 자식이다. 따라서 루트만 옮겨도 부스 전체가 함께 움직인다.

### 공유 메시 (엔진에서 InstancedMesh로 바꾸기 좋은 것)
`MOD_BOOTH_SHELL`×3, `MOD_WALL_FIN`×12, `MOD_PLANTER`×4, `MOD_SCREEN_KIOSK`×4, `MOD_MONITOR_HOUSING`×3, `MOD_SCREEN_BID`×3, `MOD_LABEL_PLATE`×3, `MOD_BENCH`×2, `MOD_BUTTON_PAD`×2

### 2·3차에서 추가·변경된 시각 오브젝트
- **전시 패널:** `WALL_EXHIBIT_S_W/S_E/NW/NE` + `SCREEN_EXHIBIT_*`. NW/NE는 `removable_for_slot` 속성이 있어 예약 슬롯에 부스를 넣을 때 제거한다.
- **바닥·부스 추가:** `FLOOR_SEAMS_DIAGONAL`, `BOOTH_*_ACCENT_OUTER`, `SCREEN_REQUEST_STATUS`, `SCREEN_SUPPLY_FLOW_L/R`
- **홀로그램 FX:**
  - `HOLO_FX_<화면>`: 코너 브래킷과 발광 레일
  - `HOLO_LAYER_<화면>`: 대형 화면 앞 깊이 레이어
  - `HOLO_BEAM_SUPPLY_MAP`: 지도 투사 벽
  - `HOLO_FX_BTN_*`: 버튼 위 발광 링
- **마스코트 홀로그램:** `HOLO_MASCOT`(`billboard: "y_axis"`, 임시 캐릭터), `HOLO_MASCOT_EMITTER`, `HOLO_MASCOT_BEAM`
- **로봇 배치 앵커:** `ANCHOR_ROBOT_HOME`, `ANCHOR_ROBOT_WAYPOINT_01..06`(`next`, `dwell_s` 속성으로 순환 경로 정의)
- **제거:** 그래파이트 베젤 `BOOTH_*_WALLDISPLAY`, `BOOTH_AI_REVIEW_SIDEPANELS`, `BOOTH_REQUEST_STATUS_BEZEL`, `BOOTH_SUPPLY_FLOW_*_BEZEL`. `MOD_MONITOR_HOUSING`은 슬림 스탠드로 바뀌었다.

### 홀로그램 재질 규약 (엔진 쪽 필수 설정)
| 재질 | alphaMode | 텍스처 | 용도 |
|---|---|---|---|
| `M_Holo_Screen` | BLEND | `holo_screen.png` (base + emissive, 알파 포함) | 모든 `SCREEN_*`, `LABEL_PLATE_*` |
| `M_Holo_Layer` | BLEND | `holo_layer.png` | 대형 화면 앞 깊이 레이어 |
| `M_Holo_Beam` | BLEND | `holo_beam.png` (아래→위로 사라짐) | 투사 빛기둥과 투사 벽 |
| `M_Holo_Mascot` | BLEND | `holo_mascot.png` | 마스코트 카드 |
| `M_Holo_Edge` | OPAQUE | 없음 (발광 3.5) | 브래킷, 레일, 링 |

- three.js에서는 `HOLO_*`/`SCREEN_*` 재질에 `depthWrite = false`를 주고, 앞뒤로 겹치는 판은 `renderOrder`로 그리는 순서를 정한다. 투명 객체끼리 정렬이 깨지는 것을 막기 위해서다.
- 스캔라인 흐름이나 깜빡임 같은 움직임은 GLB에 없다. 텍스처 UV 오프셋이나 셰이더로 엔진에서 추가한다.
- 대형 화면의 `HOLO_LAYER_*`는 성능이 부족하면 숨겨도 된다.
- `HOLO_MASCOT`은 `userData.billboard === "y_axis"`면 Y축 기준으로 카메라를 바라보게 회전시킨다.

## 피지컬 AI 로봇 GLB (`physical_ai_guide.glb`)
- **루트:** `ROBOT_GUIDE_ROOT`. 원점은 바닥 중심이고 정면은 glTF **−Z**다. 홀의 `ANCHOR_ROBOT_HOME` 위치에 인스턴스한다.
- **관절(부모 기준 회전 축):**
  - `ROBOT_TORSO` 허리: Z
  - `ROBOT_HEAD` 목: Z, X (−15..20°)
  - `ROBOT_ARM_L/R` 어깨: X (−120..30°)
  - 회전 축은 Blender 기준이다. glTF에서는 Z가 Y로 바뀐다.
- **화면:** `SCREEN_ROBOT_FACE`(얼굴, 눈 애니메이션용), `SCREEN_ROBOT_CHEST`(안내·번호표 UI)
- **충돌:** `COL_ROBOT_BODY`(반경 0.38 m, 높이 1.25 m 원통, `kind:"dynamic"`). 키네마틱 바디로 쓴다.
- **상호작용:** `ANCHOR_INTERACT_ROBOT`(정면 0.55 m, 높이 1.1 m)
- **루트 extras:** `max_speed_mps: 1.0`, `turn_rate_dps: 90`, `waypoints` 목록

## 충돌 GLB 포함 오브젝트 (v1 76개 + 전시 패널 4개 = 80개)
- 바닥/천장: `COL_FLOOR_HALL`, `COL_FLOOR_VESTIBULE`, `COL_CEILING_HALL`, `COL_CEILING_VESTIBULE`
- 벽:
  - 직선 벽: `COL_WALL_NORTH/WEST/EAST/SOUTH_W/SOUTH_E`, `COL_WALL_ENTRANCE_LINTEL`
  - 곡면 모서리: `COL_WALL_CORNER_{NE,NW,SE,SW}_{1..3}` (각 모서리를 30° 현 박스 3개로 근사)
  - 전실: `COL_VEST_WALL_W/E/S` (S = 봉인된 유리문)
- 포털/핀: `COL_ENTRANCE_PORTAL_W/E`, `COL_NORTH_PORTAL_W/E`, `COL_WALL_FIN_*` 12개
- 소품: `COL_KIOSK_COUNTER`(16각 볼록 메시, `collider: convex`), `COL_BENCH_W/E`, `COL_PLANTER_*` 4개, `COL_WELCOME_TOTEM`
- 부스: `COLROOT_BOOTH_<ID>`(Empty) 아래의 `COL_BOOTH_<ID>_SIDE_L/SIDE_R/BACK/CANOPY`와 내부 가구
  - AI: `_DESK_1..3`
  - REQUEST: `_COUNTER`, `_RACK`
  - SUPPLY: `_MAP_TABLE`, `_RACK_L/R`
- **트리거(충돌 아님):** `TRG_INTERACT_REQUEST/AI_REVIEW/SUPPLY`, `TRG_INFO_KIOSK` — `kind: "trigger"`

모든 `COL_*`는 **원점이 박스 중심인 정렬 박스 메시**이고, 회전은 노드 transform에 들어 있다. 엔진에서는 로컬 bbox 크기의 절반을 half-extents로 쓰면 된다. 크기는 extras `size_m`에도 들어 있다.

## Custom Properties → glTF extras (three.js `object.userData`)
| 대상 | 주요 키 |
|---|---|
| `PLAYER_SPAWN` | `type:"spawn"`, `eye_height_m:1.65`, `capsule_radius_m:0.35`, `capsule_height_m:1.8` |
| `ANCHOR_INTERACT_*` | `type:"interact"`, `booth_id`, `max_distance_m:2.0`, `trigger` |
| `ANCHOR_STAND_*` | `type:"stand"`, `booth_id` (플레이어가 서서 조작할 위치, 바닥 높이) |
| `SCREEN_*`, `LABEL_PLATE_*` | `type:"screen"`, `ui_slot`, `width_m`, `height_m`, `clickable`, `role`, `normal` |
| `BTN_*` | `type:"button"`, `clickable:true`, `role`, `radius_m` |
| `BOOTH_*_ROOT` | `booth_id`, `title_ko`, `accent`, `footprint_m` |
| `ANCHOR_BOOTH_SLOT_FUTURE_*` | `type:"booth_slot"`, `footprint_m:[8,6]` |
| `COL_*` / `TRG_*` | `collider:"box"|"convex"`, `kind:"static"|"trigger"`, `size_m` |

## 화면(SCREEN_*) 규약
화면 메시는 단일 사각형이다. 원점은 화면 중심이고, glTF 로컬 **XY 평면에 놓이며 +Z를 향한다**(three.js `PlaneGeometry`와 동일). 크기는 `width_m × height_m`이다. 텍스트·UI는 메시에 굽지 않았다. 같은 transform에 CanvasTexture, RenderTarget 또는 DOM 오버레이를 붙여 쓰면 된다. 3차부터 모든 화면 재질은 `M_Holo_Screen`(짙은 청록 반투명 + 그리드·스캔라인·테두리 발광)이다. UV는 화면마다 0..1로 정규화되어 있어 UI 텍스처를 그대로 매핑할 수 있다.

## 재질 (glTF PBR; 텍스처는 홀로그램 PNG 4장만)
Base Color / Metallic / Roughness / Emissive(+`KHR_materials_emissive_strength`) / Alpha만 사용한다. 이미지 텍스처는 `M_Holo_*` 4종에만 쓴다(원본: `procurement_2050/textures/`).
- 발광 재질: `M_Emit_Panel`(웜화이트 3.0), `M_Emit_Cyan`·`M_Emit_Amber`·`M_Emit_Green`(2.2), `M_Exterior_Backdrop`(1.2), `M_Screen_Blank`(0.6)
- `M_Glass_Smoke`는 alpha 0.3(BLEND)이다.
- `M_Aluminum_Satin`은 metallic 0.6이다. 환경맵이 없는 엔진에서도 검게 죽지 않도록 1.0보다 낮췄다.
- UV(`UVMap`)는 1 m = 1 UV의 박스 투영이다. 나중에 타일 텍스처나 라이트맵 베이크의 출발점으로 쓸 수 있다.

## 포함하지 않은 것
- Blender 조명과 월드(`40_LIGHTS`, export_lights 꺼짐), 카메라, 인체 기준 모델(`00_REFERENCE`)
- 블룸 등 포스트프로세싱. 블룸 없이도 발광 라인이 색 면으로 읽힌다.

## 재임포트 검증 결과 (3차, `docs/logs/glb_validation.json`)
| 항목 | visual | colliders | robot |
|---|---|---|---|
| import 결과 | FINISHED | FINISHED | FINISHED |
| 오브젝트 수 (매니페스트 대비) | 164 / 164 | 80 / 80 | 13 / 13 |
| 누락 / 추가 | 0 / 0 | 0 / 0 | 0 / 0 |
| 타입·부모·위치(1 mm)·bbox(2 mm)·scale·custom props 오류 | 0 | 0 | 0 |
| tris | 46,288 = 46,288 | 972 = 972 | 5,416 = 5,416 |
| 고유 메시 | 111 = 111 | 77 = 77 | 10 = 10 |
| glTF JSON | BLEND 재질 5, 발광 텍스처 4, 이미지 4 | — | BLEND 1, 이미지 1 |
| **결과** | **PASS** | **PASS** | **PASS** |

export 로그 경고 5건은 모두 "More than one shader node tex image used for a texture"다. 같은 이미지 노드를 Base Color·Emission·Alpha에 함께 연결해서 생기며, 결과 텍스처는 같아 무해하다.
