import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, STEPS, place } from '../src/tour.js';
import { DICTS, LANGS } from '../src/i18n.js';

test('every step and chapter has its texts in both languages', () => {
  for (const lang of LANGS) {
    for (const step of STEPS) {
      for (const key of [`tour.${step.id}.t`, `tour.${step.id}`]) assert.ok(DICTS[lang][key], `${lang} ${key}`);
    }
    for (const chapter of CHAPTERS) assert.ok(DICTS[lang][`tour.ch.${chapter}`], `${lang} ${chapter}`);
    for (const law of ['clear', 'attractive', 'easy', 'satisfying']) assert.ok(DICTS[lang][`tour.law.${law}`], `${lang} ${law}`);
    for (const d of [1, 2, 3]) assert.ok(DICTS[lang][`tour.diff.${d}`], `${lang} ${d}`);
  }
});

test('chapters are kept together and step names are unique', () => {
  assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
  const order = STEPS.map((s) => s.ch).filter((ch, i, all) => ch !== all[i - 1]);
  assert.deepEqual(order, CHAPTERS);
});

const phone = { width: 390, height: 844 };
const card = { width: 370, height: 300 };
const overlap = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const check = (target, view, size) => {
  const at = place(target, view, size);
  const box = { ...size, ...at.card };
  assert.ok(box.left >= 0 && box.top >= 0 && box.left + box.width <= view.width && box.top + box.height <= view.height, 'window on screen');
  if (at.hole?.height) assert.ok(!overlap(box, at.hole), 'window never covers the lit part');
  return at;
};

test('without a part to light up, the window sits in the middle', () => {
  assert.deepEqual(place(null, phone, card), { card: { left: 10, top: 272 }, hole: null });
});

test('the window goes below the part, or above when there is no room', () => {
  assert.ok(check({ left: 0, top: 0, width: 390, height: 260 }, phone, card).card.top > 260);
  assert.ok(check({ left: 0, top: 770, width: 390, height: 70 }, phone, card).card.top < 770 - card.height);
});

test('a part too tall for either side is partly lit, never covered', () => {
  const at = check({ left: 16, top: 380, width: 358, height: 600 }, phone, card);
  assert.ok(at.hole.height > 40);
  const high = check({ left: 16, top: 20, width: 358, height: 800 }, phone, card);
  assert.ok(high.hole.height > 40);
});

test('on a short screen the window shrinks instead of hiding the part', () => {
  const at = check({ left: 0, top: 290, width: 320, height: 40 }, { width: 320, height: 640 }, { width: 300, height: 410 });
  assert.ok(at.card.height >= 150 && at.card.height < 410);
  assert.ok(at.hole.height >= 40);
});

test('on a wide screen the window sits beside the part', () => {
  const view = { width: 1366, height: 768 };
  const right = check({ left: 920, top: 150, width: 420, height: 500 }, view, { width: 420, height: 380 });
  assert.ok(right.card.left + 420 <= 920);
  const left = check({ left: 22, top: 560, width: 350, height: 180 }, view, { width: 420, height: 380 });
  assert.ok(left.card.left >= 372);
});
