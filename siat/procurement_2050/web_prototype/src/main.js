import { loadWorldFont } from './world-font.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { StaticWorld, CapsuleController } from './physics.js';
import { HoloSystem } from './holo.js';
import { Robot, findAll } from './robot.js';
import { Avatar } from './avatar.js';
import { ChaseCam } from './teleop.js';
import { WarehouseQuest, fmt } from './quest.js';
import { addCarbonBanners } from './carbonbanner.js';
import { addPodLabels } from './podlabels.js';
import { EndingFlow } from './ending.js';
import { WarehouseBots } from './whbots.js';
import { WarehouseDock, makePortrait, drawDockWork, dockClock } from './whdock.js';
import { MarsTrip, createBoardingMarker } from './mars-trip.js';
import { StockCount } from './count.js';
import { Interaction } from './interaction.js';
import { CanvasScreen, BIDS, ACCENT, drawAiMain, drawList, drawLabel, drawQuestBoard,
  drawClock, drawProgressBoard, drawVideoCall, drawMeetingConsole, drawNegotiation, drawNegoConsole, drawFacts, EXHIBITS,
  drawHoloBid, drawHoloDesk, drawShelfList, drawCycle, FEEDS, MAIN_EXTRA_PAGES, WH_FEEDS, alternate, setClockProgress, clockMinutes } from './screens.js';
import { ThoughtBubble, BUBBLE_LAYER, MIRROR_BUBBLE_LAYER } from './bubble.js';
import { HandoverTalk } from './talk.js';
import { StartFlow } from './intro.js';
import { ZONE_THEME } from './goods.js';
import { MISSIONS, ALERT_SHORT, ALERT_GROUPS, ALERTS } from './missions.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HelpCard, helpContext } from './help.js';
import { Highlights } from './highlight.js';
import { mergeStatic } from './staticmerge.js';
import { setupBoothGlow, enlargeInfoBoard, dressBooths, negoTableProps } from './boothglow.js';
import { setupLounge } from './lounge.js';
import { setupElevators } from './elevator.js';
import { AboutPanel, drawInfoBoard } from './about.js';
import { Jumbotron } from './jumbotron.js';
import { Navigator } from './nav.js';
import { CityView } from './city.js';
import { HoloPanels, screenYaw } from './holopanels.js';
import { QuestBook } from './booths.js';
import { TeleopHud } from './hud.js';
import { VRGear } from './vrgear.js';
import { ThirdPersonCam, Seats } from './playerview.js';
import { Sitting } from './sitting.js';
import { addBoothPlant } from './plant.js';
import { setupViewingLounge } from './viewinglounge.js';
import { CleaningRobot } from './cleaner.js';
import { RobotCafe } from './robotcafe.js';
import { prepareCafeCorner } from './cafeinterior.js';
import { CafeOrdering } from './cafeordering.js';
import { NanoSuit } from './nanosuit.js';
import { setupWarehouseQuestLayout } from './warehousequestlayout.js';
import { layoutRepairBay, RepairBay } from './repairbay.js';
import { SMART_LAYOUT, layoutSmartWarehouse } from './smartlayout.js';
import { expandWarehouseShell, WORKSHOP_EXTENSION, EXPANDED_WORKSHOP } from './workshop-plan.js';
import { loadWorkshopLibrary } from './workshop-assets.js';
import { installPixelArt } from './pixel.js';
import './future-ui.js';
import { futureWorld, setupFutureWorld } from './future-world.js';

installPixelArt(); // 픽셀 아이콘 · 테두리를 CSS 변수로(theme-pixel.css가 쓴다)

// exports/*.glb는 읽기 전용으로 가져온다(파일이 없으면 해당 기능만 빠진다).
const exportGlbs = import.meta.glob('../../exports/*.glb', { query: '?url', import: 'default', eager: true });
const exportUrl = (file) => exportGlbs[`../../exports/${file}`];
const ASSETS = {
  hallVisual: exportUrl('procurement_hall_visual.glb'),
  hallColliders: exportUrl('procurement_hall_colliders.glb'),
  robot: exportUrl('narmi_robot.glb') ?? exportUrl('physical_ai_guide.glb'),
  player: exportUrl('dari_player.glb'),
  whVisual: exportUrl('warehouse_visual.glb'),
  whColliders: exportUrl('warehouse_colliders.glb'),
  vrGear: exportUrl('remote_kit_2050.glb') ?? exportUrl('vr_gear.glb'),
  repairArm: exportUrl('repair_arm_2050.glb'), // 창고 검수 · 수리 섹션 로봇팔(scripts/repair_arm_2050.py)
  landmarks: exportUrl('city_landmarks.glb'),
};

const $ = (id) => document.getElementById(id);
const ui = {
  crosshair: $('crosshair'), prompt: $('prompt'), zone: $('zone'), stats: $('stats'),
  start: $('start'), panel: $('panel'), panelBody: $('panel-body'),
  teleop: $('teleop'), vrlink: $('vrlink'), quest: $('quest'), questClear: $('quest-clear'),
};
const help = new HelpCard(); // ⓘ 조작법 카드 (I 키)
// 📘 조달청 알아보기(G 키): 게임 중 언제든 조달청의 역할 · 존재 이유 · 하는 일 · 정책 · 2040 모습을 읽는다
const about = new AboutPanel({
  onOpen: () => { if (document.pointerLockElement) document.exitPointerLock(); },
  onClose: () => lockPointer(),
});

// ---------- 렌더러 · 조명 ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true; // 정문 왼쪽 벽을 거울 크기만큼 도려내는 데 쓴다(setupMirrors)
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.info.autoReset = false;
$('app').appendChild(renderer.domElement);

const FP_FOV = 70;
const xrDolly = new THREE.Group(); // WebXR 중에만 카메라의 부모
const xrProxy = new THREE.PerspectiveCamera();
const camera = new THREE.PerspectiveCamera(FP_FOV, window.innerWidth / window.innerHeight, 0.03, 900); // 창밖 도시·하늘까지
camera.rotation.order = 'YXZ';

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
function makeScene(name) {
  const s = new THREE.Scene();
  s.name = name;
  s.background = new THREE.Color(0x05090d);
  s.environment = envMap;
  s.environmentIntensity = 0.55;
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x1a2027, 0.7);
  s.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1dd, 0.35);
  sun.position.set(-6, 12, 8);
  s.add(sun);
  s.userData.hemi = hemi; // 낮 · 저녁 · 밤에 따라 조명을 바꾼다(applyDayNight)
  s.userData.sun = sun;
  return s;
}

// 게임 속 시각(분)에 따라 본관 조명과 바깥 풍경을 바꾼다: 낮 → 저녁노을 → 밤
const DAY_HEMI = new THREE.Color(0xcfe6ff), DUSK_HEMI = new THREE.Color(0xffc49a), NIGHT_HEMI = new THREE.Color(0x7d96d8);
const DAY_SUN = new THREE.Color(0xfff1dd), DUSK_SUN = new THREE.Color(0xff9a60), NIGHT_SUN = new THREE.Color(0x8aa2ff);
const _lc = new THREE.Color();
function applyDayNight(minutes) {
  city?.setTime(minutes);
  const { day, warm } = city?.light ?? { day: 1, warm: 0 };
  const night = 1 - day;
  const { hemi, sun } = hallScene.userData;
  _lc.copy(DAY_HEMI).lerp(DUSK_HEMI, warm).lerp(NIGHT_HEMI, night);
  hemi.color.copy(_lc);
  hemi.intensity = 0.7 - 0.38 * night;
  _lc.copy(DAY_SUN).lerp(DUSK_SUN, warm).lerp(NIGHT_SUN, night);
  sun.color.copy(_lc);
  sun.intensity = futureWorld ? 0.12 + 1.35 * day + 0.2 * warm : 0.35 + 0.1 * warm - 0.27 * night;
  hallScene.environmentIntensity = 0.55 - 0.3 * night;
}
const hallScene = makeScene('hall');
const whScene = makeScene('warehouse');

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(hallScene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.4, 0.35, 1.6); // 흰 벽은 제외, 발광(>1) 면만
if (futureWorld) { bloom.strength = 0.25; bloom.threshold = 1.9; }
composer.addPass(bloom);
composer.addPass(new OutputPass());
let bloomOn = futureWorld;

// ---------- 적응형 해상도 ----------
// 내장 GPU에서 고배율 화면(DPR 2)은 픽셀 수가 프레임 시간을 좌우한다(2880×1800이 1440×900의 약 2.7배).
// 1초마다 평균 프레임 시간을 보고 픽셀 배율을 조절한다: 2초 연속 약 54 fps 밑이면(30 fps 밑이면 바로) 내리고,
// 5초 연속 60 fps 가까이 나오면 한 단계 올려 본다. 그 사이(16.8~18.5 ms)에서는 그대로 둔다.
// 올린 뒤 3초 안에 다시 느려지면 60초 동안 올리지 않는다. 배율이 바뀔 때마다 화면이 한 번 다시 잡히므로 자주 바꾸지 않는다.
// 내렸는데 다음 1초가 10 % 넘게 빨라지지 않으면(픽셀이 아니라 CPU · draw call이 병목) 되돌리고 60초 동안 내리지 않는다:
// 흐려지기만 하고 빨라지지 않는 일을 막는다.
// 고배율(레티나) 화면도 1.5배까지만 그린다: 2배는 픽셀이 1.8배 더 많은데 눈으로 보이는 차이는 작다.
const PR_MAX = Math.min(window.devicePixelRatio, 1.5);
const PR_MIN = Math.min(PR_MAX, 0.75);
const PR_STEP = 0.125;
const SLOW_MS = 18.5; // React below roughly 54 FPS, rather than waiting for 45 FPS.
const FAST_MS = 16.8;
const PR_START = Math.min(PR_MAX, 1.25);
const res = { pr: PR_START, auto: true, frames: 0, acc: 0, good: 0, slow: 0, cooldown: 0, sinceRaise: Infinity, dropped: null, noDrop: 0 };

// Blur has no fine text or geometry detail: keep its working buffers small while
// the main scene and UI retain their full chosen resolution and aspect ratio.
function resizeBloom() {
  const width = window.innerWidth * res.pr, height = window.innerHeight * res.pr;
  const scale = Math.min(1, 960 / width, 540 / height);
  bloom.setSize(Math.round(width * scale), Math.round(height * scale));
}

function setPixelRatio(pr) {
  res.pr = pr;
  renderer.setPixelRatio(pr);
  composer.setPixelRatio(pr);
  resizeBloom();
}

// Start the renderer and post-processing at the same scale the controller tracks.
setPixelRatio(PR_START);

function adaptResolution(dt) {
  if (!res.auto || renderer.xr.isPresenting) return;
  res.frames++;
  res.acc += dt;
  if (res.acc < 1) return;
  const ms = (res.acc / res.frames) * 1000;
  res.frames = 0;
  res.acc = 0;
  res.cooldown = Math.max(0, res.cooldown - 1);
  res.noDrop = Math.max(0, res.noDrop - 1);
  res.sinceRaise++;
  if (res.dropped) {
    const { pr, ms: before } = res.dropped;
    res.dropped = null;
    if (ms > before * 0.9 && ms > SLOW_MS) { setPixelRatio(pr); res.noDrop = 60; res.slow = 0; return; }
  }
  if (ms > SLOW_MS) {
    res.good = 0;
    // GC·텍스처 업로드로 한 번 튄 것은 넘긴다: 2초 연속 느리거나 30 fps 밑일 때만 내린다
    if (++res.slow < 2 && ms < 33) return;
    res.slow = 0;
    if (res.pr > PR_MIN && res.noDrop === 0) {
      res.dropped = { pr: res.pr, ms };
      // 픽셀 비용 ∝ 배율²: 많이 느리면 한 번에 여러 단계 내린다
      const target = Math.max(res.pr - 0.5, res.pr * Math.sqrt(16 / ms));
      setPixelRatio(Math.max(PR_MIN, Math.floor(target / PR_STEP) * PR_STEP));
    }
    if (res.sinceRaise <= 3) res.cooldown = 60;
  } else if (ms < FAST_MS) {
    res.slow = 0;
    if (++res.good >= 5 && res.cooldown === 0 && res.pr < PR_MAX) {
      setPixelRatio(Math.min(PR_MAX, res.pr + PR_STEP));
      res.good = 0;
      res.sinceRaise = 0;
    }
  } else {
    res.good = 0;
    res.slow = 0;
  }
}

// ---------- 본관 정적 메시 합치기 ----------
// 본관 GLB의 벽 · 바닥 · 천장 · 부스 껍데기 · 가구 같은 고정 메시를 재질별로 합쳐 draw call을 줄인다.
// 모든 준비(화면 · 클릭 대상 · 하이라이트 · 의자 · VR 포드)가 끝난 뒤에 부른다. 다음은 그대로 둔다:
//  - 코드가 이름으로 찾거나 보였다 숨기는 것: 화면 · 버튼 · 홀로그램(HOLO_ · SCREEN_ · BTN_ · LABEL_ · GLOW_),
//    VR 스테이션, 협상 원탁과 그 위 장식, 회의 의자, 엘리베이터, 화분, 부스 꾸미기, 유리벽 · 바깥 배경, 앵커 · 충돌체
//  - GLB extras(userData)가 붙은 메시(부스 강조색 · 천장 표시 등 의미가 있는 것)
const HALL_KEEP = /^(HOLO_|SCREEN_|BTN_|LABEL_|GLOW_|HL_|TELEOP_|ENTRANCE_ELEVATORS|NEGO_TABLE_PROPS|BOOTH_REQUEST_NEGO_TABLE|BOOTH_REQUEST_CHAIR_|PLANT_|BOOTH_\w+_DRESS|WALL_PERIMETER|EXTERIOR_|VESTIBULE_DOOR|ANCHOR_|COL_|TRG_|MIRROR)/;
function mergeHallStatic() {
  const extras = (o) => Object.keys(o.userData).some((k) => k !== 'name');
  return mergeStatic(hall, { skipIf: (o) => HALL_KEEP.test(o.name) || (o.isMesh && extras(o)) });
}

// ---------- 상태 ----------
const aiState = { recommended: BIDS.reduce((a, b) => (b.total > a.total ? b : a)).id, decision: null, selected: null, approved: null, reviewed: {}, log: ['시스템 기동 — AI 평가 모델 v2040.3'] };
const requestState = { count: 0 };
const app = {
  aiState, requestState, screens: {}, zoneActions: {},
  refreshAiScreens() {
    for (const k of ['SCREEN_AI_REVIEW_MAIN', 'SCREEN_AI_REVIEW_DESK', 'SCREEN_AI_REVIEW_AUDIT', 'SCREEN_AI_REVIEW_BID_A', 'SCREEN_AI_REVIEW_BID_B', 'SCREEN_AI_REVIEW_BID_C']) this.screens[k]?.redraw();
  },
  refreshRequestScreens() { this.screens.SCREEN_REQUEST_STATUS?.redraw(); },
  // 퀘스트 창이 열려 있는 동안은 창을 가리는 화면 요소를 숨긴다(style.css의 body.panel-open)
  onPanelOpen() { document.body.classList.add('panel-open'); if (document.pointerLockElement) document.exitPointerLock(); },
  zoomInto: (obj) => zoomInto(obj),
  zoomOut: () => { if (camZoom) camZoom.dir = -1; },
  onPanelClose() { document.body.classList.remove('panel-open'); quests?.flushToast(); lockPointer(); },
};

