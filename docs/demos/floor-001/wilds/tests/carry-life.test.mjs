// 換一段路、重新整理、還沒走進去的時候：血、回血、冷卻、倒下都接得回來，不會多也不會少。配假的身體。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DT, WALK, near, open } from './life-stand.js';
const { FULL_LIFE } = await import('../fight/moves.js');
const { FALL, POTION, isLeftAlone } = await import('../play/life-table.js');
const { lifeInAddress, takeLife } = await import('../play/carry-life.js');

const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
const HEALS = (POTION.heals / FULL_LIFE) * 100;
const NO_REST = { isFighting: () => true }; // 正在打：自己不會慢慢回，只看藥水
// 經過網址換到新的一頁
function reload(p, options) {
  const said = Object.entries(lifeInAddress(p.player, p.potion)).filter(([, value]) => value !== null);
  const params = new URLSearchParams(new URLSearchParams(said.map(([key, value]) => [key, String(value)])).toString());
  const next = open({ ...NO_REST, ...options });
  takeLife(params, next.player, next.potion);
  return next;
}

test('沒受傷、沒喝過：網址上什麼都不多', () => {
  const p = open();
  assert.ok(Object.values(lifeInAddress(p.player, p.potion)).every(value => value === null));
  assert.equal(reload(p).player.life, 100);
});

test('喝完兩秒就換頁：剩下的回血和冷卻都還在', () => {
  const p = open(NO_REST);
  p.hit(85).run(1);
  p.potion.drink();
  p.run(POTION.drinks + 0.02).run(2);
  const next = reload(p);
  near(next.potion.rest, POTION.rest - 2, 1.1, '冷卻');
  assert.equal(next.potion.drink(), false);
  assert.equal(next.potion.left, 1);
  next.run(1);
  near(next.player.life, 15 + HEALS * 0.6, 1.2, '一樣快');
  next.run(4);
  near(next.player.life, 15 + HEALS, 1, '回滿整瓶');
  next.run(5);
  near(next.player.life, 15 + HEALS, 1, '只算一次');
});

test('還沒聽到扣到沒有就換頁：不重送；世界說少了一瓶才補回那瓶的血', () => {
  const asked = [];
  const p = open(NO_REST);
  p.potion.world = { left: 2, heals: 200, ask: n => asked.push(n) };
  p.hit(85).run(1);
  p.potion.drink();
  p.run(POTION.drinks + 0.1);
  assert.deepEqual(asked, [1]);
  const next = reload(p);
  const tell = left => (next.potion.world = { left, heals: 200, ask: n => asked.push(n) });
  tell(2);
  assert.equal(next.potion.left, 1, '瓶子先收著');
  next.run(3);
  assert.equal(next.player.life, 15);
  tell(1);
  next.run(6);
  near(next.player.life, 15 + HEALS, 1, '補回來');
  assert.deepEqual([asked, next.potion.left], [[1], 1]);
  tell(0); // 之後再少，和那一瓶無關
  next.run(6);
  near(next.player.life, 15 + HEALS, 1, '只補一次');

  const never = reload(p);
  never.potion.world = { left: 2, heals: 200, ask() {} };
  never.run(POTION.rest + 1);
  assert.deepEqual([never.player.life, never.potion.left], [15, 2], '一直沒扣：等完冷卻就當沒喝到，瓶子還在');
  assert.ok(never.potion.drink());
});

test('躺著的時候換頁：進來時把那一次坐起來做完，不是剩 1% 站著；不算第二次', () => {
  const p = open({ along: 1500 });
  p.hit(120).run(0.5);
  const next = reload(p, { along: 1500 });
  next.run(1).hit(20);
  assert.deepEqual([next.player.isDown, next.player.wakesAt, next.player.life, next.falls], [true, null, 0, []], '照樣躺著，沒有再倒一次');
  near(next.player.fellAt, p.player.fellAt, 1, '哪時候倒的');
  assert.equal(reload(next).player.isDown, true, '又換一次也一樣');
  next.player.sitUp();
  assert.deepEqual([next.player.life, next.player.truceFor], [FALL.keeps, FALL.peace]);
  assert.match(main, /if \(player\.isDown\) getsUp\(player\.wakesAt\)/); // 走進去以後才起來
});

test('要送回安全地方的那一次換頁：在那裡醒來，血是滿的', () => {
  const p = open({ along: 1500 });
  p.hit(120).player.sitUp();
  p.run(FALL.peace + 1, WALK).hit(200);
  assert.equal(p.falls[1][0].id, 'milestone');
  const next = reload(p, { along: 1500 });
  assert.deepEqual([next.player.isDown, next.player.wakesAt.id], [true, 'milestone']);
  next.player.wakeUp(next.player.wakesAt);
  assert.deepEqual([next.player.life, next.player.isDown, next.falls], [100, false, []]);
});

test('剛坐起來換頁：保護剩幾秒就是幾秒', () => {
  const p = open();
  p.hit(120).player.sitUp();
  p.run(4);
  const next = reload(p);
  near(next.player.truceFor, FALL.peace - 4, 0.6, '剩下的保護');
  assert.equal(next.player.life, FALL.keeps);
  next.hit(20);
  assert.equal(next.player.life, FALL.keeps);
});

test('還沒走進去：打不到、誰都不過來，保護也不會先用掉；走進去就照舊', () => {
  const p = open();
  p.player.life = 15;
  p.player.truceFor = 3;
  p.player.isAway = true;
  assert.ok(isLeftAlone(p.player));
  p.run(5).hit(50);
  assert.deepEqual([p.player.isDown, p.player.truceFor], [false, 3]);
  p.player.isAway = false;
  p.run(3 + DT * 2).hit(50);
  assert.ok(p.player.isDown);
  assert.match(main, /player\.isAway = game\.isWaiting/);
});

test('喝掉一瓶、倒下、起來：那一格就寫進網址，不等三秒一次的', () => {
  assert.match(main, /turn = \[player\.isDown, potion\.left, potion\.owed\]\.join\(\);\s+if \(now - rememberedAt > REMEMBER_EVERY \|\| turn !== rememberedLife\)/);
});

test('沒有外殼的人，網址上寫著在等回答：不理它，照樣能喝，寫回去的網址也沒有', () => {
  const p = open(NO_REST);
  p.hit(35).run(1);
  takeLife(new URLSearchParams('life=65&owed=2'), p.player, p.potion, { hasHost: false });
  assert.deepEqual([p.potion.owed, lifeInAddress(p.player, p.potion).owed], [null, null]);
  p.run(1);
  assert.ok(p.potion.drink());
  assert.match(main, /takeLife\(params, player, potion, \{ hasHost: Boolean\(host\) \}\)/);
});

test('換畫質：網址上的 ?low 要拿掉，不然選了細緻還是簡易', () => {
  assert.match(main, /onQuality: name => goTo\(\{[^}]*quality: name, low: null,/);
});
