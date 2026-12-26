// 作息表與動物的站位。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './load-map.js';
import { readFileSync } from 'node:fs';
const { distanceToRoad } = await import('../terrain/land.js');
const { placeInHerd } = await import('../legs/meadow/boar-places.js');
const { periodOf, whereabouts } = await import('../beasts/routine.js');
const { trailBetween } = await import('../beasts/trails.js');
const land = await import('../terrain/land.js');

const table = JSON.parse(readFileSync(new URL('../legs/meadow/routine.json', import.meta.url)));
const find = (id, options) => whereabouts(table, options).find(group => group.id === id);

test('作息表每個地點都存在，每個時刻都有答案', () => {
  for (const group of table.groups) {
    for (const entry of [...group.plan, ...group.rain]) {
      assert.ok(land.SPOTS[entry.at], entry.at);
      assert.ok(entry.say);
    }
  }
  for (let hour = 0; hour < 24; hour += 0.25) {
    for (const rain of [false, true]) assert.equal(whereabouts(table, { hour, rain }).length, table.groups.length);
  }
});

test('野豬一天換四個地方，下雨全在泥塘', () => {
  const at = (hour, rain) => find('boars', { hour, rain }).at;
  assert.deepEqual([6, 12, 18, 23, 2].map(hour => at(hour)), ['log-bridge', 'herd-meadow', 'wallow', 'field', 'field']);
  for (const hour of [6, 12, 18, 23]) assert.equal(at(hour, true), 'wallow');
});

test('走路要花時間，時鐘快的世界走得比較久', () => {
  const at = clockScale => find('boars', { hour: 16.4, clockScale, distanceBetween: () => 1400 });
  assert.equal(at(6).doing, 'travel');
  assert.equal(at(1).doing, 'wallow');
  assert.equal(periodOf(table, 2), 'night');
  assert.equal(periodOf(table, 17), 'dusk');
});

test('第一次遇見的野豬離路夠近，又不會一走過去就惹到', () => {
  const herd = find('boars', { hour: 12 });
  const distances = [];
  for (let i = 0; i < herd.count; i++) {
    for (let clock = 0; clock < 120; clock += 5) {
      const boar = placeInHerd(herd, i, clock);
      distances.push(land.nearestOnRoad(boar.x, boar.y).distance);
    }
  }
  assert.ok(Math.min(...distances) > 1.5, `最近 ${Math.min(...distances)}`);
  assert.ok(Math.min(...distances) < 8);
});

test('傍晚的狼站在天際線上，從路上看得到，又不會太靠近路', () => {
  const seenFrom = land.STOP_AT.wolf - 104;
  for (const angle of [0.62, 0.51, 0.74, 0.88]) {
    const spot = land.skylinePoint(seenFrom, angle);
    const shoulders = { x: spot.x, y: spot.y, z: land.groundHeight(spot.x, spot.y) + 0.8 };
    assert.ok(land.canSee(land.eyeOnRoad(seenFrom), shoulders, { throughTrees: true }));
    assert.ok(land.nearestOnRoad(spot.x, spot.y).distance > 9);
  }
});

test('換地方時走橋過溪', () => {
  const { points } = trailBetween('log-bridge', 'wallow');
  const bridge = land.pointOnRoad(land.STOP_AT.bridge);
  const wet = points.filter(([x, y]) => land.distanceToStream(x, y) < 3);
  for (const [x, y] of wet) assert.ok(Math.hypot(x - bridge.x, y - bridge.y) < 6);
});

test('落單的野豬：沒人時在路上，有人靠近就歸隊，跑步的人讓牠更早走', () => {
  const herd = { id: 'boars', at: 'herd-meadow', doing: 'graze' };
  const spotFor = visitor => placeInHerd(herd, 0, 40, visitor);
  const alone = spotFor({ along: 100, speed: 0 });
  assert.ok(distanceToRoad(alone.x, alone.y) < 1.5);
  const startsLeavingAt = speed => {
    for (let along = 300; along < 560; along++) if (spotFor({ along, speed }).hurries) return along;
    return Infinity;
  };
  assert.ok(startsLeavingAt(8.4) < startsLeavingAt(4.6));
  const joined = spotFor({ along: startsLeavingAt(8.4), speed: 8.4 });
  assert.ok(distanceToRoad(joined.x, joined.y) > 4);
});
