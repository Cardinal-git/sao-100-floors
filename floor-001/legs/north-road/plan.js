// 北大路上幾樣東西的位置，和海因的貨車幾點走到哪。只有數字，不引用 three.js。
import { lerp } from '../../lib/math.js';
import { ROAD_LENGTH, STOP_AT, pointOnRoad } from '../../terrain/land.js';

// 六塊很矮的牌子：高度只到小腿，走得慢才看得完
export const SIGNS = [
  { along: STOP_AT.signs, right: 2.7, text: '走這麼快，' },
  { along: STOP_AT.signs + 62, right: 2.7, text: '前面又不會少。' },
  { along: STOP_AT.signs + 214, right: 2.7, text: '你剛剛跑過一朵花。' },
  { along: STOP_AT.signs + 272, right: 2.7, text: '（真的有。在前面右邊。）' },
  { along: STOP_AT.watched - 96, right: 2.7, text: '狼也喜歡快的。' },
  { along: STOP_AT.medai - 64, right: 2.7, text: '到了。沒有很久吧？' },
].map(sign => ({ ...sign, ...pointOnRoad(sign.along, sign.right) }));

export const BREAKS_AT = STOP_AT.hill + 14; // 輪子每天都壞在這裡
const HOME = ROAD_LENGTH - 26;
const TOWN = STOP_AT.party + 26;
// [幾點, 第幾公尺]：早上從美黛往城裡，輪子壞一次；下午回來
const TIMETABLE = [
  [7.4, HOME],
  [9.3, BREAKS_AT],
  [10.6, BREAKS_AT],
  [11.8, TOWN],
  [13.6, TOWN],
  [16.6, HOME],
];

// 貨車此刻在哪。isMoving 走著；isBroken 輪子掉了；back 是空車回美黛
export function wagonAt(hour) {
  for (let i = 1; i < TIMETABLE.length; i++) {
    const [from, start] = TIMETABLE[i - 1];
    const [to, end] = TIMETABLE[i];
    if (hour >= from && hour < to) {
      return {
        along: lerp(start, end, (hour - from) / (to - from)),
        isMoving: start !== end,
        isBroken: start === BREAKS_AT && end === BREAKS_AT,
        isBack: i === 5,
      };
    }
  }
  return { along: HOME, isMoving: false, isBroken: false, isBack: hour < 7.4 ? false : true };
}
