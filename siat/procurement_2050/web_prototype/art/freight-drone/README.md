# 운반 드론 1차 모델

- 제작 프로그램: Blender 5.2.2. 별도 MCP 플러그인이나 외부 생성 서비스 없이 로컬 Python으로 제작.
- 편집 원본: `freight-drone-v1.blend`.
- 재생성 스크립트: `../../scripts/build-freight-drone.py`. 기존 편집 원본을 덮어쓰므로 수동 편집했다면 먼저 다른 이름으로 보관할 것.
- 게임 파일: `../../public/assets/vehicles/freight-drone-v1.glb` (약 0.9 MB).
- 게임 연결: `src/whdock.js`의 입출고 운반 드론. 수송선과 카페 드론은 이번 교체 대상이 아님.
- `ROTOR_0`~`ROTOR_3`은 따로 회전하며 나머지는 재질별로 합침. 총 삼각형 37,728개.
- 렌더의 회색 화물함은 확인용 소품이며 GLB에는 포함하지 않음. 창고에서는 기존 실제 상자를 운반.
- 개발 서버에서 `/drone-review.html`을 열면 게임과 같은 GLB를 확대·회전해 볼 수 있음. 이 확인 페이지는 배포 빌드의 진입점이 아님.

`freight-drone-render.png`는 실제 Blender 렌더, `freight-drone-game.png`는 브라우저 실시간 렌더 화면이다. AI 이미지 시안과 동일한 완성도를 의미하지 않는다.
