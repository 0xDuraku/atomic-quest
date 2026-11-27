import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_XP_CAP, canRecord, cappedXp, recordedElsewhere, rootOf } from '../src/rules.js';

const good = { id: 'a', k: 'good', name: 'Read' };
const bad = { id: 'b', k: 'bad', name: 'Doom scrolling' };

test('a check-in is final for the day', () => {
  assert.ok(canRecord([good], {}, good, 'full'));
  assert.ok(canRecord([good], {}, good, 'mini'));
  for (const s of ['full', 'mini']) {
    for (const mode of ['full', 'mini']) assert.equal(canRecord([good], { a: { s } }, good, mode), false);
  }
  assert.equal(canRecord([bad], { b: { s: 'slip' } }, bad, 'resist'), false);
  assert.equal(canRecord([bad], { b: { s: 'slip' } }, bad, 'slip'), false);
  assert.equal(canRecord([bad], { b: { s: 'resist' } }, bad, 'resist'), false);
});

test('"resisted" can still become "slipped", never the other way round', () => {
  assert.ok(canRecord([bad], { b: { s: 'resist' } }, bad, 'slip'));
});

test('modes must match the rating', () => {
  assert.equal(canRecord([good], {}, good, 'resist'), false);
  assert.equal(canRecord([bad], {}, bad, 'full'), false);
  assert.equal(canRecord([{ id: 'n', k: 'neutral', name: 'x' }], {}, { id: 'n', k: 'neutral', name: 'x' }, 'full'), false);
});

test('changing the rating back and forth does not unlock another check-in', () => {
  const first = { id: 'a', k: 'good', name: 'Read', archived: '2026-11-27' };
  const asBad = { id: 'a2', k: 'bad', name: 'Read', root: 'a', archived: '2026-11-27' };
  const again = { id: 'a3', k: 'good', name: 'Read later', root: rootOf(asBad) };
  const habits = [first, asBad, again];
  const log = { a: { s: 'full' } };
  assert.ok(recordedElsewhere(habits, log, again));
  assert.equal(canRecord(habits, log, again, 'full'), false);
  assert.equal(canRecord(habits, log, asBad, 'resist'), false);
  assert.ok(canRecord(habits, {}, again, 'full'), 'available again on a new day');
});

test('deleting and re-creating a habit with the same name does not unlock it', () => {
  const habits = [{ ...good, archived: '2026-11-27' }, { id: 'z', k: 'good', name: '  READ ' }];
  assert.equal(canRecord(habits, { a: { s: 'full' } }, habits[1], 'full'), false);
});

test('active habits stay independent, even with the same name', () => {
  for (const name of ['Run', 'Read']) {
    const other = { id: 'c', k: 'good', name };
    assert.ok(canRecord([good, other], { a: { s: 'full' } }, other, 'full'));
  }
});

test('daily XP is capped', () => {
  assert.equal(cappedXp(40), 40);
  assert.equal(cappedXp(9999), DAILY_XP_CAP);
});
