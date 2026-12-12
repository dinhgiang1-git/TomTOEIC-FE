const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function mount(fill = false) {
  let height, callback, cleanup, disconnected = false;
  let box = { width: 800, height: 420 };
  const style = { minHeight: '' };
  const naturalSizes = [];
  const getBox = () => { naturalSizes.push(style.minHeight); return { ...box, height: fill && style.minHeight !== '0px' ? Math.max(height ?? 0, box.height) : box.height }; };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../components/study/use-stable-height.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports,
    require: () => ({
      useRef: initial => ({ current: initial === null ? { style, getBoundingClientRect: getBox } : initial }),
      useState: () => [height, update => { height = typeof update === 'function' ? update(height) : update; }],
      useLayoutEffect: effect => { cleanup = effect(); },
    }),
    ResizeObserver: class { constructor(fn) { callback = fn; } observe() {} disconnect() { disconnected = true; } },
  });
  exports.useStableHeight(true, fill);
  return { height: () => height, style, naturalSizes, resize(width, nextHeight) { box = { width, height: nextHeight }; callback(); }, dispose() { cleanup(); return disconnected; } };
}
test('switching to shorter content or an intermediate empty block never collapses the current workspace', () => {
  const view = mount(); assert.equal(view.height(), 420);
  view.resize(800, 180); assert.equal(view.height(), 420);
  view.resize(800, 0); assert.equal(view.height(), 420);
  view.resize(800, 560.2); assert.equal(view.height(), 561);
  view.resize(800, 420); assert.equal(view.height(), 561);
});
test('responsive width changes remeasure naturally instead of keeping an oversized mobile workspace', () => {
  const view = mount(); view.resize(360, 780); assert.equal(view.height(), 780);
  view.resize(960, 390); assert.equal(view.height(), 390);
  view.resize(960, 300); assert.equal(view.height(), 390);
  assert.equal(view.dispose(), true);
});


test('filled workspaces measure intrinsic content, keep the filled card stable and shrink correctly after a width change', () => {
  const v=mount(true);assert.equal(v.height(),420);assert.equal(v.style.minHeight,'');
  v.resize(800,600);assert.equal(v.height(),600);
  v.resize(800,300);assert.equal(v.height(),600);
  v.resize(360,740);assert.equal(v.height(),740);
  v.resize(960,390);assert.equal(v.height(),390);
  assert.ok(v.naturalSizes.every(value=>value==='0px'));assert.equal(v.style.minHeight,'');v.dispose();
});
