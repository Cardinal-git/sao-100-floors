// 外城西半：路走得通、居民站得住、安全的線畫對。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.LEG = 'outer-town'; // 每個測試檔是獨立的程序，只影響這一個
await import('./load-map.js');
const land = await import('../terrain/land.js');
const { trunksNear } = await import('../terrain/planting.js');
const { HOUSES, atDoorOf, onRidge } = await import('../legs/outer-town/plan.js');
const { isBeyondLine, SAFE_LINE } = await import('../legs/outer-town/line.js');
const { RESIDENTS } = await import('../legs/outer-town/residents.js');
const { PLACE_LINES } = await import('../legs/outer-town/story.js');
const { LOOKS } = await import('../people/looks.js');
const { POSES } = await import('../people/poses.js');
const { isBuiltOn } = await import('../places/floors.js');

const { ROAD_LENGTH, SPOTS, STOPS, pointOnRoad } = land;

test('路上沒有房子、沒有樹，坡走得上去', () => {
  for (let along = 0; along < ROAD_LENGTH; along += 3) {
    const p = pointOnRoad(along);
    assert.ok(!isBuiltOn(p.x, p.y, 1.6), `${along} 公尺有房子`);
    for (const trunk of trunksNear(p.x, p.y)) assert.ok(Math.hypot(trunk.x - p.x, trunk.y - p.y) > trunk.radius + 1.2, `${along} 公尺有樹`);
  }
});

test('房子不疊在一起', () => {
  HOUSES.forEach((a, i) => HOUSES.slice(i + 1).forEach(b => {
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > (a.width + b.width) / 2 - 1.2, `${a.name || a.along} 和 ${b.name || b.along}`);
  }));
});

test('每位居民都有長相，姿勢都存在，站的地方不在牆裡、也不在線外', () => {
  for (const { name, look, plan, lines } of RESIDENTS) {
    assert.ok(LOOKS[look], name);
    assert.ok(lines.first && lines.then.length, name);
    for (const { from, at, pose } of plan) {
      if (!at) continue;
      assert.ok(POSES[pose], `${name} ${pose}`);
      const isInside = HOUSES.some(({ x, y, turn, width, depth }) => {
        const dx = at.x - x;
        const dy = at.y - y;
        const px = dx * Math.cos(turn) + dy * Math.sin(turn);
        const pz = dx * Math.sin(turn) - dy * Math.cos(turn);
        return Math.abs(px) < width / 2 && Math.abs(pz) < depth / 2;
      });
      assert.ok(!isInside, `${name} ${from} 點站在牆裡`);
      assert.ok(!isBeyondLine(at.x, at.y), `${name} ${from} 點站在白石頭外面`);
    }
  }
});

test('安全的線：家和城門在裡面，橡樹和缺口在外面', () => {
  for (const id of ['farmhouse', 'hut', 'gate', 'green']) assert.ok(!isBeyondLine(SPOTS[id].x, SPOTS[id].y), id);
  for (const id of ['oak', 'gap', 'outside-gap']) assert.ok(isBeyondLine(SPOTS[id].x, SPOTS[id].y), id);
  assert.ok(SAFE_LINE.length >= 4);
});

test('每個停點都有一句話，屋頂上的羊真的在屋脊上', () => {
  for (const { id } of STOPS) assert.ok(PLACE_LINES[id], id);
  const ridge = onRidge('goat-roof', 3.5);
  const ground = land.groundHeight(ridge.x, ridge.y);
  assert.ok(ridge.height > ground + 5 && ridge.height < ground + 8);
  assert.ok(atDoorOf('soup').x);
});
