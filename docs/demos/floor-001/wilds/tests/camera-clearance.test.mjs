import test from 'node:test';
import assert from 'node:assert/strict';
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
