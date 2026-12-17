import { W, H, rr, txt, clamp, rand, sfx } from './core.js';

// 임무 4 · 원자재 비축 — 드럼통 크레인 쌓기
// 크레인에 매달린 드럼통이 시계추처럼 흔들린다. 눌러서 던지면 포물선(휘어서)으로 날아가 쌓인다. 정해진 시간 안에 목표 개수까지 쌓는다.
// 공중에 떠 있는 ⏱ 보너스를 날아가는 드럼통으로 건드리면 시간이 늘어난다.
const MATS = [['알루미늄', '#aab8c2'], ['구리', '#c8743a'], ['니켈', '#6f9a88'], ['주석', '#9a9ab4'], ['아연', '#6f87aa'], ['요소수 원료', '#4f9fd0']];
const GROUND = 468, DW = 80, DH = 84, STEP = 78;

export default {
  id: 'stack',
  title: '드럼통 비축 크레인',
  mission: '4 · 원자재 비축',
  ref: '추억의 쌓기 게임 (펭귄 쌓기) · 크레인 게임',
  goal: '제한 시간 안에 원자재 드럼통을 최대한 많이 쌓아 비축 창고를 채우세요. 한 번이라도 떨어뜨리면 끝이니 신중하게! 공중의 ⏱ 보너스를 맞히면 시간이 늘어나요!',
  story: '위기에 대비해 원자재를 드럼통째로 쌓아 두는 날이에요. 크레인에 매달린 드럼통을 던져 쌓아 주세요. 드럼통은 계속 나오지만 시간이 한정돼 있으니 서둘러요!',
  how: '드럼통이 크레인에 매달려 좌우로 흔들려요. 화면을 클릭(또는 Space)하면 흔들리던 방향으로 휘어져 날아가 떨어져요. 아래 드럼통 위에 걸치게 떨어뜨리면 쌓여요. 빗나가 떨어뜨리면 기회(❤)가 하나 줄고, 기회는 기본 1번이에요(끝나면 [다시 하기]). 날아가는 도중 ⏱를 건드리면 +5초!',
  link: '조달청은 알루미늄 · 구리 · 니켈 · 요소수 원료 같은 원자재를 미리 비축해 두었다가 위기 때 풀어요. 정해진 시간 안에 빠르고 안전하게 쌓아 두는 일이에요.',
  scoreInfo: '실력 50점 = 쌓은 드럼통 ÷ 만점 기준 개수(넘으면 만점). 드럼통은 무한이고, 시간(1분)이 끝나거나 기회를 모두 잃으면 그 점수로 끝나고, [다시 하기]로 바로 다시 할 수 있어요.',
  learn: '비축은 한꺼번에 많이 쌓는 것보다 흔들리지 않게 균형을 맞추며, 정해진 기한 안에 꾸준히 쌓는 것이 중요해요.',
  params: [
    { key: 'goal', label: '만점 기준 드럼통 수(넘게 쌓으면 만점)', value: 15, min: 4, max: 40, step: 1 },
    { key: 'lives', label: '기회(❤) 수', value: 1, min: 1, max: 6, step: 1 },
    { key: 'time', label: '제한 시간(초)', value: 60, min: 20, max: 300, step: 5 },
    { key: 'tol', label: '걸치기 허용 폭(드럼통 폭 대비 %)', value: 80, min: 40, max: 120, step: 5 },
    { key: 'bonus', label: '⏱ 보너스 시간(초)', value: 5, min: 1, max: 15, step: 1 },
  ],
  judge: {
    q: '위기 때문에 구리 가격이 오르고 있어요. 비축 창고의 구리 재고를 지금 풀어 시장을 안정시킬까요?',
    options: [
      { label: '재고와 가격 추이를 확인한 뒤, 필요한 만큼만 나눠서 푼다', pts: 50, note: '정답이에요. 비축은 근거를 보고 필요한 만큼만 풀어야 해요.' },
      { label: '불안하니 한꺼번에 전부 푼다', pts: 10, note: '다 풀면 정말 필요한 때 쓸 재고가 없어요.' },
      { label: '가격이 더 오를 때까지 기다린다', pts: 25, note: '기다리다 시장이 더 흔들릴 수 있어요. 기준을 정해 판단해야 해요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const PIV = { x: W / 2, y: -50 }, L = 150;
    const tolPx = (DW * P.tol) / 100;
    let stack = [], proj = null, junk = [], clocks = [], tLeft = P.time, lives = P.lives, t = 0, mat = 0, cam = 0, msg = '', msgT = 0, nextDrum = 0, clockT = 2.5;
    const topY = () => GROUND - stack.length * STEP; // 맨 위 드럼통 윗면(월드)
    const topX = () => (stack.length ? stack[stack.length - 1].x : W / 2);
    const amp = () => Math.min(1.05, 0.62 + stack.length * 0.03);
    const omega = () => 1.5 + stack.length * 0.07;
    const swing = () => { const th = amp() * Math.sin(t * omega()); return { th, thd: amp() * omega() * Math.cos(t * omega()) }; };
    const hang = () => { const { th } = swing(); return { x: PIV.x + L * Math.sin(th), y: PIV.y + L * Math.cos(th) }; };

    const launchV = () => { const { th, thd } = swing(); return { vx: L * thd * Math.cos(th) * 0.7, vy: -L * thd * Math.sin(th) * 0.3 }; };
    function release() {
      if (api.over || proj || nextDrum > 0) return;
      const h = hang();
      proj = { x: h.x, y: h.y + 4, py: h.y + 4, ...launchV(), mat, rot: 0 };
      sfx.tick();
    }
    api.on(c, 'pointerdown', release);
    api.on(window, 'keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } });

    function lose(why) {
      lives -= 1; msg = `${why} 기회 −1 (남은 ❤ ${Math.max(0, lives)})`; msgT = 1.1; sfx.bad();
      if (lives <= 0) api.finish(skill(), `기회를 모두 썼어요 · ${stack.length}개 비축`);
    }
    const skill = () => clamp(stack.length / P.goal, 0, 1);
    function land() {
      const dx = proj.x - topX();
      const ok = stack.length === 0 ? Math.abs(proj.x - W / 2) < 230 : Math.abs(dx) <= tolPx;
      if (ok) {
        const perfect = stack.length > 0 && Math.abs(dx) < 8;
        stack.push({ x: perfect ? topX() : proj.x, mat: proj.mat });
        sfx[perfect ? 'win' : 'good']();
        if (perfect) { tLeft += 1; msg = '완벽! +1초'; msgT = 0.7; }
        if (stack.length === P.goal) { msg = `만점 기준 ${P.goal}개 달성! 더 쌓아 보세요`; msgT = 1.6; }
      } else {
        junk.push({ ...proj, vx: proj.vx + (dx > 0 ? 120 : -120), spin: dx > 0 ? 3 : -3 });
        lose('빗나갔어요!');
      }
      proj = null; mat = (mat + 1) % MATS.length; nextDrum = 0.35;
    }

    api.loop((dt) => {
      t += dt; msgT = Math.max(0, msgT - dt); nextDrum = Math.max(0, nextDrum - dt);
      tLeft -= dt;
      if (tLeft <= 0) { api.finish(skill(), `시간 종료 · ${stack.length}개 비축`); return; }
      const targetCam = Math.max(0, stack.length * STEP - 190);
      cam += (targetCam - cam) * Math.min(1, dt * 4);
      clockT -= dt;
      if (clockT <= 0 && clocks.length < 2) {
        clockT = rand(2.5, 4);
        // 보너스는 병(탑) 가운데 근처에 우선 나오고, 아주 가끔(20%)만 멀리 나온다
        const far = Math.random() < 0.2;
        const cx = far ? rand(150, W - 150) : W / 2 + rand(-110, 110);
        clocks.push({ x: cx, y: topY() - (far ? rand(150, 260) : rand(120, 190)), life: 8 });
      }
      for (const k of clocks) k.life -= dt;
      clocks = clocks.filter((k) => k.life > 0);
      if (proj) {
        proj.py = proj.y;
        proj.vy += 1050 * dt; proj.x += proj.vx * dt; proj.y += proj.vy * dt; proj.rot += proj.vx * dt * 0.004;
        const wy = proj.y; // 화면 y (월드 = 화면 − cam)
        for (let i = clocks.length - 1; i >= 0; i--) {
          const k = clocks[i];
          if (Math.hypot(proj.x - k.x, (wy - cam * 0) - (k.y + cam)) < 56) { clocks.splice(i, 1); tLeft += P.bonus; msg = `⏱ +${P.bonus}초!`; msgT = 1; sfx.win(); }
        }
        if (proj.x < -60 || proj.x > W + 60) { junk.push(proj); proj = null; lose('밖으로 날아갔어요!'); mat = (mat + 1) % MATS.length; nextDrum = 0.35; }
        else if (proj.vy > 0 && proj.py + DH / 2 - cam < topY() + 6 && proj.y + DH / 2 - cam >= topY() + 6) { land(); }
        else if (proj.y - cam > GROUND + 40) { junk.push(proj); proj = null; lose('빗나갔어요!'); mat = (mat + 1) % MATS.length; nextDrum = 0.35; }
      }
      for (const j of junk) { j.vy += 1050 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.rot += (j.spin ?? 2) * dt; }
      junk = junk.filter((j) => j.y < GROUND + cam + 200);
      api.hud(`쌓은 드럼통 ${stack.length}개 (만점 기준 ${P.goal}) · 기회 ${'❤'.repeat(Math.max(0, lives))} · 남은 시간 ${Math.max(0, tLeft).toFixed(1)}초`);
    }, () => {
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1b2a44'); bg.addColorStop(1, '#2d3f5e');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // 창고 선반 실루엣
      g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 20; x < W; x += 160) { g.fillRect(x, 120 + cam * 0.3 % 40, 8, 340); g.fillRect(x, 190, 140, 6); g.fillRect(x, 300, 140, 6); }
      g.fillStyle = '#3b4a63'; g.fillRect(0, GROUND + cam, W, H); g.fillStyle = '#f2c230'; for (let x = 0; x < W; x += 60) g.fillRect(x, GROUND + cam + 6, 30, 5);
      const drum = (x, y, m, rot = 0, big = true) => {
        const M = MATS[m]; g.save(); g.translate(x, y); g.rotate(rot);
        g.fillStyle = M[1]; rr(g, -DW / 2, -DH / 2, DW, DH, 10); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-DW / 2 + 6, -DH / 2 + 3, 10, DH - 6);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-DW / 2, -DH / 2 + 12, DW, 5); g.fillRect(-DW / 2, DH / 2 - 17, DW, 5);
        g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; rr(g, -DW / 2, -DH / 2, DW, DH, 10); g.stroke();
        g.fillStyle = '#fbfaf0'; rr(g, -DW / 2 + 5, -12, DW - 10, 28, 4); g.fill();
        txt(g, M[0], 0, 3, M[0].length > 4 ? 12 : 17, '#1d2630', 'center', 900);
        g.restore();
      };
      stack.forEach((d, i) => drum(d.x, GROUND - i * STEP - DH / 2 + cam, d.mat));
      for (const j of junk) drum(j.x, j.y, j.mat, j.rot);
      // 보너스 시계
      for (const k of clocks) {
        const bob = Math.sin(t * 4 + k.x) * 4;
        g.fillStyle = 'rgba(255,230,120,0.25)'; g.beginPath(); g.arc(k.x, k.y + cam + bob, 34, 0, 6.28); g.fill();
        g.font = '38px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText('⏱', k.x, k.y + cam + bob);
        txt(g, `+${P.bonus}초`, k.x, k.y + cam + bob + 34, 13, '#ffe27a');
      }
      // 크레인
      const h = hang();
      g.fillStyle = '#e0a82e'; g.fillRect(PIV.x - 90, 0, 180, 14); g.fillStyle = '#b8801a'; g.fillRect(PIV.x - 12, 0, 24, 24);
      if (!proj) {
        g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(PIV.x, 18); g.lineTo(h.x, h.y - DH / 2 + 4); g.stroke();
        if (nextDrum <= 0) drum(h.x, h.y + 4, mat, -swing().th * 0.4);
        // 조준 보조선(점선): 지금 놓으면 가는 방향
        g.setLineDash([6, 8]); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.beginPath();
        let px = h.x, py = h.y, { vx, vy } = launchV();
        g.moveTo(px, py + 4);
        for (let i = 0; i < 24; i++) { vy += 1050 * 0.04; px += vx * 0.04; py += vy * 0.04; g.lineTo(px, py); }
        g.stroke(); g.setLineDash([]);
      } else drum(proj.x, proj.y, proj.mat, proj.rot);
      if (msgT > 0) txt(g, msg, W / 2, 130, 30, '#fff7a8');
      if (tLeft < 10) { g.fillStyle = `rgba(255,50,50,${0.12 + 0.1 * Math.sin(t * 8)})`; g.fillRect(0, 0, W, H); }
    });
  },
};
