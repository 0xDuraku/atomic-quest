import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENTRY_VERSION, LEGACY_XP_CAP, activeOn, addHabit, canRecord, dayMaximum, dayReward, diffOn, editHabit,
  effectiveDay, hasMini, isDropped, miniFields, miniText, recordedElsewhere, removeHabit, rootOf, setDifficulty,
} from '../src/rules.js';

const D1 = '2026-11-27', D2 = '2026-11-28', D3 = '2026-11-29';
/* a normal day: changes apply tomorrow */
const ctx = (id, today = D2) => ({ id, today, start: effectiveDay(D1, today) });
const firstDay = (id) => ({ id, today: D1, start: effectiveDay(D1, D1) });
const old = (extra = {}) => ({ id: 'a', k: 'good', name: 'Read', diff: 2, created: '2026-11-01', ...extra });
const onList = (habits, day) => habits.filter((h) => activeOn(h, day) && h.k !== 'neutral').map((h) => h.id);

test('changes apply tomorrow, except on the first day', () => {
  assert.equal(effectiveDay(D1, D1), D1);
  assert.equal(effectiveDay(D1, D2), D3);
  assert.equal(effectiveDay('', '2026-12-31'), '2027-01-01', 'players from before this rule have no first day');
});

test('a new habit joins the list the next day', () => {
  const habits = [];
  const h = addHabit(habits, { k: 'good', name: 'Run', diff: 3 }, ctx('r'));
  assert.deepEqual(onList(habits, D2), []);
  assert.deepEqual(onList(habits, D3), ['r']);
  assert.equal(canRecord(habits, {}, h, 'full', D2), false);
  assert.ok(canRecord(habits, {}, h, 'full', D3));
});

test('on the first day new habits count right away', () => {
  const habits = [];
  addHabit(habits, { k: 'good', name: 'Run' }, firstDay('r'));
  assert.deepEqual(onList(habits, D1), ['r']);
});

test('a deleted habit stays until the day is over', () => {
  const habits = [old()];
  removeHabit(habits[0], ctx());
  assert.ok(canRecord(habits, {}, habits[0], 'full', D2));
  assert.deepEqual(onList(habits, D3), []);
});

test('habits deleted before this rule keep their history', () => {
  const legacy = old({ archived: D2 });
  assert.ok(activeOn(legacy, D1));
  assert.equal(activeOn(legacy, D2), false);
});

test('a habit deleted before it started never reaches the list', () => {
  const habits = [];
  const h = addHabit(habits, { k: 'good', name: 'Run' }, ctx('r'));
  removeHabit(h, ctx());
  assert.ok(isDropped(h));
  assert.equal(activeOn(h, D3), false);
});

test('a new difficulty applies tomorrow and keeps yesterday as it was', () => {
  const h = old({ diff: 1 });
  setDifficulty(h, 3, ctx());
  assert.deepEqual([diffOn(h, D1), diffOn(h, D2), diffOn(h, D3)], [1, 1, 3]);
  setDifficulty(h, 2, ctx());
  assert.deepEqual([diffOn(h, D2), diffOn(h, D3)], [1, 2], 'changing again today keeps today');
  setDifficulty(h, 1, ctx());
  assert.deepEqual(h.past, [], 'back to the old level: nothing pending');
  setDifficulty(h, 3, ctx());
  setDifficulty(h, 2, ctx('x', D3));
  assert.deepEqual([diffOn(h, D2), diffOn(h, D3), diffOn(h, '2026-11-30')], [1, 3, 2]);
});

test('a new rating starts tomorrow while today stays as it was', () => {
  const habits = [old()];
  const next = editHabit(habits, habits[0], { k: 'bad' }, ctx('b'));
  assert.equal(next.id, 'b');
  assert.equal(rootOf(next), 'a');
  assert.deepEqual(onList(habits, D2), ['a']);
  assert.deepEqual(onList(habits, D3), ['b']);
  assert.ok(canRecord(habits, {}, habits[0], 'full', D2));
  assert.equal(canRecord(habits, {}, next, 'resist', D2), false);
});

test('cycling the rating cannot add anything to today, and undoing it restores the habit', () => {
  const habits = [old()];
  let current = habits[0];
  for (const [k, id] of [['bad', 'b'], ['neutral', 'c'], ['good', 'd']]) {
    current = editHabit(habits, current, { k }, ctx(id));
    assert.deepEqual(onList(habits, D2), ['a']);
  }
  assert.equal(current.id, 'a', 'same record, so the streak survives');
  assert.deepEqual(onList(habits, D3), ['a']);
  assert.equal(habits.filter((h) => !h.archived).length, 1);
});

test('a neutral habit turned into a quest waits for tomorrow', () => {
  const habits = [old({ k: 'neutral' })];
  const next = editHabit(habits, habits[0], { k: 'good' }, ctx('g'));
  assert.deepEqual(onList(habits, D2), []);
  assert.deepEqual(onList(habits, D3), [next.id]);
});

