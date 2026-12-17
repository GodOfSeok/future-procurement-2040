// 검수 후보와 상태를 따로 추첨한다. 세 종류의 결과를 한 판에 강제로 넣지 않는다.
export const INSPECTION_FAULTS = {
  '산불 대응 드론': { fix: ['프로펠러 모터 과열', '카메라 연결 단자 접촉 불량'], scrap: ['기체 프레임 균열', '비행 제어 기판 소손'], metal: [['알루미늄', 6], ['구리', 2]] },
  '방역 로봇': { fix: ['바퀴 모터 소음', '분사 노즐 막힘'], scrap: ['분무 펌프 부식 · 침수', '구동부와 제어 기판 동시 파손'], metal: [['알루미늄', 14], ['구리', 5]] },
  '이동식 발전기': { fix: ['시동 배터리 방전', '출력 단자 접촉 불량'], scrap: ['엔진 블록 파손', '발전 코일 절연 소손'], metal: [['철', 38], ['구리', 9]] },
  '전기차 충전기': { fix: ['충전 케이블 피복 손상', '인증 모듈 연결 불량'], scrap: ['내부 회로 화재 흔적', '전력 변환부 침수 · 부식'], metal: [['구리', 11], ['알루미늄', 7]] },
  '공기질 관리 장치': { fix: ['필터 막힘', '흡기 팬 베어링 마모'], scrap: ['센서 기판 소손', '본체 내부 광범위 부식'], metal: [['알루미늄', 5], ['니켈', 1]] },
  '서버': { fix: ['냉각 팬 고장', '전원 모듈 접촉 불량'], scrap: ['메인보드 소손', '침수로 인한 기판 부식'], metal: [['알루미늄', 9], ['구리', 3]] },
  '스마트 가로등 모듈': { fix: ['조명 전원 모듈 고장', '통신 커넥터 접촉 불량'], scrap: ['지지 구조물 균열', '제어함 내부 화재 흔적'], metal: [['알루미늄', 8], ['구리', 2]] },
  'AI 누수 감지 센서': { fix: ['센서 배터리 방전', '통신 안테나 접속 불량'], scrap: ['센서 기판 침수 · 부식', '측정 소자와 하우징 파손'], metal: [['알루미늄', 1], ['구리', 1]] },
  '사무용 컴퓨터': { fix: ['냉각 팬 고장', '전원 공급 장치 고장'], scrap: ['메인보드 화재 흔적', '침수로 인한 회로 부식'], metal: [['알루미늄', 4], ['구리', 2]] },
  '사무용 의자': { fix: ['바퀴 베어링 마모', '등받이 조절 장치 고장'], scrap: ['좌판 지지 프레임 균열', '중심 지지대 파손'], metal: [['철', 5], ['알루미늄', 2]] },
};

// 품목마다 같은 확률로 뽑는다. 같은 물건이 많아도 당첨 확률은 늘지 않는다.
export function drawInspectionOrder(items, count = 3, random = Math.random) {
  const byName = new Map();
  for (const it of items) {
    if (!INSPECTION_FAULTS[it.goods?.name] || it.state !== 'free' || it.mesh.position.y >= 1.7) continue;
    const group = byName.get(it.goods.name) ?? [];
    group.push(it); byName.set(it.goods.name, group);
  }
  const groups = [...byName.values()];
  for (let i = groups.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  return groups.slice(0, count).map(group => {
    const item = group[Math.floor(random() * group.length)];
    const roll = random();
    const kind = roll < .4 ? 'ok' : roll < .8 ? 'fix' : 'scrap';
    const faults = INSPECTION_FAULTS[item.goods.name][kind];
    const fault = faults ? faults[Math.floor(random() * faults.length)] : null;
    return { item, repair: { kind, fault, done: false, result: null } };
  });
}
