# 미래의 조달청 업무 — 2040 조달청 체험관

2040년 조달청 32층 체험관에 첫 출근한 신입 직원 **달이**가 되어, 1인칭 3D로 걸어 다니며 하루 동안 들어온 조달 업무를 AI와 함께 처리하는 웹 게임입니다.

> 기술이 아무리 바뀌어도 조달의 중심은 **공정·투명·책임**이라는 것을, 직접 판단해 보며 몸으로 느끼게 하는 것이 목표입니다.

| 항목 | 내용 |
| --- | --- |
| 출품 | 2026 조달청 AI 게임·콘텐츠 공모전 · AI 게임 부문 |
| 팀 | 프리즘팀 (4명) |
| 장르 | 1인칭 3D 체험관 + 업무별 아케이드 미니게임 |
| 실행 환경 | PC 웹 브라우저 (Chrome · Edge 권장) |
| 기술 | three.js, three-mesh-bvh, Vite, Blender(3D 에셋 제작) |

이 저장소는 팀 비공개 저장소에서 게임 코드와 기획 문서만 골라 옮긴 포트폴리오용 사본입니다. 커밋 기록은 옮기지 않았습니다.

## 실행 방법

Node.js 22.12 이상이 필요합니다.

```bash
cd siat/procurement_2050/web_prototype
npm ci
npm run dev
```

터미널에 나오는 주소(기본값 http://localhost:5173)를 브라우저에서 엽니다.

### 인터넷 없이 실행하는 빌드

```bash
cd siat/procurement_2050/web_prototype
npm run build:offline
```

`dist-offline/index.html`을 더블클릭하면 서버 없이 실행됩니다.

## 조작

| 키 | 동작 |
| --- | --- |
| W A S D | 이동 (Shift: 빠르게 걷기) |
| 마우스 | 시점 돌리기 |
| 클릭 / E | 화면 · 버튼 조작 |
| Esc | 창 닫기 |
| I | 조작법 보기 |

## 폴더 구성

| 경로 | 내용 |
| --- | --- |
| `siat/procurement_2050/web_prototype/` | 게임 본체 (three.js + Vite) |
| `siat/procurement_2050/exports/` | 게임이 불러오는 3D 모델(GLB) |
| `koo/minigame-3d/` | 3D 미니게임 |
| `docs/` | 기획안, 임무별 상세 설계, 발표 자료 |
| `siat/procurement_2050/docs/` | 3D 체험관 설계 메모와 작업 기록 |

먼저 읽을 문서: [기획안](docs/game-plan.md)

## 라이선스

제목용 픽셀 폰트는 [갈무리(Galmuri)](https://github.com/quiple/galmuri)이며 SIL Open Font License 1.1을 따릅니다.
