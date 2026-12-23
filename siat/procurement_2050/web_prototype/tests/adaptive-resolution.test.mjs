import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Exercise the actual controller in isolation, without a browser or WebGL driver.
const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const controller = source.slice(source.indexOf('const PR_MAX ='), source.indexOf('// ---------- 본관 정적 메시'));
function setup() {
  const renderer = { xr: { isPresenting: false }, ratio: 0, setPixelRatio(r) { this.ratio = r; } };
  const composer = { ratio: 0, setPixelRatio(r) { this.ratio = r; } };
  const bloom = { size: [], setSize(w,h) { this.size = [w,h]; } };
  const api = vm.runInNewContext(`${controller}\n({res, adaptResolution, setPixelRatio})`, { window: { devicePixelRatio: 2, innerWidth: 1309, innerHeight: 818 }, renderer, composer, bloom });
  return { ...api, renderer, composer, bloom };
}
test('retina startup uses matching actual, composer and controller scale', () => {
  const a = setup(); assert.equal(a.res.pr,1.25); assert.equal(a.renderer.ratio,a.res.pr); assert.equal(a.composer.ratio,a.res.pr);
});
test('sustained 50 FPS lowers resolution instead of accepting the previous 45 FPS threshold', () => {
  const a = setup(); for (let i=0;i<102;i++) a.adaptResolution(1/50);
  assert.ok(a.res.pr < 1.25); assert.ok(a.res.pr >= .75);
});
test('a drop that reaches the frame budget is retained even if the improvement is under ten percent', () => {
  const a = setup(); a.setPixelRatio(1); a.res.dropped = {pr:1.5,ms:19};
  for (let i=0;i<61;i++) a.adaptResolution(.018);
  assert.equal(a.res.pr,1);
});
test('a resolution drop that does not help a CPU-bound workload is restored', () => {
  const a = setup(); a.setPixelRatio(1); a.res.dropped = {pr:1.5,ms:30};
  for (let i=0;i<35;i++) a.adaptResolution(.03);
  assert.equal(a.res.pr,1.5); assert.ok(a.res.noDrop > 0);
});

test('bloom stays bounded and keeps the viewport aspect ratio while main rendering stays full size', () => {
  const a = setup(); a.setPixelRatio(2);
  assert.equal(a.renderer.ratio,2); assert.equal(a.composer.ratio,2);
  assert.ok(a.bloom.size[0] <= 960 && a.bloom.size[1] <= 540);
  assert.ok(Math.abs(a.bloom.size[0] / a.bloom.size[1] - 1309 / 818) < .005);
});