test('rating changes on the first day apply at once, and recorded ones stay locked', () => {
  const habits = [old({ created: D1, from: D1 })];
  const same = editHabit(habits, habits[0], { k: 'bad' }, { ...firstDay('b'), hasHistory: false });
  assert.equal(same.id, 'a');
  assert.ok(activeOn(same, D1));
  const next = editHabit(habits, same, { k: 'good' }, { ...firstDay('c'), hasHistory: true });
  assert.deepEqual(onList(habits, D1), ['c']);
  assert.equal(canRecord(habits, { a: { s: 'resist' } }, next, 'full', D1), false);
});

test('names and other details change right away', () => {
  const habits = [old()];
  const same = editHabit(habits, habits[0], { k: 'good', name: 'Read a page', diff: 3 }, ctx('x'));
  assert.equal(same.name, 'Read a page');
  assert.equal(diffOn(same, D2), 2);
  assert.equal(diffOn(same, D3), 3);
});

test('a check-in is final for the day', () => {
  const good = old(), bad = old({ id: 'b', k: 'bad', name: 'Doom scrolling' });
  assert.ok(canRecord([good], {}, good, 'full', D2));
  assert.ok(canRecord([good], {}, good, 'mini', D2));
  for (const s of ['full', 'mini']) {
    for (const mode of ['full', 'mini']) assert.equal(canRecord([good], { a: { s } }, good, mode, D2), false);
  }
  assert.equal(canRecord([bad], { b: { s: 'slip' } }, bad, 'resist', D2), false);
  assert.equal(canRecord([bad], { b: { s: 'slip' } }, bad, 'slip', D2), false);
  assert.equal(canRecord([bad], { b: { s: 'resist' } }, bad, 'resist', D2), false);
});

test('"resisted" can still become "slipped", never the other way round', () => {
  const bad = old({ k: 'bad' });
  assert.ok(canRecord([bad], { a: { s: 'resist' } }, bad, 'slip', D2));
});

test('modes must match the rating', () => {
  assert.equal(canRecord([old()], {}, old(), 'resist', D2), false);
  assert.equal(canRecord([old({ k: 'bad' })], {}, old({ k: 'bad' }), 'full', D2), false);
  assert.equal(canRecord([old({ k: 'neutral' })], {}, old({ k: 'neutral' }), 'full', D2), false);
});

test('deleting and re-creating a habit with the same name does not unlock it', () => {
  const habits = [old({ archived: D1 }), { id: 'z', k: 'good', name: '  READ ', created: D1 }];
  assert.ok(recordedElsewhere(habits, { a: { s: 'full' } }, habits[1]));
});

test('active habits stay independent, even with the same name', () => {
  const other = old({ id: 'c' });
  assert.ok(canRecord([old(), other], { a: { s: 'full' } }, other, 'full', D2));
});

test('every quest on the list counts: there is no daily limit any more', () => {
  const many = Array.from({ length: 30 }, () => ({ s: 'full', xp: 22, v: ENTRY_VERSION }));
  assert.deepEqual(dayReward(many), { xp: 660, gold: 330 });
});

test('check-ins from before keep the old daily limits', () => {
  const before = Array.from({ length: 30 }, () => ({ s: 'full', xp: 22 }));
  assert.deepEqual(dayReward(before), { xp: LEGACY_XP_CAP, gold: 75 });
  assert.deepEqual(dayReward([...before, { s: 'full', xp: 15, v: ENTRY_VERSION }]), { xp: 165, gold: 82 });
});

test('the day is worth what is on its list', () => {
  const habits = [old({ diff: 1 }), old({ id: 'b', diff: 2 }), old({ id: 'c', diff: 3 }), old({ id: 'm', k: 'bad' }),
    old({ id: 'n', k: 'neutral' }), old({ id: 'later', from: D3 })];
  const worth = (h) => (h.k === 'bad' ? 8 : { 1: 10, 2: 15, 3: 22 }[h.diff]);
  assert.deepEqual(dayMaximum(habits, {}, D2, worth), { xp: 55, gold: 27 });
  const log = { a: { s: 'full', xp: 11 }, b: { s: 'mini', xp: 8 }, m: { s: 'slip', xp: 0 } };
  assert.deepEqual(dayMaximum(habits, log, D2, worth), { xp: 56, gold: 27 });
});

test('mini version: action, count or time', () => {
  const minutes = (n) => `${n} min`;
  assert.deepEqual(miniFields({}), { miniType: 'act', miniQty: 1, miniUnit: '', miniMin: 2 });
  assert.deepEqual(miniFields({ miniType: 'x', miniQty: '-3', miniMin: '999' }), { miniType: 'act', miniQty: 1, miniUnit: '', miniMin: 30 });
  assert.equal(miniText({ two: 'Put on running shoes' }, minutes), 'Put on running shoes');
  assert.equal(miniText({ miniType: 'qty', miniQty: 5, miniUnit: 'push-ups' }, minutes), '5 push-ups');
  assert.equal(miniText({ miniType: 'time', miniMin: 2, two: 'Meditate' }, minutes), 'Meditate · 2 min');
  assert.equal(miniText({ miniType: 'time', miniMin: 1 }, minutes), '1 min');
  assert.equal(hasMini({ miniType: 'qty', miniUnit: ' ' }), false);
  assert.equal(miniText({}, minutes), '');
});
