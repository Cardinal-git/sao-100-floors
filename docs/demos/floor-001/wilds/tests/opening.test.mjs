// 開場出事的時候：畫面斷了就停在原地，貼圖沒載到照樣開得了場，只拿來編的材質會收掉。
// 後面幾項需要 three（和頁面同一版），找不到就略過，裝法見 feet.test.mjs。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import './load-map.js';

function findThree() {
  try {
    return pathToFileURL(createRequire(import.meta.url).resolve('three').replace(/three\.cjs$/, 'three.module.js')).href;
  } catch {
    return null;
  }
}
const three = findThree();
const skip = three ? false : '沒有裝 three';
if (three) registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: three, shortCircuit: true } : next(name, context)) });

// 一頁只有開場用得到的東西
function openPage({ isContextLost = false } = {}) {
  const elements = new Map();
  const element = () => ({
    hidden: false, textContent: '', dataset: {}, style: {},
    classes: new Set(),
    get classList() { return { add: name => this.classes.add(name) }; },
    querySelector: name => find(name), addEventListener() {}, focus() {},
  });
  const find = name => elements.get(name) ?? elements.set(name, element()).get(name);
  find('#trouble').hidden = true;
  const view = { isLost: isContextLost };
  find('#view').getContext = () => ({ isContextLost: () => view.isLost });
  globalThis.document = { querySelector: find, documentElement: { dataset: { quality: 'phone' } } };
  return { find, view };
}
const withHost = async () => {
  const { SITE } = await import('../site.js');
  const said = [];
  SITE.host = { progress: text => said.push(text), failed: () => said.push('失敗'), gate: () => said.push('開門') };
  return said;
};

test('暖機時畫面斷了：說一次失敗就停，不再說進度，也不開門', async () => {
  const { find, view } = openPage();
  const said = await withHost();
  const { openDoor, showProgress } = await import('../play/front-desk.js');
  await showProgress('點燈');
  view.isLost = true; // 通知還沒到，畫布已經斷了
  await assert.rejects(showProgress('等天黑'));
  await assert.rejects(showProgress('放晴'));
  assert.throws(() => openDoor(() => {}));
  assert.deepEqual(said, ['點燈', '失敗']);
  assert.equal(find('#trouble').hidden, false);
  assert.ok(!find('#welcome').classes.has('ready'));
});

test('別的原因開不成也一樣：說明蓋上以後不再往下', async () => {
  openPage();
  const said = await withHost();
  const { openDoor, showProgress } = await import('../play/front-desk.js');
  const { showTrouble } = await import('../play/trouble.js');
  showTrouble('載入失敗', '請檢查網路。');
  await assert.rejects(showProgress('點燈'));
  assert.throws(() => openDoor(() => {}));
  assert.deepEqual(said, ['失敗']);
});

test('一切正常就開門', async () => {
  const { find } = openPage();
  const said = await withHost();
  const { openDoor, showProgress } = await import('../play/front-desk.js');
  await showProgress('放晴');
  openDoor(() => {});
  assert.deepEqual(said, ['放晴', '開門']);
  assert.ok(find('#welcome').classes.has('ready'));
});

test('畫布斷了就不讓瀏覽器還回來：three.js 會要，擋在它前面', async () => {
  const { find } = openPage();
  const heard = [];
  find('#view').addEventListener = (type, fn) => heard.push([type, fn]);
  Object.assign(globalThis, { addEventListener() {}, location: { search: '' }, window: globalThis });
  document.createElement = () => ({ getContext: () => null }); // 畫不出來：開場到這裡就停
  await import('../boot.js');
  const [type, onLost] = heard[0];
  assert.equal(type, 'webglcontextlost');
  let isStopped = false;
  onLost({ stopImmediatePropagation: () => (isStopped = true), preventDefault: () => assert.fail('不能要回來') });
  assert.ok(isStopped);
  assert.ok('lost' in document.documentElement.dataset);
});

test('main.js 只從 openDoor 開門', () => {
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /const enter = openDoor\(/);
  assert.doesNotMatch(main, /\.gate\b|openGate|classList\.add\('ready'\)/);
});

