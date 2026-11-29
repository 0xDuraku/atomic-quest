import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTR_KEYS, MIN_HP, PERKS, RANKS, RANK_XP, auraOf, checkInExtras, goldBonus, health, nextUpgrade, perksOf,
  rankOf, rankProgress, shieldsUsed, strike,
} from '../src/attrs.js';
import { dayMaximum, dayReward, ENTRY_VERSION } from '../src/rules.js';
import { mergeMonth } from '../src/sync.js';
import { SOUNDS } from '../src/audio.js';
import { ATTACKS, WEAPONS } from '../src/items.js';
import { DICTS } from '../src/i18n.js';

const none = { vit: 0, ilm: 0, fok: 0, jiw: 0, kar: 0 };
const all = (xp) => Object.fromEntries(ATTR_KEYS.map((k) => [k, xp]));

test('ranks start exactly at their XP', () => {
  RANK_XP.forEach((xp, rank) => {
    assert.equal(rankOf(xp), rank);
    if (rank) assert.equal(rankOf(xp - 1), rank - 1);
  });
  assert.equal(rankOf(999999), RANKS.length - 1);
  assert.equal(rankProgress(0), 0);
  assert.equal(rankProgress(200), 0.5);
  assert.equal(rankProgress(5000), 1);
});

test('a new player has no effects, a master has them all', () => {
  assert.deepEqual(perksOf(none), { maxHp: 100, skill: 0, crit: 0, shields: 0, gold: 0 });
  assert.deepEqual(perksOf(all(3000)), { maxHp: 200, skill: 2, crit: 35, shields: 2, gold: 50 });
  assert.equal(perksOf({ ...none, fok: 300 }).crit, 15);
});

test('effects never get weaker with a higher rank', () => {
  for (const [key, values] of Object.entries(PERKS)) {
    assert.equal(values.length, RANKS.length, key);
    values.forEach((v, i) => assert.ok(!i || v >= values[i - 1], key));
  }
});

test('the next upgrade skips ranks that change nothing', () => {
  assert.deepEqual(nextUpgrade('ilm', 0), { rank: 2, left: 300, value: 1 });
  assert.deepEqual(nextUpgrade('jiw', 120), { rank: 4, left: 1380, value: 2 });
  assert.equal(nextUpgrade('ilm', 1600), null);
  assert.equal(nextUpgrade('vit', 3000), null);
});

test('the aura follows the strongest attribute from rank D', () => {
  assert.equal(auraOf(none), null);
  assert.equal(auraOf({ ...none, kar: 99 }), null);
  assert.deepEqual(auraOf({ ...none, kar: 350, ilm: 120 }), { key: 'kar', rank: 2 });
  assert.deepEqual(auraOf({ ...none, ilm: 100, fok: 100 }), { key: 'ilm', rank: 1 });
});

test('critical hits follow the chance of the rank', () => {
  const perks = perksOf({ ...none, fok: 300 }); /* 15% */
  assert.deepEqual(checkInExtras('resist', 8, perks, { random: () => 0.149 }), { c: 1 });
  assert.deepEqual(checkInExtras('resist', 8, perks, { random: () => 0.15 }), {});
  assert.deepEqual(checkInExtras('resist', 8, perksOf(none), { random: () => 0 }), {});
  assert.deepEqual(checkInExtras('full', 15, perks, { random: () => 0 }), {}, 'quests cannot crit');
});

test('Craft adds gold to quests and resisting, never to slips', () => {
  assert.equal(goldBonus(7, 0), 0);
  assert.equal(goldBonus(7, 10), 1);
  assert.equal(goldBonus(10, 10), 1);
  assert.equal(goldBonus(11, 50), 6);
  const perks = perksOf({ ...none, kar: 700 }); /* 30% */
  assert.deepEqual(checkInExtras('full', 22, perks), { g: 4 });
  assert.deepEqual(checkInExtras('mini', 8, perks), { g: 2 });
  assert.deepEqual(checkInExtras('slip', 0, perks), {});
});

