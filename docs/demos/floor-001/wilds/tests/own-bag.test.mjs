// 不登入也買得到青銅劍（play/own-bag.js、legs/meadow/deeds.js 的 #offerTrade）；還沒開的路、別人的頁怎麼接。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { damageOf, MOVES } from '../fight/moves.js';
import { OwnBag } from '../play/own-bag.js';
import { LEGS, isOpen } from '../legs/current.js';
import { SITE } from '../site.js';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('打倒野豬有一張皮，給羅夫看過才買得到，買了就換上', () => {
  const deeds = new Set();
  const bag = new OwnBag(deeds);
  bag.showHide();
  bag.buyBronze();
  assert.deepEqual([[...deeds], bag.sword], [[], 'starter'], '沒有皮，什麼都不會發生');
  assert.equal(bag.beaten({ kind: 'wolf' }), false);
  assert.deepEqual([bag.beaten({ kind: 'old-boar', alike: 'boar' }), bag.beaten({ kind: 'boar' })], [true, false], '只說一次');
  bag.buyBronze();
  assert.equal(bag.hasBronze, false, '還沒給他看過');
  bag.showHide();
  assert.deepEqual([bag.hasShown('rolf'), bag.hasShown('marthe')], [true, false]);
  const before = bag.power;
  bag.buyBronze();
  assert.equal(bag.sword, 'bronze');
  assert.ok(damageOf(MOVES.basic, bag.power) > damageOf(MOVES.basic, before), '比起始的劍利');
});

test('換一段路、重新整理都還在：只看做過的事', () => {
  assert.equal(new OwnBag(new Set(['hide', 'hide-shown', 'bronze'])).sword, 'bronze');
});

test('連到同一層別人做的頁：檔案真的在；設定裡沒寫就沒有那顆鈕。還沒開的路會說，不會換頁', () => {
  for (const [name, page] of Object.entries({ cityPage: SITE.cityPage, bossRoom: SITE.bossRoom }))
    if (page) assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), name);
  assert.match(read('legs/outer-town/scene.js'), /\.\.\.\(SITE\.cityPage \? \[\{[^\n]* href: SITE\.cityPage \}\] : \[\]\)/);
  for (const leg of Object.keys(LEGS)) assert.doesNotMatch(read(`legs/${leg}/scene.js`), /href: '/, `${leg}：連結寫在 site.js`);
  assert.equal(isOpen('nowhere'), false);
  assert.match(read('main.js'), /isClosed: true, go: \(\) => hud\.say\(/);
});
