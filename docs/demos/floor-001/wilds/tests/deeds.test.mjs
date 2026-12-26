// 全層十二段路的小事：名稱記在同一個網址裡，兩件事不能同名。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROAM } from '../beasts/roam-table.js';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LEGS = fs.readdirSync(path.join(HERE, 'legs'), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(({ name }) => name);
const isWhole = Object.keys(ROAM).every(leg => LEGS.includes(leg)); // 十二段路都放進來了沒有
const read = name => fs.readFileSync(path.join(HERE, name), 'utf8');
const named = (text, pattern) => [...text.matchAll(pattern)].flatMap(([, inside]) => [...inside.matchAll(/'([a-z][a-z0-9_-]*)'/g)].map(([, name]) => name));

// 一段路會記下哪些事
const madeIn = file => {
  const text = read(file);
  return new Set([...named(text, /done\.add\(([^;]*?)\);/g), ...named(text, /#once\(\s*('[^']*')/g)]);
};
const filesOf = leg => fs.readdirSync(path.join(HERE, 'legs', leg)).filter(name => name.endsWith('.js')).map(name => `legs/${leg}/${name}`);
const made = new Map([['play/deeds.js', madeIn('play/deeds.js')], ...LEGS.map(leg => [leg, new Set(filesOf(leg).flatMap(file => [...madeIn(file)]))])]);

test('做過的事，全層沒有兩段路用同一個名稱', () => {
  const owner = new Map();
  for (const [where, names] of made)
    for (const name of names) {
      assert.ok(!owner.has(name), `「${name}」在 ${owner.get(name)} 和 ${where} 都有`);
      owner.set(name, where);
    }
  assert.ok(owner.size > 8 * LEGS.length, `只找到 ${owner.size} 件，可能是寫法變了`);
});

test('居民事後會提起的事，真的有地方做得到', { skip: !isWhole && '有的要在還沒開的路上做' }, () => {
  const all = new Set([...made.values()].flatMap(names => [...names]));
  for (const leg of LEGS) {
    const text = read(`legs/${leg}/residents.js`);
    for (const [, inside] of text.matchAll(/after: \{([\s\S]*?)\n? *\},?\n/g))
      for (const [, name] of inside.matchAll(/(?:^|[{,]\s*|\n\s*)'?([a-z][a-z0-9_-]*)'?: ['`]/g))
        assert.ok(all.has(name) || read(`legs/${leg}/deeds.js`).includes(`talk('${name}')`), `${leg} 的人會提到「${name}」，沒有地方做得到`);
  }
});