test('the shield catches a limited number of slips per week', () => {
  const log = { '2026-11-20': { a: { s: 'slip', sh: 1 } }, '2026-11-23': { a: { s: 'slip' } } };
  const used = (day) => shieldsUsed((d) => log[d], day);
  assert.equal(used('2026-11-26'), 1, 'six days later it still counts');
  assert.equal(used('2026-11-27'), 0, 'a week later it is ready again');
  assert.equal(used('2026-11-19'), 1, 'filling in an earlier day cannot spend a second one');
  const perks = perksOf({ ...none, jiw: 100 });
  assert.deepEqual(checkInExtras('slip', 0, perks, { used: 0 }), { sh: 1 });
  assert.deepEqual(checkInExtras('slip', 0, perks, { used: 1 }), {});
  assert.deepEqual(checkInExtras('slip', 0, perksOf(none), { used: 0 }), {});
});

test('health drops per slip, has a floor, and shows tiredness', () => {
  assert.deepEqual(health(100, 0), { hp: 100, tired: false });
  assert.deepEqual(health(100, 3), { hp: 64, tired: false });
  assert.deepEqual(health(100, 4), { hp: 52, tired: true });
  assert.deepEqual(health(200, 4), { hp: 152, tired: false });
  assert.deepEqual(health(100, 99), { hp: MIN_HP, tired: true });
});

test('monsters: normal, critical, healing and shielded check-ins', () => {
  assert.deepEqual(strike(7, { s: 'resist' }, 7), { hp: 6, killed: false });
  assert.deepEqual(strike(7, { s: 'resist', c: 1 }, 7), { hp: 5, killed: false });
  assert.deepEqual(strike(1, { s: 'resist', c: 1 }, 7), { hp: 7, killed: true });
  assert.deepEqual(strike(4, { s: 'slip' }, 7), { hp: 6, killed: false });
  assert.deepEqual(strike(6, { s: 'slip' }, 7), { hp: 7, killed: false });
  assert.deepEqual(strike(4, { s: 'slip', sh: 1 }, 7), { hp: 4, killed: false });
});

test('bonus gold is counted, capped, and part of the best possible day', () => {
  const v = ENTRY_VERSION;
  assert.deepEqual(dayReward([{ s: 'full', xp: 22, v, g: 4 }]), { xp: 22, gold: 15 });
  assert.deepEqual(dayReward([{ s: 'full', xp: 22, v, g: 999 }]), { xp: 22, gold: 17 }, 'never more than half again');
  assert.deepEqual(dayReward([{ s: 'full', xp: 22, v, g: -5 }]), { xp: 22, gold: 11 });
  assert.deepEqual(dayReward([{ s: 'full', xp: 22, g: 4 }]), { xp: 22, gold: 11 }, 'old entries have no bonus');
  const habits = [{ id: 'a', k: 'good', created: '2026-11-01' }, { id: 'b', k: 'good', created: '2026-11-01' }];
  const log = { a: { s: 'full', xp: 20, v, g: 3 } };
  assert.deepEqual(dayMaximum(habits, log, '2026-11-29', () => 10, (coins) => goldBonus(coins, 20)), { xp: 30, gold: 19 });
});

test('the effects of a check-in survive syncing between devices', () => {
  const phone = { u: 2, t: { '2026-11-29/z': 2 }, days: { '2026-11-29': { z: { s: 'resist', xp: 8, v: 2, c: 1, g: 2 } } } };
  const laptop = { u: 1, t: {}, days: {} };
  assert.deepEqual(mergeMonth(laptop, phone).days['2026-11-29'].z, { s: 'resist', xp: 8, v: 2, c: 1, g: 2 });
});

test('every effect, skill and sound exists in both languages', () => {
  for (const name of ['crit', 'skill', 'guard']) assert.ok(SOUNDS[name], name);
  for (const w of WEAPONS) assert.ok(ATTACKS[w].skillAt > ATTACKS[w].hit, w);
  for (const lang of Object.values(DICTS)) {
    for (const key of ATTR_KEYS) assert.ok(lang['perk.' + key], key);
    for (const w of WEAPONS) for (const level of [1, 2]) assert.ok(lang[`skill.${w}.${level}`], `${w} ${level}`);
  }
});