const holo = new HoloSystem();
const worlds = {}; // { hall: { scene, root, world }, warehouse: {...} }
const robots = []; // Robot (robot.sceneKey로 소속 씬)
const robotsById = {}; // 홈 앵커 이름 → Robot
const chases = new Map(); // Robot → ChaseCam
let world, player, avatar, interaction, hall;
let highlights = null; // 반짝임 테두리 + "클릭" 글씨
let nav = null; // 업무 네비게이션 (N 키로 숨기기)
let ending = null; // 퇴근 엔딩(모든 임무를 끝내면 엘리베이터 앞 원으로 안내)
let teleopVisited = false; // 원격조종을 한 번이라도 했는지 (네비게이션 3번째 업무 완료 판정)
let teleop = null; // { robot, chase, pod, pov }
let feed = null; // 원격조종 스테이션 피드 화면 { rt, camera, robot, chase, mesh }
const _feedFrustum = new THREE.Frustum(), _feedViewProj = new THREE.Matrix4(), _feedBox = new THREE.Box3();
function feedOnScreen() {
  _feedViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _feedFrustum.setFromProjectionMatrix(_feedViewProj);
  return _feedFrustum.intersectsBox(_feedBox.setFromObject(feed.mesh));
}
let quest = null; // 창고 출고 퀘스트(WarehouseQuest)
let city = null; // 창밖 2040 광화문 풍경(CityView)
let futureSpace = null;
let elevators = null; // 정문 엘리베이터(유리문 대신)
let negoProps = null; // 홀로 협상실 원탁 장식(움직임)
let cleaner = null; // 로비를 순찰하는 소형 AI 청소로봇
let robotCafe = null; // 남서쪽 무인 커피 제조 · 드론 배송 시연
let cafeOrdering = null; // 카페 좌석에서 E로 여는 홀로그램 주문 메뉴
let jumbotron = null; // 로비 천장 가운데 NBA식 4면 전광판
let holoPanels = null; // 떠 있는 홀로그램 화면(입찰 A·B·C · 책상 · 키오스크)
let quests = null; // 부스 퀘스트(QuestBook)
let thought = null; // 입구 거울 위 달이의 생각 말풍선(ThoughtBubble)
let talk = null; // 시작할 때 입구 앞에서 나르미가 들려주는 인수인계 대화(HandoverTalk)
let vrGear = null; // 포드의 VR 헤드셋 · 햅틱 장갑(VRGear)
let nanoSuit = null;
let wearThirdPerson = false;
let seats = null; // 의자 · 벤치(회의실 의자 방향을 바로잡는 용도)
let sitting = null; // 의자 앉기 · 일어나기(C 키, sitting.js)
let tpCam = null; // 3인칭 카메라(V)
let thirdPerson = false;
const hud = new TeleopHud(); // 원격조종 아이언맨 헬멧 HUD
let stock = null; // 창고 재고 실사 리듬게임(StockCount)
let smartWh = null; // 스마트 창고 움직임(로봇 운반 · 포장 · 벨트), ?wh=old 면 없음
let repairArmScene = null; // 수리 로봇팔 GLB 장면(검수 · 수리 섹션에 놓는다)
let pendingVrMode = null; // 관제실 임무에서 "이어서 VR"로 왔을 때의 창고 업무(stock · inspect)
const keys = new Set();
const timer = new THREE.Timer();
timer.connect(document); // Reset timing when returning from a background tab.
let elapsed = 0;
let frameNo = 0;
const FAR = new THREE.Vector3(1e6, 0, 1e6);

// ---------- 로드 ----------
async function load() {
  if (futureWorld) await loadWorldFont();
  const loader = new GLTFLoader();
  const get = (u) => (u ? loader.loadAsync(u) : Promise.resolve(null));
  const [vis, col, whVis, whCol, dari, gear, landmarks, arm] = await Promise.all([ASSETS.hallVisual, ASSETS.hallColliders, ASSETS.whVisual, ASSETS.whColliders, ASSETS.player, ASSETS.vrGear, ASSETS.landmarks, ASSETS.repairArm].map(get));
  repairArmScene = arm?.scene ?? null;

  if (whVis && whCol && SMART_LAYOUT) {
    await loadWorkshopLibrary();
    expandWarehouseShell(whVis.scene,whCol.scene);
  }
  if (whVis && whCol) setupWarehouseQuestLayout(whVis.scene, whCol.scene);
  if (whVis && whCol) layoutRepairBay(whVis.scene, whCol.scene); // ③ 검수 · 수리 섹션(작업대 · 받침 · 재활용 함 + 충돌)
  if (whVis && whCol && SMART_LAYOUT) smartWh = layoutSmartWarehouse(whVis.scene, whCol.scene); // 스마트 창고 배치(구역 · 로봇 격자). ?wh=old 면 예전 창고 그대로
  prepareCafeCorner(vis.scene, col.scene);
  hall = vis.scene;
  world = addWorld('hall', hallScene, vis.scene, col.scene);
  if (whVis && whCol) addWorld('warehouse', whScene, whVis.scene, whCol.scene);

  const axis = hall.getObjectByName('HELPER_AXIS_REF');
  if (axis) axis.visible = false; // README: 축 확인 후 숨김

  setupBoothGlow(hall); // 메인 화면 넓히기 · 빛 번짐 · 빛 띠(화면 해상도가 정해지기 전에)
  enlargeInfoBoard(hall); // 북동쪽 안내판 키우기(업무 현황 + 조달청 이야기)
  dressBooths(hall); // 부스 꾸미기: 나무 루버 · 빛 줄 · 천장 빛 판 · 러그 · 화분
  addBoothPlant(hall); // 로비 화분을 3종 식물로 교체하고 협상실 입구에도 배치
  setupViewingLounge(hallScene, world); // 곡면 현황판 앞 관람 의자와 화분
  cleaner = new CleaningRobot(hallScene, world);
  robotCafe = new RobotCafe(hallScene, world);
  setupLounge(hallScene, world); // 북서쪽 구석 직원 휴게 라운지(소파 · 테이블 · 책장 · 조명)
  elevators = setupElevators(hall); // 정문 유리문 → 엘리베이터 2대(고층이라 밖이 하늘)
  negoProps = negoTableProps(hall); // 홀로 협상실 원탁: 인물 홀로그램 · 소방 드론 모형
  setupScreens();
  city = new CityView({ scene: hallScene, hall, landmarks: landmarks?.scene });
  if (futureWorld) futureSpace = setupFutureWorld({ hall, warehouse: whVis?.scene, scene: hallScene, city });
  // 30 m 아래 거리(가로수 · 가로등 · 사람 · 차, 삼각형 약 45만 개)는 메인 카메라에만 그린다.
  // 현관 거울에는 비치지 않는 높이라 반사 패스에서 빼도 보이는 차이가 없다(setupMirrors의 반사 카메라가 CITY_LAYER를 끈다)
  hallScene.getObjectByName('CITY_BELOW')?.traverse((o) => o.layers.set(CITY_LAYER));
  camera.layers.enable(CITY_LAYER);
  setupHoloPanels();
  seats = new Seats(hall); // 뒤집혀 있던 회의실 의자도 여기서 바로잡는다
  tpCam = new ThirdPersonCam(world);
  jumbotron = new Jumbotron({ scene: hallScene, getQuests: () => quests });
  // 임무를 끝낸 만큼(진행도)에 비례해 게임 속 시간이 흘러 모두 끝내면 밤이 된다. 벽시계 · 하늘 · 조명 · 말풍선이 따라 바뀐다
  quests = new QuestBook({
    app,
    onComplete: () => {
      app.refreshAiScreens();
      const all = Object.values(quests.state);
      const p = all.filter((s) => s.done).length / all.length;
      setClockProgress(p, (12 * 60) / all.length);
      thought?.setStage(p >= 1 ? 4 : p >= 0.8 ? 3 : p >= 0.5 ? 2 : p >= 0.2 ? 1 : 0);
      if (p >= 1) setTimeout(() => ending?.arm(), 2500); // 임무 완료 알림이 지나간 뒤 퇴근 안내
    },
  });
  app.quests = quests;
  app.onZone = (z) => quests.announce(z);
  app.warehouseQuest = () => quest;

  // 플레이어(달이) — 스폰은 type "spawn"
  const spawn = findAll(hall, (u) => u.type === 'spawn')[0];
  const su = spawn.userData;
  player = new CapsuleController(world, { radius: su.capsule_radius_m ?? 0.35, height: su.capsule_height_m ?? 1.8, eye: su.eye_height_m ?? 1.65, owner: 'player' });
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(spawn.getWorldQuaternion(new THREE.Quaternion()));
  player.setSpawn(spawn.getWorldPosition(new THREE.Vector3()), Math.atan2(-fwd.x, -fwd.z));
  if (dari) {
    avatar = new Avatar(dari.scene, player, world);
    hallScene.add(avatar.group);
  } else {
    world.dynamic.push({ owner: 'player', getPosition: () => player.feet, radius: player.radius });
  }
  sitting = new Sitting({ seats, player, world, hallScene });
  // 나노 슈트: 달이 몸을 그대로 따라 감싸는 껍질(nanosuit.js). 따로 불러올 모델이 없다
  if (avatar) nanoSuit = new NanoSuit({ avatar, world, scene: hallScene });
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'cafe-seat') {
    player.setSpawn(robotCafe.root.localToWorld(new THREE.Vector3(-1.5, 0.02, -4.5)), robotCafe.root.rotation.y);
  }
  cafeOrdering = new CafeOrdering({
    cafe: robotCafe, sitting,
    onOpen: () => { keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); },
    onClose: () => lockPointer(),
    onStand: () => toggleSit(),
    onBook: () => about.toggle(),
  });

  // 로봇(나르미): 각 씬의 type "robot_home" 앵커마다 하나씩 인스턴스
  for (const [key, w] of Object.entries(worlds)) {
    for (const home of findAll(w.root, (u) => u.type === 'robot_home')) {
      const g = await loader.loadAsync(ASSETS.robot);
      const r = new Robot(g.scene, w.root, { holo, world: w.world, home });
      r.sceneKey = key;
      w.scene.add(r.container);
      robots.push(r);
      robotsById[r.id] = r;
      chases.set(r, new ChaseCam(r));
    }
  }

  setupQuest();
  setupTeleop();
  addPodLabels(hallScene); // VR 포드 바닥 원형판에 이름(A · B) 표시
  if (gear) vrGear = new VRGear({ gltfScene: gear.scene, hall, scene: hallScene, anchors: findAll(hall, (u) => u.type === 'interact' && u.target_robot && /TELEOP/.test(u.trigger ?? '')) });
  setupMirrors();
  const guide = robots.find((r) => r.sceneKey === 'hall');
  if (guide) talk = new HandoverTalk({ robot: guide, player });
  interaction = new Interaction({ camera, hall, robots: robots.filter((r) => r.sceneKey === 'hall'), world, ui, app });
  // 홀로 협상실: 조작 구역에 서 있으면 화면을 조준하지 않아도 [E]로 협상 시작(새 로직 없이 기존 퀘스트 창을 연다)
  app.zoneActions.REQUEST = { label: '협상 시작', zoneName: '홀로 협상실', run: () => interaction.openPanel('REQUEST', 'SCREEN_REQUEST_TABLE') };
  // 업무 결과 화면의 "이어서 화상회의로" · "이어서 VR 원격조종으로": 순간이동하지 않고, 바닥 길 안내로 그 부스까지 걸어가게 한다
  app.goMeeting = () => {
    nav?.goTo('REQUEST', '홀로 협상실 조작대 앞에서 E — 화상회의');
    quests?.toast('<b>🎥 화상회의로 이어서</b><br>바닥 화살표를 따라 <b>홀로 협상실</b>로 걸어가 조작대 앞에서 <b>E</b>', 5);
  };
  app.guideVR = (mode = 'all') => {
    pendingVrMode = mode; // 포드에서 착용을 시작할 때 이 업무로 창고 퀘스트를 연다
    const name = { stock: '비축 물자 방출 · 출고', inspect: '납품 장비 검수 · 수리' }[mode] ?? '창고 원격조종';
    nav?.goTo('SUPPLY', `VR 포드에서 E — ${name}`);
    quests?.toast('<b>🥽 VR 원격조종으로 이어서</b><br>바닥 화살표를 따라 <b>원격 로봇 작전실</b>로 걸어가 VR 포드에서 <b>E</b>', 5);
  };
  // 부스 퀘스트 창의 [VR 접속]: 이미 작전실에 와 있으니 그 자리에서 착용을 시작한다
  app.startVR = (pod = 'A') => {
    const a = hall.getObjectByName(`ANCHOR_INTERACT_TELEOP_${pod}`) ?? vrGear?.pods.keys().next().value;
    if (a) setTimeout(() => startWear(a), 60);
  };
  // 새 관제실은 정면 매립 모니터를 쓴다. 기존 공간은 원래의 A·B·C 홀로그램 배치를 유지한다.
  const mainScreen = hall.getObjectByName('SCREEN_AI_REVIEW_MAIN');
  if (mainScreen) mainScreen.visible = futureWorld;
  // 화상회의 벽 화면도 누를 수 있게(앉아서 바라보고 클릭 → 화면 속으로)
  const vc = hall.getObjectByName('SCREEN_REQUEST_VIDEOCALL');
  if (vc && !interaction.clickables.includes(vc)) { vc.userData.clickable = true; interaction.clickables.push(vc); }
  nav = new Navigator({ hall, scene: hallScene, world, done: {
    AI_REVIEW: () => quests.hubDoneCount() >= 1, // 업무 알림함(임무 선택창)에서 하나라도 처리하면 다음 안내로
    REQUEST: () => quests.isDone('REQUEST'),
    SUPPLY: () => quests.isDone('SUPPLY'),
  } });
  ending = new EndingFlow({
    scene: hallScene,
    spot: spawn.getWorldPosition(new THREE.Vector3()), // 엘리베이터 앞 바닥의 원(시작 위치)
    nav,
    toast: (html, sec) => quests.toast(html, sec),
    getSummary: () => {
      const all = Object.values(quests.state);
      const scored = all.filter((s) => s.score != null);
      return { done: all.filter((s) => s.done).length, total: all.length, avg: scored.length ? Math.round(scored.reduce((a, s) => a + s.score, 0) / scored.length) : 0 };
    },
  });
  highlights = new Highlights({ clickables: interaction.clickables, robots: robots.filter((r) => r.sceneKey === 'hall'), camera });
  const hallMerged = mergeHallStatic();

  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'nano') {
    const anchor = vrGear?.pods.keys().next().value;
    const stand = anchor && standFor(anchor);
    if (stand) {
      player.setSpawn(stand.pos, stand.yaw); avatar?.update(0);
      eyeOf(camera.position); camera.rotation.set(0, player.yaw, 0, 'YXZ'); camera.updateMatrixWorld();
    }
  }
  // 시작 화면 동안은 그리지 않으므로(tick), 본관 셰이더를 미리 컴파일해 [시작하기] 직후 첫 프레임이 끊기지 않게 한다.
  // 병렬 컴파일(KHR_parallel_shader_compile)이 되면 시작 화면 UI를 멈추지 않는다. 실패해도 첫 프레임에 컴파일될 뿐이다
  intro.progress('화면 준비 중…');
  if (futureWorld) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // 그림자 지도는 최대 초당 12회 갱신한다(render에서 needsUpdate) — 해가 고정이라 티가 거의 안 난다
    const sun = hallScene.userData.sun;
    sun.position.set(-24, 32, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 0.5, far: 100 });
    sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035;
    hallScene.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.transparent || o.material.isShaderMaterial) return;
      // 실내 가구의 접지 그림자만 계산한다. 도시 전체와 천장까지 그림자 패스로 다시 그리지 않는다.
      let exterior = false;
      for (let p = o; p; p = p.parent) if (p.name === 'CITY_VIEW') exterior = true;
      if (exterior) return;
      o.receiveShadow = o.material.isMeshStandardMaterial || o.material.isMeshPhysicalMaterial;
      o.castShadow = o.receiveShadow && !/CEILING|WALL|FLOOR|SCREEN|HOLO|HELPER|FUTURE_CAMPUS/i.test(o.name);
    });
    sun.shadow.camera.updateProjectionMatrix();
  }
  await renderer.compileAsync(hallScene, camera).catch(() => {});
  intro.ready(`준비 완료 — 씬 ${Object.keys(worlds).length}개 · 나르미 ${robots.length}대`);
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'booth') {
    ui.start.classList.add('hidden');
    started = true;
    const consoleView = new URLSearchParams(location.search).get('view') === 'console';
    player.setSpawn(new THREE.Vector3(0, 0.05, consoleView ? -11.1 : -4), 0);
    player.pitch = consoleView ? -0.38 : 0.12;
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'interior') {
    ui.start.classList.add('hidden'); started = true;
    const view = new URLSearchParams(location.search).get('view');
    if (view === 'cafe-seat') {
      player.setSpawn(robotCafe.root.localToWorld(new THREE.Vector3(-1.5, 0.05, -4.5)), robotCafe.root.rotation.y);
    } else if (view === 'cafe') {
      player.setSpawn(robotCafe.root.localToWorld(new THREE.Vector3(0, 0.05, -7.4)), robotCafe.root.rotation.y + Math.PI);
    } else if (view === 'lounge') {
      player.setSpawn(new THREE.Vector3(-7, 0.05, -5.8), 0.5);
    } else if (view === 'request' || view === 'supply') {
      const booth = hall.getObjectByName(`BOOTH_${view.toUpperCase()}_ROOT`);
      const q = booth.getWorldQuaternion(new THREE.Quaternion());
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      player.setSpawn(booth.localToWorld(new THREE.Vector3(0, 0.05, 6)), Math.atan2(-forward.x, -forward.z));
    }
    player.pitch = 0.08;
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'warehouse') {
    const anchor = findAll(hall, u => u.type === 'interact' && u.target_robot && u.robot_scene === 'warehouse')[0];
    if (anchor) {
      ui.start.classList.add('hidden');
      started = true;
      enterTeleop(anchor, { windowed: true });
      if (new URLSearchParams(location.search).get('view') === 'automation' && teleop) {
        teleop.robot.hold(EXPANDED_WORKSHOP ? new THREE.Vector3(-1.2,.03,15.8) : new THREE.Vector3(-4.3,0.03,6.6),0);
        teleop.chase.reset();
      }
      if (new URLSearchParams(location.search).get('view') === 'dock' && teleop) {
        teleop.robot.hold(new THREE.Vector3(-4.5, .03, 5.3+WORKSHOP_EXTENSION), Math.PI);
        teleop.chase.reset();
      }
      const repairView=new URLSearchParams(location.search).get('view');
      if(['repair','repair-demo'].includes(repairView)&&teleop){
        teleop.robot.hold(new THREE.Vector3(9.5,.03,6),Math.PI);teleop.chase.reset();
        if(repairView==='repair-demo'&&quest?.bay&&quest.needEquip){
          // 개발용 시연에서만 실제 장비 두 대를 정상 검수 경로로 투입한다.
          const items=quest.bay.equip.filter(it=>it.state==='free').slice(0,2);
          items.forEach((it,i)=>{
            it.repair.kind=i===0?'ok':'scrap';quest._pick(it);
            if(quest.bay.tryPlace(it))quest.bay.choose(i===0?'ok':'scrap');
          });
          teleop.robot.hold(new THREE.Vector3(9.5,.03,5.6),Math.PI);teleop.chase.reset();
          // 시연에서는 천장을 걷어낸 고정 시점으로 벨트 양 끝을 함께 보여준다.
          const root=worlds.warehouse.root;
          for(const name of ['WH_ROOF','WH_WALLS','WH_DOCK_SCENE','SMART_PROCESS_PANEL']){const o=root.getObjectByName(name);if(o)o.visible=false;}
          root.getObjectByName('EXPANDED_WORKSHOP_FLOOR')?.traverse(o=>{if(o.isMesh&&o.geometry.type==='PlaneGeometry')o.visible=false;});
          const distance=Math.max(11,6.9/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
          debugCam={pos:new THREE.Vector3(9.1,.6+distance*.45,8.42+distance*.9),target:new THREE.Vector3(9.1,.6,8.42)};
          const hint=document.createElement('div');hint.textContent='검수 물류 시연 · 새로고침하면 다시 재생';
          hint.style.cssText='position:fixed;top:14px;left:14px;right:14px;width:fit-content;padding:10px 14px;background:#102b37;color:#e6f4f4;border:1px solid #5da7ad;border-radius:10px;font:14px sans-serif;z-index:100;pointer-events:none';
          document.body.appendChild(hint);
        }
      }
      if (new URLSearchParams(location.search).get('view') === 'overview' && teleop) {
        worlds.warehouse.root.getObjectByName('WH_ROOF').visible=false;
        debugCam={pos:new THREE.Vector3(29,34,40),target:new THREE.Vector3(0,0,4)};
      }
    }
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'world') {
    ui.start.classList.add('hidden');
    started = true;
    player.setSpawn(new THREE.Vector3(0, 0.05, 9), 0);
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'skyline') {
    ui.start.classList.add('hidden');
    started = true;
    player.setSpawn(new THREE.Vector3(13, 0.05, 8), -Math.PI / 2);
  }
  // 개발 중 디자인 비교용. 배포 빌드에서는 실행되지 않는다.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'ui') {
    ui.start.classList.add('hidden');
    started = true;
    interaction.openPanel('AI_REVIEW', 'SCREEN_AI_REVIEW_MAIN');
  }
  console.info('[proto] loaded', {
    assets: ASSETS,
    worlds: Object.fromEntries(Object.entries(worlds).map(([k, w]) => [k, { colliders: w.world.colliders.length, triggers: w.world.triggers.map((t) => t.name) }])),
    robots: robots.map((r) => ({ id: r.id, scene: r.sceneKey, waypoints: r.waypoints.size, radius: r.radius })),
    zoneActions: Object.keys(app.zoneActions),
    hallMerged,
  });
}

