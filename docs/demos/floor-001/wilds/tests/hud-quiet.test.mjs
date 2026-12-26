// 正在打、正在上課的時候，地名、風景和旁人的話先收著，打完再說（play/hud.js）。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './load-map.js';

function node() {
  const on = new Set();
  const kids = {};
  return { on, textContent: '', dataset: {}, style: {}, prepend() {}, querySelector: name => (kids[name] ??= node()), classList: { add: (...all) => all.forEach(one => on.add(one)), remove: (...all) => all.forEach(one => on.delete(one)), toggle: (one, is) => (is ? on.add(one) : on.delete(one)) } };
}
const page = {};
globalThis.document = { querySelector: name => (page[name] ??= node()), createElement: node };
const { Hud } = await import('../play/hud.js');
const { STOPS } = await import('../terrain/land.js');

function open() {
  for (const key of Object.keys(page)) delete page[key];
  const hud = new Hud({ lines: {}, whoIsThere: {} });
  hud.lifeMarks = { show() {} };
  const p = { hud, isBusy: false, player: { along: -999, offRoad: 0, life: 100 } };
  hud.isBusy = () => p.isBusy;
  p.run = seconds => {
    for (let t = 0; t < seconds; t += 0.1) hud.update(0.1, { player: p.player, groups: {}, hour: 12, isSilent: () => false });
    return p;
  };
  p.shows = () => [hud.place.on.has('on') ? hud.place.querySelector('b').textContent : null, hud.message.on.has('on') ? hud.message.textContent : null];
  return p;
}

test('打到一半才走到地名、有人說話：不出來，打完才說', () => {
  const p = open();
  p.isBusy = true;
  p.player.along = STOPS[0].along;
  p.hud.murmur('石頭上並排放著兩個碗。');
  p.run(3);
  assert.deepEqual(p.shows(), [null, null]);
  p.isBusy = false;
  p.run(0.2);
  assert.deepEqual(p.shows(), [STOPS[0].name, '石頭上並排放著兩個碗。']);
});

test('已經在畫面上的，一打起來就收掉，打完再接著說；該說的（血少了、課）照樣出來', () => {
  const p = open();
  p.hud.announce('西北門', '風。');
  p.hud.murmur('一頭先抬起頭看你。', 4);
  p.run(1);
  assert.deepEqual(p.shows(), ['西北門', '一頭先抬起頭看你。']);
  p.isBusy = true;
  p.run(0.2);
  assert.deepEqual(p.shows(), [null, null]);
  p.hud.say('你身上沒有劍。', 1);
  p.run(0.2);
  assert.deepEqual(p.shows(), [null, '你身上沒有劍。']);
  p.hud.keep('點一下揮劍');
  p.run(2);
  assert.deepEqual(p.shows(), [null, '點一下揮劍']);
  p.hud.keep(null);
  p.isBusy = false;
  p.run(0.3);
  assert.deepEqual(p.shows(), ['西北門', '一頭先抬起頭看你。']);
});

test('走路的提示：打起來就收掉，打完不再說；打的時候才說的提示留著', () => {
  const p = open();
  p.hud.sayIfIdle('從倒下的欄杆走過去。', 5);
  p.run(0.5);
  p.isBusy = true;
  p.run(0.2);
  assert.deepEqual(p.shows(), [null, null]);
  p.hud.sayIfIdle('按 R 看另一隻。', 4);
  p.run(0.5);
  assert.deepEqual(p.shows(), [null, '按 R 看另一隻。']);
  p.run(4);
  p.isBusy = false;
  p.run(0.3);
  assert.deepEqual(p.shows(), [null, null]);
});

test('只出一次的地名：遠一點就出；出過、或牠們被打跑了，打完也不補', () => {
  const herd = STOPS.find(({ id }) => id === 'herd');
  const run = (p, isSilent, seconds = 0.3) => {
    for (let t = 0; t < seconds; t += 0.1) p.hud.update(0.1, { player: p.player, groups: { boars: { at: p.at ?? 'herd-meadow', doing: 'graze', say: '低頭吃草。' } }, hour: 12, isSilent, onShown: (stop, isThere) => isThere && p.shown.push(stop.id) });
  };
  const near = () => {
    const p = Object.assign(open(), { shown: [] });
    p.hud.story.whoIsThere = { herd: [['boars', 'herd-meadow']] };
    return p;
  };
  {
    const p = near();
    p.player.along = herd.along - 40;
    const isSilent = () => p.shown.includes('herd');
    run(p, isSilent);
    assert.equal(p.shows()[0], herd.name);
    p.isBusy = true;
    run(p, isSilent);
    p.isBusy = false;
    run(p, isSilent);
    assert.deepEqual([p.shows()[0], p.shown], [null, ['herd']]);
  }
  {
    const p = near();
    let isStirred = false;
    p.isBusy = true;
    p.player.along = herd.along;
    run(p, () => isStirred);
    isStirred = true;
    p.isBusy = false;
    run(p, () => isStirred);
    assert.deepEqual([p.shows()[0], p.shown], [null, []]);
  }
  {
    const p = near();
    p.at = 'log-bridge';
    p.player.along = herd.along;
    run(p, () => false);
    assert.deepEqual([p.shows()[0], p.shown], [herd.name, []], '牠們不在：照樣說剛離開，不算出過');
  }
});

test('收著的話，等到能說的時候已經不對了，就不說', () => {
  const p = open();
  let isTrue = true;
  p.isBusy = true;
  p.hud.murmur('牠們都看著你。', 4, () => isTrue);
  p.run(1);
  isTrue = false;
  p.isBusy = false;
  p.run(0.3);
  assert.deepEqual(p.shows(), [null, null]);
});

test('血條上的標記不會管到怪頭上的驚嘆號', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../wilds.css', import.meta.url), 'utf8');
  for (const [rule] of css.matchAll(/^[^{}\n]*\.soon[^{}]*(?=\{)/gm)) assert.match(rule, /#life|#seed-words|\.foe/, rule);
});

test('打太久的就不說了；沒在打的時候和以前一樣', () => {
  const p = open();
  p.isBusy = true;
  p.hud.murmur('遠處有狼叫。');
  p.run(40);
  p.isBusy = false;
  p.run(0.3);
  assert.deepEqual(p.shows(), [null, null]);
  p.hud.murmur('風停了。');
  p.run(0.2);
  assert.deepEqual(p.shows(), [null, '風停了。']);
  p.run(5);
  assert.deepEqual(p.shows(), [null, null]);
});

test('踩回橋上收掉側邊的警告，不收別的話', () => {
  const p = open();
  p.run(.1).hud.sayIfIdle('這一側落差太大，從兩頭上下。');
  p.run(.1);
  assert.deepEqual(p.shows(), [null, '這一側落差太大，從兩頭上下。'], '還在橋外');
  p.player.isOnBridge = true;
  p.run(.1);
  assert.deepEqual(p.shows(), [null, null]);
  p.hud.sayIfIdle('別的話');
  p.run(.1);
  assert.deepEqual(p.shows(), [null, '別的話']);
});

test('本來就在橋上，往外第一次撞到邊：那句話讀得完', () => {
  const p = open();
  p.player.isOnBridge = true;
  p.run(.1).hud.sayIfIdle('這一側落差太大，從兩頭上下。');
  p.run(2);
  assert.deepEqual(p.shows(), [null, '這一側落差太大，從兩頭上下。']);
  p.run(1);
  assert.deepEqual(p.shows(), [null, null]);
});
