// 每換一段路，手機要重新下載共用的檔案（外殼的框不留快取）。所以這幾個檔有上限，變胖了這裡會說
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const at = name => new URL(`../${name}`, import.meta.url);
const KB = name => statSync(at(name)).size / 1000;

test('手機每段路都要抓的檔案沒有變胖', () => {
  const most = {
    'people/figures/traveller-low.bin': 220,
    'people/kit/people.motion': 190,
    'people/kit/people-low.kit': 290,
    'people/kit/people-low.webp': 50,
    'places/surfaces/castle_stone.webp': 70,
    'places/surfaces/roof.webp': 55,
    'places/surfaces/oak_wood.webp': 30,
  };
  for (const [name, limit] of Object.entries(most)) assert.ok(KB(name) < limit, `${name} 有 ${KB(name).toFixed(0)} KB，上限 ${limit}`);
});

test('主角全身共用一份骨架', () => {
  for (const level of ['low', 'high']) assert.equal(JSON.parse(readFileSync(at(`people/figures/traveller-${level}.json`))).skins.length, 1);
});