// 哪些網址拿不到，由 isGone 說
async function loadWith(isGone, options) {
  const THREE = await import(three);
  const { loadSurface } = await import('../view/textures.js');
  const asked = [];
  const real = THREE.TextureLoader.prototype.loadAsync;
  THREE.TextureLoader.prototype.loadAsync = async url => {
    asked.push(url.split('/').at(-1));
    if (isGone(url)) throw { type: 'error' };
    return Object.assign(new THREE.Texture(), { name: url.split('/').at(-1) });
  };
  const warn = console.warn;
  console.warn = () => {};
  try {
    return { THREE, asked, material: await loadSurface('roof', options) };
  } finally {
    THREE.TextureLoader.prototype.loadAsync = real;
    console.warn = warn;
  }
}
const SMALL = new URL('../places/surfaces/roof.webp', import.meta.url);
const ON_PHONE = { withDetail: false, small: SMALL };

test('手機的小貼圖：平常只抓小的；斷一下就再要一次；真的沒有就用原尺寸', { skip }, async () => {
  assert.deepEqual((await loadWith(() => false, ON_PHONE)).asked, ['roof.webp']);
  const blink = await loadWith(url => url.endsWith('surfaces/roof.webp'), ON_PHONE);
  assert.deepEqual(blink.asked, ['roof.webp', 'roof.webp?again']);
  const gone = await loadWith(url => url.includes('surfaces/'), ON_PHONE);
  assert.deepEqual(gone.asked, ['roof.webp', 'roof.webp?again', 'roof_diff.webp']);
  assert.equal(gone.material.map.name, 'roof_diff.webp');
});

test('一張都沒有：四種牆面各用自己的平均色，凹凸和粗糙的圖不要，都不丟錯', { skip }, async () => {
  const { THREE, material } = await loadWith(() => true, {});
  assert.deepEqual([...material.map.image.data], [90, 51, 29, 255]);
  assert.equal(material.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(material.normalMap, null);
  assert.equal(material.roughnessMap, null);
  const { loadSurface } = await import('../view/textures.js');
  const real = THREE.TextureLoader.prototype.loadAsync;
  THREE.TextureLoader.prototype.loadAsync = async () => { throw { type: 'error' }; };
  const warn = console.warn;
  console.warn = () => {};
  try {
    const materials = readFileSync(new URL('../places/materials.js', import.meta.url), 'utf8');
    const names = [...materials.matchAll(/ surface\('(\w+)'/g)].map(([, name]) => name);
    assert.equal(names.length, 4);
    for (const name of names) assert.equal((await loadSurface(name)).map.image.width, 1, name);
  } finally {
    THREE.TextureLoader.prototype.loadAsync = real;
    console.warn = warn;
  }
});

test('只拿來編影子的材質要留著：丟掉的話，編好的著色器會跟著不見', { skip }, async () => {
  const THREE = await import(three);
  const { compileShadows } = await import('../view/early-shadows.js');
  const compiled = new Set();
  const disposed = new Set();
  const renderer = {
    async compileAsync({ material }) {
      if (!compiled.has(material)) material.addEventListener('dispose', () => disposed.add(material));
      compiled.add(material);
    },
  };
  const scene = new THREE.Scene();
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) scene.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ side })), { castShadow: true }));
  await compileShadows(renderer, scene, new THREE.PerspectiveCamera());
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(compiled.size, 2);
  assert.equal(disposed.size, 0);
});

test('boot.js 自己載不到：頁面裡有一段不靠檔案的說明，不會一直停在「載入中」；太舊的瀏覽器先說', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<script type="module" src="\.\/boot\.js" onerror="explainNoBoot\(\)"><\/script>/);
  const [, code] = /<script>\n([\s\S]*?)<\/script>/.exec(page);
  for (const [protocol, title] of [['https:', '載入失敗'], ['file:', '要從網站打開']]) {
    const nodes = {};
    const node = name => (nodes[name] ??= { hidden: name === '#trouble', querySelector: inside => node(inside) });
    new Function('document', 'location', `${code}; explainNoBoot();`)({ querySelector: node }, { protocol, reload() {} });
    assert.deepEqual([nodes['#trouble'].hidden, nodes['#welcome'].hidden, nodes.h1.textContent, typeof nodes['#trouble-retry'].onclick], [false, true, title, 'function']);
  }
  assert.match(readFileSync(new URL('../boot.js', import.meta.url), 'utf8'), /supports\?\.\('importmap'\)[\s\S]*iOS 16\.4 以上/);
});
