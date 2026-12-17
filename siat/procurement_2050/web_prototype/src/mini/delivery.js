import { runPhase } from './core.js';
import flyer from './flyer.js';

// 임무 8 · 납품 — ① (인게임) VR로 창고 로봇 나르미를 조종해 납품 장비를 검수 · 수리 → ② 돌아와서 수송선 납품 비행(3D)
// 이 파일은 ②(납품 비행)를 맡는다. ①의 점수는 인게임이 inspectSkill(0~1)로 넣어 준다(실험실에서는 기본값을 쓴다).
// 실력 50점 = 검수 25 + 납품 비행 25.
const defaults = (def) => Object.fromEntries(def.params.map((p) => [p.key, p.value]));

const def = {
  id: 'delivery',
  title: '검수 후 수송선 납품',
  mission: '8 · 검수 · 납품',
  ref: '3D 비행 게임 (방식만 참고)',
  inspectSkill: 0.8, // 인게임: VR 검수 점수(0~1)를 여기에 넣고 시작한다
  goal: '먼저 VR로 창고 로봇 나르미를 조종해 납품 장비를 검수 · 수리하고, 돌아와서 합격한 화물을 수송선에 싣고 하늘길 납품 게이트를 지나 납품 현장까지 배송하세요!',
  story: '납품하기 전에는 꼭 검수부터! 먼저 VR 포드에서 창고 로봇 나르미를 조종해 납품된 장비를 하나씩 검수하고, 고칠 수 있는 것은 수리해요. 검수가 끝나면 관제실로 돌아와 합격한 화물을 수송선에 싣고 하늘길을 날아 납품 현장으로 가요. 검수를 잘할수록 납품 점수도 높아져요.',
  how: '① VR 검수: 원격 로봇 작전실의 VR 포드에서 E를 눌러 창고 나르미를 조종하고, 검수 장비를 살펴 정상 · 수리 · 폐기를 판단해요. ② 납품 비행: 돌아와 업무 알림함에서 임무 8을 열면 수송선 비행이 시작돼요. 마우스나 방향키(WASD)로 조종하고 Space(또는 마우스 누르기)로 부스트해요. 초록 게이트 가운데로 지나면 시간이 늘고, 드론과 구름에 부딪히면 선체 ❤가 줄어요.',
  link: 'VR 원격 검수에서는 로봇과 AI가 장비를 스캔하고 사람이 최종 판정을 해요. 검수를 통과한 물품만 납기일까지 현장에 안전하게 납품해요. 2040년에는 드론과 수송선이 하늘길로 물자를 나르고, 사람은 납기와 안전을 함께 관제해요.',
  scoreInfo: '실력 50점 = VR 검수 25점 + 납품 비행 25점(날아간 거리 · 선체). 검수를 잘할수록 화물 품질이 높아져 납품 점수가 조금 더 붙어요.',
  learn: '출고 전 검수가 마지막 방어선이에요. 검수를 마친 물품도 납기를 지키려고 무리하게 서두르면 사고가 나서 더 늦어져요. 검수와 납기, 안전을 함께 지키는 것이 좋은 납품이에요.',
  params: [
    { key: 'gates', label: '[납품] 게이트 수(마지막이 납품 현장)', value: 6, min: 3, max: 12, step: 1 },
    { key: 'flyTime', label: '[납품] 처음 시간(초)', value: 34, min: 20, max: 120, step: 2 },
    { key: 'bonus', label: '[납품] 게이트 시간 보너스(초)', value: 6, min: 3, max: 20, step: 1 },
    { key: 'traffic', label: '[납품] 구간마다 마주 오는 비행선 수', value: 2, min: 0, max: 8, step: 1 },
    { key: 'flySpeed', label: '[납품] 기본 속도(m/초)', value: 32, min: 20, max: 60, step: 2 },
  ],
  judge: {
    q: '납기가 하루 남았는데 출고 검수에서 일부 물품에 이상이 발견됐어요. 어떻게 할까요?',
    options: [
      { label: '이상 물품은 빼고 교체를 요청하면서 정상 물품부터 납품한다', pts: 50, note: '정답이에요. 납기도 챙기고 안전과 품질도 지키는 방법이에요.' },
      { label: '납기가 급하니 그대로 전부 납품한다', pts: 5, note: '이상 물품이 현장에서 사고로 이어질 수 있어요.' },
      { label: '전부 멈추고 납기를 어긴다', pts: 25, note: '안전은 지켰지만 정상 물품까지 늦어져요. 나눠서 처리하는 편이 좋아요.' },
    ],
  },
  make(stage, P, api) {
    let sub = null;
    api.cleanup(() => sub?.destroy());
    const skillA = Math.max(0, Math.min(1, def.inspectSkill ?? 0.8));
    const fp = { ...defaults(flyer), gates: P.gates, time: P.flyTime, bonus: P.bonus, traffic: P.traffic, speed: P.flySpeed };
    sub = runPhase(stage, flyer, fp, (skillB, noteB) => {
      sub.destroy();
      const quality = 0.9 + 0.1 * skillA; // 검수를 잘할수록 화물 품질이 높아 납품 점수가 조금 더 붙는다
      api.finish((skillA + skillB * quality) / 2, `VR 검수 ${Math.round(skillA * 25)}/25 · 납품 ${Math.round(skillB * quality * 25)}/25 — ${noteB}`);
    });
  },
};
export default def;
