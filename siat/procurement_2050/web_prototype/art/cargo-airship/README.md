# 자율 화물 수송선 1차 모델

Blender 5.2.2에서 로컬 스크립트로 제작했다. 이미지 생성 서비스와 MCP 플러그인은 사용하지 않았다.

- 편집 원본: `cargo-airship-v1.blend`.
- 제작 스크립트: `../../scripts/build-cargo-airship.py`. 드론 제작 스크립트의 모델링 함수만 재사용한다.
- 게임 파일: `../../public/assets/vehicles/cargo-airship-v1.glb`.
- 게임 모듈: `src/cargo-airship.js`. 창고 입출고 수송선 모두 같은 모델을 사용하며, 안내등 색과 하역판·프로펠러 상태는 기체마다 독립적이다.
- `CARGO_RAMP`: 후방 바닥 경첩. 기본 GLB는 수평, 게임에서는 X축 회전으로 개폐한다.
- `SHIP_ROTOR_0`~`SHIP_ROTOR_3`: 독립 회전 프로펠러. 정지 부품은 재질별로 병합했다.
- 수송선 안쪽은 바닥·벽·천장이 있는 빈 화물실이다. 장식용 화물 복제본은 포함하지 않았다.
- `cargo-airship-render.png`: 실제 Blender 렌더. `cargo-airship-game.png`: 브라우저 실시간 화면.
- 개발 서버 `/airship-review.html`에서 확대·회전·하역판 개폐를 확인할 수 있다. 이 페이지는 배포 진입점이 아니다.
- 확인 명령: `node scripts/check-cargo-airship.mjs`, `npm run build`.

스크립트를 재실행하면 같은 이름의 원본과 GLB를 덮어쓴다. 수동 편집한 원본은 다른 이름으로 보관한 뒤 실행한다.
