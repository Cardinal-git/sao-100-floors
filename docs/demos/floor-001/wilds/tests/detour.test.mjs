// 居民繞路：走得過去就走直線，有房子就繞，圍起來了就不走。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createObstacles, findDetour, searchDetour } from '../people/detour.js';
import { createWall } from '../lib/walls.js';

const from = { x: 0, y: 0 };
const to = { x: 20, y: 0 };
const clearance = (path, solid) => {
  let least = Infinity;
  for (let i = 1; i < path.length; i++)
    for (let t = 0; t <= 1; t += 0.01) {
      const [a, b] = [path[i - 1], path[i]];
      least = Math.min(least, Math.hypot(a.x + (b.x - a.x) * t - solid.x, a.y + (b.y - a.y) * t - solid.y) - solid.radius);
    }
  return least;
};

test('中間沒有東西就走直線', () => {
  assert.deepEqual(findDetour(from, to, createObstacles({ solids: [] })), [to]);
});

test('中間有房子就繞過去，不會多走太遠', () => {
  const house = { x: 10, y: 0.4, radius: 3.4 };
  const path = [from, ...findDetour(from, to, createObstacles({ solids: [house] }))];
  assert.ok(path.length > 2);
  assert.ok(clearance(path, house) > 0.25, `離房子 ${clearance(path, house).toFixed(2)}`);
  const long = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i].x, p.y - path[i].y), 0);
  assert.ok(long < 23, `走了 ${long.toFixed(1)}`);
});

test('欄杆不會跨過去，從頭或尾繞', () => {
  const fence = createWall({ x: 10, y: -4 }, { x: 10, y: 9 });
  const path = [from, ...findDetour(from, to, createObstacles({ solids: [], walls: [fence] }))];
  assert.ok(
    path.some(({ y }) => y < -4),
    '從比較近的那一頭繞',
  );
});

test('欄杆很長也會繞：近的地方找不到，就看遠一點', () => {
  const fence = createWall({ x: 10, y: -24 }, { x: 10, y: 60 });
  const path = findDetour(from, to, createObstacles({ solids: [], walls: [fence] }));
  assert.ok(path?.some(({ y }) => y < -24));
});

test('一開始就貼著的東西不算：從椅子站起來走得掉', () => {
  const chair = { x: 0.1, y: 0, radius: 0.3 };
  assert.deepEqual(findDetour(from, to, createObstacles({ solids: [chair] })), [to]);
});

test('整圈圍住就說走不到；找路可以分很多次做', () => {
  const ring = Array.from({ length: 40 }, (_, i) => ({ x: 20 + 4 * Math.cos(i * 0.157), y: 4 * Math.sin(i * 0.157), radius: 0.5 }));
  const obstacles = createObstacles({ solids: ring });
  assert.equal(findDetour(from, to, obstacles), null);
  let rests = 0;
  for (const search = searchDetour(from, to, obstacles); !search.next().done;) rests++;
  assert.ok(rests > 20, `停了 ${rests} 次`);
});

test('很遠的窄碼頭：格子放大到兩公尺，還是走得到尾端', () => {
  // 四百公尺外、斜斜伸進水裡的碼頭，三面有邊線。終點那一格的中心會落在水裡
  const [c, s] = [Math.cos(0.15), Math.sin(0.15)];
  const at = (forward, right) => ({ x: c * (400 + forward) + s * right, y: s * (400 + forward) - c * right });
  for (const long of [12, 12.34, 12.68]) {
    const corners = [at(0, -1.8), at(long + 0.1, -1.8), at(long + 0.1, 1.8), at(0, 1.8)];
    const isBlocked = (x, y) => {
      const forward = x * c + y * s - 400;
      return forward > 0 && !(Math.abs(x * s - y * c) < 1.7 && forward < long);
    };
    const walls = [0, 1, 2].map(k => createWall(corners[k], corners[k + 1]));
    const obstacles = createObstacles({ solids: [{ x: 200 * c, y: 200 * s, radius: 6 }], walls, isBlocked });
    const goal = at(long - 0.35, 0.2);
    assert.deepEqual(findDetour(from, goal, obstacles)?.at(-1), goal, `碼頭長 ${long}`);
  }
});
