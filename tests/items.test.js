import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTACKS, COLOURS, ITEMS, SLOTS, WEAPONS, bestLook, canWear, itemsIn, normalizeLook, statsOf, unlisted, unlocked } from '../src/items.js';
import { SKINS, HAIRS, SHIRTS } from '../src/stage/sprites.js';
import { SOUNDS } from '../src/audio.js';
import { DICTS } from '../src/i18n.js';

const fresh = { level: 1, streak: 0, perfect: 0, done: 0, review: 0, kills: 0 };
const keys = (set) => [...set].sort();

test('a new player owns only the starting pieces', () => {
  assert.deepEqual(keys(unlocked(fresh)), ['o:leaf', 'o:rags', 't:1']);
  assert.deepEqual(unlisted(fresh), []);
});

test('each item unlocks exactly at its goal', () => {
  const earned = ITEMS.filter((item) => item.stat);
  assert.equal(earned.length, 12);
  for (const item of earned) {
    assert.ok(!unlocked({ ...fresh, [item.stat]: item.goal - 1 }).has(item.key), item.key + ' too early');
    assert.ok(unlocked({ ...fresh, [item.stat]: item.goal }).has(item.key), item.key);
  }
});

test('the approved unlock table', () => {
  const table = Object.fromEntries(ITEMS.filter((i) => i.stat).map((i) => [i.key, `${i.stat} ${i.goal}`]));
  assert.deepEqual(table, {
    't:2': 'level 7', 't:3': 'level 15',
    'o:tunic': 'level 3', 'o:leather': 'level 5', 'o:iron': 'level 10', 'o:knight': 'level 20',
    'b:cape': 'streak 7', 'b:butterfly': 'perfect 7', 'b:light': 'streak 30',
    'h:headband': 'done 1', 'h:wizard': 'review 1', 'h:crown': 'kills 5',
  });
});

test('earned items stay after the numbers drop, and unknown keys are ignored', () => {
  const have = unlocked(fresh, ['b:cape', 'o:dragon']);
  assert.ok(have.has('b:cape'));
  assert.ok(!have.has('o:dragon'));
});

test('only items missing from the save count as new', () => {
  const stats = { ...fresh, level: 5, done: 12 };
  assert.deepEqual(unlisted(stats, ['o:tunic']).map((i) => i.key), ['o:leather', 'h:headband']);
});

test('stats come from the computed progress and the saved reviews', () => {
  const progress = { level: 4, best: 9, streak: 1, perfectRun: 2, done: 30, kills: 1 };
  assert.deepEqual(statsOf(progress, { reviews: [{}, {}] }), { level: 4, streak: 9, perfect: 2, done: 30, review: 2, kills: 1 });
});

test('looks are repaired, including ones written by older versions or other players', () => {
  const plain = { skin: 1, hair: 0, shirt: 0, g: 'm', w: 'sword', t: 1, o: 'rags', b: '', h: '' };
  assert.deepEqual(normalizeLook(undefined), plain);
  assert.deepEqual(normalizeLook({ skin: 99, hair: -1, shirt: '2', g: 'x', w: 'gun', t: 9, o: '<b>', b: 1, h: 'cape' }), plain);
  assert.deepEqual(normalizeLook({ skin: 3, hair: 5, shirt: 2 }), { ...plain, skin: 3, hair: 5, shirt: 2 });
  const full = { skin: 0, hair: 1, shirt: 2, g: 'f', w: 'staff', t: 3, o: 'knight', b: 'butterfly', h: 'headband' };
  assert.deepEqual(normalizeLook({ ...full, extra: true }), full);
});

test('the longest look fits the server limit', () => {
  const longest = (slot) => itemsIn(slot).map((i) => i.id).sort((a, b) => String(b).length - String(a).length)[0];
  const look = { skin: 3, hair: 5, shirt: 6, g: 'f', w: 'staff', t: 3, o: longest('o'), b: longest('b'), h: longest('h') };
  /* PostgreSQL writes jsonb with a space after every colon and comma */
  const text = JSON.stringify(look).replace(/([:,])/g, '$1 ');
  assert.ok(Buffer.byteLength(text) <= 200, String(Buffer.byteLength(text)));
});

test('only owned pieces can be worn, back and head may stay empty', () => {
  const have = unlocked(fresh);
  assert.ok(canWear(have, 'o', 'leaf'));
  assert.ok(!canWear(have, 'o', 'knight'));
  assert.ok(canWear(have, 'b', ''));
  assert.ok(canWear(have, 'h', ''));
  assert.ok(!canWear(have, 'o', ''));
  assert.ok(canWear(have, 't', 1));
});

test('the best look takes the most advanced owned pieces', () => {
  const have = unlocked({ ...fresh, level: 8, streak: 31, done: 3 });
  const look = bestLook({ skin: 2, g: 'f', w: 'bow' }, have);
  assert.deepEqual([look.skin, look.g, look.w, look.t, look.o, look.b, look.h], [2, 'f', 'bow', 2, 'leather', 'light', 'headband']);
  const start = bestLook({}, unlocked(fresh));
  assert.deepEqual([start.t, start.o, start.b, start.h], [1, 'rags', '', '']);
});

test('every weapon, item and requirement has its colours, sound and words', () => {
  assert.deepEqual([SKINS.length, HAIRS.length, SHIRTS.length], [COLOURS.skin, COLOURS.hair, COLOURS.shirt]);
  for (const w of WEAPONS) assert.ok(SOUNDS[ATTACKS[w].sound] && ATTACKS[w].hit > 0, w);
  for (const lang of Object.values(DICTS)) {
    for (const item of ITEMS) {
      assert.ok(lang['item.' + item.key], item.key);
      if (item.stat) assert.ok(lang['req.' + item.stat], item.stat);
    }
    for (const w of WEAPONS) assert.ok(lang['weapon.' + w], w);
    for (const slot of SLOTS) assert.ok(lang['slot.' + slot], slot);
  }
});
