import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import './load-map.js';
const { CameraClearance } = await import('../play/camera-clearance.js');
const { groundHeight, pointOnRoad } = await import('../terrain/land.js');
const { registerHouses } = await import('../places/floors.js');

const { x, y } = pointOnRoad(1200);
const eye = groundHeight(x, y) + 1.55;
const probe = (items, length = 4.6, up = 0.6) =>
  new CameraClearance().probe({ x, y, solids: [], walls: [], ...items }, eye, length, 0, up, length);

test('鏡頭：空路不動，薄柱、短欄與橋邊都會提早收鏡', () => {
  for (const length of [4.6, 5.2]) {
    assert.equal(probe({}, length), length);
    const pole = { x: x + 2.47, y, radius: 0.06 };
    const rail = { x: x + 3, y: y - 0.2, tx: 0, ty: 1, length: 0.4 };
    const bridge = { x: x + 4, y, tx: 0, ty: 1, halfWidth: 1, halfLength: 7 };
    assert.ok(probe({ solids: [pole] }, length) < 2.4);
    assert.ok(probe({ walls: [rail] }, length) < 3);
    assert.ok(probe({ bridge }, length) < 3);
    assert.equal(probe({ solids: [{ ...pole, x: x - 2 }] }, length), length);
  }
});

test('火堆、木墩、長凳這些矮的東西不推鏡頭', () => {
  const fire = { x: x + 2, y, radius: 0.55 };
  assert.ok(probe({ solids: [fire] }) < 2);
  assert.equal(probe({ solids: [{ ...fire, lens: 0 }] }), 4.6);
});

test('低橋欄看得過去，壓低視角仍擋住；向前探時取到下一棵樹', () => {
  const bridge = { x: x + 4, y, tx: 0, ty: 1, halfWidth: 1, halfLength: 7, height: eye - 1.55 };
  assert.equal(probe({ bridge }), 4.6);
  assert.ok(probe({ bridge }, 4.6, -1.3) < 3);
  const player = { x, y, solids: [{ x: x + 2, y: y + 1.8, radius: .2 }], walls: [] };
  const camera = new CameraClearance();
  assert.equal(camera.probe(player, eye, 4.6, 0, .6, 4.6), 4.6);
  assert.ok(camera.probe(player, eye, 4.6, 0, .6, 4.6, 0, 1.8) < 2);
});

test('屋簷比屋身早碰到向上抬的鏡頭', () => {
  registerHouses([{ x: x + 6, y, width: 5, depth: 4, turn: -Math.PI / 2, wall: 4, rise: 1, porch: true }]);
  assert.ok(probe({}, 4.6, 3) < probe({}, 4.6, 0));
  assert.ok(probe({}, 4.6, 0) < 4);
});

test('平台的邊線只擋走路，不擋鏡頭：上面沒有東西立著', async () => {
  const { registerDeck, deckRails } = await import('../places/floors.js');
  const up = groundHeight(x, y) + 1.2;
  registerDeck((px, py) => (Math.abs(px - x) < 3 && Math.abs(py - y) < 0.7 ? up : null), 'wood', [[{ x: x - 3, y: y + 0.75 }, { x: x + 3, y: y + 0.75 }]]);
  const rails = deckRails();
  assert.ok(rails.length, '走路還是擋');
  for (const { top } of rails) assert.ok(Math.abs(top - up) < 0.3, `${top}`);
  const camera = new CameraClearance();
  const player = { x, y, solids: [], walls: rails };
  assert.equal(camera.probe(player, up + 1.55, 0, 3.2, 0.6, 3.2), 3.2, '從邊線上面看過去');
});

// ---- 下面要裝 three r170（和頁面同一版），沒裝會略過

function findThree() {
  try {
    return pathToFileURL(createRequire(import.meta.url).resolve('three').replace(/three\.cjs$/, 'three.module.js')).href;
  } catch {
    return null;
  }
}
const three = findThree();
const skip = three ? false : '沒有裝 three';
if (three)
  registerHooks({
    resolve(name, context, next) {
      if (name === 'three') return { url: three, shortCircuit: true };
      if (name.startsWith('three/addons/')) return { url: new URL(`../examples/jsm/${name.slice(13)}`, three).href, shortCircuit: true };
      return next(name, context);
    },
  });
