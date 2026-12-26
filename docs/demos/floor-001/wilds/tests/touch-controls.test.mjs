// 手指、記著的那一下、收起與左右對調，配假的頁面。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const classes = (first = '') => { const s = new Set(first.split(' ')); return { s, add: (...c) => c.forEach((x) => s.add(x)), remove: (...c) => c.forEach((x) => s.delete(x)), contains: (c) => s.has(c), toggle: (c, on = !s.has(c)) => { if (on) s.add(c); else s.delete(c); return on; } }; };
class Node_ {
  constructor(tag) { Object.assign(this, { tag, kids: [], on: {}, at: {}, style: { setProperty(k, v) { this[k] = v; } }, dataset: {}, hidden: false, textContent: '' }); this.classList = classes(); }
  set className(v) { this.classList = classes(v); } get className() { return [...this.classList.s].join(' '); }
  get firstChild() { return this.kids[0]; }
  append(...k) { for (const x of k) { x.up = this; this.kids.push(x); } } remove() { this.gone = true; }
  setAttribute(k, v) { this.at[k] = v; } addEventListener(t, f, o) { (this.on[t] ??= []).push(f); o?.signal?.addEventListener('abort', () => { this.on[t] = this.on[t].filter((x) => x !== f); }); }
  closest(sel) { for (let n = this; n; n = n.up) if (n.classList?.contains(sel.slice(1))) return n; return null; }
  getBoundingClientRect() { const [l, t, w, h] = ['left', 'top', 'width', 'height'].map((k) => parseFloat(this.style[k]) || 0); return { left: l, top: t, right: l + w, bottom: t + h }; }
  tell(t, e = {}) { for (const f of this.on[t] ?? []) f({ target: this, button: 0, pointerType: 'touch', cancelable: true, preventDefault() {}, ...e }); }
}
function page({ w = 1180, h = 820, kept = null } = {}) {
  const doc = new Node_('doc'), win = new Node_('win'), body = new Node_('body'), canvas = new Node_('canvas'), store = new Map(kept ? [['aincrad.touch.v1', kept]] : []);
  Object.assign(doc, { body, createElement: (t) => new Node_(t), hasFocus: () => true });
  Object.assign(globalThis, { document: doc, window: win, innerWidth: w, innerHeight: h, getComputedStyle: () => ({}) });
  return { doc, win, body, canvas, store, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
}
const { createTouchControls } = await import('../play/touch/touch-controls.js');
/** 一個有冷卻的假遊戲。 */
function game(opt = {}, more = {}) {
  const g = { ...page(opt), cd: 0, swings: 0, skill: 0, moves: [], looks: [], can: true, near: [], did: [] };
  const act = () => { if (g.cd > 1e-9) return false; g.cd = 0.45; g.swings += 1; return true; };
  g.pad = createTouchControls({ canvas: g.canvas, storage: g.storage, main: { label: '攻擊', repeat: true, act, state: () => ({ left: g.cd, of: 0.45 }) }, acts: [{ label: '閃避', act: () => true }, { label: '水平斬', act: () => { if (g.long > 0) return false; g.skill += 1; return true; }, state: () => ({ left: g.long ?? 0, of: 1.8 }) }],
    move: (m) => g.moves.push(m), look: (x, y) => g.looks.push([x, y]), can: () => g.can, at: () => g.near, now: () => g.time ?? 1e6, ...more });
  const [hint, stick, group, beside] = g.pad.el.kids; Object.assign(g, { hint, stick, group, beside, main: group.kids[0] });
  g.run = (s, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) { g.cd = Math.max(0, g.cd - dt); g.pad.frame(dt); } };
  g.mid = (b) => { const r = b.getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2]; };
  g.press = (id, b, more2) => { const [clientX, clientY] = g.mid(b); g.group.tell('pointerdown', { target: b, pointerId: id, clientX, clientY, ...more2 }); };
  g.move = (id, x, y) => g.win.tell('pointermove', { pointerId: id, clientX: x, clientY: y }); g.up = (id, x = 0, y = 0) => g.win.tell('pointerup', { pointerId: id, clientX: x, clientY: y });
  g.touch = (id, x, y, more2) => g.canvas.tell('pointerdown', { pointerId: id, clientX: x, clientY: y, ...more2 });
  g.run(1 / 60); return g;
}