function addWorld(key, scene, visualRoot, colliderRoot) {
  scene.add(visualRoot);
  scene.add(colliderRoot);
  visualRoot.updateMatrixWorld(true);
  colliderRoot.updateMatrixWorld(true);
  holo.registerScene(visualRoot);
  const w = { key, scene, root: visualRoot, world: new StaticWorld(colliderRoot) };
  worlds[key] = w;
  return w.world;
}

function setupScreens() {
  const s = app.screens;
  const add = (root, name, draw, opts) => {
    const mesh = root?.getObjectByName(name);
    if (mesh) {
      s[name] = new CanvasScreen(mesh, draw, { holo, ...opts });
      if (root === worlds.warehouse?.root) s[name].twoSided(); // 창고 화면은 어느 쪽에서 봐도 글씨가 바로 읽히게
    }
  };
  // 퀘스트 현황판과 나라장터 소식을 번갈아 보여 준다
  add(hall, 'SCREEN_AI_REVIEW_MAIN', alternate(drawAiMain(aiState), drawCycle('AI 조달 관제실', MAIN_EXTRA_PAGES, ACCENT.CYAN, { period: 6000 }), 18000, 0.55), { ppm: 400 });
  // round 7: 입찰 A·B·C와 책상 화면은 떠 있는 홀로그램(퀘스트 받는 곳) — 움직이므로 animScreens
  // 오늘 들어온 일 8건을 입찰 A(3건) · B(3건) · C(2건) 홀로그램이 나눠 보여 준다. 처리하면 ✔ 완료 · 점수로 바뀐다
  const alertRows = (k) => ALERT_GROUPS[k].map((id) => {
    const m = MISSIONS.find((x) => x.id === id);
    const st = quests?.state?.[m.sid];
    return { lv: ALERTS[id].lv, short: ALERT_SHORT[id], done: !!st?.done, score: st?.score };
  });
  BIDS.forEach((b, k) => add(hall, `SCREEN_AI_REVIEW_BID_${b.id}`, drawHoloBid(b, aiState, () => alertRows(k)), { ppm: 600 }));
  add(hall, 'SCREEN_AI_REVIEW_DESK', drawHoloDesk(aiState), { ppm: 800 });
  animScreens.push(...[...BIDS.map((b) => `SCREEN_AI_REVIEW_BID_${b.id}`), 'SCREEN_AI_REVIEW_DESK'].filter((n) => s[n]));
  if (s.SCREEN_AI_REVIEW_MAIN) cycleScreens.push('SCREEN_AI_REVIEW_MAIN');
  // 눈으로 보는 화면: 실제 조달 업무 소식으로 계속 바뀐다(screens.js FEEDS). 'LOG' · 'MEETING'은 살아 있는 데이터 페이지
  const live = {
    LOG: () => ({ head: '결정 · 감사 로그', lines: aiState.log.slice(0, 6) }),
    MEETING: () => ({ head: '오늘의 회의', lines: [`회의 결과 정리: ${requestState.count}회`, '14:00 설계 검토 (진행 중)', '15:30 현장 실사 결과 공유', '17:00 팀채팅 정리'] }),
  };
  for (const [name, spec] of Object.entries(FEEDS)) {
    if (!spec) continue;
    const [title, pages, accent, period, offset] = spec;
    add(hall, name, drawCycle(title, pages.map((pg) => live[pg] ?? pg), accent, { period, offset }), { ppm: 400 });
    if (s[name]) cycleScreens.push(name);
    // 중앙 키오스크 홀로그램은 뒤쪽 마스코트가 글씨 위로 비치지 않게 불투명하게(깊이도 써서 가려진다)
    if (name.startsWith('SCREEN_KIOSK_') && s[name]) {
      s[name].material.transparent = false;
      s[name].material.depthWrite = true; // 뒤쪽 마스코트가 화면 글씨 위로 비치지 않게 깊이로 가린다
      s[name].material.needsUpdate = true;
      s[name].mesh.userData.clickable = true; // 눌러 보면 자세한 설명 창이 열린다(KIOSK_DETAIL)
    }
  }

  // round 6: 2040 벽시계 · 업무 진행 현황판 · 화상회의 (animScreens는 tick에서 다시 그림)
  const bySlot = (slot) => findAll(hall, (u, o) => o.isMesh && u.ui_slot === slot)[0]?.name;
  add(hall, 'SCREEN_WALL_CLOCK', drawClock(), { ppm: 400 });
  const board = bySlot('work_progress');
  // 업무 진행 현황과 조달청 이야기(임무 · 존재 이유 · 하는 일 · 정책 · 2040)를 10초씩 번갈아
  // 곡면으로 길게 늘린 화면이라 4096 px로 그리면 한 번 올리는 데 내장 GPU에서 30 ms가 넘는다: 2048 px, 6 fps로 다시 그린다
  if (board) add(hall, board, drawInfoBoard(drawProgressBoard()), { ppm: 300, maxPx: 2048 });
  if (board && s[board]) { s[board].material.transparent = false; s[board].material.needsUpdate = true; } // 뒤 창밖이 비치지 않게 불투명
  add(hall, 'SCREEN_REQUEST_VIDEOCALL', drawNegotiation(), { ppm: 260 }); // 홀로 협상실: 상대 + 가격 / 납품 날짜 / 품질 (15 fps로 다시 올리므로 해상도를 아낀다)
  add(hall, 'SCREEN_REQUEST_TABLE', drawNegoConsole(), { ppm: 700 });
  animScreens.push(...['SCREEN_REQUEST_VIDEOCALL'].filter((n) => s[n]));
  if (board && s[board]) boardScreens.push(board);
  if (s.SCREEN_WALL_CLOCK) clockScreens.push('SCREEN_WALL_CLOCK');
  // 로비 전시 화면: 조달 상식 슬라이드 (clockScreens와 함께 2 Hz로 다시 그려 7초마다 넘어감)
  for (const [slot, ex] of Object.entries(EXHIBITS)) {
    const name = bySlot(slot);
    if (!name) continue;
    add(hall, name, drawFacts(ex), { ppm: 300 });
    if (s[name]) clockScreens.push(name);
  }
  // 내용이 그려지는 화면 앞의 장식 격자(HOLO_LAYER_*)는 글씨를 가리므로 아주 옅게
  for (const m of holo.layerMeshes) {
    if (!s[m.userData.for_screen]) continue;
    m.material = m.material.clone();
    m.material.opacity *= 0.25;
  }

  // 부스 제목판: ui_slot "booth_title", 색은 같은 booth_id의 booth_root accent
  for (const [, w] of Object.entries(worlds)) {
    const accentOf = {};
    for (const r of findAll(w.root, (u) => u.type === 'booth_root')) accentOf[r.userData.booth_id] = ACCENT[r.userData.accent];
    for (const plate of findAll(w.root, (u, o) => o.isMesh && u.ui_slot === 'booth_title')) {
      add(w.root, plate.name, drawLabel(plate.userData.title_ko, accentOf[plate.userData.booth_id] ?? ACCENT.CYAN), { ppm: 300 });
    }
  }

  const wh = worlds.warehouse?.root;
  if (wh) {
    add(wh, 'SCREEN_WH_STATUS', drawCycle('국가 비축 물류 현황', [
      () => {
        const r = robots.find((x) => x.sceneKey === 'warehouse');
        return { head: '오늘의 창고', lines: ['재고 적정률 87% · 입고 12건 · 출고 9건', '긴급 비축: 방역 물자 2,400 세트', `나르미: ${r ? robotStatus(r) : '-'}`] };
      },
      { head: '품목별 재고', bars: [['방역 마스크', 2400, 3000, '세트'], ['공기질 센서', 640, 1000, '세트'], ['비상 식량', 9100, 12000, '상자'], ['원자재 드럼', 320, 400, '개']] },
      { head: '출고 일정', lines: ['10:30 세종시 ○○센터 · 공기질 센서 40', '13:00 보건소 · 방역 마스크 300', '15:20 소방본부 · 비상 식량 120'] },
    ], ACCENT.GREEN, { period: 9000 }), { ppm: 200 });
    cycleScreens.push('SCREEN_WH_STATUS');
    for (const [name, [title, pages, accent, period, offset]] of Object.entries(WH_FEEDS)) {
      add(wh, name, drawCycle(title, pages, accent, { period, offset }), { ppm: 500 });
      if (s[name]) cycleScreens.push(name);
    }
    add(wh, 'SCREEN_WH_DOCK', drawList('충전·원격조종 도크', () => {
      const r = robots.find((x) => x.sceneKey === 'warehouse');
      return [r?.mode === 'teleop' ? '원격조종 중 — 본관 VR 포드 A' : '자율 순찰 중', '배터리 82% (임시)'];
    }, ACCENT.CYAN, 1.5), { ppm: 400 });
    // 입고 · 출고 작업 화면: 세로로 세우고, 도크 시계에 맞춰 입고 · 출고 장면이 자동으로 움직인다
    for (const [name, kind] of [['SCREEN_WH_PICK_IN', 'in'], ['SCREEN_WH_PICK_OUT', 'out']]) {
      if (!makePortrait(wh, name)) continue;
      add(wh, name, drawDockWork(kind), { ppm: 500 });
      animScreens.push(name);
    }
    if (!SMART_LAYOUT) whBots = new WarehouseBots(wh); // 새 창고에서는 실제 화물 소유권을 가진 운반 로봇만 사용
    whDock = new WarehouseDock(wh); // 도크 문이 열리고 수송선이 오가는 장면 + 밖 미래 도시
    marsMarker = createBoardingMarker(whScene); // 출고 수송함 탑승 자리 바닥 표시(하역문이 열려 있는 동안)
    // 랙 구역 판: 그 구역에 보관 중인 물품 목록(드론 10대 같은 한눈에 알 수 있는 물건은 이름과 수량으로)
    for (const z of ['A', 'B', 'C', 'D']) {
      const zm = wh.getObjectByName(`SCREEN_WH_ZONE_${z}`);
      if (zm) { zm.userData.width_m = 2.3; zm.userData.height_m = 1.4; } // 랙 한 칸(가로 2.4 m)에 맞춘 크기
    }
    for (const z of ['A', 'B', 'C', 'D']) add(wh, `SCREEN_WH_ZONE_${z}`, drawShelfList(`랙 구역 ${z} · ${ZONE_THEME[z]}`, () => quest?.zoneLines(z) ?? []), { ppm: 400 });
  }
}

