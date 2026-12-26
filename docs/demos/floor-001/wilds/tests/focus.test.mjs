// 按過時鐘、作者頁以後，鍵盤要回到遊戲（play/focus.js）。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const heard = {};
const page = { focused: 0, inert: true, hasOpenBox: false };
const box = { addEventListener: (kind, run) => (heard[`box-${kind}`] = run) };
globalThis.addEventListener = (kind, run) => (heard[kind] = run);
globalThis.document = {
  querySelector: name => (name === '#view' ? { focus: () => page.focused++ } : name === '#welcome' ? { inert: page.inert } : name === 'dialog[open]' ? (page.hasOpenBox ? box : null) : null),
  querySelectorAll: () => [box],
};
const { giveKeysBack, listenForClicks } = await import('../play/focus.js');
listenForClicks();
const click = (detail, isButton = true) => heard.click({ detail, target: { closest: () => (isButton ? {} : null) } });

test('滑鼠按過任何一顆鈕、關掉作者頁：焦點還給畫面', () => {
  page.focused = 0;
  click(1);
  assert.equal(page.focused, 1);
  heard['box-close']();
  assert.equal(page.focused, 2);
  click(1, false);
  assert.equal(page.focused, 2, '按的不是鈕');
});

test('用鍵盤按的不搶焦點；還在門口、框還開著的時候也不搶', () => {
  page.focused = 0;
  click(0);
  page.hasOpenBox = true;
  click(1);
  page.hasOpenBox = false;
  page.inert = false;
  giveKeysBack();
  page.inert = true;
  assert.equal(page.focused, 0);
});

test('時鐘收起來就還；劍技的鍵只有焦點在鈕上才讓開', () => {
  assert.match(read('play/hud.js'), /if \(body\.hidden\) giveKeysBack\(\);/);
  assert.match(read('fight/buttons.js'), /closest\?\.\('button, a, input, dialog'\)/);
});
