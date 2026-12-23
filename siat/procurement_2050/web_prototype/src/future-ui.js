import './future-ui.css';

// 메뉴는 원래 픽셀·크림색을 기본으로 쓴다. 남색 실험안은 ?ui=future로 비교한다.
export const futureUI = new URLSearchParams(location.search).get('ui') === 'future';
document.body.classList.toggle('future-ui', futureUI);
if (futureUI) {
  const paths = {
    book: '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1Z"/><path d="M12 6v15"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
    arrow: '<path d="m5 12 7-7 7 7m-7-7v16"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
  };
  for (const [key, path] of Object.entries(paths)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#54e4f5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
    document.body.style.setProperty(`--px-${key}`, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  for (const parent of document.querySelectorAll('.intro-inner')) {
    const brand = document.createElement('div');
    brand.className = 'pps-brand';
    const image = document.createElement('img');
    image.src = `${import.meta.env.BASE_URL}branding/pps-signature.png`;
    image.alt = '조달청'; image.width = 156; image.height = 48;
    brand.append(image);
    const label = document.createElement('span');
    label.textContent = '2040 · 미래의 조달청 업무';
    brand.append(label); parent.prepend(brand);
  }
}