test('每一下都出招：早按 0.35 秒以內的記著，放開手指之後還在', () => {
  for (const early of [0.02, 0.05, 0.2, 0.34]) for (const held of [1, 2, 3, 6]) {
    const g = game(); g.press(1, g.main); g.up(1); g.run(0.45 - early); g.press(1, g.main); g.run(held / 60); g.up(1); g.run(0.6);
    assert.equal(g.swings, 2, `早 ${early} 秒、按著 ${held} 格`);
  }
  const g = game(); g.press(1, g.main); g.up(1); g.run(0.05); g.press(1, g.main); g.up(1); g.run(1); assert.equal(g.swings, 1, '太早的不記著：不會過很久才自己出一招');
});
test('按著攻擊一直打，放開就停；冷卻還久的技能不記著，會說還不行', () => {
  const g = game(); g.press(1, g.main); g.run(2); assert.equal(g.swings, 5); g.up(1); g.run(2); assert.equal(g.swings, 5);
  g.long = 1.2; const skill = g.group.kids[2]; g.press(1, skill); g.up(1); g.pad.frame(1 / 60); assert.ok(skill.classList.contains('no') && skill.classList.contains('cool') && skill.kids[1].textContent === '2'); g.long = 0; g.run(1); assert.equal(g.skill, 0); g.press(1, skill); assert.equal(g.skill, 1);
});
test('三根手指各做各的', () => {
  const g = game(); g.touch(1, 200, 500, { isPrimary: true }); g.move(1, 200, 420); g.touch(3, 800, 300); g.press(2, g.main); g.move(3, 830, 300); g.move(3, 840, 305);
  assert.deepEqual([g.moves.at(-1).run, g.moves.at(-1).y, g.swings, g.looks], [true, 1, 1, [[10, 5]]]); g.up(2); g.move(1, 200, 470); assert.ok(!g.moves.at(-1).run && g.moves.at(-1).on && g.moves.at(-1).push > .3);
  g.up(3); g.up(1); assert.deepEqual(g.moves.at(-1), { x: 0, y: 0, push: 0, run: false, on: false }); assert.ok(!g.stick.classList.contains('on') && !g.pad.busy);
});
test('手抖不轉鏡頭；從鈕上滑出去才轉，而且不跳', () => {
  const g = game(), [x, y] = g.mid(g.main); for (let i = 0; i < 30; i++) { g.press(2, g.main); g.move(2, x + (i % 5) * 3, y - (i % 4) * 3); g.up(2); } assert.deepEqual(g.looks, []);
  g.touch(3, 800, 300); g.move(3, 804, 303); g.move(3, 806, 300); g.move(3, 803, 298); assert.deepEqual(g.looks, [], '空白處也是'); g.up(3);
  g.press(2, g.main); g.move(2, x - 90, y); g.move(2, x - 97, y - 2); assert.deepEqual(g.looks, [[-7, -2]]); g.run(1); assert.ok(g.swings >= 2, '還按著：邊打邊轉');
});
test('情境鈕：放開才算，滑出去就不做；中途換成別的事也不做', () => {
  const g = game(); const go = (k) => () => g.did.push(k); g.near = [{ key: 'talk', text: '跟凜說話', go: go('talk') }, { key: 'door', text: '開門', go: go('door') }]; g.run(1 / 60);
  const [a, b] = g.beside.kids; assert.deepEqual([a.hidden, b.hidden, a.kids[0].textContent, b.kids[0].textContent], [false, false, '跟凜說話', '開門']);
  Object.assign(a.style, { left: '900px', top: '300px', width: '150px', height: '56px' });
  const down = (id = 5) => g.beside.tell('pointerdown', { target: a, pointerId: id, clientX: 950, clientY: 320 });
  down(); assert.deepEqual(g.did, []); g.up(5, 955, 322); assert.deepEqual(g.did, ['talk']);
  down(); g.move(5, 700, 200); g.up(5, 700, 200); assert.deepEqual(g.did, ['talk']);
  down(); g.near = [{ key: 'craft', text: '訂製', go: go('craft') }]; g.run(1 / 60); assert.equal(a.kids[0].textContent, '訂製'); g.up(5, 955, 322); assert.deepEqual(g.did, ['talk'], '手指下面換成別的了');
});
test('兩根手指按同一顆情境鈕：只做一次；第一根滑走之後，第二根重新按才算', () => {
  const g = game(); g.near = [{ key: 'next', text: '下一句', go: () => g.did.push('next') }]; g.run(1 / 60); const [a] = g.beside.kids; Object.assign(a.style, { left: '900px', top: '300px', width: '150px', height: '56px' });
  const down = (id) => g.beside.tell('pointerdown', { target: a, pointerId: id, clientX: 950, clientY: 320 }); down(5); down(6); g.up(6, 950, 320); assert.deepEqual(g.did, []); g.up(5, 950, 320); assert.deepEqual(g.did, ['next']); down(5); down(6); g.up(5, 950, 320); g.up(6, 950, 320); assert.equal(g.did.length, 2);
  down(5); g.move(5, 600, 100); down(6); g.up(6, 950, 320); assert.equal(g.did.length, 3); g.up(5, 600, 100); assert.equal(g.did.length, 3);
});
test('刻意的：按著攻擊滑出去，一邊轉鏡頭一邊繼續揮，放開就停；不會連的鈕滑出去不會再做', () => {
  const g = game(), [x, y] = g.mid(g.main); g.press(2, g.main); g.move(2, x - 90, y); const n = g.swings; for (let i = 0; i < 6; i++) { g.move(2, x - 100 - i * 10, y); g.run(0.25); } assert.ok(g.swings >= n + 3 && g.looks.length === 6); g.up(2); const m = g.swings; g.run(2); assert.equal(g.swings, m);
  const skill = g.group.kids[2], [sx, sy] = g.mid(skill); g.press(2, skill); g.move(2, sx - 90, sy); g.move(2, sx - 120, sy); g.run(2); assert.equal(g.skill, 1); g.up(2);
});
test('不能操作時全部放開、收起來；失焦、切背景、手指被系統搶走也是', () => {
  const g = game(); g.touch(1, 200, 500); g.move(1, 200, 420); g.press(2, g.main); g.can = false; g.run(1 / 60); assert.ok(g.pad.el.hidden && !g.pad.busy && !g.moves.at(-1).on); const n = g.swings; g.run(1); g.press(2, g.main); g.touch(1, 200, 500); assert.deepEqual([g.swings, g.pad.busy], [n, false]);
  g.can = true; g.run(1 / 60); g.touch(1, 200, 500); g.win.tell('blur'); assert.ok(!g.pad.busy); g.touch(1, 200, 500); g.win.tell('pointercancel', { pointerId: 1 }); assert.ok(!g.pad.busy);
  g.touch(1, 200, 500, { isPrimary: true }); g.touch(9, 210, 500, { isPrimary: true }); g.up(9); assert.ok(!g.pad.busy, '上一根沒說就不見了：新的一輪從頭開始');
});
test('滑鼠不歸這裡管', () => { const g = game(); g.touch(1, 200, 500, { pointerType: 'mouse' }); assert.ok(!g.pad.busy); });
test('報讀按的只有 click：做一次；手指按的不會做兩次', () => { const g = game(); g.main.up.tell('click', { target: g.main }); assert.equal(g.swings, 1); g.run(1); g.press(1, g.main); g.up(1); g.main.up.tell('click', { target: g.main }); g.run(1); assert.equal(g.swings, 2);
  const skill = g.group.kids[2]; g.press(1, skill); g.up(1); g.main.up.tell('click', { target: skill }); assert.equal(g.skill, 1); });
