// 房子占了哪裡、門廊的木板有多高。人站在板子上，草不從板子裡長出來。只有數字，不碰畫面。
import { clamp, lerp } from '../lib/math.js';
import { groundHeight } from '../terrain/land.js';

// 這一段路上所有的房子。各個聚落的平面圖自己登記
const HOUSES = [];
export const registerHouses = houses => HOUSES.push(...houses);

// 碼頭、棧道：fn(x, y) 回傳木板的高度，不在上面就是 null
// surface：踩上去的聲音，木板或石頭（'road'）
const DECKS = [];
export const registerDeck = (heightAt, surface = 'wood') => DECKS.push({ heightAt, surface });
const deckHeightAt = (x, y) => DECKS.reduce((found, { heightAt }) => found ?? heightAt(x, y), null);
export const isOnDeck = (x, y) => deckHeightAt(x, y) !== null;
export const deckSurface = (x, y) => DECKS.find(({ heightAt }) => heightAt(x, y) !== null)?.surface;

export const PORCH_REACH = 1.9; // 門廊從牆往外伸多遠（到柱子）
const PORCH_EDGE = 0.15; // 木板比柱子再多一點
const stepWithin = house => (house.raised ? 0.95 : 0.35); // 踩上去的那一段，架高的有兩級階梯
const LARGEST = 9; // 任何一間從中心量起都不會超過

// 房子自己的方向：px 往右，pz 往門口
const inHouse = ({ x, y, turn }, at) => {
  const dx = at.x - x;
  const dy = at.y - y;
  return { px: dx * Math.cos(turn) + dy * Math.sin(turn), pz: dx * Math.sin(turn) - dy * Math.cos(turn) };
};

// 最低的一角決定地基多深，屋裡的地板貼著最高的一角
export function footingOf({ x, y, turn, width, depth }) {
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => {
    const px = (i * width) / 2;
    const pz = (j * depth) / 2;
    return groundHeight(x + px * Math.cos(turn) + pz * Math.sin(turn), y + px * Math.sin(turn) - pz * Math.cos(turn));
  });
  return { low: Math.min(...corners), high: Math.max(...corners) };
}

const near = at => HOUSES.filter(house => Math.abs(house.x - at.x) < LARGEST && Math.abs(house.y - at.y) < LARGEST);
const deckHeights = new Map();
function deckOf(house) {
  if (!deckHeights.has(house)) deckHeights.set(house, footingOf(house).high + 0.30 + (house.raised ?? 0));
  return deckHeights.get(house);
}

// 腳踩的地方有多高：地面，或門廊的木板
export function floorHeight(x, y) {
  const ground = groundHeight(x, y);
  const deck = deckHeightAt(x, y);
  if (deck !== null) return Math.max(ground, deck);
  for (const house of near({ x, y })) {
    if (!house.porch) continue;
    const { px, pz } = inHouse(house, { x, y });
    const inside = Math.min(house.width / 2 - Math.abs(px), pz - house.depth / 2 + 0.3, house.depth / 2 + PORCH_REACH + PORCH_EDGE - pz);
    const step = stepWithin(house);
    if (inside > -step) return Math.max(ground, lerp(ground, deckOf(house), clamp(inside / step + 1, 0, 1)));
  }
  return ground;
}

// 房子、門廊和四周 margin 公尺之內，不長東西
export function isBuiltOn(x, y, margin = 0.35) {
  return near({ x, y }).some(house => {
    const { px, pz } = inHouse(house, { x, y });
    const front = house.depth / 2 + (house.porch ? PORCH_REACH + PORCH_EDGE : 0.9);
    return Math.abs(px) < house.width / 2 + margin && pz > -house.depth / 2 - margin && pz < front + margin;
  });
}

// 屋身的範圍，門廊和屋頂不算。居民繞路用
export const isInWalls = (x, y, margin = 0.3) =>
  near({ x, y }).some(house => {
    const { px, pz } = inHouse(house, { x, y });
    return Math.abs(px) < house.width / 2 + margin && Math.abs(pz) < house.depth / 2 + margin;
  });

// 離一個地方最近的門：站在門口，臉朝屋裡。within 公尺內沒有房子就是 null
export const nearestDoor = (at, within) => doorsNear(at, within)[0] ?? null;
export function doorsNear(at, within) {
  const found = [];
  for (const { x, y, turn, depth, isPlain } of HOUSES) {
    if (isPlain) continue;
    const out = depth / 2 + 0.42;
    const door = { x: x + out * Math.sin(turn), y: y - out * Math.cos(turn), heading: Math.atan2(Math.cos(turn), -Math.sin(turn)) };
    const away = Math.hypot(door.x - at.x, door.y - at.y);
    if (away < within) found.push({ door, away });
  }
  return found.sort((a, b) => a.away - b.away).map(({ door }) => door);
}

// 這一點在不在房子裡（門廊不算）。height：three.js 的高度，高過屋頂就不算
export function isInsideHouse(x, y, height, margin = 0.25) {
  return near({ x, y }).some(house => {
    const { px, pz } = inHouse(house, { x, y });
    if (Math.abs(px) > house.width / 2 + margin || Math.abs(pz) > house.depth / 2 + margin) return false;
    const eaves = deckOf(house) + house.wall;
    return height < eaves + house.rise * (1 - Math.abs(px) / (house.width / 2 + margin));
  });
}

// 鏡頭只在換地方時取一次附近的屋身和簷高，不用逐格逐點翻整份名冊。
export function housesNear(at, reach) {
  return HOUSES.filter(h => Math.abs(h.x - at.x) < reach + LARGEST && Math.abs(h.y - at.y) < reach + LARGEST)
    .map(h => ({ ...h, floor: deckOf(h), cos: Math.cos(h.turn), sin: Math.sin(h.turn) }));
}