const { LEGS, loadMap } = await import('../legs/current.js');
const { offsetFrom } = await import('../lib/offset.js');
const land = await import('../terrain/land.js');
const DT = 1 / 60;
const SIZES = { 桌機: [1280, 720], 直拿: [390, 844], 橫拿: [844, 390], 平板: [820, 1180] };

// 一台真的鏡頭跟著一個人。walk(秒, 每秒幾公尺)：照鏡頭的方向往前走
async function stand([width, height], at, yaw, { solids = [], screens = [], bridge = null } = {}) {
  const { PerspectiveCamera, Vector3 } = await import('three');
  const { FollowCamera } = await import('../play/follow-camera.js');
  const camera = new PerspectiveCamera(62, width / height, 0.15, 9000);
  const view = new FollowCamera(camera, { distance: width < height ? 5.2 : 4.6 });
  view.clearance.screens = screens;
  const player = { ...at, heading: yaw, height: land.groundHeight(at.x, at.y), walls: [], solids, bridge, speed: 0, figure: { mesh: { traverse() {} }, drawSword() {} } };
  Object.assign(view, { yaw, height: player.height });
  let sinceTurn = 5;
  const p = {
    view, player, camera,
    walk(seconds, speed = 0) {
      for (let t = 0; t < seconds - DT / 2; t += DT) {
        player.speed = speed;
        player.x += Math.cos(view.yaw) * speed * DT;
        player.y += Math.sin(view.yaw) * speed * DT;
        player.height = land.groundHeight(player.x, player.y);
        view.update(DT, player, (sinceTurn += DT));
      }
      return p;
    },
    // 畫面朝的方向和前進的方向差幾度
    get off() {
      const to = camera.getWorldDirection(new Vector3());
      const turn = Math.atan2(-to.z, to.x) - view.yaw;
      return Math.abs((Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI);
    },
    get arm() {
      return camera.position.distanceTo(new Vector3(player.x, player.height + 1.55, -player.y));
    },
  };
  return p;
}
// 照上一格的遠近放在現在這個方向，會不會碰到東西。gapAt(x, y, 多高)：離實心的東西多遠
function wouldTouch({ player, camera }, arm, gapAt) {
  const from = { x: player.x, y: player.y, z: player.height + 1.55 };
  const to = { x: camera.position.x, y: -camera.position.z, z: camera.position.y };
  const now = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  for (let far = 0; far <= arm; far += 0.05) {
    const at = k => from[k] + ((to[k] - from[k]) * far) / now;
    if (gapAt(at('x'), at('y'), at('z')) < 0.25) return true;
  }
  return false;
}
const cityHere = async () => (await import('../places/city.js')).createCity({ name: 'phone' }, {});

for (const [name, size] of Object.entries(SIZES))
  test(`靠著門柱 → 放手 → 重新推前進（${name}）：站著不歪太多，一走就回正`, { skip }, async t => {
    const { solids, screens } = await cityHere();
    const { gate } = land.SPOTS;
    const most = { still: 0, soon: 0, later: 0 };
    for (const [side, ahead] of [[3.7, -2.3], [-3.7, -2.3]])
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const p = await stand(size, offsetFrom(gate, side, ahead), Math.atan2(gate.ty, gate.tx) + turn, { solids, screens });
        most.still = Math.max(most.still, p.walk(3).off);
        most.soon = Math.max(most.soon, p.walk(0.1, 4).off);
        most.later = Math.max(most.later, p.walk(0.2, 4).off);
      }
    t.diagnostic(`站著 ${most.still.toFixed(1)} 度，走 0.1 秒 ${most.soon.toFixed(1)}，0.3 秒 ${most.later.toFixed(1)}`);
    assert.ok(most.still < 30 && most.soon < 15 && most.later < 3, JSON.stringify(most));
  });

for (const name of ['桌機', '直拿'])
  test(`背貼著城牆跑出去（${name}）：一秒後鏡頭就退開，不會一直貼在身上`, { skip }, async () => {
    const { solids, screens } = await cityHere();
    const { gate } = land.SPOTS;
    for (const side of [3.7, -3.7])
      for (const turn of [0, 0.5, -0.5]) {
        const p = await stand(SIZES[name], offsetFrom(gate, side, -2.3), Math.atan2(gate.ty, gate.tx) + turn * Math.sign(side), { solids, screens });
        p.walk(3).walk(1, 6);
        assert.ok(p.arm > 1.8, `${side}、${turn}：還只離 ${p.arm.toFixed(2)} 公尺`);
      }
  });

