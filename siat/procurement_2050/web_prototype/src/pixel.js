// 픽셀 아트 아이콘과 테두리. 그림은 문자 격자로 직접 찍고(한 글자 = 한 픽셀), SVG로 바꿔 CSS 변수 --px-<이름>에 넣는다.
// '.'은 투명. 나머지 글자는 각 그림의 팔레트에서 색을 찾는다. SVG라 크기를 키워도 계단이 또렷하다(crispEdges).

const INK = { k: '#14202b', K: '#2b3d4d', w: '#ffffff', W: '#dfe9ef', c: '#3fe6ff', C: '#0f8fb0', b: '#1b5f86', o: '#ff9a2e', O: '#d96a12', r: '#ff5a5a', R: '#b8323a', l: '#c9f8ff', g: '#4dffa6', G: '#16a866', y: '#ffd84a', Y: '#d9a40f', p: '#a98bff' };

export const ART = {
  // 나르미 얼굴(16×16): 흰 머리 · 고글 · 주황 부리 · 빨간 스카프
  narmi: [
    '.....kkkkkk.....',
    '...kkwwwwwwkk...',
    '..kwwwwwwwwwWk..',
    '.kwwwwwwwwwwwWk.',
    '.kKKKKKKKKKKKKk.',
    'kKlllllKKlllllKk',
    'kKllkklKKlkkllKk',
    'kKllkklKKlkkllKk',
    '.kKKKKKooKKKKKk.',
    '.kwwwwooooWwwWk.',
    '.kwwwwwOOwwwwWk.',
    '..krrrrrrrrrRk..',
    '...kRrrrrrrrk...',
    '...kwwwwwwwWk...',
    '....kkwwwWkk....',
    '......kkkk......',
  ],
  // 정보(12×12)
  info: [
    '...kkkkkk...',
    '.kkccccccKk.',
    '.kcccwwcccK.',
    'kccccwwccccK',
    'kcccccccccCK',
    'kcccwwwcccCK',
    'kccccwwcccCK',
    'kccccwwcccCK',
    'kcccwwwwccCK',
    '.kcccccccCK.',
    '.kKCCCCCCKk.',
    '...kkkkkk...',
  ],
  // 책(조달청 알아보기, 12×12)
  book: [
    '............',
    '.kkkk..kkkk.',
    'kwwwwkkwwwwk',
    'kwKKwkkwKKwk',
    'kwwwwkkwwwwk',
    'kwKKwkkwKKwk',
    'kwwwwkkwwwwk',
    'kwKKwkkwKKwk',
    'kwwwwkkwwwwk',
    'kbbbbkkbbbbk',
    '.kkkkkkkkkk.',
    '............',
  ],
  // 길안내 화살표(12×12, 위쪽)
  arrow: [
    '.....kk.....',
    '....kyyk....',
    '...kyyyyk...',
    '..kyyyyyyk..',
    '.kyyyyyyyyk.',
    'kyyyyyyyyyyk',
    'kkkkyyyykkkk',
    '...kyyyyk...',
    '...kyyyyk...',
    '...kYYYYk...',
    '...kYYYYk...',
    '...kkkkkk...',
  ],
  // 완료 체크(10×10)
  check: [
    '..........',
    '........kk',
    '.......kgk',
    '......kggk',
    'kk...kggk.',
    'kgk.kggk..',
    'kggkggk...',
    '.kgggk....',
    '..kGk.....',
    '...k......',
  ],
  // 별(퀘스트 · 승인, 11×11)
  star: [
    '.....k.....',
    '....kyk....',
    '....kyk....',
    'kkkkyyykkkk',
    'kyyyyyyyyyk',
    '.kyyyyyyyk.',
    '..kyyyyyk..',
    '..kyyYyyk..',
    '.kyYk.kYyk.',
    '.kYk...kYk.',
    '.kk.....kk.',
  ],
  // 닫기(10×10)
  close: [
    'kk......kk',
    'kwk....kwk',
    '.kwk..kwk.',
    '..kwkkwk..',
    '...kwwk...',
    '...kwwk...',
    '..kwkkwk..',
    '.kwk..kwk.',
    'kwk....kwk',
    'kk......kk',
  ],
  // 손가락(조작 가능한 장치, 12×12)
  hand: [
    '....kk......',
    '...kwwk.....',
    '...kwwk.....',
    '...kwwkkkk..',
    '...kwwkwwkk.',
    '.kkkwwkwwkwk',
    'kwwkwwwwwwwk',
    'kwwwwwwwwwwk',
    '.kwwwwwwwwWk',
    '..kwwwwwwWk.',
    '...kwwwwWk..',
    '....kkkkk...',
  ],
};

export function pixelSvg(rows, palette = INK) {
  const h = rows.length, w = rows[0].length;
  let rects = '';
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`pixel row ${y} has ${row.length} px, expected ${w}`);
    for (let x = 0; x < w; ) {
      const ch = row[x];
      let run = 1;
      while (x + run < w && row[x + run] === ch) run++;
      if (ch !== '.') rects += `<rect x="${x}" y="${y}" width="${run}" height="1" fill="${palette[ch] ?? '#f0f'}"/>`;
      x += run;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
}

export const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

// 계단 모서리 픽셀 테두리(9-slice용 12×12). edge = 바깥선, fill = 안쪽, hi = 위·왼쪽 밝은 선, lo = 아래·오른쪽 그림자
export function frameSvg({ edge, fill, hi, lo }) {
  const rows = [
    '...eeeeee...',
    '.eehhhhhhee.',
    '.ehffffffle.',
    'ehffffffffle',
    'ehffffffffle',
    'ehffffffffle',
    'ehffffffffle',
    'ehffffffffle',
    'ehffffffffle',
    '.ehffffffle.',
    '.eellllllee.',
    '...eeeeee...',
  ];
  return pixelSvg(rows, { e: edge, f: fill, h: hi, l: lo });
}

export const FRAMES = {
  paper: { edge: '#1d2b3a', fill: '#fff8ea', hi: '#ffffff', lo: '#e6d6b2' },
  ink: { edge: '#f4f4f4', fill: '#101018', hi: '#101018', lo: '#101018' },
  neon: { edge: '#3fe6ff', fill: 'rgba(6, 18, 36, 0.9)', hi: '#a8f5ff', lo: '#16607d' },
  key: { edge: '#1d2b3a', fill: '#ffffff', hi: '#ffffff', lo: '#c9d3db' },
};

// 아이콘(--px-narmi 등)과 테두리(--pxf-paper 등)를 CSS 변수로 등록한다
export function installPixelArt(root = document.documentElement) {
  for (const [name, rows] of Object.entries(ART)) root.style.setProperty(`--px-${name}`, svgUrl(pixelSvg(rows)));
  for (const [name, f] of Object.entries(FRAMES)) root.style.setProperty(`--pxf-${name}`, svgUrl(frameSvg(f)));
}
