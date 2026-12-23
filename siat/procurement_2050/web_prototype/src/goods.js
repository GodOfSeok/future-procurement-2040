// 창고 물품 이름표. 조달청이 실제로 사고, 비축하고, 검수하는 물품 · 원자재 이름을 창고 물품(상자 · 드럼 · 포장 화물)에 하나씩 붙인다.
//  - kind는 quest.js의 CARGO_KIND 이름(kraft 상자 · 드럼 · 포장 화물)과 같다.
//  - 수량은 시연용 예시다(2040년을 가정). 품목 이름과 분류는 공공조달에서 실제로 다루는 것들이다.
//  - unit이 '대' · '세트'인 포장 화물은 한눈에 알아볼 수 있는 물건(드론 · 로봇 · 발전기)이라 모델 대신 이름과 수량으로 알려 준다.
export const GOODS = {
  kraft: [
    { name: '방역 마스크 KF94', zones: 'A', unit: '박스', note: '보건 · 방역 비축' },
    { name: '공기질 센서', zones: 'C', unit: '박스', note: '물품 구매' },
    { name: '비상 식량', zones: 'A', unit: '박스', note: '재난 대비 비축' },
    { name: '손 소독제', zones: 'A', unit: '박스', note: '보건 · 방역 비축' },
    { name: '구급 의약품 세트', zones: 'A', unit: '박스', note: '재난 대비 비축' },
    { name: '휴대용 정수 필터', zones: 'A', unit: '박스', note: '재난 대비 비축' },
    { name: '비상 조명등', zones: 'C', unit: '박스', note: '물품 구매' },
    { name: '재난용 담요', zones: 'A', unit: '박스', note: '재난 대비 비축' },
    { name: '소화기', zones: 'D', unit: '박스', note: '물품 구매' },
    { name: 'LED 전구', zones: 'D', unit: '박스', note: '우수조달물품' },
    { name: '구리 선재', zones: 'B', unit: '박스', note: '비철금속 비축' },
    { name: '주석 땜납', zones: 'B', unit: '박스', note: '비철금속 비축' },
  ],
  drum: [
    { name: '알루미늄 분말', zones: 'B', unit: '드럼', note: '비철금속 비축' },
    { name: '구리 분말', zones: 'B', unit: '드럼', note: '비철금속 비축' },
    { name: '니켈 분말', zones: 'B', unit: '드럼', note: '비철금속 비축' },
    { name: '아연 분말', zones: 'B', unit: '드럼', note: '비철금속 비축' },
    { name: '요소수 원료 요소', zones: 'A', unit: '드럼', note: '요소수 원료 비축' },
    { name: '도로 제설제', zones: 'D', unit: '드럼', note: '물품 구매' },
    { name: '로봇 정비용 윤활유', zones: 'C', unit: '드럼', note: '물품 구매' },
  ],
  freight: [
    { name: '산불 대응 드론', zones: 'C', unit: '대', qty: 10, note: '혁신제품' },
    { name: '방역 로봇', zones: 'C', unit: '대', qty: 4, note: '혁신제품 시범구매' },
    { name: '이동식 발전기', zones: 'A', unit: '대', qty: 2, note: '재난 대비 비축' },
    { name: '전기차 충전기', zones: 'D', unit: '대', qty: 6, note: '물품 구매' },
    { name: '스마트 가로등 모듈', zones: 'D', unit: '세트', qty: 24, note: '시설공사 자재' },
    { name: '공기질 관리 장치', zones: 'D', unit: '세트', qty: 12, note: '물품 구매' },
    { name: 'AI 누수 감지 센서', zones: 'C', unit: '세트', qty: 80, note: '혁신제품' },
    { name: '구급 키트', zones: 'A', unit: '세트', qty: 60, note: '재난 대비 비축' },
    { name: '사무용 컴퓨터', zones: 'C', unit: '대', qty: 20, note: '다수공급자계약 물품' },
    { name: '서버', zones: 'C', unit: '대', qty: 2, note: '다수공급자계약 물품' },
    { name: '사무용 의자', zones: 'D', unit: '개', qty: 10, note: '다수공급자계약 물품' },
    { name: '알루미늄 잉곳', zones: 'B', unit: '톤', qty: 1, note: '비철금속 비축' },
    { name: '구리 잉곳', zones: 'B', unit: '톤', qty: 1, note: '비철금속 비축' },
  ],
};

// 랙 구역마다 쌓인 물품의 성격(구역 판 제목). 이름표는 그 구역 성격에 맞는 품목 중에서 배정한다
export const ZONE_THEME = { A: '재난 · 보건 비축', B: '원자재 · 비철금속', C: '혁신제품 · 장비', D: '시설 · 설비 자재' };

// 물품 하나의 이름표: 이름 + 수량 단위("산불 대응 드론 10대", "방역 마스크 KF94 박스")
export function goodsLabel(g) {
  return g.qty ? `${g.name} ${g.qty}${g.unit}` : `${g.name} ${g.unit}`;
}

// 구역 목록 한 줄: 같은 이름은 합산한다("산불 대응 드론 30대", "방역 마스크 KF94 3박스")
export function tallyLines(entries, max = 5) {
  const sum = new Map();
  for (const e of entries) {
    const key = e.name;
    const cur = sum.get(key) ?? { ...e, count: 0, total: 0 };
    cur.count += 1;
    cur.total += e.qty ?? 1;
    sum.set(key, cur);
  }
  const rows = [...sum.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'));
  const lines = rows.slice(0, max).map((r) => (r.qty ? `${r.name} ${r.total}${r.unit}` : `${r.name} ${r.count}${r.unit}`));
  if (rows.length > max) lines.push(`그 밖에 ${rows.length - max}종`);
  return lines;
}