test('靠著門柱打：照樣繞到旁邊看；打完站著，不留在打的時候的側位', { skip }, async () => {
  const { solids, screens } = await cityHere();
  const { gate } = land.SPOTS;
  const p = await stand(SIZES.直拿, offsetFrom(gate, 3.7, -2.3), Math.atan2(gate.ty, gate.tx), { solids, screens });
  const boar = { ...offsetFrom(gate, 3.7, -0.8), kind: 'boar', heading: 0, speed: 0, tall: 0.9, isAngry: true, chargesIn: null, sinceHit: 0, height: p.player.height };
  const fight = { isDrawn: true };
  p.view.battle = { fight, foes: [boar], mayPlay: true };
  p.walk(4);
  assert.ok(Math.abs(p.view.side) > 0.7 && p.arm > 2, `側 ${p.view.side}，離 ${p.arm}`);
  Object.assign(boar, { isGone: true, isAngry: false });
  fight.isDrawn = false;
  p.walk(4);
  assert.ok(Math.abs(p.view.side) < 0.5 && p.off < 30, `側 ${p.view.side}，歪 ${p.off}`);
});

test('離橋很遠、在樹旁邊轉鏡頭：沒有要碰到樹幹就慢慢收近，不會一格就跳；也不會進到樹幹裡', { skip }, async () => {
  const { trunksNear } = await import('../terrain/planting.js');
  const at = pointOnRoad(land.STOP_AT.bridge);
  const bridge = { ...at, halfLength: 6, halfWidth: 0.8, height: groundHeight(at.x, at.y) + 0.6 };
  const from = pointOnRoad(700);
  const trunks = [[0, 0], [15, 0], [0, 15]].flatMap(([dx, dy]) => trunksNear(from.x + dx, from.y + dy)).slice(0, 6);
  assert.ok(trunks.length > 2);
  for (const { x: tx, y: ty, radius } of trunks)
    for (const way of [0, 1.5, 3, 4.5]) {
      const p = await stand(SIZES.直拿, { x: tx + Math.cos(way) * (radius + 0.7), y: ty + Math.sin(way) * (radius + 0.7) }, way, { bridge });
      const near = trunksNear(p.player.x, p.player.y);
      p.walk(1);
      let before = p.arm;
      for (let i = 0; i < 63; i++) {
        p.view.turn({ yaw: 0.1, tilt: 0 });
        p.view.update(DT, p.player, 0);
        if (before - p.arm >= 0.4) assert.ok(wouldTouch(p, before, (cx, cy) => Math.min(...near.map(trunk => Math.hypot(cx - trunk.x, cy - trunk.y) - trunk.radius))), `沒有要碰到樹幹，一格收了 ${before - p.arm}`);
        for (const trunk of trunks) assert.ok(Math.hypot(p.camera.position.x - trunk.x, -p.camera.position.z - trunk.y) > trunk.radius, '鏡頭在樹幹裡');
        before = p.arm;
      }
      assert.equal(p.view.clearance.rails.length, 0, '遠處的橋欄不算');
    }
});

// 人站在那裡一直轉鏡頭。every：隔幾格才轉一次，手指的事件不是每一格都有。look(p, 上一格多遠, 附近的屋子)
async function spin(size, at, yaw, rate, look, { every = 1, frames = 6.4 / Math.abs(rate) } = {}) {
  const { floorHeight, housesNear } = await import('../places/floors.js');
  const p = await stand(size, at, yaw);
  p.player.height = p.view.height = floorHeight(at.x, at.y) ?? p.player.height;
  const houses = housesNear(at, 12);
  for (let i = 0; i < 180; i++) p.view.update(DT, p.player, 5);
  for (let i = 0, before = p.arm; i < frames; i++, before = p.arm) {
    p.view.turn({ yaw: i % every ? 0 : rate * every, tilt: 0 });
    p.view.update(DT, p.player, 0);
    look(p, before, (cx, cy, up) => Math.min(...houses.map(h => Math.max(Math.abs((cx - h.x) * h.cos + (cy - h.y) * h.sin) - h.width / 2, Math.abs((cx - h.x) * h.sin - (cy - h.y) * h.cos) - h.depth / 2, up - h.floor - h.wall))), i);
  }
}
async function doors(...spots) {
  const { HOUSES, atDoorOf } = await import('../places/horunka-plan.js');
  const { isInWalls } = await import('../places/floors.js');
  return HOUSES.flatMap((_, i) => spots.map(([away, side]) => atDoorOf(i, away, side))).filter(at => !isInWalls(at.x, at.y));
}