// 모니터를 치우고 입찰 A·B·C · 책상 · 중앙 키오스크 화면을 공중에 세운 홀로그램으로
function setupHoloPanels() {
  holoPanels = new HoloPanels({ scene: hallScene });
  const v = (o) => o.getWorldPosition(new THREE.Vector3());
  for (const b of BIDS) {
    const mesh = hall.getObjectByName(`SCREEN_AI_REVIEW_BID_${b.id}`);
    const mon = hall.getObjectByName(`BOOTH_AI_REVIEW_MONITOR_${b.id}`);
    if (!mesh) continue;
    if (futureWorld) {
      if (mon) mon.visible = true;
      mesh.material.transparent = false;
      mesh.material.depthWrite = true;
      mesh.material.needsUpdate = true;
      continue;
    }
    let base = v(mesh).setY(0.96);
    if (mon) {
      const bb = new THREE.Box3().setFromObject(mon);
      base = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2);
      mon.visible = false;
    }
    holoPanels.project(mesh, { base, center: v(mesh).add(new THREE.Vector3(0, 0.27, 0)), yaw: screenYaw(mesh), tilt: -0.06 });
  }
  const desk = hall.getObjectByName('SCREEN_AI_REVIEW_DESK');
  const stand = hall.getObjectByName('ANCHOR_STAND_AI_REVIEW');
  if (desk && futureWorld) {
    desk.material.transparent = false;
    desk.material.depthWrite = true;
    desk.material.needsUpdate = true;
  }
  if (desk && stand && !futureWorld) {
    const p = v(desk), q = v(stand);
    const yaw = Math.atan2(q.x - p.x, q.z - p.z);
    const toward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    holoPanels.project(desk, { base: p.clone().addScaledVector(toward, 0.02), center: p.clone().addScaledVector(toward, 0.1).add(new THREE.Vector3(0, 0.15, 0)), yaw, tilt: -0.2, scale: 0.85 });
  }
  for (const side of ['N', 'E', 'S', 'W']) {
    const mesh = hall.getObjectByName(`SCREEN_KIOSK_${side}`);
    if (!mesh || futureWorld) continue; // 미래 공간에서는 홀로그램 지도 테이블 테두리의 조작대로 옮겨 둔다(future-lobby.js)
    const p = v(mesh);
    const yaw = Math.atan2(p.x, p.z); // 키오스크 가운데에서 바깥쪽
    holoPanels.project(mesh, { base: p, center: new THREE.Vector3(p.x * 1.06, 1.9, p.z * 1.06), yaw, tilt: -0.12, scale: 1.75 });
  }
}

function setupQuest() {
  const w = worlds.warehouse;
  const robot = robots.find((x) => x.sceneKey === 'warehouse');
  if (!w || !robot) return;
  quest = new WarehouseQuest({ scene: w.scene, root: w.root, world: w.world, robot });
  smartWh?.connectQuest(quest);
  addCarbonBanners(w.root); // 창고 벽에 크게: 2050 탄소중립의 해
  new RepairBay({ quest, scene: w.scene, armScene: repairArmScene }); // 지시서에 검수 장비 3대 추가, quest.bay로 이어진다
  quest.onClear = (q) => {
    const t = q.clearTime;
    const bay = q.bay;
    const miss = bay?.mistakes ?? 0;
    // 검수 판단을 절반 넘게 틀리면(예: 멀쩡한 장비를 재활용) 클리어로 치지 않고 다시 하게 한다
    if (q.needEquip && bay && bay.decisions > 0 && miss * 2 > bay.decisions) {
      ui.questClear.classList.remove('success');
      ui.questClear.innerHTML = `<b>다시 해 보세요</b><span>검수 판단 ${bay.decisions - miss}/${bay.decisions} · 고칠 수 있는 장비는 수리, 이상 없는 장비는 그대로 출고, 심한 고장만 재활용해요</span><button type="button" id="quest-retry">다시 하기 (R)</button>`;
      ui.questClear.classList.add('fail');
      ui.questClear.classList.remove('hidden');
      clearTimeout(setupQuest.timer);
      document.getElementById('quest-retry').onclick = () => quest.reset();
      return;
    }
    ui.questClear.classList.remove('fail');
    // 시간 점수(빠를수록) − 검수 판단 실수 1번마다 15점
    const score = Math.max(0, (t < 150 ? 100 : t < 220 ? 85 : 70) - miss * 15);
    const judge = q.needEquip ? ` · 검수 판단 ${bay.decisions - miss}/${bay.decisions}` : '';
    const rec = Object.entries(bay?.recovered ?? {}).map(([m, kg]) => `${m} ${kg}kg`).join(' · ');
    const eqNames = (bay?.equip ?? []).map((it) => it.goods.name).join(', '); // 실제로 검수한 물품 이름
    const did = [q.needStock ? `원자재 ${q.total}개 출고` : '', q.needEquip ? `검수한 물품: ${eqNames}${rec ? ` · 회수한 금속: ${rec}` : ''}` : ''].filter(Boolean).join(' · ');
    quests?.complete('SUPPLY', score, `${did}${judge} · ${fmt(t)}`);
    // 임무 8(VR 검수 → 납품 비행)에서 온 검수면, 점수를 넘겨 주고 관제실로 돌아가 납품 비행을 이어서 하도록 안내한다
    if (quests?.vrFrom === 'vrcheck' && q.mode === 'inspect') {
      quests.vrInspect = { score, note: `${did}${judge}` };
      quests.vrFrom = null;
      quests.toast(`<b>🥽 VR 검수 완료!</b> ${score}점<br>이제 <b>AI 조달 관제실</b> 업무 알림함에서 <b>임무 8</b>을 열어 수송선 납품 비행을 이어서 해요`, 8);
      nav?.goTo('AI_REVIEW', '업무 알림함 → 임무 8 · 수송선 납품 비행');
    }
    ui.questClear.innerHTML = `<b>퀘스트 클리어!</b><span>${q.title}</span><span>${did}${judge} · 걸린 시간 ${fmt(q.clearTime)}</span><button type="button" id="quest-retry">다시 하기 (R)</button>`;
    document.getElementById('quest-retry').onclick = () => quest.reset();
    ui.questClear.classList.remove('hidden');
    clearTimeout(setupQuest.timer);
    setupQuest.timer = setTimeout(() => ui.questClear.classList.add('hidden'), 5000);
  };
  quest.onReset = () => { clearTimeout(setupQuest.timer); ui.questClear.classList.add('hidden'); ui.questClear.classList.remove('fail'); };
  // 랙 구역 판은 물품을 집거나 놓을 때마다 목록을 다시 그린다
  const redrawZones = () => { for (const z of ['A', 'B', 'C', 'D']) app.screens[`SCREEN_WH_ZONE_${z}`]?.redraw(); };
  // 목록이 읽히도록 구역 판을 키워 랙 앞면 가운데(윗단 바로 아래)에 단다
  for (const z of ['A', 'B', 'C', 'D']) {
    const m = w.root.getObjectByName(`SCREEN_WH_ZONE_${z}`);
    if (!m) continue;
    const at = m.getWorldPosition(new THREE.Vector3());
    at.y = 4.45; // 랙 윗단 앞 (살짝 아래)
    at.z += 0.45; // 랙 기둥 앞으로 내밀어 기둥에 가리지 않게
    m.parent.worldToLocal(at);
    m.position.copy(at);
    m.scale.set(2.3 / 1.2, 1.4 / 0.45, 1); // 랙 가로 2.4 m에 맞춘 크기(화면 비율 2.3 : 1.4)
    m.rotation.x = -0.12; // 아래쪽 통로에서 올려다보기 편하게 살짝 숙인다
  }
  quest.onChange = redrawZones;
  redrawZones();
  // 진행 화면: SCREEN_WH_QUEST(있으면) 아니면 출고 작업 화면
  const name = w.root.getObjectByName('SCREEN_WH_QUEST') ? 'SCREEN_WH_QUEST' : 'SCREEN_WH_PICK_OUT';
  const mesh = w.root.getObjectByName(name);
  if (mesh) {
    app.screens[name] = new CanvasScreen(mesh, drawQuestBoard(quest), { holo, ppm: 500 }).twoSided();
    statusScreens.push(name);
  }
  // 재고 실사 리듬게임은 창고 게임 재설계로 일단 뺐다(count.js는 남겨 둠). 되살리려면 아래 주석을 푼다.
  // stock는 null로 두면 stockActive() · stock?.update가 모두 꺼진다(빛기둥 · 표지 · Space 실사 없음)
  // const anchor = w.root.getObjectByName('ANCHOR_WH_COUNT');
  // const spot = anchor ? anchor.getWorldPosition(new THREE.Vector3()) : STOCK_SPOT_FALLBACK.clone();
  // stock = new StockCount({ scene: w.scene, spot, robot });
}

// 창고 좌표(three): 선반 앞 통로. 블렌더에 ANCHOR_WH_COUNT를 만들면 그쪽을 쓴다
const STOCK_SPOT_FALLBACK = new THREE.Vector3(0, 0, -2.5); // 가운데 통로(경유점 01↔04 사이), 양옆이 선반

function stockActive() {
  return !!stock && teleop?.robot === stock.robot;
}

function questActive() {
  return !!quest && teleop?.robot === quest.robot;
}


function robotStatus(r) {
  if (r.mode === 'teleop') return `원격조종 중 · ${r.speed.toFixed(1)} m/s`;
  if (r.state === 'dwell') return `대기 · ${r.target?.name.slice(-2)}`;
  return `순찰 → ${r.target?.name.slice(-2) ?? '-'}${r.yielding ? ' (양보)' : ''}`;
}

// ---------- VR 원격조종 ----------
const SCENE_LABEL = { warehouse: '스마트 비축 창고', hall: '본관' };
let whBots = null; // 창고 자동화 나르미 10대
let whDock = null; // 창고 입고 · 출고 도크 장면
let marsMarker = null; // 출고 수송함 탑승 자리 바닥 표시
const marsTrip = new MarsTrip({
  onOpen: () => {
    keys.clear(); drive.active = false; drive.x = drive.y = 0; dragLook = false;
    if (teleop) teleop.robot.teleop.x = teleop.robot.teleop.y = 0;
    if (document.pointerLockElement) document.exitPointerLock();
  },
  onClose: (relock) => { keys.clear(); if (relock && teleop) lockPointer(); },
});
const marsDirection = new THREE.Vector3();
function updateMarsTrip(dt) {
  const r = teleop?.robot;
  camera.getWorldDirection(marsDirection);
  marsTrip.update({
    position: r?.position,
    held: !!quest?.carried,
    available: !!r && r.sceneKey === 'warehouse' && !!whDock && !teleop.xr &&
      !interaction?.open && !about.open && !vrGear?.busy && !quest?.bay?.pending &&
      !(stockActive() && stock.state !== 'idle'),
    facing: marsDirection.z > 0.35,
    time: dockClock(), dt,
  });
}
function tryBoardMars() { updateMarsTrip(0); return marsTrip.board(); }
const statusScreens = ['SCREEN_WH_DOCK', 'SCREEN_WH_STATUS']; // 2 Hz로 다시 그리는 화면
const animScreens = [];  // round 6: 움직이는 화면(입찰 홀로그램·화상회의), 약 15 fps로 다시 그림
const clockScreens = []; // round 6: 벽시계, 2 Hz (콜론 깜빡임)
const cycleScreens = []; // round 7: 순환 화면, 10 fps (페이지 넘김 스캔 효과)
const boardScreens = []; // 로비 큰 안내판(업무 진행 현황): 화면이 커서 6 fps

// 위 화면들을 주기적으로 다시 그릴 때는 텍스처 업로드가 비싸므로(내장 GPU에서 프레임 시간의 절반 이상),
// 이번 프레임에 그려질 씬의 카메라 시야 안에 있는 화면만 다시 그린다.
// 작게 보이는 화면(반지름 < 거리 × SCREEN_SMALL)은 2 Hz 틱(slowTick)에만, 중간 크기(< 거리 × SCREEN_MID)는 틱 두 번에 한 번(halfTick) 다시 그린다.
const SCREEN_SMALL = 0.1;
const SCREEN_MID = 0.25;
const _frustum = new THREE.Frustum();
const _viewProj = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

