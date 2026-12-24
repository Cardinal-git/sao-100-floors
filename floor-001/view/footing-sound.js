// 只在落腳時取樣 ground.js 使用的三張圖，不讀回顯卡。細紋用原圖，與遠景 mip 有些微差別。
import { DataUtils } from '../three/three.module.min.js';
import { BOX } from '../terrain/survey.js';
import { clamp, lerp, smoothstep } from '../lib/math.js';

function channel({ image: { data, width, height } }, u, v, c, repeat = false) {
  const i = Math.floor(u), j = Math.floor(v);
  const index = (k, n) => repeat ? ((k % n) + n) % n : clamp(k, 0, n - 1);
  const read = (x, y) => {
    const value = data[(index(y, height) * width + index(x, width)) * 4 + c];
    return data instanceof Uint16Array ? DataUtils.fromHalfFloat(value) : value / 255;
  };
  const row = y => lerp(read(i, y), read(i + 1, y), u - i);
  return lerp(row(j), row(j + 1), v - j);
}

export function footingSound(uniforms, x, y) {
  const { nearMap, surfaceMap, noiseMap, isFootpath, isPaved, retainedRain, waterline } = uniforms;
  const u = (x - BOX.x) / BOX.cell, v = (y - BOX.y) / BOX.cell;
  const near = c => channel(nearMap.value, u, v, c);
  const surface = c => channel(surfaceMap.value, u, v, c);
  const noise = (scale, c) => channel(noiseMap.value, x * noiseMap.value.image.width / scale - .5,
    y * noiseMap.value.image.height / scale - .5, c, true) - .5;
  const fine = noise(7.3, 1), earth = noise(7.3, 2), grain = noise(1.9, 2);
  const mud = smoothstep(.22, .7, surface(1) + earth * .45);
  const centre = Math.abs(near(1));
  const width = isFootpath.value ? .82 : lerp(2.35, 1.6, smoothstep(.3, .7, near(3)));
  const edge = centre + (earth * 1.5 + grain * .7) * (isFootpath.value ? .5 : 1);
  const road = 1 - smoothstep(width - .6, width + .55, edge);
  const rain = retainedRain.value;
  if (!isPaved.value && rain > .02) {
    const rut = isFootpath.value ? 0 : 1 - smoothstep(.10, .52, Math.abs(centre - .88 - noise(7.3, 0) * .3));
    const basin = Math.max(rut * road, mud);
    const depth = basin + 2.3 * (noise(61, 1) - .1) + .74 * fine - .65 * (1 - rain);
    if (depth > .76 && basin > .35 && rain > .2) return 'water';
  }
  if (mud > .5) return 'mud';
  if (isPaved.value && surface(2) + fine * .3 > .46) return 'road';
  const soil = surface(3) + fine * .55 + grain * .25 > .4 || surface(0) > .38 ||
    (!isPaved.value && surface(2) * (1 + .5 * earth) > .525);
  // 先分出路面，樹蔭下也有車轍；路外才是落葉。
  if (road > .5 || soil || Math.abs(near(2)) + earth * 2 < 4.8)
    return rain > .4 ? 'mud' : 'dirt';
  if (near(3) > .55 && rain > .4) return 'litter';
  return near(0) < waterline.value + .45 ? 'mud' : 'grass';
}
