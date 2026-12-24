// 三檔規格的所有上限都寫在這裡。
// 桌機放寬到看不出邊界，上限照引擎手冊：120 萬面、繪製 120 次、紋理 180 MB、像素比 1.55。
// 筆電守 12 萬面、手機守 5 萬面，沿用第 24 層的上限。

// pixelRatio、maxPixels  像素比上限，和整張畫布最多幾個像素；取比較小的那個
// shadows      影子貼圖邊長，和鏡頭四周多遠有細影；更遠改用樹冠遮蔭圖
// ground       每塊的格數一定要是偶數，層與層才接得起來
// grass        8 公尺見方種幾排、多近是全密度、最遠畫到哪
// trees        每棵橡樹幾片葉簇、立體畫到多遠、花幾公尺淡入成照片、多遠開始變疏
// undergrowth  高草束、蕨、石頭最遠畫到哪
export const DESKTOP = {
  name: 'desktop',
  pixelRatio: 1.55,
  maxPixels: 2.6e6,
  skyQuality: 'high',
  skyLightsScene: true,
  shadows: { mapSize: 3072, radius: 80 },
  ground: { cellsPerTile: 8, finestCell: 1.5 },
  grass: { rowsPerPatch: 24, fullWithin: 22, reach: 420 },
  trees: { leafCards: 44, solidWithin: 340, blendOver: 90, thinBeyond: 1e6, shrubsWithin: 1300, visibleWithin: 3200 },
  undergrowth: { within: 320 },
  puffs: 150,
  rainDrops: 1100,
  beasts: { visible: 14, simulateWithin: 520 },
  people: { player: 'high', detail: 'medium', shown: 12, simulateWithin: 160, shadowWithin: 80 },
};

export const LAPTOP = {
  name: 'laptop',
  pixelRatio: 1.5,
  maxPixels: 2.0e6,
  skyQuality: 'medium',
  skyLightsScene: true,
  shadows: { mapSize: 2048, radius: 30 },
  ground: { cellsPerTile: 6, finestCell: 3 },
  grass: { rowsPerPatch: 10, fullWithin: 16, reach: 172 },
  trees: { leafCards: 12, solidWithin: 25, blendOver: 22, thinBeyond: 200, shrubsWithin: 520, visibleWithin: 2400 },
  undergrowth: { within: 75 },
  puffs: 150,
  rainDrops: 1100,
  beasts: { visible: 12, simulateWithin: 340 },
  people: { player: 'medium', detail: 'low', shown: 4, simulateWithin: 90, shadowWithin: 12 },
};

export const PHONE = {
  name: 'phone',
  pixelRatio: 1.25,
  maxPixels: 0.95e6,
  skyQuality: 'mobile',
  skyLightsScene: false,
  shadows: null,
  ground: { cellsPerTile: 6, finestCell: 4 },
  grass: { rowsPerPatch: 10, fullWithin: 9, reach: 104 },
  trees: { leafCards: 17, solidWithin: 30, blendOver: 22, thinBeyond: 200, shrubsWithin: 200, visibleWithin: 1500 },
  undergrowth: { within: 50 },
  puffs: 70,
  rainDrops: 320,
  beasts: { visible: 6, simulateWithin: 190 },
  people: { player: 'low', detail: 'low', shown: 3, simulateWithin: 60, shadowWithin: 0 },
};

// 老林子的樹又大又擠：輕的兩檔早一點換成照片、過渡拉長，樹蔭全用烘好的（只有人和動物投影子）
export function forOldWood(quality) {
  if (quality.name === 'desktop') return { ...quality, maxPixels: 1.62e6 }; // 葉子一層疊一層，最吃像素：1080p 縮一成多，換到每秒 60 格
  const { trees } = quality;
  const isPhone = quality.name === 'phone';
  const reach = { solidWithin: trees.solidWithin * (isPhone ? 0.42 : 0.55), blendOver: trees.blendOver * (isPhone ? 1 : 1.15) };
  return { ...quality, treesCast: false, trees: { ...trees, ...reach } };
}

// 兩旁都是街屋的路，遠處的草多半看不到：筆電的草長近一點，面數留給房子
export function forStreets(quality) {
  if (quality.name !== 'laptop') return quality;
  return { ...quality, grass: { ...quality.grass, fullWithin: 14, reach: 140 } };
}

// 跑不動時往下換一檔；已經最低就沒有了
export const LIGHTER = { desktop: 'laptop', laptop: 'phone', phone: null };

// 分級沿用共用天空的判斷：手機、內顯、獨立顯示卡
export function chooseQuality(skyTier, forced) {
  const byName = { desktop: DESKTOP, laptop: LAPTOP, phone: PHONE };
  if (Object.hasOwn(byName, forced ?? '')) return byName[forced];
  if (skyTier === 'mobile' || skyTier === 'minimal') return PHONE;
  return skyTier === 'high' ? DESKTOP : LAPTOP;
}