function screenCamera(s) {
  if (!s.sceneRoot) { let o = s.mesh; while (o.parent) o = o.parent; s.sceneRoot = o; }
  for (let o = s.mesh; o; o = o.parent) if (!o.visible) return null;
  const scene = activeScene();
  if (s.sceneRoot === scene) return camera;
  // 피드 화면에 비치는 창고 화면 (render()의 피드 조건과 같다)
  if (feed && scene === hallScene && s.sceneRoot === worlds[feed.robot.sceneKey].scene && feed.robot.mode !== 'teleop' && feed.center.distanceTo(camera.position) < 16) return feed.camera;
  return null;
}

function redrawSeen(name, slowTick, halfTick = true) {
  const s = app.screens[name];
  if (!s) return;
  const cam = screenCamera(s);
  if (!cam) return;
  if (!renderer.xr.isPresenting) { // XR에서는 머리 위치가 camera와 달라 시야 검사를 건너뛴다
    const g = s.mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    _sphere.copy(g.boundingSphere).applyMatrix4(s.mesh.matrixWorld);
    _viewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!_frustum.setFromProjectionMatrix(_viewProj).intersectsSphere(_sphere)) return;
    const d = _sphere.center.distanceTo(cam.position);
    if (!slowTick && _sphere.radius < SCREEN_SMALL * d) return;
    if (!slowTick && !halfTick && _sphere.radius < SCREEN_MID * d) return;
  }
  s.redraw();
}

// round 6: 달이 거울 — Blender의 MIRROR_DARI(type "mirror") 평면을 실시간 반사(Reflector)로 바꾼다.
// 1인칭에서는 메인 카메라가 달이 머리(레이어 1)를 안 보지만, 거울 카메라는 레이어 1도 보게 해서 거울 속엔 머리가 보인다.
const mirrors = [];
const MIRROR_NEAR_M = 6;
const CITY_LAYER = 5; // 창밖 30 m 아래 거리(메인 · 피드 카메라만 본다)
// 홀로그램 거울 셰이더: three의 ReflectorShader에 반투명·하늘색 틴트·주사선·위아래로 흐르는 빛 띠·테두리 발광을 더했다
const HOLO_MIRROR_SHADER = {
  name: 'HoloMirrorShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, uHalf: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    uniform vec2 uHalf; // 판의 가로·세로 절반 크기(로컬). glTF UV가 0~1이 아닐 수 있어 위치로 0~1 좌표를 만든다
    varying vec4 vUv;
    varying vec2 vQ;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vQ = position.xy / (2.0 * uHalf) + 0.5;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform vec2 uHalf;
    varying vec4 vUv;
    varying vec2 vQ;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec3 base = texture2DProj(tDiffuse, vUv).rgb;
      // 내 모습이 또렷하게 보이도록 반사는 거의 그대로, 색은 아주 살짝만 하늘색으로
      vec3 tint = mix(base, base * vec3(0.85, 1.0, 1.08), 0.35);
      float scan = 0.96 + 0.04 * sin(vQ.y * 380.0 - time * 5.0);
      // 가장자리까지의 거리(m). 가운데는 불투명한 거울, 가장자리 띠는 점점 투명해져 벽 너머 바깥 풍경이 살짝 비친다
      float m = min(min(vQ.x, 1.0 - vQ.x) * 2.0 * uHalf.x, min(vQ.y, 1.0 - vQ.y) * 2.0 * uHalf.y);
      float alpha = smoothstep(0.0, 0.16, m);
      float rim = smoothstep(0.045, 0.0, abs(m - 0.075)); // 거울 가장자리 안쪽의 얇은 하늘색 선
      float band = smoothstep(0.06, 0.0, abs(fract(vQ.y - time * 0.18) - 0.5));
      float flicker = 0.97 + 0.03 * sin(time * 37.0);
      vec3 col = tint * scan * flicker + vec3(0.25, 0.9, 1.0) * (rim * 1.1 + band * 0.08);
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// 달이 거울: 정문 현관의 왼쪽 벽 전체를 거울로 쓴다(들어오자마자 내 모습이 보인다).
// 벽 안쪽 면은 x = -4.0, 벽 두께 0.3 m. 거울 크기만큼 벽을 도려내고(clip), 거울 가장자리 띠를 투명하게 해서
// 테두리 쪽으로는 벽 너머 바깥 풍경이 살짝 보이게 한다.
const MIRROR_WALL = { x: -3.985, z0: 14.55, z1: 18.95, y0: 0.1, y1: 3.95 };

function setupMirrors() {
  // 원래 로비 한가운데에 있던 Blender 거울과 테두리는 숨긴다
  for (const m of findAll(hall, (u, o) => o.isMesh && u.type === 'mirror')) {
    m.visible = false;
    const frame = hall.getObjectByName(`${m.name}_FRAME`);
    if (frame) frame.visible = false;
  }
  const { x, z0, z1, y0, y1 } = MIRROR_WALL;
  const w = z1 - z0, h = y1 - y0;
  const ref = new Reflector(new THREE.PlaneGeometry(w, h), {
    textureWidth: Math.round(720 * (w / h)), textureHeight: 720,
    color: 0xc9d6dc, clipBias: 0.003, shader: HOLO_MIRROR_SHADER,
  });
  ref.name = 'MIRROR_DARI_WALL';
  ref.material.uniforms.uHalf.value.set(w / 2, h / 2);
  ref.material.transparent = true; // 가장자리 띠가 투명해져야 벽 너머가 보인다
  // 거울용 카메라는 처음 쓸 때 메인 카메라를 복제해 만든다 → 그때 레이어 1(1인칭에서 숨긴 머리)도 보게 한다
  const getCam = ref.getReflectionCamera.bind(ref);
  ref.getReflectionCamera = (cam) => {
    const rc = getCam(cam);
    rc.layers.enable(1);
    rc.layers.disable(BUBBLE_LAYER); // 일반 말풍선은 거울에 비치지 않고
    rc.layers.enable(MIRROR_BUBBLE_LAYER); // 좌우를 뒤집어 그린 거울용 말풍선이 비친다
    rc.layers.disable(CITY_LAYER); // 30 m 아래 거리는 거울에 비치지 않는다
    return rc;
  };
  camera.layers.enable(BUBBLE_LAYER); // 메인 카메라는 일반 말풍선(레이어 3)만 본다
  ref.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2);
  ref.rotation.y = Math.PI / 2; // 앞면(+Z)이 현관 안쪽(+X)을 보게
  hallScene.add(ref);
  // corners: 화면에서 거울이 차지하는 넓이를 재는 네 꼭짓점(mirrorScreenShare)
  const corners = [[z0, y0], [z1, y0], [z1, y1], [z0, y1]].map(([cz, cy]) => new THREE.Vector3(x, cy, cz));
  const mirror = { ref, center: ref.position.clone(), corners, skip: false };
  // 반사 패스는 본관 전체를 한 번 더 그린다(드로우콜 약 +110). skip인 프레임은 지난 반사를 그대로 쓴다
  const reflect = ref.onBeforeRender;
  ref.onBeforeRender = function (...args) { if (!profileOptions?.noMirrors && !mirror.skip) reflect.apply(this, args); };
  mirrors.push(mirror);

  // 거울 뒤 벽을 거울 크기만큼 도려낸다: 거울 영역(박스) 안의 벽 조각만 그리지 않는다.
  // clipIntersection이라 "모든 평면의 음수 쪽"(= 박스 안)에 있는 조각만 사라진다. 평면마다 한쪽 경계: x > -4.5, x < -3.8, z > z0, z < z1, y > y0, y < y1
  const box = [
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), -4.5), new THREE.Plane(new THREE.Vector3(1, 0, 0), 3.8),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), z0), new THREE.Plane(new THREE.Vector3(0, 0, 1), -z1),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), y0), new THREE.Plane(new THREE.Vector3(0, 1, 0), -y1),
  ];
  hall.traverse((o) => {
    if (!o.isMesh || !/^VESTIBULE_WALLS/.test(o.name)) return;
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      mat.clippingPlanes = box;
      mat.clipIntersection = true;
      mat.needsUpdate = true;
    }
  });

  thought = new ThoughtBubble({ scene: hallScene });
}

// VR 앵커 이름 → 사람이 읽는 이름. ANCHOR_INTERACT_TELEOP_A → "VR 포드 A", ANCHOR_INTERACT_VR_SUPPLY → "<부스 제목> VR 공간"
function vrPlaceName(a, boothTitle) {
  const pod = a.name.match(/TELEOP_([A-Z0-9]+)$/)?.[1];
  if (pod) return `VR 포드 ${pod}`;
  const booth = a.userData.booth_id ?? a.name.match(/VR_([A-Z0-9_]+)$/)?.[1];
  return `${boothTitle[booth] ?? booth ?? ''} VR 공간`;
}

// 상태 화면: SCREEN_TELEOP_STATUS_<포드> 또는 SCREEN_<VR_부스>
function vrStatusScreenNames(a) {
  const rest = a.name.replace(/^ANCHOR_INTERACT_/, '');
  const pod = a.name.match(/TELEOP_([A-Z0-9]+)$/)?.[1];
  return [pod && `SCREEN_TELEOP_STATUS_${pod}`, `SCREEN_${rest}`].filter(Boolean);
}

// 이 앵커와 짝인 type "stand" 앵커(가장 가까운 것, 3 m 이내)
function standFor(a) {
  const p = a.getWorldPosition(new THREE.Vector3());
  let best = null, bd = 9;
  for (const s of findAll(hall, (u) => u.type === 'stand')) {
    const q = s.getWorldPosition(new THREE.Vector3());
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (d < bd) { bd = d; best = q; }
  }
  return best && { pos: best, yaw: Math.atan2(-(p.x - best.x), -(p.z - best.z)) };
}

function setupTeleop() {
  // VR 포드·부스 VR 공간: type "interact" + target_robot 앵커. 트리거(TRG_TELEOP_*, TRG_VR_*)의 anchor가 구역 키가 된다.
  const boothTitle = {};
  for (const b of findAll(hall, (u) => u.type === 'booth_root')) boothTitle[b.userData.booth_id] = b.userData.title_ko;
  const vrAnchors = findAll(hall, (u) => u.type === 'interact' && u.target_robot);
  for (const a of vrAnchors) {
    const ud = a.userData;
    const where = SCENE_LABEL[ud.robot_scene] ?? ud.robot_scene;
    app.zoneActions[a.name] = {
      zoneName: `${vrPlaceName(a, boothTitle)} · ${where} 나르미`,
      label: `투명 바이저 · 촉각 장갑 착용 — ${where} 나르미 원격조종`,
      run: () => startWear(a),
    };
  }

  const r = robots.find((x) => x.sceneKey === 'warehouse');
  const add = (name, robot, title) => {
    const mesh = hall.getObjectByName(name);
    if (mesh && robot) app.screens[name] = new CanvasScreen(mesh, drawList(title, () => [robotStatus(robot), `위치 ${robot.position.x.toFixed(1)}, ${robot.position.z.toFixed(1)}`, robot.mode === 'teleop' ? '조종자: 달이' : '포드에 서서 E']), { holo, ppm: 300 });
  };
  for (const a of vrAnchors) {
    const robot = robotsById[a.userData.robot_home_anchor];
    for (const name of vrStatusScreenNames(a)) {
      add(name, robot, `${SCENE_LABEL[a.userData.robot_scene] ?? ''} 나르미`);
      if (app.screens[name]) statusScreens.push(name);
    }
  }

  // 피드 화면: 두 물류 구역이 함께 보이는 창고 광각 영상(렌더 타깃)
  const feedMesh = findAll(hall, (u, o) => o.isMesh && u.ui_slot === 'teleop_feed')[0];
  if (feedMesh && r) {
    const ud = feedMesh.userData;
    const h = 720;
    const rt = new THREE.WebGLRenderTarget(Math.round(h * (ud.width_m / ud.height_m)), h, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
    rt.texture.repeat.set(1, -1); // 렌더 타깃은 아래→위, glTF UV는 위→아래
    rt.texture.offset.set(0, 1);
    rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshBasicMaterial({ name: 'UI_TELEOP_FEED', map: rt.texture, color: 0xffffff, depthWrite: true });
    feedMesh.material = mat;
    // 실제 영상에는 주사선·깜빡임·녹색 홀로그램 덮개를 적용하지 않는다.
    for (const name of ['HOLO_FX_TELEOP_FEED', 'HOLO_LAYER_TELEOP_FEED']) {
      const overlay = hall.getObjectByName(name); if (overlay) overlay.visible = false;
    }
    const cam = new THREE.PerspectiveCamera(64, ud.width_m / ud.height_m, 0.05, 120);
    cam.position.set(0, EXPANDED_WORKSHOP?6.4:4.8, 10.5+WORKSHOP_EXTENSION); cam.lookAt(0, 1.3, EXPANDED_WORKSHOP?2:-3); cam.updateMatrixWorld();
    cam.layers.enable(CITY_LAYER);
    feed = { rt, camera: cam, robot: r, chase: chases.get(r), mesh: feedMesh, center: feedMesh.getWorldPosition(new THREE.Vector3()) };
  }
}

// E/클릭: 포드의 장갑 · 헤드셋을 착용하는 장면을 보여 준 뒤 원격조종으로 들어간다.
// 전체화면은 사용자 입력 안에서만 요청할 수 있어 착용을 시작할 때 미리 요청한다.
function startWear(anchor) {
  if (teleop || vrGear?.busy) return;
  // 어느 업무로 들어왔는지에 따라 창고 퀘스트를 고른다(관제실 임무에서 이어 왔으면 그 업무, 아니면 자유 업무)
  quest?.setMode(pendingVrMode ?? 'all');
  pendingVrMode = null;
  const pod = vrGear?.pod(anchor);
  if (!pod || xrSupported) return enterTeleop(anchor);
  wearThirdPerson = thirdPerson;
  if (nanoSuit) {
    if (sitting?.seated) toggleSit();
    debugCam = null;
    setThirdPerson(true);
    nanoSuit.start(camera);
    vrGear.poseResolver = (cam, key, out) => nanoSuit.gearPose(cam, key, out);
  } else if (thirdPerson) setThirdPerson(false);
  const ud = anchor.userData;
  if ((ud.display_mode ?? (ud.vr ? 'fullscreen' : 'window')) === 'fullscreen') requestFullscreen();
  player.input.set(0, 0);
  player.velocity.set(0, 0, 0);
  interaction.hide();
  wearAnchor = anchor;
  wearLook = nanoSuit ? null : vrGear.lookPoint(anchor);
  vrGear.wear(anchor, () => {
    wearLook = null;
    nanoSuit?.finish();
    vrGear.poseResolver = null;
    setThirdPerson(wearThirdPerson);
    enterTeleop(anchor);
  });
}
let wearLook = null; // 착용 중 시선이 향할 곳(헤드셋)
let wearAnchor = null; // 착용 중인 포드(슈트 → 1인칭으로 넘어갈 때 헤드셋 쪽을 보게)

// VR 헤드셋 사용: display_mode "fullscreen"(vr:true면 기본값)이면 로봇 3인칭 화면만 전체화면으로 띄운다.
// WebXR(immersive-vr)이 되면 XR 세션, 아니면 브라우저 Fullscreen API. 둘 다 클릭/키 입력(사용자 제스처) 안에서 호출된다.
let xrSupported = false;
navigator.xr?.isSessionSupported?.('immersive-vr').then((v) => { xrSupported = v; }).catch(() => {});

function enterTeleop(anchor, { windowed = false } = {}) {
  const robot = robotsById[anchor.userData.robot_home_anchor];
  if (!robot || teleop) return;
  const chase = chases.get(robot);
  const ud = anchor.userData;
  const fullscreen = !windowed && (ud.display_mode ?? (ud.vr ? 'fullscreen' : 'window')) === 'fullscreen';
  vrLink('VR 연결 중…');
  robot.setTeleop(true);
  chase.reset();
  // round 7: 기본은 로봇 1인칭 + 아이언맨 헬멧 HUD (V로 3인칭)
  teleop = { robot, chase, pod: anchor, pov: !!chase.fpLocal, stand: standFor(anchor), fullscreen, xr: false };
  vrGear?.setWorn(anchor, true);
  hud.show(true, { fp: teleop.pov });
  hud.boot();
  setSelfHidden(robot, teleop.pov);
  teleopVisited = true;
  player.input.set(0, 0);
  player.velocity.set(0, 0, 0);
  avatar?.setFirstPerson(false);
  interaction.hide();
  document.body.classList.add('vr');
  if (quest?.robot === robot) quest.say('입고 탁자의 상자를 바라보고 클릭해 집으세요', 5);
  ui.teleop.classList.remove('hidden', 'dim');
  const questKeys = quest?.robot === robot ? ' · <kbd>클릭</kbd> 집기/놓기 · <kbd>휠</kbd> 높이 · <kbd>R</kbd> 다시' : '';
  ui.teleop.innerHTML = `<b>VR 원격조종 중</b> · ${SCENE_LABEL[ud.robot_scene] ?? ''} 나르미 &nbsp; <kbd>WASD</kbd> 이동 · <kbd>Shift</kbd> 빠르게 · <kbd>Space</kbd> 점프 · <kbd>마우스</kbd> 시선${questKeys} · <kbd>V</kbd> 1인칭/3인칭 · <kbd>Q</kbd>/<kbd>Esc</kbd> 종료`;
  clearTimeout(enterTeleop.dimTimer);
  enterTeleop.dimTimer = setTimeout(() => ui.teleop.classList.add('dim'), 5000);
  if (fullscreen) {
    if (xrSupported) startXR();
    else requestFullscreen();
  }
}

function requestFullscreen() {
  const el = document.documentElement; // 캔버스만 전체화면으로 하면 'VR 연결 중' 전환과 종료 안내가 가려진다
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).then(() => lockPointer()).catch((err) => console.info('[proto] fullscreen 거부:', err.message));
}

