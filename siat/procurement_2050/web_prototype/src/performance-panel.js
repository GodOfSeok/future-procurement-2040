// Dev-only reproducible CPU + GPU throughput comparisons. No production HUD.
// readPixels intentionally waits for the GPU; these are throughput timings, NOT rAF FPS.
export function installPerformancePanel({ run, sample }) {
  const panel = document.createElement('section');
  panel.id = 'performance-panel';
  panel.style.cssText = 'position:fixed;z-index:10000;right:12px;bottom:12px;width:min(590px,90vw);max-height:55vh;overflow:auto;background:#101b25f5;color:#eaf1f5;padding:16px;font:13px/1.5 monospace;border:1px solid #789;border-radius:8px;';
  const title = document.createElement('strong'); title.textContent = '개발용 성능 비교 · GPU 완료까지 대기'; panel.append(title);
  const text = document.createElement('p'); text.textContent = '동일 시점 / 배율 1.5 고정 / 준비 12프레임 + 측정 90프레임. FPS는 GPU 동기화 처리량 환산값이며 실제 플레이 FPS와 다릅니다.'; panel.append(text);
  const button = document.createElement('button'); button.textContent = '비교 측정 시작'; button.style.cssText = 'padding:8px 16px;cursor:pointer'; panel.append(button);
  const live = document.createElement('button'); live.textContent = '실제 180프레임 측정'; live.style.cssText = 'padding:8px;margin-left:8px;cursor:pointer'; panel.append(live);
  const result = document.createElement('pre'); result.style.cssText = 'white-space:pre-wrap;user-select:text'; result.textContent = '대기'; panel.append(result);
  button.onclick = async () => {
    button.disabled = live.disabled = true; result.textContent = '측정 중…';
    try { result.textContent = JSON.stringify(await run(), null, 2); }
    catch (error) { result.textContent = `측정 실패: ${error.message}`; }
    finally { button.disabled = live.disabled = false; }
  };
  live.onclick = async () => {
    button.disabled = live.disabled = true; result.textContent = '실제 프레임 수집 중…';
    try { result.textContent = JSON.stringify(await sample(), null, 2); }
    catch (error) { result.textContent = error.message; }
    finally { button.disabled = live.disabled = false; }
  };
  document.body.append(panel);
}
