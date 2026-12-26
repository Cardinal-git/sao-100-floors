import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, advanceStep, variant } from '../fight/feel.js';
import { VOICES } from '../sound/voices.js';

test('前腳抬起前留在原地；兩腳都落地就站穩。快慢手機退一樣遠', () => {
  for (const dt of [1 / 20, 1 / 60, 1 / 120]) {
    const hit = { ...FEEL.hurt, time: 0 };
    let x = 0;
    while (hit.time < hit.seconds) {
      x += advanceStep(hit, dt);
      if (hit.time < hit.seconds * .46) assert.ok(Math.abs(x - hit.offset * hit.distance) < 1e-6);
    }
    assert.ok(Math.abs(x - hit.distance) < 1e-6);
    assert.equal(hit.force, 0);
  }
});

test('三種材質各三個聲音，每次都換另一個', () => {
  const heard = new Set();
  for (const surface of ['fur', 'shell', 'metal']) {
    for (const index of [0, 1, 2]) {
      for (const r of [0, .49, .5, .999]) assert.notEqual(variant(index, () => r), index);
      const notes = [];
      VOICES.clang({ noise: n => notes.push(n), voice: n => notes.push(n) }, { surface, index });
      heard.add(JSON.stringify(notes));
    }
  }
  assert.equal(heard.size, 9);
});

test('輕中重的兩層聲量一起變，兩層的音高也一起升降', () => {
  const { gain, variation, fur } = FEEL.sound;
  assert.ok(gain.basic === gain.back && gain.basic < gain.skill && gain.skill < gain.last);
  assert.equal(variation, .06);
  for (const ratio of [.94, 1, 1.06]) for (const level of Object.values(gain)) {
    const notes = [];
    VOICES.cut({ noise: n => notes.push(n), voice: n => notes.push(n) }, { surface: 'fur', index: 1, gain: level, ratio });
    assert.equal(notes[0].pitch, fur.pitches[1] * ratio * 1.4);
    assert.equal(notes[1].pitches[0], fur.pitches[1] * ratio);
    assert.equal(notes[0].volume, level * fur.noise);
    assert.equal(notes[1].volume, level * fur.ring);
  }
});

test('兩隻一起衝，只停下撞到的那隻；末刀多一層低音', async () => {
  const { WildSound } = await import('../sound/sound.js');
  const sound = new WildSound();
  sound.context = { currentTime: 2 };
  const a = {}, b = {}, stopped = [];
  sound.charges.set(a, { setValueAtTime: (...args) => stopped.push(args) });
  sound.charges.set(b, { setValueAtTime: () => assert.fail() });
  sound.at('halt', a);
  assert.deepEqual(stopped, [[0, 2]]);
  assert.ok(!sound.charges.has(a) && sound.charges.has(b));
  const voices = [];
  VOICES.cut({ noise() {}, voice: n => voices.push(n) }, { surface: 'fur', index: 0, last: true });
  assert.ok(voices[1].pitches[1] < 80 && FEEL.sound.low < 1 && FEEL.sound.gain.last > FEEL.sound.gain.skill);
  assert.equal(FEEL.sound.hush, .05);
});

test('老野豬撞得重、彈得少、帶低音；狼咬中有合口聲', () => {
  const { boar, wolf, north, 'old-boar': old } = FEEL.reactions;
  assert.ok(old.hurt.tilt > boar.hurt.tilt && old.bounce < FEEL.beast.bounce);
  const hear = profile => {
    const notes = [];
    VOICES.hit({ noise: n => notes.push(n), voice: n => notes.push(n) }, profile.sound);
    return notes;
  };
  assert.ok(hear(old)[0].pitch < hear(boar)[0].pitch && hear(old)[1].pitches[1] < 60);
  for (const one of [wolf, north]) assert.ok(hear(one)[1].seconds < .08);
});
