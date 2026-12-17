// 공모전 제출용 오프라인 빌드: 압축을 풀고 index.html을 더블클릭(file://)하면 인터넷 없이 실행되는 폴더를 만든다.
//
// 왜 따로 필요한가: 브라우저는 file:// 페이지에서 module 스크립트 파일, fetch(GLB 모델), 글꼴 파일,
// crossOrigin 이미지(WebGL 텍스처)를 막는다. 그래서
//   1) JS · CSS를 index.html 안에 넣고(CSS의 글꼴 · 그림은 data URI로),
//   2) GLB · 글꼴 · 그림을 offline-data.js(일반 <script>는 file://에서도 읽힌다)에 base64로 담고,
//   3) 작은 shim이 fetch · XMLHttpRequest · <img>.src · FontFace 요청을 그 데이터로 돌려준다.
// 게임 코드는 바꾸지 않는다. http(s)로 열면 shim은 아무것도 하지 않는다.
//
// 3D 미니게임(public/minigame3d)은 koo/minigame-3d 원본을 한 덩어리(JS 한 파일)로 다시 빌드해 넣는다.
// 그림 · 모델 · 글꼴은 public/minigame3d에 들어 있는 것을 그대로 쓴다.
//
// 사용: npm run build:offline            → dist-offline/
//       npm run build:offline -- --zip "AI게임_실행파일_작품명_팀명.zip"  → dist-submission/에 ZIP으로도 묶는다
// 확인: file://을 열 수 없는 환경에서는 npx vite preview --outDir dist-offline 으로 띄우고
//       콘솔에서 localStorage.__offlineTest = '1' 후 새로고침하면 file://과 같은 경로(데이터 응답)로 돈다

import { build } from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kooMini = path.resolve(app, '../../../koo/minigame-3d');
const out = path.join(app, 'dist-offline');
const miniTmp = path.join(app, 'node_modules/.offline-minigame3d');
const threeDir = path.join(app, 'node_modules/three');

