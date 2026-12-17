# 확장 창고 · Blender 작업장

현재 게임 적용 부품은 `public/assets/workshop/workshop-kit-v3.glb`다. 코드에서 모델을 복제해 사용하며 로봇팔 관절·집게·운반 로봇의 바퀴와 포크는 따로 움직인다.

- `workshop-kit-v3.blend`: 개별 부품 편집 원본. v1·v2는 이전 제작 단계 보관용이다.
- `workshop-expanded-v3.blend`: 게임과 같은 배치를 조립한 전체 창고 확인 파일. v2는 이전 배치 보관용이다.
- `workshop-overview.png`: 실제 모델 조감도. 게임과 조명·텍스처 표현은 다르다.
- `workshop-scene-v3.glb`: 전체 배치 확인용 내보내기. 게임이 직접 사용하는 파일은 아니다.

## 반영 내용

앞쪽 건축과 충돌 바닥을 12m 확장했다. 뒤쪽 비축 랙은 유지하고, 앞쪽에 입고 검사·정비 수리·포장 출고 준비 셀을 배치했다. 작업대 모서리는 실제 형상으로 둥글게 만들었다. 정비 셀에는 컨베이어 통과 구멍이 있다.

운반 로봇은 실제 충돌 상자를 피해 경로를 찾는다. 상자는 같은 물체를 보관함 → 포크 → 로봇팔 → 벨트 → 받침 → 출고 운반 로봇 → 대기 팔레트로 이동시킨다. 플레이어가 가져간 상자를 복제하거나 기계가 다시 회수하지 않는다.

## 실행과 복원

- 일반 확인: `/?preview=warehouse&view=automation`
- 전체 조감 시점: `/?preview=warehouse&view=overview`
- 이전 스마트 창고 배치: `/?preview=warehouse&workshop=old`
- 원본 창고 배치: `/?preview=warehouse&wh=old`

확장 전 코드 ZIP과 변경 패치는 이 작업의 로컬 시각화 폴더 `warehouse-before-workshop-20261029`에 보관되어 있다. 확장 전 기준 커밋은 `77c1787`이다. 원본 `exports/warehouse_*.glb`는 수정하지 않았다.

## 검증

`node scripts/check-modular-warehouse.mjs` / `node scripts/check-modular-warehouse.mjs --old` / `node scripts/check-cargo-airship.mjs` / `npm run build`

통로 폭, 실제 로봇 모델과 정적 장애물 겹침, 출고 대기 팔레트까지의 운반, 물품 분류, 집기 후 180초 동안 복제·회수 없음, 이전 배치 복원을 확인한다.

검수·수리 벨트의 후속 처리(`node scripts/check-repair-transport.mjs`): 정상 물품은 크기를 줄이거나 숨기지 않고 볼 롤러 대기대 3칸에 보관한다. 재활용품은 밀폐실에 완전히 들어간 뒤 셔터를 닫고 처리하며, 금속은 배출구에서 팔레트로 이동한다. 같은 벨트는 앞 물품의 처리가 끝날 때까지 기다린다. 개발 서버 `/?preview=warehouse&view=repair-demo`에서 실제 검수 장비 두 대의 흐름을 재현할 수 있다.

## 남은 점검

확장된 도크에 맞춰 `src/mars-trip.js`의 수송선 탑승 범위와 바닥 표식 좌표를 옮겨야 한다. 현재 탑승 범위는 확장 전 위치다. 전체 임무를 끝까지 하는 실제 플레이 검증과 저사양 노트북의 장시간 성능 확인도 남아 있다.