test('示意：站著不動才出現，推過一次就不再出現', () => {
  const g = game(); assert.ok(g.hint.hidden); g.run(2.3); assert.ok(g.hint.hidden); g.run(0.4); assert.ok(!g.hint.hidden); g.touch(1, 200, 500); g.move(1, 200, 450); assert.ok(g.hint.hidden); g.up(1); g.run(5); assert.ok(g.hint.hidden);
  const again = game({ kept: g.store.get('aincrad.touch.v1') }); again.run(5); assert.ok(again.hint.hidden);
});
test('左右對調：記住，換邊；存不了、壞掉也能玩', () => {
  const g = game(), was = g.mid(g.main)[0]; g.pad.left = true; assert.equal(JSON.parse(g.store.get('aincrad.touch.v1')).left, true); assert.ok(Math.abs(g.mid(g.main)[0] + was - 1180) < 1); g.touch(1, 900, 500); g.move(1, 900, 420); assert.ok(g.moves.at(-1).run); g.up(1); g.touch(1, 200, 300); g.move(1, 200, 420); assert.ok(!g.moves.at(-1).on);
  assert.equal(game({ kept: g.store.get('aincrad.touch.v1') }).pad.left, true); for (const kept of ['{', 'null', '7', '{"left":"yes"}']) assert.equal(game({ kept }).pad.left, false); game({}, { storage: null }).pad.left = true;
});
test('收掉之後什麼都不聽', () => { const g = game(); g.pad.destroy(); g.touch(1, 200, 500); assert.ok(g.pad.el.gone && !g.pad.busy); });
test('手指只說了 lostpointercapture 就不見了：搖桿放開，不會一直跑；別根手指不受影響', () => {
  const g = game(), caught = []; g.canvas.setPointerCapture = (id) => caught.push(id);
  g.touch(1, 200, 500, { isPrimary: true }); g.move(1, 200, 400); g.touch(3, 800, 300); assert.deepEqual([caught, g.moves.at(-1).run], [[1], true]);
  g.canvas.tell('lostpointercapture', { pointerId: 1 }); assert.deepEqual(g.moves.at(-1), { x: 0, y: 0, push: 0, run: false, on: false }); assert.ok(!g.stick.classList.contains('on') && g.pad.busy, '轉鏡頭的那一根還在'); g.move(3, 830, 300); g.move(3, 840, 300); assert.equal(g.looks.length, 1);
  g.touch(1, 220, 500); g.move(1, 220, 400); assert.ok(g.moves.at(-1).on, '再按一次照樣能走'); const n = g.moves.length; g.up(1); g.canvas.tell('lostpointercapture', { pointerId: 1 }); assert.equal(g.moves.length, n + 1, '平常放開：只說一次');
  g.canvas.setPointerCapture = () => { throw new Error('NotFoundError'); }; g.touch(5, 200, 500); g.move(5, 200, 400); assert.ok(g.moves.at(-1).on, '抓不住也能走'); g.up(5);
});
test('兩個分頁各記各的：後寫的不把另一頁剛改的蓋回去', () => {
  const a = game(), box = { getItem: (k) => a.store.get(k) ?? null, setItem: (k, v) => a.store.set(k, v) }, b = game({}, { storage: box }), kept = () => JSON.parse(a.store.get('aincrad.touch.v1'));
  a.pad.left = true; b.touch(1, 200, 500); b.move(1, 200, 420); b.up(1); assert.deepEqual(kept(), { left: true, moved: true }); assert.equal(b.pad.left, false, '這一頁的手不會突然換邊'); a.pad.left = false; assert.deepEqual(kept(), { left: false, moved: true });
});