const EMBED = /\.(glb|gltf|bin|png|jpe?g|webp|gif|svg|woff2?|ttf|otf|json|mp3|ogg|wav|hdr|ktx2)$/i;
const FETCH_ONLY = /\.(glb|gltf|bin|woff2?|ttf|otf|json|hdr|ktx2|mp3|ogg|wav)$/i; // <img>로 쓰지 않으니 파일은 지운다
const MIME = { glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', hdr: 'application/octet-stream', ktx2: 'image/ktx2' };
const mimeOf = (file) => MIME[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream';

// file://에서만 동작한다. 요청 주소가 이 html 폴더 안의 담아 둔 파일이면 그 데이터로 응답한다.
// 시험용: http로 띄운 dist-offline에서 localStorage.__offlineTest = '1'이면 file://처럼 데이터로 응답한다
const SHIM = `(() => {
  let test = false; try { test = localStorage.getItem('__offlineTest') === '1'; } catch {}
  if (location.protocol !== 'file:' && !test) return;
  const files = () => window.__OFFLINE_FILES || {};
  const base = new URL('.', document.baseURI);
  const keyOf = (u) => {
    try {
      const x = new URL(String(u), document.baseURI);
      if (x.protocol !== base.protocol || x.host !== base.host || !x.pathname.startsWith(base.pathname)) return null;
      const k = decodeURIComponent(x.pathname.slice(base.pathname.length));
      return files()[k] ? k : null;
    } catch { return null; }
  };
  const bytes = new Map(), blobs = new Map();
  const mime = (k) => files()[k][0];
  const data = (k) => {
    if (!bytes.has(k)) { const s = atob(files()[k][1]); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); bytes.set(k, b); }
    return bytes.get(k);
  };
  const blobUrl = (k) => { if (!blobs.has(k)) blobs.set(k, URL.createObjectURL(new Blob([data(k)], { type: mime(k) }))); return blobs.get(k); };
  const fetch0 = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const k = keyOf(typeof input === 'string' || input instanceof URL ? input : input?.url);
    if (!k) return fetch0(input, init);
    const b = data(k);
    return Promise.resolve(new Response(b.slice(), { status: 200, headers: { 'Content-Type': mime(k), 'Content-Length': String(b.length) } }));
  };
  const open0 = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { const k = keyOf(url); return open0.call(this, method, k ? blobUrl(k) : url, ...rest); };
  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { const k = keyOf(v); src.set.call(this, k ? blobUrl(k) : v); } });
  const FontFace0 = window.FontFace;
  if (FontFace0) {
    const Patched = function (family, source, descriptors) {
      if (typeof source === 'string') { const m = source.match(/url\\((['"]?)([^'")]+)\\1\\)/); const k = m && keyOf(m[2]); if (k) source = data(k).slice().buffer; }
      return new FontFace0(family, source, descriptors);
    };
    Patched.prototype = FontFace0.prototype;
    window.FontFace = Patched;
  }
})();`;

async function walk(dir, rel = '') {
  const list = [];
  for (const e of await fs.readdir(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) list.push(...await walk(dir, r)); else list.push(r);
  }
  return list;
}

const dataUri = async (file) => `data:${mimeOf(file)};base64,${(await fs.readFile(file)).toString('base64')}`;

// <script>와 HTML 파서가 섞이지 않게: 스크립트 안의 "</script"와 "<!--"를 끊어 둔다
const safeScript = (js) => js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

// html 한 장과 그 폴더(skip 하위 폴더 제외)를 file://용으로 바꾼다
async function packPage(dir, skip = []) {
  const htmlPath = path.join(dir, 'index.html');
  let html = await fs.readFile(htmlPath, 'utf8');
  const inlined = new Set();

  // CSS → <style>, 그 안의 url(...)은 data URI로
  for (const m of [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)]) {
    const cssPath = path.join(dir, m[1]);
    let css = await fs.readFile(cssPath, 'utf8');
    const urls = [...new Set([...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map((u) => u[2]))]
      .filter((u) => !/^(data:|https?:|#|blob:)/.test(u));
    for (const u of urls) {
      const file = path.resolve(path.dirname(cssPath), u.split(/[?#]/)[0]);
      try { css = css.split(u).join(await dataUri(file)); } catch { console.warn(`  CSS 참조를 찾지 못함: ${u}`); }
    }
    html = html.replace(m[0], () => `<style>\n${css.replace(/<\/(style)/gi, '<\\/$1')}\n</style>`);
    inlined.add(path.relative(dir, cssPath));
  }

  // module 스크립트 → 인라인. 파일이 둘 이상이면(코드 분할) file://에서 import가 막히므로 멈춘다
  const scripts = [...html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)];
  if (scripts.length !== 1) throw new Error(`${htmlPath}: module 스크립트가 ${scripts.length}개입니다(1개여야 함)`);
  const jsPath = path.join(dir, scripts[0][1]);
  // Vite는 자산 주소를 import.meta.url(= assets/index-*.js) 기준으로 만든다. html 안에 넣으면 기준이 바뀌므로 원래 위치로 고정한다
  const js = (await fs.readFile(jsPath, 'utf8'))
    .replaceAll('import.meta.url', `new URL(${JSON.stringify(scripts[0][1])}, document.baseURI).href`);
  if (/\bimport\s*\(|^import\s|\bfrom\s*["']\.\//m.test(js.replace(/\/\/.*$/gm, ''))) console.warn(`  주의: ${path.basename(jsPath)}에 import 구문이 남아 있을 수 있음`);
  html = html.replace(scripts[0][0], () =>
    `<script defer src="./offline-data.js"></script>\n<script>${SHIM}</script>\n<script type="module">\n${safeScript(js)}\n</script>`);
  inlined.add(path.relative(dir, jsPath));
  html = html.replace(/\s*<link\b[^>]*rel="modulepreload"[^>]*>/g, '');
  await fs.writeFile(htmlPath, html);

  // 나머지 파일을 offline-data.js에 담는다
  const all = (await walk(dir)).filter((r) => !skip.some((s) => r.startsWith(s)));
  const embedded = all.filter((r) => EMBED.test(r));
  let body = 'window.__OFFLINE_FILES = Object.assign(window.__OFFLINE_FILES || {}, {\n';
  for (const r of embedded) body += `${JSON.stringify(r)}: [${JSON.stringify(mimeOf(r))}, "${(await fs.readFile(path.join(dir, r))).toString('base64')}"],\n`;
  body += '});\n';
  await fs.writeFile(path.join(dir, 'offline-data.js'), body);

  // 인라인한 JS · CSS와, 데이터로만 쓰는 파일은 지운다(그림은 <img>가 직접 읽으니 남긴다)
  const remove = [...inlined, ...all.filter((r) => /\.(js|css|map)$/.test(r) && r !== 'offline-data.js'), ...embedded.filter((r) => FETCH_ONLY.test(r))];
  for (const r of new Set(remove)) await fs.rm(path.join(dir, r), { force: true });
  for (const d of [...new Set(remove.map((r) => path.dirname(r)))].sort((a, b) => b.length - a.length)) {
    if (d === '.') continue;
    try { await fs.rmdir(path.join(dir, d)); } catch { /* 비어 있지 않으면 둔다 */ }
  }
  return { embedded: embedded.length, dataMB: Buffer.byteLength(body) / 1e6 };
}

// exFAT 같은 디스크에서 macOS가 만드는 ._ 메타데이터 · .DS_Store 파일은 복사하지 않는다(복사 중 자동으로 다시 생겨 EEXIST가 난다)
const noMacMeta = (src) => !/^\._|^\.DS_Store$/.test(path.basename(src));

async function main() {
  const zipName = process.argv.includes('--zip') ? process.argv[process.argv.indexOf('--zip') + 1] : null;

  console.log('1/4 본 게임 빌드 (상대 경로)');
  await build({ root: app, configFile: path.join(app, 'vite.config.js'), base: './', logLevel: 'warn',
    build: { outDir: out, emptyOutDir: true, rolldownOptions: { output: { codeSplitting: false } } } });

  console.log('2/4 3D 미니게임을 한 덩어리로 다시 빌드 (koo/minigame-3d)');
  // publicDir는 이미 게임에 들어 있는 사본(public/minigame3d)을 가리켜 /img/... 같은 절대경로를 ./img/...로 바꾸게 하고, 복사는 하지 않는다
  await build({ root: kooMini, configFile: false, base: './', publicDir: path.join(app, 'public/minigame3d'), logLevel: 'warn',
    resolve: { alias: [{ find: /^three$/, replacement: path.join(threeDir, 'build/three.module.js') }, { find: /^three\/(.*)$/, replacement: `${threeDir}/$1` }] },
    build: { outDir: miniTmp, emptyOutDir: true, copyPublicDir: false, target: 'es2022', chunkSizeWarningLimit: 4000, rolldownOptions: { output: { codeSplitting: false } } } });
  const mini = path.join(out, 'minigame3d');
  await fs.rm(path.join(mini, 'assets'), { recursive: true, force: true });
  await fs.cp(path.join(miniTmp, 'assets'), path.join(mini, 'assets'), { recursive: true, filter: noMacMeta });
  await fs.copyFile(path.join(miniTmp, 'index.html'), path.join(mini, 'index.html'));
  await fs.rm(miniTmp, { recursive: true, force: true });
  await fs.rm(path.join(out, '_headers'), { force: true });

  console.log('3/4 file://용으로 묶기');
  const m = await packPage(mini);
  const h = await packPage(out, ['minigame3d/']);
  console.log(`  본 게임: 파일 ${h.embedded}개, 데이터 ${h.dataMB.toFixed(1)} MB / 3D 미니게임: 파일 ${m.embedded}개, 데이터 ${m.dataMB.toFixed(1)} MB`);

  await fs.writeFile(path.join(out, 'README.txt'), '﻿' + [
    '2040 조달청 체험관 — 실행 방법',
    '',
    '1. 압축을 모두 풉니다(압축 파일 안에서 바로 열면 실행되지 않습니다).',
    '2. index.html 을 더블클릭합니다. Chrome 또는 Edge 최신 버전을 권장합니다.',
    '3. 인터넷 연결 없이 실행됩니다. 처음 불러올 때 몇 초 걸릴 수 있습니다.',
    '',
    '조작: W A S D 이동 · 마우스 시점 · 클릭 또는 E 조작 · Esc 창 닫기 · I 조작법 보기',
    '',
  ].join('\r\n'));

  if (zipName) {
    console.log('4/4 ZIP 만들기');
    const top = 'procurement-2040';
    const stage = path.join(app, 'node_modules/.offline-zip');
    await fs.rm(stage, { recursive: true, force: true });
    await fs.mkdir(stage, { recursive: true });
    await fs.cp(out, path.join(stage, top), { recursive: true, filter: noMacMeta });
    const zipPath = path.resolve(app, 'dist-submission', zipName);
    await fs.mkdir(path.dirname(zipPath), { recursive: true });
    await fs.rm(zipPath, { force: true });
    execFileSync('zip', ['-r', '-X', '-q', zipPath, top, '-x', '*/._*', '*/.DS_Store'], { cwd: stage });
    await fs.rm(stage, { recursive: true, force: true });
    console.log(`  ${zipPath} (${((await fs.stat(zipPath)).size / 1e6).toFixed(1)} MB)`);
  } else console.log('4/4 ZIP 생략 (--zip "파일명.zip" 으로 만들 수 있음)');
  console.log(`완료: ${out}/index.html 을 더블클릭해 확인하세요.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