async function startXR() {
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    xrDolly.add(camera);
    camera.position.set(0, 0, 0);
    camera.quaternion.identity();
    await renderer.xr.setSession(session);
    if (teleop) teleop.xr = true;
    session.addEventListener('end', () => {
      renderer.xr.enabled = false;
      xrDolly.remove(camera);
      exitTeleop();
    });
  } catch (err) {
    console.info('[proto] WebXR 시작 실패, 전체화면으로 대체:', err.message);
    requestFullscreen();
  }
}

// 로봇 1인칭(헬멧 HUD)에서는 로봇 자기 몸(머리 · 날개)이 시야를 가리지 않게 레이어 2로 옮겨 메인 카메라에서 숨긴다.
// 들고 있는 물품은 로봇 컨테이너의 자식이라 그대로 보인다.
function setSelfHidden(robot, hide) {
  robot.root.traverse((o) => o.layers.set(hide ? 2 : 0));
}

function exitTeleop() {
  marsTrip.close(false);
  if (!teleop) return;
  const t = teleop;
  teleop = null;
  vrLink('VR 연결 해제');
  if (quest?.robot === t.robot) quest.onTeleopEnd();
  t.robot.setTeleop(false);
  setSelfHidden(t.robot, false);
  if (t.xr) renderer.xr.getSession()?.end();
  if (document.fullscreenElement && !settings.fullscreen) document.exitFullscreen().catch(() => {});
  // 헤드셋을 벗어도 플레이어를 옮기지 않는다(자유도): 있던 자리에서 그대로 이어서 움직인다
  player.velocity.set(0, 0, 0);
  avatar?.setFirstPerson(!thirdPerson);
  nanoSuit?.stop();
  camera.fov = FP_FOV;
  camera.updateProjectionMatrix();
  document.body.classList.remove('vr');
  ui.teleop.classList.add('hidden');
  hud.show(false);
  // 헤드셋을 벗어 거치대에 돌려놓는 장면
  if (vrGear?.pod(t.pod)) {
    avatar?.update(0);
    eyeOf(camera.position);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    vrGear.takeOff(t.pod);
  }
}

// 전체화면이 브라우저 쪽에서 풀리면(Esc) 원격조종도 끝낸다. 이때 Esc keydown은 페이지에 오지 않는다.
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && teleop?.fullscreen && !teleop.xr) exitTeleop();
});

function vrLink(text) {
  ui.vrlink.firstElementChild.textContent = text;
  ui.vrlink.classList.remove('on');
  void ui.vrlink.offsetWidth;
  ui.vrlink.classList.add('on');
  clearTimeout(vrLink.timer); // 애니메이션이 멈춘(숨겨진) 탭에서도 화면이 가려진 채 남지 않게
  vrLink.timer = setTimeout(() => ui.vrlink.classList.remove('on'), 1100);
}

// ---------- 입력 ----------
// 마우스 감도: 1.0 = 예전 속도. 기본은 절반쯤으로 낮추고 시작 화면 설정이나 [ ] 키로 조절(이 브라우저에 저장)
const SENS_STEPS = [0.25, 0.35, 0.45, 0.55, 0.7, 0.85, 1.0, 1.2];
let lookSens = 0.45;
try { const v = parseFloat(localStorage.getItem('proto.lookSens')); if (v > 0) lookSens = v; } catch { /* 저장소를 못 써도 기본값으로 */ }
function setSens(v) {
  lookSens = v;
  try { localStorage.setItem('proto.lookSens', String(lookSens)); } catch { /* 무시 */ }
}
function changeSens(dir) {
  const i = SENS_STEPS.findIndex((v) => v >= lookSens - 1e-6);
  setSens(SENS_STEPS[THREE.MathUtils.clamp((i < 0 ? SENS_STEPS.length - 1 : i) + dir, 0, SENS_STEPS.length - 1)]);
  quests?.toast(`마우스 감도 ${Math.round(lookSens * 100)}%  ( [ 낮추기 · ] 높이기 )`, 1.5);
}
// 시작 화면에서 고른 설정(intro.js). 위아래 반전 · 전체화면 유지에 쓴다
let settings = { invertY: false, fullscreen: false };
function lockPointer() {
  if (marsTrip.open || interaction?.open || cafeOrdering?.open) return;
  renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
}
// 시작 화면(intro.js): 환영 · 목표 · 용어 → 조작법 · 설정 → [시작하기] → 엘리베이터 문이 열리면 나르미가 말을 건다
let started = false; // [시작하기]를 누르기 전에는 키 입력으로 달이가 움직이지 않게
const intro = new StartFlow({
  el: ui.start,
  sens: lookSens,
  sensSteps: SENS_STEPS,
  onSens: (v) => setSens(v),
  onStart: (s) => {
    started = true;
    settings = s;
    bloomOn = s.bloom;
    if (nav) nav.visible = s.nav;
    setThirdPerson(s.view === 3);
    if (s.fullscreen) requestFullscreen(); // 전체화면이 되면 마우스도 잠근다
    lockPointer();
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'nano') {
      const anchor = vrGear?.pods.keys().next().value;
      if (anchor) startWear(anchor);
      return;
    }
    talk?.start(); // 나르미가 엘리베이터 바로 앞에 서서 기다린다
  },
  onDoorsOpen: () => talk?.begin(), // 문이 열리면 먼저 말을 걸며 인수인계를 시작한다
});
renderer.domElement.addEventListener('click', () => {
  if (marsTrip.open || !world || interaction.open || cafeOrdering?.open) return;
  if (document.pointerLockElement !== renderer.domElement) return lockPointer();
  if (vrGear?.busy) return;
  if (talk?.active) { if (!about.open) talk.next(); return; } // 첫 출근 대화 중에는 클릭도 '다음'
  if (!teleop && cafeOrdering?.tryDrink(camera)) return; // 카페 자리: 배달된 커피를 바라보고 클릭하면 마시기
  if (!teleop) interaction.tryActivate();
  else if (stockActive() && stock.state !== 'idle') stock.hit();
  else if (tryBoardMars()) return;
  else if (questActive()) quest.action();
});
// 휠: 원격조종 중 로봇 손 높이(들고 있는 물품을 랙 위로)
window.addEventListener('wheel', (e) => { if (!marsTrip.open && questActive()) quest.adjustLift(e.deltaY); }, { passive: true });

// ---------- 시점 ----------
function setThirdPerson(on) {
  thirdPerson = on;
  avatar?.setFirstPerson(!on);
  if (!on) player.pitch = THREE.MathUtils.clamp(player.pitch, -1.45, 1.45);
}

// ---------- 화면 속으로 들어가기(모니터 클릭 → 시점 확대 → 전체 화면 패널) ----------
const ZOOM_TIME = 0.55;
let camZoom = null; // { pos, quat, t, dir, resolve }
function zoomInto(obj) {
  if (!obj || teleop) return Promise.resolve();
  obj.updateWorldMatrix(true, false);
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const ud = obj.userData;
  const size = box.getSize(new THREE.Vector3());
  const w = ud.width_m ?? Math.max(size.x, size.z), h = ud.height_m ?? size.y;
  // 실제 모니터와 기울어진 터치패널 모두 현재 보고 있는 쪽에서 접근한다.
  // 로컬 +Z로 궤도를 정하면 GLB의 회전/평면 방향에 따라 화면 뒤로 돌아갈 수 있다.
  const n = camera.position.clone().sub(center);
  if (n.lengthSq() < 0.000001) n.set(0, 0, 1).applyQuaternion(camera.quaternion);
  n.normalize();
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const dist = Math.max(0.35, Math.max(h / 2 / t, w / 2 / (t * camera.aspect)) * 1.04);
  // 이미 화면 가까이에 있으면 뒤로 물러나지 않는다. 진입 중 시선 방향도 고정한다.
  const pos = center.clone().addScaledVector(n, Math.min(dist, camera.position.distanceTo(center)));
  const quat = camera.quaternion.clone();
  return new Promise((resolve) => { camZoom = { pos, quat, t: camZoom?.t ?? 0, dir: 1, resolve }; });
}
const _zq = new THREE.Quaternion();
function applyZoom(dt) {
  if (!camZoom) return;
  camZoom.t = THREE.MathUtils.clamp(camZoom.t + camZoom.dir * dt / ZOOM_TIME, 0, 1);
  const k = camZoom.t * camZoom.t * (3 - 2 * camZoom.t); // 부드럽게 출발·도착
  camera.position.lerp(camZoom.pos, k);
  camera.quaternion.slerp(_zq.copy(camZoom.quat), k);
  camera.updateMatrixWorld();
  if (camZoom.dir > 0 && camZoom.t >= 1 && camZoom.resolve) { camZoom.resolve(); camZoom.resolve = null; }
  if (camZoom.dir < 0 && camZoom.t <= 0) camZoom = null;
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && !interaction?.open && world) keys.clear();
});
// 마우스 잠금(배그처럼 1인칭)이 기본. 브라우저가 잠금을 막으면 화면을 드래그해서 돌린다.
let dragLook = false;
renderer.domElement.addEventListener('mousedown', () => {
  if (!marsTrip.open && document.pointerLockElement !== renderer.domElement) dragLook = true;
});
window.addEventListener('mouseup', () => { dragLook = false; });
document.addEventListener('mousemove', (e) => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (marsTrip.open || (!locked && !dragLook) || !player || interaction?.open) return;
  if (vrGear?.busy) return;
  const invY = settings.invertY ? -1 : 1;
  if (teleop) {
    teleop.chase.yaw -= e.movementX * 0.0022 * lookSens;
    // 1인칭(헬멧)은 아래 선반까지 내려다볼 수 있게 더 넓게
    const [lo, hi] = teleop.pov ? [-1.0, 0.9] : [-0.35, 0.6];
    teleop.chase.pitch = THREE.MathUtils.clamp(teleop.chase.pitch - e.movementY * invY * 0.0018 * lookSens, lo, hi);
    return;
  }
  player.yaw -= e.movementX * 0.0022 * lookSens;
  const [lo, hi] = thirdPerson ? [-1.0, 0.9] : [-1.45, 1.45];
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * invY * 0.0022 * lookSens, lo, hi);
});
window.addEventListener('keydown', (e) => {
  if (marsTrip.open) {
    if (e.code === 'Escape') { e.preventDefault(); marsTrip.close(false); }
    else if (!['Tab', 'Enter', 'Space'].includes(e.code)) e.preventDefault();
    return;
  }
  if (!started) return; // 시작 화면에서는 게임 키를 쓰지 않는다(버튼 Enter · Tab은 브라우저 기본 동작)
  if (!teleop && !interaction?.open && !about.open && cafeOrdering?.key(e)) return;
  if (e.code === 'KeyF' && !e.repeat && !teleop && !interaction?.open && cafeOrdering?.tryDrink(camera, false)) return; // F: 커피 마시기
  if (about.key(e.code)) return; // 안내 창이 열려 있으면 ← → Esc는 안내 창이 쓴다
  if (e.code === 'KeyG' && !e.repeat && !teleop) { about.toggle(); return; }
  if (e.code === 'Escape') { interaction?.closePanel(); exitTeleop(); }
  if (e.code === 'KeyI' && !e.repeat) help.toggle();
  if (e.code === 'KeyN' && !e.repeat) nav?.toggle();
  if (e.code === 'KeyM' && !e.repeat && !interaction?.open) quests?.toggleTracker();
  if (e.code === 'BracketLeft') changeSens(-1);
  if (e.code === 'BracketRight') changeSens(1);
  if (interaction?.open) return;
  if (e.code === 'Space') e.preventDefault(); // 버튼이 눌리거나 화면이 내려가지 않게
  if (vrGear?.busy) return;
  // 검수 결과 창이 떠 있으면 ← → · Enter · Space · E · 1 · 2는 창이 먼저 쓴다(로봇이 점프하거나 물건을 집지 않게)
  if (teleop && questActive() && quest.bay?.key(e.code)) { e.preventDefault(); return; }
  keys.add(e.code);
  if (teleop) {
    if (e.code === 'KeyQ') exitTeleop();
    if (e.code === 'KeyV') { teleop.pov = !teleop.pov && !!teleop.chase.fpLocal; hud.show(true, { fp: teleop.pov }); setSelfHidden(teleop.robot, teleop.pov); }
    const counting = stockActive() && stock.state !== 'idle';
    if (counting && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyE') && !e.repeat) stock.hit();
    else if (e.code === 'KeyE' && !e.repeat && tryBoardMars()) { e.preventDefault(); return; }
    else if (e.code === 'Space' && !e.repeat) teleop.robot.ctrl.jump(4.4); // 나르미도 점프(약 0.6 m)
    else if (questActive() && (e.code === 'KeyF' || e.code === 'KeyE')) quest.action();
    if (questActive() && e.code === 'KeyR') quest.reset();
  } else {
    // 첫 출근 대화: → · E · Enter 다음 줄, ← 앞 줄(저절로 넘어가지 않는다). 조달청 알아보기(G) 창이 열려 있으면 대화는 멈춰 둔다
    if (talk?.active) {
      if (e.repeat || about.open) { /* 키를 누르고 있으면 한 줄만, 알아보기 창이 열려 있으면 멈춤 */ }
      else if (['KeyE', 'Enter', 'NumpadEnter', 'ArrowRight'].includes(e.code)) { e.preventDefault(); talk.next(); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); talk.prev(); }
    } else if (e.code === 'KeyE') interaction?.tryActivate();
    if (e.code === 'KeyV' && !e.repeat) setThirdPerson(!thirdPerson);
    // C는 앉기만 한다. 일어나기는 WASD로 움직이면 된다(simulate)
    if (e.code === 'KeyC' && !e.repeat && !sitting?.seated) toggleSit();
    if (e.code === 'Space' && !e.repeat && !sitting?.seated) player?.jump();
  }
  if (e.code === 'KeyB') bloomOn = !bloomOn;
  if (e.code === 'KeyH') ui.stats.classList.toggle('force-show');
  if (e.code === 'KeyT') renderer.toneMapping = renderer.toneMapping === THREE.AgXToneMapping ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
  if (e.code === 'KeyL') holo.setLayersVisible(!holo.layerMeshes[0]?.visible);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  resizeBloom();
});

