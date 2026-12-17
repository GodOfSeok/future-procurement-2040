// 인게임 미니게임 자리에 3D 버전(public/minigame3d = koo/minigame-3d 빌드)을 끼워 넣는다.
// 규칙·점수 흐름은 기존 그대로: 3D 게임이 끝나면 postMessage로 실력(0~1)을 알려 주고,
// 기존 mountMini가 이어서 '마지막 판단' 질문과 100점 계산을 한다. 주소에 ?mini=2d 를 붙이면 예전 2D 게임으로 돌아간다.
// 갱신: koo/minigame-3d 에서 `npm run build` 후 dist/ 를 public/minigame3d/ 로 복사(현장 사진은 jpg로 줄여 둠).

const MAP = { facility: 'documents', support: 'budget', stock: 'crane', property: 'matching', market: 'audit', innovation: 'merge', vrcheck: 'delivery' };

function frame(id) {
  const f = document.createElement('iframe');
  f.src = new URL(`minigame3d/index.html?game=${id}&embed=1`, document.baseURI).href;
  f.title = '3D 미니게임';
  f.allow = 'fullscreen';
  f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#030816;display:block';
  f.addEventListener('load', () => f.contentWindow?.focus());
  return f;
}

// parent 안에 3D 게임을 띄우고, 끝나면 onEnd({skill, score, win, note}). 반환값은 정리 함수
function mount3d(parent, id, onEnd) {
  const f = frame(id);
  // Mount at document level so modal transforms and aspect-ratio limits cannot shrink the game.
  const screen = document.createElement('div');
  screen.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#030816;overflow:hidden';
  f.style.height = 'calc(100% - 48px)';
  const exit = document.createElement('button');
  exit.type = 'button';
  exit.textContent = '← 임무 선택으로 돌아가기';
  exit.style.cssText = 'position:absolute;bottom:0;left:0;width:100%;height:48px;border:0;border-top:1px solid #39849a;background:#091c2e;color:white;font:700 17px sans-serif;cursor:pointer';
  const oldOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  window.__miniFull = true; // 본관 3D는 게임에 가려져 있으니 main.js의 tick이 그리기를 쉰다(렉 완화)
  screen.append(f, exit);
  document.body.appendChild(screen);
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('message', onMsg);
    screen.remove();
    document.body.style.overflow = oldOverflow;
    window.__miniFull = false;
  };
  exit.onclick = () => {
    const hub = document.querySelector('button[data-action="hub"]');
    dispose();
    hub?.click();
  };
  const onMsg = (e) => {
    if (e.source !== f.contentWindow || e.data?.type !== 'mini3d-end') return;
    dispose();
    onEnd(e.data);
  };
  window.addEventListener('message', onMsg);
  return dispose;
}

// 임무 2~8 클래식 미니게임을 3D로 바꾼 사본을 돌려준다(원본 def의 설명·판단 질문은 그대로)
export function withMini3d(arcade) {
  const out = {};
  for (const [mid, def] of Object.entries(arcade)) {
    const gid = MAP[mid];
    out[mid] = !gid ? def : {
      ...def,
      make(stage, P, api) {
        api.cleanup(mount3d(stage, gid, (r) => {
          let skill = r.skill;
          if (gid === 'delivery') { // 납품 비행: VR 검수 점수가 조금 반영된다(원본 delivery.js와 같은 식)
            const a = Math.max(0, Math.min(1, def.inspectSkill ?? 0.8));
            skill = (a + r.skill * (0.9 + 0.1 * a)) / 2;
          }
          api.finish(skill, r.note || '');
        }));
      },
    };
  }
  return out;
}

// 임무 1 입찰 심사: createPurchaseGame과 같은 모양({ body, project, onComplete })으로 3D 버전을 돌린다
export function createPurchase3d({ body, onComplete }) {
  let off = null;
  const stop = () => { off?.(); off = null; };
  const start = () => {
    stop();
    body.style.width = '100%';
    body.innerHTML = '<div class="mg-ingame" style="width:100%"><div style="position:relative;width:min(100%,calc((100vh - 250px) * 1.6));aspect-ratio:8/5;margin:0 auto;border:1px solid rgba(63,230,255,.22);border-radius:14px;overflow:hidden" id="p3-stage"></div></div>';
    off = mount3d(body.querySelector('#p3-stage'), 'bidding', (r) => {
      stop();
      onComplete?.(Math.round(Math.max(0, Math.min(100, r.score))), r.note || '');
    });
  };
  return { start, stop, get state() { return null; } };
}
