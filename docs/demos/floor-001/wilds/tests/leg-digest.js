// 這一段路的地形、樹、房子算成一小段指紋。同一段路不管是重新開一頁、還是從別段路換過來，都要一樣（tests/change-leg.test.mjs）
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { LEG_ID, loadMap } from '../legs/current.js';

// 從 scene.js 一路引用到的檔案
function reachOf(file, seen = new Set()) {
  if (seen.has(file.href)) return seen;
  seen.add(file.href);
  for (const [, name] of readFileSync(file, 'utf8').matchAll(/^(?:import|export) [^;]*?from '(\.[^']+)';/gms)) reachOf(new URL(name, file), seen);
  return seen;
}

export const plansOf = leg => [...reachOf(new URL(`../legs/${leg}/scene.js`, import.meta.url))].filter(name => /plan\.js$/.test(name));

export async function digestOf(leg) {
  await loadMap(leg);
  for (const name of plansOf(leg)) await import(name);
  const land = await import('../terrain/land.js');
  const { plantEverything } = await import('../terrain/planting.js');
  const { doorsNear, floorHeight, isBuiltOn } = await import('../places/floors.js');
  const { trailBetween } = await import('../beasts/trails.js');
  const { ROAD, STOPS, SPOTS, STREAM, FALSE_TRAILS, WORM_PATCHES, BOX, pointOnRoad } = land;
  const spots = Object.keys(SPOTS);
  const along = Array.from({ length: 160 }, (_, i) => pointOnRoad((i / 160) * land.ROAD_LENGTH, ((i * 37) % 60) - 30));
  const facts = {
    road: [ROAD, STOPS, SPOTS, STREAM, FALSE_TRAILS, WORM_PATCHES, BOX],
    ground: along.map(({ x, y }) => [land.groundHeight(x, y), land.woodAt(x, y), land.distanceToStream(x, y), land.surfaceAt(x, y, 'mud'), land.marshShare(x, y), land.dryness(x, y)]),
    trees: plantEverything(() => 0.3).near,
    houses: along.map(p => [doorsNear(p, 90), floorHeight(p.x, p.y), isBuiltOn(p.x, p.y, 2)]),
    trails: spots.length > 1 ? trailBetween(spots[0], spots.at(-1)).points : [],
  };
  return { leg: LEG_ID, ...Object.fromEntries(Object.entries(facts).map(([name, fact]) => [name, createHash('sha256').update(JSON.stringify(fact)).digest('hex').slice(0, 12)])) };
}

if (process.argv[2] === '--print') console.log(JSON.stringify(await digestOf(process.argv[3])));
