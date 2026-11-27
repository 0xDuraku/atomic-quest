import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, isValidName, publication, sharedHabits } from '../src/share.js';

const today = '2026-11-27';
const month = (days) => ({ '2026-11': { days } });
const core = (habits, reviews = []) => ({ habits, reviews });

test('nothing is shared unless a habit was ticked', () => {
  const c = core([{ id: 'a', name: 'Secret', k: 'bad' }]);
  const out = publication(c, month({ [today]: { a: { s: 'slip', xp: 0 } } }), today);
  assert.deepEqual(out, { keys: [], activities: [], reviews: [] });
});

test('only check-ins from the day sharing was switched on are sent', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-11-26' }, { id: 'b', name: 'Private' }]);
  const out = publication(c, month({
    '2026-11-25': { a: { s: 'full' } },
    '2026-11-26': { a: { s: 'mini' }, b: { s: 'full' } },
    [today]: { a: { s: 'full' }, b: { s: 'full' } },
  }), today);
  assert.deepEqual(out.activities, [
    { day: '2026-11-26', habit_key: 'a', habit_name: 'Read', kind: 'mini' },
    { day: today, habit_key: 'a', habit_name: 'Read', kind: 'full' },
  ]);
});

test('old history stays inside the window the server accepts', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-01-01' }]);
  const days = {};
  for (let d = 1; d <= 27; d++) days[`2026-11-${String(d).padStart(2, '0')}`] = { a: { s: 'full' } };
  const sent = publication(c, month(days), today).activities.map((a) => a.day);
  assert.equal(sent.length, 7);
  assert.equal(sent[0], '2026-11-21');
});

test('the window works across a month boundary', () => {
  const c = core([{ id: 'a', name: 'Read', share: '2026-11-01' }]);
  const months = { '2026-11': { days: { '2026-11-30': { a: { s: 'full' } } } }, '2026-12': { days: { '2026-12-02': { a: { s: 'mini' } } } } };
  assert.deepEqual(publication(c, months, '2026-12-02').activities.map((a) => a.day), ['2026-11-30', '2026-12-02']);
});

test('a habit whose rating changed is one shared habit, and the newest record decides', () => {
  const old = { id: 'a', name: 'Coffee', share: today, archived: today };
  const next = { id: 'a2', root: 'a', name: 'Coffee late', share: today };
  const log = month({ [today]: { a: { s: 'full' } } });
  assert.deepEqual(publication(core([old, next]), log, today).activities,
    [{ day: today, habit_key: 'a', habit_name: 'Coffee', kind: 'full' }]);
  assert.deepEqual(sharedHabits([old, { ...next, share: '' }]), []);
});

test('a deleted habit stays shared until sharing is stopped', () => {
  const gone = { id: 'a', name: 'Read', share: today, archived: today };
  assert.equal(sharedHabits([gone]).length, 1);
});

test('reviews are sent only when written with partners on', () => {
  const reviews = [
    { d: today, q1: 'old private note' },
    { d: today, rid: 'abc123def', q1: 'shared', q3: '', extra: 'no' },
    { d: '2026-10-01', rid: 'toolongago1', q1: 'x' },
  ];
  assert.deepEqual(publication(core([], reviews), {}, today).reviews, [{ rid: 'abc123def', day: today, answers: { q1: 'shared' } }]);
});

test('player names follow the same rule as the database', () => {
  for (const ok of ['Duraku', 'Al', 'Budi S.K', 'x_y-z 9']) assert.ok(isValidName(ok), ok);
  for (const bad of ['', 'a', ' Budi', 'Budi ', 'a  b', 'me@mail.com', 'Zoë', '-ab', 'Budi S.', 'x'.repeat(25)]) assert.ok(!isValidName(bad), bad);
  assert.equal(cleanName('  Budi    S  '), 'Budi S');
});
