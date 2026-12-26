// 用手指玩：搖桿和右手的鈕怎麼接上這一層（play/thumbs.js、controls.js）。手指本身的測試在 touch-controls.test.mjs、touch-layout.test.mjs。
// 執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// 共用模組換成一個只記下選項的：這裡看的是交給它什麼、拿到以後做什麼
const FAKE = "export { STICK } from 'REAL'; export function createTouchControls(options) { return (globalThis.pad = { options, frames: 0, left: false, el: { classes: new Set(), classList: { toggle(name, on) { const { classes } = globalThis.pad.el; on ? classes.add(name) : classes.delete(name); } } }, frame() { this.frames++; }, letGo() { this.released = true; options.move({ x: 0, y: 0, push: 0, run: false, on: false }); } }); }";
registerHooks({
  resolve(name, context, next) {
    const found = next(name, context);
    if (!found.url.endsWith('/touch-controls.js')) return found;
    const real = found.url.replace('touch-controls.js', 'layout.js');
    return { url: `data:text/javascript,${encodeURIComponent(FAKE.replace('REAL', real))}`, shortCircuit: true };
  },
});

const at = name => new URL(`../${name}`, import.meta.url);
const read = name => readFileSync(at(name), 'utf8');

function element() {
  const on = {};
  return { on, style: {}, textContent: '', addEventListener: (type, fn) => (on[type] ??= []).push(fn), setPointerCapture() {}, tell(type, event) { for (const fn of on[type] ?? []) fn({ button: 0, preventDefault() {}, ...event }); } };
}
async function setUp({ canPlay = () => true, shows = () => true } = {}) {
  const buttons = { main: { label: '攻擊', act: () => false }, acts: [{ label: '閃避', act: () => false }] };
  const page = element();
  const elements = new Map();
  Object.assign(globalThis, { addEventListener: page.addEventListener, document: { addEventListener() {}, querySelector: name => elements.get(name) ?? elements.set(name, element()).get(name) } });
  const { Controls } = await import('../play/controls.js');
  const { Thumbs } = await import('../play/thumbs.js');
  const view = element();
  const seen = { first: 0, acts: 0 };
  const controls = new Controls({ canvas: view, actButton: element(), onAct: () => seen.acts++, onFirstInput: () => seen.first++, onMute() {}, onWake() {}, isBlocked: () => false });
  return { page, view, elements, controls, seen, touch: () => (controls.thumbs = new Thumbs({ controls, buttons, canPlay, shows, safe: () => null })) };
}

test('推多遠走多快：快到跑之前就是平常的速度，推到底是跑，放開就停', async () => {
  const { controls, touch } = await setUp();
  touch();
  const { move } = globalThis.pad.options;
  const amount = () => Math.hypot(controls.read().forward, controls.read().right);
  move({ x: 0, y: 0.45, push: 0.45, run: false, on: true });
  assert.ok(Math.abs(amount() - 0.5) < 1e-9 && controls.read().runs === false, '一半以下是慢走');
  move({ x: 0.6 * 0.89, y: 0.8 * 0.89, push: 0.89, run: false, on: true });
  assert.ok(amount() > 0.98 && amount() <= 1 && !controls.read().runs);
  assert.ok(controls.read().forward > 0 && controls.read().right > 0, '往前是正的，往右是正的');
  move({ x: 0, y: 0.8, push: 0.8, run: true, on: true });
  assert.ok(Math.abs(amount() - 1) < 1e-9 && controls.read().runs);
  controls.letGo();
  assert.deepEqual([amount(), controls.read().runs, globalThis.pad.released], [0, false, true]);
});

