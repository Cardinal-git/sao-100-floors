// 石山不是環繞玩家的背景圖。每條分水嶺有固定的世界座標，稜向在鞍部轉折。
// [沿稜距離、脊高、往前岔出多遠]，負值是向後縮的隘口。
import * as THREE from '../three/three.module.min.js';
import { hash } from '../lib/math.js';
import { groundHeight } from '../terrain/land.js';

const HIGH = [
  [-1, 0, 0],
  [-0.82, 0.24, 0.2],
  [-0.72, 0.29, 0.3],
  [-0.56, 0.54, 0.65],
  [-0.49, 0.42, -0.35],
  [-0.3, 0.51, 0.2],
  [-0.24, 0.68, 0.5],
  [-0.16, 0.66, -0.44],
  [-0.113, 0.825, 0.68],
  [-0.08, 0.79, -0.36],
  [-0.04, 0.96, 0.25],
  [0.02, 1, 0.8],
  [0.044, 0.85, 0.06],
  [0.076, 0.89, 0.73],
  [0.105, 0.69, -0.51],
  [0.17, 0.62, 0.21],
  [0.25, 0.56, -0.42],
  [0.33, 0.7, 0.47],
  [0.42, 0.53, 0.32],
  [0.47, 0.36, -0.57],
  [0.68, 0.26, 0.47],
  [0.72, 0.16, 0.61],
  [1, 0, 0],
];
const LOW = [
  [-1, 0, 0],
  [-0.85, 0.33, 0.4],
  [-0.73, 0.38, -0.25],
  [-0.66, 0.62, 0.8],
  [-0.51, 0.32, -0.6],
  [-0.4, 0.56, 0.74],
  [-0.33, 0.48, -0.21],
  [-0.28, 0.55, 0.56],
  [-0.14, 0.24, -0.4],
  [0.08, 0.37, 0.52],
  [0.24, 0.72, 0.8],
  [0.29, 0.68, -0.17],
  [0.38, 0.91, 0.52],
  [0.45, 0.59, -0.5],
  [0.58, 0.48, 0.46],
  [0.63, 0.29, -0.21],
  [0.79, 0.26, 0.55],
  [1, 0, 0],
];

export function addEscarpments(batch, leg) {
  const basin = leg === 'valley-road' || leg === 'tower-road';
  const heath = leg === 'meadow' || leg === 'east-road' || leg === 'north-road';
  if (!basin && !heath) return;
  // 谷地朝東看，草原向北看。後脊裸岩偏藍，前脊林線偏深。
  const ranges = basin
    ? [
        [1360, 3195, 578, 146, 285, true],
        [1126, 3106, 398, 116, 211, false],
      ]
    : [
        [-2258, -130, 240, 92, 249, true],
        [-2375, -540, 177, 110, 122, false],
        [-3860, -138, 368, 146, 249, true],
        [-3668, -312, 302, 106, 152, false],
      ];
  for (const [index, [cx, cy, span, depth, top, back]] of ranges.entries()) {
    // 西面從下坡彎道迎面看過去，山脊需橫過視線；不能沿視線疊成一個三角。
    const west = heath && index >= 2;
    const ridge = back ? HIGH : LOW;
    const rock = new THREE.Color(back ? '#a1a8a4' : '#756e5e');
    const pine = new THREE.Color(back ? '#80918c' : '#435438');
    const row = ridge.map(([u, level, spur], i) => {
      const along = span * u * (index < 2 ? 1 : -1);
      const point = (s, t) => {
        const x = basin ? cx - t : west ? cx + 0.33 * s + 0.94 * t : cx + s,
          y = basin ? cy + s : west ? cy + 0.94 * s - 0.33 * t : cy - t;
        return new THREE.Vector3(x, groundHeight(x, y), -y);
      };
      if (west && i && i + 1 < ridge.length) {
        level = 0.58 * level + 0.21 * (ridge[i - 1][1] + ridge[i + 1][1]);
        spur *= 0.62;
      }
      const peak = point(along, spur * depth * 0.29);
      const foot = point(along, depth * (1.1 + spur * 0.4));
      const rear = point(along, -depth);
      const shoulder = point(along + span * 0.052 * (hash(i, index) - 0.5), depth * (0.47 + spur * 0.48));
      const rise = Math.max(0, top - peak.y) * level;
      peak.y += rise - 1;
      shoulder.y += rise * (0.42 + spur * 0.21) - 6;
      foot.y -= 35;
      rear.y -= 35;
      if (west) {
        const bench = shoulder.clone().lerp(peak, 0.34 + 0.28 * hash(i, index, 7));
        bench.x += depth * (hash(i, index, 18) - 0.4) * 0.26;
        bench.y += (hash(i, index, 28) - 0.5) * rise * 0.18;
        return [foot, shoulder, bench, peak, rear];
      }
      return [foot, shoulder, peak, rear];
    });
    for (let k = 1; k < row.length; k++) {
      const a = row[k - 1],
        b = row[k];
      for (let j = 0; j + 1 < a.length; j++) {
        const face = (p, q, r) => {
          const normal = q.clone().sub(p).cross(r.clone().sub(p)).normalize();
          if (normal.y < 0) {
            [q, r] = [r, q];
            normal.negate();
          }
          const shade = west
            ? 0.64 + 0.13 * hash(k, j, index) + 0.13 * normal.z
            : 0.72 + hash(k, j, index + 21) * 0.245 + 0.32 * (basin ? normal.z : normal.x);
          const tint = pine
            .clone()
            .lerp(rock, west ? [0.09, 0.38, 0.74, 0.86][j] : j === 0 ? 0.12 : j === 2 ? 0.5 : 0.82)
            .multiplyScalar(shade);
          const n = west
            ? normal
                .lerp(new THREE.Vector3(0.38, 0.88, 0.28), 0.46)
                .normalize()
                .toArray()
            : normal.toArray();
          batch.addRaw('plain', [...p, ...q, ...r], [...n, ...n, ...n], null, tint, 0, { kind: 'rock' });
        };
        face(a[j], a[j + 1], b[j]);
        face(b[j], a[j + 1], b[j + 1]);
      }
    }
  }
}
