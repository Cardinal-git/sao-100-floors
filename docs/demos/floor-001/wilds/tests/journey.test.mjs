import test from 'node:test';
import assert from 'node:assert/strict';
import './load-map.js';
const { FirstJourney } = await import('../legs/meadow/first-journey.js');
const { ROAD_LENGTH, STOP_AT } = await import('../terrain/land.js');
const { DESKTOP, LAPTOP, PHONE } = await import('../view/quality.js');

const START = 15.83;

// 一路用固定秒數走到 along，沿路問時鐘
function walkTo(journey, along, { seconds, hasMetWolves = false }) {
  let hour = START;
  for (let step = 1; step <= 100; step++) {
    hour += (seconds / 100 / 3600) * 6;
    hour = journey.adjust(hour, (along * step) / 100, hasMetWolves);
  }
  return hour;
}

test('跑步的人到狼丘時，狼已經上了坡線', () => {
  const hour = walkTo(new FirstJourney(START), STOP_AT.wolf - 112, { seconds: 270 });
  assert.ok(hour >= 16.4, `到的時候是 ${hour.toFixed(2)} 時`);
});

test('一路停下來看的人，太陽在遇到狼之前不下山', () => {
  const hour = walkTo(new FirstJourney(START), STOP_AT.wolf - 112, { seconds: 3000 });
  assert.equal(hour, 17.35);
});

test('走到霍倫卡時正好可以敲五點的鐘', () => {
  const hour = walkTo(new FirstJourney(START), ROAD_LENGTH, { seconds: 390, hasMetWolves: true });
  assert.equal(Math.floor(hour), 17);
});

test('玩家自己調過時刻就不再動時鐘', () => {
  const journey = new FirstJourney(START);
  journey.end();
  assert.equal(journey.adjust(11, ROAD_LENGTH, false), 11);
});

test('地面每塊的格數是偶數，層與層才接得起來', () => {
  for (const quality of [DESKTOP, LAPTOP, PHONE]) assert.equal(quality.ground.cellsPerTile % 2, 0, quality.name);
});
