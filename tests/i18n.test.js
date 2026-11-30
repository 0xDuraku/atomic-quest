import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICTS, LANGS, pickLang, setLang, t } from '../src/i18n.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const sample = { n: 2, done: 1, best: 2, slip: 3, won: 4, hp: 5, max: 7, kills: 1, from: 'a', to: 'b', name: 'c', identity: 'd', level: 2, streak: 3, power: '1,02', skill: 'e' };

test('both languages define exactly the same keys', () => {
  assert.deepEqual(Object.keys(DICTS.id).sort(), Object.keys(DICTS.en).sort());
});

test('placeholders match between languages', () => {
  for (const [key, value] of Object.entries(DICTS.en)) {
    if (typeof value === 'string' && typeof DICTS.id[key] === 'string') {
      assert.deepEqual(placeholders(DICTS.id[key]), placeholders(value), key);
    }
  }
});

test('plural and template entries render without gaps', () => {
  for (const lang of LANGS) {
    for (const [key, value] of Object.entries(DICTS[lang])) {
      if (typeof value === 'function') assert.doesNotMatch(value(sample), /undefined|\{\w+\}/, `${lang} ${key}`);
    }
  }
});

test('attribute-bound strings contain no double quotes', () => {
  for (const lang of LANGS) {
    for (const [key, value] of Object.entries(DICTS[lang])) {
      if (typeof value === 'string' && !['confirm.buy', 'toast.defeated'].includes(key)) assert.ok(!value.includes('"'), `${lang} ${key}`);
    }
  }
});

test('every key used literally in the code exists', () => {
  const code = ['src/game.js', 'src/main.js', 'src/i18n.js', 'src/partner.js', 'src/tour.js'].map(read).join('\n');
  const used = [
    ...code.matchAll(/\bt\('([\w.]+)'(?=[),])/g),
    ...code.matchAll(/(?:reject|showMessage|showLogin)\('([\w.]+)'/g),
    ...read('index.html').matchAll(/data-i18n(?:-label)?="([\w.]+)"/g),
  ].map((m) => m[1]);
  assert.ok(used.length > 80);
  assert.deepEqual(used.filter((key) => !(key in DICTS.en)), []);
});

test('language is picked from the saved choice, then the browser', () => {
  assert.equal(pickLang('id', ['en-US']), 'id');
  assert.equal(pickLang(null, ['en-US', 'id-ID']), 'id');
  assert.equal(pickLang(null, ['fr-FR']), 'en');
  assert.equal(pickLang('xx', []), 'en');
});

test('t() fills placeholders and falls back to the key', () => {
  setLang('en');
  assert.equal(t('shop.short', { n: '$5' }), 'need $5 more');
  assert.equal(t('hud.streak', { n: 3 }), 'STREAK 3d');
  setLang('id');
  assert.equal(t('shop.short', { n: 5 }), 'kurang 5');
  assert.equal(t('missing.key'), 'missing.key');
});
