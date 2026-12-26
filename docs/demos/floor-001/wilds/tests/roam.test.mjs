// 四處走動的野獸：不管怎麼走都看得到（tests/roam-walk.mjs 模擬人從入口跑到出口），站的地方、種類照 Cardinal 的表。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { LEGS, isOpen } from '../legs/current.js';
import { OFTEN, QUIET, ROAM, STAND_INS } from '../beasts/roam-table.js';

const run = promisify(execFile);
const walk = async (leg, ...more) => JSON.parse((await run(process.execPath, ['tests/roam-walk.mjs', '12', '--json', ...more], { cwd: new URL('..', import.meta.url), env: { ...process.env, LEG: leg } })).stdout);
const KINDS = ['沿路走', '兩點直線', '貼左右邊界', '隨機繞', '電腦', '手機'];
const FULL = ['meadow', 'north-road'].filter(isOpen);

for (const leg of Object.keys(LEGS).filter(id => ROAM[id]))
  test(`${leg}：每種走法都看得到，最久不超過兩分鐘；放的地方對`, { concurrency: true }, async () => {
    const told = await walk(leg);
    for (const kind of KINDS) {
      const one = told[kind];
      assert.ok(one.看到一次的秒數 <= 90, `${kind} 平均 ${one.看到一次的秒數} 秒`);
      assert.equal(one.沒看到超過兩分鐘, 0, `${kind} 最久 ${one.最久沒看到} 秒`);
      assert.equal(one.整趟都沒看到, 0, kind);
      if (FULL.includes(leg)) {
        assert.ok(one.整段最少看到 >= 4, `${kind} 整段只看到 ${one.整段最少看到} 次`);
        assert.ok(one.最久沒遇到 <= 120, `${kind} ${one.最久沒遇到} 秒沒有近到 25 公尺`);
      }
    }
    const { placing } = told;
    assert.deepEqual([placing.blocked, placing.inSafe, placing.outOfTable, placing.nearPlaces], [0, 0, 0, 0], JSON.stringify(placing));
    assert.equal(placing.kinds.boar?.主動 ?? 0, 0, '青野豬不主動');
    assert.ok(placing.closest >= 45, `在人面前 ${placing.closest} 公尺冒出來`);
    assert.ok(placing.vanished > 170, `看著牠的時候在 ${placing.vanished} 公尺外不見`);
    assert.ok(placing.comingAtOnce <= 1, `同時 ${placing.comingAtOnce} 群追過來`);
    assert.ok(placing.farthest <= 85, `補到 ${placing.farthest} 公尺外`);
    assert.ok(placing.drawn.手機 <= 6 && placing.drawn.電腦 <= 14, `同時畫 ${JSON.stringify(placing.drawn)}`);
    assert.ok(placing.troop.手機 <= 2 && placing.troop.電腦 <= 3 && placing.troop.電腦 >= 2, `一群 ${JSON.stringify(placing.troop)}`);
    assert.equal(placing.aloneNearGate, 0, '城門附近、草原走到里程石以前，一隻就好');
    if (leg === 'meadow') assert.ok(placing.pastMilestone > 100, '過了里程石就成群');
  });

test('用走的：最久兩分鐘多一點', async () => {
  for (const leg of FULL) {
    const { all } = await walk(leg, '--walk');
    assert.ok(all.最久沒看到 <= 135, `${leg} ${all.最久沒看到} 秒`);
  }
});

test('第三堂課打完、到吃草的那五頭之前，路邊不補怪，讓新人回血：課或野豬群搬了，這一段要跟著改', async () => {
  const { stdout } = await run(process.execPath, ['--input-type=module', '-e', `
    await import('./tests/load-map.js');
    const { STOP_AT } = await import('./terrain/land.js');
    const { LESSONS } = await import('./legs/meadow/loop-table.js');
    console.log(JSON.stringify([LESSONS.at(-1).boars[0].along, STOP_AT.herd]));`], { cwd: new URL('..', import.meta.url), env: { ...process.env, LEG: 'meadow' } });
  const [lesson, herd] = JSON.parse(stdout);
  assert.ok(QUIET.meadow.some(one => Array.isArray(one) && one[0] <= lesson + 1 && one[1] >= herd - 1), `${lesson}～${herd}`);
});

test('外城一隻都不多放', async () => assert.equal((await walk('outer-town')).placing.placed, 0));

test('表：每一段路都有一列，字看得懂，接得起來；替身都是打得倒的', () => {
  for (const leg of Object.keys(LEGS)) assert.ok(Object.hasOwn(ROAM, leg), leg);
  const known = ['boar', 'old', 'wolf', 'kobold', 'weed', ...Object.keys(STAND_INS)];
  for (const [leg, rows] of Object.entries(ROAM)) {
    let end = 0;
    for (const row of rows ?? []) {
      assert.ok(row.from >= end && row.to > row.from && OFTEN[row.often] && row.bold >= 0 && row.bold <= 10, `${leg} ${row.from}`);
      assert.ok(Object.keys({ ...row.foes, ...row.night?.foes }).every(kind => known.includes(kind)), leg);
      end = row.to;
    }
  }
  for (const kind of Object.values(STAND_INS)) assert.ok(['boar', 'old', 'wolf', 'kobold', 'weed'].includes(kind));
});

test('荒野：只有老野豬，一直在拱土；別處的走走停停', async () => {
  if (isOpen('barrens')) assert.deepEqual(Object.keys((await walk('barrens')).placing.kinds), ['old-boar']);
  const { strayPlace } = await import('../beasts/strays.js');
  const poses = does => new Set(Array.from({ length: 30 }, (_, i) => strayPlace({ x: 0, y: 0, within: 3, seed: 4, does }, i * 11, () => true).pose));
  assert.deepEqual([...poses(ROAM.barrens[0].does)], ['root']);
  assert.ok(poses().size > 1);
});