test('在村子裡快速拖鏡頭：不會穿進房子；沒有要碰到就不會一格跳到眼前', { skip }, async () => {
  const { HOUSES, atDoorOf } = await import('../places/horunka-plan.js');
  const EAVES = 0.5;
  const look = (p, before, toWalls, i) => {
    const { x: cx, y: up, z } = p.camera.position;
    assert.ok(toWalls(cx, -z, up) > 0, `第 ${i} 格，鏡頭在屋子裡 ${-toWalls(cx, -z, up)} 公尺`);
    return before - p.arm < 0.4 || wouldTouch(p, before, (...at) => toWalls(...at) - EAVES);
  };
  const door = atDoorOf(2, 1.5, 0);
  const out = Math.atan2(door.y - HOUSES[2].y, door.x - HOUSES[2].x);
  for (const size of [SIZES.桌機, SIZES.直拿]) {
    for (const rate of [0.078, -0.078]) await spin(size, door, out - Math.sign(rate) * 1.8, rate, (...now) => assert.ok(look(...now), '沒有要碰到屋子，一格就收了一大段'));
    for (const at of await doors([1.5, 0], [1.2, 1.6], [3.5, 1])) for (const rate of [0.03, -0.15]) await spin(size, at, 0, rate, look);
  }
});

test('手指的事件隔一格才來：鏡頭不會剛收近又伸出去', { skip }, async t => {
  const { trunksNear } = await import('../terrain/planting.js');
  const from = pointOnRoad(700);
  const trunks = [[0, 0], [15, 0], [0, 15]].flatMap(([dx, dy]) => trunksNear(from.x + dx, from.y + dy)).slice(0, 6);
  const spots = {
    樹旁: trunks.flatMap(({ x: tx, y: ty, radius }) => [0, 1.5, 3, 4.5].map(way => [{ x: tx + Math.cos(way) * (radius + 0.7), y: ty + Math.sin(way) * (radius + 0.7) }, way])),
    門口: (await doors([1.5, 0], [1.2, 1.6], [3.5, 1])).map(at => [at, 0]),
  };
  const MOST = { 樹旁: 212, 門口: 383 }; // 還沒有底線的時候，照這樣數是幾次
  for (const [where, list] of Object.entries(spots)) {
    let jolts = 0;
    for (const size of [SIZES.桌機, SIZES.直拿])
      for (const [at, yaw] of list)
        for (const rate of [0.1, -0.1]) {
          let cameIn = -99;
          await spin(size, at, yaw, rate, (p, before, _, i) => {
            if (before - p.arm > 0.02) cameIn = i;
            if (p.arm - before > 0.02 && i - cameIn < 15) {
              jolts++;
              cameIn = -99;
            }
          }, { every: 2, frames: 180 });
        }
    t.diagnostic(`${where} ${jolts} 次`);
    assert.ok(jolts <= MOST[where], `${where}：四分之一秒內收近又伸出去 ${jolts} 次`);
  }
});

test('有一格沒有過時間（dt 是 0）：之後照常轉、照常退回去', { skip }, async () => {
  for (const size of [SIZES.桌機, SIZES.直拿]) {
    const p = await stand(size, pointOnRoad(1200), 0);
    const before = p.walk(2).arm;
    p.view.update(0, p.player, 5);
    for (const yaw of [0.02, -0.02])
      for (let i = 0; i < 40; i++) {
        p.view.turn({ yaw, tilt: 0 });
        p.view.update(DT, p.player, 0);
      }
    p.walk(3);
    assert.ok(Math.abs(p.arm - before) < 0.01, `原來 ${before}，後來 ${p.arm}`);
    assert.deepEqual(Object.keys(p.view).filter(key => Number.isNaN(p.view[key])), []);
  }
});