// ---------- 검증용 자동 보행(디버그) ----------
const autopilot = { route: null, i: 0, onDone: null };
function autopilotInput() {
  if (!autopilot.route) return null;
  const t = autopilot.route[autopilot.i];
  const dx = t[0] - player.feet.x, dz = t[1] - player.feet.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.25) {
    autopilot.i++;
    if (autopilot.i >= autopilot.route.length) {
      autopilot.route = null;
      autopilot.onDone?.();
      return null;
    }
    return autopilotInput();
  }
  player.yaw = Math.atan2(-dx, -dz);
  return Math.min(1, d / 0.6);
}
const drive = { x: 0, y: 0, active: false }; // 원격조종 자동 입력(디버그)
let debugCam = null; // { pos, target } 검증용 고정 카메라(디버그)
// 개발 서버에서만 카페 전체 배치를 같은 구도로 확인한다.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'cafe') {
  debugCam = { pos: new THREE.Vector3(-5.3, 2.45, 4.7), target: new THREE.Vector3(-10.5, 1.45, 10.6) };
}

// ---------- 루프 ----------
const stats = { frames: 0, acc: 0, fps: 0, ms: 0, calls: 0, tris: 0, minFeetY: Infinity, maxPenetration: 0, maxRobotPenetration: 0, minArm: Infinity };
const _eye = new THREE.Vector3();
const _body = new THREE.Vector3();
const _seg = new THREE.Line3();
const axis = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);

// 앉기 · 일어나기: 몸 자세(아바타)도 같이 바꾼다
function toggleSit() {
  if (!sitting) return;
  if (sitting.seated) sitting.stand(); else if (!sitting.sit()) return;
  if (avatar) avatar.seated = !!sitting.seated;
}

function eyeOf(out) {
  return avatar ? avatar.eyeWorld(out) : player.eyePosition(out);
}

function simulate(dt) {
  if (marsTrip.open) return; // Freeze movement and quest timers; returning resumes the exact state.
  elapsed += dt;
  frameNo++;
  // 로봇 GLB를 기다리는 동안(load의 await) world만 있고 interaction이 아직 없을 수 있다
  if (!world || !interaction) return;

  // --- 플레이어(달이) ---
  const ap = teleop ? null : autopilotInput();
  if (teleop || interaction.open || vrGear?.busy || about.open || cafeOrdering?.open || ending?.open) {
    player.input.set(0, 0);
  } else if (ap !== null) {
    player.input.set(0, ap);
    player.sprint = false;
    player.fast = false;
  } else if (!started || talk?.active) {
    player.input.set(0, 0); // 시작 전 · 첫 출근 대화 중에는 제자리에서 나르미를 보며 듣는다
  } else {
    player.input.set(axis('KeyD', 'KeyA'), axis('KeyW', 'KeyS'));
    // 기본 걷기 속도는 그대로, Shift를 누르고 있으면 더 빠르게 달린다
    player.sprint = true;
    player.fast = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }
  // 앉아 있을 때 WASD를 누르면 일어난다
  if (sitting?.seated && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some((k) => keys.has(k))) toggleSit();
  if (sitting?.seated) player.input.set(0, 0);
  player.update(dt);
  sitting?.update(!!teleop || interaction.open || !!vrGear?.busy || about.open || !!cafeOrdering?.open);
  // 착용 장면: 시선을 받침대 위 헤드셋 쪽으로 천천히 돌린다
  if (wearLook) {
    const e = eyeOf(_eye);
    const yaw = Math.atan2(-(wearLook.x - e.x), -(wearLook.z - e.z));
    const pitch = Math.atan2(wearLook.y - e.y, Math.hypot(wearLook.x - e.x, wearLook.z - e.z));
    const k = 1 - Math.exp(-6 * dt);
    player.yaw += Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)) * k;
    player.pitch += (pitch * 0.6 - player.pitch) * k;
  }
  avatar?.update(dt);
  eyeOf(_eye);
  thought?.update(dt, player.feet);
  thought?.follow(_eye, !thirdPerson); // 말풍선은 달이 머리 위(거울에 비친 달이 위에도 보인다)

  stats.minFeetY = Math.min(stats.minFeetY, player.feet.y);
  const dmin = world.minDistanceToSegment(player.segmentAt(player.feet, _seg), player.radius);
  stats.maxPenetration = Math.max(stats.maxPenetration, Math.max(0, player.radius - dmin));

  // --- 원격조종 입력 ---
  if (teleop) {
    const t = teleop.robot.teleop;
    t.x = drive.active ? drive.x : axis('KeyD', 'KeyA');
    t.y = drive.active ? drive.y : axis('KeyW', 'KeyS');
    if (stockActive() && stock.active) t.x = t.y = 0; // 재고 실사 리듬게임 중에는 로봇을 세워 둔다
    t.camYaw = teleop.chase.yaw;
    t.fp = teleop.pov;
    t.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  // --- 로봇 --- (말하는 나르미는 웃는 눈: 입구 인수인계 대화 중, 또는 대화창이 열려 있고 플레이어를 보고 있을 때)
  cleaner?.update(dt);
  robotCafe?.update(dt, camera);
  const panelTalk = interaction?.open && interaction.panelOwner === 'ROBOT_GUIDE';
  for (const r of robots) {
    const handover = talk?.active && talk.begun && talk.robot === r;
    r.setExpression(handover || (panelTalk && r.lookingAtPlayer) ? 'happy' : 'normal');
    r.update(dt, r.sceneKey === 'hall' ? _eye : FAR, elapsed);
  }
  if (teleop) {
    const r = teleop.robot;
    const d = r.world.minDistanceToSegment(r.ctrl.segmentAt(r.ctrl.feet, _seg), r.radius);
    stats.maxRobotPenetration = Math.max(stats.maxRobotPenetration, Math.max(0, r.radius - d));
  }

  // --- 카메라 ---
  if (teleop?.xr) {
    teleop.chase.update(dt, xrProxy, teleop.robot.world);
    xrDolly.position.copy(xrProxy.position);
    xrDolly.rotation.set(0, teleop.chase.yaw, 0);
    xrDolly.updateMatrixWorld(true);
  } else if (teleop) {
    if (!(teleop.pov && teleop.chase.updateFirstPerson(camera))) {
      teleop.chase.update(dt, camera, teleop.robot.world);
      stats.minArm = Math.min(stats.minArm, teleop.chase.dist);
    }
  } else {
    if (camera.fov !== FP_FOV) { camera.fov = FP_FOV; camera.updateProjectionMatrix(); }
    if (thirdPerson && tpCam) {
      _body.copy(player.feet);
      _body.y -= 0.42 * (avatar?.sitBlend ?? 0);
      tpCam.update(dt, camera, _body, player.yaw, player.pitch);
    } else {
      camera.position.copy(_eye);
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
    }
  }
  nanoSuit?.update(dt);
  nanoSuit?.updateCamera(camera);
  // 슈트가 다 덮이고 카메라가 눈으로 들어왔으면: 1인칭으로 바꾸고 장갑 · VR은 원래처럼 화면 앞에서 씌운다
  if (nanoSuit?.handedOver && vrGear?.poseResolver) {
    vrGear.poseResolver = null;
    setThirdPerson(false);
    player.pitch = -0.12; // 카메라가 들어온 시선과 같게(뚝 끊기지 않게)
    if (wearAnchor) wearLook = vrGear.lookPoint(wearAnchor);
  }
  vrGear?.update(dt, camera);
  applyZoom(dt); // 모니터를 눌렀을 때 화면 속으로 들어가는 시점
  if (debugCam) {
    camera.position.copy(debugCam.pos);
    camera.lookAt(debugCam.target);
    camera.updateMatrixWorld();
  }
  for (const [r, c] of chases) if (r.mode !== 'teleop') c.follow(dt);
  // 부스 영상은 고정 광각 카메라로 두 구역을 보여 준다. 로봇이 랙에 접근해도 시야가 막히지 않는다.

    if (activeScene() === hallScene) { city?.update(dt); futureSpace?.update(dt); applyDayNight(clockMinutes()); jumbotron?.update(dt, camera); negoProps?.update(dt); elevators?.update(dt); }
  if (whDock && activeScene() === whScene) whDock.update();
  if (smartWh && (activeScene() === whScene || stats.feed)) {
    const controlled = robots.find(r => r.sceneKey === 'warehouse');
    smartWh.update(dt, teleop && controlled ? [controlled.position] : []);
  }
  updateMarsTrip(dt);
  marsMarker?.update(dockClock());
  if (whBots && (activeScene() === whScene || stats.feed)) {
    const whRobot = robots.find((r) => r.sceneKey === 'warehouse');
    whBots.update(dt, whRobot ? [whRobot.position] : []); // 원격조종 나르미(= 내 시야)를 피해 다닌다
  }
  quest?.update(dt, questActive(), camera);
  stock?.update(dt, stockActive());
  if (teleop) hud.update(dt, { robot: teleop.robot, camera, yaw: teleop.chase.yaw, fp: teleop.pov, quest: questActive() ? quest : null, sceneLabel: SCENE_LABEL[teleop.robot.sceneKey] ?? '' });
  holo.update(dt, camera);
  if (teleop || vrGear?.busy) interaction.hide();
  else interaction.update(_body.set(player.feet.x, player.feet.y + 1.0, player.feet.z), _eye);
  ending?.update(dt, player.feet, !!teleop || interaction.open || document.body.classList.contains('panel-open') || !!vrGear?.busy || about.open || !!cafeOrdering?.open || !!sitting?.seated);
  cafeOrdering?.update(!!teleop || interaction.open || !!vrGear?.busy || about.open);
  const hov = interaction.hover?.allowed ? interaction.hover.object : null;
  holoPanels?.update(dt, hov);
  ui.crosshair.classList.toggle('hand', !!hov && !!holoPanels?.isHolo(hov));
  nav?.update(dt, player.feet, player.yaw, !!teleop || interaction.open, elapsed);

  const slow = Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2);
  if (Math.floor(elapsed) !== Math.floor(elapsed - dt)) redrawSeen('SCREEN_AI_REVIEW_MAIN', true); // 시계
  if (slow) {
    for (const k of statusScreens) redrawSeen(k, true);
    for (const k of clockScreens) redrawSeen(k, true);
  }
  if (Math.floor(elapsed * 15) !== Math.floor((elapsed - dt) * 15)) {
    const half = Math.floor(elapsed * 15) % 2 === 0;
    for (const k of animScreens) redrawSeen(k, slow, half);
  }
  if (Math.floor(elapsed * 10) !== Math.floor((elapsed - dt) * 10)) {
    const half = Math.floor(elapsed * 10) % 2 === 0;
    for (const k of cycleScreens) redrawSeen(k, slow, half);
  }
  if (Math.floor(elapsed * 6) !== Math.floor((elapsed - dt) * 6)) {
    for (const k of boardScreens) redrawSeen(k, true);
  }
  // 거울: 본관에서 18 m 안일 때만 반사 렌더 (원격조종 중엔 끔). 반사 패스는 본관을 한 번 더 그려서 비싸다(내장 GPU 약 6 ms).
  // 화면을 넓게 차지하고 가까우면 매 프레임, 가장자리에 조금 걸리거나 멀면 2프레임, 아주 조금 보이면 4프레임에 한 번 다시 그린다
  for (const m of mirrors) {
    const d = m.center.distanceTo(camera.position);
    m.ref.visible = !teleop && d < 18;
    const share = mirrorScreenShare(m);
    const every = share > 0.12 ? (d > MIRROR_NEAR_M ? 2 : 1) : share > 0.02 ? 2 : 4;
    m.skip = frameNo % every !== 0;
    m.ref.material.uniforms.time.value = elapsed;
  }
}

