// 換段不換頁：從別段路換過來，地形、樹、房子要和重新開一頁完全一樣，換回去也一樣。
// 新加的東西如果在載入時就照地圖算死（沒寫在 legs/current.js 的 onLeg、perLeg 裡），這裡會不一樣
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { LEGS, isOpen } from '../legs/current.js';
import { digestOf, plansOf } from './leg-digest.js';

const run = promisify(execFile);
const script = fileURLToPath(new URL('./leg-digest.js', import.meta.url));
const freshly = async leg => JSON.parse((await run(process.execPath, [script, '--print', leg])).stdout);

test('每一段路換來換去，和重新開一頁一樣', async () => {
  const legs = Object.keys(LEGS);
  const fresh = Object.fromEntries(await Promise.all(legs.map(async leg => [leg, await freshly(leg)])));
  const order = [...legs, ...[...legs].reverse()]; // 每一段都去兩次，第二次從另一頭來
  for (const leg of order) assert.deepEqual(await digestOf(leg), fresh[leg], leg);
});

test('幾段路共用的平面圖，寫的是哪幾段就是哪幾段；只有一段用的不必寫', () => {
  const usedBy = {};
  for (const leg of Object.keys(LEGS)) for (const plan of plansOf(leg)) (usedBy[plan] ??= []).push(leg);
  for (const [plan, legs] of Object.entries(usedBy)) {
    const text = readFileSync(new URL(plan), 'utf8');
    if (!/register(Houses|Deck)\(/.test(text)) continue;
    const told = text.match(/const LEGS_HERE = \[([^\]]+)\]/)?.[1].match(/[\w-]+/g).filter(isOpen); // 還沒開的路先不算
    assert.deepEqual([...(told ?? legs.slice(0, 1))].sort(), [...legs].sort(), plan.split('/wilds/')[1]);
    const count = pattern => text.match(pattern)?.length ?? 0;
    if (told) assert.equal(count(/LEGS_HERE\b/g) - 1, count(/^register(Houses|Deck)\(/gm), `${plan} 有一筆登記沒寫是哪幾段`);
  }
});