test('看新劍看到一半，坐下、倒下、出招、閃避、喝藥：鏡頭馬上回來，之後不會又亮一次', { skip }, async () => {
  const rests = { 坐下: ({ player }) => (player.seat = {}), 倒下: ({ player }) => (player.isDown = true), 喝藥: ({ player }) => (player.isDrinking = true), 出招: ({ fight }) => (fight.move = {}), 閃避: ({ fight }) => (fight.slide = {}) };
  for (const [what, start] of Object.entries(rests)) {
    const p = await stand(SIZES.直拿, pointOnRoad(1200), 0);
    const fight = { isDrawn: false, move: null, slide: null };
    p.view.battle = { fight, foes: [], mayPlay: true };
    const run = seconds => {
      for (let t = 0; t < seconds; t += DT) {
        p.player.stance = fight.move || fight.slide ? {} : null;
        p.view.presentBlade(p.player);
        p.walk(DT);
      }
    };
    p.view.showHip();
    run(1);
    assert.equal(p.view.presenting, true, '平常會亮');
    start({ player: p.player, fight });
    run(DT);
    assert.equal(p.view.presenting, false, `${what}：姿勢和鏡頭同一格放手`);
    run(0.05);
    Object.assign(p.player, { seat: null, isDown: false, isDrinking: false });
    Object.assign(fight, { move: null, slide: null });
    run(0.05);
    assert.equal(p.view.presenting, false, what);
    run(0.9);
    assert.equal(p.view.hip, null, what);
  }
});

test('縮小的那句話、蓋到牠就讓開：只有用手指玩的才有', { skip }, async () => {
  const { PerspectiveCamera } = await import('three');
  const { Effects } = await import('../fight/effects.js');
  Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720 });
  const classes = new Set(['on', 'teaches']);
  const words = { style: {}, matches: () => true, classList: { toggle: (one, is) => (is ? classes.add(one) : classes.delete(one)) }, getBoundingClientRect: () => ({ left: 0, right: 1280, top: 0, bottom: 720 }) };
  const boar = { x: x + 1.5, y, height: 0, tall: 0.9, life: 160, fullLife: 160, chargesIn: null, isAngry: false, awake: true };
  const node = () => ({ style: {}, append() {}, firstChild: {}, lastChild: { append() {} } });
  globalThis.document = { createElement: node };
  const camera = new PerspectiveCamera(62, 1280 / 720, 0.15, 9000);
  camera.position.set(x - 3, 2, -y);
  camera.lookAt(x + 1.5, 0.5, -y);
  camera.updateMatrixWorld();
  for (const isTouch of [false, true]) {
    classes.delete('close');
    words.style = {};
    const effects = new Effects({ scene: { add() {} }, layer: node(), words, isTouch });
    effects.update(DT, { player: { x, y, stance: {}, figure: { held: {} } }, foes: [boar], camera, move: null, isReady: true });
    assert.deepEqual([classes.has('close'), words.style.visibility === 'hidden'], [isTouch, isTouch]);
  }
});

test('從城裡那一側看，門樓和城牆一樣擋得住鏡頭', { skip }, async t => {
  t.after(() => loadMap(process.env.LEG));
  const sides = { 'outer-town': ['createGate', 'outer-town'], 'river-road': ['createCityAround', 'river-road'] };
  for (const [leg, [build]] of Object.entries(sides).filter(([leg]) => Object.hasOwn(LEGS, leg))) {
    await loadMap(leg);
    const { [build]: make } = await import(`../legs/${leg}/places.js`);
    const { solids, screens } = make({ name: 'phone' }, {});
    assert.ok(screens?.length > 6, `${leg} 沒有接上`);
    const { gate } = land.SPOTS;
    const p = await stand(SIZES.直拿, offsetFrom(gate, 3.2, -12), Math.atan2(-gate.ty, -gate.tx), { solids, screens });
    p.walk(3);
    const [dx, dy] = [p.camera.position.x - gate.x, -p.camera.position.z - gate.y];
    assert.ok(dx * gate.tx + dy * gate.ty < -11, `${leg}：鏡頭進到門樓裡了`);
  }
});
