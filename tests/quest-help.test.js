import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observed, suggestAttr, suggestDiff } from '../src/quest-help.js';
import { DICTS, LANGS } from '../src/i18n.js';

test('no difficulty is suggested until all three questions are answered', () => {
  assert.equal(suggestDiff({}), null);
  assert.equal(suggestDiff({ often: '2', effort: '1', sure: '' }), null);
  assert.equal(suggestDiff({ often: '3', effort: '1', sure: '1' }), null);
});

test('difficulty follows the answers, and "all hardest" asks for a smaller target', () => {
  const at = (often, effort, sure) => suggestDiff({ often, effort, sure });
  assert.deepEqual(at(0, 0, 0), { diff: 1, shrink: false });
  assert.deepEqual(at(1, 0, 0), { diff: 1, shrink: false });
  assert.deepEqual(at(1, 1, 0), { diff: 2, shrink: false });
  assert.deepEqual(at('2', '1', '1'), { diff: 2, shrink: false });
  assert.deepEqual(at(2, 2, 1), { diff: 3, shrink: false });
  assert.deepEqual(at(2, 2, 2), { diff: 3, shrink: true });
});

test('two weeks of data say whether it became easy or is too big', () => {
  assert.equal(observed(14), 'easy');
  assert.equal(observed(12), 'easy');
  assert.equal(observed(11), 'right');
  assert.equal(observed(7), 'right');
  assert.equal(observed(6), 'big');
  assert.equal(observed(0), 'big');
});

test('the attribute is guessed from the name in both languages', () => {
  const cases = {
    vit: ['Olahraga 20 menit', 'Jalan kaki pagi', 'Minum segelas air', 'Go for a run', 'Plank 1 menit', 'Ngemil tengah malam'],
    ilm: ['Baca buku 10 menit', 'Belajar bahasa Jepang', 'Read 5 pages', 'Ikut kursus online'],
    fok: ['Deep work 45 menit tanpa HP', 'Scroll medsos sebelum tidur', 'Cek notifikasi pas bangun', 'No social media'],
    jiw: ['Sholat subuh tepat waktu', 'Meditasi 5 menit', 'Baca Al-Quran', 'Call my parents'],
    kar: ['Menulis 200 kata', 'Ngoding project pribadi', 'Nabung harian', 'Practice guitar'],
  };
  for (const [attr, names] of Object.entries(cases)) for (const name of names) assert.equal(suggestAttr(name), attr, name);
});

test('no guess when nothing matches, and short words must stand alone', () => {
  assert.equal(suggestAttr(''), null);
  assert.equal(suggestAttr('Kebiasaan rahasia'), null);
  assert.equal(suggestAttr('Brunch'), null);
});

test('every attribute and difficulty question has its texts', () => {
  for (const lang of LANGS) {
    for (const a of ['vit', 'ilm', 'fok', 'jiw', 'kar']) assert.ok(DICTS[lang][`attrHelp.${a}`], `${lang} ${a}`);
    for (const q of ['often', 'effort', 'sure']) {
      for (const key of [`fit.${q}`, `fit.${q}.0`, `fit.${q}.1`, `fit.${q}.2`]) assert.ok(DICTS[lang][key], `${lang} ${key}`);
    }
    for (const key of ['fit.data.easy', 'fit.data.right', 'fit.data.big']) assert.ok(DICTS[lang][key], `${lang} ${key}`);
  }
});
