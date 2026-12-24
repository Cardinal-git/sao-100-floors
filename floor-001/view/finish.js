// 最後的沖印：接觸陰影、遠近、雲的影子、光暈、調色。場景先畫進一張線性的畫布，再一步步處理。
// 接觸陰影只算一半的解析度，光暈算四分之一，手機也負擔得起。
import * as THREE from '../three/three.module.min.js';

const SHADOW_REACH = 95; // 公尺；更遠看不出接觸陰影
const SAMPLES = 9;

const FULL_SCREEN = /* glsl */ `
varying vec2 at;
void main() {
  at = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

const READ_DEPTH = /* glsl */ `
uniform sampler2D depths;
uniform vec2 clip;   // 近、遠平面
uniform vec2 spread; // 一公尺外，畫面左右、上下各涵蓋幾公尺
float distanceAt(vec2 p) {
  float d = texture2D(depths, p).r * 2. - 1.;
  return 2. * clip.x * clip.y / (clip.y + clip.x - d * (clip.y - clip.x));
}
vec3 pointAt(vec2 p) { return vec3((p - .5) * spread, 1.) * distanceAt(p); }`;

// 每個像素往外看幾個方向，有東西擋在面前就暗一點
const CONTACT = /* glsl */ `
varying vec2 at;
uniform vec2 pixel;
${READ_DEPTH}
void main() {
  vec3 here = pointAt(at);
  if (here.z > ${SHADOW_REACH.toFixed(1)}) { gl_FragColor = vec4(1.); return; }
  vec3 right = pointAt(at + vec2(pixel.x, 0.)) - here, left = here - pointAt(at - vec2(pixel.x, 0.));
  vec3 above = pointAt(at + vec2(0., pixel.y)) - here, below = here - pointAt(at - vec2(0., pixel.y));
  vec3 normal = normalize(cross(abs(above.z) < abs(below.z) ? above : below, abs(right.z) < abs(left.z) ? right : left));
  float reach = clamp(here.z * .06, .18, 1.6);
  float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float hidden = 0.;
  for (int i = 0; i < ${SAMPLES}; i++) {
    float t = (float(i) + noise) / ${SAMPLES}.;
    float angle = (t * 3. + noise) * 6.2832;
    vec3 toward = pointAt(at + vec2(cos(angle), sin(angle)) * sqrt(t) * reach / here.z / spread) - here;
    float away = length(toward) + 1e-4;
    hidden += max(0., dot(normal, toward) / away - .14) * smoothstep(reach * 1.6, 0., away);
  }
  float shade = 1. - min(.72, 2.4 * hidden / ${SAMPLES}.);
  gl_FragColor = vec4(mix(shade, 1., smoothstep(${(SHADOW_REACH * 0.5).toFixed(1)}, ${SHADOW_REACH.toFixed(1)}, here.z)));
}`;

const BRIGHT = /* glsl */ `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 pixel;
uniform float glowFrom;
void main() {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 4; i++) sum += texture2D(picture, at + (vec2(i % 2, i / 2) - .5) * pixel * 2.).rgb;
  sum *= .25;
  float light = max(sum.r, max(sum.g, sum.b));
  gl_FragColor = vec4(min(sum, 6.) * smoothstep(glowFrom, glowFrom + .7, light), 1.);
}`;

const BLUR = /* glsl */ `
varying vec2 at;
uniform sampler2D picture;
uniform vec2 stride;
void main() {
  vec3 sum = texture2D(picture, at).rgb * .227;
  sum += (texture2D(picture, at + stride * 1.385).rgb + texture2D(picture, at - stride * 1.385).rgb) * .316;
  sum += (texture2D(picture, at + stride * 3.231).rgb + texture2D(picture, at - stride * 3.231).rgb) * .0705;
  gl_FragColor = vec4(sum, 1.);
}`;

// dusk、dawn、night 都是 0～1，連續變化
const PRINT = /* glsl */ `
varying vec2 at;
uniform sampler2D picture, contact, glow;
uniform vec2 pixel;
uniform float dusk, dawn, night;
uniform vec3 air;          // 空氣的顏色，跟霧同一個
uniform float cloudShade;  // 雲影有多深：晴天的白天才有
uniform vec3 eyeAt, toRight, toUp, toFront; // 鏡頭在哪、朝哪
uniform vec2 drift;        // 雲被風吹了多遠
uniform sampler2D noiseMap;
${READ_DEPTH}
// 近、中、遠分得開：越遠越淡、越偏天空的顏色；藍的先被吃掉一點，所以中間那一層帶點藍
vec3 throughAir(vec3 color, float away) {
  vec3 lost = (1. - exp(-max(away - 26., 0.) * vec3(.00150, .00185, .00245))) * mix(.44, .40, night);
  float grey = dot(color, vec3(.30, .59, .11));
  return mix(mix(color, vec3(grey), lost.y * .5), air * mix(vec3(.66, .76, .90), vec3(.92, .86, .84), dusk), lost);
}
// 雲的影子慢慢滑過地面
float underCloud(vec2 p, float away) {
  if (cloudShade < .01 || away > 3200.) return 0.;
  vec2 q = (p.xy + drift + vec2(433., 353.)) / 1650.; // 起點：一開場便門前是亮的
  float cover = textureLod(noiseMap, q, 0.).r * .62 + textureLod(noiseMap, q * 1.9 + .37, 0.).g * .38;
  return smoothstep(.505, .60, cover) * cloudShade * (1. - smoothstep(1800., 3200., away));
}
// 半解析度的陰影放大時，只採用跟自己差不多遠的鄰居，邊緣才不會糊
float contactShade() {
  float here = distanceAt(at);
  float sum = 0., total = 0.;
  for (int i = 0; i < 9; i++) {
    vec2 p = at + (vec2(i % 3, i / 3) - 1.) * pixel * 2.;
    float share = 1. / (.02 + abs(distanceAt(p) - here) / here);
    sum += texture2D(contact, p).r * share;
    total += share;
  }
  return sum / total;
}
vec3 filmCurve(vec3 x) {
  return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.);
}
void main() {
  vec3 color = texture2D(picture, at).rgb;
  float shade = contactShade();
  color *= mix(mix(vec3(.62, .70, .86), vec3(.76, .66, .72), dusk), vec3(1.), shade) * mix(.80, 1., shade);
  float away = distanceAt(at);
  if (away < clip.y * .95) { // 天空不算
    vec3 ray = pointAt(at);
    vec3 spot = eyeAt + toRight * ray.x + toUp * ray.y + toFront * ray.z;
    color *= mix(vec3(1.), vec3(.60, .65, .73), underCloud(spot.xz, away));
    color = throughAir(color, length(ray));
  }
  color += texture2D(glow, at).rgb * (.10 + .20 * dusk + .12 * dawn + .26 * night);
  color = pow(filmCurve(color * 1.10), vec3(1. / 2.2));
  color = mix(color, smoothstep(0., 1., color), .16);
  // 暗處帶一點顏色：白天偏藍綠，傍晚偏紫，夜裡偏深藍
  vec3 deep = mix(mix(vec3(.012, .022, .030), vec3(.026, .018, .044), dusk), vec3(.008, .016, .042), night);
  color += deep * (1. - color) * (1. - color);
  color *= mix(mix(vec3(1.012, 1.004, .982), vec3(1.050, .984, .926), dusk), vec3(1.024, 1., .980), dawn);
  float grey = dot(color, vec3(.30, .59, .11));
  color = mix(vec3(grey), color, 1.05 - .16 * night);
  vec2 off = at - .5;
  color *= 1.02 - .24 * dot(off, off);
  gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
}`;

export function createFinish(renderer, camera, { usesHalfFloat, noiseMap }) {
  const type = usesHalfFloat && renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const createTarget = options =>
    new THREE.WebGLRenderTarget(4, 4, {
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type,
      ...options,
    });
  const samples = Math.min(renderer.capabilities.maxSamples, 4);
  const scenePicture = createTarget({ samples, depthBuffer: true });
  scenePicture.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const contact = createTarget({ type: THREE.UnsignedByteType });
  const glowA = createTarget({});
  const glowB = createTarget({});

  const pixel = { value: new THREE.Vector2() };
  const glowPixel = { value: new THREE.Vector2() };
  const clip = { value: new THREE.Vector2() };
  const spread = { value: new THREE.Vector2() };
  const mood = { dusk: { value: 0 }, dawn: { value: 0 }, night: { value: 0 }, glowFrom: { value: 1 } };
  const world = {
    air: { value: new THREE.Color() },
    cloudShade: { value: 0 },
    eyeAt: { value: new THREE.Vector3() },
    toRight: { value: new THREE.Vector3() },
    toUp: { value: new THREE.Vector3() },
    toFront: { value: new THREE.Vector3() },
    drift: { value: new THREE.Vector2() },
    noiseMap: { value: noiseMap },
  };
  const depths = { value: scenePicture.depthTexture };
  const picture = { value: scenePicture.texture };

  const flat = new THREE.PlaneGeometry(2, 2);
  const eye = new THREE.Camera();
  const createPass = (fragmentShader, uniforms) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: FULL_SCREEN,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    const sheet = new THREE.Mesh(flat, material);
    sheet.frustumCulled = false;
    return new THREE.Scene().add(sheet);
  };
  const across = { value: new THREE.Vector2() };
  const down = { value: new THREE.Vector2() };
  const passes = [
    [contact, createPass(CONTACT, { depths, clip, spread, pixel })],
    [glowA, createPass(BRIGHT, { picture, pixel: glowPixel, glowFrom: mood.glowFrom })],
    [glowB, createPass(BLUR, { picture: { value: glowA.texture }, stride: across })],
    [glowA, createPass(BLUR, { picture: { value: glowB.texture }, stride: down })],
    [
      null,
      createPass(PRINT, {
        ...mood,
        ...world,
        picture,
        contact: { value: contact.texture },
        glow: { value: glowA.texture },
        pixel,
        depths,
        clip,
        spread,
      }),
    ],
  ];

  const size = new THREE.Vector2();
  function fitTargets() {
    renderer.getDrawingBufferSize(size);
    const { x, y } = size;
    if (scenePicture.width === x && scenePicture.height === y) return;
    const share = n => [Math.max(1, Math.ceil(x / n)), Math.max(1, Math.ceil(y / n))];
    scenePicture.setSize(x, y);
    contact.setSize(...share(2));
    glowA.setSize(...share(4));
    glowB.setSize(...share(4));
    pixel.value.set(1 / x, 1 / y);
    glowPixel.value.set(2 / x, 2 / y);
    across.value.set(5 / x, 0);
    down.value.set(0, 5 / y);
  }

  return {
    // 開場預先編譯時，要編給同樣的畫布
    kindOfTarget: () => createTarget({ samples, depthBuffer: true }),
    setMood({ dusk, dawn, night, fogColor }, { wetness, clock }) {
      world.air.value.copy(fogColor);
      world.cloudShade.value = Math.max(0, (1 - night) * (1 - 0.8 * Math.max(dusk, dawn)) * (1 - wetness * 1.2));
      world.drift.value.set(clock * 7.5, clock * 3.1);
      mood.dusk.value = dusk;
      mood.dawn.value = dawn;
      mood.night.value = night;
      mood.glowFrom.value = 0.95 - 0.3 * dusk - 0.45 * night;
    },
    render(scene) {
      fitTargets();
      clip.value.set(camera.near, camera.far);
      spread.value.set(2 / camera.projectionMatrix.elements[0], 2 / camera.projectionMatrix.elements[5]);
      const { toRight, toUp, toFront, eyeAt } = world;
      camera.matrixWorld.extractBasis(toRight.value, toUp.value, toFront.value);
      toFront.value.negate();
      eyeAt.value.setFromMatrixPosition(camera.matrixWorld);
      const { toneMapping } = renderer;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(scenePicture);
      renderer.render(scene, camera);
      for (const [target, pass] of passes) {
        renderer.setRenderTarget(target);
        renderer.render(pass, eye);
      }
      renderer.toneMapping = toneMapping;
    },
  };
}