// 거울이 화면에서 차지하는 넓이(0~1, 대략): 네 꼭짓점 사각형을 카메라 앞(near 평면)에서 자른 뒤 화면 좌표로 옮기고,
// 그 바깥 사각형을 화면 안으로 자른 넓이. 거울이 옆에서 뒤로 길게 이어져 있어도(시작 지점) 실제로 보이는 만큼만 센다
const _mc = new THREE.Vector3();
const _mv = Array.from({ length: 4 }, () => new THREE.Vector3());
function mirrorScreenShare(m) {
  camera.updateMatrixWorld();
  const near = -camera.near - 0.01;
  m.corners.forEach((c, i) => _mv[i].copy(c).applyMatrix4(camera.matrixWorldInverse));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (v) => {
    _mc.copy(v).applyMatrix4(camera.projectionMatrix);
    x0 = Math.min(x0, _mc.x); x1 = Math.max(x1, _mc.x); y0 = Math.min(y0, _mc.y); y1 = Math.max(y1, _mc.y);
  };
  for (let i = 0; i < 4; i++) { // 사각형 테두리를 돌며 near 평면 앞쪽 꼭짓점과, 평면과 만나는 점을 넣는다
    const a = _mv[i], b = _mv[(i + 1) % 4];
    if (a.z <= near) add(a);
    if ((a.z <= near) !== (b.z <= near)) add(_mc.copy(a).lerp(b, (near - a.z) / (b.z - a.z)));
  }
  if (x0 > x1) return 0; // 전부 카메라 뒤
  const w = Math.max(0, Math.min(1, x1) - Math.max(-1, x0)), h = Math.max(0, Math.min(1, y1) - Math.max(-1, y0));
  return (w * h) / 4;
}

function activeScene() {
  return teleop ? worlds[teleop.robot.sceneKey].scene : hallScene;
}

let profileOptions = null;
let frameRecorder = null;
let shadowDirty = true; // 본관으로 돌아왔을 때 그림자를 한 번 바로 갱신
let lastScene = null;
let lastShadowTime = -Infinity;
function render(dt) {
  renderer.info.reset();
  // 부스 영상은 화면이 시야에 있을 때 갱신한다. 멀어지면 빈 화면 대신 갱신 빈도를 낮춘다.
  stats.feed = false;
  const scene = activeScene();
  if (scene !== lastScene) { shadowDirty = true; lastScene = scene; }
  // 가까우면 3프레임, 멀면 12프레임 간격으로 비용을 조절한다.
  if (!profileOptions?.noFeed && feed && scene === hallScene && feed.robot.mode !== 'teleop' && frameNo % (feed.center.distanceTo(camera.position) < 12 ? 3 : 12) === 0 && feedOnScreen()) {
    const shadowEnabled = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false; // 본관의 캐시된 그림자 지도를 다른 씬 영상에 재사용하지 않는다.
    renderer.setRenderTarget(feed.rt);
    renderer.clear(true, true, true); // 이전 프레임 깊이 버퍼로 현재 창고가 가려지지 않게 초기화
    renderer.render(worlds[feed.robot.sceneKey].scene, feed.camera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = shadowEnabled;
    stats.feed = true;
  }
  city?.follow(camera);
  if (!profileOptions?.noShadows && (scene === hallScene || (scene === whScene && SMART_LAYOUT)) && (elapsed - lastShadowTime >= 1 / 12 || shadowDirty)) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; lastShadowTime = elapsed; }
  if (bloomOn && !renderer.xr.isPresenting) {
    renderPass.scene = scene;
    renderPass.camera = camera;
    composer.render(dt);
  } else {
    renderer.render(scene, camera);
  }

  stats.frames++;
  stats.acc += dt;
  const updateStats = stats.acc >= 0.5;
  if (updateStats) {
    stats.fps = stats.frames / stats.acc;
    stats.ms = (stats.acc / stats.frames) * 1000;
    stats.frames = 0;
    stats.acc = 0;
  }
  stats.calls = renderer.info.render.calls;
  stats.tris = renderer.info.render.triangles;
  if (world && interaction && updateStats) {
    const p = teleop ? teleop.robot.position : player.feet;
    const hallRobot = robots.find((r) => r.sceneKey === 'hall');
    ui.stats.textContent =
      `FPS ${stats.fps.toFixed(0)}  (${stats.ms.toFixed(1)} ms)\n` +
      `draw calls ${stats.calls}  tris ${(stats.tris / 1000).toFixed(1)}k${stats.feed ? '  +feed' : ''}\n` +
      `scene ${scene.name}  ${teleop ? `teleop ${teleop.robot.id}  arm ${teleop.chase.dist.toFixed(2)}/${teleop.chase.length.toFixed(2)} m` : `zone ${interaction.zone ?? '-'}`}\n` +
      `pos ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}\n` +
      `나르미(본관) ${hallRobot ? robotStatus(hallRobot) : '-'}\n` +
      `bloom ${bloomOn ? 'ON' : 'off'} [B]  tone ${renderer.toneMapping === THREE.AgXToneMapping ? 'AgX' : 'ACES'} [T]\n` +
      `res ×${res.pr.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} / ${PR_MAX} ${res.auto ? 'auto' : 'fixed'}`;
  }
}

function tick(now) {
  timer.update(now);
  // Another game tab must not keep simulating and rendering while hidden. XR owns its visibility.
  if (document.hidden && !renderer.xr.isPresenting) return;
  // 시작 화면(intro.js)이 3D를 다 덮고 있는 동안에는 시뮬레이션 · 렌더를 쉰다(노트북 GPU · 배터리 절약, 시작 화면 스크롤이 부드럽게).
  // [시작하기]를 누르면 엘리베이터 문이 닫힌 채 첫 프레임부터 다시 그린다
  if (!started && !renderer.xr.isPresenting) return;
  // 3D 미니게임(iframe)이 화면 전체를 덮는 동안에도 쉰다: 같은 GPU를 두 장면이 나눠 쓰면 게임이 버벅인다
  if (window.__miniFull && !renderer.xr.isPresenting) return;
  const dt = Math.min(timer.getDelta(), 0.1);
  const cpuStart = frameRecorder ? performance.now() : 0;
  simulate(dt);
  highlights?.update(elapsed, { hidden: !!teleop || interaction.open || !!vrGear?.busy, hover: interaction.hover });
  // 해상도는 그리기 전에 바꾼다: 그린 뒤에 바꾸면 캔버스가 지워진 채로 화면에 나가 한 프레임 깜빡인다
  if (interaction) adaptResolution(dt);
  render(dt);
  frameRecorder?.(timer.getDelta() * 1000, performance.now() - cpuStart);
  if (interaction) {
    help.setContext(helpContext({
      teleop: !!teleop,
      panelOpen: interaction.open,
      panelOwner: interaction.panelOwner,
      zone: interaction.zone,
      hoverOwner: interaction.hover?.owner,
    }));
  }
  // 다음 프레임은 renderer.setAnimationLoop(tick)이 부른다 (WebXR 호환)
}

// 브라우저 콘솔/자동 검증용 핸들
window.__proto = {
  THREE, hallScene, whScene, camera, renderer, stats, holo, worlds, robots, robotsById, chases, app,
  get marsTrip() { return marsTrip; }, tryBoardMars,
  get whDock() { return whDock; }, get whBots() { return whBots; }, get player() { return player; }, get avatar() { return avatar; }, get interaction() { return interaction; }, get world() { return world; }, get teleop() { return teleop; },
  walk(route) { return new Promise((res) => { autopilot.route = route; autopilot.i = 0; autopilot.onDone = res; }); },
  stopWalk() { autopilot.route = null; autopilot.onDone?.(); },
  look(yawDeg, pitchDeg) { player.yaw = THREE.MathUtils.degToRad(yawDeg); player.pitch = THREE.MathUtils.degToRad(pitchDeg); },
  lookAtObject(name) {
    const o = hallScene.getObjectByName(name) ?? whScene.getObjectByName(name);
    const p = o.getWorldPosition(new THREE.Vector3());
    const e = eyeOf(new THREE.Vector3());
    player.yaw = Math.atan2(-(p.x - e.x), -(p.z - e.z));
    avatar?.update(0);
    const e2 = eyeOf(new THREE.Vector3());
    player.pitch = Math.atan2(p.y - e2.y, Math.hypot(p.x - e2.x, p.z - e2.z));
  },
  click() { return interaction.tryActivate(); },
  exitTeleop,
  get quest() { return quest; },
  get quests() { return quests; }, get vrGear() { return vrGear; }, get holoPanels() { return holoPanels; }, get seats() { return seats; }, get sitting() { return sitting; }, get nanoSuit() { return nanoSuit; }, get robotCafe() { return robotCafe; }, get cafeOrdering() { return cafeOrdering; }, sit: () => toggleSit(), get city() { return city; }, get thought() { return thought; },
  startWear(name = 'ANCHOR_INTERACT_TELEOP_A') { startWear(hall.getObjectByName(name)); },
  setThirdPerson, jump: () => player.jump(),
  questAction() { return quest?.action(); },
  drive(x, y) { drive.x = x; drive.y = y; drive.active = x !== 0 || y !== 0; },
  setCam(yawDeg, pitchDeg = 0) { if (teleop) { teleop.chase.yaw = THREE.MathUtils.degToRad(yawDeg); teleop.chase.pitch = THREE.MathUtils.degToRad(pitchDeg); } },
  // rAF가 멈춘(숨겨진) 탭에서도 고정 dt로 시뮬레이션을 진행한다.
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) simulate(dt); render(dt); },
  async stepUntil(promise, maxSteps = 20000, dt = 1 / 60) {
    let done = false; promise.then(() => { done = true; });
    let i = 0;
    for (; i < maxSteps && !done; i++) { simulate(dt); if (i % 30 === 0) await Promise.resolve(); }
    render(dt);
    return { steps: i, done };
  },
  // GPU 완료까지 포함한 프레임 시간(ms) 측정: readPixels로 파이프라인을 동기화한다.
  benchmark(n = 120) {
    const gl = renderer.getContext(); const px = new Uint8Array(4);
    let calls = 0, tris = 0;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { simulate(1 / 60); render(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); calls = Math.max(calls, renderer.info.render.calls); tris = Math.max(tris, renderer.info.render.triangles); }
    const ms = (performance.now() - t0) / n;
    return { msPerFrame: +ms.toFixed(2), fpsEquivalent: +(1000 / ms).toFixed(1), maxDrawCalls: calls, maxTriangles: tris, bloom: bloomOn, scene: activeScene().name, size: [renderer.domElement.width, renderer.domElement.height] };
  },
  setBloom(v) { bloomOn = v; },
  // 적응형 해상도: setRes(1.25)는 고정, setRes(null)은 자동으로 되돌림. adaptResolution(dt)로 판단 로직만 따로 돌려 볼 수 있다
  get res() { return { ...res, max: PR_MAX, min: PR_MIN }; },
  setRes(pr) { res.auto = pr == null; if (pr != null) setPixelRatio(pr); },
  adaptResolution,
  view(pos, target) { debugCam = pos ? { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) } : null; },
  hideStart() { ui.start.classList.add('hidden'); started = true; },
};

// Comparisons are deliberately behind a dev-only query flag. All overrides restore in finally.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('profile')) {
  import('./performance-panel.js').then(({ installPerformancePanel }) => installPerformancePanel({
    sample: async () => {
      if (!started) throw new Error('게임 로딩 완료 후 실행하세요.');
      const previous = { pr: res.pr, auto: res.auto }; res.auto = false; setPixelRatio(1.5);
      const frames = [], cpu = []; let warmup = 60;
      try {
        await new Promise(resolve => {
          frameRecorder = (dt, work) => {
            if (warmup-- > 0) return;
            frames.push(dt); cpu.push(work);
            if (frames.length >= 180) { frameRecorder = null; resolve(); }
          };
        });
        const sorted = [...frames].sort((a,b) => a-b), sum = frames.reduce((a,b) => a+b, 0);
        return { kind: 'real-rAF', viewport: [innerWidth, innerHeight], pixels: [renderer.domElement.width, renderer.domElement.height], frames: frames.length, fps: +(frames.length * 1000 / sum).toFixed(1), meanMs: +(sum / frames.length).toFixed(2), p95Ms: +sorted[Math.ceil(sorted.length * .95) - 1].toFixed(2), cpuMeanMs: +(cpu.reduce((a,b) => a+b, 0) / cpu.length).toFixed(2), over33ms: frames.filter(t => t > 33.34).length };
      } finally { frameRecorder = null; setPixelRatio(previous.pr); res.auto = previous.auto; }
    },
    run: async () => {
      if (!started || !player) throw new Error('게임 로딩 완료 후 실행하세요.');
      const previous = { pr: res.pr, auto: res.auto, bloom: bloomOn, shadows: renderer.shadowMap.enabled, city: city.group.visible };
      const gl = renderer.getContext(), pixel = new Uint8Array(4), results = [];
      const cases = [
        ['기준', {}], ['빛 번짐 원래 해상도', { fullBloom: true }], ['빛 번짐 끔', { noBloom: true }], ['거울 갱신 끔', { noMirrors: true }],
        ['그림자 끔', { noShadows: true }], ['창고 영상 끔', { noFeed: true }],
        ['도시 숨김 (원인 분리)', { noCity: true }], ['배율 1.0', { pr: 1 }], ['배율 2.0 (수정 전 초기값)', { pr: 2 }], ['기준 재측정', {}],
      ];
      try {
        res.auto = false;
        for (const [label, options] of cases) {
          profileOptions = options;
          city.group.visible = previous.city && !options.noCity;
          setPixelRatio(options.pr ?? 1.5);
          if (options.fullBloom) bloom.setSize(innerWidth * res.pr, innerHeight * res.pr);
          bloomOn = previous.bloom && !options.noBloom;
          renderer.shadowMap.enabled = previous.shadows && !options.noShadows;
          // Allow resizing and shader changes to settle, then warm the GPU before timing.
          await new Promise(resolve => requestAnimationFrame(resolve));
          for (let i = 0; i < 12; i++) { simulate(1 / 60); render(1 / 60); }
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          let sim = 0, submit = 0, calls = 0, triangles = 0;
          const start = performance.now();
          for (let i = 0; i < 90; i++) {
            const t0 = performance.now(); simulate(1 / 60); const t1 = performance.now();
            render(1 / 60); const t2 = performance.now();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            sim += t1 - t0; submit += t2 - t1;
            calls += renderer.info.render.calls; triangles += renderer.info.render.triangles;
          }
          results.push({ label, ms: +((performance.now() - start) / 90).toFixed(2), simulationMs: +(sim / 90).toFixed(2), renderSubmitMs: +(submit / 90).toFixed(2), calls: Math.round(calls / 90), triangles: Math.round(triangles / 90), pixels: [renderer.domElement.width, renderer.domElement.height] });
        }
        const inventory = [];
        const collect = (o, visible = true) => {
          visible = visible && o.visible; if (!visible) return;
          if (o.isMesh && o.geometry) inventory.push({ name: o.name, triangles: (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1) });
          for (const c of o.children) collect(c, visible);
        };
        collect(hallScene);
        return { viewport: [innerWidth, innerHeight], scene: activeScene().name, results, largestMeshes: inventory.sort((a, b) => b.triangles - a.triangles).slice(0, 12) };
      } finally {
        profileOptions = null; city.group.visible = previous.city; bloomOn = previous.bloom; renderer.shadowMap.enabled = previous.shadows;
        setPixelRatio(previous.pr); res.auto = previous.auto; shadowDirty = true;
      }
    },
  }));
}

load().catch((err) => {
  console.error(err);
  intro.fail(`로드 실패: ${err.message}`);
});
renderer.setAnimationLoop(tick); // WebXR 세션 중에도 같은 루프가 돈다
