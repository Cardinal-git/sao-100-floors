// 地形：路走得通、看不穿、沒有假的路和水。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './load-map.js';
const land = await import('../terrain/land.js');
const { trunksNear } = await import('../terrain/planting.js');

const { ROAD_LENGTH, STOPS, STOP_AT, STREAM, TOWER } = land;
const every = (step, visit) => { for (let along = 0; along < ROAD_LENGTH; along += step) visit(along); };

test('路長照藍圖，坡走得上去', () => {
  assert.ok(Math.abs(ROAD_LENGTH - 3310) < 40);
  let steepest = 0;
  every(6, along => {
    const rise = Math.abs(land.eyeOnRoad(along + 6).z - land.eyeOnRoad(along).z) / 6;
    steepest = Math.max(steepest, rise);
  });
  assert.ok(steepest < 0.3, `最陡 ${steepest}`);
});

test('在路上任何一點，往前最多看得到一個停點', () => {
  const targets = STOPS.map(stop => {
    const p = land.pointOnRoad(stop.along);
    return { x: p.x, y: p.y, z: land.groundHeight(p.x, p.y) + 2, along: stop.along };
  });
  every(20, along => {
    const eye = land.eyeOnRoad(along);
    const ahead = targets.filter(target => target.along > along + 15 && land.canSee(eye, target));
    assert.ok(ahead.length <= 1, `在 ${along} 公尺看得到 ${ahead.length} 個`);
  });
});

test('迷宮塔只在里程石附近看得到', () => {
  const top = { x: TOWER.x, y: TOWER.y, z: TOWER.height * 0.8 };
  const seenFrom = [];
  every(10, along => { if (land.canSee(land.eyeOnRoad(along), top)) seenFrom.push(along); });
  assert.ok(seenFrom.length > 5);
  assert.ok(seenFrom.every(along => Math.abs(along - STOP_AT.milestone) < 110), seenFrom.join());
});

test('里程石的缺口裡是塔：遠山不擋在望塔的那條線上', () => {
  // 山要靠 three 才蓋得出來，這裡只讀那四道的位置；中心、半長照塔身寬再留一點
  const source = readFileSync(new URL('../places/escarpments.js', import.meta.url), 'utf8');
  const [, table] = source.match(/HEATH_RANGES = (\[[\s\S]*?\n\]);/);
  const ranges = JSON.parse(table.replace(/,(\s*\])/g, '$1'));
  assert.equal(ranges.length, 4);
  const { x, y } = land.SPOTS.milestone;
  for (const [cx, cy, half, depth] of ranges) for (const at of [cy - depth, cy, cy + depth]) {
    const share = (at - y) / (TOWER.y - y);
    const line = x + (TOWER.x - x) * share;
    assert.ok(Math.abs(cx - line) - half > TOWER.radius * share + 60, `(${cx}, ${cy}) 擋到塔了`);
  }
});

test('算得出自己走到第幾公尺', () => {
  every(7, along => {
    for (const right of [0, 6, -9]) {
      const p = land.pointOnRoad(along, right);
      assert.ok(Math.abs(land.nearestOnRoad(p.x, p.y).along - along) < 3, `${along}／${right}`);
    }
  });
});

test('路面沒有斷，溪往低處流', () => {
  every(2, along => {
    const p = land.pointOnRoad(along);
    assert.ok(land.distanceToRoad(p.x, p.y) < 1.6, `${along} 公尺`);
  });
  const { waterLevel } = land.land();
  for (let i = 1; i < waterLevel.length; i++) assert.ok(waterLevel[i] < waterLevel[i - 1]);
});

test('除了真的路和溪，沒有假的', () => {
  const toStream = (x, y) => Math.min(...STREAM.map(([sx, sy]) => Math.hypot(sx - x, sy - y)));
  for (let x = -3950; x < -1700; x += 5) {
    for (let y = -2500; y < 550; y += 5) {
      const nearest = land.nearestOnRoad(x, y);
      const onOpenStretch = nearest.along > 1 && nearest.along < STOP_AT.fork - 60;
      if (nearest.distance > 9 && onOpenStretch) assert.ok(land.distanceToRoad(x, y) > 4, `假路 ${x},${y}`);
      if (land.distanceToStream(x, y) < 2) assert.ok(toStream(x, y) < 6, `假溪 ${x},${y}`);
    }
  }
});

test('路中央沒有樹', () => {
  every(3, along => {
    const p = land.pointOnRoad(along);
    for (const trunk of trunksNear(p.x, p.y)) {
      assert.ok(Math.hypot(trunk.x - p.x, trunk.y - p.y) > trunk.radius + 1.2, `${along} 公尺`);
    }
  });
});

test('高度圖和各種距離圖沒有壞值：格數是偶數的那幾段，最後一列也要算到', () => {
  for (const [name, grid] of Object.entries(land.land())) {
    if (ArrayBuffer.isView(grid)) assert.ok(grid.every(Number.isFinite), `${name} 有壞值`);
  }
});