test('手指轉鏡頭和滑鼠一樣；手指按在畫面上時，滑鼠那一套不動', async () => {
  const { controls, view, seen, touch } = await setUp();
  view.tell('pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 200 });
  view.tell('pointermove', { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 340, clientY: 190 });
  const byMouse = controls.takeTurn(0.1);
  assert.ok(byMouse.yaw < 0 && byMouse.tilt < 0);
  view.tell('pointerup', { pointerId: 1, pointerType: 'mouse' });
  touch();
  globalThis.pad.options.look(40, -10);
  assert.deepEqual(controls.takeTurn(0.1), byMouse);
  view.tell('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 200 });
  view.tell('pointermove', { pointerId: 2, pointerType: 'touch', clientX: 380, clientY: 200 });
  assert.equal(controls.takeTurn(0.1).yaw + 0, 0, '不會轉兩次');
  assert.equal(seen.first, 1, '第一次碰畫面還是會開聲音');
});

test('右手的鈕：有事才有；不能走的時候交給共用模組收起來', async () => {
  let isWalking = true;
  const thumbs = (await setUp({ canPlay: () => isWalking })).touch();
  const { options } = globalThis.pad;
  const knock = { key: '敲門', text: '敲門', go() {} };
  thumbs.update(1 / 60, [undefined, null, knock]);
  assert.deepEqual(options.at().filter(Boolean), [knock]);
  assert.equal(options.can(), true);
  isWalking = false;
  assert.equal(options.can(), false);
  thumbs.update(1 / 60, [null, null]);
  assert.deepEqual(options.at().filter(Boolean), []);
  assert.equal(globalThis.pad.frames, 2);
});

test('手機早按的那一下照打鬥的時間算：停頓的時候不倒數，和鍵盤一樣', () => {
  assert.match(read('main.js'), /thumbs\?\.update\(beat, /);
});

test('左右對調：說明的「左半邊」「右半邊」跟著換', async () => {
  const { elements, touch } = await setUp();
  const thumbs = touch();
  const sides = () => ['#walk-side', '#look-side'].map(name => elements.get(name).textContent).join('');
  assert.equal(sides(), '左右');
  thumbs.isSwapped = true;
  assert.deepEqual([globalThis.pad.left, sides()], [true, '右左']);
});

test('攻擊和劍技的鈕交給共用模組；城裡只藏打鬥的鈕，「跟誰說話」那顆還在', async () => {
  let shows = false;
  const { touch } = await setUp({ shows: () => shows });
  const thumbs = touch();
  const { options, el } = globalThis.pad;
  assert.deepEqual([options.main.label, options.acts.length, options.shows], ['攻擊', 1, undefined]);
  const talk = { key: 'talk', text: '跟誰說話', go() {} };
  thumbs.update(0.1, [talk]);
  assert.deepEqual([el.classes.has('calm'), options.at()], [true, [talk]]);
  shows = true;
  thumbs.update(0.1, [talk]);
  assert.equal(el.classes.has('calm'), false);
  assert.deepEqual([...read('wilds.css').matchAll(/([^\n{}]*)\.tc-acts \{ display: none/g)].map(([, by]) => by.trim()), ['#thumbs .calm'], '別的地方不能把它藏起來');
});

test('頁面：共用樣式排在 wilds.css 前面、檔案都在；說明和實際操作一致，沒有「跑」鈕了', () => {
  for (const name of ['index.html']) {
    const page = read(name);
    const sheets = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, href]) => href);
    assert.match(sheets[0], /touch-controls\.css$/);
    assert.equal(sheets[1], './wilds.css');
    for (const href of sheets) assert.ok(existsSync(at(href)), href);
    assert.match(page, /<div id="thumbs"><\/div>/);
    assert.match(page, /半邊拖曳走路，輕推慢走，推到底就跑。/);
    assert.doesNotMatch(page, /id="(dash|stick)"|點「跑」/);
  }
});

test('用滑鼠時不下載拇指的程式', () => {
  assert.match(read('main.js'), /isTouch \? import\('\.\/play\/thumbs\.js'\) : null/);
  for (const name of ['main.js', 'play/controls.js']) assert.doesNotMatch(read(name), /from '[^']*(touch-controls|thumbs)\.js'/);
});
